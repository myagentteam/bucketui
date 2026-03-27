"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useTenantKeys,
  useCreateTenantKey,
  useDeleteTenantKey,
} from "@/lib/hooks/use-tenant-keys";
import { 
  Key, 
  Plus, 
  Trash2, 
  Copy, 
  Check, 
  AlertCircle,
  Clock,
  ShieldCheck
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

export default function TenantKeysPage() {
  const { data: keys, isLoading } = useTenantKeys();
  const createMutation = useCreateTenantKey();
  const deleteMutation = useDeleteTenantKey();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showSecretDialog, setShowSecretDialog] = useState(false);
  const [newKeyData, setNewKeyData] = useState<{ accessKey: string; secretKey: string } | null>(null);
  const [description, setDescription] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    try {
      const result = await createMutation.mutateAsync({ description });
      setNewKeyData(result);
      setShowCreateDialog(false);
      setShowSecretDialog(true);
      setDescription("");
    } catch (error) {
      toast.error("Failed to create access key");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this access key? This action is irreversible.")) return;
    try {
      await deleteMutation.mutateAsync(id);
      toast.success("Access key deleted");
    } catch (error) {
      toast.error("Failed to delete access key");
    }
  };

  const copyToClipboard = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Access Keys"
        description="Manage your access keys for S3 API access"
      >
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create New Key
        </Button>
      </PageHeader>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Access Key</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Created At</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}><Skeleton className="h-12 w-full" /></TableCell>
                </TableRow>
              ))
            ) : keys?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  No access keys found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              keys?.map((key) => (
                <TableRow key={key.id}>
                  <TableCell className="font-mono font-medium">{key.accessKey}</TableCell>
                  <TableCell>{key.description || "-"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDateTime(key.createdAt)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={key.isActive ? "default" : "secondary"}>
                      {key.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => handleDelete(key.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Create Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Access Key</DialogTitle>
            <DialogDescription>
              Give your new key a description to help you identify it later.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="description">Description (Optional)</Label>
              <Input
                id="description"
                placeholder="e.g. My Backup Service"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Key"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Secret Key Show-Once Dialog */}
      <Dialog open={showSecretDialog} onOpenChange={setShowSecretDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-green-500" />
              Access Key Created
            </DialogTitle>
            <DialogDescription className="text-destructive font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              Copy your Secret Key now. It will never be shown again!
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Access Key ID</Label>
              <div className="flex gap-2">
                <Input readOnly value={newKeyData?.accessKey || ""} className="font-mono" />
                <Button size="icon" variant="outline" onClick={() => copyToClipboard(newKeyData?.accessKey || "")}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Secret Access Key</Label>
              <div className="flex gap-2">
                <Input readOnly value={newKeyData?.secretKey || ""} className="font-mono" type="text" />
                <Button size="icon" variant="outline" onClick={() => copyToClipboard(newKeyData?.secretKey || "")}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full" onClick={() => setShowSecretDialog(false)}>
              I have saved my credentials
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
