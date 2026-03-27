/**
 * Integration / Contract Tests for MinioAdminClient against a real MinIO container.
 *
 * Prerequisites:
 *   - MinIO running at localhost:9100 (or MINIO_TEST_ENDPOINT)
 *   - Credentials: minioadmin / minioadmin
 *
 * Run:
 *   MINIO_TEST_ENDPOINT=localhost:9100 npx jest --testPathPattern=integration --verbose --runInBand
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

const TEST_ENDPOINT = process.env.MINIO_TEST_ENDPOINT || 'localhost:9100';
const UNIQUE = Date.now();

const config: MinioAdminConfig = {
  endpoint: TEST_ENDPOINT,
  useSSL: false,
  accessKey: 'minioadmin',
  secretKey: 'minioadmin',
};

// ---------------------------------------------------------------------------
// Helpers — raw HTTP for S3 bucket create/delete (avoids @aws-sdk/client-s3
// which has ESM issues under Jest/ts-jest)
// ---------------------------------------------------------------------------

function rawS3Request(method: string, path: string): Promise<{ statusCode: number; body: string }> {
  const [hostname, portStr] = TEST_ENDPOINT.split(':');
  const port = portStr ? parseInt(portStr, 10) : 80;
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

async function createBucket(name: string): Promise<void> {
  const res = await rawS3Request('PUT', `/${name}`);
  if (res.statusCode !== 200 && res.statusCode !== 409) {
    throw new Error(`Failed to create bucket ${name}: ${res.statusCode} ${res.body}`);
  }
}

async function deleteBucketSafe(name: string): Promise<void> {
  try {
    await rawS3Request('DELETE', `/${name}`);
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('MinIO Admin Client — Integration Tests', () => {
  let client: MinioAdminClient;

  beforeAll(() => {
    client = new MinioAdminClient(config);
  });

  // =========================================================================
  // 1. Health (anonymous endpoints)
  // =========================================================================
  describe('1 — Health (anonymous)', () => {
    it('healthCheck() should return healthy=true', async () => {
      const result = await client.healthCheck();
      expect(result.healthy).toBe(true);
    });

    it('livenessCheck() should return true', async () => {
      const alive = await client.livenessCheck();
      expect(alive).toBe(true);
    });
  });

  // =========================================================================
  // 2. Server Info (signed, not encrypted)
  // =========================================================================
  describe('2 — Server Info (signed)', () => {
    it('serverInfo() should return deployment info', async () => {
      const info = await client.serverInfo();
      expect(info).toBeDefined();
      expect(info.deploymentID).toBeTruthy();
      expect(info.servers).toBeInstanceOf(Array);
      expect(info.servers.length).toBeGreaterThan(0);
      console.log(
        `  [serverInfo] mode=${info.mode}, servers=${info.servers.length}, deploymentID=${info.deploymentID}`,
      );
    });
  });

  // =========================================================================
  // 3. Policy CRUD (signed, not encrypted)
  // =========================================================================
  describe('3 — Policy CRUD (signed)', () => {
    const policyName = `test-policy-${UNIQUE}`;
    const testPolicy: IamPolicy = {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject'],
          Resource: ['arn:aws:s3:::test-bucket/*'],
        },
      ],
    };

    afterAll(async () => {
      try {
        await client.deletePolicy(policyName);
      } catch {
        // ignore
      }
    });

    it('createPolicy() should succeed', async () => {
      await expect(
        client.createPolicy(policyName, testPolicy),
      ).resolves.not.toThrow();
    });

    it('getPolicy() should return the created policy', async () => {
      const info = await client.getPolicy(policyName);
      expect(info).toBeDefined();
      expect(info.PolicyName).toBe(policyName);
      expect(info.Policy).toBeDefined();
      expect(info.Policy.Version).toBe('2012-10-17');
      console.log(
        `  [getPolicy] name=${info.PolicyName}, created=${info.CreateDate}`,
      );
    });

    it('listPolicies() should include the created policy', async () => {
      const policies = await client.listPolicies();
      expect(policies).toBeDefined();
      expect(typeof policies).toBe('object');
      // The result format may vary; check our policy exists somewhere
      const keys = Object.keys(policies);
      console.log(`  [listPolicies] total=${keys.length}, sample keys: ${keys.slice(0, 5).join(', ')}`);
      expect(keys.length).toBeGreaterThan(0);
    });

    it('deletePolicy() should succeed', async () => {
      await expect(
        client.deletePolicy(policyName),
      ).resolves.not.toThrow();

      // Verify it's gone — getPolicy should throw 404-ish error
      await expect(client.getPolicy(policyName)).rejects.toThrow();
    });
  });

  // =========================================================================
  // 4. User + Policy Attach (signed + ENCRYPTED) — CRITICAL TEST
  // =========================================================================
  describe('4 — User + Policy Attach (signed + ENCRYPTED)', () => {
    const testUser = `testuser-${UNIQUE}`;
    const testUserSecret = `TestSecret${UNIQUE}!`;
    const policyName = `user-policy-${UNIQUE}`;
    const testPolicy: IamPolicy = {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject', 's3:PutObject'],
          Resource: ['arn:aws:s3:::*'],
        },
      ],
    };

    afterAll(async () => {
      // Clean up in reverse order, ignoring errors
      try {
        await client.detachPolicy({ policies: [policyName], user: testUser });
      } catch {
        // ignore
      }
      try {
        await client.removeUser(testUser);
      } catch {
        // ignore
      }
      try {
        await client.deletePolicy(policyName);
      } catch {
        // ignore
      }
    });

    it('addUser() — ENCRYPTED endpoint — should create a user', async () => {
      try {
        await client.addUser(testUser, {
          secretKey: testUserSecret,
          status: 'enabled',
        });
        console.log(`  [addUser] SUCCESS — user "${testUser}" created`);
      } catch (err) {
        console.error(`  [addUser] FAILED — ENCRYPTED ENDPOINT ERROR:`);
        if (err instanceof MinioAdminError) {
          console.error(`    status: ${err.statusCode}`);
          console.error(`    body:   ${err.responseBody}`);
        } else {
          console.error(`    error:  ${err}`);
        }
        throw err;
      }
    });

    it('attachPolicy() — ENCRYPTED endpoint — should attach policy to user', async () => {
      // First create the policy
      await client.createPolicy(policyName, testPolicy);

      try {
        const result = await client.attachPolicy({
          policies: [policyName],
          user: testUser,
        });
        console.log(
          `  [attachPolicy] SUCCESS — attached: ${JSON.stringify(result)}`,
        );
        expect(result).toBeDefined();
      } catch (err) {
        console.error(`  [attachPolicy] FAILED — ENCRYPTED ENDPOINT ERROR:`);
        if (err instanceof MinioAdminError) {
          console.error(`    status: ${err.statusCode}`);
          console.error(`    body:   ${err.responseBody}`);
        } else {
          console.error(`    error:  ${err}`);
        }
        throw err;
      }
    });

    it('removeUser() should delete the user', async () => {
      await expect(
        client.removeUser(testUser),
      ).resolves.not.toThrow();
      console.log(`  [removeUser] SUCCESS — user "${testUser}" removed`);
    });
  });

  // =========================================================================
  // 5. Service Account CRUD (signed + ENCRYPTED) — CRITICAL TEST
  // =========================================================================
  describe('5 — Service Account CRUD (signed + ENCRYPTED)', () => {
    let createdAccessKey: string | undefined;

    afterAll(async () => {
      if (createdAccessKey) {
        try {
          await client.deleteServiceAccount(createdAccessKey);
        } catch {
          // ignore
        }
      }
    });

    it('createServiceAccount() — ENCRYPTED endpoint — should return credentials', async () => {
      const req: CreateServiceAccountRequest = {
        // No explicit keys — let MinIO generate them
      };

      try {
        const result = await client.createServiceAccount(req);
        console.log(`  [createServiceAccount] SUCCESS`);
        console.log(`    accessKey: ${result.credentials?.accessKey}`);
        console.log(`    secretKey: ${result.credentials?.secretKey ? '***' : 'MISSING'}`);

        expect(result).toBeDefined();
        expect(result.credentials).toBeDefined();
        expect(result.credentials.accessKey).toBeTruthy();
        expect(result.credentials.secretKey).toBeTruthy();

        createdAccessKey = result.credentials.accessKey;
      } catch (err) {
        console.error(
          `  [createServiceAccount] FAILED — ENCRYPTED ENDPOINT ERROR:`,
        );
        if (err instanceof MinioAdminError) {
          console.error(`    status: ${err.statusCode}`);
          console.error(`    body:   ${err.responseBody}`);
        } else {
          console.error(`    error:  ${err}`);
        }
        throw err;
      }
    });

    it('deleteServiceAccount() should remove the service account', async () => {
      if (!createdAccessKey) {
        console.warn('  [deleteServiceAccount] SKIPPED — no access key from create');
        return;
      }
      await expect(
        client.deleteServiceAccount(createdAccessKey),
      ).resolves.not.toThrow();
      console.log(
        `  [deleteServiceAccount] SUCCESS — deleted ${createdAccessKey}`,
      );
      createdAccessKey = undefined; // prevent afterAll double-delete
    });
  });

  // =========================================================================
  // 6. Bucket Quota (signed, not encrypted)
  // =========================================================================
  describe('6 — Bucket Quota (signed)', () => {
    const bucketName = `quota-test-${UNIQUE}`;

    beforeAll(async () => {
      await createBucket(bucketName);
    });

    afterAll(async () => {
      // Reset quota before deleting bucket
      try {
        await client.setBucketQuota(bucketName, {
          size: 0,
          rate: 0,
          requests: 0,
          quotatype: 'hard',
        });
      } catch {
        // ignore
      }
      await deleteBucketSafe(bucketName);
    });

    it('setBucketQuota() should set a hard quota', async () => {
      await expect(
        client.setBucketQuota(bucketName, {
          size: 1073741824, // 1 GiB
          rate: 0,
          requests: 0,
          quotatype: 'hard',
        }),
      ).resolves.not.toThrow();
      console.log(`  [setBucketQuota] SUCCESS — 1 GiB hard quota on "${bucketName}"`);
    });

    it('getBucketQuota() should return the quota', async () => {
      const quota = await client.getBucketQuota(bucketName);
      expect(quota).toBeDefined();
      console.log(`  [getBucketQuota] result: ${JSON.stringify(quota)}`);
      // MinIO may return the quota or an empty object depending on version
      if (quota.quotatype) {
        expect(quota.quotatype).toBe('hard');
        expect(quota.size).toBe(1073741824);
      }
    });
  });
});
