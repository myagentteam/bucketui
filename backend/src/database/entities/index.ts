import { AccessKey } from './access-key.entity';
import { AuditLog } from './audit-log.entity';
import { Bucket } from './bucket.entity';
import { PolicyTemplate } from './policy-template.entity';
import { System } from './system.entity';
import { TenantUser } from './tenant-user.entity';
import { Tenant } from './tenant.entity';
import { User } from './user.entity';

export const databaseEntities = [
  User,
  System,
  Tenant,
  Bucket,
  AccessKey,
  PolicyTemplate,
  AuditLog,
  TenantUser,
];

export {
  AccessKey,
  AuditLog,
  Bucket,
  PolicyTemplate,
  System,
  Tenant,
  TenantUser,
  User,
};
