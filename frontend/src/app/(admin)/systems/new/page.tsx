"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useCreateSystem } from "@/lib/hooks/use-systems";
import { toast } from "sonner";

const createSystemSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .regex(/^[a-z0-9-]+$/, "Slug can only contain lowercase letters, numbers, and hyphens"),
  description: z.string().optional().or(z.literal("")),
  isMultiTenant: z.boolean(),
});

type CreateSystemForm = z.infer<typeof createSystemSchema>;

export default function NewSystemPage() {
  const router = useRouter();
  const createMutation = useCreateSystem();

  const form = useForm<CreateSystemForm>({
    resolver: zodResolver(createSystemSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      isMultiTenant: false,
    },
  });

  // Auto-generate slug from name
  const watchName = form.watch("name");
  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  const onSubmit = async (data: CreateSystemForm) => {
    try {
      // Remove empty description
      const submitData = {
        ...data,
        description: data.description?.trim() || undefined,
      };
      await createMutation.mutateAsync(submitData);
      toast.success("System created successfully");
      router.push("/systems");
    } catch (error) {
      toast.error("Failed to create system");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create System"
        description="Add a new system to manage object storage"
        breadcrumbItems={[
          { label: "Systems", href: "/systems" },
          { label: "Create" },
        ]}
      >
        <Button variant="outline" >
          <Link href="/systems">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
      </PageHeader>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>System Information</CardTitle>
          <CardDescription>
            Enter the details for the new system
          </CardDescription>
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
                      <Input
                        placeholder="e.g., ERP System"
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          // Auto-generate slug if slug field is empty
                          if (!form.getValues("slug")) {
                            form.setValue("slug", generateSlug(e.target.value));
                          }
                        }}
                      />
                    </FormControl>
                    <FormDescription>
                      A descriptive name for this system
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Slug</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g., erp-system"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      URL-friendly identifier (lowercase letters, numbers, hyphens only)
                    </FormDescription>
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
                      <Textarea
                        placeholder="Describe the purpose of this system..."
                        {...field}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormDescription>
                      Optional description for documentation
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="isMultiTenant"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Multi-tenant</FormLabel>
                      <FormDescription>
                        Enable if this system has multiple tenants requiring isolated storage
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="flex gap-4">
                <Button
                  type="submit"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Create System
                </Button>
                <Button type="button" variant="outline" >
                  <Link href="/systems">Cancel</Link>
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
