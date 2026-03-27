import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AccessKey } from './access-key.entity';

@Entity({ name: 'policy_templates' })
export class PolicyTemplate {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', unique: true })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ name: 'policy_document', type: 'jsonb' })
  policyDocument!: Record<string, unknown>;

  @Column({ name: 'is_system_default', type: 'boolean', default: false })
  isSystemDefault!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany(() => AccessKey, (accessKey) => accessKey.policyTemplate)
  accessKeys!: AccessKey[];
}
