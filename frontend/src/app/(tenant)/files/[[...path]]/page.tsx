"use client";

import { useParams } from "next/navigation";
import { ObjectBrowser } from "@/components/browser/object-browser";
import { useState } from "react";

export default function TenantFilesPage() {
  const params = useParams();
  const pathSegments = (params.path as string[]) || [];
  
  // In a real app, the bucket would come from the tenant's profile or JWT
  // For now, we'll use a hardcoded bucket that belongs to a tenant
  const [bucket] = useState("erp-customer-a");

  return (
    <ObjectBrowser 
      bucket={bucket} 
      pathSegments={pathSegments} 
      basePath="/files" 
    />
  );
}
