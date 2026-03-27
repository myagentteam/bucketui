import { useQuery } from "@tanstack/react-query";
import { auditLogsApi } from "@/lib/api-client";

export interface AuditLogFilters {
  startDate?: string;
  endDate?: string;
  systemId?: string;
  tenantId?: string;
  actorType?: string;
  action?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export const auditLogsKeys = {
  all: ["audit-logs"] as const,
  lists: () => [...auditLogsKeys.all, "list"] as const,
  list: (filters: AuditLogFilters) => [...auditLogsKeys.lists(), filters] as const,
};

export function useAuditLogs(filters: AuditLogFilters = {}) {
  return useQuery({
    queryKey: auditLogsKeys.list(filters),
    queryFn: () => auditLogsApi.getAll({
      limit: filters.limit || 100,
      offset: filters.offset,
    }),
  });
}

// Export to CSV helper
export function exportAuditLogsToCSV(logs: Array<{
  timestamp: string;
  actorName: string;
  actorType: string;
  action: string;
  resource: string;
  resourceType: string;
  details?: Record<string, unknown>;
}>): string {
  const headers = ["Timestamp", "Actor", "Actor Type", "Action", "Resource", "Resource Type", "Details"];
  
  const rows = logs.map((log) => [
    log.timestamp,
    log.actorName,
    log.actorType,
    log.action,
    log.resource,
    log.resourceType,
    JSON.stringify(log.details || {}),
  ]);
  
  // Escape fields that contain commas or quotes
  const escapeField = (field: string): string => {
    if (field.includes(",") || field.includes('"') || field.includes("\n")) {
      return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
  };
  
  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeField).join(","))
    .join("\n");
  
  return csvContent;
}

export function downloadCSV(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  link.style.visibility = "hidden";
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
