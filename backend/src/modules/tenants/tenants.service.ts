import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import {
  ProvisioningStatus,
  TenantStatus,
} from '../../database/database.enums';
import {
  AccessKey,
  Bucket,
  PolicyTemplate,
  System,
  Tenant,
  User,
} from '../../database/entities';
import { MinioService } from '../minio/minio.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ListTenantsQueryDto } from './dto/list-tenants-query.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { assertProvisioningTransition } from './tenant-provisioning-state-machine';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantsRepository: Repository<Tenant>,
    @InjectRepository(System)
    private readonly systemsRepository: Repository<System>,
    @InjectRepository(Bucket)
    private readonly bucketsRepository: Repository<Bucket>,
    @InjectRepository(AccessKey)
    private readonly accessKeysRepository: Repository<AccessKey>,
    @InjectRepository(PolicyTemplate)
    private readonly policyTemplatesRepository: Repository<PolicyTemplate>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly minioService: MinioService,
  ) {}

  async create(createTenantDto: CreateTenantDto) {
    const system = await this.systemsRepository.findOne({
      where: { id: createTenantDto.systemId },
    });

    if (!system) {
      throw new NotFoundException(
        `System ${createTenantDto.systemId} not found`,
      );
    }

    if (!system.isMultiTenant) {
      throw new ConflictException(
        `System ${system.id} does not allow tenant provisioning`,
      );
    }

    const existingTenant = await this.tenantsRepository.findOne({
      where: {
        systemId: createTenantDto.systemId,
        slug: createTenantDto.slug,
      },
    });

    if (existingTenant) {
      throw new ConflictException(
        `Tenant slug "${createTenantDto.slug}" already exists for this system`,
      );
    }

    const createdByUser = await this.usersRepository.findOne({
      where: { id: createTenantDto.createdByUserId },
    });

    if (!createdByUser) {
      throw new NotFoundException(
        `User ${createTenantDto.createdByUserId} not found`,
      );
    }

    const policyTemplate = await this.resolvePolicyTemplate(
      createTenantDto.policyTemplateId,
    );
    const bucketPurpose = createTenantDto.bucketPurpose ?? 'primary';
    const bucketName = this.buildBucketName(
      system.slug,
      createTenantDto.slug,
      bucketPurpose,
    );
    const policyName = this.buildPolicyName(system.slug, createTenantDto.slug);

    let tenant = await this.tenantsRepository.save(
      this.tenantsRepository.create({
        systemId: system.id,
        name: createTenantDto.name,
        slug: createTenantDto.slug,
        status: TenantStatus.ACTIVE,
        quotaBytes: createTenantDto.quotaBytes ?? null,
        provisioningStatus: ProvisioningStatus.PENDING,
      }),
    );

    let bucket = await this.bucketsRepository.save(
      this.bucketsRepository.create({
        systemId: system.id,
        tenantId: tenant.id,
        bucketName,
        purpose: bucketPurpose,
        provisioningStatus: ProvisioningStatus.PENDING,
        minioSyncedAt: null,
      }),
    );

    let provisionedAccessKey: string | null = null;
    let createdSecretKey: string | null = null;
    let bucketCreated = false;
    let policyCreated = false;

    try {
      tenant = await this.transitionTenantProvisioning(
        tenant,
        ProvisioningStatus.APPLYING,
      );
      bucket = await this.transitionBucketProvisioning(
        bucket,
        ProvisioningStatus.APPLYING,
      );

      await this.minioService.createBucket(bucket.bucketName);
      bucketCreated = true;

      if (tenant.quotaBytes) {
        await this.minioService.setBucketQuota(
          bucket.bucketName,
          parseInt(tenant.quotaBytes, 10),
        );
      }

      await this.minioService.createPolicy(
        policyName,
        policyTemplate.policyDocument,
      );
      policyCreated = true;

      const credentials = await this.minioService.createAccessKey({
        policyName,
        description:
          createTenantDto.accessKeyDescription ??
          `${createTenantDto.name} primary key`,
        expiresAt: createTenantDto.expiresAt
          ? new Date(createTenantDto.expiresAt)
          : undefined,
      });

      provisionedAccessKey = credentials.accessKey;
      createdSecretKey = credentials.secretKey;

      const accessKey = await this.accessKeysRepository.save(
        this.accessKeysRepository.create({
          systemId: system.id,
          tenantId: tenant.id,
          accessKey: credentials.accessKey,
          description:
            createTenantDto.accessKeyDescription ??
            `${createTenantDto.name} primary key`,
          policyTemplateId: policyTemplate.id,
          isActive: true,
          expiresAt: createTenantDto.expiresAt
            ? new Date(createTenantDto.expiresAt)
            : null,
          createdBy: createdByUser.id,
        }),
      );

      tenant = await this.transitionTenantProvisioning(
        tenant,
        ProvisioningStatus.ACTIVE,
      );
      bucket = await this.transitionBucketProvisioning(
        bucket,
        ProvisioningStatus.ACTIVE,
      );
      bucket.minioSyncedAt = new Date();
      bucket = await this.bucketsRepository.save(bucket);

      return {
        tenant: await this.findOne(tenant.id),
        bucket,
        accessKey,
        secretKey: createdSecretKey,
      };
    } catch (error) {
      tenant.provisioningStatus = ProvisioningStatus.FAILED;
      bucket.provisioningStatus = ProvisioningStatus.FAILED;
      await this.tenantsRepository.save(tenant);
      await this.bucketsRepository.save(bucket);

      if (provisionedAccessKey) {
        await this.minioService.deleteAccessKey(provisionedAccessKey);
      }

      if (policyCreated) {
        await this.minioService.deletePolicy(policyName);
      }

      if (bucketCreated) {
        await this.minioService.deleteBucket(bucket.bucketName);
      }

      throw new InternalServerErrorException(
        error instanceof Error ? error.message : 'Tenant provisioning failed',
      );
    }
  }

  async findAll(query: ListTenantsQueryDto): Promise<Tenant[]> {
    const where: FindOptionsWhere<Tenant> = {};

    if (query.systemId) {
      where.systemId = query.systemId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.provisioningStatus) {
      where.provisioningStatus = query.provisioningStatus;
    }

    return this.tenantsRepository.find({
      where,
      relations: {
        system: true,
        buckets: true,
        accessKeys: true,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Tenant> {
    const tenant = await this.tenantsRepository.findOne({
      where: { id },
      relations: {
        system: true,
        buckets: true,
        accessKeys: true,
        tenantUsers: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant ${id} not found`);
    }

    return tenant;
  }

  async update(id: string, updateTenantDto: UpdateTenantDto): Promise<Tenant> {
    const tenant = await this.findOne(id);

    if (updateTenantDto.slug && updateTenantDto.slug !== tenant.slug) {
      const duplicateTenant = await this.tenantsRepository.findOne({
        where: {
          systemId: tenant.systemId,
          slug: updateTenantDto.slug,
        },
      });

      if (duplicateTenant && duplicateTenant.id !== tenant.id) {
        throw new ConflictException(
          `Tenant slug "${updateTenantDto.slug}" already exists for this system`,
        );
      }

      if (tenant.buckets.length > 0 || tenant.accessKeys.length > 0) {
        throw new ConflictException(
          'Cannot change tenant slug after resources have been provisioned',
        );
      }

      tenant.slug = updateTenantDto.slug;
    }

    if (updateTenantDto.name !== undefined) {
      tenant.name = updateTenantDto.name;
    }

    if (updateTenantDto.quotaBytes !== undefined) {
      tenant.quotaBytes = updateTenantDto.quotaBytes;
    }

    if (updateTenantDto.status && updateTenantDto.status !== tenant.status) {
      if (updateTenantDto.status === TenantStatus.SUSPENDED) {
        for (const accessKey of tenant.accessKeys) {
          await this.minioService.disableAccessKey(accessKey.accessKey);
          accessKey.isActive = false;
        }

        if (tenant.accessKeys.length > 0) {
          await this.accessKeysRepository.save(tenant.accessKeys);
        }
      }

      if (
        tenant.status === TenantStatus.SUSPENDED &&
        updateTenantDto.status === TenantStatus.ACTIVE
      ) {
        for (const accessKey of tenant.accessKeys) {
          await this.minioService.enableAccessKey(accessKey.accessKey);
          accessKey.isActive = true;
        }

        if (tenant.accessKeys.length > 0) {
          await this.accessKeysRepository.save(tenant.accessKeys);
        }
      }

      tenant.status = updateTenantDto.status;
    }

    await this.tenantsRepository.save(tenant);

    return this.findOne(tenant.id);
  }

  async remove(id: string): Promise<{ success: true }> {
    const tenant = await this.findOne(id);

    await this.transitionTenantProvisioning(
      tenant,
      ProvisioningStatus.DELETING,
    );

    for (const bucket of tenant.buckets) {
      await this.transitionBucketProvisioning(
        bucket,
        ProvisioningStatus.DELETING,
      );
    }

    for (const accessKey of tenant.accessKeys) {
      await this.minioService.deleteAccessKey(accessKey.accessKey);
      accessKey.isActive = false;
    }

    if (tenant.accessKeys.length > 0) {
      await this.accessKeysRepository.save(tenant.accessKeys);
    }

    for (const bucket of tenant.buckets) {
      await this.minioService.deleteBucket(bucket.bucketName);
    }

    await this.minioService.deletePolicy(
      this.buildPolicyName(tenant.system.slug, tenant.slug),
    );

    if (tenant.accessKeys.length > 0) {
      await this.accessKeysRepository.remove(tenant.accessKeys);
    }

    if (tenant.buckets.length > 0) {
      await this.bucketsRepository.remove(tenant.buckets);
    }

    await this.tenantsRepository.remove(tenant);

    return { success: true };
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

  private async transitionTenantProvisioning(
    tenant: Tenant,
    nextStatus: ProvisioningStatus,
  ): Promise<Tenant> {
    assertProvisioningTransition(tenant.provisioningStatus, nextStatus);
    tenant.provisioningStatus = nextStatus;
    return this.tenantsRepository.save(tenant);
  }

  private async transitionBucketProvisioning(
    bucket: Bucket,
    nextStatus: ProvisioningStatus,
  ): Promise<Bucket> {
    assertProvisioningTransition(bucket.provisioningStatus, nextStatus);
    bucket.provisioningStatus = nextStatus;
    return this.bucketsRepository.save(bucket);
  }

  private buildBucketName(
    systemSlug: string,
    tenantSlug: string,
    purpose: string,
  ): string {
    return purpose === 'primary'
      ? `${systemSlug}-${tenantSlug}`
      : `${systemSlug}-${tenantSlug}-${purpose}`;
  }

  private buildPolicyName(systemSlug: string, tenantSlug: string): string {
    return `${systemSlug}-${tenantSlug}-policy`;
  }
}
