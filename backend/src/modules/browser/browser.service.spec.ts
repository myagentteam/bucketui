import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Bucket } from '../../database/entities';
import {
  ProvisioningStatus,
  TenantStatus,
} from '../../database/database.enums';
import { MinioService } from '../minio/minio.service';
import { BrowserService } from './browser.service';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn(),
}));

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

type MockRepository<T extends object> = Partial<
  Record<keyof Repository<T>, jest.Mock>
>;

const createRepositoryMock = <T extends object>(): MockRepository<T> => ({
  findOne: jest.fn(),
});

const createS3ClientMock = () => ({
  send: jest.fn(),
});

const createMinioMock = () => {
  const client = createS3ClientMock();
  return {
    getClient: jest.fn().mockReturnValue(client),
    client,
  };
};

describe('BrowserService', () => {
  let service: BrowserService;
  let bucketsRepository: MockRepository<Bucket>;
  let minioService: ReturnType<typeof createMinioMock>;

  beforeEach(async () => {
    bucketsRepository = createRepositoryMock<Bucket>();
    minioService = createMinioMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BrowserService,
        {
          provide: getRepositoryToken(Bucket),
          useValue: bucketsRepository,
        },
        {
          provide: MinioService,
          useValue: minioService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: string) => {
              const values: Record<string, string> = {
                PRESIGNED_URL_TTL_SECONDS: '300',
                PRESIGNED_MAX_UPLOAD_BYTES: '1000',
              };
              return values[key] ?? fallback;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<BrowserService>(BrowserService);
    jest.mocked(getSignedUrl).mockResolvedValue('https://signed.example.com');
  });

  const activeBucket = {
    id: 'bucket-1',
    bucketName: 'erp-customer-a',
    provisioningStatus: ProvisioningStatus.ACTIVE,
    tenant: {
      id: 'tenant-1',
      status: TenantStatus.ACTIVE,
    },
    system: { id: 'system-1' },
  };

  it('lists objects in a bucket', async () => {
    bucketsRepository.findOne!.mockResolvedValue(activeBucket);
    minioService.client.send.mockResolvedValue({
      Contents: [{ Key: 'docs/file.txt', Size: 12 }],
      CommonPrefixes: [{ Prefix: 'docs/' }],
      IsTruncated: false,
    });

    const result = await service.listObjects('erp-customer-a', {
      prefix: 'docs',
      delimiter: '/',
    });

    expect(minioService.client.send).toHaveBeenCalled();
    expect(result.objects[0].key).toBe('docs/file.txt');
    expect(result.folders).toEqual(['docs/']);
  });

  it('generates a presigned upload URL with constraints', async () => {
    bucketsRepository.findOne!.mockResolvedValue(activeBucket);

    const result = await service.generateUploadUrl('erp-customer-a', {
      objectKey: 'docs/file.txt',
      prefix: 'docs',
      contentType: 'text/plain',
      contentLength: 200,
    });

    expect(getSignedUrl).toHaveBeenCalled();
    expect(result.expiresIn).toBe(300);
    expect(result.headers['content-length']).toBe('200');
  });

  it('rejects uploads over the configured size limit', async () => {
    bucketsRepository.findOne!.mockResolvedValue(activeBucket);

    await expect(
      service.generateUploadUrl('erp-customer-a', {
        objectKey: 'docs/file.txt',
        prefix: 'docs',
        contentLength: 2000,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects keys outside the requested prefix', async () => {
    bucketsRepository.findOne!.mockResolvedValue(activeBucket);

    await expect(
      service.generateDownloadUrl('erp-customer-a', {
        objectKey: 'private/file.txt',
        prefix: 'docs',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('deletes objects within the allowed prefix', async () => {
    bucketsRepository.findOne!.mockResolvedValue(activeBucket);
    minioService.client.send.mockResolvedValue({});

    const result = await service.deleteObjects('erp-customer-a', {
      objectKeys: ['docs/file.txt'],
      prefix: 'docs',
    });

    expect(minioService.client.send).toHaveBeenCalled();
    expect(result.deleted).toEqual(['docs/file.txt']);
  });

  it('creates folder markers with trailing slash', async () => {
    bucketsRepository.findOne!.mockResolvedValue(activeBucket);
    minioService.client.send.mockResolvedValue({});

    const result = await service.createFolder('erp-customer-a', {
      folderPath: 'docs/new-folder',
      prefix: 'docs',
    });

    expect(result.folderPath).toBe('docs/new-folder/');
  });

  it('rejects missing buckets', async () => {
    bucketsRepository.findOne!.mockResolvedValue(null);

    await expect(service.listObjects('missing', {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
