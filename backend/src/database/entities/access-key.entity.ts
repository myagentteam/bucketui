import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PolicyTemplate } from './policy-template.entity';
import { System } from './system.entity';
import { Tenant } from './tenant.entity';
import { User } from './user.entity';

@Entity({ name: 'access_keys' })
export class AccessKey {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'system_id', type: 'uuid' })
  systemId!: string;

  @ManyToOne(() => System, (system) => system.accessKeys, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'system_id' })
  system!: System;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId!: string | null;

  @ManyToOne(() => Tenant, (tenant) => tenant.accessKeys, {
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'tenant_id' })
  tenant!: Tenant | null;

  @Column({ name: 'access_key', type: 'varchar', unique: true })
  accessKey!: string;

  @Column({ type: 'varchar', nullable: true })
  description!: string | null;

  @Column({ name: 'policy_template_id', type: 'uuid' })
  policyTemplateId!: string;

  @ManyToOne(
    () => PolicyTemplate,
    (policyTemplate) => policyTemplate.accessKeys,
    {
      nullable: false,
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({ name: 'policy_template_id' })
  policyTemplate!: PolicyTemplate;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'last_used', type: 'timestamptz', nullable: true })
  lastUsed!: Date | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => User, (user) => user.createdAccessKeys, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'created_by' })
  createdByUser!: User;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
