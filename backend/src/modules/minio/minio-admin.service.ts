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
