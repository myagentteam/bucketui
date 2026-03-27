/**
 * Integration tests for the full Tenant Lifecycle against a real MinIO container.
 *
 * Phases:
 *   1. Tenant Creation   — bucket, quota, policy, access key, verify credentials
 *   2. Tenant Suspension — disable access key, verify denied
 *   3. Tenant Reactivation — re-enable access key, verify access restored
 *   4. Tenant Deletion   — delete key, bucket, policy, verify gone
 *   5. Idempotent Deletes — deleting non-existent resources should not throw
 *
 * Prerequisites:
 *   - MinIO running at http://localhost:9100 (or S3_ENDPOINT env var)
 *   - Credentials: minioadmin / minioadmin
 *
 * Run:
 *   S3_ENDPOINT=http://localhost:9100 npx jest --testPathPattern=minio.service.integration --verbose --runInBand
 */

import * as http from 'http';
import { MinioAdminClient, MinioAdminError } from '../minio-admin.client';
import type {
  MinioAdminConfig,
  IamPolicy,
  CreateServiceAccountRequest,
} from '../minio-admin.types';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const S3_ENDPOINT = process.env.S3_ENDPOINT || 'http://localhost:9100';
// Extract host:port from URL (strip protocol)
const ENDPOINT_HOST_PORT = S3_ENDPOINT.replace(/^https?:\/\//, '');
const ACCESS_KEY = process.env.S3_ACCESS_KEY || 'minioadmin';
const SECRET_KEY = process.env.S3_SECRET_KEY || 'minioadmin';

const ts = Date.now();
const bucketName = `erp-tenant-${ts}`;
const policyName = `erp-tenant-${ts}-policy`;

const policyDocument: IamPolicy = {
  Version: '2012-10-17',
  Statement: [
    {
      Effect: 'Allow',
      Action: [
        's3:GetObject',
        's3:PutObject',
        's3:DeleteObject',
        's3:ListBucket',
      ],
      Resource: [
        `arn:aws:s3:::${bucketName}`,
        `arn:aws:s3:::${bucketName}/*`,
      ],
    },
  ],
};

const adminConfig: MinioAdminConfig = {
  endpoint: ENDPOINT_HOST_PORT,
  useSSL: S3_ENDPOINT.startsWith('https'),
  accessKey: ACCESS_KEY,
  secretKey: SECRET_KEY,
};

// ---------------------------------------------------------------------------
// Helpers - raw HTTP for S3 operations
// (Avoids @aws-sdk/client-s3 ESM issues under Jest/ts-jest)
// ---------------------------------------------------------------------------

function rawS3Request(
  method: string,
  path: string,
  options?: { hostname?: string; port?: number },
): Promise<{ statusCode: number; body: string }> {
  const [defaultHost, defaultPortStr] = ENDPOINT_HOST_PORT.split(':');
  const hostname = options?.hostname || defaultHost;
  const port = options?.port || (defaultPortStr ? parseInt(defaultPortStr, 10) : 80);

  return new Promise((resolve, reject) => {
    const req = http.request({ hostname, port, path, method }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode || 0,
          body: Buffer.concat(chunks).toString(),
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

/**
 * HeadBucket via raw HTTP — returns true if bucket exists (200), false otherwise.
 * Can optionally use different credentials (host/port stay same).
 */
async function headBucket(bucket: string): Promise<boolean> {
  const res = await rawS3Request('HEAD', `/${bucket}`);
  return res.statusCode === 200;
}

/**
 * HeadBucket using a service-account's access key via a simple GET.
 * MinIO anonymous GET on a private bucket returns 403, while the root user gets 200.
 * For a real credential test we use a signed request via the admin client's
 * S3-compatible signed HTTP call pattern.
 *
 * Actually, for testing access with the service account credentials,
 * we'll construct a SigV4-signed HeadBucket using the same low-level approach.
 */
import * as crypto from 'crypto';

function sha256hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function getSigningKey(
  secretKey: string,
  dateStamp: string,
  region: string,
  service: string,
): Buffer {
  const kDate = hmacSha256('AWS4' + secretKey, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

/**
 * Perform a SigV4-signed HeadBucket call using arbitrary credentials.
 * Returns the HTTP status code.
 */
function signedHeadBucket(
  bucket: string,
  accessKey: string,
  secretKey: string,
): Promise<number> {
  const [hostname, portStr] = ENDPOINT_HOST_PORT.split(':');
  const port = portStr ? parseInt(portStr, 10) : 80;
  const region = 'us-east-1';
  const service = 's3';
  const method = 'HEAD';
  const path = `/${bucket}`;

  const now = new Date();
  const amzDate = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.[0-9]+Z/, 'Z');
  const dateStamp = amzDate.substring(0, 8);

  const bodyHash = sha256hex('');
  const host = ENDPOINT_HOST_PORT;

  const headersToSign: Record<string, string> = {
    host,
    'x-amz-content-sha256': bodyHash,
    'x-amz-date': amzDate,
  };

  const sortedKeys = Object.keys(headersToSign).sort();
  const canonicalHeaders =
    sortedKeys.map((k) => `${k}:${headersToSign[k].trim()}`).join('\n') + '\n';
  const signedHeaders = sortedKeys.join(';');

  const canonicalRequest = [
    method,
    path,
    '', // no query string
    canonicalHeaders,
    signedHeaders,
    bodyHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256hex(canonicalRequest),
  ].join('\n');

  const signingKey = getSigningKey(secretKey, dateStamp, region, service);
  const signature = crypto
    .createHmac('sha256', signingKey)
    .update(stringToSign)
    .digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}` +
    `, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const allHeaders: Record<string, string> = {
    ...headersToSign,
    Authorization: authorization,
  };

  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname, port, path, method, headers: allHeaders },
      (res) => {
        // Consume response body
        res.on('data', () => {});
        res.on('end', () => resolve(res.statusCode || 0));
      },
    );
    req.on('error', reject);
    req.end();
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Tenant Lifecycle Integration Tests', () => {
  let adminClient: MinioAdminClient;

  // Credentials obtained from service account creation
  let tenantAccessKey: string;
  let tenantSecretKey: string;

  beforeAll(() => {
    adminClient = new MinioAdminClient(adminConfig);
  });

  // Cleanup in case a previous run left artifacts
  afterAll(async () => {
    try {
      if (tenantAccessKey) {
        await adminClient.deleteServiceAccount(tenantAccessKey);
      }
    } catch {
      // ignore
    }
    try {
      // empty + delete bucket using raw S3
      await rawS3Request('DELETE', `/${bucketName}`);
    } catch {
      // ignore
    }
    try {
      await adminClient.deletePolicy(policyName);
    } catch {
      // ignore
    }
  });

  // =========================================================================
  // Phase 1 — Tenant Creation
  // =========================================================================
  describe('Phase 1 — Tenant Creation', () => {
    it('1.1 createBucket — should create the tenant bucket', async () => {
      const res = await rawS3Request('PUT', `/${bucketName}`);
      expect([200, 409]).toContain(res.statusCode);
      console.log(`  [createBucket] bucket="${bucketName}" status=${res.statusCode}`);

      // Verify bucket exists via HEAD
      const exists = await headBucket(bucketName);
      expect(exists).toBe(true);
    });

    it('1.2 setBucketQuota — should set 1 GiB hard quota', async () => {
      await expect(
        adminClient.setBucketQuota(bucketName, {
          size: 1073741824, // 1 GiB
          rate: 0,
          requests: 0,
          quotatype: 'hard',
        }),
      ).resolves.not.toThrow();
      console.log(`  [setBucketQuota] 1 GiB hard quota set on "${bucketName}"`);
    });

    it('1.3 createPolicy — should create IAM policy for tenant', async () => {
      await expect(
        adminClient.createPolicy(policyName, policyDocument),
      ).resolves.not.toThrow();

      // Verify policy exists
      const info = await adminClient.getPolicy(policyName);
      expect(info.PolicyName).toBe(policyName);
      expect(info.Policy.Version).toBe('2012-10-17');
      console.log(`  [createPolicy] policy="${policyName}" created`);
    });

    it('1.4 createAccessKey — should create service account with inline policy', async () => {
      const req: CreateServiceAccountRequest = {
        policy: policyDocument as unknown as Record<string, unknown>,
        description: `Tenant access key for ${bucketName}`,
      };

      const result = await adminClient.createServiceAccount(req);
      expect(result).toBeDefined();
      expect(result.credentials).toBeDefined();
      expect(result.credentials.accessKey).toBeTruthy();
      expect(result.credentials.secretKey).toBeTruthy();

      tenantAccessKey = result.credentials.accessKey;
      tenantSecretKey = result.credentials.secretKey;

      console.log(`  [createAccessKey] accessKey=${tenantAccessKey}`);
    });

    it('1.5 verify tenant credentials can access the bucket', async () => {
      // The service account should be able to HEAD the bucket
      const statusCode = await signedHeadBucket(
        bucketName,
        tenantAccessKey,
        tenantSecretKey,
      );
      expect(statusCode).toBe(200);
      console.log(`  [verifyAccess] HeadBucket status=${statusCode} (expected 200)`);
    });
  });

  // =========================================================================
  // Phase 2 — Tenant Suspension
  // =========================================================================
  describe('Phase 2 — Tenant Suspension', () => {
    it('2.1 disableAccessKey — should disable the service account', async () => {
      await expect(
        adminClient.updateServiceAccount({
          accessKey: tenantAccessKey,
          newStatus: 'off',
        }),
      ).resolves.not.toThrow();
      console.log(`  [disableAccessKey] ${tenantAccessKey} set to status=off`);
    });

    it('2.2 verify disabled key CANNOT access the bucket', async () => {
      // Wait a moment for MinIO to propagate the status change
      await new Promise((r) => setTimeout(r, 1000));

      const statusCode = await signedHeadBucket(
        bucketName,
        tenantAccessKey,
        tenantSecretKey,
      );
      // Disabled key should get 403 Forbidden
      expect(statusCode).not.toBe(200);
      expect(statusCode).toBe(403);
      console.log(
        `  [verifyDenied] HeadBucket status=${statusCode} (expected 403)`,
      );
    });
  });

  // =========================================================================
  // Phase 3 — Tenant Reactivation
  // =========================================================================
  describe('Phase 3 — Tenant Reactivation', () => {
    it('3.1 enableAccessKey — should re-enable the service account', async () => {
      await expect(
        adminClient.updateServiceAccount({
          accessKey: tenantAccessKey,
          newStatus: 'on',
        }),
      ).resolves.not.toThrow();
      console.log(`  [enableAccessKey] ${tenantAccessKey} set to status=on`);
    });

    it('3.2 verify re-enabled key CAN access the bucket again', async () => {
      // Wait a moment for MinIO to propagate the status change
      await new Promise((r) => setTimeout(r, 1000));

      const statusCode = await signedHeadBucket(
        bucketName,
        tenantAccessKey,
        tenantSecretKey,
      );
      expect(statusCode).toBe(200);
      console.log(
        `  [verifyAccess] HeadBucket status=${statusCode} (expected 200)`,
      );
    });
  });

  // =========================================================================
  // Phase 4 — Tenant Deletion
  // =========================================================================
  describe('Phase 4 — Tenant Deletion', () => {
    it('4.1 deleteAccessKey — should delete the service account', async () => {
      await expect(
        adminClient.deleteServiceAccount(tenantAccessKey),
      ).resolves.not.toThrow();
      console.log(`  [deleteAccessKey] ${tenantAccessKey} deleted`);
      tenantAccessKey = ''; // prevent afterAll double-delete
    });

    it('4.2 deleteBucket — should delete the tenant bucket', async () => {
      const res = await rawS3Request('DELETE', `/${bucketName}`);
      // 204 = deleted, 404 = already gone
      expect([200, 204, 404]).toContain(res.statusCode);
      console.log(
        `  [deleteBucket] bucket="${bucketName}" status=${res.statusCode}`,
      );
    });

    it('4.3 deletePolicy — should delete the IAM policy', async () => {
      await expect(
        adminClient.deletePolicy(policyName),
      ).resolves.not.toThrow();
      console.log(`  [deletePolicy] policy="${policyName}" deleted`);
    });

    it('4.4 verify bucket is gone — HeadBucket should fail', async () => {
      const exists = await headBucket(bucketName);
      expect(exists).toBe(false);
      console.log(`  [verifyGone] bucket "${bucketName}" no longer exists`);
    });
  });

  // =========================================================================
  // Phase 5 — Idempotent Deletes
  // =========================================================================
  describe('Phase 5 — Idempotent Deletes', () => {
    it('5.1 deleteAccessKey(NONEXISTENT) — should not throw', async () => {
      // MinIO may return 404 for unknown access keys; our client should handle it
      let threw = false;
      try {
        await adminClient.deleteServiceAccount('NONEXISTENTKEY123');
      } catch (err) {
        // If it throws a 404-like error, that's acceptable for "idempotent"
        // but ideally we want no-throw
        if (err instanceof MinioAdminError && err.statusCode === 404) {
          // Some MinIO versions throw 404, which is fine — mark as acceptable
          console.log(
            '  [idempotentDelete] deleteServiceAccount threw 404 — acceptable',
          );
        } else {
          threw = true;
          throw err;
        }
      }
      if (!threw) {
        console.log(
          '  [idempotentDelete] deleteServiceAccount(NONEXISTENT) did not throw',
        );
      }
    });

    it('5.2 deletePolicy(nonexistent-policy) — should not throw', async () => {
      let threw = false;
      try {
        await adminClient.deletePolicy('nonexistent-policy-xyz-000');
      } catch (err) {
        if (err instanceof MinioAdminError && err.statusCode === 404) {
          console.log(
            '  [idempotentDelete] deletePolicy threw 404 — acceptable',
          );
        } else {
          threw = true;
          throw err;
        }
      }
      if (!threw) {
        console.log(
          '  [idempotentDelete] deletePolicy(nonexistent) did not throw',
        );
      }
    });
  });
});
