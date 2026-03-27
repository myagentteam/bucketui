import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  AccessKey,
  PolicyTemplate,
  System,
  Tenant,
  User,
} from '../../database/entities';
import { MinioService } from '../minio/minio.service';
import { CreateAccessKeyDto } from './dto/create-access-key.dto';
import { ListAccessKeysQueryDto } from './dto/list-access-keys-query.dto';

@Injectable()
export class AccessKeysService {
  constructor(
    @InjectRepository(AccessKey)
    private readonly accessKeysRepository: Repository<AccessKey>,
    @InjectRepository(System)
    private readonly systemsRepository: Repository<System>,
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,
    @InjectRepository(PolicyTemplate)
    private readonly policyTemplatesRepository: Repository<PolicyTemplate>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly minioService: MinioService,
  ) {}

  async create(createAccessKeyDto: CreateAccessKeyDto) {
    const system = await this.systemsRepository.findOne({
      where: { id: createAccessKeyDto.systemId },
    });

    if (!system) {
      throw new NotFoundException(
        `System ${createAccessKeyDto.systemId} not found`,
      );
    }

    const tenant = createAccessKeyDto.tenantId
      ? await this.tenantsRepository.findOne({
          where: {
            id: createAccessKeyDto.tenantId,
            systemId: createAccessKeyDto.systemId,
          },
        })
      : null;

    if (createAccessKeyDto.tenantId && !tenant) {
      throw new NotFoundException(
        `Tenant ${createAccessKeyDto.tenantId} not found in system ${system.id}`,
      );
    }

    const createdByUser = await this.usersRepository.findOne({
      where: { id: createAccessKeyDto.createdByUserId },
    });

    if (!createdByUser) {
      throw new NotFoundException(
        `User ${createAccessKeyDto.createdByUserId} not found`,
      );
    }

    const policyTemplate = await this.resolvePolicyTemplate(
      createAccessKeyDto.policyTemplateId,
    );
    const policyName = this.buildPolicyName(system.slug, tenant?.slug);

    await this.minioService.createPolicy(
      policyName,
      policyTemplate.policyDocument,
    );

    const credentials = await this.minioService.createAccessKey({
      policyName,
      description:
        createAccessKeyDto.description ??
        this.buildAccessKeyDescription(system.name, tenant?.name),
      expiresAt: createAccessKeyDto.expiresAt
        ? new Date(createAccessKeyDto.expiresAt)
        : undefined,
    });

    const duplicateKey = await this.accessKeysRepository.findOne({
      where: { accessKey: credentials.accessKey },
    });

    if (duplicateKey) {
      throw new ConflictException(
        `Access key ${credentials.accessKey} already exists`,
      );
    }

    const accessKey = await this.accessKeysRepository.save(
      this.accessKeysRepository.create({
        systemId: system.id,
        tenantId: tenant?.id ?? null,
        accessKey: credentials.accessKey,
        description:
          createAccessKeyDto.description ??
          this.buildAccessKeyDescription(system.name, tenant?.name),
        policyTemplateId: policyTemplate.id,
        isActive: true,
        expiresAt: createAccessKeyDto.expiresAt
          ? new Date(createAccessKeyDto.expiresAt)
          : null,
        createdBy: createdByUser.id,
      }),
    );

    return {
      key: accessKey,
      secretKey: credentials.secretKey,
    };
  }

  async findAll(query: ListAccessKeysQueryDto): Promise<AccessKey[]> {
    const where: FindOptionsWhere<AccessKey> = {};

    if (query.systemId) {
      where.systemId = query.systemId;
    }

    if (query.tenantId) {
      where.tenantId = query.tenantId;
    }

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    return this.accessKeysRepository.find({
      where,
      relations: {
        system: true,
        tenant: true,
        policyTemplate: true,
        createdByUser: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async revoke(id: string): Promise<AccessKey> {
    const accessKey = await this.accessKeysRepository.findOne({
      where: { id },
      relations: {
        system: true,
        tenant: true,
        policyTemplate: true,
        createdByUser: true,
      },
    });

    if (!accessKey) {
      throw new NotFoundException(`Access key ${id} not found`);
    }

    if (!accessKey.isActive) {
      return accessKey;
    }

    await this.minioService.disableAccessKey(accessKey.accessKey);

    accessKey.isActive = false;
    return this.accessKeysRepository.save(accessKey);
  }

  private async resolvePolicyTemplate(
    policyTemplateId?: string,
  ): Promise<PolicyTemplate> {
    const policyTemplate = policyTemplateId
      ? await this.policyTemplatesRepository.findOne({
          where: { id: policyTemplateId },
        })
      : await this.policyTemplatesRepository.findOne({
          where: { isSystemDefault: true },
        });

    if (!policyTemplate) {
      throw new NotFoundException(
        policyTemplateId
          ? `Policy template ${policyTemplateId} not found`
          : 'No system default policy template configured',
      );
    }

    return policyTemplate;
  }

  private buildPolicyName(systemSlug: string, tenantSlug?: string): string {
    const scope = tenantSlug ?? 'system';
    const suffix = randomBytes(4).toString('hex');
    return `${systemSlug}-${scope}-key-${suffix}-policy`;
  }

  private buildAccessKeyDescription(
    systemName: string,
    tenantName?: string,
  ): string {
    return tenantName
      ? `${tenantName} access key (${systemName})`
      : `${systemName} access key`;
  }
}
