"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FileIcon, FolderIcon, Upload, MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";

interface ObjectItem {
  name: string;
  type: "folder" | "file";
  size?: string;
  lastModified: string;
}

const objects: ObjectItem[] = [
  { name: "invoices/", type: "folder", lastModified: "2026-03-20" },
  { name: "contracts/", type: "folder", lastModified: "2026-03-18" },
  { name: "report-q1.pdf", type: "file", size: "2.4 MB", lastModified: "2026-03-25" },
  { name: "data-export.csv", type: "file", size: "156 KB", lastModified: "2026-03-22" },
];

export default function FilesPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="My Files"
        description="Manage your files and folders"
      >
        <Button>
          <Upload className="mr-2 h-4 w-4" />
          Upload
        </Button>
      </PageHeader>

      {/* Storage Usage */}
      <div className="rounded-lg border p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Storage Usage</span>
          <span className="text-sm text-muted-foreground">45 GB of 100 GB</span>
        </div>
        <Progress value={45} className="h-2" />
      </div>

      <div className="flex items-center gap-4">
        <Input
          placeholder="Search files..."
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
                      <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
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
