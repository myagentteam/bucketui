import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ProvisioningStatus,
  TenantStatus,
} from '../../database/database.enums';
import { Bucket } from '../../database/entities';
import { MinioService } from '../minio/minio.service';
import { CreateFolderDto } from './dto/create-folder.dto';
import { DeleteObjectsDto } from './dto/delete-objects.dto';
import { GenerateDownloadUrlDto } from './dto/generate-download-url.dto';
import { GenerateUploadUrlDto } from './dto/generate-upload-url.dto';
import { ListObjectsQueryDto } from './dto/list-objects-query.dto';

@Injectable()
export class BrowserService {
  constructor(
    @InjectRepository(Bucket)
    private readonly bucketsRepository: Repository<Bucket>,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
  ) {}

  async listObjects(bucketName: string, query: ListObjectsQueryDto) {
    const bucket = await this.loadActiveBucket(bucketName);
    const prefix = this.normalizePrefix(query.prefix);
    const delimiter = query.delimiter?.trim() || '/';

    const response = await this.minioService.getClient().send(
      new ListObjectsV2Command({
        Bucket: bucket.bucketName,
        Prefix: prefix,
        Delimiter: delimiter,
      }),
    );

    return {
      bucketName: bucket.bucketName,
      prefix,
      delimiter,
      objects:
        response.Contents?.map((object) => ({
          key: object.Key,
          size: object.Size ?? 0,
          lastModified: object.LastModified ?? null,
          etag: object.ETag ?? null,
        })) ?? [],
      folders:
        response.CommonPrefixes?.map((commonPrefix) => commonPrefix.Prefix) ??
        [],
      isTruncated: response.IsTruncated ?? false,
      nextContinuationToken: response.NextContinuationToken ?? null,
    };
  }

  async generateUploadUrl(bucketName: string, dto: GenerateUploadUrlDto) {
    const bucket = await this.loadActiveBucket(bucketName);
    const prefix = this.normalizePrefix(dto.prefix);
    const objectKey = this.normalizeObjectKey(dto.objectKey);
    this.assertKeyWithinPrefix(objectKey, prefix);
    this.assertUploadConstraints(dto.contentLength);

    const ttl = this.getPresignedUrlTtl();
    const command = new PutObjectCommand({
      Bucket: bucket.bucketName,
      Key: objectKey,
      ContentType: dto.contentType,
      ContentLength: dto.contentLength,
    });
    const url = await getSignedUrl(this.minioService.getClient(), command, {
      expiresIn: ttl,
    });

    return {
      method: 'PUT',
      url,
      expiresIn: ttl,
      objectKey,
      headers: {
        ...(dto.contentType ? { 'content-type': dto.contentType } : {}),
        'content-length': String(dto.contentLength),
      },
      constraints: {
        contentLengthRange: [1, this.getMaxUploadBytes()],
        prefix,
      },
    };
  }

  async generateDownloadUrl(bucketName: string, dto: GenerateDownloadUrlDto) {
    const bucket = await this.loadActiveBucket(bucketName);
    const prefix = this.normalizePrefix(dto.prefix);
    const objectKey = this.normalizeObjectKey(dto.objectKey);
    this.assertKeyWithinPrefix(objectKey, prefix);

    const ttl = this.getPresignedUrlTtl();
    const command = new GetObjectCommand({
      Bucket: bucket.bucketName,
      Key: objectKey,
    });
    const url = await getSignedUrl(this.minioService.getClient(), command, {
      expiresIn: ttl,
    });

    return {
      method: 'GET',
      url,
      expiresIn: ttl,
      objectKey,
    };
  }

  async deleteObjects(bucketName: string, dto: DeleteObjectsDto) {
    const bucket = await this.loadActiveBucket(bucketName);
    const prefix = this.normalizePrefix(dto.prefix);
    const objectKeys = dto.objectKeys.map((objectKey) =>
      this.normalizeObjectKey(objectKey),
    );

    for (const objectKey of objectKeys) {
      this.assertKeyWithinPrefix(objectKey, prefix);
    }

    await this.minioService.getClient().send(
      new DeleteObjectsCommand({
        Bucket: bucket.bucketName,
        Delete: {
          Objects: objectKeys.map((objectKey) => ({ Key: objectKey })),
          Quiet: false,
        },
      }),
    );

    return {
      deleted: objectKeys,
    };
  }

  async createFolder(bucketName: string, dto: CreateFolderDto) {
    const bucket = await this.loadActiveBucket(bucketName);
    const prefix = this.normalizePrefix(dto.prefix);
    const folderPath = this.normalizeFolderPath(dto.folderPath);
    this.assertKeyWithinPrefix(folderPath, prefix);

    await this.minioService.getClient().send(
      new PutObjectCommand({
        Bucket: bucket.bucketName,
        Key: folderPath,
        Body: '',
        ContentLength: 0,
      }),
    );

    return {
      folderPath,
      created: true,
    };
  }

  private async loadActiveBucket(bucketName: string): Promise<Bucket> {
    const bucket = await this.bucketsRepository.findOne({
      where: { bucketName },
      relations: {
        tenant: true,
        system: true,
      },
    });

    if (!bucket) {
      throw new NotFoundException(`Bucket ${bucketName} not found`);
    }

    if (bucket.provisioningStatus !== ProvisioningStatus.ACTIVE) {
      throw new ForbiddenException(
        `Bucket ${bucketName} is not ready for browser operations`,
      );
    }

    if (bucket.tenant && bucket.tenant.status !== TenantStatus.ACTIVE) {
      throw new ForbiddenException(
        `Tenant ${bucket.tenant.id} is not active for browser operations`,
      );
    }

    return bucket;
  }

  private normalizePrefix(prefix?: string): string {
    if (!prefix) {
      return '';
    }

    return this.normalizePath(prefix, false);
  }

  private normalizeObjectKey(objectKey: string): string {
    return this.normalizePath(objectKey, false);
  }

  private normalizeFolderPath(folderPath: string): string {
    const normalized = this.normalizePath(folderPath, true);
    return normalized.endsWith('/') ? normalized : `${normalized}/`;
  }

  private normalizePath(path: string, allowTrailingSlash: boolean): string {
    const normalized = path
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .replace(/\/{2,}/g, '/')
      .trim();

    if (!normalized) {
      throw new BadRequestException('Path cannot be empty');
    }

    const segments = normalized.split('/');

    if (
      segments.some(
        (segment) =>
          segment.length === 0 || segment === '.' || segment === '..',
      )
    ) {
      throw new BadRequestException('Invalid object path');
    }

    return allowTrailingSlash ? normalized : normalized.replace(/\/+$/, '');
  }

  private assertKeyWithinPrefix(objectKey: string, prefix: string) {
    if (!prefix) {
      return;
    }

    const normalizedPrefix = prefix.endsWith('/') ? prefix : `${prefix}/`;

    if (objectKey !== prefix && !objectKey.startsWith(normalizedPrefix)) {
      throw new ForbiddenException(
        `Object key ${objectKey} is outside the allowed prefix ${prefix}`,
      );
    }
  }

  private assertUploadConstraints(contentLength: number) {
    const maxBytes = this.getMaxUploadBytes();

    if (contentLength > maxBytes) {
      throw new BadRequestException(
        `contentLength exceeds max upload size of ${maxBytes} bytes`,
      );
    }
  }

  private getPresignedUrlTtl(): number {
    const ttl = Number.parseInt(
      this.configService.get<string>('PRESIGNED_URL_TTL_SECONDS', '300'),
      10,
    );

    return Number.isNaN(ttl) ? 300 : ttl;
  }

  private getMaxUploadBytes(): number {
    const maxBytes = Number.parseInt(
      this.configService.get<string>('PRESIGNED_MAX_UPLOAD_BYTES', '104857600'),
      10,
    );

    return Number.isNaN(maxBytes) ? 104857600 : maxBytes;
  }
}
