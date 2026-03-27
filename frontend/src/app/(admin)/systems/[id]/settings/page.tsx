"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useSystem, useUpdateSystem } from "@/lib/hooks/use-systems";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const updateSystemSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  description: z.string().optional(),
});

type UpdateSystemForm = z.infer<typeof updateSystemSchema>;

export default function SystemSettingsPage() {
  const params = useParams();
  const systemId = params.id as string;
  
  const { data: system, isLoading } = useSystem(systemId);
  const updateMutation = useUpdateSystem(systemId);

  const form = useForm<UpdateSystemForm>({
    resolver: zodResolver(updateSystemSchema),
    defaultValues: {
      name: system?.name || "",
      description: system?.description || "",
    },
    values: {
      name: system?.name || "",
      description: system?.description || "",
    },
  });

  const onSubmit = async (data: UpdateSystemForm) => {
    try {
      await updateMutation.mutateAsync(data);
      toast.success("System updated successfully");
    } catch (error) {
      toast.error("Failed to update system");
    }
  };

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
        <p className="text-muted-foreground">The system you are looking for does not exist.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Settings - ${system.name}`}
        description="Configure system settings"
        breadcrumbItems={[
          { label: "Systems", href: "/systems" },
          { label: system.name, href: `/systems/${systemId}` },
          { label: "Settings" },
        ]}
      >
        <Button variant="outline" >
          <Link href={`/systems/${systemId}`}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to System
          </Link>
        </Button>
      </PageHeader>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>System Information</CardTitle>
          <CardDescription>Update basic system details</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>System Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} value={field.value || ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-4">
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
