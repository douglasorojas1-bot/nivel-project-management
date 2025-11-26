import { Skeleton } from "@/components/ui/skeleton";

/**
 * DashboardSkeleton - Content-aware skeleton loader for the Dashboard page
 * 
 * Mimics the actual dashboard layout:
 * - Header with navigation
 * - Project selector breadcrumb
 * - 4 KPI cards in a row
 * - 2 chart placeholders below
 */
export function DashboardSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation Skeleton */}
      <header className="bg-card shadow-medium border-b border-border">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              {/* Logo */}
              <Skeleton className="h-8 w-20" />
              {/* Navigation items */}
              <div className="hidden md:flex items-center gap-4">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-28" />
              </div>
            </div>
            {/* User avatar */}
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Page Header */}
        <div className="mb-8 border-b border-border pb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3">
              {/* Page Title */}
              <Skeleton className="h-10 w-64" />
              {/* Breadcrumb */}
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-12" />
                <span className="text-muted-foreground">/</span>
                <Skeleton className="h-4 w-20" />
              </div>
              {/* Project Selector */}
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-9 w-64 rounded-full" />
              </div>
            </div>
            {/* Action Buttons */}
            <div className="flex gap-3">
              <Skeleton className="h-9 w-28" />
              <Skeleton className="h-9 w-32" />
            </div>
          </div>
        </div>

        {/* KPI Cards Row - 4 cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="bg-card rounded-2xl border border-border p-6 shadow-sm"
            >
              {/* Card Header */}
              <div className="flex items-center justify-between mb-4">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-8 w-8 rounded-lg" />
              </div>
              {/* Main Value */}
              <Skeleton className="h-10 w-24 mb-3" />
              {/* Sub-metrics */}
              <div className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
              {/* Progress bar */}
              <Skeleton className="h-2 w-full mt-4 rounded-full" />
            </div>
          ))}
        </div>

        {/* Chart Section - 2 charts side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {[...Array(2)].map((_, i) => (
            <div
              key={i}
              className="bg-card rounded-2xl border border-border p-6 shadow-sm"
            >
              {/* Chart Header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <Skeleton className="h-6 w-40 mb-2" />
                  <Skeleton className="h-4 w-56" />
                </div>
                <Skeleton className="h-8 w-24" />
              </div>
              {/* Chart Area */}
              <div className="h-64 flex items-end justify-between gap-2 px-4">
                {/* Bar chart skeleton */}
                {[40, 65, 45, 80, 55, 70, 60, 75, 50, 85, 65, 70].map((height, j) => (
                  <Skeleton
                    key={j}
                    className="flex-1 rounded-t-sm"
                    style={{ height: `${height}%` }}
                  />
                ))}
              </div>
              {/* Chart Legend */}
              <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t border-border">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3 w-3 rounded-full" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Additional Cards Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div
              key={i}
              className="bg-card rounded-2xl border border-border p-6 shadow-sm"
            >
              <div className="flex items-center gap-3 mb-4">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <div>
                  <Skeleton className="h-5 w-28 mb-1" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="h-8 w-20 mb-2" />
              <Skeleton className="h-3 w-full" />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

