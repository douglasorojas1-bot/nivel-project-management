import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { ProjectsSkeleton } from "@/components/skeletons";
import { EmptyState } from "@/components/ui/empty-state";
import { Plus, AlertCircle, FolderOpen, Filter } from "lucide-react";
import { formatDate } from "@/lib/date-utils";
import { Project } from "@shared/schema";
import { AddProjectDialog } from "@/components/add-project-dialog";
import { EditProjectDialog } from "@/components/edit-project-dialog";
import Navigation from "@/components/navigation";

import { PortfolioView } from "@/components/portfolio-view";
// Removed info dialog per request; using only standard actions

// NEW: Modern Server Cache Architecture
import { useQuery } from "@tanstack/react-query";
import { useUIState } from "@/lib/ui-state";
import { usePortfolioData } from "@/hooks/use-portfolio-data";
import { safeParseNumber } from "@/lib/project-validation";
import { useUser } from "@/contexts/user-context";
import { useToast } from "@/hooks/use-toast";

type ChangeOrderInsightsSummary = {
  pendingTotal: number;
  pendingCount: number;
  approvedTotal: number;
  approvedCount: number;
  rejectedCount: number;
};

type PortfolioProjectApi = Project & {
  currentApprovedBudget?: number;
  changeOrderInsights?: ChangeOrderInsightsSummary;
};
const SAMPLE_PROJECT_NAME = "Sample Project - Commercial Office";
const dismissedSampleStorageKey = (userId: string) => `nivel:dismissed-sample-projects:${userId}`;

export default function Projects() {
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Planning' | 'Complete' | 'sample'>('all');
  const [dismissedSampleProjectIds, setDismissedSampleProjectIds] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const { user } = useUser();
  const { toast } = useToast();
  const userInitials = useMemo(() => {
    const first = (user as any)?.firstName?.[0];
    const last = (user as any)?.lastName?.[0];
    if (first || last) return `${first ?? ""}${last ?? ""}`.toUpperCase();
    const fallback = (user?.name ?? "U")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
    return fallback || "U";
  }, [user]);
  
  // NEW: Modern Server Cache Architecture with Real-time Sync
  const { data: projects, isLoading, error, refetch, isFetching } = useQuery<PortfolioProjectApi[]>({
    queryKey: ['/api/projects', page, pageSize],
    queryFn: async () => {
      const offset = (page - 1) * pageSize;
      const params = new URLSearchParams({
        limit: String(pageSize),
        offset: String(offset),
      });
      const response = await fetch(`/api/projects?${params.toString()}`, {
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error("Failed to fetch projects");
      }
      return response.json();
    },
    staleTime: 1000 * 10, // 10 seconds
    refetchInterval: 1000 * 20, // Auto-refresh every 20 seconds
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  
  const { ui, setDialogOpen } = useUIState();
  
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    if (search.get("action") === "new") {
      setDialogOpen("showAddProjectDialog", true);
      search.delete("action");
      const next = search.toString();
      const cleanUrl = `${window.location.pathname}${next ? `?${next}` : ""}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, [setDialogOpen]);
  
  // GET PORTFOLIO DATA AT TOP LEVEL - FIX REACT HOOKS VIOLATION
  const {
    portfolioMetrics,
    isLoading: portfolioLoading,
    error: portfolioError,
    refetch: refetchPortfolio,
  } = usePortfolioData();

  // No need for manual initialization - React Query handles it

  // Derived state from SOT
  const showAddProjectDialog = ui.showAddProjectDialog;

  const getProjectStatus = (project: Project) => {
    const now = new Date();
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    
    if (now < start) return 'Planning' as const;
    if (now > end) return 'Complete' as const;
    return 'Active' as const;
  };

  // Transform project data for portfolio view with real metrics
  const transformedProjects = useMemo(() => {
    if (!projects) return [];

    return projects.map((project) => {
      const now = new Date();
      const start = new Date(project.startDate);
      const end = new Date(project.endDate);
      const totalDuration = Math.max(0, end.getTime() - start.getTime());
      const elapsed = Math.max(0, Math.min(now.getTime() - start.getTime(), totalDuration));
      const timelineProgress = totalDuration > 0 ? (elapsed / totalDuration) * 100 : 0;

      const originalBudget = safeParseNumber(project.totalBudget) ?? 0;
      const currentApprovedBudget =
        typeof project.currentApprovedBudget === "number" && Number.isFinite(project.currentApprovedBudget)
          ? project.currentApprovedBudget
          : originalBudget;
      const changeOrderInsights = project.changeOrderInsights;
      const approvedChangeOrders = changeOrderInsights?.approvedTotal ?? 0;
      const portfolioProject = portfolioMetrics?.projects.find((p) => p.id === project.id);
      const spiValue = safeParseNumber(portfolioProject?.spi);
      const cpiValue = safeParseNumber(portfolioProject?.cpi);
      const spi = typeof spiValue === 'number' && Number.isFinite(spiValue) ? spiValue : 1;
      const cpi = typeof cpiValue === 'number' && Number.isFinite(cpiValue) ? cpiValue : 1;
      const progressSource = safeParseNumber(portfolioProject?.progressPercent);
      const progressPercent = typeof progressSource === 'number' && Number.isFinite(progressSource)
        ? Math.max(0, Math.min(100, Math.round(progressSource)))
        : Math.max(0, Math.min(100, Math.round(timelineProgress)));
      const scheduleHealth = (spi >= 0.9 ? 'green' : spi >= 0.7 ? 'yellow' : 'red') as 'green' | 'yellow' | 'red';
      const budgetHealth = (cpi >= 0.9 ? 'green' : cpi >= 0.7 ? 'yellow' : 'red') as 'green' | 'yellow' | 'red';
      const riskLevel = portfolioProject?.riskLevel
        ?? ((scheduleHealth === 'red' || budgetHealth === 'red')
          ? 'high'
          : (scheduleHealth === 'yellow' || budgetHealth === 'yellow')
            ? 'medium'
            : 'low');

      return {
        id: project.id,
        name: project.name,
        description: project.description || `${project.name} development project`,
        budget: currentApprovedBudget,
        originalBudget,
        approvedChangeOrders,
        timeline: `${formatDate(project.startDate)} - ${formatDate(project.endDate)}`,
        status: getProjectStatus(project),
        scheduleHealth,
        budgetHealth,
        location: project.location,
        progressPercent,
        spi: Math.round(spi * 100) / 100,
        cpi: Math.round(cpi * 100) / 100,
        riskLevel,
      };
    });
  }, [projects, portfolioMetrics]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(dismissedSampleStorageKey(userId));
      if (!raw) {
        setDismissedSampleProjectIds([]);
        return;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        setDismissedSampleProjectIds([]);
        return;
      }
      const validIds = parsed.filter((id) => Number.isInteger(id) && id > 0);
      setDismissedSampleProjectIds(validIds);
    } catch {
      setDismissedSampleProjectIds([]);
    }
  }, [user?.id]);

  const sampleProjectIds = useMemo(
    () =>
      transformedProjects
        .filter((project) => project.name === SAMPLE_PROJECT_NAME)
        .map((project) => project.id),
    [transformedProjects]
  );
  const dismissedSampleIdsSet = useMemo(
    () => new Set(dismissedSampleProjectIds),
    [dismissedSampleProjectIds]
  );
  const hasDismissedSampleProjects = useMemo(
    () => sampleProjectIds.some((id) => dismissedSampleIdsSet.has(id)),
    [sampleProjectIds, dismissedSampleIdsSet]
  );

  useEffect(() => {
    if (statusFilter === "sample" && !hasDismissedSampleProjects) {
      setStatusFilter("all");
    }
  }, [statusFilter, hasDismissedSampleProjects]);

  const persistDismissedSamples = useCallback(
    (nextIds: number[]) => {
      const userId = user?.id;
      if (!userId || typeof window === "undefined") return;
      window.localStorage.setItem(dismissedSampleStorageKey(userId), JSON.stringify(nextIds));
    },
    [user?.id]
  );

  const handleDismissSampleProject = useCallback(
    (projectId: number) => {
      setDismissedSampleProjectIds((prev) => {
        if (prev.includes(projectId)) return prev;
        const next = [...prev, projectId];
        persistDismissedSamples(next);
        return next;
      });
      toast({
        title: "Sample project dismissed",
        description: "It is now hidden from All projects.",
      });
    },
    [persistDismissedSamples, toast]
  );

  const handleShowSampleInAll = useCallback(
    (projectId: number) => {
      setDismissedSampleProjectIds((prev) => {
        const next = prev.filter((id) => id !== projectId);
        persistDismissedSamples(next);
        return next;
      });
      toast({
        title: "Sample project restored",
        description: "It now appears in All projects again.",
      });
    },
    [persistDismissedSamples, toast]
  );

  const filteredProjects = useMemo(() => {
    if (statusFilter === 'sample') {
      return transformedProjects.filter(
        (project) =>
          project.name === SAMPLE_PROJECT_NAME && dismissedSampleIdsSet.has(project.id)
      );
    }

    const projectsVisibleInMainViews = transformedProjects.filter((project) => {
      if (project.name !== SAMPLE_PROJECT_NAME) return true;
      return !dismissedSampleIdsSet.has(project.id);
    });

    if (statusFilter === 'all') {
      return projectsVisibleInMainViews;
    }

    return projectsVisibleInMainViews.filter((project) => project.status === statusFilter);
  }, [statusFilter, transformedProjects, dismissedSampleIdsSet]);

  const hasPreviousPage = page > 1;
  const hasNextPage = (projects?.length ?? 0) >= pageSize;

  // Add loading state check at the beginning of render
  if (isLoading) {
    return <ProjectsSkeleton />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation - Enhanced with professional dark mode */}
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">Nivel</h1>
              </Link>
              <Navigation />
            </div>
            <div className="flex items-center space-x-4">
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">{userInitials}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        <div className="md:flex md:items-center md:justify-between mb-8">
          <div className="flex-1 min-w-0">
            <h2 className="text-3xl font-bold leading-7 text-foreground sm:text-4xl">
              Projects
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your construction and real estate projects
            </p>
          </div>
          <div className="mt-4 flex gap-3 md:mt-0 md:ml-4">
            <Button onClick={() => setDialogOpen('showAddProjectDialog', true)} className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-6">
          {[
            { label: 'All', value: 'all' as const },
            { label: 'Active', value: 'Active' as const },
            { label: 'Planning', value: 'Planning' as const },
            { label: 'Complete', value: 'Complete' as const },
            ...(hasDismissedSampleProjects ? [{ label: 'Sample Projects', value: 'sample' as const }] : []),
          ].map((filter) => (
            <Button
              key={filter.value}
              type="button"
              size="sm"
              variant={statusFilter === filter.value ? 'default' : 'outline'}
              className="rounded-full px-4"
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </Button>
          ))}
        </div>

        {error && (
          <Card className="mb-6 border-destructive/40 bg-destructive/5">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4" />
                Unable to load projects. Please try again.
              </div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="mb-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page}
            {isFetching ? " · Refreshing..." : ""}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={!hasPreviousPage || isFetching}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((prev) => prev + 1)}
              disabled={!hasNextPage || isFetching}
            >
              Next
            </Button>
          </div>
        </div>

        {portfolioError && (
          <Card className="mb-6 border-warning/40 bg-warning/10">
            <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
              <div className="flex items-center gap-3 text-sm text-warning">
                <AlertCircle className="h-4 w-4" />
                Portfolio metrics are unavailable. Showing basic project data.
              </div>
              <Button variant="outline" size="sm" onClick={() => refetchPortfolio()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        )}

        {!error && (
          !projects?.length ? (
            <Card className="border-dashed">
              <CardContent>
                <EmptyState
                  icon={FolderOpen}
                  title="No Projects Started"
                  description="Get started by creating your first construction project. Track budgets, schedules, and earned value metrics in one place."
                  action={
                    <Button onClick={() => setDialogOpen('showAddProjectDialog', true)} className="rounded-full">
                      <Plus className="mr-2 h-4 w-4" />
                      Create Your First Project
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          ) : filteredProjects.length === 0 ? (
            <Card className="border-dashed">
              <CardContent>
                <EmptyState
                  icon={Filter}
                  title="No Projects Match This Filter"
                  description="Try selecting a different status filter or view all projects."
                  size="compact"
                  action={
                    <Button variant="outline" onClick={() => setStatusFilter('all')} className="rounded-full">
                      View All Projects
                    </Button>
                  }
                />
              </CardContent>
            </Card>
          ) : (
            <PortfolioView 
              projects={filteredProjects}
              loading={portfolioLoading}
              sampleView={statusFilter === 'sample'}
              onDismissSampleProject={handleDismissSampleProject}
              onShowInAllProjects={handleShowSampleInAll}
              onEditProject={(id) => {
                const p = projects?.find(pr => pr.id === id) || null;
                if (p) setEditingProject(p);
              }}
            />
          )
        )}
      </main>
      
      <AddProjectDialog 
        open={showAddProjectDialog}
        onOpenChange={(open) => setDialogOpen('showAddProjectDialog', open)}
      />
      
      <EditProjectDialog 
        project={editingProject}
        open={!!editingProject}
        onOpenChange={(open) => {
          if (!open) {
            setEditingProject(null);
          }
        }}
      />

      {/* Removed info dialog per request */}

      {/* AI features removed */}
    </div>
  );
}
