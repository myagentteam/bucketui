"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Plus, MoreHorizontal, Eye, Pencil, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystems, useDeleteSystem } from "@/lib/hooks/use-systems";
import type { System } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useState } from "react";

const columns: ColumnDef<System>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <Link
        href={`/systems/${row.original.id}`}
        className="font-medium hover:underline"
      >
        {row.getValue("name")}
      </Link>
    ),
  },
  {
    accessorKey: "slug",
    header: "Slug",
  },
  {
    accessorKey: "description",
    header: "Description",
    cell: ({ row }) => (
      <span className="text-muted-foreground truncate max-w-[200px] block">
        {row.getValue("description") || "-"}
      </span>
    ),
  },
  {
    accessorKey: "isMultiTenant",
    header: "Multi-tenant",
    cell: ({ row }) => (
      <Badge variant={row.getValue("isMultiTenant") ? "default" : "secondary"}>
        {row.getValue("isMultiTenant") ? "Yes" : "No"}
      </Badge>
    ),
  },
  {
    accessorKey: "tenantCount",
    header: "Tenants",
  },
  {
    accessorKey: "bucketCount",
    header: "Buckets",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.getValue("status") === "active" ? "default" : "destructive"}>
        {row.getValue("status")}
      </Badge>
    ),
  },
  {
    accessorKey: "createdAt",
    header: "Created",
    cell: ({ row }) => formatDateTime(row.getValue("createdAt")),
  },
];

function SystemActions({ system }: { system: System }) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const deleteMutation = useDeleteSystem();

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(system.id);
      toast.success("System deleted successfully");
      setShowDeleteDialog(false);
    } catch (error) {
      toast.error("Failed to delete system");
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger>
          <Button variant="ghost" className="h-8 w-8 p-0">
            <span className="sr-only">Open menu</span>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem >
            <Link href={`/systems/${system.id}`}>
              <Eye className="mr-2 h-4 w-4" />
              View details
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem >
            <Link href={`/systems/${system.id}/settings`}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit system
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem >
            <Link href={`/systems/${system.id}/tenants`}>
              <Eye className="mr-2 h-4 w-4" />
              View tenants
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive"
            onClick={() => setShowDeleteDialog(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete System</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &quot;{system.name}&quot;? This action
              cannot be undone. All associated tenants and buckets will also be
              deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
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
    </>
  );
}

export default function SystemsPage() {
  const { data: systems, isLoading } = useSystems();

  const tableColumns: ColumnDef<System>[] = [
    ...columns,
    {
      id: "actions",
      cell: ({ row }) => <SystemActions system={row.original} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Systems"
        description="Manage systems that connect to object storage"
      >
        <Button >
          <Link href="/systems/new">
            <Plus className="mr-2 h-4 w-4" />
            Add System
          </Link>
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
          data={systems || []}
          searchColumn="name"
          searchPlaceholder="Search systems..."
        />
      )}
    </div>
  );
}
