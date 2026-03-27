"use client";

import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { HardDrive, Users, Server, Key, Database, FileText } from "lucide-react";
import {
  useDashboardStats,
  useStorageTrend,
  useTopBuckets,
  useRecentActivity,
} from "@/lib/hooks/use-dashboard";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { DataTable } from "@/components/data-table";
import { ColumnDef } from "@tanstack/react-table";
import type { TopBucket, AuditLog } from "@/lib/types";
import { formatBytes, formatDate } from "@/lib/utils";

function KPICard({
  title,
  value,
  description,
  icon: Icon,
  isLoading,
}: {
  title: string;
  value: string | number;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isLoading: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className="text-2xl font-bold">{value}</div>
        )}
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  );
}

const topBucketsColumns: ColumnDef<TopBucket>[] = [
  {
    accessorKey: "name",
    header: "Bucket Name",
  },
  {
    accessorKey: "systemName",
    header: "System",
  },
  {
    accessorKey: "tenantName",
    header: "Tenant",
    cell: ({ row }) => row.getValue("tenantName") || "-",
  },
  {
    accessorKey: "sizeBytes",
    header: "Size",
    cell: ({ row }) => formatBytes(row.getValue("sizeBytes")),
  },
  {
    accessorKey: "objectCount",
    header: "Objects",
  },
];

function StorageChart({
  data,
  isLoading,
}: {
  data?: { date: string; usedBytes: number }[];
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[300px] w-full" />
        </CardContent>
      </Card>
    );
  }

  const chartData = data?.map((item) => ({
    date: formatDate(item.date),
    size: item.usedBytes / (1024 * 1024 * 1024), // Convert to GB
  })) || [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Storage Usage Trend</CardTitle>
        <CardDescription>Storage consumption over the last 30 days</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => value.slice(0, 5)}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                tickFormatter={(value) => `${value} GB`}
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                formatter={(value) => [`${Number(value).toFixed(2)} GB`, "Storage Used"]}
              />
              <Area
                type="monotone"
                dataKey="size"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
                fillOpacity={0.2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function ActivityFeed({
  data,
  isLoading,
}: {
  data?: AuditLog[];
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>Latest actions across all systems</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {data?.slice(0, 10).map((log) => (
            <div key={log.id} className="flex items-start gap-3">
              <Badge
                variant={
                  log.actorType === "admin"
                    ? "destructive"
                    : log.actorType === "system"
                    ? "secondary"
                    : "default"
                }
                className="mt-0.5"
              >
                {log.actorType}
              </Badge>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {log.action}
                </p>
                <p className="text-xs text-muted-foreground">
                  {log.actorName} • {log.resource}
                </p>
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {formatDate(log.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: storageTrend, isLoading: trendLoading } = useStorageTrend(30);
  const { data: topBuckets, isLoading: bucketsLoading } = useTopBuckets(5);
  const { data: activity, isLoading: activityLoading } = useRecentActivity(20);

  const kpiData = [
    {
      title: "Total Systems",
      value: stats?.totalSystems ?? 0,
      description: "Active systems",
      icon: Server,
    },
    {
      title: "Total Tenants",
      value: stats?.totalTenants ?? 0,
      description: "Across all systems",
      icon: Users,
    },
    {
      title: "Storage Used",
      value: stats ? formatBytes(stats.totalStorageUsed) : "0 B",
      description: stats
        ? `of ${formatBytes(stats.totalStorageQuota)} quota`
        : "Loading...",
      icon: HardDrive,
    },
    {
      title: "Active Keys",
      value: stats?.activeAccessKeys ?? 0,
      description: "Access credentials",
      icon: Key,
    },
    {
      title: "Total Buckets",
      value: stats?.totalBuckets ?? 0,
      description: "Storage containers",
      icon: Database,
    },
    {
      title: "Total Objects",
      value: stats?.totalObjects?.toLocaleString() ?? 0,
      description: "Stored objects",
      icon: FileText,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Overview of your object storage infrastructure"
      />

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiData.map((kpi) => (
          <KPICard
            key={kpi.title}
            title={kpi.title}
            value={kpi.value}
            description={kpi.description}
            icon={kpi.icon}
            isLoading={statsLoading}
          />
        ))}
      </div>

      {/* Charts & Activity */}
      <div className="grid gap-4 md:grid-cols-2">
        <StorageChart data={storageTrend} isLoading={trendLoading} />
        <ActivityFeed data={activity} isLoading={activityLoading} />
      </div>

      {/* Top Buckets Table */}
      <Card>
        <CardHeader>
          <CardTitle>Top Buckets by Size</CardTitle>
          <CardDescription>Largest storage consumers</CardDescription>
        </CardHeader>
        <CardContent>
          {bucketsLoading ? (
            <Skeleton className="h-[200px] w-full" />
          ) : (
            <DataTable
              columns={topBucketsColumns}
              data={topBuckets || []}
              searchColumn="name"
              searchPlaceholder="Search buckets..."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
