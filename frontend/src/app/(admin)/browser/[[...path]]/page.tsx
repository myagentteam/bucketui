"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { FileIcon, FolderIcon, Upload, Download, Trash, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ObjectItem {
  name: string;
  type: "folder" | "file";
  size?: string;
  lastModified: string;
}

const objects: ObjectItem[] = [
  { name: "documents/", type: "folder", lastModified: "2026-03-20" },
  { name: "images/", type: "folder", lastModified: "2026-03-18" },
  { name: "report.pdf", type: "file", size: "2.4 MB", lastModified: "2026-03-25" },
  { name: "data.csv", type: "file", size: "156 KB", lastModified: "2026-03-22" },
  { name: "backup.zip", type: "file", size: "45 MB", lastModified: "2026-03-15" },
];

export default function BrowserPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Object Browser"
        description="Browse and manage objects in buckets"
      >
        <Button variant="outline">
          <Upload className="mr-2 h-4 w-4" />
          Upload
        </Button>
      </PageHeader>

      <div className="flex items-center gap-4">
        <Input
          placeholder="Search objects..."
          className="max-w-sm"
        />
        <div className="flex-1" />
        <Button variant="outline" size="sm">
          Create Folder
        </Button>
      </div>

      <div className="rounded-md border">
        <table className="w-full">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Size</th>
              <th className="px-4 py-3 text-left text-sm font-medium">Last Modified</th>
              <th className="px-4 py-3 text-right text-sm font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {objects.map((obj) => (
              <tr key={obj.name} className="border-b last:border-0">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {obj.type === "folder" ? (
                      <FolderIcon className="h-4 w-4 text-blue-500" />
                    ) : (
                      <FileIcon className="h-4 w-4 text-gray-500" />
                    )}
                    <span className="text-sm">{obj.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {obj.size || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-muted-foreground">
                  {obj.lastModified}
                </td>
                <td className="px-4 py-3 text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Download</DropdownMenuItem>
                      <DropdownMenuItem>Share</DropdownMenuItem>
                      <DropdownMenuItem>Rename</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive">
                        <Trash className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
