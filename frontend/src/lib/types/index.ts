// System types
export interface System {
  id: string;
  name: string;
  slug: string;
  description: string;
  isMultiTenant: boolean;
  tenantCount: number;
  bucketCount: number;
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
}

export interface CreateSystemInput {
  name: string;
  slug: string;
  description?: string;
  isMultiTenant: boolean;
}

// Tenant types
export interface Tenant {
  id: string;
  name: string;
  slug: string;
  systemId: string;
  systemName: string;
  status: "active" | "suspended" | "archived";
  quotaBytes: number;
  usedBytes: number;
  bucketCount: number;
  createdAt: string;
  updatedAt: string;
}

// Bucket types
export interface Bucket {
  id: string;
  name: string;
  systemId: string;
  systemName: string;
  tenantId?: string;
  tenantName?: string;
  objectCount: number;
  sizeBytes: number;
  createdAt: string;
}

// Access Key types
export interface AccessKey {
  id: string;
  accessKey: string;
  description: string;
  systemId: string;
  systemName: string;
  tenantId?: string;
  tenantName?: string;
  permission: "admin" | "read_write" | "read_only";
  status: "active" | "inactive";
  lastUsedAt?: string;
  createdAt: string;
}

export interface CreateAccessKeyInput {
  description: string;
  systemId?: string;
  tenantId?: string;
  permission: "admin" | "read_write" | "read_only";
}

export interface CreateAccessKeyResponse {
  id: string;
  accessKey: string;
  secretKey: string;
  description: string;
  permission: string;
  status: string;
  createdAt: string;
}

// Audit Log types
export interface AuditLog {
  id: string;
  timestamp: string;
  actorType: "admin" | "system" | "tenant";
  actorId: string;
  actorName: string;
  action: string;
  resource: string;
  resourceType: string;
  details: Record<string, unknown>;
  ipAddress?: string;
}

// Dashboard stats
export interface DashboardStats {
  totalSystems: number;
  totalTenants: number;
  totalStorageUsed: number;
  totalStorageQuota: number;
  activeAccessKeys: number;
  totalBuckets: number;
  totalObjects: number;
}

export interface StorageTrend {
  date: string;
  usedBytes: number;
}

export interface TopBucket {
  id: string;
  name: string;
  systemName: string;
  tenantName?: string;
  sizeBytes: number;
  objectCount: number;
}

// Object Browser types
export interface StorageObject {
  key: string;
  name: string;
  type: "folder" | "file";
  size?: number;
  lastModified: string;
  etag?: string;
  contentType?: string;
}

export interface PresignedUrlResponse {
  url: string;
  expiresIn: number;
}

export interface UploadUrlResponse {
  uploadUrl: string;
  key: string;
}

export interface BrowserListResponse {
  objects: StorageObject[];
  prefixes: string[]; // Folder paths
  isTruncated: boolean;
  nextContinuationToken?: string;
}
