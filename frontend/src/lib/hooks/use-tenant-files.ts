import { useQuery } from "@tanstack/react-query";
import { tenantApi } from "@/lib/api-client";

export function useTenantBuckets() {
  return useQuery({
    queryKey: ["tenant-buckets"],
    queryFn: () => tenantApi.getBuckets(),
  });
}
