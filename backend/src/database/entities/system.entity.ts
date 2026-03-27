import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccessKey } from './access-key.entity';
import { Bucket } from './bucket.entity';
import { Tenant } from './tenant.entity';

@Entity({ name: 'systems' })
export class System {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  name!: string;

  @Column({ type: 'varchar', unique: true })
  slug!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'is_multi_tenant', type: 'boolean', default: false })
  isMultiTenant!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => Tenant, (tenant) => tenant.system)
  tenants!: Tenant[];

  @OneToMany(() => Bucket, (bucket) => bucket.system)
  buckets!: Bucket[];

  @OneToMany(() => AccessKey, (accessKey) => accessKey.system)
  accessKeys!: AccessKey[];
}
