import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { browserApi } from "@/lib/api-client";

export const browserKeys = {
  all: ["browser"] as const,
  list: (bucket: string, prefix?: string) =>
    [...browserKeys.all, "list", bucket, prefix || ""] as const,
  downloadUrl: (bucket: string, key: string) =>
    [...browserKeys.all, "download-url", bucket, key] as const,
  uploadUrl: (bucket: string, key: string) =>
    [...browserKeys.all, "upload-url", bucket, key] as const,
};

export function useBrowserList(bucket: string, prefix?: string) {
  return useQuery({
    queryKey: browserKeys.list(bucket, prefix),
    queryFn: () => browserApi.listObjects(bucket, prefix),
    enabled: !!bucket,
  });
}

export function usePresignedDownloadUrl(bucket: string, key: string, enabled: boolean = false) {
  return useQuery({
    queryKey: browserKeys.downloadUrl(bucket, key),
    queryFn: () => browserApi.getPresignedDownloadUrl(bucket, key),
    enabled: enabled && !!bucket && !!key,
    staleTime: 1000 * 60 * 5, // 5 minutes - presigned URLs expire
  });
}

export function useDeleteObject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ bucket, key }: { bucket: string; key: string }) =>
      browserApi.deleteObject(bucket, key),
    onSuccess: (_, variables) => {
      // Invalidate the list query for this bucket
      queryClient.invalidateQueries({
        queryKey: browserKeys.list(variables.bucket, undefined),
      });
    },
  });
}

export function useDeleteObjects() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ bucket, keys }: { bucket: string; keys: string[] }) =>
      browserApi.deleteObjects(bucket, keys),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: browserKeys.list(variables.bucket, undefined),
      });
    },
  });
}

export function useCreateFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ bucket, prefix }: { bucket: string; prefix: string }) =>
      browserApi.createFolder(bucket, prefix),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: browserKeys.list(variables.bucket, undefined),
      });
    },
  });
}

// Helper function to upload file using presigned URL
export async function uploadFileWithPresignedUrl(
  uploadUrl: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        const progress = Math.round((event.loaded / event.total) * 100);
        onProgress(progress);
      }
    });
    
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
      } else {
        reject(new Error(`Upload failed with status ${xhr.status}`));
      }
    });
    
    xhr.addEventListener("error", () => {
      reject(new Error("Upload failed"));
    });
    
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.send(file);
  });
}
