import { useQuery } from "@tanstack/react-query";
import { dashboardApi } from "@/lib/api-client";

export const dashboardKeys = {
  all: ["dashboard"] as const,
  stats: () => [...dashboardKeys.all, "stats"] as const,
  storageTrend: (days: number) => [...dashboardKeys.all, "storage-trend", days] as const,
  topBuckets: (limit: number) => [...dashboardKeys.all, "top-buckets", limit] as const,
  recentActivity: (limit: number) => [...dashboardKeys.all, "activity", limit] as const,
};

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: dashboardApi.getStats,
  });
}

export function useStorageTrend(days: number = 30) {
  return useQuery({
    queryKey: dashboardKeys.storageTrend(days),
    queryFn: () => dashboardApi.getStorageTrend(days),
  });
}

export function useTopBuckets(limit: number = 10) {
  return useQuery({
    queryKey: dashboardKeys.topBuckets(limit),
    queryFn: () => dashboardApi.getTopBuckets(limit),
  });
}

export function useRecentActivity(limit: number = 20) {
  return useQuery({
    queryKey: dashboardKeys.recentActivity(limit),
    queryFn: () => dashboardApi.getRecentActivity(limit),
  });
}
