export enum UserRole {
  SUPERADMIN = 'superadmin',
  SYSTEM_ADMIN = 'system_admin',
  TENANT_ADMIN = 'tenant_admin',
  READONLY = 'readonly',
}

export enum TenantStatus {
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  ARCHIVED = 'archived',
}

export enum ProvisioningStatus {
  PENDING = 'pending',
  APPLYING = 'applying',
  ACTIVE = 'active',
  FAILED = 'failed',
  DELETING = 'deleting',
}

export enum TenantUserRole {
  TENANT_ADMIN = 'tenant_admin',
  READONLY = 'readonly',
}
