// =====================================================
// MinIO Admin API Type Definitions
// Reverse-engineered from madmin-go v4 source
// =====================================================

/** MinIO Admin client configuration */
export interface MinioAdminConfig {
  /** MinIO server endpoint (e.g., "localhost:9000") */
  endpoint: string;
  /** Use HTTPS */
  useSSL: boolean;
  /** Root/admin access key */
  accessKey: string;
  /** Root/admin secret key */
  secretKey: string;
  /** Session token (for STS credentials) */
  sessionToken?: string;
  /** Region (empty string for MinIO default) */
  region?: string;
}

/** Admin API version */
export type AdminApiVersion = 'v3' | 'v4';

// --- User Management ---

export interface AddUserRequest {
  secretKey: string;
  policy?: string;
  status: 'enabled' | 'disabled';
}

// --- Service Account (Access Key) Management ---

export interface CreateServiceAccountRequest {
  policy?: Record<string, unknown>;
  targetUser?: string;
  accessKey?: string;
  secretKey?: string;
  name?: string;
  description?: string;
  expiration?: string;
}

export interface CreateServiceAccountResponse {
  credentials: {
    accessKey: string;
    secretKey: string;
    expiration?: string;
  };
}

export interface UpdateServiceAccountRequest {
  accessKey: string;
  newPolicy?: Record<string, unknown>;
  newSecretKey?: string;
  newStatus?: 'on' | 'off';
  newName?: string;
  newDescription?: string;
  newExpiration?: string;
}

// --- Policy Management ---

export interface IamPolicy {
  Version: '2012-10-17';
  Statement: IamPolicyStatement[];
}

export interface IamPolicyStatement {
  Effect: 'Allow' | 'Deny';
  Action: string[];
  Resource: string[];
  Condition?: Record<string, Record<string, string>>;
}

export interface PolicyInfo {
  PolicyName: string;
  Policy: IamPolicy;
  CreateDate: string;
  UpdateDate: string;
}

export interface PolicyAttachRequest {
  policies: string[];
  user?: string;
  group?: string;
}

export interface PolicyAttachResponse {
  policiesAttached: string[];
  updatedAt: string;
}

// --- Bucket Quota ---

export type QuotaType = 'hard';

export interface BucketQuota {
  size: number;
  rate: number;
  requests: number;
  quotatype: QuotaType;
}

// --- Server Info ---

export interface ServerInfo {
  mode: string;
  domain: string[];
  region: string;
  deploymentID: string;
  buckets: { count: number };
  objects: { count: number };
  usage: { size: number };
  servers: ServerProperties[];
}

export interface ServerProperties {
  state: string;
  endpoint: string;
  uptime: number;
  version: string;
  network: Record<string, string>;
}

// --- Health ---

export interface HealthResult {
  healthy: boolean;
  writeQuorum?: number;
  healingDrives?: number;
}

// --- Encryption ---

export enum AeadId {
  AES_256_GCM = 0x00,
  CHACHA20_POLY1305 = 0x01,
  AES_256_GCM_PBKDF2 = 0x02,
}
