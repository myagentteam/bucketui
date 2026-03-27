import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { System } from '../../database/entities';
import { CreateSystemDto } from './dto/create-system.dto';
import { ListSystemsQueryDto } from './dto/list-systems-query.dto';
import { UpdateSystemDto } from './dto/update-system.dto';

@Injectable()
export class SystemsService {
  constructor(
    @InjectRepository(System)
    private readonly systemsRepository: Repository<System>,
  ) {}

  async create(createSystemDto: CreateSystemDto): Promise<System> {
    const existingSystem = await this.systemsRepository.findOne({
      where: { slug: createSystemDto.slug },
    });

    if (existingSystem) {
      throw new ConflictException(
        `System slug "${createSystemDto.slug}" already exists`,
      );
    }

    const system = this.systemsRepository.create({
      name: createSystemDto.name,
      slug: createSystemDto.slug,
      description: createSystemDto.description ?? null,
      isMultiTenant: createSystemDto.isMultiTenant,
    });

    return this.systemsRepository.save(system);
  }

  async findAll(query: ListSystemsQueryDto): Promise<System[]> {
    const where =
      query.isMultiTenant === undefined
        ? {}
        : { isMultiTenant: query.isMultiTenant };

    return this.systemsRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<System> {
    const system = await this.systemsRepository.findOne({
      where: { id },
      relations: {
        tenants: true,
        buckets: true,
        accessKeys: true,
      },
    });

    if (!system) {
      throw new NotFoundException(`System ${id} not found`);
    }

    return system;
  }

  async update(id: string, updateSystemDto: UpdateSystemDto): Promise<System> {
    const system = await this.findOne(id);

    if (updateSystemDto.slug && updateSystemDto.slug !== system.slug) {
      const duplicateSlug = await this.systemsRepository.findOne({
        where: { slug: updateSystemDto.slug },
      });

      if (duplicateSlug && duplicateSlug.id !== system.id) {
        throw new ConflictException(
          `System slug "${updateSystemDto.slug}" already exists`,
        );
      }

      if (
        system.tenants.length > 0 ||
        system.buckets.length > 0 ||
        system.accessKeys.length > 0
      ) {
        throw new ConflictException(
          'Cannot change system slug after resources have been provisioned',
        );
      }

      system.slug = updateSystemDto.slug;
    }

    if (updateSystemDto.name !== undefined) {
      system.name = updateSystemDto.name;
    }

    if (updateSystemDto.description !== undefined) {
      system.description = updateSystemDto.description ?? null;
    }

    if (updateSystemDto.isMultiTenant !== undefined) {
      system.isMultiTenant = updateSystemDto.isMultiTenant;
    }

    return this.systemsRepository.save(system);
  }

  async remove(id: string): Promise<{ success: true }> {
    const system = await this.findOne(id);

    if (
      system.tenants.length > 0 ||
      system.buckets.length > 0 ||
      system.accessKeys.length > 0
    ) {
      throw new ConflictException(
        'Cannot delete a system while tenants, buckets, or access keys still exist',
      );
    }

    await this.systemsRepository.remove(system);

    return { success: true };
  }
}
