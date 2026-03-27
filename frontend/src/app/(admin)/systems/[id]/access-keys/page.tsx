"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Plus } from "lucide-react";
import { useSystem, useSystemAccessKeys } from "@/lib/hooks/use-systems";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";

export default function SystemAccessKeysPage() {
  const params = useParams();
  const systemId = params.id as string;
  
  const { data: system, isLoading: systemLoading } = useSystem(systemId);
  const { data: keys, isLoading: keysLoading } = useSystemAccessKeys(systemId);

  const isLoading = systemLoading || keysLoading;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Access Keys - ${system?.name || "..."}`}
        description={`Manage API keys for ${system?.name || "this system"}`}
        breadcrumbItems={[
          { label: "Systems", href: "/systems" },
          { label: system?.name || "...", href: `/systems/${systemId}` },
          { label: "Access Keys" },
        ]}
      >
        <div className="flex gap-2">
          <Button variant="outline" >
            <Link href={`/systems/${systemId}`}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to System
            </Link>
          </Button>
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Create Key
          </Button>
        </div>
      </PageHeader>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-[200px] w-full" />
        </div>
      ) : (
        <div className="space-y-4">
          {keys?.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No access keys found for this system.
              </CardContent>
            </Card>
          ) : (
            keys?.map((key) => (
              <Card key={key.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{key.accessKey}</CardTitle>
                      <CardDescription>{key.description}</CardDescription>
                    </div>
                    <div className="flex gap-2">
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
                      <Badge variant={key.status === "active" ? "default" : "outline"}>
                        {key.status}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    <p>Created: {formatDateTime(key.createdAt)}</p>
                    {key.lastUsedAt && <p>Last used: {formatDateTime(key.lastUsedAt)}</p>}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
