import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../../database/entities';
import { AuditService } from './audit.service';

type MockRepository<T extends object> = Partial<
  Record<keyof Repository<T>, jest.Mock>
>;

const createRepositoryMock = <T extends object>(): MockRepository<T> => ({
  create: jest.fn(),
  save: jest.fn(),
  createQueryBuilder: jest.fn(),
});

describe('AuditService', () => {
  let service: AuditService;
  let auditLogsRepository: MockRepository<AuditLog>;

  beforeEach(async () => {
    auditLogsRepository = createRepositoryMock<AuditLog>();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        {
          provide: getRepositoryToken(AuditLog),
          useValue: auditLogsRepository,
        },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  it('records an audit log entry', async () => {
    const input = {
      actorType: 'admin',
      actorId: 'user-1',
      action: 'POST /systems',
      resource: '/api/systems',
      metadata: { systemId: 'system-1' },
    };
    const entity = { id: 'audit-1', ...input };

    auditLogsRepository.create!.mockReturnValue(entity);
    auditLogsRepository.save!.mockResolvedValue(entity);

    await expect(service.record(input)).resolves.toEqual(entity);
  });

  it('lists filtered audit logs with pagination', async () => {
    const queryBuilder = {
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[{ id: 'audit-1' }], 1]),
    };
    auditLogsRepository.createQueryBuilder!.mockReturnValue(queryBuilder);

    const result = await service.findAll({
      page: 2,
      limit: 10,
      systemId: 'system-1',
      tenantId: 'tenant-1',
      action: 'POST',
      startDate: '2026-01-01T00:00:00.000Z',
      endDate: '2026-12-31T23:59:59.999Z',
    });

    expect(queryBuilder.andWhere).toHaveBeenCalledTimes(5);
    expect(queryBuilder.skip).toHaveBeenCalledWith(10);
    expect(result.total).toBe(1);
  });

  it('exports audit logs as CSV', async () => {
    const queryBuilder = {
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([
        {
          id: 'audit-1',
          actorType: 'admin',
          actorId: 'user-1',
          action: 'POST /systems',
          resource: '/api/systems',
          createdAt: new Date('2026-03-28T00:00:00.000Z'),
          metadata: { systemId: 'system-1' },
        },
      ]),
    };
    auditLogsRepository.createQueryBuilder!.mockReturnValue(queryBuilder);

    const csv = await service.exportCsv({});

    expect(csv).toContain('"id","actorType","actorId"');
    expect(csv).toContain('"audit-1","admin","user-1"');
  });
});
