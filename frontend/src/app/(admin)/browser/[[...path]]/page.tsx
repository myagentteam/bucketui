"use client";

import { useParams } from "next/navigation";
import { ObjectBrowser } from "@/components/browser/object-browser";
import { useState } from "react";

export default function BrowserPage() {
  const params = useParams();
  const pathSegments = (params.path as string[]) || [];
  
  // For admin browser, we might want a bucket selector here later
  // For now, using erp-customer-a as default
  const [bucket] = useState("erp-customer-a");

  return (
    <ObjectBrowser 
      bucket={bucket} 
      pathSegments={pathSegments} 
      basePath="/browser" 
    />
  );
}
