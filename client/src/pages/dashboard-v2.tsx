import { useState, useEffect, useMemo, useCallback } from "react";

/**
 * DashboardV2 – Design Notes
 *
 * This file is the living laboratory for Nivel’s next-gen dashboard (keep the original `dashboard.tsx` untouched).
 *
 * Design DNA (use this anywhere we introduce new KPI cards):
 * 1. Layout & Tone
 *    - Rounded-2xl shells, soft borders, subtle gradients, and compact typography keep the experience “executive-grade” without clutter.
 *    - Slim left accent strip (emerald = on-plan, rose = risk) mirrors Projects/Reports, giving instant health cues without adding chrome.
 *    - Headline + single-line subcopy, then the numbers. Anything more complex belongs in the modal.
 *
 * 2. Data + Sync Strategy
 *    - Pull KPI numbers directly from `useUnifiedProjectData` (plannedValue, actualCost, totalBudget, earnedValue). Never hardcode.
 *    - Task-level details reuse `calculateTaskStatus` + live `tasks` array so PV/AC steps stay in lockstep with risk widgets, reports, and exports.
 *    - Variance logic (±5% window) is centralized here; reuse it for other cards so “in line / under / over plan” means the same everywhere.
 *
 * 3. Interaction Model
 *    - Base card: single click opens a Dialog. Provide keyboard access (`onKeyDown`) whenever the card is focusable.
 *    - Modal structure: executive summary → key stats → formula block → collapsible “Show calculation steps”.
 *    - Step section must render dynamic math (task-by-task) so analysts can trust the numbers without leaving the dashboard.
 *    - Progress bars always include an inline percent label (above the bar) instead of duplicating percentages in the body copy.
 *
 * 4. Simplicity Guardrails
 *    - Keep copy under 80 characters per line when possible; switch to `text-[11px]` if a sentence must stay on one line.
 *    - Avoid showing the same metric twice (e.g., no percent badges next to PV/AC when the bar already communicates it).
 *    - Any new KPI should answer three questions at a glance: (a) What is it? (b) Are we on/off plan? (c) What action might we take?
 *
 * Follow this recipe for every new KPI card so future contributors understand how to hook into live data, keep the visuals elegant,
 * and preserve the “executive glance” quality across the dashboard.
 *
 * EV Snapshot / Budget Pace Monitor implementation notes (2024-xx refresh):
 * - Cards share the same vertical rhythm: 2×2 metric grids (PV/EV/AC/BAC) and (PV/AC) with tight `pb-1` headers so heights match.
 * - Variance messaging uses the shared EV vs PV logic defined near `evSnapshotStatusMeta`; keep copy tied directly to those values
 *   to stay in line with EVM standards and avoid conflicting narratives between cards and dialogs.
 * - Dialogs follow a strict order: metric tiles → “How to read it” → focus toggle → spotlight metric panel → variance (EV only) →
 *   callouts → single formula → accordion that renders per-metric calculation steps (including per-task breakdowns). Budget Pace
 *   served as the template; replicate that flow for any new KPI.
 * - Calculation steps intentionally list each task’s PV/EV/AC contribution with Σ totals so analysts can audit the math without
 *   leaving the dashboard. If you add new earned value metrics, extend the `budgetPaceTaskBreakdown` object instead of creating
 *   separate aggregations.
 * - When adjusting copy or styles, keep the “executive glance” principle: short labels, compact typography (`text-[11px]` when
 *   necessary), and no duplicated data across tiers (tile vs dialog vs accordion).
 */

// NOTE: Active design work now happens in DashboardV2. Keep Dashboard untouched.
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
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Bot, Play, Loader2, BarChart3, Zap, Plus, FileText, AlertCircle, RefreshCw, AlertTriangle, Edit, TrendingUp, Sparkles, Calendar, CheckCircle2, Share2, LayoutDashboard, Shield } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScenarioBuilder } from "@/components/scenario-builder";
import { calculateTaskStatus } from '@/lib/task-status';
import type { Project, Task } from "@shared/schema";
import { useUser } from "@/contexts/user-context";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { StakeholderDashboardView } from "@/components/stakeholder-dashboard-view";
import { useStakeholderPreferences } from "@/hooks/use-stakeholder-preferences";
import { useMilestoneMedia } from "@/hooks/use-milestone-media";
import type { StakeholderMilestone } from "@/components/stakeholder-milestone-timeline";
import { BenchmarkCard } from "@/components/pm-dashboard/benchmark-card";
import { DailyDollarMeter } from "@/components/pm-dashboard/daily-dollar-meter";
import { FinishForecastCard } from "@/components/pm-dashboard/finish-forecast-card";
import { ScheduleStatusCard } from "@/components/pm-dashboard/schedule-status-card";
import { BudgetStatusCard } from "@/components/pm-dashboard/budget-status-card";
import { ReadinessBoard } from "@/components/pm-dashboard/readiness-board";
import { SubcontractorScorecard } from "@/components/pm-dashboard/subcontractor-scorecard";
import { formatCurrency } from "@/lib/earned-value";
import { formatDateRange } from "@/lib/date-utils";

type EvSnapshotKey = "bac" | "ac" | "pv" | "ev";

// NEW: Unified Data Management Architecture
import { useUIState } from "@/lib/ui-state";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useQuery } from "@tanstack/react-query";
import { useProjectValidation, safeParseNumber, validateApiResponse, getStoredProjectId, saveProjectId, projectExists } from "@/lib/project-validation";
import { STORAGE_KEYS, DEFAULT_VALUES, API_ENDPOINTS, AI_CONFIG } from "@/lib/constants";

export default function DashboardV2() {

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
    setDialogOpen,
    setDashboardViewMode
  } = useUIState();

  const { user } = useUser();
  const stakeholderDisplayName = user?.name ?? "Project Manager";
  const normalizedRole = (user?.role ?? "Manager").toLowerCase();
  const isStakeholderRole = normalizedRole === "stakeholder" || normalizedRole === "viewer";
  const canEdit = !isStakeholderRole;

  const currentViewMode = isStakeholderRole ? "stakeholder" : uiState.dashboardViewMode ?? "pm";

  useEffect(() => {
    if (isStakeholderRole && uiState.dashboardViewMode !== "stakeholder") {
      setDashboardViewMode("stakeholder");
    }
  }, [isStakeholderRole, uiState.dashboardViewMode, setDashboardViewMode]);

  const handleViewModeChange = useCallback(
    (mode: "pm" | "stakeholder") => {
      if (!mode || !canEdit) return;
      setDashboardViewMode(mode);
    },
    [canEdit, setDashboardViewMode]
  );

  const {
    sections: stakeholderSections,
    changeLog: stakeholderChangeLog,
    recordShareEvent,
    lastUpdatedAt: stakeholderLastUpdatedAt,
    lastUpdatedBy: stakeholderLastUpdatedBy
  } = useStakeholderPreferences(projectId);

  const { getMediaForMilestone } = useMilestoneMedia(projectId);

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
    const shareTarget = `${baseUrl}/project/${projectId}?view=stakeholder`;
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
      title: copied ? "Stakeholder link copied" : "Stakeholder link ready",
      description: copied
        ? "Send it to stakeholders for the curated view."
        : shareTarget,
    });

    recordShareEvent(stakeholderDisplayName, `Generated stakeholder link for ${project?.name ?? "project"}`);
  }, [projectId, toast, recordShareEvent, stakeholderDisplayName, project?.name]);

  // State for Risk Management Center
  const [showScenarioBuilder, setShowScenarioBuilder] = useState(false);
  const [scenarioTask, setScenarioTask] = useState<Task | null>(null);
  const [showTaskDetailDrawer, setShowTaskDetailDrawer] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [isBudgetPaceDialogOpen, setIsBudgetPaceDialogOpen] = useState(false);
  const [isEvSnapshotDialogOpen, setIsEvSnapshotDialogOpen] = useState(false);
  const [evSnapshotView, setEvSnapshotView] = useState<EvSnapshotKey>("bac");
  const [budgetPaceView, setBudgetPaceView] = useState<"pv" | "ac">("pv");

  useEffect(() => {
    if (currentViewMode === "stakeholder") {
      setDialogOpen('showAddTaskDialog', false);
      setDialogOpen('showProgressDialog', false);
      setDialogOpen('showExpenseDialog', false);
      setDialogOpen('showAIDialog', false);
      setDialogOpen('showAIChat', false);
      setShowTaskDetailDrawer(false);
      setShowScenarioBuilder(false);
      setDetailTask(null);
      setScenarioTask(null);
    }
  }, [currentViewMode, setDialogOpen]);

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

  const milestoneTimelineData = useMemo<StakeholderMilestone[]>(() => {
    if (!project || !tasks.length) return [];
    const phases = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"];

    return phases
      .map((phase) => {
        const phaseTasks = tasks.filter((task) => (task.phase ?? "Other") === phase);
        if (phaseTasks.length === 0) return null;

        const plannedDateCandidate = phaseTasks
          .map((task) => task.baselineEndDate ?? task.endDate)
          .map((date) => new Date(date))
          .filter((date) => !Number.isNaN(date.getTime()))
          .sort((a, b) => a.getTime() - b.getTime())[0];

        const plannedDate = plannedDateCandidate
          ? plannedDateCandidate.toISOString()
          : new Date(project.endDate).toISOString();

        const completedTasks = phaseTasks.filter((task) => (task.progressPercent ?? 0) >= 100);
        const actualCompletionDate = completedTasks
          .map((task) => new Date(task.endDate))
          .filter((date) => !Number.isNaN(date.getTime()))
          .sort((a, b) => b.getTime() - a.getTime())[0];

        const anyAtRisk = phaseTasks.some((task) => (task.statusOverride ?? task.status) === "at-risk");
        const allComplete = completedTasks.length === phaseTasks.length && phaseTasks.length > 0;

        let status: StakeholderMilestone["status"] = "upcoming";
        if (allComplete && actualCompletionDate) {
          const planned = new Date(plannedDate);
          status = actualCompletionDate.getTime() > planned.getTime() ? "late" : "completed";
        } else if (anyAtRisk) {
          status = "at-risk";
        }

        const avgProgress =
          phaseTasks.reduce((sum, task) => sum + (task.progressPercent ?? 0), 0) / phaseTasks.length;

        const representativeTask = phaseTasks.sort(
          (a, b) => (b.progressPercent ?? 0) - (a.progressPercent ?? 0)
        )[0];

        return {
          id: `phase-${phase.toLowerCase()}`,
          title: `${phase} Phase`,
          description: representativeTask?.description ?? undefined,
          plannedDate,
          actualDate: actualCompletionDate?.toISOString(),
          status,
          impactSummary:
            status === "at-risk"
              ? "This phase is being actively managed with recovery actions."
              : undefined,
          media: getMediaForMilestone(`phase-${phase.toLowerCase()}`),
          progressPercent: Math.round(avgProgress),
        } as StakeholderMilestone;
      })
      .filter((milestone): milestone is StakeholderMilestone => milestone !== null);
  }, [project, tasks, getMediaForMilestone]);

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

  const scheduleVarianceValue =
    earnedValueMetrics?.scheduleVariance ??
    earnedValueMetrics?.sv ??
    (earnedValueValue - plannedValue);

  const costVarianceValue =
    earnedValueMetrics?.costVariance ??
    earnedValueMetrics?.cv ??
    (earnedValueValue - actualCostValue);

  const budgetAtCompletionValue = actualProjectBudget;
  const estimateAtCompletionValue =
    currentCPI > 0 ? budgetAtCompletionValue / currentCPI : budgetAtCompletionValue;
  const pvVsAcPercent = plannedValue > 0 ? (actualCostValue / plannedValue) * 100 : 0;
  const pvVsAcProgress = Math.min(100, Math.max(0, pvVsAcPercent));
  const pvVsAcOverrun = plannedValue > 0 ? actualCostValue > plannedValue : false;
  const pvVsAcBaseline = Math.max(plannedValue, 1);
  const pvVsAcDeltaPercent = ((actualCostValue - plannedValue) / pvVsAcBaseline) * 100;
  let pvVsAcMessage = "";
  if (pvVsAcDeltaPercent > 5) {
    pvVsAcMessage = "Spending faster than planned; check scope / COs.";
  } else if (pvVsAcDeltaPercent < -5) {
    pvVsAcMessage = "Spending below plan; confirm schedule alignment.";
  } else {
    pvVsAcMessage = "Spending in line with plan.";
  }
  const totalBudgetValue = Number(actualProjectBudget) || 0;
  const pvVsAcVariance = actualCostValue - plannedValue;
  const pvVsAcVarianceFormatted = formatCurrency(Math.abs(pvVsAcVariance));
  const budgetPaceDialogData = budgetPaceView === "pv"
    ? {
        title: "Planned Value (PV)",
        value: formatCurrency(plannedValue),
        subtitle: "Baseline budget expected to be earned to date.",
      }
    : {
        title: "Actual Cost (AC)",
        value: formatCurrency(actualCostValue),
        subtitle: "What has actually been spent to date.",
      };
  const planCoveragePercent =
    totalBudgetValue > 0 ? Math.round((plannedValue / totalBudgetValue) * 100) : null;
  const budgetUsedPercent =
    totalBudgetValue > 0 ? Math.round((actualCostValue / totalBudgetValue) * 100) : null;
  const earnedCoveragePercent =
    totalBudgetValue > 0 ? Math.round((earnedValueValue / totalBudgetValue) * 100) : null;
  const evSnapshotDeltaPercent =
    plannedValue > 0
      ? ((earnedValueValue - plannedValue) / Math.max(plannedValue, 1)) * 100
      : 0;
  const evSnapshotStatus: "ahead" | "behind" | "on-plan" | "no-data" =
    plannedValue <= 0 && earnedValueValue <= 0
      ? "no-data"
      : evSnapshotDeltaPercent > 5
      ? "ahead"
      : evSnapshotDeltaPercent < -5
      ? "behind"
      : "on-plan";
  const evSnapshotStatusMeta = {
    ahead: {
      color: "text-emerald-500",
      accent: "border-l-emerald-500",
      emphasis: "ahead",
      barColor: "bg-emerald-500",
    },
    behind: {
      color: "text-rose-500",
      accent: "border-l-rose-500",
      emphasis: "behind",
      barColor: "bg-rose-500",
    },
    "on-plan": {
      color: "text-amber-500",
      accent: "border-l-amber-500",
      emphasis: "on plan",
      barColor: "bg-amber-500",
    },
    "no-data": {
      color: "text-muted-foreground",
      accent: "border-l-slate-200",
      emphasis: "",
      barColor: "bg-muted-foreground/40",
    },
  } as const;
  const evSnapshotMeta = evSnapshotStatusMeta[evSnapshotStatus];
  const evVsPvPercent = plannedValue > 0 ? (earnedValueValue / plannedValue) * 100 : 0;
  const evVsPvProgress = Math.min(100, Math.max(0, evVsPvPercent));
  const evVsPvVariance = earnedValueValue - plannedValue;
  const evVsPvVarianceFormatted = formatCurrency(Math.abs(evVsPvVariance));
  const evSnapshotVariancePercentText =
    plannedValue > 0 ? `${evSnapshotDeltaPercent >= 0 ? "+" : ""}${evSnapshotDeltaPercent.toFixed(1)}%` : null;
  const evSnapshotVarianceAmountText =
    plannedValue > 0 ? `${evVsPvVariance > 0 ? "+" : "-"}${evVsPvVarianceFormatted}` : null;
  const evSnapshotVarianceText =
    plannedValue > 0
      ? evVsPvVariance === 0
        ? "On plan"
        : `${evSnapshotVarianceAmountText} (${evSnapshotVariancePercentText})`
      : "Baseline not set";
  const evSnapshotMessage =
    plannedValue <= 0
      ? "Add a budget baseline + progress updates to unlock this card."
      : evSnapshotStatus === "on-plan"
      ? "EV is pacing with the plan."
      : evSnapshotStatus === "ahead"
      ? `EV is ahead of plan by ${evSnapshotVarianceAmountText} (${evSnapshotVariancePercentText}); keep resources lined up to capitalize.`
      : `EV is behind plan by ${evSnapshotVarianceAmountText} (${evSnapshotVariancePercentText}); pull forward recovery action.`;
  const evSnapshotQuickReadText = evSnapshotMessage;
  const budgetPaceTaskBreakdown = useMemo(() => {
    const now = new Date();
    return tasks.map((task) => {
      const estimatedCost = parseFloat(task.estimatedCost ?? "0") || 0;
      const actualCost = parseFloat(task.actualCost ?? "0") || 0;
      const workProgress = task.progressPercent ?? 0;
      const workProgressRatio = workProgress / 100;
      let timeProgress = 0;

      const startDate = task.startDate ? new Date(task.startDate) : null;
      const endDate = task.endDate ? new Date(task.endDate) : null;
      if (startDate && endDate && !Number.isNaN(startDate.getTime()) && !Number.isNaN(endDate.getTime()) && endDate > startDate) {
        if (now >= endDate) {
          timeProgress = 1;
        } else if (now <= startDate) {
          timeProgress = 0;
        } else {
          const totalDuration = endDate.getTime() - startDate.getTime();
          const elapsed = now.getTime() - startDate.getTime();
          timeProgress = Math.min(Math.max(elapsed / totalDuration, 0), 1);
        }
      } else if (now > (startDate ?? now)) {
        timeProgress = 1;
      }

      const pvContribution = estimatedCost * timeProgress;
      const evContribution = estimatedCost * workProgressRatio;
      const status = calculateTaskStatus(task, now);

      return {
        id: task.id,
        name: task.name,
        status,
        estimatedCost,
        actualCost,
        workProgress,
        timeProgress: timeProgress * 100,
        pvContribution,
        evContribution,
      };
    });
  }, [tasks]);

  const totalPVFromTasks = useMemo(
    () => budgetPaceTaskBreakdown.reduce((sum, task) => sum + task.pvContribution, 0),
    [budgetPaceTaskBreakdown]
  );

  const totalACFromTasks = useMemo(
    () => budgetPaceTaskBreakdown.reduce((sum, task) => sum + task.actualCost, 0),
    [budgetPaceTaskBreakdown]
  );
  const totalEVFromTasks = useMemo(
    () => budgetPaceTaskBreakdown.reduce((sum, task) => sum + task.evContribution, 0),
    [budgetPaceTaskBreakdown]
  );
  const reportingTasksCount = useMemo(
    () => (tasks ? tasks.filter((task) => (task.progressPercent ?? 0) > 0).length : 0),
    [tasks]
  );

  const evSnapshotStats = [
    {
      key: "bac" as const,
      label: "Budget at Completion (BAC)",
      shortLabel: "Budget at Completion (BAC)",
      toggleLabel: "BAC",
      value: formatCurrency(totalBudgetValue),
      description: "Authorized total project budget.",
      highlight: "Baseline funding ceiling for this contract.",
      formula: "BAC = Authorized contract budget",
      steps: [
        totalBudgetValue
          ? `Project record stores total contract budget = ${formatCurrency(totalBudgetValue)}.`
          : "Project budget not set yet; update the contract value to enable BAC.",
        totalBudgetValue
          ? "BAC is this value with no adjustments unless a change order updates the baseline."
          : "Once provided, BAC mirrors the entered contract total.",
      ],
      callouts: [
        {
          label: "Contract value",
          value: totalBudgetValue ? formatCurrency(totalBudgetValue) : "Not set",
          description: "Total authorized project budget.",
        },
        {
          label: "Active tasks",
          value: `${tasks?.length ?? 0} tasks`,
          description: "Total tasks in the project plan.",
        },
      ],
    },
    {
      key: "ac" as const,
      label: "Actual Cost (AC)",
      shortLabel: "Actual Cost (AC to date)",
      toggleLabel: "AC",
      value: formatCurrency(actualCostValue),
      description: "What has actually been spent to date.",
      highlight: "Reflects labor, materials, and logged expenses.",
      formula: "AC = Σ (Actual Cost per Task + expense logs)",
      steps: [
        `Sum of task-level actuals = ${formatCurrency(totalACFromTasks || 0)}.`,
        `Add expense logs and adjustments → ${formatCurrency(actualCostValue)} total AC to date.`,
        `Running total to date = AC today → ${formatCurrency(actualCostValue)}.`,
      ],
      callouts: [
        {
          label: "Budget used",
          value:
            budgetUsedPercent !== null ? `${budgetUsedPercent}% of BAC` : "Baseline not set",
          description: "Percentage of total budget spent to date.",
        },
        {
          label: "Task actuals",
          value: formatCurrency(totalACFromTasks || actualCostValue),
          description: "Sum of task-level actual cost entries.",
        },
      ],
    },
    {
      key: "pv" as const,
      label: "Planned Value (PV)",
      shortLabel: "Planned Value (PV)",
      toggleLabel: "PV",
      value: formatCurrency(plannedValue),
      description: "Budget value that should have been earned by now.",
      highlight: "Schedule-based expectation of earned budget.",
      formula: "PV = Σ (Task Budget × % of time elapsed)",
      steps: [
        totalBudgetValue
          ? `Baseline budget reference = ${formatCurrency(totalBudgetValue)}.`
          : "Baseline budget missing; PV uses whatever plan data is available.",
        "For each task: Task budget × % schedule elapsed (time-based).",
        `Sum of interim totals = ${formatCurrency(totalPVFromTasks || plannedValue)} → system PV ${formatCurrency(plannedValue)}.`,
      ],
      callouts: [
        {
          label: "Plan coverage",
          value:
            planCoveragePercent !== null ? `${planCoveragePercent}% of BAC` : "Baseline not set",
          description: "Planned value as percentage of total budget.",
        },
        {
          label: "Baseline span",
          value: project
            ? formatDateRange(project.startDate.toString(), project.endDate.toString())
            : "Dates unavailable",
          description: "Project schedule from start to end date.",
        },
      ],
    },
    {
      key: "ev" as const,
      label: "Earned Value (EV)",
      shortLabel: "Earned Value (EV)",
      toggleLabel: "EV",
      value: formatCurrency(earnedValueValue),
      description: "Value of work actually completed.",
      highlight: "Translates completed work into budget dollars.",
      formula: "EV = Σ (Task Budget × % Complete)",
      steps: [
        `Track % complete for ${(tasks?.length ?? 0)} tasks via updates or progress dialog.`,
        "Multiply each task's budget by its current % complete.",
        `Sum of those contributions = ${formatCurrency(earnedValueValue)} EV today.`,
      ],
      callouts: [
        {
          label: "Earned coverage",
          value:
            earnedCoveragePercent !== null ? `${earnedCoveragePercent}% of BAC` : "Baseline not set",
          description: "Earned value as percentage of total budget.",
        },
        {
          label: "Reporting tasks",
          value: `${reportingTasksCount} with progress`,
          description: "Counts tasks that have posted >0% progress.",
        },
      ],
    },
  ] as const satisfies ReadonlyArray<{
    key: EvSnapshotKey;
    label: string;
    shortLabel: string;
    toggleLabel: string;
    value: string;
    description: string;
    highlight: string;
    formula: string;
    steps: string[];
    callouts?: { label: string; value: string; description?: string }[];
  }>;
  const activeEvSnapshotStat =
    evSnapshotStats.find((stat) => stat.key === evSnapshotView) ?? evSnapshotStats[0];

  const budgetPaceDetails = {
    pv: {
      description: "Authorized budget for the work that should be completed by today according to the baseline plan.",
      formula: "PV = Σ (Task Budget × % of Time Elapsed)",
      stats: [
        {
          label: "Plan coverage",
          value:
            planCoveragePercent !== null
              ? `${planCoveragePercent}% of total budget`
              : "Baseline not set",
        },
        {
          label: "Baseline span",
          value: project
            ? formatDateRange(project.startDate.toString(), project.endDate.toString())
            : "Dates unavailable",
        },
      ],
      steps: [
        `Baseline budget total: ${totalBudgetValue ? formatCurrency(totalBudgetValue) : "N/A"}.`,
        "For each task: Task Budget × % of time elapsed (schedule-based).",
        `Sum of all interim totals = PV today → ${formatCurrency(totalPVFromTasks || plannedValue)}.`,
      ],
    },
    ac: {
      description: "Total cost incurred for work completed so far, combining labor, materials, and change orders.",
      formula: "AC = Σ (Actual Cost per Task)",
      stats: [
        {
          label: "Budget used",
          value:
            budgetUsedPercent !== null ? `${budgetUsedPercent}% of total budget` : "Actuals not available",
        },
        {
          label: "Variance vs plan",
          value: `${pvVsAcVariance >= 0 ? "+" : "-"}${formatCurrency(Math.abs(pvVsAcVariance))}`,
        },
      ],
      steps: [
        "Sum actual cost transactions logged against each task.",
        "Add approved change orders and expense entries.",
        `Running total to date = AC today → ${formatCurrency(totalACFromTasks || actualCostValue)}.`,
      ],
    },
  } as const;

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

  const stakeholderLastUpdatedAtEffective =
    stakeholderLastUpdatedAt ??
    (latestTaskUpdate?.date ? latestTaskUpdate.date.toISOString() : undefined) ??
    (project?.createdAt ? new Date(project.createdAt).toISOString() : undefined);

  const stakeholderLastUpdatedByEffective =
    stakeholderLastUpdatedBy ??
    latestTaskUpdate?.user ??
    stakeholderDisplayName;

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
                {currentViewMode === "stakeholder" ? "Stakeholder Dashboard" : "Project Dashboard"}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
                <span>/</span>
                <span className="text-foreground font-medium">
                  {currentViewMode === "stakeholder" ? "Stakeholder View" : "Dashboard"}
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
              {canEdit ? (
                <>
                  <ToggleGroup
                    type="single"
                    value={currentViewMode}
                    onValueChange={(value) => value && handleViewModeChange(value as "pm" | "stakeholder")}
                    className="rounded-full border border-border bg-muted/50 p-1"
                  >
                    <ToggleGroupItem
                      value="pm"
                      className="rounded-full px-4 py-2 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      PM View
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="stakeholder"
                      className="rounded-full px-4 py-2 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                    >
                      <Shield className="h-4 w-4" />
                      Stakeholder Preview
                    </ToggleGroupItem>
                  </ToggleGroup>
                  <Button
                    variant="outline"
                    className="rounded-full gap-2"
                    onClick={handleShareProject}
                  >
                    <Share2 className="h-4 w-4" />
                    Share Project
                  </Button>
                </>
              ) : (
                <Badge variant="outline" className="gap-2 text-sm px-3 py-1 rounded-full">
                  <Shield className="h-4 w-4" />
                  Stakeholder View
                </Badge>
              )}
            </div>
          </div>
        </div>

        <ProjectHeader
          project={project}
          onAddTask={canEdit ? () => setShowAddTaskDialog(true) : undefined}
          canEdit={canEdit && currentViewMode === "pm"}
        />

        {currentViewMode === "stakeholder" ? (
          <StakeholderDashboardView
            project={project}
            tasks={tasks}
            percentComplete={percentComplete}
            budgetUtilization={budgetUtilization}
            timelineProgress={timelineProgress}
            earnedValueMetrics={earnedValueMetrics}
            earnedValueMetricsWithTrends={earnedValueMetricsWithTrends}
            sections={stakeholderSections}
            changeLog={stakeholderChangeLog}
            riskCounts={riskCounts}
            atRiskTasks={atRiskTasks}
            viewMode={currentViewMode}
            lastUpdatedBy={stakeholderLastUpdatedByEffective}
            lastUpdatedAt={stakeholderLastUpdatedAtEffective}
            projectManagerName={stakeholderDisplayName}
            getMediaForMilestone={getMediaForMilestone}
            milestones={milestoneTimelineData}
          />
        ) : (
          <div className="space-y-4 lg:space-y-8">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              <DailyDollarMeter
                projectId={projectId}
                actualCost={actualCostValue}
                earnedValue={earnedValueValue}
                projectBudget={actualProjectBudget}
                projectStartDate={project.startDate}
              />
              <ScheduleStatusCard spi={currentSPI} scheduleVariance={scheduleVarianceValue} />
              <BudgetStatusCard
                cpi={currentCPI}
                budgetAtCompletion={budgetAtCompletionValue}
                estimateAtCompletion={estimateAtCompletionValue}
                costVariance={costVarianceValue}
              />
              <BenchmarkCard spi={currentSPI} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
              <div className="lg:col-span-3 space-y-4 lg:space-y-8">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  <FinishForecastCard
                    projectEndDate={project.endDate}
                    schedulePerformanceIndex={currentSPI}
                  />
                  <Card
                    className={`rounded-2xl border border-border/60 bg-card/80 shadow-sm cursor-pointer transition hover:border-primary/40 border-l-4 ${evSnapshotMeta.accent}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setIsEvSnapshotDialogOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setIsEvSnapshotDialogOpen(true);
                      }
                    }}
                  >
                  <CardHeader className="space-y-1 pb-1">
                    <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                      Earned Value Overview
                    </CardDescription>
                    <CardTitle className="text-lg text-foreground">EV Snapshot</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm pt-0">
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] text-muted-foreground">
                      <div className="space-y-0.5">
                        <p>Planned Value (PV)</p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatCurrency(plannedValue)}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p>Earned Value (EV)</p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatCurrency(earnedValueValue)}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p>Actual Cost (AC)</p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatCurrency(actualCostValue)}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p>Budget at Completion (BAC)</p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatCurrency(totalBudgetValue)}
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <span className="absolute -top-4 right-0 text-[11px] font-semibold text-muted-foreground">
                        {plannedValue > 0 ? `${Math.round(evVsPvPercent)}%` : "No baseline"}
                      </span>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${evSnapshotMeta.barColor}`}
                          style={{ width: plannedValue > 0 ? `${evVsPvProgress}%` : "0%" }}
                        />
                      </div>
                    </div>
                    <div
                      className={`flex items-center gap-2 text-[11px] leading-tight ${
                        evSnapshotStatus === "no-data" ? "text-muted-foreground" : evSnapshotMeta.color
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      <span>{evSnapshotMessage}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card
                  className={`rounded-2xl border border-border/60 bg-card/80 shadow-sm cursor-pointer transition hover:border-primary/40 ${
                    pvVsAcOverrun ? "border-l-4 border-l-rose-500" : "border-l-4 border-l-emerald-500"
                  }`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setIsBudgetPaceDialogOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setIsBudgetPaceDialogOpen(true);
                    }
                  }}
                >
                  <CardHeader className="space-y-1 pb-1">
                    <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                      PV vs AC
                    </CardDescription>
                    <CardTitle className="text-lg text-foreground">Budget Pace Monitor</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm pt-0">
                    <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-[11px] text-muted-foreground">
                      <div className="space-y-0.5">
                        <p>Planned Value (PV)</p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatCurrency(plannedValue)}
                        </p>
                      </div>
                      <div className="space-y-0.5">
                        <p>Actual Cost (AC)</p>
                        <p className="text-sm font-semibold text-foreground">
                          {formatCurrency(actualCostValue)}
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <span className="absolute -top-4 right-0 text-[11px] font-semibold text-muted-foreground">
                        {Math.round(pvVsAcProgress)}%
                      </span>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pvVsAcOverrun ? "bg-rose-500" : "bg-emerald-500"
                          }`}
                          style={{ width: `${pvVsAcProgress}%` }}
                        />
                      </div>
                    </div>
                    <div className={`flex items-center gap-2 text-[11px] leading-tight whitespace-nowrap ${pvVsAcOverrun ? "text-rose-500" : "text-emerald-500"}`}>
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
              />
              <SubcontractorScorecard />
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
          </div>
        )}
      </main>

      <Dialog
        open={isEvSnapshotDialogOpen}
        onOpenChange={setIsEvSnapshotDialogOpen}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>EV Snapshot</DialogTitle>
            <DialogDescription>
              Live view of BAC, PV, AC, and EV so you can verify cost performance at a glance.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {evSnapshotStats.map((stat) => (
              <div key={stat.key} className="rounded-2xl border border-border/60 bg-card/70 p-3 space-y-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                <p className="text-base font-semibold text-foreground">{stat.value}</p>
                <p className="text-[12px] text-muted-foreground">{stat.description}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-muted bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">How to read it</p>
            <p className="text-sm text-muted-foreground">
              BAC anchors the full contract value, PV shows what should be earned today, EV tracks the work
              actually earned, and AC captures what we have spent. Compare EV to PV for schedule health and AC
              to EV for cost efficiency.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">Focus metric</span>
            <ToggleGroup
              type="single"
              value={evSnapshotView}
              onValueChange={(value) => value && setEvSnapshotView(value as EvSnapshotKey)}
              className="rounded-full border border-border bg-muted/40 p-1"
            >
              {evSnapshotStats.map((stat) => (
                <ToggleGroupItem
                  key={stat.key}
                  value={stat.key}
                  className="rounded-full px-4 py-1.5 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                >
                  {stat.toggleLabel}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{activeEvSnapshotStat.label}</p>
            <p className="text-3xl font-semibold text-foreground">{activeEvSnapshotStat.value}</p>
            <p className="text-sm text-muted-foreground">{activeEvSnapshotStat.highlight}</p>
          </div>
          {evSnapshotView === "ev" && (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>EV variance vs plan</span>
              <span className={`font-semibold ${evSnapshotMeta.color}`}>
                {evSnapshotVarianceText}
              </span>
            </div>
          )}
          <p className="text-sm text-muted-foreground">{activeEvSnapshotStat.description}</p>
          <Alert className="bg-muted/40 border border-border/60">
            <AlertDescription className="text-sm text-muted-foreground">
              {evSnapshotQuickReadText}
            </AlertDescription>
          </Alert>
          {activeEvSnapshotStat.callouts && activeEvSnapshotStat.callouts.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeEvSnapshotStat.callouts.map((callout) => (
                <div key={callout.label} className="rounded-xl border border-border/60 bg-card/70 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{callout.label}</p>
                  <p className="text-base font-semibold text-foreground">{callout.value}</p>
                  {callout.description && (
                    <p className="text-[11px] text-muted-foreground mt-1">{callout.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="rounded-2xl border border-muted bg-background/80 p-3 space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {activeEvSnapshotStat.shortLabel} formula
            </p>
            <p className="font-semibold text-foreground">{activeEvSnapshotStat.formula}</p>
          </div>
          <Accordion type="multiple" className="w-full">
            {evSnapshotStats.map((stat) => (
              <AccordionItem key={stat.key} value={`ev-${stat.key}`}>
                <AccordionTrigger className="text-sm text-muted-foreground hover:no-underline">
                  {stat.shortLabel} calculation steps
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Formula</p>
                    <p className="font-semibold text-foreground">{stat.formula}</p>
                    {stat.steps.map((step, index) => (
                      <p key={index} className="leading-relaxed">
                        {index + 1}. {step}
                      </p>
                    ))}
                  </div>
                  {stat.key === "pv" && (
                    <div className="space-y-2 pt-3">
                      {budgetPaceTaskBreakdown.map((task) => (
                        <div key={`${stat.key}-${task.id}`} className="rounded-xl border border-border/40 bg-card/60 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-medium text-foreground">{task.name || "Untitled Task"}</p>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                {task.status ?? "Scheduled"} • Schedule {task.timeProgress.toFixed(1)}% • Work{" "}
                                {task.workProgress.toFixed(1)}%
                              </p>
                            </div>
                            <p className="text-sm font-semibold text-foreground">
                              {formatCurrency(task.pvContribution)}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}% time elapsed
                          </p>
                        </div>
                      ))}
                      <p className="text-sm font-semibold text-foreground">
                        Total PV (Σ tasks) = {formatCurrency(totalPVFromTasks || plannedValue)}
                      </p>
                    </div>
                  )}
                  {stat.key === "ev" && (
                    <div className="space-y-2 pt-3">
                      {budgetPaceTaskBreakdown.map((task) => (
                        <div key={`${stat.key}-${task.id}`} className="rounded-xl border border-border/40 bg-card/60 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-medium text-foreground">{task.name || "Untitled Task"}</p>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                              </p>
                            </div>
                            <p className="text-sm font-semibold text-foreground">
                              {formatCurrency(task.evContribution)}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(task.estimatedCost)} × {task.workProgress.toFixed(1)}% complete
                          </p>
                        </div>
                      ))}
                      <p className="text-sm font-semibold text-foreground">
                        Total EV (Σ tasks) = {formatCurrency(totalEVFromTasks || earnedValueValue)}
                      </p>
                    </div>
                  )}
                  {stat.key === "ac" && (
                    <div className="space-y-2 pt-3">
                      {budgetPaceTaskBreakdown.map((task) => (
                        <div key={`${stat.key}-${task.id}`} className="rounded-xl border border-border/40 bg-card/60 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-medium text-foreground">{task.name || "Untitled Task"}</p>
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                              </p>
                            </div>
                            <p className="text-sm font-semibold text-foreground">
                              {formatCurrency(task.actualCost)}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Logged spend (labor, materials, COs) = {formatCurrency(task.actualCost)}
                          </p>
                        </div>
                      ))}
                      <p className="text-sm font-semibold text-foreground">
                        Running total to date = AC today → {formatCurrency(totalACFromTasks || actualCostValue)}
                      </p>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isBudgetPaceDialogOpen}
        onOpenChange={(open) => {
          setIsBudgetPaceDialogOpen(open);
          if (!open) setBudgetPaceView("pv");
        }}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Budget Pace Monitor</DialogTitle>
            <DialogDescription>
              Real-time comparison of planned value and actual cost. Toggle to inspect each signal.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground">Focus metric</span>
            <ToggleGroup
              type="single"
              value={budgetPaceView}
              onValueChange={(value) => value && setBudgetPaceView(value as "pv" | "ac")}
              className="rounded-full border border-border bg-muted/40 p-1"
            >
              <ToggleGroupItem
                value="pv"
                className="rounded-full px-4 py-1.5 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                PV
              </ToggleGroupItem>
              <ToggleGroupItem
                value="ac"
                className="rounded-full px-4 py-1.5 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                AC
              </ToggleGroupItem>
            </ToggleGroup>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{budgetPaceDialogData.title}</p>
            <p className="text-3xl font-semibold text-foreground">{budgetPaceDialogData.value}</p>
            <p className="text-sm text-muted-foreground">{budgetPaceDialogData.subtitle}</p>
          </div>

          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              {budgetPaceDetails[budgetPaceView].description}
            </p>
            <div className="rounded-2xl border border-muted bg-background/80 p-3">
              <p className="text-xs font-medium text-muted-foreground">Formula</p>
              <p className="text-sm font-semibold text-foreground">{budgetPaceDetails[budgetPaceView].formula}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {budgetPaceDetails[budgetPaceView].stats.map((stat) => (
                <div key={stat.label} className="rounded-xl border border-border/60 bg-card/70 p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                  <p className="text-base font-semibold text-foreground">{stat.value}</p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Variance vs plan</span>
              <span className={`font-semibold ${pvVsAcDeltaPercent > 5 ? "text-rose-500" : pvVsAcDeltaPercent < -5 ? "text-amber-500" : "text-emerald-600"}`}>
                {pvVsAcVarianceFormatted} ({pvVsAcDeltaPercent >= 0 ? "+" : ""}{pvVsAcDeltaPercent.toFixed(1)}%)
              </span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Planned (PV)</span>
                <span>{formatCurrency(plannedValue)}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Actual (AC)</span>
                <span>{formatCurrency(actualCostValue)}</span>
              </div>
              <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full ${pvVsAcOverrun ? "bg-rose-500" : "bg-emerald-500"}`}
                  style={{ width: `${pvVsAcProgress}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-background/80">
                  {Math.round(pvVsAcProgress)}%
                </span>
              </div>
            </div>
            <p className={`text-sm ${pvVsAcOverrun ? "text-rose-500" : "text-emerald-600"}`}>{pvVsAcMessage}</p>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="calculation">
                <AccordionTrigger className="text-sm text-muted-foreground hover:no-underline">
                  Show calculation steps
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    {budgetPaceDetails[budgetPaceView].steps.map((step, index) => (
                      <p key={index} className="leading-relaxed">
                        {index + 1}. {step}
                      </p>
                    ))}
                    {budgetPaceView === "pv" ? (
                      <div className="space-y-2 pt-2">
                        {budgetPaceTaskBreakdown.map((task) => (
                          <div key={task.id} className="rounded-xl border border-border/40 bg-card/60 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-foreground">{task.name || "Untitled Task"}</p>
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                  {task.status ?? "Scheduled"} • Schedule {task.timeProgress.toFixed(1)}% • Work {task.workProgress.toFixed(1)}%
                                </p>
                              </div>
                              <p className="text-sm font-semibold text-foreground">
                                {formatCurrency(task.pvContribution)}
                              </p>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}% time elapsed
                            </p>
                          </div>
                        ))}
                        <p className="text-sm font-semibold text-foreground">
                          Total PV (Σ tasks) = {formatCurrency(totalPVFromTasks || plannedValue)}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-2">
                        {budgetPaceTaskBreakdown.map((task) => (
                          <div key={task.id} className="rounded-xl border border-border/40 bg-card/60 p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <p className="font-medium text-foreground">{task.name || "Untitled Task"}</p>
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                                  {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                                </p>
                              </div>
                              <p className="text-sm font-semibold text-foreground">
                                {formatCurrency(task.actualCost)}
                              </p>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              Logged spend (labor, materials, COs) = {formatCurrency(task.actualCost)}
                            </p>
                          </div>
                        ))}
                        <p className="text-sm font-semibold text-foreground">
                          Total AC (Σ tasks) = {formatCurrency(totalACFromTasks || actualCostValue)}
                        </p>
                      </div>
                    )}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </DialogContent>
      </Dialog>

      {currentViewMode === "pm" && (
        <>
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
        </>
      )}

      {/* AI Analysis Widget (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setShowAIDialog(true)} />}
    </div>
  );
}
