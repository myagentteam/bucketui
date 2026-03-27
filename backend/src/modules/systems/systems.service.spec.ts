import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { System } from '../../database/entities';
import { SystemsService } from './systems.service';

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

const resolveInput = <T>(value: T): Promise<T> => Promise.resolve(value);

describe('SystemsService', () => {
  let service: SystemsService;
  let systemsRepository: MockRepository<System>;

  beforeEach(async () => {
    systemsRepository = createRepositoryMock<System>();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SystemsService,
        {
          provide: getRepositoryToken(System),
          useValue: systemsRepository,
        },
      ],
    }).compile();

    service = module.get<SystemsService>(SystemsService);
  });

  it('creates a system', async () => {
    const input = {
      name: 'ERP',
      slug: 'erp',
      description: 'Enterprise resource planning',
      isMultiTenant: true,
    };
    const createdSystem = { id: 'system-1', ...input };

    systemsRepository.findOne!.mockResolvedValueOnce(null);
    systemsRepository.create!.mockReturnValue(createdSystem);
    systemsRepository.save!.mockResolvedValue(createdSystem);

    await expect(service.create(input)).resolves.toEqual(createdSystem);
  });

  it('rejects duplicate slugs on create', async () => {
    systemsRepository.findOne!.mockResolvedValue({
      id: 'system-1',
      slug: 'erp',
    });

    await expect(
      service.create({
        name: 'ERP',
        slug: 'erp',
        description: 'Duplicate',
        isMultiTenant: true,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('updates a system', async () => {
    const system = {
      id: 'system-1',
      name: 'ERP',
      slug: 'erp',
      description: null,
      isMultiTenant: true,
      tenants: [],
      buckets: [],
      accessKeys: [],
    };

    systemsRepository.findOne!.mockResolvedValueOnce(system as never);
    systemsRepository.save!.mockImplementation(resolveInput);

    await expect(
      service.update('system-1', {
        name: 'ERP Updated',
        description: 'New description',
      }),
    ).resolves.toMatchObject({
      name: 'ERP Updated',
      description: 'New description',
    });
  });

  it('blocks deletion when resources exist', async () => {
    systemsRepository.findOne!.mockResolvedValue({
      id: 'system-1',
      tenants: [{ id: 'tenant-1' }],
      buckets: [],
      accessKeys: [],
    });

    await expect(service.remove('system-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('throws when system is missing', async () => {
    systemsRepository.findOne!.mockResolvedValue(null);

    await expect(service.findOne('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
