"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Plus, ArrowLeft, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useSystem, useSystemTenants } from "@/lib/hooks/use-systems";
import type { Tenant } from "@/lib/types";
import { formatBytes, formatDateTime } from "@/lib/utils";

const columns: ColumnDef<Tenant>[] = [
  {
    accessorKey: "name",
    header: "Name",
    cell: ({ row }) => (
      <span className="font-medium">{row.getValue("name")}</span>
    ),
  },
  {
    accessorKey: "slug",
    header: "Slug",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status") as string;
      const variant =
        status === "active" ? "default" : status === "suspended" ? "secondary" : "outline";
      return <Badge variant={variant}>{status}</Badge>;
    },
  },
  {
    accessorKey: "quotaBytes",
    header: "Quota",
    cell: ({ row }) => formatBytes(row.getValue("quotaBytes")),
  },
  {
    accessorKey: "usedBytes",
    header: "Used",
    cell: ({ row }) => {
      const used = row.getValue("usedBytes") as number;
      const quota = row.original.quotaBytes;
      const percentage = (used / quota) * 100;
      return (
        <div className="flex items-center gap-2">
          <span>{formatBytes(used)}</span>
          <span className="text-xs text-muted-foreground">
            ({percentage.toFixed(1)}%)
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: "bucketCount",
    header: "Buckets",
  },
  {
    accessorKey: "createdAt",
    header: "Created",
    cell: ({ row }) => formatDateTime(row.getValue("createdAt")),
  },
];

export default function SystemTenantsPage() {
  const params = useParams();
  const systemId = params.id as string;
  
  const { data: system, isLoading: systemLoading } = useSystem(systemId);
  const { data: tenants, isLoading: tenantsLoading } = useSystemTenants(systemId);

  const isLoading = systemLoading || tenantsLoading;

  const tableColumns: ColumnDef<Tenant>[] = [
    ...columns,
    {
      id: "actions",
      cell: ({ row }) => {
        const tenant = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>View details</DropdownMenuItem>
              <DropdownMenuItem>Edit tenant</DropdownMenuItem>
              <DropdownMenuItem>Manage buckets</DropdownMenuItem>
              <DropdownMenuItem className="text-destructive">
                Suspend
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
        title={`Tenants - ${system?.name || "..."}`}
        description={`Manage tenants for ${system?.name || "this system"}`}
        breadcrumbItems={[
          { label: "Systems", href: "/systems" },
          { label: system?.name || "...", href: `/systems/${systemId}` },
          { label: "Tenants" },
        ]}
      >
        <div className="flex gap-2">
          <Button variant="outline" >
            <Link href={`/systems/${systemId}`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to System
            </Link>
          </Button>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Tenant
          </Button>
        </div>
      </PageHeader>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      ) : (
        <DataTable
          columns={tableColumns}
          data={tenants || []}
          searchColumn="name"
          searchPlaceholder="Search tenants..."
        />
      )}
    </div>
  );
}
