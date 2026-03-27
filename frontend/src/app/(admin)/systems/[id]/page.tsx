"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useSystem, useSystemTenants, useSystemAccessKeys } from "@/lib/hooks/use-systems";
import { formatBytes, formatDateTime } from "@/lib/utils";
import {
  Server,
  Users,
  FolderOpen,
  Key,
  HardDrive,
  Calendar,
  ArrowLeft,
  Pencil,
} from "lucide-react";

function SystemOverview({ systemId }: { systemId: string }) {
  const { data: system, isLoading } = useSystem(systemId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-[200px] w-full" />
        <Skeleton className="h-[200px] w-full" />
      </div>
    );
  }

  if (!system) return null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>System Information</CardTitle>
          <CardDescription>Basic details about this system</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Name</p>
              <p className="font-medium">{system.name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Slug</p>
              <p className="font-medium">{system.slug}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Description</p>
              <p className="font-medium">{system.description || "-"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Multi-tenant</p>
              <Badge variant={system.isMultiTenant ? "default" : "secondary"}>
                {system.isMultiTenant ? "Yes" : "No"}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Status</p>
              <Badge variant={system.status === "active" ? "default" : "destructive"}>
                {system.status}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Created</p>
              <p className="font-medium">{formatDateTime(system.createdAt)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tenants</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{system.tenantCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Buckets</CardTitle>
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{system.bucketCount}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SystemTenants({ systemId }: { systemId: string }) {
  const { data: tenants, isLoading } = useSystemTenants(systemId);

  if (isLoading) {
    return <Skeleton className="h-[300px] w-full" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tenants</CardTitle>
        <CardDescription>Tenants belonging to this system</CardDescription>
      </CardHeader>
      <CardContent>
        {tenants?.length === 0 ? (
          <p className="text-muted-foreground">No tenants found.</p>
        ) : (
          <div className="space-y-4">
            {tenants?.map((tenant) => (
              <div
                key={tenant.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div>
                  <p className="font-medium">{tenant.name}</p>
                  <p className="text-sm text-muted-foreground">{tenant.slug}</p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-sm">{formatBytes(tenant.usedBytes)}</p>
                    <Progress
                      value={(tenant.usedBytes / tenant.quotaBytes) * 100}
                      className="w-24 h-2"
                    />
                  </div>
                  <Badge
                    variant={
                      tenant.status === "active"
                        ? "default"
                        : tenant.status === "suspended"
                        ? "secondary"
                        : "outline"
                    }
                  >
                    {tenant.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SystemAccessKeys({ systemId }: { systemId: string }) {
  const { data: keys, isLoading } = useSystemAccessKeys(systemId);

  if (isLoading) {
    return <Skeleton className="h-[300px] w-full" />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Access Keys</CardTitle>
        <CardDescription>API keys for this system</CardDescription>
      </CardHeader>
      <CardContent>
        {keys?.length === 0 ? (
          <p className="text-muted-foreground">No access keys found.</p>
        ) : (
          <div className="space-y-4">
            {keys?.map((key) => (
              <div
                key={key.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div>
                  <p className="font-medium">{key.accessKey}</p>
                  <p className="text-sm text-muted-foreground">
                    {key.description}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      key.permission === "admin"
                        ? "destructive"
                        : key.permission === "read_write"
                        ? "default"
                        : "secondary"
                    }
                  >
                    {key.permission}
                  </Badge>
                  <Badge
                    variant={key.status === "active" ? "default" : "outline"}
                  >
                    {key.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SystemDetailPage() {
  const params = useParams();
  const systemId = params.id as string;
  const { data: system, isLoading } = useSystem(systemId);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!system) {
    return (
      <div className="space-y-6">
        <PageHeader title="System Not Found" />
        <p className="text-muted-foreground">
          The system you are looking for does not exist.
        </p>
        <Button >
          <Link href="/systems">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Systems
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={system.name}
        description={system.description || "System details"}
        breadcrumbItems={[
          { label: "Systems", href: "/systems" },
          { label: system.name },
        ]}
      >
        <Button variant="outline" >
          <Link href={`/systems/${systemId}/settings`}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </Link>
        </Button>
      </PageHeader>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tenants">Tenants</TabsTrigger>
          <TabsTrigger value="keys">Access Keys</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <SystemOverview systemId={systemId} />
        </TabsContent>

        <TabsContent value="tenants">
          <SystemTenants systemId={systemId} />
        </TabsContent>

        <TabsContent value="keys">
          <SystemAccessKeys systemId={systemId} />
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>System Settings</CardTitle>
              <CardDescription>
                Configure system settings and preferences
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">
                Settings form will be implemented here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
