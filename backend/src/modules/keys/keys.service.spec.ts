import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AccessKey,
  PolicyTemplate,
  System,
  Tenant,
  User,
} from '../../database/entities';
import { UserRole } from '../../database/database.enums';
import { MinioService } from '../minio/minio.service';
import { AccessKeysService } from './keys.service';

type MockRepository<T extends object> = Partial<
  Record<keyof Repository<T>, jest.Mock>
>;

const createRepositoryMock = <T extends object>(): MockRepository<T> => ({
  create: jest.fn(),
  save: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
});

const createMinioMock = () => ({
  createPolicy: jest.fn(),
  createAccessKey: jest.fn(),
  disableAccessKey: jest.fn(),
});

const resolveInput = <T>(value: T): Promise<T> => Promise.resolve(value);

describe('AccessKeysService', () => {
  let service: AccessKeysService;
  let accessKeysRepository: MockRepository<AccessKey>;
  let systemsRepository: MockRepository<System>;
  let tenantsRepository: MockRepository<Tenant>;
  let policyTemplatesRepository: MockRepository<PolicyTemplate>;
  let usersRepository: MockRepository<User>;
  let minioService: ReturnType<typeof createMinioMock>;

  beforeEach(async () => {
    accessKeysRepository = createRepositoryMock<AccessKey>();
    systemsRepository = createRepositoryMock<System>();
    tenantsRepository = createRepositoryMock<Tenant>();
    policyTemplatesRepository = createRepositoryMock<PolicyTemplate>();
    usersRepository = createRepositoryMock<User>();
    minioService = createMinioMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AccessKeysService,
        {
          provide: getRepositoryToken(AccessKey),
          useValue: accessKeysRepository,
        },
        {
          provide: getRepositoryToken(System),
          useValue: systemsRepository,
        },
        {
          provide: getRepositoryToken(Tenant),
          useValue: tenantsRepository,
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

    service = module.get<AccessKeysService>(AccessKeysService);
  });

  it('creates an access key and returns the secret only once', async () => {
    const system = { id: 'system-1', slug: 'erp', name: 'ERP' };
    const tenant = {
      id: 'tenant-1',
      systemId: 'system-1',
      slug: 'customer-a',
      name: 'Customer A',
    };
    const policyTemplate = {
      id: 'policy-1',
      isSystemDefault: true,
      policyDocument: { Statement: [] },
    };
    const user = {
      id: 'user-1',
      email: 'admin@example.com',
      role: UserRole.SUPERADMIN,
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
    tenantsRepository.findOne!.mockResolvedValue(tenant);
    usersRepository.findOne!.mockResolvedValue(user);
    policyTemplatesRepository.findOne!.mockResolvedValue(policyTemplate);
    minioService.createAccessKey.mockResolvedValue({
      accessKey: 'BKTKEY',
      secretKey: 'SECRET',
    });
    accessKeysRepository.findOne!.mockResolvedValueOnce(null);
    accessKeysRepository.create!.mockReturnValue(accessKeyEntity);
    accessKeysRepository.save!.mockImplementation(resolveInput);

    const result = await service.create({
      systemId: 'system-1',
      tenantId: 'tenant-1',
      createdByUserId: 'user-1',
    });

    expect(minioService.createPolicy).toHaveBeenCalled();
    expect(result.key.accessKey).toBe('BKTKEY');
    expect(result.secretKey).toBe('SECRET');
  });

  it('lists filtered access keys', async () => {
    const keys = [{ id: 'key-1' }, { id: 'key-2' }];
    accessKeysRepository.find!.mockResolvedValue(keys);

    await expect(
      service.findAll({ tenantId: 'tenant-1', isActive: true }),
    ).resolves.toEqual(keys);
  });

  it('revokes an active access key', async () => {
    const accessKey = {
      id: 'key-1',
      accessKey: 'BKTKEY',
      isActive: true,
      system: { id: 'system-1' },
      tenant: null,
      policyTemplate: { id: 'policy-1' },
      createdByUser: { id: 'user-1' },
    };

    accessKeysRepository.findOne!.mockResolvedValue(accessKey);
    accessKeysRepository.save!.mockImplementation(resolveInput);

    const result = await service.revoke('key-1');

    expect(minioService.disableAccessKey).toHaveBeenCalledWith('BKTKEY');
    expect(result.isActive).toBe(false);
  });

  it('throws when revoking a missing key', async () => {
    accessKeysRepository.findOne!.mockResolvedValue(null);

    await expect(service.revoke('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws on duplicate generated access keys', async () => {
    systemsRepository.findOne!.mockResolvedValue({
      id: 'system-1',
      slug: 'erp',
      name: 'ERP',
    });
    usersRepository.findOne!.mockResolvedValue({
      id: 'user-1',
      email: 'admin@example.com',
      role: UserRole.SUPERADMIN,
    });
    policyTemplatesRepository.findOne!.mockResolvedValue({
      id: 'policy-1',
      isSystemDefault: true,
      policyDocument: { Statement: [] },
    });
    minioService.createAccessKey.mockResolvedValue({
      accessKey: 'BKTKEY',
      secretKey: 'SECRET',
    });
    accessKeysRepository.findOne!.mockResolvedValueOnce({
      id: 'existing',
      accessKey: 'BKTKEY',
    });

    await expect(
      service.create({
        systemId: 'system-1',
        createdByUserId: 'user-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
