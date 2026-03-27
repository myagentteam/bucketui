"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  LayoutDashboard,
  Server,
  Users,
  FolderOpen,
  Key,
  Files,
  ScrollText,
  Settings,
  HardDrive,
  LogOut,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const adminNavItems: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Systems", href: "/systems", icon: Server },
  { title: "Tenants", href: "/tenants", icon: Users },
  { title: "Buckets", href: "/buckets", icon: FolderOpen },
  { title: "Access Keys", href: "/keys", icon: Key },
  { title: "Object Browser", href: "/browser", icon: Files },
  { title: "Audit Log", href: "/audit", icon: ScrollText },
  { title: "Settings", href: "/settings", icon: Settings },
];

const tenantNavItems: NavItem[] = [
  { title: "My Files", href: "/files", icon: Files },
  { title: "My Keys", href: "/access-keys", icon: Key },
  { title: "Usage", href: "/usage", icon: HardDrive },
];

interface SidebarProps {
  variant: "admin" | "tenant";
  userName?: string;
  userEmail?: string;
}

export function Sidebar({ variant, userName, userEmail }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const navItems = variant === "admin" ? adminNavItems : tenantNavItems;

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Logged out successfully");
      router.push("/login");
      router.refresh();
    } catch (error) {
      toast.error("Failed to logout");
    }
  };

  return (
    <aside
      className={cn(
        "flex flex-col border-r bg-sidebar transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Header */}
      <div className="flex h-14 items-center border-b px-4">
        <Link
          href={variant === "admin" ? "/dashboard" : "/files"}
          className={cn(
            "flex items-center gap-2 font-semibold transition-opacity",
            collapsed && "justify-center"
          )}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HardDrive className="h-4 w-4" />
          </div>
          {!collapsed && <span className="text-lg">BucketUI</span>}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-auto py-4">
        <div className="px-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center w-full rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-secondary text-secondary-foreground" 
                    : "hover:bg-muted hover:text-foreground",
                  collapsed && "justify-center px-2"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="ml-2">{item.title}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* User Section */}
      <div className="border-t p-4">
        {!collapsed && (
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
              <span className="text-xs font-medium">
                {userName?.charAt(0) || "U"}
              </span>
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-sm font-medium truncate">{userName || "User"}</span>
              <span className="text-xs text-muted-foreground truncate">
                {userEmail || "user@example.com"}
              </span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className={cn("h-8 w-8", collapsed && "w-full")}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </Button>

          {!collapsed && (
            <Button
              variant="ghost"
              className="flex-1 justify-start gap-2 h-8"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4" />
              <span className="text-sm">Logout</span>
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}
