"use client";

import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Plus, MoreHorizontal, Key } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

interface AccessKey {
  id: string;
  accessKey: string;
  description: string;
  system: string;
  tenant: string;
  permission: "admin" | "read_write" | "read_only";
  status: "active" | "inactive";
  lastUsed: string;
}

const data: AccessKey[] = [
  {
    id: "1",
    accessKey: "erp-backend-key",
    description: "ERP backend service",
    system: "ERP",
    tenant: "Customer A",
    permission: "read_write",
    status: "active",
    lastUsed: "2 hours ago",
  },
  {
    id: "2",
    accessKey: "crm-readonly",
    description: "CRM analytics",
    system: "CRM",
    tenant: "Customer B",
    permission: "read_only",
    status: "active",
    lastUsed: "1 day ago",
  },
  {
    id: "3",
    accessKey: "admin-key",
    description: "Admin access",
    system: "All",
    tenant: "-",
    permission: "admin",
    status: "active",
    lastUsed: "5 minutes ago",
  },
];

const columns: ColumnDef<AccessKey>[] = [
  {
    accessorKey: "accessKey",
    header: "Access Key",
  },
  {
    accessorKey: "description",
    header: "Description",
  },
  {
    accessorKey: "system",
    header: "System",
  },
  {
    accessorKey: "permission",
    header: "Permission",
    cell: ({ row }) => {
      const permission = row.getValue("permission") as string;
      const variant = permission === "admin" ? "destructive" : permission === "read_write" ? "default" : "secondary";
      return <Badge variant={variant}>{permission}</Badge>;
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.getValue("status") === "active" ? "default" : "secondary"}>
        {row.getValue("status")}
      </Badge>
    ),
  },
  {
    accessorKey: "lastUsed",
    header: "Last Used",
  },
  {
    id: "actions",
    cell: ({ row }) => {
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
            <DropdownMenuItem>Edit key</DropdownMenuItem>
            <DropdownMenuItem>Rotate key</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">Revoke</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export default function KeysPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Access Keys"
        description="Manage access keys for systems and tenants"
      >
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Key
        </Button>
      </PageHeader>

      <DataTable
        columns={columns}
        data={data}
        searchColumn="accessKey"
        searchPlaceholder="Search access keys..."
      />
    </div>
  );
}
