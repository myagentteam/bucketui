"use client";

import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Plus, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";

interface Tenant {
  id: string;
  name: string;
  slug: string;
  system: string;
  status: "active" | "suspended" | "archived";
  quota: string;
  used: string;
}

const data: Tenant[] = [
  {
    id: "1",
    name: "Customer A",
    slug: "customer-a",
    system: "ERP",
    status: "active",
    quota: "100 GB",
    used: "45 GB",
  },
  {
    id: "2",
    name: "Customer B",
    slug: "customer-b",
    system: "ERP",
    status: "active",
    quota: "500 GB",
    used: "230 GB",
  },
  {
    id: "3",
    name: "Enterprise Client",
    slug: "enterprise-client",
    system: "CRM",
    status: "suspended",
    quota: "1 TB",
    used: "800 GB",
  },
];

const columns: ColumnDef<Tenant>[] = [
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorKey: "slug",
    header: "Slug",
  },
  {
    accessorKey: "system",
    header: "System",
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
    accessorKey: "quota",
    header: "Quota",
  },
  {
    accessorKey: "used",
    header: "Used",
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
            <DropdownMenuItem>Edit tenant</DropdownMenuItem>
            <DropdownMenuItem>View buckets</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">Suspend</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export default function TenantsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Tenants"
        description="Manage tenants across all systems"
      >
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Tenant
        </Button>
      </PageHeader>

      <DataTable
        columns={columns}
        data={data}
        searchColumn="name"
        searchPlaceholder="Search tenants..."
      />
    </div>
  );
}
