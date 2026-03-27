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
    await this.admin.createPolicy(policyName, policyDocument as unknown as IamPolicy);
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
    this.logger.log(`Set quota on ${bucketName}: ${sizeBytes} bytes`);
  }
}
