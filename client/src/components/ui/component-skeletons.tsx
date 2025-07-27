import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function TaskListSkeleton() {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <div className="flex justify-between items-center">
          <div className="h-6 w-48 bg-muted rounded animate-pulse" />
          <div className="h-8 w-24 bg-muted rounded animate-pulse" />
        </div>
                  <div className="flex gap-2 mt-4">
            <div className="h-9 w-20 bg-muted rounded animate-pulse" />
            <div className="h-9 w-24 bg-muted rounded animate-pulse" />
            <div className="h-9 w-32 bg-muted rounded animate-pulse" />
          </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="border rounded-lg p-4 space-y-3">
              <div className="flex justify-between items-start">
                <div className="h-5 w-60 bg-muted rounded animate-pulse" />
                <div className="h-6 w-16 bg-muted rounded animate-pulse" />
              </div>
              <div className="h-4 w-80 bg-muted rounded animate-pulse" />
              <div className="grid grid-cols-4 gap-4">
                <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                <div className="h-4 w-20 bg-muted rounded animate-pulse" />
                <div className="h-4 w-20 bg-muted rounded animate-pulse" />
              </div>
              <div className="h-4 w-full bg-muted rounded animate-pulse" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function EarnedValueSkeleton() {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <div className="h-6 w-48 bg-muted rounded animate-pulse" />
        <div className="h-4 w-80 bg-muted rounded animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4 mb-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-muted rounded-lg p-4 space-y-2">
              <div className="h-4 w-16 bg-muted-foreground rounded animate-pulse" />
              <div className="h-8 w-24 bg-muted-foreground rounded animate-pulse" />
              <div className="h-2 w-full bg-muted-foreground rounded animate-pulse" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-gray-50 rounded-lg p-4 space-y-2">
              <div className="h-4 w-20 bg-gray-300 rounded animate-pulse" />
              <div className="h-6 w-16 bg-gray-300 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function HealthCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="dashboard-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-4 w-24 bg-gray-300 rounded animate-pulse" />
                <div className="h-6 w-16 bg-gray-300 rounded animate-pulse" />
              </div>
              <div className="h-12 w-12 bg-gray-300 rounded-full animate-pulse" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function GanttChartSkeleton() {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <div className="h-6 w-48 bg-gray-300 rounded animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex gap-4 text-sm text-muted-foreground">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-4 w-16 bg-gray-300 rounded animate-pulse" />
            ))}
          </div>
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="h-4 w-40 bg-gray-300 rounded animate-pulse" />
                <div className="flex-1 relative">
                  <div className="h-6 bg-gray-300 rounded animate-pulse" style={{ width: `${Math.random() * 60 + 20}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function CashFlowSkeleton() {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <div className="h-6 w-48 bg-gray-300 rounded animate-pulse" />
        <div className="h-4 w-80 bg-gray-300 rounded animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="h-96 bg-gray-300 rounded animate-pulse" />
      </CardContent>
    </Card>
  );
}

export function ProjectSummarySkeleton() {
  return (
    <Card className="dashboard-card">
      <CardHeader>
        <div className="h-6 w-32 bg-gray-300 rounded animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="flex justify-between">
            <div className="h-4 w-20 bg-gray-300 rounded animate-pulse" />
            <div className="h-4 w-24 bg-gray-300 rounded animate-pulse" />
          </div>
          <div className="flex justify-between">
            <div className="h-4 w-16 bg-gray-300 rounded animate-pulse" />
            <div className="h-4 w-20 bg-gray-300 rounded animate-pulse" />
          </div>
          <div className="flex justify-between">
            <div className="h-4 w-24 bg-gray-300 rounded animate-pulse" />
            <div className="h-4 w-16 bg-gray-300 rounded animate-pulse" />
          </div>
          <div className="flex justify-between">
            <div className="h-4 w-18 bg-gray-300 rounded animate-pulse" />
            <div className="h-4 w-20 bg-gray-300 rounded animate-pulse" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}