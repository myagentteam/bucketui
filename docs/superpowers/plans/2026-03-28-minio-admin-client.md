# MinIO Admin API TypeScript Client — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript client that calls MinIO Admin API endpoints (`/minio/admin/v3/`), proving feasibility of managing MinIO programmatically from NestJS without the Go `madmin` SDK.

**Architecture:** Standalone NestJS module (`MinioAdminModule`) containing a low-level HTTP client with AWS SigV4 signing and Argon2id+AES-256-GCM payload encryption (matching `madmin-go`'s wire format). Unencrypted endpoints (policies, quota, health) are implemented first to prove connectivity, then encrypted endpoints (users, service accounts, policy attach) are layered on top. Contract tests run against a real MinIO container via `docker-compose.test.yml`.

**Tech Stack:** NestJS 11, TypeScript 5, `@aws-sdk/signature-v4` + `@smithy/hash-node` for SigV4, `argon2` for KDF, Node.js `crypto` for AES-256-GCM, Jest for tests, Docker Compose + `pgsty/minio:latest` for integration testing.

**Key research finding:** The Admin API defaults to `/v4` (not `/v3` as stated in the design spec). The client falls back to `/v3` on HTTP 426. We target `/v4` with `/v3` fallback. Several endpoints (add-user, service-accounts, policy attach/detach) encrypt request/response bodies using the admin secret key as password to Argon2id KDF → AES-256-GCM. This is the primary feasibility risk.

---

## File Structure

```
backend/
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── nest-cli.json
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   └── modules/
│       └── minio/
│           ├── minio-admin.module.ts
│           ├── minio-admin.service.ts          # NestJS injectable wrapper
│           ├── minio-admin.client.ts           # Low-level HTTP client (SigV4, version negotiation)
│           ├── minio-admin.crypto.ts           # Encrypt/decrypt matching madmin-go format
│           ├── minio-admin.types.ts            # All request/response types
│           └── __tests__/
│               ├── minio-admin.client.spec.ts  # Unit tests (mocked HTTP)
│               ├── minio-admin.crypto.spec.ts  # Unit tests (known test vectors)
│               └── minio-admin.integration.spec.ts  # Contract tests vs real MinIO
├── jest.config.ts
docker-compose.test.yml
```

---

## Task 1: NestJS Backend Scaffold

**Files:**
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`
- Create: `backend/tsconfig.build.json`
- Create: `backend/nest-cli.json`
- Create: `backend/src/main.ts`
- Create: `backend/src/app.module.ts`
- Create: `backend/jest.config.ts`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "bucketui-backend",
  "version": "0.0.1",
  "private": true,
  "scripts": {
    "build": "nest build",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "test": "jest",
    "test:integration": "jest --config jest.config.ts --testPathPattern=integration"
  },
  "dependencies": {
    "@nestjs/common": "^11.0.0",
    "@nestjs/core": "^11.0.0",
    "@nestjs/platform-express": "^11.0.0",
    "reflect-metadata": "^0.2.0",
    "rxjs": "^7.8.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^11.0.0",
    "@nestjs/testing": "^11.0.0",
    "@types/jest": "^29.5.0",
    "@types/node": "^20.0.0",
    "jest": "^29.7.0",
    "ts-jest": "^29.3.0",
    "ts-node": "^10.9.0",
    "typescript": "^5.7.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "module": "commonjs",
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2021",
    "sourceMap": true,
    "outDir": "./dist",
    "baseUrl": "./",
    "incremental": true,
    "skipLibCheck": true,
    "strictNullChecks": true,
    "noImplicitAny": true,
    "strictBindCallApply": true,
    "forceConsistentCasingInFileNames": true,
    "noFallthroughCasesInSwitch": true,
    "resolveJsonModule": true,
    "esModuleInterop": true
  }
}
```

- [ ] **Step 3: Create tsconfig.build.json**

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["node_modules", "dist", "**/*.spec.ts", "**/__tests__/**"]
}
```

- [ ] **Step 4: Create nest-cli.json**

```json
{
  "$schema": "https://json.schemastore.org/nest-cli",
  "collection": "@nestjs/schematics",
  "sourceRoot": "src",
  "compilerOptions": {
    "deleteOutDir": true
  }
}
```

- [ ] **Step 5: Create src/main.ts**

```typescript
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(4000);
}
bootstrap();
```

- [ ] **Step 6: Create src/app.module.ts**

```typescript
import { Module } from '@nestjs/common';
import { MinioAdminModule } from './modules/minio/minio-admin.module';

@Module({
  imports: [MinioAdminModule],
})
export class AppModule {}
```

- [ ] **Step 7: Create jest.config.ts**

```typescript
import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: ['**/*.ts', '!**/*.spec.ts', '!main.ts'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};

export default config;
```

- [ ] **Step 8: Install dependencies**

Run: `cd backend && npm install`
Expected: `node_modules` created, no errors

- [ ] **Step 9: Verify TypeScript compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors (will show error about missing minio module — that's fine, created in Task 2)

- [ ] **Step 10: Commit scaffold**

```bash
cd /path/to/bucketui
git add backend/
git commit -m "feat: scaffold NestJS backend for MinIO admin client spike"
```

---

## Task 2: Type Definitions

**Files:**
- Create: `backend/src/modules/minio/minio-admin.types.ts`

- [ ] **Step 1: Create type definitions**

```typescript
// =====================================================
// MinIO Admin API Type Definitions
// Reverse-engineered from madmin-go v4 source
// =====================================================

/** MinIO Admin client configuration */
export interface MinioAdminConfig {
  /** MinIO server endpoint (e.g., "localhost:9000") */
  endpoint: string;
  /** Use HTTPS */
  useSSL: boolean;
  /** Root/admin access key */
  accessKey: string;
  /** Root/admin secret key */
  secretKey: string;
  /** Session token (for STS credentials) */
  sessionToken?: string;
  /** Region (empty string for MinIO default) */
  region?: string;
}

/** Admin API version */
export type AdminApiVersion = 'v3' | 'v4';

// --- User Management ---

export interface AddUserRequest {
  secretKey: string;
  policy?: string;
  status: 'enabled' | 'disabled';
}

// --- Service Account (Access Key) Management ---

export interface CreateServiceAccountRequest {
  policy?: Record<string, unknown>;
  targetUser?: string;
  accessKey?: string;
  secretKey?: string;
  name?: string;
  description?: string;
  expiration?: string;
}

export interface CreateServiceAccountResponse {
  credentials: {
    accessKey: string;
    secretKey: string;
    expiration?: string;
  };
}

// --- Policy Management ---

export interface IamPolicy {
  Version: '2012-10-17';
  Statement: IamPolicyStatement[];
}

export interface IamPolicyStatement {
  Effect: 'Allow' | 'Deny';
  Action: string[];
  Resource: string[];
  Condition?: Record<string, Record<string, string>>;
}

export interface PolicyInfo {
  PolicyName: string;
  Policy: IamPolicy;
  CreateDate: string;
  UpdateDate: string;
}

export interface PolicyAttachRequest {
  policies: string[];
  user?: string;
  group?: string;
}

export interface PolicyAttachResponse {
  policiesAttached: string[];
  updatedAt: string;
}

// --- Bucket Quota ---

export type QuotaType = 'hard';

export interface BucketQuota {
  size: number;
  rate: number;
  requests: number;
  quotatype: QuotaType;
}

// --- Server Info ---

export interface ServerInfo {
  mode: string;
  domain: string[];
  region: string;
  deploymentID: string;
  buckets: { count: number };
  objects: { count: number };
  usage: { size: number };
  servers: ServerProperties[];
}

export interface ServerProperties {
  state: string;
  endpoint: string;
  uptime: number;
  version: string;
  network: Record<string, string>;
}

// --- Health ---

export interface HealthResult {
  healthy: boolean;
  writeQuorum?: number;
  healingDrives?: number;
}

// --- Encryption ---

export const enum AeadId {
  AES_256_GCM = 0x00,
  CHACHA20_POLY1305 = 0x01,
  AES_256_GCM_PBKDF2 = 0x02,
}
```

- [ ] **Step 2: Commit types**

```bash
git add backend/src/modules/minio/minio-admin.types.ts
git commit -m "feat: add MinIO admin API type definitions"
```

---

## Task 3: Payload Encryption/Decryption (madmin-go compatible)

**Files:**
- Create: `backend/src/modules/minio/minio-admin.crypto.ts`
- Create: `backend/src/modules/minio/__tests__/minio-admin.crypto.spec.ts`

This is the **primary feasibility risk**. The madmin-go library encrypts certain request/response bodies using the admin secret key. Wire format: `salt(32) || AEAD_ID(1) || nonce(8 or 12) || ciphertext`. Uses Argon2id KDF (time=1, memory=64KB, threads=4) to derive a 256-bit key from the secret key + salt.

Note on sio-go: madmin-go uses `sio-go` for streaming AEAD. sio-go wraps data into 64KB packages, each individually authenticated. For small payloads (< 64KB), there is only one package. The sio-go v2 wire format for a single package is: `nonce(8) || ciphertext || tag(16)`. The nonce is a sequence counter starting at 0. The associated data for each package includes a final-flag (0x00 for non-final, 0x80 for final package).

- [ ] **Step 1: Install crypto dependencies**

Run: `cd backend && npm install argon2`
Run: `cd backend && npm install -D @types/node`

- [ ] **Step 2: Write failing test for encrypt/decrypt round-trip**

```typescript
// backend/src/modules/minio/__tests__/minio-admin.crypto.spec.ts
import { encryptData, decryptData } from '../minio-admin.crypto';

describe('MinioAdminCrypto', () => {
  const password = 'minio-secret-key-test';

  it('should round-trip encrypt and decrypt a payload', async () => {
    const plaintext = Buffer.from(JSON.stringify({ secretKey: 'test123', status: 'enabled' }));

    const encrypted = await encryptData(password, plaintext);

    // Encrypted should be different from plaintext
    expect(encrypted.equals(plaintext)).toBe(false);
    // Must be longer (salt + AEAD ID + nonce + ciphertext + tag)
    expect(encrypted.length).toBeGreaterThan(plaintext.length + 32 + 1 + 8);

    const decrypted = await decryptData(password, encrypted);
    expect(decrypted.toString()).toBe(plaintext.toString());
  });

  it('should produce different ciphertext for same plaintext (random salt)', async () => {
    const plaintext = Buffer.from('hello');
    const enc1 = await encryptData(password, plaintext);
    const enc2 = await encryptData(password, plaintext);
    expect(enc1.equals(enc2)).toBe(false);
  });

  it('should fail decryption with wrong password', async () => {
    const plaintext = Buffer.from('sensitive data');
    const encrypted = await encryptData(password, plaintext);
    await expect(decryptData('wrong-password', encrypted)).rejects.toThrow();
  });

  it('should handle empty payload', async () => {
    const plaintext = Buffer.from('');
    const encrypted = await encryptData(password, plaintext);
    const decrypted = await decryptData(password, encrypted);
    expect(decrypted.toString()).toBe('');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd backend && npx jest --testPathPattern=crypto`
Expected: FAIL — `Cannot find module '../minio-admin.crypto'`

- [ ] **Step 4: Implement encryption module**

```typescript
// backend/src/modules/minio/minio-admin.crypto.ts
import * as crypto from 'crypto';
import * as argon2 from 'argon2';
import { AeadId } from './minio-admin.types';

const SALT_LENGTH = 32;
const KEY_LENGTH = 32; // 256 bits

// Argon2id params matching madmin-go defaults
const ARGON2_TIME = 1;
const ARGON2_MEMORY = 65536; // 64 KB
const ARGON2_PARALLELISM = 4;

// sio-go v2 package size: 64KB + 28 overhead (16 tag + 8 nonce + 4 length)
// For payloads < 65536 bytes, there's exactly one package
const SIO_MAX_PAYLOAD_PER_PACKAGE = 65536;
const SIO_NONCE_SIZE = 8;
const AES_GCM_NONCE_SIZE = 12;
const AES_GCM_TAG_SIZE = 16;

/**
 * Derive a 256-bit encryption key from password + salt using Argon2id.
 * Matches madmin-go EncryptData behavior.
 */
async function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  const key = await argon2.hash(password, {
    type: argon2.argon2id,
    salt,
    timeCost: ARGON2_TIME,
    memoryCost: ARGON2_MEMORY,
    parallelism: ARGON2_PARALLELISM,
    hashLength: KEY_LENGTH,
    raw: true,
  });
  return Buffer.from(key);
}

/**
 * Build the 12-byte GCM nonce from a sio-go style 8-byte sequence nonce.
 * sio-go v2: the AEAD nonce is constructed by placing the 8-byte
 * sequence nonce in the first 8 bytes of a 12-byte buffer, leaving
 * the last 4 bytes as zero.
 */
function buildGcmNonce(sequenceNonce: Buffer): Buffer {
  const nonce = Buffer.alloc(AES_GCM_NONCE_SIZE, 0);
  sequenceNonce.copy(nonce, 0, 0, SIO_NONCE_SIZE);
  return nonce;
}

/**
 * Build associated data for sio-go package authentication.
 * Format: 1 byte (0x80 for final package, 0x00 for non-final)
 */
function buildAad(isFinal: boolean): Buffer {
  return Buffer.from([isFinal ? 0x80 : 0x00]);
}

/**
 * Encrypt data matching madmin-go EncryptData wire format.
 *
 * Wire format: salt(32) || AEAD_ID(1) || sio_packages
 * Each sio package: sequence_nonce(8) || ciphertext || tag(16)
 *
 * For payloads under 64KB (our use case), there is exactly one package.
 */
export async function encryptData(password: string, plaintext: Buffer): Promise<Buffer> {
  const salt = crypto.randomBytes(SALT_LENGTH);
  const key = await deriveKey(password, salt);
  const aeadId = AeadId.AES_256_GCM;

  // For simplicity and our use case: single-package encryption
  // All admin API payloads are small JSON (well under 64KB)
  if (plaintext.length > SIO_MAX_PAYLOAD_PER_PACKAGE) {
    throw new Error(`Payload too large for single-package encryption: ${plaintext.length} bytes`);
  }

  // sio-go v2 sequence nonce starts at 0 for first (and only) package
  const sequenceNonce = Buffer.alloc(SIO_NONCE_SIZE, 0);
  const gcmNonce = buildGcmNonce(sequenceNonce);
  const aad = buildAad(true); // single package = final

  const cipher = crypto.createCipheriv('aes-256-gcm', key, gcmNonce);
  cipher.setAAD(aad);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Wire format: salt || aeadId || sequenceNonce || encrypted || tag
  return Buffer.concat([
    salt,
    Buffer.from([aeadId]),
    sequenceNonce,
    encrypted,
    tag,
  ]);
}

/**
 * Decrypt data matching madmin-go DecryptData wire format.
 */
export async function decryptData(password: string, ciphertext: Buffer): Promise<Buffer> {
  if (ciphertext.length < SALT_LENGTH + 1 + SIO_NONCE_SIZE + AES_GCM_TAG_SIZE) {
    throw new Error('Ciphertext too short');
  }

  let offset = 0;

  // Read salt
  const salt = ciphertext.subarray(offset, offset + SALT_LENGTH);
  offset += SALT_LENGTH;

  // Read AEAD ID
  const aeadId = ciphertext[offset];
  offset += 1;

  if (aeadId !== AeadId.AES_256_GCM) {
    throw new Error(`Unsupported AEAD ID: ${aeadId}. Only AES-256-GCM (0x00) is implemented.`);
  }

  const key = await deriveKey(password, salt);

  // Read sequence nonce
  const sequenceNonce = ciphertext.subarray(offset, offset + SIO_NONCE_SIZE);
  offset += SIO_NONCE_SIZE;

  // Remaining bytes: encrypted data + tag
  const encryptedWithTag = ciphertext.subarray(offset);
  const encryptedData = encryptedWithTag.subarray(0, encryptedWithTag.length - AES_GCM_TAG_SIZE);
  const tag = encryptedWithTag.subarray(encryptedWithTag.length - AES_GCM_TAG_SIZE);

  const gcmNonce = buildGcmNonce(sequenceNonce);
  const aad = buildAad(true);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, gcmNonce);
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([decipher.update(encryptedData), decipher.final()]);
  return decrypted;
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `cd backend && npx jest --testPathPattern=crypto`
Expected: All 4 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/minio/minio-admin.crypto.ts backend/src/modules/minio/__tests__/minio-admin.crypto.spec.ts
git commit -m "feat: implement madmin-go compatible encrypt/decrypt for admin API payloads"
```

---

## Task 4: Low-Level HTTP Client with SigV4 Signing

**Files:**
- Create: `backend/src/modules/minio/minio-admin.client.ts`
- Create: `backend/src/modules/minio/__tests__/minio-admin.client.spec.ts`

The client handles: SigV4 request signing, API version negotiation (v4 → v3 fallback on HTTP 426), and encrypted payload handling for sensitive endpoints.

- [ ] **Step 1: Install signing dependencies**

Run: `cd backend && npm install @aws-sdk/signature-v4 @smithy/hash-node @smithy/protocol-http @smithy/util-utf8`

- [ ] **Step 2: Write failing test for client construction and health check**

```typescript
// backend/src/modules/minio/__tests__/minio-admin.client.spec.ts
import { MinioAdminClient } from '../minio-admin.client';
import type { MinioAdminConfig } from '../minio-admin.types';

describe('MinioAdminClient', () => {
  const config: MinioAdminConfig = {
    endpoint: 'localhost:9000',
    useSSL: false,
    accessKey: 'minioadmin',
    secretKey: 'minioadmin',
  };

  it('should construct with valid config', () => {
    const client = new MinioAdminClient(config);
    expect(client).toBeDefined();
  });

  it('should build correct base URL', () => {
    const client = new MinioAdminClient(config);
    expect(client.getBaseUrl()).toBe('http://localhost:9000');
  });

  it('should build correct base URL with SSL', () => {
    const client = new MinioAdminClient({ ...config, useSSL: true });
    expect(client.getBaseUrl()).toBe('https://localhost:9000');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `cd backend && npx jest --testPathPattern=client.spec`
Expected: FAIL — `Cannot find module '../minio-admin.client'`

- [ ] **Step 4: Implement the HTTP client**

```typescript
// backend/src/modules/minio/minio-admin.client.ts
import { SignatureV4 } from '@aws-sdk/signature-v4';
import { Sha256 } from '@smithy/hash-node';
import { HttpRequest } from '@smithy/protocol-http';
import { toUtf8 } from '@smithy/util-utf8';
import * as http from 'http';
import * as https from 'https';
import { encryptData, decryptData } from './minio-admin.crypto';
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
  PolicyAttachRequest,
  PolicyAttachResponse,
} from './minio-admin.types';

const ADMIN_PREFIX = '/minio/admin';
const HEALTH_PREFIX = '/minio/health';

export class MinioAdminClient {
  private config: MinioAdminConfig;
  private apiVersion: AdminApiVersion = 'v4';
  private signer: SignatureV4;

  constructor(config: MinioAdminConfig) {
    this.config = config;
    this.signer = new SignatureV4({
      credentials: {
        accessKeyId: config.accessKey,
        secretAccessKey: config.secretKey,
        sessionToken: config.sessionToken,
      },
      region: config.region || '',
      service: 's3',
      sha256: Sha256,
    });
  }

  getBaseUrl(): string {
    const scheme = this.config.useSSL ? 'https' : 'http';
    return `${scheme}://${this.config.endpoint}`;
  }

  // =====================================================
  // Health (anonymous — no SigV4)
  // =====================================================

  async healthCheck(): Promise<HealthResult> {
    const res = await this.rawRequest('GET', `${HEALTH_PREFIX}/cluster`, null, false);
    return {
      healthy: res.statusCode === 200,
      writeQuorum: res.headers['x-minio-write-quorum']
        ? parseInt(res.headers['x-minio-write-quorum'] as string, 10)
        : undefined,
      healingDrives: res.headers['x-minio-healing-drives']
        ? parseInt(res.headers['x-minio-healing-drives'] as string, 10)
        : undefined,
    };
  }

  async livenessCheck(): Promise<boolean> {
    const res = await this.rawRequest('GET', `${HEALTH_PREFIX}/live`, null, false);
    return res.statusCode === 200;
  }

  // =====================================================
  // Server Info (signed, not encrypted)
  // =====================================================

  async serverInfo(): Promise<ServerInfo> {
    const body = await this.adminRequest('GET', '/info');
    return JSON.parse(body.toString());
  }

  // =====================================================
  // Policy Management (signed, NOT encrypted for create/delete/list)
  // =====================================================

  async createPolicy(name: string, policy: IamPolicy): Promise<void> {
    await this.adminRequest('PUT', `/add-canned-policy?name=${encodeURIComponent(name)}`, Buffer.from(JSON.stringify(policy)));
  }

  async deletePolicy(name: string): Promise<void> {
    await this.adminRequest('DELETE', `/remove-canned-policy?name=${encodeURIComponent(name)}`);
  }

  async getPolicy(name: string): Promise<PolicyInfo> {
    const body = await this.adminRequest('GET', `/info-canned-policy?name=${encodeURIComponent(name)}&v=2`);
    return JSON.parse(body.toString());
  }

  async listPolicies(): Promise<Record<string, IamPolicy>> {
    const body = await this.adminRequest('GET', '/list-canned-policies');
    return JSON.parse(body.toString());
  }

  // Policy attach/detach — ENCRYPTED
  async attachPolicy(req: PolicyAttachRequest): Promise<PolicyAttachResponse> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    const resBody = await this.adminRequest('POST', '/idp/builtin/policy/attach', encrypted, {
      'Content-Type': 'application/octet-stream',
    });
    const decrypted = await decryptData(this.config.secretKey, resBody);
    return JSON.parse(decrypted.toString());
  }

  async detachPolicy(req: PolicyAttachRequest): Promise<PolicyAttachResponse> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    const resBody = await this.adminRequest('POST', '/idp/builtin/policy/detach', encrypted, {
      'Content-Type': 'application/octet-stream',
    });
    const decrypted = await decryptData(this.config.secretKey, resBody);
    return JSON.parse(decrypted.toString());
  }

  // =====================================================
  // User Management (signed + ENCRYPTED)
  // =====================================================

  async addUser(accessKey: string, req: AddUserRequest): Promise<void> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    await this.adminRequest('PUT', `/add-user?accessKey=${encodeURIComponent(accessKey)}`, encrypted);
  }

  async removeUser(accessKey: string): Promise<void> {
    await this.adminRequest('DELETE', `/remove-user?accessKey=${encodeURIComponent(accessKey)}`);
  }

  // =====================================================
  // Service Account / Access Key Management (signed + ENCRYPTED)
  // =====================================================

  async createServiceAccount(req: CreateServiceAccountRequest): Promise<CreateServiceAccountResponse> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    const resBody = await this.adminRequest('PUT', '/add-service-account', encrypted);
    const decrypted = await decryptData(this.config.secretKey, resBody);
    return JSON.parse(decrypted.toString());
  }

  async deleteServiceAccount(accessKey: string): Promise<void> {
    await this.adminRequest('DELETE', `/delete-service-account?accessKey=${encodeURIComponent(accessKey)}`);
  }

  // =====================================================
  // Bucket Quota (signed, NOT encrypted)
  // =====================================================

  async setBucketQuota(bucket: string, quota: BucketQuota): Promise<void> {
    await this.adminRequest('PUT', `/set-bucket-quota?bucket=${encodeURIComponent(bucket)}`, Buffer.from(JSON.stringify(quota)));
  }

  async getBucketQuota(bucket: string): Promise<BucketQuota> {
    const body = await this.adminRequest('GET', `/get-bucket-quota?bucket=${encodeURIComponent(bucket)}`);
    return JSON.parse(body.toString());
  }

  // =====================================================
  // Internal: Signed admin request with version negotiation
  // =====================================================

  private async adminRequest(
    method: string,
    path: string,
    body?: Buffer | null,
    extraHeaders?: Record<string, string>,
  ): Promise<Buffer> {
    const fullPath = `${ADMIN_PREFIX}/${this.apiVersion}${path}`;
    const res = await this.signedRequest(method, fullPath, body, extraHeaders);

    // Version negotiation: if server returns 426, retry with v3
    if (res.statusCode === 426 && this.apiVersion === 'v4') {
      this.apiVersion = 'v3';
      const retryPath = `${ADMIN_PREFIX}/${this.apiVersion}${path}`;
      const retryRes = await this.signedRequest(method, retryPath, body, extraHeaders);
      return this.handleResponse(retryRes);
    }

    return this.handleResponse(res);
  }

  private async handleResponse(res: RawResponse): Promise<Buffer> {
    if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
      return res.body;
    }
    const errorText = res.body.toString();
    throw new MinioAdminError(
      `MinIO Admin API error: ${res.statusCode}`,
      res.statusCode || 0,
      errorText,
    );
  }

  // =====================================================
  // Internal: Raw HTTP with SigV4 signing
  // =====================================================

  private async signedRequest(
    method: string,
    path: string,
    body?: Buffer | null,
    extraHeaders?: Record<string, string>,
  ): Promise<RawResponse> {
    const [hostname, port] = this.config.endpoint.split(':');
    const bodyContent = body || Buffer.alloc(0);

    const request = new HttpRequest({
      method,
      protocol: this.config.useSSL ? 'https:' : 'http:',
      hostname,
      port: port ? parseInt(port, 10) : (this.config.useSSL ? 443 : 80),
      path,
      headers: {
        host: this.config.endpoint,
        'content-length': bodyContent.length.toString(),
        ...extraHeaders,
      },
      body: bodyContent,
    });

    const signed = await this.signer.sign(request);
    return this.rawRequest(signed.method, signed.path, bodyContent, true, signed.headers);
  }

  private rawRequest(
    method: string,
    path: string,
    body: Buffer | null,
    _signed: boolean,
    headers?: Record<string, string>,
  ): Promise<RawResponse> {
    return new Promise((resolve, reject) => {
      const [hostname, port] = this.config.endpoint.split(':');
      const transport = this.config.useSSL ? https : http;

      const req = transport.request(
        {
          hostname,
          port: port ? parseInt(port, 10) : (this.config.useSSL ? 443 : 80),
          path,
          method,
          headers: headers || {},
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            resolve({
              statusCode: res.statusCode || 0,
              headers: res.headers,
              body: Buffer.concat(chunks),
            });
          });
        },
      );

      req.on('error', reject);
      if (body) {
        req.write(body);
      }
      req.end();
    });
  }
}

interface RawResponse {
  statusCode: number;
  headers: Record<string, string | string[] | undefined>;
  body: Buffer;
}

export class MinioAdminError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly responseBody: string,
  ) {
    super(message);
    this.name = 'MinioAdminError';
  }
}
```

- [ ] **Step 5: Run unit tests**

Run: `cd backend && npx jest --testPathPattern=client.spec`
Expected: All 3 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/minio/minio-admin.client.ts backend/src/modules/minio/__tests__/minio-admin.client.spec.ts
git commit -m "feat: implement MinIO admin HTTP client with SigV4 signing and version negotiation"
```

---

## Task 5: NestJS Module Wrapper

**Files:**
- Create: `backend/src/modules/minio/minio-admin.module.ts`
- Create: `backend/src/modules/minio/minio-admin.service.ts`

- [ ] **Step 1: Create the NestJS service**

```typescript
// backend/src/modules/minio/minio-admin.service.ts
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { MinioAdminClient } from './minio-admin.client';
import type {
  MinioAdminConfig,
  ServerInfo,
  HealthResult,
  IamPolicy,
  PolicyInfo,
  BucketQuota,
  AddUserRequest,
  CreateServiceAccountRequest,
  CreateServiceAccountResponse,
  PolicyAttachRequest,
  PolicyAttachResponse,
} from './minio-admin.types';

@Injectable()
export class MinioAdminService implements OnModuleInit {
  private client: MinioAdminClient;
  private readonly logger = new Logger(MinioAdminService.name);

  constructor() {
    const config: MinioAdminConfig = {
      endpoint: process.env.MINIO_ENDPOINT || 'localhost:9000',
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY || 'minioadmin',
      secretKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
    };
    this.client = new MinioAdminClient(config);
  }

  async onModuleInit() {
    try {
      const healthy = await this.client.livenessCheck();
      this.logger.log(`MinIO connection: ${healthy ? 'OK' : 'FAILED'}`);
    } catch (error) {
      this.logger.warn(`MinIO not reachable at startup: ${error}`);
    }
  }

  // --- Health ---
  healthCheck(): Promise<HealthResult> { return this.client.healthCheck(); }
  livenessCheck(): Promise<boolean> { return this.client.livenessCheck(); }

  // --- Server Info ---
  serverInfo(): Promise<ServerInfo> { return this.client.serverInfo(); }

  // --- Policies ---
  createPolicy(name: string, policy: IamPolicy): Promise<void> { return this.client.createPolicy(name, policy); }
  deletePolicy(name: string): Promise<void> { return this.client.deletePolicy(name); }
  getPolicy(name: string): Promise<PolicyInfo> { return this.client.getPolicy(name); }
  listPolicies(): Promise<Record<string, IamPolicy>> { return this.client.listPolicies(); }
  attachPolicy(req: PolicyAttachRequest): Promise<PolicyAttachResponse> { return this.client.attachPolicy(req); }
  detachPolicy(req: PolicyAttachRequest): Promise<PolicyAttachResponse> { return this.client.detachPolicy(req); }

  // --- Users ---
  addUser(accessKey: string, req: AddUserRequest): Promise<void> { return this.client.addUser(accessKey, req); }
  removeUser(accessKey: string): Promise<void> { return this.client.removeUser(accessKey); }

  // --- Service Accounts ---
  createServiceAccount(req: CreateServiceAccountRequest): Promise<CreateServiceAccountResponse> { return this.client.createServiceAccount(req); }
  deleteServiceAccount(accessKey: string): Promise<void> { return this.client.deleteServiceAccount(accessKey); }

  // --- Bucket Quota ---
  setBucketQuota(bucket: string, quota: BucketQuota): Promise<void> { return this.client.setBucketQuota(bucket, quota); }
  getBucketQuota(bucket: string): Promise<BucketQuota> { return this.client.getBucketQuota(bucket); }
}
```

- [ ] **Step 2: Create the NestJS module**

```typescript
// backend/src/modules/minio/minio-admin.module.ts
import { Module } from '@nestjs/common';
import { MinioAdminService } from './minio-admin.service';

@Module({
  providers: [MinioAdminService],
  exports: [MinioAdminService],
})
export class MinioAdminModule {}
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd backend && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit**

```bash
git add backend/src/modules/minio/minio-admin.module.ts backend/src/modules/minio/minio-admin.service.ts
git commit -m "feat: add NestJS MinioAdminModule wrapping the admin client"
```

---

## Task 6: Docker Compose Test Infrastructure

**Files:**
- Create: `docker-compose.test.yml`

- [ ] **Step 1: Create docker-compose.test.yml**

```yaml
# docker-compose.test.yml
# MinIO test container for integration/contract tests
# Usage: docker compose -f docker-compose.test.yml up -d
version: "3.8"

services:
  minio:
    image: minio/minio:latest
    container_name: bucketui-test-minio
    ports:
      - "9100:9000"     # S3 API (non-default port to avoid conflicts)
      - "9101:9001"     # Console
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

Note: Using `minio/minio:latest` for tests. The pgsty fork can be swapped in later. The Admin API is identical — this spike is about proving the TypeScript client works.

- [ ] **Step 2: Verify MinIO starts**

Run: `cd /path/to/bucketui && docker compose -f docker-compose.test.yml up -d && sleep 5 && curl -s http://localhost:9100/minio/health/live && docker compose -f docker-compose.test.yml down`
Expected: MinIO starts, health check returns 200

- [ ] **Step 3: Commit**

```bash
git add docker-compose.test.yml
git commit -m "feat: add docker-compose.test.yml with MinIO for integration tests"
```

---

## Task 7: Integration / Contract Tests

**Files:**
- Create: `backend/src/modules/minio/__tests__/minio-admin.integration.spec.ts`

These tests run against a real MinIO container. They prove each Admin API call works end-to-end.

- [ ] **Step 1: Write the integration test suite**

```typescript
// backend/src/modules/minio/__tests__/minio-admin.integration.spec.ts
import { MinioAdminClient, MinioAdminError } from '../minio-admin.client';
import type { MinioAdminConfig, IamPolicy } from '../minio-admin.types';

/**
 * Integration tests against a real MinIO instance.
 *
 * Prerequisites:
 *   docker compose -f docker-compose.test.yml up -d
 *
 * Run:
 *   cd backend && MINIO_TEST_ENDPOINT=localhost:9100 npx jest --testPathPattern=integration
 */

const TEST_ENDPOINT = process.env.MINIO_TEST_ENDPOINT || 'localhost:9100';
const TEST_ACCESS_KEY = 'minioadmin';
const TEST_SECRET_KEY = 'minioadmin';

const config: MinioAdminConfig = {
  endpoint: TEST_ENDPOINT,
  useSSL: false,
  accessKey: TEST_ACCESS_KEY,
  secretKey: TEST_SECRET_KEY,
};

describe('MinIO Admin Client — Integration Tests', () => {
  let client: MinioAdminClient;

  beforeAll(() => {
    client = new MinioAdminClient(config);
  });

  // =====================================================
  // Health
  // =====================================================

  describe('Health', () => {
    it('should report cluster as healthy', async () => {
      const result = await client.healthCheck();
      expect(result.healthy).toBe(true);
    });

    it('should report server as live', async () => {
      const alive = await client.livenessCheck();
      expect(alive).toBe(true);
    });
  });

  // =====================================================
  // Server Info
  // =====================================================

  describe('Server Info', () => {
    it('should return server info with buckets and objects', async () => {
      const info = await client.serverInfo();
      expect(info).toBeDefined();
      expect(info.mode).toBeDefined();
      expect(info.buckets).toBeDefined();
      expect(typeof info.buckets.count).toBe('number');
    });
  });

  // =====================================================
  // Policy CRUD
  // =====================================================

  describe('Policy Management', () => {
    const policyName = `test-policy-${Date.now()}`;
    const policy: IamPolicy = {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Action: ['s3:GetObject', 's3:ListBucket'],
          Resource: [
            'arn:aws:s3:::test-bucket',
            'arn:aws:s3:::test-bucket/*',
          ],
        },
      ],
    };

    it('should create a policy', async () => {
      await client.createPolicy(policyName, policy);
      // No error = success
    });

    it('should get the created policy', async () => {
      const info = await client.getPolicy(policyName);
      expect(info.PolicyName).toBe(policyName);
      expect(info.Policy.Statement).toHaveLength(1);
      expect(info.Policy.Statement[0].Action).toContain('s3:GetObject');
    });

    it('should list policies including the created one', async () => {
      const policies = await client.listPolicies();
      expect(policies).toHaveProperty(policyName);
    });

    it('should delete the policy', async () => {
      await client.deletePolicy(policyName);
      // Verify it's gone
      await expect(client.getPolicy(policyName)).rejects.toThrow(MinioAdminError);
    });
  });

  // =====================================================
  // User + Policy Attach (ENCRYPTED endpoints)
  // =====================================================

  describe('User Management (encrypted)', () => {
    const testUser = `testuser-${Date.now()}`;
    const testSecret = 'TestSecretKey123!';
    const policyName = `user-policy-${Date.now()}`;

    beforeAll(async () => {
      // Create a policy to attach
      await client.createPolicy(policyName, {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Action: ['s3:GetObject'],
            Resource: ['arn:aws:s3:::test-*'],
          },
        ],
      });
    });

    afterAll(async () => {
      // Cleanup
      try { await client.removeUser(testUser); } catch { /* ignore */ }
      try { await client.deletePolicy(policyName); } catch { /* ignore */ }
    });

    it('should create a user', async () => {
      await client.addUser(testUser, {
        secretKey: testSecret,
        status: 'enabled',
      });
      // No error = success
    });

    it('should attach a policy to the user', async () => {
      const result = await client.attachPolicy({
        policies: [policyName],
        user: testUser,
      });
      expect(result.policiesAttached).toContain(policyName);
    });

    it('should remove the user', async () => {
      await client.removeUser(testUser);
      // No error = success
    });
  });

  // =====================================================
  // Service Account (Access Key) Management (ENCRYPTED)
  // =====================================================

  describe('Service Account Management (encrypted)', () => {
    let createdAccessKey: string;

    it('should create a service account with scoped policy', async () => {
      const result = await client.createServiceAccount({
        policy: {
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Action: ['s3:GetObject', 's3:PutObject'],
              Resource: ['arn:aws:s3:::test-bucket/*'],
            },
          ],
        },
        name: 'integration-test-key',
        description: 'Created by integration test',
      });

      expect(result.credentials).toBeDefined();
      expect(result.credentials.accessKey).toBeDefined();
      expect(result.credentials.secretKey).toBeDefined();
      expect(result.credentials.accessKey.length).toBeGreaterThan(0);
      createdAccessKey = result.credentials.accessKey;
    });

    it('should delete the service account', async () => {
      expect(createdAccessKey).toBeDefined();
      await client.deleteServiceAccount(createdAccessKey);
      // No error = success
    });
  });

  // =====================================================
  // Bucket Quota
  // =====================================================

  describe('Bucket Quota', () => {
    const bucketName = `quota-test-${Date.now()}`;

    beforeAll(async () => {
      // Create bucket via S3 API (not admin API)
      // Use raw HTTP PUT to create bucket
      const http = await import('http');
      await new Promise<void>((resolve, reject) => {
        const req = http.request(
          {
            hostname: TEST_ENDPOINT.split(':')[0],
            port: parseInt(TEST_ENDPOINT.split(':')[1], 10),
            path: `/${bucketName}`,
            method: 'PUT',
            headers: {
              host: TEST_ENDPOINT,
            },
          },
          (res) => {
            res.resume();
            res.on('end', () => {
              if (res.statusCode === 200) resolve();
              else reject(new Error(`Failed to create bucket: ${res.statusCode}`));
            });
          },
        );
        req.on('error', reject);
        req.end();
      });
    });

    afterAll(async () => {
      // Clean up bucket
      const http = await import('http');
      await new Promise<void>((resolve) => {
        const req = http.request(
          {
            hostname: TEST_ENDPOINT.split(':')[0],
            port: parseInt(TEST_ENDPOINT.split(':')[1], 10),
            path: `/${bucketName}`,
            method: 'DELETE',
            headers: { host: TEST_ENDPOINT },
          },
          (res) => { res.resume(); res.on('end', resolve); },
        );
        req.on('error', () => resolve());
        req.end();
      });
    });

    it('should set a bucket quota', async () => {
      await client.setBucketQuota(bucketName, {
        size: 1073741824, // 1 GiB
        rate: 0,
        requests: 0,
        quotatype: 'hard',
      });
      // No error = success
    });

    it('should get the bucket quota', async () => {
      const quota = await client.getBucketQuota(bucketName);
      expect(quota).toBeDefined();
      // Note: MinIO may return 0 values for unset quotas
    });
  });
});
```

- [ ] **Step 2: Start MinIO test container**

Run: `cd /path/to/bucketui && docker compose -f docker-compose.test.yml up -d`
Expected: MinIO container starts and health check passes

- [ ] **Step 3: Run integration tests**

Run: `cd backend && MINIO_TEST_ENDPOINT=localhost:9100 npx jest --testPathPattern=integration --verbose --runInBand`
Expected: All tests PASS. If encrypted endpoints fail, this is the feasibility finding — document the exact error.

- [ ] **Step 4: Stop MinIO container**

Run: `cd /path/to/bucketui && docker compose -f docker-compose.test.yml down`

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/minio/__tests__/minio-admin.integration.spec.ts
git commit -m "feat: add integration tests for MinIO admin client against real MinIO container"
```

---

## Task 8: Spike Report & PR

**Files:**
- Create: `docs/spike-report-minio-admin-client.md`

Document findings — what worked, what didn't, and the recommended path forward.

- [ ] **Step 1: Write spike report based on test results**

The report should document:

1. **Which endpoints work** — list each method and whether the integration test passed
2. **Encryption compatibility** — did our Argon2id + AES-256-GCM implementation match madmin-go's wire format? If not, document the exact mismatch.
3. **API version** — did v4 work or did we fall back to v3?
4. **Performance** — rough timing for each operation (Argon2id adds latency)
5. **Blockers** — anything that prevents using this approach
6. **Recommendation** — proceed with TS client, switch to Go sidecar, or use `mc` CLI wrapper

Template:

```markdown
# Spike Report: MinIO Admin API TypeScript Client

**Date:** 2026-03-28
**Branch:** feat/minio-admin-client
**Duration:** [actual time spent]

## Goal

Prove that a TypeScript client can manage MinIO via the undocumented Admin API,
specifically: user/key CRUD, policy management, and bucket quotas.

## Results

| Endpoint | Method | Encrypted | Status | Notes |
|----------|--------|-----------|--------|-------|
| Health check | GET /minio/health/cluster | No | ? | |
| Liveness | GET /minio/health/live | No | ? | |
| Server info | GET /minio/admin/v?/info | No | ? | |
| Create policy | PUT /minio/admin/v?/add-canned-policy | No | ? | |
| Get policy | GET /minio/admin/v?/info-canned-policy | No | ? | |
| List policies | GET /minio/admin/v?/list-canned-policies | No | ? | |
| Delete policy | DELETE /minio/admin/v?/remove-canned-policy | No | ? | |
| Add user | PUT /minio/admin/v?/add-user | YES | ? | |
| Remove user | DELETE /minio/admin/v?/remove-user | No | ? | |
| Attach policy | POST /minio/admin/v?/idp/builtin/policy/attach | YES | ? | |
| Create service account | PUT /minio/admin/v?/add-service-account | YES | ? | |
| Delete service account | DELETE /minio/admin/v?/delete-service-account | No | ? | |
| Set bucket quota | PUT /minio/admin/v?/set-bucket-quota | No | ? | |
| Get bucket quota | GET /minio/admin/v?/get-bucket-quota | No | ? | |

## API Version

[v3 or v4? Did version negotiation work?]

## Encryption Findings

[Did Argon2id + AES-256-GCM match madmin-go? If not, what format does MinIO expect?]

## Performance

[Timing for key operations, especially encrypted ones]

## Blockers

[List any showstoppers]

## Recommendation

[Proceed / Go sidecar / mc CLI wrapper]
```

- [ ] **Step 2: Commit report**

```bash
git add docs/spike-report-minio-admin-client.md
git commit -m "docs: add spike report for MinIO admin API TypeScript client"
```

- [ ] **Step 3: Push branch and create PR**

```bash
git push -u origin feat/minio-admin-client
```

Then create PR:

```bash
gh pr create --title "feat: MinIO Admin API TypeScript client spike" --body "$(cat <<'PREOF'
## Summary

- Built a TypeScript client for MinIO's undocumented Admin API (`/minio/admin/v4/`)
- Implemented AWS SigV4 signing and madmin-go compatible payload encryption (Argon2id + AES-256-GCM)
- Contract tests run against a real MinIO container via `docker-compose.test.yml`

## Endpoints Implemented

Health, server info, policy CRUD, user CRUD, service account CRUD, bucket quota, policy attach/detach

## Key Findings

See `docs/spike-report-minio-admin-client.md` for the full spike report.

## Test Plan

- [ ] `docker compose -f docker-compose.test.yml up -d`
- [ ] `cd backend && npm install && MINIO_TEST_ENDPOINT=localhost:9100 npm run test:integration`
- [ ] Verify all contract tests pass against real MinIO
- [ ] Review spike report for blockers

Refs: #1

🤖 Generated with [Claude Code](https://claude.com/claude-code)
PREOF
)"
```

---

## Fallback: If Encryption Fails

If the encrypted endpoints (add-user, service-accounts, policy attach) fail because our wire format doesn't match madmin-go's sio-go streaming AEAD:

- [ ] **Document the exact mismatch** in the spike report (hex dump of our output vs what MinIO expects)
- [ ] **Try alternative approach:** Use `mc` CLI as subprocess for encrypted operations, keep direct HTTP for unencrypted ones

```typescript
// Fallback: mc CLI wrapper for encrypted operations
import { execFile } from 'child_process';
import { promisify } from 'util';
const exec = promisify(execFile);

async function mcAddUser(alias: string, accessKey: string, secretKey: string): Promise<void> {
  await exec('mc', ['admin', 'user', 'add', alias, accessKey, secretKey]);
}
```

- [ ] **Update spike report** with recommendation: "Use hybrid approach — direct HTTP for unencrypted, mc CLI for encrypted, with plan to replace mc calls with native TS once wire format is resolved"
