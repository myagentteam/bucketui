import * as crypto from 'crypto';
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
  UpdateServiceAccountRequest,
  PolicyAttachRequest,
  PolicyAttachResponse,
} from './minio-admin.types';

const ADMIN_PREFIX = '/minio/admin';
const HEALTH_PREFIX = '/minio/health';

export class MinioAdminClient {
  private config: MinioAdminConfig;
  private apiVersion: AdminApiVersion = 'v4';

  constructor(config: MinioAdminConfig) {
    this.config = config;
  }

  getBaseUrl(): string {
    const scheme = this.config.useSSL ? 'https' : 'http';
    return `${scheme}://${this.config.endpoint}`;
  }

  // =====================================================
  // Health (anonymous — no SigV4)
  // =====================================================

  async healthCheck(): Promise<HealthResult> {
    const res = await this.rawRequest('GET', `${HEALTH_PREFIX}/cluster`, null, {});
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
    const res = await this.rawRequest('GET', `${HEALTH_PREFIX}/live`, null, {});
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
    await this.adminRequest(
      'PUT',
      `/add-canned-policy?name=${encodeURIComponent(name)}`,
      Buffer.from(JSON.stringify(policy)),
    );
  }

  async deletePolicy(name: string): Promise<void> {
    await this.adminRequest(
      'DELETE',
      `/remove-canned-policy?name=${encodeURIComponent(name)}`,
    );
  }

  async getPolicy(name: string): Promise<PolicyInfo> {
    const body = await this.adminRequest(
      'GET',
      `/info-canned-policy?name=${encodeURIComponent(name)}&v=2`,
    );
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
    const resBody = await this.adminRequest(
      'POST',
      '/idp/builtin/policy/attach',
      encrypted,
      { 'Content-Type': 'application/octet-stream' },
    );
    const decrypted = await decryptData(this.config.secretKey, resBody);
    return JSON.parse(decrypted.toString());
  }

  async detachPolicy(req: PolicyAttachRequest): Promise<PolicyAttachResponse> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    const resBody = await this.adminRequest(
      'POST',
      '/idp/builtin/policy/detach',
      encrypted,
      { 'Content-Type': 'application/octet-stream' },
    );
    const decrypted = await decryptData(this.config.secretKey, resBody);
    return JSON.parse(decrypted.toString());
  }

  // =====================================================
  // User Management (signed + ENCRYPTED)
  // =====================================================

  async addUser(accessKey: string, req: AddUserRequest): Promise<void> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    await this.adminRequest(
      'PUT',
      `/add-user?accessKey=${encodeURIComponent(accessKey)}`,
      encrypted,
    );
  }

  async removeUser(accessKey: string): Promise<void> {
    await this.adminRequest(
      'DELETE',
      `/remove-user?accessKey=${encodeURIComponent(accessKey)}`,
    );
  }

  // =====================================================
  // Service Account / Access Key Management (signed + ENCRYPTED)
  // =====================================================

  async createServiceAccount(
    req: CreateServiceAccountRequest,
  ): Promise<CreateServiceAccountResponse> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    const resBody = await this.adminRequest('PUT', '/add-service-account', encrypted);
    const decrypted = await decryptData(this.config.secretKey, resBody);
    return JSON.parse(decrypted.toString());
  }

  async deleteServiceAccount(accessKey: string): Promise<void> {
    await this.adminRequest(
      'DELETE',
      `/delete-service-account?accessKey=${encodeURIComponent(accessKey)}`,
    );
  }

  async updateServiceAccount(req: UpdateServiceAccountRequest): Promise<void> {
    const plaintext = Buffer.from(JSON.stringify(req));
    const encrypted = await encryptData(this.config.secretKey, plaintext);
    await this.adminRequest(
      'POST',
      `/update-service-account?accessKey=${encodeURIComponent(req.accessKey)}`,
      encrypted,
    );
  }

  // =====================================================
  // Bucket Quota (signed, NOT encrypted)
  // =====================================================

  async setBucketQuota(bucket: string, quota: BucketQuota): Promise<void> {
    await this.adminRequest(
      'PUT',
      `/set-bucket-quota?bucket=${encodeURIComponent(bucket)}`,
      Buffer.from(JSON.stringify(quota)),
    );
  }

  async getBucketQuota(bucket: string): Promise<BucketQuota> {
    const body = await this.adminRequest(
      'GET',
      `/get-bucket-quota?bucket=${encodeURIComponent(bucket)}`,
    );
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

  private handleResponse(res: RawResponse): Buffer {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      return res.body;
    }
    const errorText = res.body.toString();
    throw new MinioAdminError(
      `MinIO Admin API error: ${res.statusCode}`,
      res.statusCode,
      errorText,
    );
  }

  // =====================================================
  // Internal: Manual SigV4 signing (compatible with MinIO admin API)
  // =====================================================

  private static sha256hex(data: Buffer | string): string {
    return crypto.createHash('sha256').update(data).digest('hex');
  }

  private static hmacSha256(key: Buffer | string, data: string): Buffer {
    return crypto.createHmac('sha256', key).update(data).digest();
  }

  private static getSigningKey(
    secretKey: string,
    dateStamp: string,
    region: string,
    service: string,
  ): Buffer {
    const kDate = MinioAdminClient.hmacSha256('AWS4' + secretKey, dateStamp);
    const kRegion = MinioAdminClient.hmacSha256(kDate, region);
    const kService = MinioAdminClient.hmacSha256(kRegion, service);
    return MinioAdminClient.hmacSha256(kService, 'aws4_request');
  }

  private signedRequest(
    method: string,
    path: string,
    body?: Buffer | null,
    extraHeaders?: Record<string, string>,
  ): Promise<RawResponse> {
    const bodyContent = body || Buffer.alloc(0);
    const host = this.config.endpoint;
    const region = this.config.region || 'us-east-1';
    const service = 's3';

    const now = new Date();
    const amzDate = now.toISOString().replace(/[-:]/g, '').replace(/\.[0-9]+Z/, 'Z');
    const dateStamp = amzDate.substring(0, 8);

    const bodyHash = MinioAdminClient.sha256hex(bodyContent);

    // Collect headers to sign
    const headersToSign: Record<string, string> = {
      host,
      'x-amz-content-sha256': bodyHash,
      'x-amz-date': amzDate,
    };

    if (this.config.sessionToken) {
      headersToSign['x-amz-security-token'] = this.config.sessionToken;
    }

    if (extraHeaders) {
      for (const [k, v] of Object.entries(extraHeaders)) {
        headersToSign[k.toLowerCase()] = v;
      }
    }

    const sortedKeys = Object.keys(headersToSign).sort();
    const canonicalHeaders =
      sortedKeys.map((k) => `${k}:${headersToSign[k].trim()}`).join('\n') + '\n';
    const signedHeaders = sortedKeys.join(';');

    const [pathPart, queryPart] = path.split('?');
    const canonicalQueryString = queryPart || '';

    const canonicalRequest = [
      method,
      pathPart,
      canonicalQueryString,
      canonicalHeaders,
      signedHeaders,
      bodyHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      MinioAdminClient.sha256hex(canonicalRequest),
    ].join('\n');

    const signingKey = MinioAdminClient.getSigningKey(
      this.config.secretKey,
      dateStamp,
      region,
      service,
    );
    const signature = crypto
      .createHmac('sha256', signingKey)
      .update(stringToSign)
      .digest('hex');

    const authorization =
      `AWS4-HMAC-SHA256 Credential=${this.config.accessKey}/${credentialScope}` +
      `, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const allHeaders: Record<string, string> = {
      ...headersToSign,
      Authorization: authorization,
      'content-length': bodyContent.length.toString(),
    };

    return this.rawRequest(method, path, bodyContent, allHeaders);
  }

  private rawRequest(
    method: string,
    path: string,
    body: Buffer | null,
    headers: Record<string, string>,
  ): Promise<RawResponse> {
    return new Promise((resolve, reject) => {
      const [hostname, portStr] = this.config.endpoint.split(':');
      const port = portStr
        ? parseInt(portStr, 10)
        : this.config.useSSL
          ? 443
          : 80;
      const transport = this.config.useSSL ? https : http;

      const req = transport.request(
        {
          hostname,
          port,
          path,
          method,
          headers,
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            resolve({
              statusCode: res.statusCode || 0,
              headers: res.headers as Record<string, string>,
              body: Buffer.concat(chunks),
            });
          });
        },
      );

      req.on('error', reject);
      if (body && body.length > 0) {
        req.write(body);
      }
      req.end();
    });
  }
}

interface RawResponse {
  statusCode: number;
  headers: Record<string, string>;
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
