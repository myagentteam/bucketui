"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useTenantUsage } from "@/lib/hooks/use-tenant-usage";
import { 
  HardDrive, 
  Files, 
  Activity, 
  ArrowUpRight, 
  ArrowDownRight,
  Database
} from "lucide-react";
import { formatBytes } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export default function TenantUsagePage() {
  const { data: usage, isLoading } = useTenantUsage();

  const quotaPercent = usage ? (usage.usedBytes / usage.quotaBytes) * 100 : 0;
  const isOverQuota = quotaPercent >= 90;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Storage Usage"
        description="Monitor your storage consumption and statistics"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Storage Quota Card */}
        <Card className="col-span-full">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle className="text-xl">Storage Quota</CardTitle>
              <CardDescription>Overall storage utilization</CardDescription>
            </div>
            <HardDrive className="h-5 w-5 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <Skeleton className="h-8 w-full" />
            ) : (
              <>
                <div className="flex items-end justify-between">
                  <div className="space-y-1">
                    <p className="text-3xl font-bold">{formatBytes(usage?.usedBytes || 0)}</p>
                    <p className="text-sm text-muted-foreground">
                      of {formatBytes(usage?.quotaBytes || 0)} used
                    </p>
                  </div>
                  <p className="text-sm font-medium">{quotaPercent.toFixed(1)}%</p>
                </div>
                <Progress 
                  value={quotaPercent} 
                  className={`h-3 ${isOverQuota ? "bg-destructive/20" : ""}`}
                />
                {isOverQuota && (
                  <p className="text-sm text-destructive font-medium flex items-center gap-1">
                    <Activity className="h-4 w-4" />
                    Warning: You are approaching your storage limit.
                  </p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Files</CardTitle>
            <Files className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold">{usage?.objectCount.toLocaleString()}</div>
                <p className="text-xs text-muted-foreground">across all buckets</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Ingress (Last 30d)</CardTitle>
            <ArrowDownRight className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold">{formatBytes(usage?.ingressBytes || 0)}</div>
                <p className="text-xs text-muted-foreground">data uploaded</p>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Egress (Last 30d)</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-7 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold">{formatBytes(usage?.egressBytes || 0)}</div>
                <p className="text-xs text-muted-foreground">data downloaded</p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bucket Usage Details */}
      <Card>
        <CardHeader>
          <CardTitle>Bucket Breakdown</CardTitle>
          <CardDescription>Usage stats per bucket</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {isLoading ? (
              Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))
            ) : usage?.buckets.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No buckets found.</p>
            ) : (
              usage?.buckets.map((bucket) => (
                <div key={bucket.name} className="flex items-center justify-between border-b pb-4 last:border-0">
                  <div className="flex items-center gap-3">
                    <Database className="h-5 w-5 text-blue-500" />
                    <div>
                      <p className="font-medium">{bucket.name}</p>
                      <p className="text-xs text-muted-foreground">{bucket.objectCount} files</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">{formatBytes(bucket.usedBytes)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
