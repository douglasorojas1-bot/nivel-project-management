import { useState, useEffect, useMemo } from "react";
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
import { PerformanceAlertSystem } from "@/components/performance-alert-system";
import { OfflineModeBanner } from "@/components/offline-mode-banner";
import { 
  TaskListSkeleton, 
  EarnedValueSkeleton, 
  HealthCardsSkeleton, 
  GanttChartSkeleton, 
  ProjectSummarySkeleton 
} from "@/components/ui/component-skeletons";
import { useToast } from "@/hooks/use-toast";
import { TaskListEfficient } from "@/components/task-list-efficient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bot, Loader2, Zap, Plus, FileText, AlertCircle, TrendingUp, Sparkles, Calendar, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScenarioBuilder } from "@/components/scenario-builder";
import { RealTimeSyncIndicator, NetworkStatusIndicator } from "@/components/real-time-sync-indicator";
import { AdaptiveStatusIndicator } from "@/components/adaptive-status-indicator";
import { Progress } from "@/components/ui/progress";
import { calculateTaskStatus, getStatusBadgeVariant } from '@/lib/task-status';
import { formatCurrency } from "@/lib/earned-value";
import type { Project, Task } from "@shared/schema";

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
    percentComplete,
    budgetUtilization,
    timelineProgress,
    totalBudget: taskBudgetTotal,
    actualProjectBudget,
    totalActualCost,
    adaptiveThresholds,
    projectContext,
    refreshStrategy,
    lastUpdated,
    isLoading,
    error,
    updateTask,
    updateTaskProgress,
    addTask,
    deleteTask,
    refreshAll
  } = useUnifiedProjectData(projectId);

  // Check online status and placeholder data usage
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const isUsingPlaceholder = false; // Simplified - cache mode disabled for now

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const {
    ui: uiState,
    setTaskFilter,
    setTradeFilter,
    setSelectedTask,
    setDialogOpen,
    setCompactView,
    setDarkMode
  } = useUIState();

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

  const parseMetric = (value: unknown, fallback = 0): number => {
    const parsed = safeParseNumber(value);
    return parsed !== null && Number.isFinite(parsed) ? parsed : fallback;
  };

  const projectName = project?.name ?? "Current Project";

  const spiValue = parseMetric(
    (earnedValueMetrics as any)?.schedulePerformanceIndex ?? (earnedValueMetrics as any)?.spi,
    1
  );
  const cpiValue = parseMetric(
    (earnedValueMetrics as any)?.costPerformanceIndex ?? (earnedValueMetrics as any)?.cpi,
    1
  );

  const earnedValue = parseMetric((earnedValueMetrics as any)?.earnedValue ?? (earnedValueMetrics as any)?.ev, 0);
  const actualCost = parseMetric(
    (earnedValueMetrics as any)?.actualCost ?? (earnedValueMetrics as any)?.ac ?? totalActualCost,
    totalActualCost ?? 0
  );
  const plannedValue = parseMetric((earnedValueMetrics as any)?.plannedValue ?? (earnedValueMetrics as any)?.pv, earnedValue);
  const scheduleVarianceValue = parseMetric(
    (earnedValueMetrics as any)?.scheduleVariance ?? (earnedValueMetrics as any)?.sv,
    earnedValue - plannedValue
  );
  const costVarianceValue = parseMetric(
    (earnedValueMetrics as any)?.costVariance ?? (earnedValueMetrics as any)?.cv,
    earnedValue - actualCost
  );

  const percentCompleteValue = Number.isFinite(percentComplete)
    ? Math.max(0, Math.round(percentComplete))
    : parseMetric((project as any)?.progressPercent, 0);
  const timelineProgressValue = Number.isFinite(timelineProgress)
    ? Math.max(0, Math.round(timelineProgress))
    : 0;

  const resolvedProjectBudget = parseMetric(
    actualProjectBudget ?? project?.totalBudget ?? (project as any)?.budget ?? taskBudgetTotal,
    0
  );
  const budgetUtilizationValue = Number.isFinite(budgetUtilization)
    ? Math.max(0, Math.round(budgetUtilization))
    : resolvedProjectBudget > 0
      ? Math.max(0, Math.round((actualCost / resolvedProjectBudget) * 100))
      : 0;

  const totalActualCostValue = Number.isFinite(totalActualCost) ? totalActualCost : actualCost;
  const remainingBudgetValue = resolvedProjectBudget - totalActualCostValue;

  const progressDelta = percentCompleteValue - timelineProgressValue;
  const budgetDelta = budgetUtilizationValue - percentCompleteValue;

  const riskBadgeConfig = {
    critical: {
      label: 'Critical risk',
      className: 'bg-red-100 text-red-700 border-red-200'
    },
    high: {
      label: 'High risk',
      className: 'bg-amber-100 text-amber-700 border-amber-200'
    },
    medium: {
      label: 'Moderate risk',
      className: 'bg-yellow-100 text-yellow-700 border-yellow-200'
    },
    low: {
      label: 'Stable',
      className: 'bg-emerald-100 text-emerald-700 border-emerald-200'
    }
  } as const;

  const phaseBadgeConfig = {
    planning: {
      label: 'Planning phase',
      className: 'bg-sky-100 text-sky-700 border-sky-200'
    },
    execution: {
      label: 'Execution phase',
      className: 'bg-indigo-100 text-indigo-700 border-indigo-200'
    },
    closeout: {
      label: 'Closeout phase',
      className: 'bg-slate-100 text-slate-700 border-slate-200'
    }
  } as const;

  const currentRiskLevel = (projectContext?.riskLevel ?? 'low') as keyof typeof riskBadgeConfig;
  const riskBadge = riskBadgeConfig[currentRiskLevel] ?? riskBadgeConfig.low;
  const projectPhase = (projectContext?.projectPhase ?? 'execution') as keyof typeof phaseBadgeConfig;
  const phaseBadge = phaseBadgeConfig[projectPhase] ?? phaseBadgeConfig.execution;

  const scheduleStatusMessage = progressDelta > 5
    ? `Ahead of plan by ${Math.abs(progressDelta)}%`
    : progressDelta < -5
      ? `Behind plan by ${Math.abs(progressDelta)}%`
      : 'Tracking baseline plan';

  const budgetStatusMessage = remainingBudgetValue >= 0
    ? `${formatCurrency(remainingBudgetValue)} remaining`
    : `${formatCurrency(Math.abs(remainingBudgetValue))} over plan`;

  // PERFORMANCE FIX: Memoize selectedTask to prevent unnecessary re-renders
  const selectedTask = useMemo(() => {
    return tasks.find((t: any) => t.id === selectedTaskId);
  }, [tasks, selectedTaskId]);

  // Toast notifications
  const { toast } = useToast();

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
        const currentStatus = calculateTaskStatus({ ...task, statusOverride: task.statusOverride || undefined }, now);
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
        {/* Page Header with Project Cascade Button */}
        <div className="mb-8 border-b border-border pb-6">
          <h1 className="text-3xl font-bold leading-7 text-foreground sm:text-4xl">Project Dashboard</h1>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
              <span>/</span>
              <span className="text-foreground font-medium">Dashboard</span>
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Project:</span>
              <Select value={projectId.toString()} onValueChange={(value) => { const id = parseInt(value); if (!isNaN(id)) { setProjectId(id); saveProjectId(id); setLocation(`/project/${id}`); } }}>
                <SelectTrigger className="w-[280px] h-9 rounded-full">
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">Active Projects</div>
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
        </div>

        {/* Project Header */}
        <ProjectHeader
          project={project}
          onAddTask={() => setShowAddTaskDialog(true)}
        />

        {/* PM Command Center */}
        <Card className="relative overflow-hidden border border-blue-200/70 bg-gradient-to-br from-blue-50 via-slate-50 to-indigo-100 shadow-soft">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center justify-between text-blue-950">
              <span>Project Manager Command Center</span>
              <Badge variant="outline" className="border-blue-300 bg-white/70 text-blue-700">
                Live data
              </Badge>
            </CardTitle>
            <CardDescription className="text-sm text-slate-600">
              Real-time health snapshot for {projectName}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-col gap-4 lg:flex-row">
              <div className="flex-1 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={`border ${riskBadge.className} bg-white/70`}>{riskBadge.label}</Badge>
                  <Badge variant="outline" className={`border ${phaseBadge.className} bg-white/70`}>{phaseBadge.label}</Badge>
                  <Badge variant="outline" className="border-blue-200 bg-white/70 text-blue-700">SPI {spiValue.toFixed(2)}</Badge>
                  <Badge variant="outline" className="border-emerald-200 bg-white/70 text-emerald-700">CPI {cpiValue.toFixed(2)}</Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/60 bg-white/85 p-4 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Progress vs Timeline</p>
                        <p className="text-sm font-semibold text-slate-700">{scheduleStatusMessage}</p>
                      </div>
                      <div className="rounded-full bg-blue-100 p-2 text-blue-600">
                        <Calendar className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                        <span>{percentCompleteValue}% complete</span>
                        <span>Target {timelineProgressValue}%</span>
                      </div>
                      <Progress value={percentCompleteValue} className="h-2 bg-slate-200" />
                      <Progress value={timelineProgressValue} className="h-2 bg-slate-200" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/60 bg-white/85 p-4 shadow-sm">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Budget Control</p>
                        <p className="text-sm font-semibold text-slate-700">{budgetStatusMessage}</p>
                      </div>
                      <div className="rounded-full bg-emerald-100 p-2 text-emerald-600">
                        <TrendingUp className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                        <span>{formatCurrency(totalActualCostValue)}</span>
                        <span>of {formatCurrency(resolvedProjectBudget)}</span>
                      </div>
                      <Progress value={budgetUtilizationValue} className="h-2 bg-slate-200" />
                      <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>Cost variance</span>
                        <span className={costVarianceValue >= 0 ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                          {costVarianceValue >= 0 ? "+" : "-"}${Math.abs(costVarianceValue).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {budgetDelta > 5
                          ? "Spending faster than progress"
                          : budgetDelta < -5
                            ? "Efficient burn versus progress"
                            : "Balanced burn rate"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/60 bg-white/85 p-3 shadow-sm">
                    <p className="text-xs uppercase tracking-wider text-slate-500">Schedule variance</p>
                    <p className={`mt-1 text-lg font-semibold ${scheduleVarianceValue >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                      {scheduleVarianceValue >= 0 ? '+' : '-'}${Math.abs(scheduleVarianceValue).toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-500">Earned vs planned value</p>
                  </div>
                  <div className="rounded-xl border border-white/60 bg-white/85 p-3 shadow-sm">
                    <p className="text-xs uppercase tracking-wider text-slate-500">Remaining budget</p>
                    <p className={`mt-1 text-lg font-semibold ${remainingBudgetValue >= 0 ? 'text-slate-900' : 'text-red-600'}`}>
                      {formatCurrency(remainingBudgetValue)}
                    </p>
                    <p className="text-xs text-slate-500">After actual spend</p>
                  </div>
                  <div className="rounded-xl border border-white/60 bg-white/85 p-3 shadow-sm">
                    <p className="text-xs uppercase tracking-wider text-slate-500">Open risk tasks</p>
                    <p className={`mt-1 text-lg font-semibold ${atRiskTasks.length > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                      {atRiskTasks.length} {atRiskTasks.length === 1 ? 'task' : 'tasks'}
                    </p>
                    <p className="text-xs text-slate-500">Needing PM attention</p>
                  </div>
                </div>
              </div>

              <div className="w-full lg:w-[300px] rounded-xl border border-white/60 bg-white/85 p-4 shadow-sm backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">System status</div>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <div className="mt-3 flex flex-col gap-3">
                  <RealTimeSyncIndicator
                    lastUpdated={lastUpdated || new Date()}
                    refreshStrategy={refreshStrategy}
                    onRefresh={refreshAll}
                    isLoading={isLoading}
                    projectContext={projectContext}
                  />
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <NetworkStatusIndicator />
                    {isOnline && (
                      <span className="flex items-center gap-1 text-emerald-600">
                        <CheckCircle2 className="h-3 w-3" />
                        Online
                      </span>
                    )}
                  </div>
                </div>

                {atRiskTasks.length > 0 && (
                  <div className="mt-4 border-t border-slate-200 pt-3">
                    <p className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <AlertCircle className="h-3 w-3 text-amber-600" />
                      Priority watchlist
                    </p>
                    <div className="space-y-2">
                      {atRiskTasks.slice(0, 2).map((task) => (
                        <div
                          key={`watch-${task.id}`}
                          className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-slate-700 line-clamp-1">{task.name}</span>
                            <AdaptiveStatusIndicator
                              task={task as Task}
                              adaptiveThresholds={adaptiveThresholds}
                              projectContext={projectContext}
                              size="sm"
                            />
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {task.progressGap > 0
                              ? `${task.progressGap}% behind plan`
                              : task.budgetOverrunPercent > 0
                                ? `${task.budgetOverrunPercent}% cost overrun`
                                : 'Monitoring'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-blue-200/70 bg-white/85 p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Zap className="h-4 w-4 text-blue-600" />
                  Active alerts
                </div>
                <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">PMI controls</Badge>
              </div>
              <PerformanceAlertSystem
                spi={spiValue}
                cpi={cpiValue}
                percentComplete={percentCompleteValue}
                timelineProgress={timelineProgressValue}
                projectName={projectName}
              />
            </div>
          </CardContent>
        </Card>

        {/* Dashboard Grid Layout - Responsive mobile-friendly layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* Left Column - Main Content (3fr) */}
          <div className="lg:col-span-3 space-y-4 lg:space-y-8">
            {/* Health Cards */}
            <HealthCards projectId={projectId} />

            {/* Earned Value Analysis */}
            <EarnedValueDashboard projectId={projectId} />

            {/* Task Progress Overview */}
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

          {/* Right Column - Sidebar (1fr) */}
          <div>
            <ProjectSidebar 
              project={project}
              tasks={tasks}
              riskCounts={riskCounts}
              onAddTask={() => setShowAddTaskDialog(true)}
              onLogExpense={handleLogExpense}
              onUpdateProgress={handleUpdateProgress}
              onGenerateReport={handleGenerateReport}
              onFilterByTrade={handleTradeFilterClick}
              adaptiveThresholds={adaptiveThresholds}
              projectContext={projectContext}
              refreshStrategy={refreshStrategy}
              lastUpdated={lastUpdated}
            />
          </div>
        </div>
      </main>

      {/* Dialogs */}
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

      {/* AI Analysis Dialog (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && (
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
      )}

      {/* AI Chat Dialog (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && (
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
      )}

      {/* Task Detail Drawer */}
      <TaskDetailDrawer
        task={detailTask}
        open={showTaskDetailDrawer && detailTask !== null}
        onOpenChange={(open) => {
          setShowTaskDetailDrawer(open);
          // Clear task reference when dialog closes to prevent memory leaks
          if (!open) setDetailTask(null);
        }}
        projectId={projectId}
      />

      {/* Scenario Builder Modal */}
      {showScenarioBuilder && scenarioTask && (
        <Dialog 
          open={showScenarioBuilder} 
          onOpenChange={(open) => {
            setShowScenarioBuilder(open);
            // Clear task reference when dialog closes to prevent memory leaks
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
