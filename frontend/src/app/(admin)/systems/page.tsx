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

interface System {
  id: string;
  name: string;
  slug: string;
  description: string;
  isMultiTenant: boolean;
  tenantCount: number;
  status: "active" | "inactive";
}

const data: System[] = [
  {
    id: "1",
    name: "ERP System",
    slug: "erp",
    description: "Enterprise Resource Planning",
    isMultiTenant: true,
    tenantCount: 12,
    status: "active",
  },
  {
    id: "2",
    name: "CRM System",
    slug: "crm",
    description: "Customer Relationship Management",
    isMultiTenant: true,
    tenantCount: 8,
    status: "active",
  },
  {
    id: "3",
    name: "Website Assets",
    slug: "website",
    description: "Public website static assets",
    isMultiTenant: false,
    tenantCount: 0,
    status: "active",
  },
];

const columns: ColumnDef<System>[] = [
  {
    accessorKey: "name",
    header: "Name",
  },
  {
    accessorKey: "slug",
    header: "Slug",
  },
  {
    accessorKey: "description",
    header: "Description",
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
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={row.getValue("status") === "active" ? "default" : "destructive"}>
        {row.getValue("status")}
      </Badge>
    ),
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
            <DropdownMenuItem>Edit system</DropdownMenuItem>
            <DropdownMenuItem>View tenants</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export default function SystemsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Systems"
        description="Manage systems that connect to object storage"
      >
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add System
        </Button>
      </PageHeader>

      <DataTable
        columns={columns}
        data={data}
        searchColumn="name"
        searchPlaceholder="Search systems..."
      />
    </div>
  );
}
