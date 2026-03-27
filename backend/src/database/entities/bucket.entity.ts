import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ProvisioningStatus } from '../database.enums';
import { System } from './system.entity';
import { Tenant } from './tenant.entity';

@Entity({ name: 'buckets' })
export class Bucket {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'system_id', type: 'uuid' })
  systemId!: string;

  @ManyToOne(() => System, (system) => system.buckets, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'system_id' })
  system!: System;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.buckets, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant | null;

  @Column({ name: 'bucket_name', type: 'varchar', unique: true })
  bucketName!: string;

  @Column({ type: 'varchar' })
  purpose!: string;

  @Column({
    name: 'provisioning_status',
    type: 'enum',
    enum: ProvisioningStatus,
    default: ProvisioningStatus.PENDING,
  })
  provisioningStatus!: ProvisioningStatus;

  @Column({ name: 'minio_synced_at', type: 'timestamptz', nullable: true })
  minioSyncedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
