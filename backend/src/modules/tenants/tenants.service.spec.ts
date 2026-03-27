import {
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  PolicyTemplate,
  System,
  Tenant,
  User,
  Bucket,
  AccessKey,
} from '../../database/entities';
import { MinioService } from '../minio/minio.service';
import { TenantsService } from './tenants.service';
import {
  ProvisioningStatus,
  TenantStatus,
  UserRole,
} from '../../database/database.enums';

type MockRepository<T extends object> = Partial<
  Record<keyof Repository<T>, jest.Mock>
>;

const createRepositoryMock = <T extends object>(): MockRepository<T> => ({
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  remove: jest.fn(),
});

const createMinioMock = () => ({
  createBucket: jest.fn(),
  deleteBucket: jest.fn(),
  createPolicy: jest.fn(),
  deletePolicy: jest.fn(),
  createAccessKey: jest.fn(),
  disableAccessKey: jest.fn(),
  enableAccessKey: jest.fn(),
  deleteAccessKey: jest.fn(),
});

const resolveInput = <T>(value: T): Promise<T> => Promise.resolve(value);

describe('TenantsService', () => {
  let service: TenantsService;
  let tenantsRepository: MockRepository<Tenant>;
  let systemsRepository: MockRepository<System>;
  let bucketsRepository: MockRepository<Bucket>;
  let accessKeysRepository: MockRepository<AccessKey>;
  let policyTemplatesRepository: MockRepository<PolicyTemplate>;
  let usersRepository: MockRepository<User>;
  let minioService: ReturnType<typeof createMinioMock>;

  beforeEach(async () => {
    tenantsRepository = createRepositoryMock<Tenant>();
    systemsRepository = createRepositoryMock<System>();
    bucketsRepository = createRepositoryMock<Bucket>();
    accessKeysRepository = createRepositoryMock<AccessKey>();
    policyTemplatesRepository = createRepositoryMock<PolicyTemplate>();
    usersRepository = createRepositoryMock<User>();
    minioService = createMinioMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsService,
        {
          provide: getRepositoryToken(Tenant),
          useValue: tenantsRepository,
        },
        {
          provide: getRepositoryToken(System),
          useValue: systemsRepository,
        },
        {
          provide: getRepositoryToken(Bucket),
          useValue: bucketsRepository,
        },
        {
          provide: getRepositoryToken(AccessKey),
          useValue: accessKeysRepository,
        },
        {
          provide: getRepositoryToken(PolicyTemplate),
          useValue: policyTemplatesRepository,
        },
        {
          provide: getRepositoryToken(User),
          useValue: usersRepository,
        },
        {
          provide: MinioService,
          useValue: minioService,
        },
      ],
    }).compile();

    service = module.get<TenantsService>(TenantsService);
  });

  it('creates a tenant and provisions MinIO resources', async () => {
    const system = {
      id: 'system-1',
      slug: 'erp',
      isMultiTenant: true,
    };
    const user = {
      id: 'user-1',
      email: 'admin@example.com',
      role: UserRole.SUPERADMIN,
    };
    const policyTemplate = {
      id: 'policy-1',
      name: 'default',
      policyDocument: { Statement: [] },
      isSystemDefault: true,
    };
    const tenantEntity = {
      id: 'tenant-1',
      systemId: 'system-1',
      name: 'Customer A',
      slug: 'customer-a',
      status: TenantStatus.ACTIVE,
      quotaBytes: '2048',
      provisioningStatus: ProvisioningStatus.PENDING,
    };
    const bucketEntity = {
      id: 'bucket-1',
      systemId: 'system-1',
      tenantId: 'tenant-1',
      bucketName: 'erp-customer-a',
      purpose: 'primary',
      provisioningStatus: ProvisioningStatus.PENDING,
      minioSyncedAt: null,
    };
    const accessKeyEntity = {
      id: 'key-1',
      accessKey: 'BKTKEY',
      systemId: 'system-1',
      tenantId: 'tenant-1',
      policyTemplateId: 'policy-1',
      createdBy: 'user-1',
      isActive: true,
    };

    systemsRepository.findOne!.mockResolvedValue(system);
    tenantsRepository.findOne!.mockResolvedValueOnce(null);
    usersRepository.findOne!.mockResolvedValue(user);
    policyTemplatesRepository.findOne!.mockResolvedValue(policyTemplate);
    tenantsRepository.create!.mockReturnValue(tenantEntity);
    bucketsRepository.create!.mockReturnValue(bucketEntity);
    accessKeysRepository.create!.mockReturnValue(accessKeyEntity);
    tenantsRepository
      .save!.mockResolvedValueOnce(tenantEntity)
      .mockImplementation(resolveInput);
    bucketsRepository
      .save!.mockResolvedValueOnce(bucketEntity)
      .mockImplementation(resolveInput);
    accessKeysRepository.save!.mockResolvedValue(accessKeyEntity);
    minioService.createAccessKey.mockResolvedValue({
      accessKey: 'BKTKEY',
      secretKey: 'SECRET',
    });
    tenantsRepository.findOne!.mockResolvedValueOnce({
      id: 'tenant-1',
      system,
      buckets: [bucketEntity],
      accessKeys: [accessKeyEntity],
      tenantUsers: [],
      status: TenantStatus.ACTIVE,
      provisioningStatus: ProvisioningStatus.ACTIVE,
    });

    const result = await service.create({
      systemId: 'system-1',
      name: 'Customer A',
      slug: 'customer-a',
      quotaBytes: '2048',
      createdByUserId: 'user-1',
    });

    expect(minioService.createBucket).toHaveBeenCalledWith('erp-customer-a');
    expect(minioService.createPolicy).toHaveBeenCalledWith(
      'erp-customer-a-policy',
      policyTemplate.policyDocument,
    );
    expect(result.secretKey).toBe('SECRET');
    expect(result.tenant.provisioningStatus).toBe(ProvisioningStatus.ACTIVE);
  });

  it('suspends a tenant and disables access keys', async () => {
    const tenant = {
      id: 'tenant-1',
      systemId: 'system-1',
      slug: 'customer-a',
      name: 'Customer A',
      status: TenantStatus.ACTIVE,
      quotaBytes: null,
      provisioningStatus: ProvisioningStatus.ACTIVE,
      system: { id: 'system-1', slug: 'erp' },
      buckets: [],
      accessKeys: [
        {
          id: 'key-1',
          accessKey: 'BKTKEY',
          isActive: true,
        },
      ],
      tenantUsers: [],
    };

    tenantsRepository.findOne!.mockResolvedValue(tenant);
    accessKeysRepository.save!.mockImplementation(resolveInput);
    tenantsRepository.save!.mockImplementation(resolveInput);

    const result = await service.update('tenant-1', {
      status: TenantStatus.SUSPENDED,
    });

    expect(minioService.disableAccessKey).toHaveBeenCalledWith('BKTKEY');
    expect(result.status).toBe(TenantStatus.SUSPENDED);
    expect(result.accessKeys[0].isActive).toBe(false);
  });

  it('deletes a tenant and cleans up MinIO resources', async () => {
    const bucket = {
      id: 'bucket-1',
      bucketName: 'erp-customer-a',
      provisioningStatus: ProvisioningStatus.ACTIVE,
    };
    const tenant = {
      id: 'tenant-1',
      systemId: 'system-1',
      slug: 'customer-a',
      status: TenantStatus.ACTIVE,
      provisioningStatus: ProvisioningStatus.ACTIVE,
      system: { id: 'system-1', slug: 'erp' },
      buckets: [bucket],
      accessKeys: [{ id: 'key-1', accessKey: 'BKTKEY', isActive: true }],
      tenantUsers: [],
    };

    tenantsRepository.findOne!.mockResolvedValue(tenant);
    tenantsRepository.save!.mockImplementation(resolveInput);
    bucketsRepository.save!.mockImplementation(resolveInput);
    accessKeysRepository.save!.mockImplementation(resolveInput);
    accessKeysRepository.remove!.mockImplementation(resolveInput);
    bucketsRepository.remove!.mockImplementation(resolveInput);
    tenantsRepository.remove!.mockImplementation(resolveInput);

    await expect(service.remove('tenant-1')).resolves.toEqual({
      success: true,
    });

    expect(minioService.deleteAccessKey).toHaveBeenCalledWith('BKTKEY');
    expect(minioService.deleteBucket).toHaveBeenCalledWith('erp-customer-a');
    expect(minioService.deletePolicy).toHaveBeenCalledWith(
      'erp-customer-a-policy',
    );
    expect(accessKeysRepository.remove).toHaveBeenCalled();
    expect(bucketsRepository.remove).toHaveBeenCalled();
    expect(tenantsRepository.remove).toHaveBeenCalled();
  });

  it('marks provisioning as failed when MinIO orchestration errors', async () => {
    const system = {
      id: 'system-1',
      slug: 'erp',
      isMultiTenant: true,
    };
    const user = {
      id: 'user-1',
      email: 'admin@example.com',
      role: UserRole.SUPERADMIN,
    };
    const policyTemplate = {
      id: 'policy-1',
      name: 'default',
      policyDocument: { Statement: [] },
      isSystemDefault: true,
    };
    const tenantEntity = {
      id: 'tenant-1',
      systemId: 'system-1',
      name: 'Customer A',
      slug: 'customer-a',
      status: TenantStatus.ACTIVE,
      quotaBytes: null,
      provisioningStatus: ProvisioningStatus.PENDING,
    };
    const bucketEntity = {
      id: 'bucket-1',
      systemId: 'system-1',
      tenantId: 'tenant-1',
      bucketName: 'erp-customer-a',
      purpose: 'primary',
      provisioningStatus: ProvisioningStatus.PENDING,
      minioSyncedAt: null,
    };

    systemsRepository.findOne!.mockResolvedValue(system);
    tenantsRepository.findOne!.mockResolvedValueOnce(null);
    usersRepository.findOne!.mockResolvedValue(user);
    policyTemplatesRepository.findOne!.mockResolvedValue(policyTemplate);
    tenantsRepository.create!.mockReturnValue(tenantEntity);
    bucketsRepository.create!.mockReturnValue(bucketEntity);
    tenantsRepository
      .save!.mockResolvedValueOnce(tenantEntity)
      .mockImplementation(resolveInput);
    bucketsRepository
      .save!.mockResolvedValueOnce(bucketEntity)
      .mockImplementation(resolveInput);
    minioService.createBucket.mockRejectedValue(new Error('boom'));

    await expect(
      service.create({
        systemId: 'system-1',
        name: 'Customer A',
        slug: 'customer-a',
        createdByUserId: 'user-1',
      }),
    ).rejects.toBeInstanceOf(InternalServerErrorException);

    expect(tenantEntity.provisioningStatus).toBe(ProvisioningStatus.FAILED);
    expect(bucketEntity.provisioningStatus).toBe(ProvisioningStatus.FAILED);
  });

  it('rejects slug changes after provisioning', async () => {
    const tenant = {
      id: 'tenant-1',
      systemId: 'system-1',
      slug: 'customer-a',
      status: TenantStatus.ACTIVE,
      provisioningStatus: ProvisioningStatus.ACTIVE,
      system: { id: 'system-1', slug: 'erp' },
      buckets: [{ id: 'bucket-1' }],
      accessKeys: [],
      tenantUsers: [],
    };

    tenantsRepository.findOne!.mockResolvedValue(tenant);

    await expect(
      service.update('tenant-1', { slug: 'customer-b' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
