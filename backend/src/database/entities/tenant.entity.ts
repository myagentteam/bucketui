import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { ProvisioningStatus, TenantStatus } from '../database.enums';
import { AccessKey } from './access-key.entity';
import { Bucket } from './bucket.entity';
import { System } from './system.entity';
import { TenantUser } from './tenant-user.entity';

@Entity({ name: 'tenants' })
@Unique('uq_tenants_system_slug', ['systemId', 'slug'])
export class Tenant {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'system_id', type: 'uuid' })
  systemId!: string;

  @ManyToOne(() => System, (system) => system.tenants, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'system_id' })
  system!: System;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar' })
  slug!: string;

  @Column({
    type: 'enum',
    enum: TenantStatus,
  })
  status!: TenantStatus;

  @Column({ name: 'quota_bytes', type: 'bigint', nullable: true })
  quotaBytes!: string | null;

  @Column({
    name: 'provisioning_status',
    type: 'enum',
    enum: ProvisioningStatus,
    default: ProvisioningStatus.PENDING,
  })
  provisioningStatus!: ProvisioningStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => Bucket, (bucket) => bucket.tenant)
  buckets!: Bucket[];

  @OneToMany(() => AccessKey, (accessKey) => accessKey.tenant)
  accessKeys!: AccessKey[];

  @OneToMany(() => TenantUser, (tenantUser) => tenantUser.tenant)
  tenantUsers!: TenantUser[];
}
