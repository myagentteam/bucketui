import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HardDrive, Users, Server, FileText } from "lucide-react";

const stats = [
  {
    title: "Total Systems",
    value: "12",
    description: "Active systems",
    icon: Server,
  },
  {
    title: "Total Tenants",
    value: "48",
    description: "Across all systems",
    icon: Users,
  },
  {
    title: "Storage Used",
    value: "2.4 TB",
    description: "Of 10 TB quota",
    icon: HardDrive,
  },
  {
    title: "Total Objects",
    value: "1.2M",
    description: "Stored objects",
    icon: FileText,
  },
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Overview of your object storage infrastructure"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
              <p className="text-xs text-muted-foreground">{stat.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest actions across all systems</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Activity feed will be implemented here.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Storage Usage</CardTitle>
            <CardDescription>Top buckets by storage consumption</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Storage charts will be implemented here.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
