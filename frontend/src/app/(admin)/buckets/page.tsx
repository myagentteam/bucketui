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

interface Bucket {
  id: string;
  name: string;
  system: string;
  tenant: string;
  objects: number;
  size: string;
  created: string;
}

const data: Bucket[] = [
  {
    id: "1",
    name: "erp-customer-a",
    system: "ERP",
    tenant: "Customer A",
    objects: 15420,
    size: "45 GB",
    created: "2026-01-15",
  },
  {
    id: "2",
    name: "erp-customer-a-documents",
    system: "ERP",
    tenant: "Customer A",
    objects: 5230,
    size: "12 GB",
    created: "2026-02-01",
  },
  {
    id: "3",
    name: "crm-customer-b",
    system: "CRM",
    tenant: "Customer B",
    objects: 89300,
    size: "230 GB",
    created: "2025-11-20",
  },
];

const columns: ColumnDef<Bucket>[] = [
  {
    accessorKey: "name",
    header: "Bucket Name",
  },
  {
    accessorKey: "system",
    header: "System",
  },
  {
    accessorKey: "tenant",
    header: "Tenant",
  },
  {
    accessorKey: "objects",
    header: "Objects",
  },
  {
    accessorKey: "size",
    header: "Size",
  },
  {
    accessorKey: "created",
    header: "Created",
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
            <DropdownMenuItem>Browse objects</DropdownMenuItem>
            <DropdownMenuItem>View details</DropdownMenuItem>
            <DropdownMenuItem>Set quota</DropdownMenuItem>
            <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  },
];

export default function BucketsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Buckets"
        description="Manage all storage buckets"
      >
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Bucket
        </Button>
      </PageHeader>

      <DataTable
        columns={columns}
        data={data}
        searchColumn="name"
        searchPlaceholder="Search buckets..."
      />
    </div>
  );
}
