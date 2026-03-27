import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { accessKeysApi } from "@/lib/api-client";
import type { CreateAccessKeyInput } from "@/lib/types";

export const keysKeys = {
  all: ["access-keys"] as const,
  lists: () => [...keysKeys.all, "list"] as const,
  list: (filters: { systemId?: string; tenantId?: string; status?: string }) =>
    [...keysKeys.lists(), filters] as const,
  details: () => [...keysKeys.all, "detail"] as const,
  detail: (id: string) => [...keysKeys.details(), id] as const,
};

export function useAccessKeys(filters?: {
  systemId?: string;
  tenantId?: string;
  status?: string;
}) {
  return useQuery({
    queryKey: keysKeys.list(filters || {}),
    queryFn: () => accessKeysApi.getAll(filters),
  });
}

export function useCreateAccessKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAccessKeyInput) => accessKeysApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keysKeys.lists() });
    },
  });
}

export function useRevokeAccessKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => accessKeysApi.revoke(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keysKeys.lists() });
    },
  });
}

export function useDeleteAccessKey() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => accessKeysApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: keysKeys.lists() });
    },
  });
}
