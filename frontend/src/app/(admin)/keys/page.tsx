"use client";

import { useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Plus, MoreHorizontal, Eye, Copy, Trash2, Key, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccessKeys, useCreateAccessKey, useRevokeAccessKey, useDeleteAccessKey } from "@/lib/hooks/use-keys";
import { useSystems } from "@/lib/hooks/use-systems";
import type { AccessKey } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Checkbox } from "@/components/ui/checkbox";

const createKeySchema = z.object({
  description: z.string().min(1, "Description is required"),
  systemId: z.string().optional(),
  permission: z.enum(["admin", "read_write", "read_only"]),
});

type CreateKeyForm = z.infer<typeof createKeySchema>;

const columns: ColumnDef<AccessKey>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        data-state={table.getIsSomePageRowsSelected() ? "indeterminate" : undefined}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "accessKey",
    header: "Access Key",
    cell: ({ row }) => (
      <code className="text-sm bg-muted px-2 py-1 rounded">
        {row.getValue("accessKey")}
      </code>
    ),
  },
  {
    accessorKey: "description",
    header: "Description",
  },
  {
    accessorKey: "systemName",
    header: "System",
    cell: ({ row }) => row.getValue("systemName") || "-",
  },
  {
    accessorKey: "tenantName",
    header: "Tenant",
    cell: ({ row }) => row.getValue("tenantName") || "-",
  },
  {
    accessorKey: "permission",
    header: "Permission",
    cell: ({ row }) => {
      const permission = row.getValue("permission") as string;
      const variant =
        permission === "admin" ? "destructive" : permission === "read_write" ? "default" : "secondary";
      return <Badge variant={variant}>{permission}</Badge>;
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.getValue("status") === "active" ? "default" : "outline"}>
        {row.getValue("status")}
      </Badge>
    ),
  },
  {
    accessorKey: "lastUsedAt",
    header: "Last Used",
    cell: ({ row }) => {
      const date = row.getValue("lastUsedAt") as string | undefined;
      return date ? formatDateTime(date) : "Never";
    },
  },
];

function CreateKeyDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [createdKey, setCreatedKey] = useState<{
    accessKey: string;
    secretKey: string;
  } | null>(null);
  const [copied, setCopied] = useState({ accessKey: false, secretKey: false });
  
  const createMutation = useCreateAccessKey();
  const { data: systems } = useSystems();

  const form = useForm<CreateKeyForm>({
    resolver: zodResolver(createKeySchema),
    defaultValues: {
      description: "",
      permission: "read_write",
    },
  });

  const onSubmit = async (data: CreateKeyForm) => {
    try {
      const result = await createMutation.mutateAsync(data);
      setCreatedKey({
        accessKey: result.accessKey,
        secretKey: result.secretKey,
      });
      toast.success("Access key created successfully");
    } catch (error) {
      toast.error("Failed to create access key");
    }
  };

  const handleCopy = (text: string, field: "accessKey" | "secretKey") => {
    navigator.clipboard.writeText(text);
    setCopied((prev) => ({ ...prev, [field]: true }));
    setTimeout(() => setCopied((prev) => ({ ...prev, [field]: false })), 2000);
  };

  const handleClose = () => {
    setCreatedKey(null);
    form.reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        {createdKey ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-amber-600">
                <Key className="h-5 w-5" />
                Save Your Credentials
              </DialogTitle>
              <DialogDescription className="text-amber-600 font-medium">
                This is the only time you will see the secret key. Copy it now!
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Access Key ID</label>
                <div className="flex gap-2">
                  <code className="flex-1 bg-muted p-3 rounded text-sm break-all">
                    {createdKey.accessKey}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleCopy(createdKey.accessKey, "accessKey")}
                  >
                    {copied.accessKey ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Secret Access Key</label>
                <div className="flex gap-2">
                  <code className="flex-1 bg-muted p-3 rounded text-sm break-all">
                    {createdKey.secretKey}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleCopy(createdKey.secretKey, "secretKey")}
                  >
                    {copied.secretKey ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
                <p className="font-medium">Important:</p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Copy both keys now - the secret key cannot be retrieved later</li>
                  <li>Store the secret key securely (password manager, environment variables)</li>
                  <li>Never share the secret key or commit it to code</li>
                </ul>
              </div>
            </div>
            
            <DialogFooter>
              <Button onClick={handleClose}>I have copied the keys</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Create Access Key</DialogTitle>
              <DialogDescription>
                Create a new access key for API authentication
              </DialogDescription>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="e.g., API key for production backend"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="systemId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>System (Optional)</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a system" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="">All systems</SelectItem>
                          {systems?.map((system) => (
                            <SelectItem key={system.id} value={system.id}>
                              {system.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="permission"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Permission</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="read_only">Read Only</SelectItem>
                          <SelectItem value="read_write">Read & Write</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Creating..." : "Create Key"}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function KeysPage() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [keyToRevoke, setKeyToRevoke] = useState<AccessKey | null>(null);
  const [keyToDelete, setKeyToDelete] = useState<AccessKey | null>(null);
  
  const { data: keys, isLoading } = useAccessKeys();
  const revokeMutation = useRevokeAccessKey();
  const deleteMutation = useDeleteAccessKey();

  const handleRevoke = async () => {
    if (!keyToRevoke) return;
    try {
      await revokeMutation.mutateAsync(keyToRevoke.id);
      toast.success("Access key revoked");
      setKeyToRevoke(null);
    } catch (error) {
      toast.error("Failed to revoke key");
    }
  };

  const handleDelete = async () => {
    if (!keyToDelete) return;
    try {
      await deleteMutation.mutateAsync(keyToDelete.id);
      toast.success("Access key deleted");
      setKeyToDelete(null);
    } catch (error) {
      toast.error("Failed to delete key");
    }
  };

  const tableColumns: ColumnDef<AccessKey>[] = [
    ...columns,
    {
      id: "actions",
      cell: ({ row }) => {
        const key = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>
                <Eye className="mr-2 h-4 w-4" />
                View details
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-amber-600"
                disabled={key.status !== "active"}
                onClick={() => setKeyToRevoke(key)}
              >
                Revoke
              </DropdownMenuItem>
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setKeyToDelete(key)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Access Keys"
        description="Manage API access keys for systems and tenants"
      >
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create Key
        </Button>
      </PageHeader>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      ) : (
        <DataTable
          columns={tableColumns}
          data={keys || []}
          searchColumn="accessKey"
          searchPlaceholder="Search access keys..."
        />
      )}

      <CreateKeyDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />

      {/* Revoke Confirmation Dialog */}
      <Dialog open={!!keyToRevoke} onOpenChange={() => setKeyToRevoke(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke Access Key</DialogTitle>
            <DialogDescription>
              Are you sure you want to revoke the access key &quot;{keyToRevoke?.accessKey}&quot;?
              This will immediately invalidate the key and any applications using it will stop working.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setKeyToRevoke(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleRevoke}
              disabled={revokeMutation.isPending}
            >
              {revokeMutation.isPending ? "Revoking..." : "Revoke Key"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!keyToDelete} onOpenChange={() => setKeyToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Access Key</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete the access key &quot;{keyToDelete?.accessKey}&quot;?
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setKeyToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Key"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
