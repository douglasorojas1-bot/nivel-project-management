import { Skeleton } from "@/components/ui/skeleton";

/**
 * ScheduleSkeleton - Content-aware skeleton loader for the Schedule page
 * 
 * Mimics the actual schedule layout:
 * - Header with navigation and project selector
 * - Page title with project info
 * - Toolbar with filters and actions
 * - Data table with task rows
 */
export function ScheduleSkeleton() {
  return (
    <div className="bg-background min-h-screen">
      {/* Header Navigation Skeleton */}
      <header className="bg-card shadow-medium border-b border-border">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-6">
              {/* Logo */}
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-lg" />
                <Skeleton className="h-6 w-16" />
              </div>
              {/* Navigation items */}
              <div className="hidden md:flex items-center gap-4">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-28" />
              </div>
            </div>
            <div className="flex items-center gap-4">
              {/* Project Selector */}
              <Skeleton className="h-9 w-64 rounded-full" />
              {/* User avatar */}
              <Skeleton className="h-8 w-8 rounded-full" />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        <div className="space-y-4">
          {/* Page Header */}
          <div className="border-b border-border pb-6">
            {/* Project Title */}
            <Skeleton className="h-9 w-80 mb-4" />
            {/* Project Info Row */}
            <div className="flex items-center space-x-6">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 w-48" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          </div>

          {/* Breadcrumb & Secondary Project Selector */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-12" />
              <span className="text-muted-foreground">/</span>
              <Skeleton className="h-4 w-28" />
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-9 w-72 rounded-full" />
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex items-center justify-between py-4 border-b border-border">
            <div className="flex items-center gap-3">
              {/* Search */}
              <Skeleton className="h-9 w-64 rounded-md" />
              {/* Filters */}
              <Skeleton className="h-9 w-28 rounded-md" />
              <Skeleton className="h-9 w-32 rounded-md" />
            </div>
            <div className="flex items-center gap-2">
              {/* View toggles */}
              <Skeleton className="h-9 w-9 rounded-md" />
              <Skeleton className="h-9 w-9 rounded-md" />
              <div className="w-px h-6 bg-border mx-2" />
              {/* Action buttons */}
              <Skeleton className="h-9 w-28 rounded-md" />
              <Skeleton className="h-9 w-32 rounded-md" />
            </div>
          </div>

          {/* Data Table */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-4 px-6 py-4 bg-muted/50 border-b border-border">
              <div className="col-span-1">
                <Skeleton className="h-4 w-8" />
              </div>
              <div className="col-span-3">
                <Skeleton className="h-4 w-24" />
              </div>
              <div className="col-span-2">
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="col-span-2">
                <Skeleton className="h-4 w-16" />
              </div>
              <div className="col-span-2">
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="col-span-2">
                <Skeleton className="h-4 w-16" />
              </div>
            </div>

            {/* Table Rows */}
            {[...Array(10)].map((_, i) => (
              <div
                key={i}
                className="grid grid-cols-12 gap-4 px-6 py-4 border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
              >
                {/* Row Number */}
                <div className="col-span-1 flex items-center">
                  <Skeleton className="h-4 w-6" />
                </div>
                {/* Task Name */}
                <div className="col-span-3 flex items-center gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <Skeleton 
                    className="h-4" 
                    style={{ width: `${Math.random() * 40 + 60}%` }} 
                  />
                </div>
                {/* Start Date */}
                <div className="col-span-2 flex items-center">
                  <Skeleton className="h-4 w-24" />
                </div>
                {/* End Date */}
                <div className="col-span-2 flex items-center">
                  <Skeleton className="h-4 w-24" />
                </div>
                {/* Progress */}
                <div className="col-span-2 flex items-center gap-2">
                  <Skeleton className="h-2 w-16 rounded-full" />
                  <Skeleton className="h-4 w-8" />
                </div>
                {/* Status */}
                <div className="col-span-2 flex items-center">
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-2 py-4">
            <Skeleton className="h-4 w-40" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-9 rounded-md" />
              <Skeleton className="h-9 w-9 rounded-md" />
              <Skeleton className="h-9 w-9 rounded-md" />
              <Skeleton className="h-9 w-9 rounded-md" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

