"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export default function UsagePage() {
  const quotaBytes = 100 * 1024 * 1024 * 1024; // 100 GB
  const usedBytes = 45 * 1024 * 1024 * 1024; // 45 GB
  const usagePercent = (usedBytes / quotaBytes) * 100;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usage"
        description="Monitor your storage consumption"
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Storage Used</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">45 GB</div>
            <p className="text-xs text-muted-foreground">of 100 GB quota</p>
            <Progress value={usagePercent} className="mt-2 h-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Objects</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">12,450</div>
            <p className="text-xs text-muted-foreground">Across all buckets</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Buckets</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">3</div>
            <p className="text-xs text-muted-foreground">Active buckets</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Usage History</CardTitle>
          <CardDescription>Storage consumption over time</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[300px] flex items-center justify-center text-muted-foreground">
            Usage chart will be implemented here
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Breakdown by Bucket</CardTitle>
          <CardDescription>Storage usage per bucket</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              { name: "erp-customer-a", size: "25 GB", percent: 56 },
              { name: "erp-customer-a-documents", size: "15 GB", percent: 33 },
              { name: "erp-customer-a-archive", size: "5 GB", percent: 11 },
            ].map((bucket) => (
              <div key={bucket.name} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span>{bucket.name}</span>
                  <span className="text-muted-foreground">{bucket.size}</span>
                </div>
                <Progress value={bucket.percent} className="h-2" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
