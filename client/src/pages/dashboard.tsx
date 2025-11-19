import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useParams, useLocation } from "wouter";
import { ProjectHeader } from "@/components/project-header";
import { HealthCards } from "@/components/health-cards";
import { EarnedValueDashboard } from "@/components/earned-value-dashboard";
import Navigation from "@/components/navigation";
import { ProjectSidebar } from "@/components/project-sidebar";
import { AddTaskDialog } from "@/components/add-task-dialog";
import { ProgressUpdateDialog } from "@/components/progress-update-dialog";
import { ExpenseLogDialog } from "@/components/expense-log-dialog";
import { TaskDetailDrawer } from "@/components/task-detail-drawer";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { AIChatInterface } from "@/components/ai-chat-interface";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { FEATURE_FLAGS } from "@/lib/constants";
import { OfflineModeBanner } from "@/components/offline-mode-banner";
import { useToast } from "@/hooks/use-toast";
import { TaskListEfficient } from "@/components/task-list-efficient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bot, Play, Loader2, BarChart3, Zap, Plus, FileText, AlertCircle, RefreshCw, AlertTriangle, Edit, TrendingUp, Sparkles, Calendar, CheckCircle2, Share2, LayoutDashboard } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScenarioBuilder } from "@/components/scenario-builder";
import { calculateTaskStatus } from '@/lib/task-status';
import type { Project, Task } from "@shared/schema";
import { useUser } from "@/contexts/user-context";
import { BenchmarkCard } from "@/components/pm-dashboard/benchmark-card";
import { DailyDollarMeter } from "@/components/pm-dashboard/daily-dollar-meter";
import { FinishForecastCard } from "@/components/pm-dashboard/finish-forecast-card";
import { ReadinessBoard } from "@/components/pm-dashboard/readiness-board";
import { SubcontractorScorecard } from "@/components/pm-dashboard/subcontractor-scorecard";
import { formatCurrency } from "@/lib/earned-value";

// NEW: Unified Data Management Architecture
import { useUIState } from "@/lib/ui-state";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useQuery } from "@tanstack/react-query";
import { useProjectValidation, safeParseNumber, validateApiResponse, getStoredProjectId, saveProjectId, projectExists } from "@/lib/project-validation";
import { STORAGE_KEYS, DEFAULT_VALUES, API_ENDPOINTS, AI_CONFIG } from "@/lib/constants";

export default function Dashboard() {

  // Get validated project ID
  const [projectId, setProjectId] = useState(() => getStoredProjectId());
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const params = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();

  // Sync route param /project/:id -> selected project
  useEffect(() => {
    const rid = params?.id ? parseInt(params.id, 10) : NaN;
    if (!isNaN(rid) && rid > 0 && rid !== selectedProjectId) {
      setSelectedProjectId(rid);
      setProjectId(rid);
      saveProjectId(rid);
    }
  }, [params?.id]);

  // Fetch all projects for cascade dropdown
  const { data: projects } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 1000 * 10, // 10 seconds
    refetchInterval: 1000 * 20, // Auto-refresh every 20 seconds
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  useEffect(() => {
    if (!projects || projects.length === 0) {
      return;
    }

    const exists = projects.some((proj) => proj.id === projectId);
    if (!exists) {
      const fallbackId = projects[0]?.id ?? DEFAULT_VALUES.PROJECT_ID;
      if (fallbackId && fallbackId !== projectId) {
        setProjectId(fallbackId);
        setSelectedProjectId(fallbackId);
        saveProjectId(fallbackId);
        setLocation(`/project/${fallbackId}`);
      }
    }
  }, [projects, projectId, setLocation, setProjectId, setSelectedProjectId, saveProjectId]);

  // Persist current project selection without reading back to avoid flip/flop
  useEffect(() => {
    saveProjectId(projectId);
  }, [projectId]);

  // Remove secondary sync to avoid flip-flop; use single state projectId

  // NEW: Unified Data Management - Single Source of Truth with Dynamic Behavior
  const {
    project: currentProject,
    tasks,
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    percentComplete,
    budgetUtilization,
    timelineProgress,
    actualProjectBudget,
    adaptiveThresholds,
    projectContext,
    refreshStrategy,
    lastUpdated,
    isLoading,
    error,
  } = useUnifiedProjectData(projectId);

  const {
    ui: uiState,
    setTaskFilter,
    setTradeFilter,
    setSelectedTask,
    setDialogOpen
  } = useUIState();

  const { user } = useUser();
  const normalizedRole = (user?.role ?? "Manager").toLowerCase();
  const isStakeholderRole = normalizedRole === "stakeholder" || normalizedRole === "viewer";
  const canEdit = !isStakeholderRole;

  // Check online status and placeholder data usage
  const isOnline = true; // Simplified - offline mode disabled for now
  const isUsingPlaceholder = false; // Simplified - cache mode disabled for now

  // Enhanced error handling with proper debugging
  useEffect(() => {
    if (error) {
      console.error('Dashboard error:', error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
    }
  }, [error]);

  // Data is now extracted directly from the hook

  // Dialog state shortcuts using SOT system
  const showAddTaskDialog = uiState.showAddTaskDialog;
  const showProgressDialog = uiState.showProgressDialog;
  const showExpenseDialog = uiState.showExpenseDialog;
  const showAIDialog = uiState.showAIDialog;
  const showAIChat = uiState.showAIChat;

  const setShowAddTaskDialog = (open: boolean) => setDialogOpen('showAddTaskDialog', open);
  const setShowProgressDialog = (open: boolean) => setDialogOpen('showProgressDialog', open);
  const setShowExpenseDialog = (open: boolean) => setDialogOpen('showExpenseDialog', open);
  const setShowAIDialog = (open: boolean) => setDialogOpen('showAIDialog', open);
  const setShowAIChat = (open: boolean) => setDialogOpen('showAIChat', open);

  // UI state from React Query
  const selectedTaskId = uiState.selectedTaskId;
  const taskFilter = uiState.taskFilter;
  const tradeFilter = uiState.tradeFilter;

  // Derived state from React Query with performance optimization
  const project = currentProject;

  // PERFORMANCE FIX: Memoize selectedTask to prevent unnecessary re-renders
  const selectedTask = useMemo(() => {
    return tasks.find((t: any) => t.id === selectedTaskId);
  }, [tasks, selectedTaskId]);

  // Toast notifications
  const { toast } = useToast();

  const handleShareProject = useCallback(async () => {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
    const shareTarget = `${baseUrl}/project/${projectId}`;
    let copied = false;

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareTarget);
        copied = true;
      } catch (error) {
        console.warn("Clipboard write failed, falling back", error);
      }
    }

    if (!copied && typeof document !== "undefined") {
      // Fallback copy
      const textArea = document.createElement("textarea");
      textArea.value = shareTarget;
      document.body.appendChild(textArea);
      textArea.select();
      try {
        document.execCommand("copy");
        copied = true;
      } catch (error) {
        console.warn("Fallback copy failed", error);
      } finally {
        document.body.removeChild(textArea);
      }
    }

    toast({
      title: copied ? "Link copied" : "Link ready",
      description: copied
        ? "Dashboard link copied to clipboard."
        : shareTarget,
    });
  }, [projectId, toast, project?.name]);

  // State for Risk Management Center
  const [showScenarioBuilder, setShowScenarioBuilder] = useState(false);
  const [scenarioTask, setScenarioTask] = useState<Task | null>(null);
  const [showTaskDetailDrawer, setShowTaskDetailDrawer] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);

  // Calculate at-risk tasks using centralized status system
  const atRiskTasks = useMemo(() => {
    if (!tasks || tasks.length === 0) return [];

    const now = new Date();

    return tasks
      .map((task: Task) => {
        const currentStatus = calculateTaskStatus(task, now);
        if (currentStatus === 'complete') return null;

        const taskEnd = new Date(task.endDate);
        const taskStart = new Date(task.startDate);

        // Handle edge cases for time calculation
        const taskDuration = taskEnd.getTime() - taskStart.getTime();
        const elapsedTime = now.getTime() - taskStart.getTime();

        // Prevent division by zero and handle same-day tasks
        let timeElapsed = 0;
        if (taskDuration > 0) {
          timeElapsed = elapsedTime / taskDuration;
        } else if (taskDuration === 0 && now >= taskStart) {
          // Same day task - consider it 100% elapsed if we're past the start time
          timeElapsed = 1;
        }

        // Handle future tasks (negative elapsed time)
        const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
        const actualProgress = task.progressPercent || 0;
        const progressGap = expectedProgress - actualProgress;

        // Calculate budget risk
        const budgetAllocated = parseFloat(task.estimatedCost || '0');
        const budgetUsed = parseFloat(task.actualCost || '0');
        const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;

        // Use centralized status - only include tasks that are actually at-risk
        if (currentStatus !== 'at-risk') return null;

        // Determine risk level
        let riskLevel = 'Medium';
        if (progressGap > 30 || budgetOverrunPercent > 50) {
          riskLevel = 'Critical';
        } else if (progressGap > 20 || budgetOverrunPercent > 30) {
          riskLevel = 'High';
        }

        return {
          ...task,
          progressGap: Math.round(progressGap),
          expectedProgress: Math.round(expectedProgress),
          budgetOverrunPercent: Math.round(budgetOverrunPercent),
          riskLevel
        };
      })
      .filter((task: any): task is NonNullable<typeof task> => task !== null) // Type-safe filter
      .sort((a: any, b: any) => {
        // Sort by risk level (Critical first)
        const riskOrder = { Critical: 0, High: 1, Medium: 2 };
        return riskOrder[a.riskLevel as keyof typeof riskOrder] - riskOrder[b.riskLevel as keyof typeof riskOrder];
      });
  }, [tasks]);

  // Count risks by level
  const riskCounts = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0 };
    atRiskTasks.forEach((task: any) => {
      if (task.riskLevel && task.riskLevel in counts) {
        counts[task.riskLevel as keyof typeof counts]++;
      }
    });
    return counts;
  }, [atRiskTasks]);

  const currentSPI =
    earnedValueMetrics?.schedulePerformanceIndex ??
    earnedValueMetrics?.spi ??
    1;
  const actualCostValue =
    earnedValueMetrics?.actualCost ?? earnedValueMetrics?.ac ?? 0;
  const earnedValueValue =
    earnedValueMetrics?.earnedValue ?? earnedValueMetrics?.ev ?? 0;
  const plannedValue =
    earnedValueMetrics?.plannedValue ?? earnedValueMetrics?.pv ?? 0;
  const currentCPI =
    earnedValueMetrics?.costPerformanceIndex ??
    earnedValueMetrics?.cpi ??
    (actualCostValue > 0 ? earnedValueValue / Math.max(actualCostValue, 1) : 1);

  const pvVsAcPercent = plannedValue > 0 ? (actualCostValue / plannedValue) * 100 : 0;
  const pvVsAcProgress = Math.min(100, Math.max(0, pvVsAcPercent));
  const pvVsAcOverrun = plannedValue > 0 ? actualCostValue > plannedValue : false;
  const pvVsAcMessage = pvVsAcOverrun
    ? "Spending faster than planned; check scope / COs."
    : "Spending in line with plan.";

  const latestTaskUpdate = useMemo((): { date: Date; user?: string } | null => {
    if (!tasks.length) return null;
    let latest: { date: Date; user?: string } | null = null;
    tasks.forEach((task) => {
      const dateSource =
        task.lastModifiedAt ??
        task.createdAt ??
        task.endDate ??
        task.startDate;
      if (!dateSource) return;
      const candidate = new Date(dateSource);
      if (Number.isNaN(candidate.getTime())) return;
      if (!latest || candidate.getTime() > latest.date.getTime()) {
        latest = {
          date: candidate,
          user: task.lastModifiedBy ?? undefined,
        };
      }
    });
    return latest;
  }, [tasks]);

  // IMPROVED Data Preparation Function - handles both string and number inputs
  const prepareDataForAnalysis = useMemo(() => {
    return (project: any, tasks: any[]) => {
      // Validate API response first
      if (!validateApiResponse({ project, tasks })) {
        throw new Error('Invalid API response structure');
      }

      // Ensure the main project object has all required properties
      const cleanProject = {
        ...project,
        budget: safeParseNumber(project.totalBudget || project.budget),
        totalBudget: safeParseNumber(project.totalBudget || project.budget),
        name: project.name || "Untitled Project",
        startDate: project.startDate,
        endDate: project.endDate,
        location: project.location || "Unknown Location",
        description: project.description || "No description",
      };

      // Ensure every task has the required properties with correct names
      const cleanTasks = tasks.map(task => ({
        ...task,
        // CRITICAL: Handle both string and number inputs for progress
        progressPercent: safeParseNumber(task.progressPercent || task.progress),
        progress: safeParseNumber(task.progressPercent || task.progress),
        // CRITICAL: Handle both string and number inputs for costs
        estimatedCost: safeParseNumber(task.estimatedCost),
        actualCost: safeParseNumber(task.actualCost),
        startDate: task.startDate,
        endDate: task.endDate,
        name: task.name || "Untitled Task",
        description: task.description || "No description",
        status: calculateTaskStatus(task, new Date()),
        dependencies: task.dependencies || "",
        baselineStartDate: task.baselineStartDate,
        baselineEndDate: task.baselineEndDate,
      }));

      // Return the complete, validated payload
      return { 
        project: cleanProject, 
        tasks: cleanTasks,
        currentPage: 'dashboard'
      };
    };
  }, []);

  // AI Analysis Functions for New Reusable Dialog
  // Removed unused aiLoading state - AIAnalysisDialog has internal loading state

  const runDashboardAnalysis = async (): Promise<string> => {
    if (!currentProject || !tasks) {
      throw new Error('Project data not available');
    }

    const prepared = prepareDataForAnalysis(currentProject, tasks);

    const response = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        ...prepared,
        pageType: 'dashboard'
      })
    });

    if (!response.ok) {
      throw new Error('Dashboard analysis failed');
    }

    const data = await response.json();
    return data.analysis || 'Analysis completed successfully';
  };

  const runCompleteAppAnalysis = async (): Promise<string> => {
    if (!currentProject || !tasks) {
      throw new Error('Project data not available');
    }

    const prepared = prepareDataForAnalysis(currentProject, tasks);

    const response = await fetch('/api/ai/validate-complete-application', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        ...prepared,
        currentPage: 'dashboard'
      })
    });

    if (!response.ok) {
      throw new Error('Complete application analysis failed');
    }

    const data = await response.json();
    return data.analysis || 'Complete analysis completed successfully';
  };



  const handleExportReport = () => {
    toast({
      title: "Report Generated",
      description: "Project report has been generated and downloaded",
    });
  };

  const handleLogExpense = () => {
    setShowExpenseDialog(true);
  };

  const handleUpdateProgress = () => {
    if (tasks.length === 0) {
      toast({
        title: "No Tasks",
        description: "Please add tasks first before updating progress",
        variant: "destructive",
      });
      return;
    }
    setShowProgressDialog(true);
  };

  const handleGenerateReport = () => {
    toast({
      title: "Report Generated",
      description: "Detailed project report has been created",
    });
  };

  // Handle risk alert clicks - filter tasks and scroll to task list
  const handleRiskAlertClick = (filterType: "scheduled" | "active" | "at-risk" | "all" | "completed") => {
    setTaskFilter(filterType);
    // Scroll to task list section
    const taskListElement = document.querySelector('.task-list-section');
    if (taskListElement) {
      taskListElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    toast({
      title: "Tasks Filtered",
      description: `Showing ${filterType === 'at-risk' ? 'at-risk' : 'scheduled'} tasks only.`,
    });
  };

  // Handle trade filter clicks - filter tasks by trade and scroll to task list
  const handleTradeFilterClick = (trade: string) => {
    setTradeFilter(trade);
    // Scroll to task list section
    const taskListElement = document.querySelector('.task-list-section');
    if (taskListElement) {
      taskListElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    toast({
      title: "Tasks Filtered",
      description: `Showing ${trade} trade tasks only.`,
    });
  };

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (error) {
    console.error('Dashboard error:', error);
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Error Loading Project</CardTitle>
            <CardDescription>
              There was an error loading your project data. Please check your connection and try again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                {error.message}
              </AlertDescription>
            </Alert>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => window.location.reload()}>
                Retry
              </Button>
              <Button variant="outline" asChild>
                <Link href="/projects">Go to Projects</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Empty state handling
  if (!project) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>No Project Selected</CardTitle>
            <CardDescription>
              Please select a project to view the dashboard, or create a new one.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              <Button asChild>
                <Link href="/projects">
                  <FileText className="h-4 w-4 mr-2" />
                  View All Projects
                </Link>
              </Button>
              <Button variant="outline" onClick={() => setShowAddTaskDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create New Project
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Empty tasks state
  if (tasks.length === 0) {
    return (
      <div className="min-h-screen bg-background">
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
                  <span className="text-primary-foreground text-sm font-medium">JD</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>No Tasks Yet</CardTitle>
              <CardDescription>
                Get started by adding your first task to {project.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3">
                <Button onClick={() => setShowAddTaskDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Task
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/projects">
                    <FileText className="h-4 w-4 mr-2" />
                    Back to Projects
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* AI Analysis Widget (hidden via feature flag) */}
        {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setShowAIDialog(true)} />}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation - Enhanced with proper dark mode */}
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
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Offline mode banner */}
      <div className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-4">
        <OfflineModeBanner />
      </div>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        <div className="mb-8 border-b border-border pb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-3">
              <h1 className="text-3xl font-bold leading-7 text-foreground sm:text-4xl">
                Project Dashboard
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
                <span>/</span>
                <span className="text-foreground font-medium">
                  Dashboard
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select
                  value={projectId.toString()}
                  onValueChange={(value) => {
                    const id = parseInt(value);
                    if (!isNaN(id)) {
                      setProjectId(id);
                      saveProjectId(id);
                      setLocation(`/project/${id}`);
                    }
                  }}
                >
                  <SelectTrigger className="w-[260px] h-9 rounded-full">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">
                      Active Projects
                    </div>
                    {((projects as any) || [])?.map((proj: any) => (
                      <SelectItem key={proj.id} value={proj.id.toString()} className="py-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                          <span>{proj.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {canEdit && (
                <Button
                  variant="outline"
                  className="rounded-full gap-2"
                  onClick={handleShareProject}
                >
                  <Share2 className="h-4 w-4" />
                  Share Project
                </Button>
              )}
            </div>
          </div>
        </div>

        <ProjectHeader
          project={project}
          onAddTask={canEdit ? () => setShowAddTaskDialog(true) : undefined}
          canEdit={canEdit}
          spi={currentSPI}
          cpi={currentCPI}
          percentComplete={percentComplete}
          budgetUtilization={budgetUtilization}
          timelineProgress={timelineProgress}
        />

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="lg:col-span-3 space-y-4 lg:space-y-8">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <BenchmarkCard spi={currentSPI} />
                <DailyDollarMeter
                  projectId={projectId}
                  actualCost={actualCostValue}
                  earnedValue={earnedValueValue}
                  projectBudget={actualProjectBudget}
                  projectStartDate={project.startDate}
                />
                <FinishForecastCard
                  projectEndDate={project.endDate}
                  schedulePerformanceIndex={currentSPI}
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Card className="md:col-start-2 xl:col-start-2 rounded-2xl border border-border/60 bg-card/80 shadow-sm">
                  <CardHeader className="space-y-1">
                    <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                      PV vs AC
                    </CardDescription>
                    <CardTitle className="text-lg text-foreground">Budget Pace Monitor</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Planned (PV)</span>
                      <span className="font-semibold text-foreground">
                        {formatCurrency(plannedValue)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Actual Cost (AC)</span>
                      <span className="font-semibold text-foreground">
                        {formatCurrency(actualCostValue)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pvVsAcOverrun ? "bg-rose-500" : "bg-emerald-500"
                        }`}
                        style={{ width: `${pvVsAcProgress}%` }}
                      />
                    </div>
                    <div className={`flex items-center gap-2 text-xs ${pvVsAcOverrun ? "text-rose-500" : "text-emerald-500"}`}>
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span>{pvVsAcMessage}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
              <HealthCards projectId={projectId} />
              <EarnedValueDashboard projectId={projectId} />
              <ReadinessBoard
                tasks={tasks}
                onAddTask={canEdit ? () => setShowAddTaskDialog(true) : undefined}
                onInspectTask={(task) => {
                  setDetailTask(task);
                  setShowTaskDetailDrawer(true);
                }}
              />
              <SubcontractorScorecard tasks={tasks} />
              <div className="task-list-section">
                <TaskListEfficient
                  tasks={tasks}
                  onEditTask={(task) => {
                    setDetailTask(task);
                    setShowTaskDetailDrawer(true);
                  }}
                  initialFilter={taskFilter}
                  onFilterChange={setTaskFilter}
                  tradeFilter={tradeFilter || undefined}
                  onTradeFilterChange={setTradeFilter}
                />
              </div>
            </div>
            <div className="space-y-4">
              <ProjectSidebar
                project={project}
                tasks={tasks}
                riskCounts={riskCounts}
                onFilterByTrade={handleTradeFilterClick}
                adaptiveThresholds={adaptiveThresholds}
                projectContext={projectContext}
                refreshStrategy={refreshStrategy}
                lastUpdated={lastUpdated}
              />
            </div>
          </div>
      </main>

      <AddTaskDialog
            projectId={projectId}
            projectName={project?.name}
            open={showAddTaskDialog}
            onOpenChange={setShowAddTaskDialog}
          />

          <ProgressUpdateDialog
            tasks={tasks}
            open={showProgressDialog}
            onOpenChange={(open) => {
              setShowProgressDialog(open);
              if (!open) setSelectedTask(null);
            }}
          />

          <ExpenseLogDialog
            tasks={tasks}
            open={showExpenseDialog}
            onOpenChange={setShowExpenseDialog}
          />

          {FEATURE_FLAGS.AI_UI && (
            <>
              <AIAnalysisDialog
                open={showAIDialog}
                onOpenChange={setShowAIDialog}
                title="AI Dashboard Analysis"
                analysisButtonText="Dashboard Analysis"
                runAIValidation={runDashboardAnalysis}
                runCompleteApplicationAnalysis={runCompleteAppAnalysis}
                showChatButton={true}
                onChatClick={() => setShowAIChat(true)}
              >
                <div className="mt-4 p-3 bg-primary/10 rounded-lg">
                  <p className="text-sm text-primary">
                    <strong>Executive Analysis:</strong> Get comprehensive insights on project health,
                    earned value metrics, schedule performance, and risk assessment.
                  </p>
                </div>
              </AIAnalysisDialog>

              <Dialog open={showAIChat} onOpenChange={setShowAIChat}>
                <DialogContent className="max-w-2xl h-[80vh] flex flex-col">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Bot className="w-5 h-5 text-blue-500" />
                      AI Assistant Chat
                    </DialogTitle>
                  </DialogHeader>
                  <div className="flex-1 min-h-0">
                    <AIChatInterface
                      projectId={projectId}
                      userId={1}
                      height="h-full"
                    />
                  </div>
                </DialogContent>
              </Dialog>
            </>
          )}

      <TaskDetailDrawer
            task={detailTask}
            open={showTaskDetailDrawer && detailTask !== null}
            onOpenChange={(open) => {
              setShowTaskDetailDrawer(open);
              if (!open) setDetailTask(null);
            }}
            projectId={projectId}
          />

          {showScenarioBuilder && scenarioTask && (
            <Dialog
              open={showScenarioBuilder}
              onOpenChange={(open) => {
                setShowScenarioBuilder(open);
                if (!open) setScenarioTask(null);
              }}
            >
              <DialogContent className="max-w-3xl">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-purple-600" />
                    What-If Analysis: {scenarioTask.name}
                  </DialogTitle>
                </DialogHeader>
                <ScenarioBuilder
                  task={scenarioTask}
                  earnedValueMetrics={earnedValueMetrics}
                />
              </DialogContent>
            </Dialog>
          )}

      {/* AI Analysis Widget (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setShowAIDialog(true)} />}
    </div>
  );
}
