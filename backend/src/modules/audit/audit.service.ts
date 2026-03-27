import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { AuditLog } from '../../database/entities';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';
import { CreateAuditLogInput } from './interfaces/create-audit-log.input';

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogsRepository: Repository<AuditLog>,
  ) {}

  async record(input: CreateAuditLogInput): Promise<AuditLog> {
    const auditLog = this.auditLogsRepository.create(input);
    return this.auditLogsRepository.save(auditLog);
  }

  recordAsync(input: CreateAuditLogInput): void {
    setImmediate(() => {
      void this.record(input).catch(() => undefined);
    });
  }

  async findAll(query: ListAuditLogsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const queryBuilder = this.createFilteredQueryBuilder(query)
      .orderBy('audit.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await queryBuilder.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
    };
  }

  async exportCsv(query: ListAuditLogsQueryDto): Promise<string> {
    const items = await this.createFilteredQueryBuilder(query)
      .orderBy('audit.createdAt', 'DESC')
      .getMany();

    const header = [
      'id',
      'actorType',
      'actorId',
      'action',
      'resource',
      'createdAt',
      'metadata',
    ];
    const rows = items.map((item) => [
      item.id,
      item.actorType,
      item.actorId,
      item.action,
      item.resource,
      item.createdAt.toISOString(),
      JSON.stringify(item.metadata),
    ]);

    return [header, ...rows]
      .map((row) => row.map((value) => this.escapeCsv(value)).join(','))
      .join('\n');
  }

  private createFilteredQueryBuilder(
    query: ListAuditLogsQueryDto,
  ): SelectQueryBuilder<AuditLog> {
    const queryBuilder = this.auditLogsRepository.createQueryBuilder('audit');

    if (query.systemId) {
      queryBuilder.andWhere(`audit.metadata ->> 'systemId' = :systemId`, {
        systemId: query.systemId,
      });
    }

    if (query.tenantId) {
      queryBuilder.andWhere(`audit.metadata ->> 'tenantId' = :tenantId`, {
        tenantId: query.tenantId,
      });
    }

    if (query.action) {
      queryBuilder.andWhere('audit.action ILIKE :action', {
        action: `%${query.action}%`,
      });
    }

    if (query.startDate) {
      queryBuilder.andWhere('audit.createdAt >= :startDate', {
        startDate: query.startDate,
      });
    }

    if (query.endDate) {
      queryBuilder.andWhere('audit.createdAt <= :endDate', {
        endDate: query.endDate,
      });
    }

    return queryBuilder;
  }

  private escapeCsv(value: unknown): string {
    const stringValue = this.stringifyCsvValue(value);
    const escapedValue = stringValue.replace(/"/g, '""');
    return `"${escapedValue}"`;
  }

  private stringifyCsvValue(value: unknown): string {
    if (value === null || typeof value === 'undefined') {
      return '';
    }

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      typeof value === 'bigint'
    ) {
      return String(value);
    }

    if (typeof value === 'symbol') {
      return value.toString();
    }

    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    return '[unserializable]';
  }
}
