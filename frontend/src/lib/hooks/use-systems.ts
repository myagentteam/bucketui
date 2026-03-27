import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { systemsApi, tenantsApi, accessKeysApi } from "@/lib/api-client";
import type { CreateSystemInput } from "@/lib/types";

export const systemsKeys = {
  all: ["systems"] as const,
  lists: () => [...systemsKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) => [...systemsKeys.lists(), filters] as const,
  details: () => [...systemsKeys.all, "detail"] as const,
  detail: (id: string) => [...systemsKeys.details(), id] as const,
  tenants: (systemId: string) => [...systemsKeys.detail(systemId), "tenants"] as const,
  keys: (systemId: string) => [...systemsKeys.detail(systemId), "keys"] as const,
};

export function useSystems() {
  return useQuery({
    queryKey: systemsKeys.lists(),
    queryFn: systemsApi.getAll,
  });
}

export function useSystem(id: string) {
  return useQuery({
    queryKey: systemsKeys.detail(id),
    queryFn: () => systemsApi.getById(id),
    enabled: !!id,
  });
}

export function useSystemTenants(systemId: string) {
  return useQuery({
    queryKey: systemsKeys.tenants(systemId),
    queryFn: () => tenantsApi.getBySystemId(systemId),
    enabled: !!systemId,
  });
}

export function useSystemAccessKeys(systemId: string) {
  return useQuery({
    queryKey: systemsKeys.keys(systemId),
    queryFn: () => accessKeysApi.getBySystemId(systemId),
    enabled: !!systemId,
  });
}

export function useCreateSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSystemInput) => systemsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: systemsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
    },
  });
}

export function useUpdateSystem(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Partial<CreateSystemInput>) => systemsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: systemsKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: systemsKeys.lists() });
    },
  });
}

export function useDeleteSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => systemsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: systemsKeys.lists() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
    },
  });
}

// Import dashboard keys for invalidation
import { dashboardKeys } from "./use-dashboard";
