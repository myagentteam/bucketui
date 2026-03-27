import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { tenantApi } from "@/lib/api-client";
import { toast } from "sonner";

export function useTenantKeys() {
  return useQuery({
    queryKey: ["tenant-keys"],
    queryFn: () => tenantApi.getKeys(),
  });
}

export function useCreateTenantKey() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (data: { description?: string }) => tenantApi.createKey(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tenant-keys"] });
      toast.success("Access key created successfully");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to create access key");
    },
  });
}

export function useDeleteTenantKey() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => tenantApi.deleteKey(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tenant-keys"] });
      toast.success("Access key deleted");
    },
    onError: (error: any) => {
      toast.error(error.message || "Failed to delete access key");
    },
  });
}
