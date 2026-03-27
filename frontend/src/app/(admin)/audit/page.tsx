"use client";

import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table";
import { Button } from "@/components/ui/button";
import { ColumnDef } from "@tanstack/react-table";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  actorType: "admin" | "system" | "tenant";
  action: string;
  resource: string;
  details: string;
}

const data: AuditLog[] = [
  {
    id: "1",
    timestamp: "2026-03-28 10:30:00",
    actor: "admin@bucketui.local",
    actorType: "admin",
    action: "create_key",
    resource: "key:erp-backend-key",
    details: "Created new access key for ERP system",
  },
  {
    id: "2",
    timestamp: "2026-03-28 09:15:00",
    actor: "system",
    actorType: "system",
    action: "upload_object",
    resource: "bucket:erp-customer-a",
    details: "Object uploaded: report.pdf",
  },
  {
    id: "3",
    timestamp: "2026-03-27 16:45:00",
    actor: "tenant@example.com",
    actorType: "tenant",
    action: "delete_object",
    resource: "bucket:erp-customer-a",
    details: "Object deleted: old-data.csv",
  },
];

const columns: ColumnDef<AuditLog>[] = [
  {
    accessorKey: "timestamp",
    header: "Timestamp",
  },
  {
    accessorKey: "actor",
    header: "Actor",
  },
  {
    accessorKey: "actorType",
    header: "Type",
    cell: ({ row }) => {
      const type = row.getValue("actorType") as string;
      const variant = type === "admin" ? "destructive" : type === "system" ? "secondary" : "default";
      return <Badge variant={variant}>{type}</Badge>;
    },
  },
  {
    accessorKey: "action",
    header: "Action",
  },
  {
    accessorKey: "resource",
    header: "Resource",
  },
  {
    accessorKey: "details",
    header: "Details",
  },
];

export default function AuditPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Track all activities across the platform"
      >
        <Button variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Export
        </Button>
      </PageHeader>

      <DataTable
        columns={columns}
        data={data}
        searchColumn="action"
        searchPlaceholder="Search audit logs..."
      />
    </div>
  );
}
