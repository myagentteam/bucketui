"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  useBrowserList,
  useDeleteObject,
  useDeleteObjects,
  useCreateFolder,
  uploadFileWithPresignedUrl,
} from "@/lib/hooks/use-browser";
import { browserApi } from "@/lib/api-client";
import {
  FileIcon,
  FolderIcon,
  Upload,
  Download,
  Trash2,
  MoreHorizontal,
  Search,
  X,
  FileText,
  Image as ImageIcon,
  FileArchive,
  FileCode,
  FolderPlus,
  RefreshCw,
  Loader2,
  Eye,
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import { formatBytes, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import type { StorageObject } from "@/lib/types";

// File type icons mapping
function getFileIcon(filename: string) {
  const ext = filename.split(".").pop()?.toLowerCase();
  
  const imageExts = ["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp"];
  const codeExts = ["js", "ts", "jsx", "tsx", "html", "css", "json", "xml", "yaml", "yml"];
  const archiveExts = ["zip", "rar", "7z", "tar", "gz"];
  const textExts = ["txt", "md", "csv", "log"];
  
  if (ext && imageExts.includes(ext)) return <ImageIcon className="h-5 w-5 text-purple-500" />;
  if (ext && codeExts.includes(ext)) return <FileCode className="h-5 w-5 text-blue-500" />;
  if (ext && archiveExts.includes(ext)) return <FileArchive className="h-5 w-5 text-amber-500" />;
  if (ext && textExts.includes(ext)) return <FileText className="h-5 w-5 text-gray-500" />;
  return <FileIcon className="h-5 w-5 text-gray-500" />;
}

function FilePreviewDialog({
  file,
  bucket,
  open,
  onOpenChange,
}: {
  file: StorageObject | null;
  bucket: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isImage = file?.contentType?.startsWith("image/") ||
    ["jpg", "jpeg", "png", "gif", "webp"].some(ext =>
      file?.name.toLowerCase().endsWith(ext)
    );
  const isText = file?.contentType?.startsWith("text/") ||
    ["txt", "md", "json", "csv", "js", "ts", "html", "css", "xml"].some(ext =>
      file?.name.toLowerCase().endsWith(ext)
    );

  const loadPreview = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const response = await browserApi.getPresignedDownloadUrl(bucket, file.key, 300);
      setUrl(response.url);
    } catch (error) {
      toast.error("Failed to load preview");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(open) => { onOpenChange(open); if (!open) setUrl(null); }}>
      <DialogContent className="max-w-4xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>{file?.name}</DialogTitle>
          <DialogDescription>
            {file?.size ? formatBytes(file.size) : ""} • {file?.contentType || "Unknown type"}
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex-1 min-h-[300px] flex items-center justify-center bg-muted rounded-lg overflow-hidden">
          {!url ? (
            <Button onClick={loadPreview} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Eye className="mr-2 h-4 w-4" />}
              Load Preview
            </Button>
          ) : isImage ? (
            <img src={url} alt={file?.name} className="max-w-full max-h-[500px] object-contain" />
          ) : isText ? (
            <iframe src={url} className="w-full h-[500px] border-0" />
          ) : (
            <div className="text-center">
              <FileIcon className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Preview not available for this file type</p>
              <Button className="mt-4" onClick={() => window.open(url!, "_blank")}>
                <Download className="mr-2 h-4 w-4" />
                Download
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ObjectBrowserProps {
  bucket: string;
  pathSegments: string[];
  basePath: string; // e.g., "/browser" or "/files"
  isReadOnly?: boolean;
}

export function ObjectBrowser({
  bucket,
  pathSegments,
  basePath,
  isReadOnly = false,
}: ObjectBrowserProps) {
  const router = useRouter();
  const prefix = pathSegments.length > 0 ? pathSegments.join("/") + "/" : "";
  
  const { data, isLoading, refetch } = useBrowserList(bucket, prefix);
  const deleteMutation = useDeleteObject();
  const deleteManyMutation = useDeleteObjects();
  const createFolderMutation = useCreateFolder();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [itemToDelete, setItemToDelete] = useState<StorageObject | null>(null);
  const [previewFile, setPreviewFile] = useState<StorageObject | null>(null);
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  const [isUploading, setIsUploading] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [showCreateFolder, setShowCreateFolder] = useState(false);

  // Combine folders and files for display
  const items = useMemo(() => {
    const folders: StorageObject[] = (data?.prefixes || []).map((p) => ({
      key: p,
      name: p.replace(prefix, "").replace(/\/$/, ""),
      type: "folder",
      lastModified: "",
    }));
    const files: StorageObject[] = data?.objects || [];
    return [...folders, ...files];
  }, [data, prefix]);

  const filteredItems = useMemo(() => {
    if (!searchQuery) return items;
    return items.filter((item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [items, searchQuery]);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (isReadOnly) return;
    setIsUploading(true);
    const newProgress: Record<string, number> = {};
    
    for (const file of acceptedFiles) {
      const key = prefix + file.name;
      newProgress[file.name] = 0;
      setUploadProgress({ ...newProgress });
      
      try {
        const { uploadUrl } = await browserApi.getPresignedUploadUrl(bucket, key, file.type);
        await uploadFileWithPresignedUrl(uploadUrl, file, (progress) => {
          newProgress[file.name] = progress;
          setUploadProgress({ ...newProgress });
        });
        toast.success(`Uploaded ${file.name}`);
      } catch (error) {
        toast.error(`Failed to upload ${file.name}`);
      }
    }
    
    setIsUploading(false);
    setUploadProgress({});
    refetch();
  }, [bucket, prefix, refetch, isReadOnly]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    noClick: true,
    disabled: isReadOnly,
  });

  const handleNavigate = (item: StorageObject) => {
    if (item.type === "folder") {
      const newPath = item.key.replace(/\/$/, "").split("/");
      router.push(`${basePath}/${newPath.join("/")}`);
    } else {
      setPreviewFile(item);
    }
  };

  const handleDownload = async (item: StorageObject) => {
    try {
      const { url } = await browserApi.getPresignedDownloadUrl(bucket, item.key, 300);
      window.open(url, "_blank");
    } catch (error) {
      toast.error("Failed to generate download link");
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete || isReadOnly) return;
    try {
      await deleteMutation.mutateAsync({ bucket, key: itemToDelete.key });
      toast.success("Deleted successfully");
      setItemToDelete(null);
    } catch (error) {
      toast.error("Failed to delete");
    }
  };

  const handleBulkDelete = async () => {
    if (isReadOnly) return;
    const keys = Array.from(selectedItems);
    if (keys.length === 0) return;
    
    try {
      await deleteManyMutation.mutateAsync({ bucket, keys });
      toast.success(`Deleted ${keys.length} items`);
      setSelectedItems(new Set());
    } catch (error) {
      toast.error("Failed to delete items");
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim() || isReadOnly) return;
    const folderPrefix = prefix + newFolderName.trim() + "/";
    
    try {
      await createFolderMutation.mutateAsync({ bucket, prefix: folderPrefix });
      toast.success("Folder created");
      setNewFolderName("");
      setShowCreateFolder(false);
      refetch();
    } catch (error) {
      toast.error("Failed to create folder");
    }
  };

  // Build breadcrumbs
  const breadcrumbs = [{ name: bucket, href: basePath }];
  let currentPath = "";
  for (const segment of pathSegments) {
    currentPath += `/${segment}`;
    breadcrumbs.push({ name: segment, href: `${basePath}${currentPath}` });
  }

  const allSelected = filteredItems.length > 0 && selectedItems.size === filteredItems.length;
  const someSelected = selectedItems.size > 0 && selectedItems.size < filteredItems.length;

  return (
    <div className="space-y-4" {...getRootProps()}>
      <input {...getInputProps()} />
      
      {/* Drag overlay */}
      {isDragActive && !isReadOnly && (
        <div className="fixed inset-0 bg-primary/20 border-4 border-primary border-dashed z-50 flex items-center justify-center">
          <div className="bg-background p-8 rounded-lg shadow-lg text-center">
            <Upload className="h-12 w-12 mx-auto mb-4 text-primary" />
            <p className="text-xl font-medium">Drop files here to upload</p>
          </div>
        </div>
      )}

      <PageHeader
        title="Files"
        description={`Manage objects in bucket: ${bucket}`}
      >
        {!isReadOnly && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowCreateFolder(true)}>
              <FolderPlus className="mr-2 h-4 w-4" />
              New Folder
            </Button>
            <Button onClick={() => (document.querySelector('input[type="file"]') as HTMLInputElement)?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Upload
            </Button>
          </div>
        )}
      </PageHeader>

      {/* Breadcrumbs */}
      <Breadcrumb>
        <BreadcrumbList>
          {breadcrumbs.map((crumb, index) => (
            <BreadcrumbItem key={crumb.href}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbLink href={crumb.href}>{crumb.name}</BreadcrumbLink>
            </BreadcrumbItem>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      {/* Toolbar */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        {selectedItems.size > 0 && !isReadOnly && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{selectedItems.size} selected</Badge>
            <Button variant="destructive" size="sm" onClick={handleBulkDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedItems(new Set())}>
              <X className="mr-2 h-4 w-4" />
              Clear
            </Button>
          </div>
        )}
        
        <Button variant="outline" size="icon" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Upload progress */}
      {isUploading && Object.entries(uploadProgress).map(([name, progress]) => (
        <div key={name} className="flex items-center gap-4 text-sm">
          <span className="w-32 truncate">{name}</span>
          <Progress value={progress} className="flex-1 h-2" />
          <span className="w-12 text-right">{progress}%</span>
        </div>
      ))}

      {/* File list */}
      <div className="rounded-md border">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 w-10">
                <Checkbox
                  checked={allSelected}
                  data-state={someSelected ? "indeterminate" : undefined}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      setSelectedItems(new Set(filteredItems.map((i) => i.key)));
                    } else {
                      setSelectedItems(new Set());
                    }
                  }}
                  disabled={isReadOnly}
                />
              </th>
              <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Size</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Last Modified</th>
              <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-4">
                  <Skeleton className="h-[300px] w-full" />
                </td>
              </tr>
            ) : filteredItems.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted-foreground">
                  {searchQuery ? "No files match your search" : "This folder is empty"}
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => (
                <tr
                  key={item.key}
                  className="border-b last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3">
                    <Checkbox
                      checked={selectedItems.has(item.key)}
                      onCheckedChange={(checked) => {
                        const newSet = new Set(selectedItems);
                        if (checked) {
                          newSet.add(item.key);
                        } else {
                          newSet.delete(item.key);
                        }
                        setSelectedItems(newSet);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      disabled={isReadOnly}
                    />
                  </td>
                  <td
                    className="px-4 py-3 cursor-pointer"
                    onClick={() => handleNavigate(item)}
                  >
                    <div className="flex items-center gap-3">
                      {item.type === "folder" ? (
                        <FolderIcon className="h-5 w-5 text-blue-500" />
                      ) : (
                        getFileIcon(item.name)
                      )}
                      <span className="font-medium">{item.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {item.size ? formatBytes(item.size) : "-"}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {item.lastModified ? formatDateTime(item.lastModified) : "-"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {item.type === "file" && (
                          <>
                            <DropdownMenuItem onClick={() => setPreviewFile(item)}>
                              <Eye className="mr-2 h-4 w-4" />
                              Preview
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownload(item)}>
                              <Download className="mr-2 h-4 w-4" />
                              Download
                            </DropdownMenuItem>
                          </>
                        )}
                        {!isReadOnly && (
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => setItemToDelete(item)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Delete Confirmation Dialog */}
      {!isReadOnly && (
        <Dialog open={!!itemToDelete} onOpenChange={() => setItemToDelete(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete {itemToDelete?.type === "folder" ? "Folder" : "File"}</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete &quot;{itemToDelete?.name}&quot;?
                {itemToDelete?.type === "folder" && " All contents will be deleted."}
                This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setItemToDelete(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? "Deleting..." : "Delete"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* Create Folder Dialog */}
      {!isReadOnly && (
        <Dialog open={showCreateFolder} onOpenChange={setShowCreateFolder}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Folder</DialogTitle>
              <DialogDescription>
                Enter a name for the new folder
              </DialogDescription>
            </DialogHeader>
            <Input
              placeholder="Folder name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateFolder(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim() || createFolderMutation.isPending}
              >
                {createFolderMutation.isPending ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* File Preview Dialog */}
      <FilePreviewDialog
        file={previewFile}
        bucket={bucket}
        open={!!previewFile}
        onOpenChange={() => setPreviewFile(null)}
      />
    </div>
  );
}
