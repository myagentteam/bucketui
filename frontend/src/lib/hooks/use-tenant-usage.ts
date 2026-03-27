import { useQuery } from "@tanstack/react-query";
import { tenantApi } from "@/lib/api-client";

export interface TenantUsageData {
  usedBytes: number;
  quotaBytes: number;
  objectCount: number;
  ingressBytes: number;
  egressBytes: number;
  buckets: {
    name: string;
    usedBytes: number;
    objectCount: number;
  }[];
}

export function useTenantUsage() {
  return useQuery({
    queryKey: ["tenant-usage"],
    queryFn: () => tenantApi.getUsage() as Promise<TenantUsageData>,
  });
}
