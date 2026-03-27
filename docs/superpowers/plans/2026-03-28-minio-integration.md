# MinIO Integration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stub `MinioService` with real MinIO Admin API + S3 calls so tenant provisioning (create bucket, policy, access keys, quota) works against a real MinIO instance.

**Architecture:** Copy the proven admin client from `feat/minio-admin-client` spike into this branch. Add `updateServiceAccount` method for enable/disable. Rewrite `MinioService` to use both the `MinioAdminClient` (for IAM operations) and `@aws-sdk/client-s3` (for bucket operations). Add `setBucketQuota` call to `TenantsService.create`. Integration tests verify the full tenant lifecycle against a real MinIO container.

**Tech Stack:** NestJS 11, `@aws-sdk/client-s3` (already installed), `MinioAdminClient` (from spike), `argon2` (new dep), Jest, Docker Compose.

**Branch:** `feat/minio-integration` (from `origin/feat/systems-tenants-crud`)

---

## File Structure

```
backend/src/modules/minio/
├── minio.module.ts          # MODIFY: add ConfigModule import
├── minio.service.ts          # REWRITE: real S3 + Admin API calls
├── minio-admin.client.ts     # COPY from spike (add updateServiceAccount)
├── minio-admin.crypto.ts     # COPY from spike (no changes)
├── minio-admin.types.ts      # COPY from spike (add UpdateServiceAccountRequest)
└── __tests__/
    └── minio.service.integration.spec.ts  # CREATE: tenant lifecycle tests

backend/src/modules/tenants/
└── tenants.service.ts        # MODIFY: add setBucketQuota call in create flow

docker-compose.test.yml       # CREATE: MinIO test container
```

---

## Task 1: Copy Admin Client Files + Add Dependencies

**Files:**
- Create: `backend/src/modules/minio/minio-admin.client.ts`
- Create: `backend/src/modules/minio/minio-admin.crypto.ts`
- Create: `backend/src/modules/minio/minio-admin.types.ts`
- Modify: `backend/package.json`

- [ ] **Step 1: Copy admin client files from spike branch**

```bash
cd /path/to/bucketui
git checkout origin/feat/minio-admin-client -- \
  backend/src/modules/minio/minio-admin.client.ts \
  backend/src/modules/minio/minio-admin.crypto.ts \
  backend/src/modules/minio/minio-admin.types.ts
```

- [ ] **Step 2: Install argon2**

```bash
cd backend && npm install argon2
```

- [ ] **Step 3: Add `UpdateServiceAccountRequest` type to minio-admin.types.ts**

Add after the `CreateServiceAccountResponse` interface:

```typescript
export interface UpdateServiceAccountRequest {
  accessKey: string;
  newPolicy?: Record<string, unknown>;
  newSecretKey?: string;
  newStatus?: 'on' | 'off';
  newName?: string;
  newDescription?: string;
  newExpiration?: string;
}
```

- [ ] **Step 4: Add `updateServiceAccount` method to minio-admin.client.ts**

Add after the `deleteServiceAccount` method:

```typescript
  async updateServiceAccount(req: UpdateServiceAccountRequest): Promise<void> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    await this.adminRequest('POST', '/update-service-account', encrypted);
  }
```

Also update the imports at the top of the file to include `UpdateServiceAccountRequest`:

```typescript
import type {
  MinioAdminConfig,
  AdminApiVersion,
  ServerInfo,
  HealthResult,
  IamPolicy,
  PolicyInfo,
  BucketQuota,
  AddUserRequest,
  CreateServiceAccountRequest,
  CreateServiceAccountResponse,
  UpdateServiceAccountRequest,
  PolicyAttachRequest,
  PolicyAttachResponse,
} from './minio-admin.types';
```

- [ ] **Step 5: Verify TypeScript compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No new errors (existing codebase errors are OK)

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/minio/minio-admin.client.ts \
       backend/src/modules/minio/minio-admin.crypto.ts \
       backend/src/modules/minio/minio-admin.types.ts \
       backend/package.json backend/package-lock.json
git commit -m "feat: copy admin client from spike, add updateServiceAccount method"
```

---

## Task 2: Rewrite MinioService with Real API Calls

**Files:**
- Modify: `backend/src/modules/minio/minio.service.ts`
- Modify: `backend/src/modules/minio/minio.module.ts`

- [ ] **Step 1: Rewrite minio.service.ts**

Replace the entire file with:

```typescript
import {
  CreateBucketCommand,
  DeleteBucketCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MinioAdminClient, MinioAdminError } from './minio-admin.client';
import type { IamPolicy } from './minio-admin.types';

type CreateMinioAccessKeyParams = {
  policyName: string;
  description?: string;
  expiresAt?: Date;
};

type MinioAccessKeyCredentials = {
  accessKey: string;
  secretKey: string;
};

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly s3: S3Client;
  private readonly admin: MinioAdminClient;
  private readonly logger = new Logger(MinioService.name);

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>(
      'S3_ENDPOINT',
      'http://localhost:9000',
    );
    const accessKey = this.configService.get<string>(
      'S3_ACCESS_KEY',
      'minioadmin',
    );
    const secretKey = this.configService.get<string>(
      'S3_SECRET_KEY',
      'minioadmin',
    );

    this.s3 = new S3Client({
      region: this.configService.get<string>('S3_REGION', 'us-east-1'),
      endpoint,
      credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
      forcePathStyle:
        this.configService.get<string>('S3_FORCE_PATH_STYLE', 'true') ===
        'true',
    });

    // Parse endpoint for admin client (needs host:port, not full URL)
    const url = new URL(endpoint);
    this.admin = new MinioAdminClient({
      endpoint: url.host,
      useSSL: url.protocol === 'https:',
      accessKey,
      secretKey,
    });
  }

  async onModuleInit() {
    try {
      const alive = await this.admin.livenessCheck();
      this.logger.log(`MinIO connection: ${alive ? 'OK' : 'FAILED'}`);
    } catch (error) {
      this.logger.warn(`MinIO not reachable at startup: ${error}`);
    }
  }

  getClient(): S3Client {
    return this.s3;
  }

  // =====================================================
  // S3 Bucket Operations
  // =====================================================

  async createBucket(bucketName: string): Promise<void> {
    await this.s3.send(new CreateBucketCommand({ Bucket: bucketName }));
    this.logger.log(`Created bucket: ${bucketName}`);
  }

  async deleteBucket(bucketName: string): Promise<void> {
    // Empty the bucket first (required by S3 API)
    await this.emptyBucket(bucketName);
    await this.s3.send(new DeleteBucketCommand({ Bucket: bucketName }));
    this.logger.log(`Deleted bucket: ${bucketName}`);
  }

  private async emptyBucket(bucketName: string): Promise<void> {
    let continuationToken: string | undefined;
    do {
      const list = await this.s3.send(
        new ListObjectsV2Command({
          Bucket: bucketName,
          ContinuationToken: continuationToken,
        }),
      );

      if (list.Contents && list.Contents.length > 0) {
        await this.s3.send(
          new DeleteObjectsCommand({
            Bucket: bucketName,
            Delete: {
              Objects: list.Contents.map((obj) => ({ Key: obj.Key })),
            },
          }),
        );
      }

      continuationToken = list.IsTruncated
        ? list.NextContinuationToken
        : undefined;
    } while (continuationToken);
  }

  // =====================================================
  // Admin API: Policy Management
  // =====================================================

  async createPolicy(
    policyName: string,
    policyDocument: Record<string, unknown>,
  ): Promise<void> {
    await this.admin.createPolicy(policyName, policyDocument as IamPolicy);
    this.logger.log(`Created policy: ${policyName}`);
  }

  async deletePolicy(policyName: string): Promise<void> {
    try {
      await this.admin.deletePolicy(policyName);
      this.logger.log(`Deleted policy: ${policyName}`);
    } catch (error) {
      if (error instanceof MinioAdminError && error.statusCode === 404) {
        this.logger.warn(`Policy ${policyName} not found, skipping delete`);
        return;
      }
      throw error;
    }
  }

  // =====================================================
  // Admin API: Service Account (Access Key) Management
  // =====================================================

  async createAccessKey(
    params: CreateMinioAccessKeyParams,
  ): Promise<MinioAccessKeyCredentials> {
    // Get the policy document from the named policy we just created
    const policyInfo = await this.admin.getPolicy(params.policyName);

    const result = await this.admin.createServiceAccount({
      policy: policyInfo.Policy as unknown as Record<string, unknown>,
      description: params.description,
      expiration: params.expiresAt?.toISOString(),
    });

    this.logger.log(
      `Created access key: ${result.credentials.accessKey} with policy: ${params.policyName}`,
    );

    return {
      accessKey: result.credentials.accessKey,
      secretKey: result.credentials.secretKey,
    };
  }

  async disableAccessKey(accessKey: string): Promise<void> {
    await this.admin.updateServiceAccount({
      accessKey,
      newStatus: 'off',
    });
    this.logger.log(`Disabled access key: ${accessKey}`);
  }

  async enableAccessKey(accessKey: string): Promise<void> {
    await this.admin.updateServiceAccount({
      accessKey,
      newStatus: 'on',
    });
    this.logger.log(`Enabled access key: ${accessKey}`);
  }

  async deleteAccessKey(accessKey: string): Promise<void> {
    try {
      await this.admin.deleteServiceAccount(accessKey);
      this.logger.log(`Deleted access key: ${accessKey}`);
    } catch (error) {
      if (error instanceof MinioAdminError && error.statusCode === 404) {
        this.logger.warn(`Access key ${accessKey} not found, skipping delete`);
        return;
      }
      throw error;
    }
  }

  // =====================================================
  // Admin API: Bucket Quota
  // =====================================================

  async setBucketQuota(bucketName: string, sizeBytes: number): Promise<void> {
    await this.admin.setBucketQuota(bucketName, {
      size: sizeBytes,
      rate: 0,
      requests: 0,
      quotatype: 'hard',
    });
    this.logger.log(
      `Set quota on ${bucketName}: ${sizeBytes} bytes`,
    );
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No new errors

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/minio/minio.service.ts
git commit -m "feat: replace MinioService stubs with real S3 + Admin API calls"
```

---

## Task 3: Add setBucketQuota to Tenant Creation

**Files:**
- Modify: `backend/src/modules/tenants/tenants.service.ts:133-134`

- [ ] **Step 1: Add setBucketQuota call after bucket creation**

In `tenants.service.ts`, inside the `create` method, add the quota call after `createBucket` (around line 134):

Find:
```typescript
      await this.minioService.createBucket(bucket.bucketName);
      bucketCreated = true;
```

Replace with:
```typescript
      await this.minioService.createBucket(bucket.bucketName);
      bucketCreated = true;

      if (tenant.quotaBytes) {
        await this.minioService.setBucketQuota(
          bucket.bucketName,
          tenant.quotaBytes,
        );
      }
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No new errors

- [ ] **Step 3: Commit**

```bash
git add backend/src/modules/tenants/tenants.service.ts
git commit -m "feat: add setBucketQuota call during tenant provisioning"
```

---

## Task 4: Docker Compose Test Infrastructure

**Files:**
- Create: `docker-compose.test.yml`

- [ ] **Step 1: Create docker-compose.test.yml**

```yaml
# docker-compose.test.yml
# MinIO test container for integration/contract tests
# Usage: docker compose -f docker-compose.test.yml up -d
services:
  minio:
    image: minio/minio:latest
    container_name: bucketui-test-minio
    ports:
      - "9100:9000"
      - "9101:9001"
    environment:
      MINIO_ROOT_USER: minioadmin
      MINIO_ROOT_PASSWORD: minioadmin
    command: server /data --console-address ":9001"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/live"]
      interval: 5s
      timeout: 5s
      retries: 5
```

- [ ] **Step 2: Start container and verify**

```bash
docker compose -f docker-compose.test.yml up -d
sleep 3
curl -sf http://localhost:9100/minio/health/live && echo " OK"
```

- [ ] **Step 3: Commit**

```bash
git add docker-compose.test.yml
git commit -m "feat: add docker-compose.test.yml for MinIO integration tests"
```

---

## Task 5: Integration Tests — Tenant Lifecycle

**Files:**
- Create: `backend/src/modules/minio/__tests__/minio.service.integration.spec.ts`

These tests verify the full MinioService against a real MinIO instance — the same operations TenantsService would call during tenant create/suspend/reactivate/delete.

- [ ] **Step 1: Create the integration test file**

```typescript
// backend/src/modules/minio/__tests__/minio.service.integration.spec.ts
import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { MinioService } from '../minio.service';
import { MinioAdminClient } from '../minio-admin.client';
import { S3Client, HeadBucketCommand } from '@aws-sdk/client-s3';

/**
 * Integration tests for MinioService against a real MinIO instance.
 *
 * Prerequisites:
 *   docker compose -f docker-compose.test.yml up -d
 *
 * Run:
 *   S3_ENDPOINT=http://localhost:9100 npx jest --testPathPattern=minio.service.integration --verbose --runInBand
 */

const TEST_ENDPOINT = process.env.S3_ENDPOINT || 'http://localhost:9100';

describe('MinioService — Integration Tests (Tenant Lifecycle)', () => {
  let service: MinioService;
  const ts = Date.now();
  const systemSlug = 'erp';
  const tenantSlug = `tenant-${ts}`;
  const bucketName = `${systemSlug}-${tenantSlug}`;
  const policyName = `${systemSlug}-${tenantSlug}-policy`;
  const policyDocument = {
    Version: '2012-10-17' as const,
    Statement: [
      {
        Effect: 'Allow' as const,
        Action: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:ListBucket'],
        Resource: [
          `arn:aws:s3:::${bucketName}`,
          `arn:aws:s3:::${bucketName}/*`,
        ],
      },
    ],
  };

  let createdAccessKey: string;
  let createdSecretKey: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              S3_ENDPOINT: TEST_ENDPOINT,
              S3_ACCESS_KEY: 'minioadmin',
              S3_SECRET_KEY: 'minioadmin',
              S3_REGION: 'us-east-1',
              S3_FORCE_PATH_STYLE: 'true',
            }),
          ],
        }),
      ],
      providers: [MinioService],
    }).compile();

    service = module.get(MinioService);
  });

  // =====================================================
  // Phase 1: Tenant Creation Flow
  // (matches TenantsService.create ordering)
  // =====================================================

  describe('Phase 1 — Tenant Creation', () => {
    it('should create a bucket', async () => {
      await service.createBucket(bucketName);
      // Verify bucket exists via S3 HEAD
      const s3 = service.getClient();
      const head = await s3.send(new HeadBucketCommand({ Bucket: bucketName }));
      expect(head.$metadata.httpStatusCode).toBe(200);
    });

    it('should set bucket quota', async () => {
      await service.setBucketQuota(bucketName, 1073741824); // 1 GiB
      // No error = success (quota verified indirectly via admin API)
    });

    it('should create a policy', async () => {
      await service.createPolicy(policyName, policyDocument);
      // No error = success
    });

    it('should create an access key with the policy', async () => {
      const credentials = await service.createAccessKey({
        policyName,
        description: 'Integration test key',
      });

      expect(credentials.accessKey).toBeDefined();
      expect(credentials.accessKey.length).toBeGreaterThan(0);
      expect(credentials.secretKey).toBeDefined();
      expect(credentials.secretKey.length).toBeGreaterThan(0);

      createdAccessKey = credentials.accessKey;
      createdSecretKey = credentials.secretKey;
    });

    it('created key should be able to access the bucket', async () => {
      // Verify the access key works by creating a new S3 client with it
      const tenantS3 = new S3Client({
        region: 'us-east-1',
        endpoint: TEST_ENDPOINT,
        credentials: {
          accessKeyId: createdAccessKey,
          secretAccessKey: createdSecretKey,
        },
        forcePathStyle: true,
      });

      const head = await tenantS3.send(
        new HeadBucketCommand({ Bucket: bucketName }),
      );
      expect(head.$metadata.httpStatusCode).toBe(200);
      tenantS3.destroy();
    });
  });

  // =====================================================
  // Phase 2: Tenant Suspension Flow
  // (matches TenantsService.update with status=suspended)
  // =====================================================

  describe('Phase 2 — Tenant Suspension', () => {
    it('should disable the access key', async () => {
      await service.disableAccessKey(createdAccessKey);
      // No error = success
    });

    it('disabled key should NOT be able to access the bucket', async () => {
      const tenantS3 = new S3Client({
        region: 'us-east-1',
        endpoint: TEST_ENDPOINT,
        credentials: {
          accessKeyId: createdAccessKey,
          secretAccessKey: createdSecretKey,
        },
        forcePathStyle: true,
      });

      await expect(
        tenantS3.send(new HeadBucketCommand({ Bucket: bucketName })),
      ).rejects.toThrow();
      tenantS3.destroy();
    });
  });

  // =====================================================
  // Phase 3: Tenant Reactivation Flow
  // (matches TenantsService.update with status=active from suspended)
  // =====================================================

  describe('Phase 3 — Tenant Reactivation', () => {
    it('should re-enable the access key', async () => {
      await service.enableAccessKey(createdAccessKey);
    });

    it('re-enabled key should access the bucket again', async () => {
      const tenantS3 = new S3Client({
        region: 'us-east-1',
        endpoint: TEST_ENDPOINT,
        credentials: {
          accessKeyId: createdAccessKey,
          secretAccessKey: createdSecretKey,
        },
        forcePathStyle: true,
      });

      const head = await tenantS3.send(
        new HeadBucketCommand({ Bucket: bucketName }),
      );
      expect(head.$metadata.httpStatusCode).toBe(200);
      tenantS3.destroy();
    });
  });

  // =====================================================
  // Phase 4: Tenant Deletion Flow
  // (matches TenantsService.remove ordering)
  // =====================================================

  describe('Phase 4 — Tenant Deletion', () => {
    it('should delete the access key', async () => {
      await service.deleteAccessKey(createdAccessKey);
    });

    it('should delete the bucket', async () => {
      await service.deleteBucket(bucketName);
      // Verify bucket is gone
      const s3 = service.getClient();
      await expect(
        s3.send(new HeadBucketCommand({ Bucket: bucketName })),
      ).rejects.toThrow();
    });

    it('should delete the policy', async () => {
      await service.deletePolicy(policyName);
    });
  });

  // =====================================================
  // Phase 5: Idempotent Deletes
  // =====================================================

  describe('Phase 5 — Idempotent Deletes', () => {
    it('should not throw when deleting non-existent access key', async () => {
      await service.deleteAccessKey('NONEXISTENT_KEY');
    });

    it('should not throw when deleting non-existent policy', async () => {
      await service.deletePolicy('nonexistent-policy');
    });
  });
});
```

- [ ] **Step 2: Ensure MinIO test container is running**

```bash
docker compose -f docker-compose.test.yml up -d
```

- [ ] **Step 3: Run integration tests**

```bash
cd backend && S3_ENDPOINT=http://localhost:9100 npx jest --testPathPattern=minio.service.integration --verbose --runInBand
```

Expected: All tests PASS. If `updateServiceAccount` (enable/disable) fails, this is the key finding — document the exact error.

- [ ] **Step 4: Stop test container**

```bash
docker compose -f docker-compose.test.yml down
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/minio/__tests__/minio.service.integration.spec.ts
git commit -m "feat: add integration tests for tenant lifecycle against real MinIO"
```

---

## Task 6: Push Branch and Create PR

- [ ] **Step 1: Verify all tests pass**

```bash
cd backend && npx jest --verbose 2>&1 | tail -20
```

- [ ] **Step 2: Push and create PR**

```bash
git push -u origin feat/minio-integration
```

```bash
gh pr create --repo myagentteam/bucketui --base feat/systems-tenants-crud --head feat/minio-integration \
  --title "feat: integrate MinIO Admin API into tenant lifecycle" \
  --body "$(cat <<'EOF'
## Summary

- Replaced stub `MinioService` with real MinIO Admin API + S3 calls
- Tenant create: bucket (S3) → quota (Admin) → policy (Admin) → access key (Admin)
- Tenant suspend: disable access keys via `updateServiceAccount`
- Tenant delete: delete access keys → empty & delete bucket → delete policy
- Integration tests verify full lifecycle against real MinIO container

## Changes

- **Copied** `minio-admin.client.ts`, `minio-admin.crypto.ts`, `minio-admin.types.ts` from spike branch
- **Added** `updateServiceAccount` method (encrypted endpoint) for enable/disable
- **Rewrote** `minio.service.ts` — real S3 + Admin API calls with error handling
- **Modified** `tenants.service.ts` — added `setBucketQuota` call during provisioning
- **Created** `docker-compose.test.yml` + integration test suite

## Test Plan

- [ ] `docker compose -f docker-compose.test.yml up -d`
- [ ] `cd backend && S3_ENDPOINT=http://localhost:9100 npx jest --testPathPattern=minio.service.integration --verbose --runInBand`
- [ ] Verify all lifecycle phases pass (create → suspend → reactivate → delete)

Refs: #1

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```
