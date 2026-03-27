"use client";

import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Plus, MoreHorizontal, Eye, Copy } from "lucide-react";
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
  permission: "read_write" | "read_only";
  status: "active" | "inactive";
  created: string;
  lastUsed: string;
}

const data: AccessKey[] = [
  {
    id: "1",
    accessKey: "tenant-app-key",
    description: "Application integration",
    permission: "read_write",
    status: "active",
    created: "2026-01-15",
    lastUsed: "2 hours ago",
  },
  {
    id: "2",
    accessKey: "tenant-readonly",
    description: "Analytics dashboard",
    permission: "read_only",
    status: "active",
    created: "2026-02-01",
    lastUsed: "1 day ago",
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
    accessorKey: "permission",
    header: "Permission",
    cell: ({ row }) => {
      const permission = row.getValue("permission") as string;
      return (
        <Badge variant={permission === "read_write" ? "default" : "secondary"}>
          {permission}
        </Badge>
      );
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
            <DropdownMenuItem>
              <Eye className="mr-2 h-4 w-4" />
              View
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Copy className="mr-2 h-4 w-4" />
              Copy Key
            </DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">Revoke</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export default function TenantKeysPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My Access Keys"
        description="Manage your API access keys"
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
        searchPlaceholder="Search keys..."
      />
    </div>
  );
}
