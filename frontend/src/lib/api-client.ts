import type {
  System,
  CreateSystemInput,
  Tenant,
  Bucket,
  AccessKey,
  CreateAccessKeyInput,
  CreateAccessKeyResponse,
  AuditLog,
  DashboardStats,
  StorageTrend,
  TopBucket,
  StorageObject,
  PresignedUrlResponse,
  UploadUrlResponse,
  BrowserListResponse,
} from "./types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    credentials: "include", // Include cookies for auth
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(
      error.message || `API Error: ${response.statusText}`,
      response.status,
      error.code
    );
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// Dashboard API
export const dashboardApi = {
  getStats: () => fetchApi<DashboardStats>("/api/v1/dashboard/stats"),
  
  getStorageTrend: (days: number = 30) =>
    fetchApi<StorageTrend[]>(`/api/v1/dashboard/storage-trend?days=${days}`),
  
  getTopBuckets: (limit: number = 10) =>
    fetchApi<TopBucket[]>(`/api/v1/dashboard/top-buckets?limit=${limit}`),
  
  getRecentActivity: (limit: number = 20) =>
    fetchApi<AuditLog[]>(`/api/v1/dashboard/activity?limit=${limit}`),
};

// Systems API
export const systemsApi = {
  getAll: () => fetchApi<System[]>("/api/v1/systems"),
  
  getById: (id: string) => fetchApi<System>(`/api/v1/systems/${id}`),
  
  create: (data: CreateSystemInput) =>
    fetchApi<System>("/api/v1/systems", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  
  update: (id: string, data: Partial<CreateSystemInput>) =>
    fetchApi<System>(`/api/v1/systems/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  
  delete: (id: string) =>
    fetchApi<void>(`/api/v1/systems/${id}`, {
      method: "DELETE",
    }),
};

// Tenants API
export const tenantsApi = {
  getAll: (params?: { systemId?: string; status?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.systemId) searchParams.append("systemId", params.systemId);
    if (params?.status) searchParams.append("status", params.status);
    const query = searchParams.toString();
    return fetchApi<Tenant[]>(`/api/v1/tenants${query ? `?${query}` : ""}`);
  },
  
  getById: (id: string) => fetchApi<Tenant>(`/api/v1/tenants/${id}`),
  
  getBySystemId: (systemId: string) =>
    fetchApi<Tenant[]>(`/api/v1/systems/${systemId}/tenants`),
};

// Buckets API
export const bucketsApi = {
  getAll: (params?: { systemId?: string; tenantId?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.systemId) searchParams.append("systemId", params.systemId);
    if (params?.tenantId) searchParams.append("tenantId", params.tenantId);
    const query = searchParams.toString();
    return fetchApi<Bucket[]>(`/api/v1/buckets${query ? `?${query}` : ""}`);
  },
};

// Access Keys API
export const accessKeysApi = {
  getAll: (params?: { systemId?: string; tenantId?: string; status?: string }) => {
    const searchParams = new URLSearchParams();
    if (params?.systemId) searchParams.append("systemId", params.systemId);
    if (params?.tenantId) searchParams.append("tenantId", params.tenantId);
    if (params?.status) searchParams.append("status", params.status);
    const query = searchParams.toString();
    return fetchApi<AccessKey[]>(`/api/v1/keys${query ? `?${query}` : ""}`);
  },
  
  getBySystemId: (systemId: string) =>
    fetchApi<AccessKey[]>(`/api/v1/systems/${systemId}/keys`),
  
  create: (data: CreateAccessKeyInput) =>
    fetchApi<CreateAccessKeyResponse>("/api/v1/keys", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  
  revoke: (id: string) =>
    fetchApi<void>(`/api/v1/keys/${id}/revoke`, {
      method: "POST",
    }),
  
  delete: (id: string) =>
    fetchApi<void>(`/api/v1/keys/${id}`, {
      method: "DELETE",
    }),
};

// Audit Logs API
export const auditLogsApi = {
  getAll: (params?: { 
    actorType?: string; 
    action?: string; 
    limit?: number;
    offset?: number;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.actorType) searchParams.append("actorType", params.actorType);
    if (params?.action) searchParams.append("action", params.action);
    if (params?.limit) searchParams.append("limit", String(params.limit));
    if (params?.offset) searchParams.append("offset", String(params.offset));
    const query = searchParams.toString();
    return fetchApi<AuditLog[]>(`/api/v1/audit-logs${query ? `?${query}` : ""}`);
  },
};

// Object Browser API
export const browserApi = {
  listObjects: (bucket: string, prefix?: string, continuationToken?: string) => {
    const searchParams = new URLSearchParams();
    searchParams.append("bucket", bucket);
    if (prefix) searchParams.append("prefix", prefix);
    if (continuationToken) searchParams.append("continuationToken", continuationToken);
    return fetchApi<BrowserListResponse>(`/api/v1/browser/list?${searchParams.toString()}`);
  },
  
  getPresignedDownloadUrl: (bucket: string, key: string, expiresIn?: number) => {
    const searchParams = new URLSearchParams();
    searchParams.append("bucket", bucket);
    searchParams.append("key", key);
    if (expiresIn) searchParams.append("expiresIn", String(expiresIn));
    return fetchApi<PresignedUrlResponse>(`/api/v1/browser/download-url?${searchParams.toString()}`);
  },
  
  getPresignedUploadUrl: (bucket: string, key: string, contentType?: string) => {
    const searchParams = new URLSearchParams();
    searchParams.append("bucket", bucket);
    searchParams.append("key", key);
    if (contentType) searchParams.append("contentType", contentType);
    return fetchApi<UploadUrlResponse>(`/api/v1/browser/upload-url?${searchParams.toString()}`);
  },
  
  deleteObject: (bucket: string, key: string) =>
    fetchApi<void>(`/api/v1/browser/delete`, {
      method: "POST",
      body: JSON.stringify({ bucket, key }),
    }),
  
  deleteObjects: (bucket: string, keys: string[]) =>
    fetchApi<void>(`/api/v1/browser/delete-batch`, {
      method: "POST",
      body: JSON.stringify({ bucket, keys }),
    }),
  
  createFolder: (bucket: string, prefix: string) =>
    fetchApi<void>(`/api/v1/browser/create-folder`, {
      method: "POST",
      body: JSON.stringify({ bucket, prefix }),
    }),
};

// Tenant-specific API (for Tenant Portal)
export const tenantApi = {
  getUsage: () => fetchApi<any>("/api/v1/tenant/usage"),
  
  getKeys: () => fetchApi<AccessKey[]>("/api/v1/tenant/keys"),
  
  createKey: (data: { description?: string }) =>
    fetchApi<CreateAccessKeyResponse>("/api/v1/tenant/keys", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  
  deleteKey: (id: string) =>
    fetchApi<void>(`/api/v1/tenant/keys/${id}`, {
      method: "DELETE",
    }),

  getBuckets: () => fetchApi<Bucket[]>("/api/v1/tenant/buckets"),
};

export { ApiError };
