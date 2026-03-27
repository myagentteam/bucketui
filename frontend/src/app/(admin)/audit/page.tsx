"use client";

import { useState, useMemo } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  useAuditLogs,
  exportAuditLogsToCSV,
  downloadCSV,
  type AuditLogFilters,
} from "@/lib/hooks/use-audit-logs";
import { useSystems } from "@/lib/hooks/use-systems";
import { tenantsApi } from "@/lib/api-client";
import { useQuery } from "@tanstack/react-query";
import type { AuditLog } from "@/lib/types";
import { formatRelativeTime, formatFullDate, cn } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Download,
  Calendar as CalendarIcon,
  Search,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Filter,
  X,
  User,
  Activity,
} from "lucide-react";

// Action types for filtering
const ACTION_TYPES = [
  { value: "", label: "All Actions" },
  { value: "create_key", label: "Create Key" },
  { value: "delete_key", label: "Delete Key" },
  { value: "revoke_key", label: "Revoke Key" },
  { value: "create_bucket", label: "Create Bucket" },
  { value: "delete_bucket", label: "Delete Bucket" },
  { value: "upload_object", label: "Upload Object" },
  { value: "delete_object", label: "Delete Object" },
  { value: "download_object", label: "Download Object" },
  { value: "create_system", label: "Create System" },
  { value: "update_system", label: "Update System" },
  { value: "delete_system", label: "Delete System" },
  { value: "create_tenant", label: "Create Tenant" },
  { value: "update_tenant", label: "Update Tenant" },
  { value: "suspend_tenant", label: "Suspend Tenant" },
  { value: "login", label: "Login" },
  { value: "logout", label: "Logout" },
];

// Actor types for filtering
const ACTOR_TYPES = [
  { value: "", label: "All Actors" },
  { value: "admin", label: "Admin" },
  { value: "system", label: "System" },
  { value: "tenant", label: "Tenant" },
];

interface DateRange {
  from?: Date;
  to?: Date;
}

function DateRangePicker({
  value,
  onChange,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Popover>
        <PopoverTrigger>
          <Button
            variant="outline"
            className={cn(
              "w-[280px] justify-start text-left font-normal",
              !value.from && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {value.from ? (
              value.to ? (
                <>
                  {format(value.from, "LLL dd, y")} -{" "}
                  {format(value.to, "LLL dd, y")}
                </>
              ) : (
                format(value.from, "LLL dd, y")
              )
            ) : (
              <span>Pick a date range</span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={value.from}
            selected={{
              from: value.from,
              to: value.to,
            }}
            onSelect={(range) => {
              onChange({
                from: range?.from,
                to: range?.to,
              });
            }}
            numberOfMonths={2}
          />
        </PopoverContent>
      </Popover>
      {(value.from || value.to) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange({})}
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

function ExpandedRowContent({ log }: { log: AuditLog }) {
  return (
    <div className="p-4 bg-muted/50 rounded-lg space-y-3">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-muted-foreground">Log ID:</span>{" "}
          <code className="text-xs">{log.id}</code>
        </div>
        <div>
          <span className="text-muted-foreground">Actor ID:</span>{" "}
          <code className="text-xs">{log.actorId}</code>
        </div>
        {log.ipAddress && (
          <div>
            <span className="text-muted-foreground">IP Address:</span>{" "}
            {log.ipAddress}
          </div>
        )}
      </div>
      
      {log.details && Object.keys(log.details).length > 0 && (
        <div>
          <span className="text-muted-foreground text-sm">Metadata:</span>
          <pre className="mt-1 p-3 bg-background rounded text-xs overflow-auto max-h-48">
            {JSON.stringify(log.details, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

export default function AuditPage() {
  const [filters, setFilters] = useState<AuditLogFilters>({});
  const [dateRange, setDateRange] = useState<DateRange>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const { data: logs, isLoading } = useAuditLogs({
    ...filters,
    startDate: dateRange.from?.toISOString(),
    endDate: dateRange.to?.toISOString(),
  });
  
  const { data: systems } = useSystems();
  const { data: tenants } = useQuery({
    queryKey: ["tenants"],
    queryFn: () => tenantsApi.getAll(),
  });

  // Filter logs by search query
  const filteredLogs = useMemo(() => {
    if (!logs || !searchQuery) return logs;
    
    const query = searchQuery.toLowerCase();
    return logs.filter((log) =>
      log.resource.toLowerCase().includes(query) ||
      log.actorName.toLowerCase().includes(query) ||
      JSON.stringify(log.details).toLowerCase().includes(query)
    );
  }, [logs, searchQuery]);

  const handleExportCSV = () => {
    if (!filteredLogs?.length) {
      toast.error("No logs to export");
      return;
    }
    
    const csv = exportAuditLogsToCSV(filteredLogs);
    const filename = `audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`;
    downloadCSV(csv, filename);
    toast.success(`Exported ${filteredLogs.length} logs to CSV`);
  };

  const toggleRowExpanded = (id: string) => {
    const newSet = new Set(expandedRows);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setExpandedRows(newSet);
  };

  const clearFilters = () => {
    setFilters({});
    setDateRange({});
    setSearchQuery("");
  };

  const hasActiveFilters =
    filters.systemId ||
    filters.tenantId ||
    filters.actorType ||
    filters.action ||
    dateRange.from ||
    dateRange.to ||
    searchQuery;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Log"
        description="Track all activities across the platform"
      >
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="mr-2 h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </PageHeader>

      {/* Filter Bar */}
      <div className="space-y-4 p-4 border rounded-lg bg-card">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">Filters</span>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Clear all
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-4">
          {/* Date Range */}
          <DateRangePicker value={dateRange} onChange={setDateRange} />

          {/* System Filter */}
          <Select
            value={filters.systemId || ""}
            onValueChange={(value) =>
              setFilters((f) => ({ ...f, systemId: value || undefined }))
            }
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All Systems" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Systems</SelectItem>
              {systems?.map((system) => (
                <SelectItem key={system.id} value={system.id}>
                  {system.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Tenant Filter */}
          <Select
            value={filters.tenantId || ""}
            onValueChange={(value) =>
              setFilters((f) => ({ ...f, tenantId: value || undefined }))
            }
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All Tenants" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Tenants</SelectItem>
              {tenants?.map((tenant) => (
                <SelectItem key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Action Type Filter */}
          <Select
            value={filters.action || ""}
            onValueChange={(value) =>
              setFilters((f) => ({ ...f, action: value || undefined }))
            }
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="All Actions" />
            </SelectTrigger>
            <SelectContent>
              {ACTION_TYPES.map((action) => (
                <SelectItem key={action.value} value={action.value}>
                  {action.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Actor Type Filter */}
          <Select
            value={filters.actorType || ""}
            onValueChange={(value) =>
              setFilters((f) => ({ ...f, actorType: value || undefined }))
            }
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All Actors" />
            </SelectTrigger>
            <SelectContent>
              {ACTOR_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by resource, actor, or metadata..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Active Filters Display */}
        {hasActiveFilters && (
          <div className="flex flex-wrap gap-2 pt-2 border-t">
            <span className="text-sm text-muted-foreground">Active:</span>
            {dateRange.from && (
              <Badge variant="secondary">
                <CalendarIcon className="mr-1 h-3 w-3" />
                {format(dateRange.from, "MMM dd")}
                {dateRange.to && ` - ${format(dateRange.to, "MMM dd")}`}
              </Badge>
            )}
            {filters.systemId && (
              <Badge variant="secondary">
                System: {systems?.find((s) => s.id === filters.systemId)?.name}
              </Badge>
            )}
            {filters.tenantId && (
              <Badge variant="secondary">
                Tenant: {tenants?.find((t) => t.id === filters.tenantId)?.name}
              </Badge>
            )}
            {filters.action && (
              <Badge variant="secondary">
                Action: {ACTION_TYPES.find((a) => a.value === filters.action)?.label}
              </Badge>
            )}
            {filters.actorType && (
              <Badge variant="secondary">
                Actor: {ACTOR_TYPES.find((t) => t.value === filters.actorType)?.label}
              </Badge>
            )}
            {searchQuery && (
              <Badge variant="secondary">Search: &quot;{searchQuery}&quot;</Badge>
            )}
          </div>
        )}
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Showing {filteredLogs?.length || 0} of {logs?.length || 0} logs
        </p>
      </div>

      {/* Audit Log Table */}
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-[400px] w-full" />
        </div>
      ) : (
        <div className="border rounded-md">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-3 w-10"></th>
                <th className="px-4 py-3 text-left text-sm font-medium">Time</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Actor</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Action</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Resource</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    No audit logs found matching your filters.
                  </td>
                </tr>
              ) : (
                filteredLogs?.map((log) => (
                  <>
                    <tr
                      key={log.id}
                      className="border-b last:border-0 hover:bg-muted/50 cursor-pointer"
                      onClick={() => toggleRowExpanded(log.id)}
                    >
                      <td className="px-4 py-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleRowExpanded(log.id);
                          }}
                        >
                          {expandedRows.has(log.id) ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="font-medium">
                            {formatRelativeTime(log.timestamp)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatFullDate(log.timestamp)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <div className="flex flex-col">
                            <span>{log.actorName}</span>
                            <Badge
                              variant={
                                log.actorType === "admin"
                                  ? "destructive"
                                  : log.actorType === "system"
                                  ? "secondary"
                                  : "default"
                              }
                              className="w-fit text-xs"
                            >
                              {log.actorType}
                            </Badge>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Activity className="h-4 w-4 text-muted-foreground" />
                          <code className="text-sm bg-muted px-2 py-1 rounded">
                            {log.action}
                          </code>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col">
                          <span className="font-medium truncate max-w-[200px]">
                            {log.resource}
                          </span>
                          <Badge variant="outline" className="w-fit text-xs">
                            {log.resourceType}
                          </Badge>
                        </div>
                      </td>
                    </tr>
                    {expandedRows.has(log.id) && (
                      <tr>
                        <td colSpan={5} className="px-4 py-3 bg-muted/30">
                          <ExpandedRowContent log={log} />
                        </td>
                      </tr>
                    )}
                  </>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
