import { S3Client } from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';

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
export class MinioService {
  private readonly client: S3Client;

  constructor(private readonly configService: ConfigService) {
    this.client = new S3Client({
      region: this.configService.get<string>('S3_REGION', 'us-east-1'),
      endpoint: this.configService.get<string>(
        'S3_ENDPOINT',
        'http://localhost:9000',
      ),
      credentials: {
        accessKeyId: this.configService.get<string>(
          'S3_ACCESS_KEY',
          'minioadmin',
        ),
        secretAccessKey: this.configService.get<string>(
          'S3_SECRET_KEY',
          'minioadmin',
        ),
      },
      forcePathStyle:
        this.configService.get<string>('S3_FORCE_PATH_STYLE', 'true') ===
        'true',
    });
  }

  getClient(): S3Client {
    return this.client;
  }

  createBucket(bucketName: string): Promise<void> {
    void bucketName;
    return Promise.resolve();
  }

  deleteBucket(bucketName: string): Promise<void> {
    void bucketName;
    return Promise.resolve();
  }

  createPolicy(
    policyName: string,
    policyDocument: Record<string, unknown>,
  ): Promise<void> {
    void policyName;
    void policyDocument;
    return Promise.resolve();
  }

  deletePolicy(policyName: string): Promise<void> {
    void policyName;
    return Promise.resolve();
  }

  createAccessKey(
    params: CreateMinioAccessKeyParams,
  ): Promise<MinioAccessKeyCredentials> {
    void params;
    return Promise.resolve({
      accessKey: `BKT${randomBytes(8).toString('hex').toUpperCase()}`,
      secretKey: randomBytes(24).toString('base64url'),
    });
  }

  disableAccessKey(accessKey: string): Promise<void> {
    void accessKey;
    return Promise.resolve();
  }

  enableAccessKey(accessKey: string): Promise<void> {
    void accessKey;
    return Promise.resolve();
  }

  deleteAccessKey(accessKey: string): Promise<void> {
    void accessKey;
    return Promise.resolve();
  }
}
