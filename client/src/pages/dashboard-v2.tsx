import { useState, useEffect, useMemo, useCallback, ReactNode } from "react";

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
import Navigation from "@/components/navigation";
import { AddTaskDialog } from "@/components/add-task-dialog";
import { ProgressUpdateDialog } from "@/components/progress-update-dialog";
import { ExpenseLogDialog } from "@/components/expense-log-dialog";
import { DashboardSkeleton } from "@/components/skeletons";
import { AIChatInterface } from "@/components/ai-chat-interface";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";

import { FEATURE_FLAGS } from "@/lib/constants";
import { OfflineModeBanner } from "@/components/offline-mode-banner";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Bot, Play, Loader2, Plus, FileText, AlertCircle, RefreshCw, AlertTriangle, Edit, TrendingUp, Sparkles, Calendar, CheckCircle2, LayoutDashboard, Gauge, CircleDollarSign, ArrowRight, Rocket, FolderOpen } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScenarioBuilder } from "@/components/scenario-builder";
import { getTaskStatus } from '@/lib/task-status';
import type { Project, Task } from "@shared/schema";
import { useUser } from "@/contexts/user-context";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DailyDollarMeter } from "@/components/pm-dashboard/daily-dollar-meter";
import { HealthScoreCard } from "@/components/pm-dashboard/health-score-card";
import { FinishForecastCard } from "@/components/pm-dashboard/finish-forecast-card";
import { ScheduleStatusCard } from "@/components/pm-dashboard/schedule-status-card";
import { BudgetStatusCard } from "@/components/pm-dashboard/budget-status-card";
import { ReadinessBoard } from "@/components/pm-dashboard/readiness-board";
import { RiskAlertsDrawer } from "@/components/risk-alerts-drawer";
import { SubcontractorScorecard } from "@/components/pm-dashboard/subcontractor-scorecard";
import { formatCurrency } from "@/lib/earned-value";
import { formatDateRange, formatDate } from "@/lib/date-utils";
import { computeAtRiskTasks, summarizeRiskCounts } from "@/lib/task-risk";
import AutoSizer from "react-virtualized-auto-sizer";
import { FixedSizeList } from "react-window";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { formatUserDisplay } from "@/lib/utils";

type EvSnapshotKey = "bac" | "ac" | "pv" | "ev";
type PercentCompleteStatus = "ahead" | "lagging" | "on-track" | "no-budget" | "no-schedule" | "no-progress";
type BudgetUsageStatus = "healthy" | "watch" | "critical" | "no-budget";
type DialogStat = { label: string; value: string; description?: string };
type TaskFilter = "all" | "active" | "completed" | "at-risk" | "scheduled";
type TaskPulseStatus = "active" | "at-risk" | "scheduled";
type TaskPulseMode = "at-risk" | "upcoming" | "backlog";
type TaskPulseRow = {
  task: Task;
  status: TaskPulseStatus;
  dueDate: Date;
  daysRemaining: number;
  severity: number;
  progress: number;
};
type BudgetPaceTask = {
  id: number | string | null | undefined;
  name?: string | null;
  status?: string | null;
  estimatedCost: number;
  actualCost: number;
  workProgress: number;
  timeProgress: number;
  pvContribution: number;
  evContribution: number;
};
type ChangeOrderInsights = {
  pendingTotal: number;
  pendingCount: number;
  approvedTotal: number;
  approvedCount: number;
  rejectedCount: number;
  creditTotal: number;
  largestPending: {
    id: number;
    title: string;
    reference: string | null;
    ownerId: number | null;
    ownerName?: string | null;
    amount: number;
    submittedDate: Date | null;
    isCredit: boolean;
  } | null;
};

import { ChangeOrderDialog } from "@/components/change-order-dialog";

// NEW: Unified Data Management Architecture
import { useUIState } from "@/lib/ui-state";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useQuery } from "@tanstack/react-query";
import { useProjectValidation, safeParseNumber, validateApiResponse, getStoredProjectId, saveProjectId, projectExists } from "@/lib/project-validation";
import { STORAGE_KEYS, API_ENDPOINTS, AI_CONFIG } from "@/lib/constants";

export default function DashboardV2() {

  // Get validated project ID
  const [projectId, setProjectId] = useState<number>(() => getStoredProjectId(Number.NaN));
  const params = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();

  // Sync route param /project/:id -> selected project
  useEffect(() => {
    const rid = params?.id ? parseInt(params.id, 10) : NaN;
    if (!isNaN(rid) && rid > 0 && rid !== projectId) {
      setProjectId(rid);
      saveProjectId(rid);
    }
  }, [params?.id, projectId]);

  // Fetch all projects for cascade dropdown
  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 1000 * 10, // 10 seconds
    refetchInterval: 1000 * 20, // Auto-refresh every 20 seconds
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  useEffect(() => {
    if (!projects) {
      return;
    }

    if (projects.length === 0) {
      setProjectId(Number.NaN);
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
      }
      return;
    }

    const exists = projects.some((proj) => proj.id === projectId);
    if (!exists) {
      const fallbackId = projects[0]?.id;
      if (fallbackId && fallbackId !== projectId) {
        setProjectId(fallbackId);
        saveProjectId(fallbackId);
        setLocation(`/project/${fallbackId}`);
      }
    }
  }, [projects, projectId, setLocation, setProjectId, saveProjectId]);

  // Persist current project selection without reading back to avoid flip/flop
  useEffect(() => {
    if (Number.isFinite(projectId) && projectId > 0) {
      saveProjectId(projectId);
    }
  }, [projectId]);

  // Remove secondary sync to avoid flip-flop; use single state projectId

  // NEW: Unified Data Management - Single Source of Truth with Dynamic Behavior
  const {
    project: currentProject,
    tasks,
    changeOrders,
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    percentComplete,
    budgetUtilization,
    timelineProgress,
    actualProjectBudget,
    totalActualCost,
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
    setSelectedTask,
    setDialogOpen
  } = useUIState();

  const { user } = useUser();
  const normalizedRole = (user?.role ?? "Manager").toLowerCase();
  const isStakeholderRole = normalizedRole === "stakeholder" || normalizedRole === "viewer";
  const canEdit = !isStakeholderRole;
  const userInitials = useMemo(() => {
    const first = (user as any)?.firstName?.[0];
    const last = (user as any)?.lastName?.[0];
    if (first || last) {
      return `${first ?? ""}${last ?? ""}`.toUpperCase();
    }
    const fallback = (user?.name ?? "U")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();
    return fallback || "U";
  }, [user]);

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

  // Derived state from React Query with performance optimization
  const project = currentProject;

  // PERFORMANCE FIX: Memoize selectedTask to prevent unnecessary re-renders
  const selectedTask = useMemo(() => {
    return tasks.find((t: any) => t.id === selectedTaskId);
  }, [tasks, selectedTaskId]);

  // Toast notifications
  const { toast } = useToast();

  // State for Risk Management Center
  const [showScenarioBuilder, setShowScenarioBuilder] = useState(false);
  const [scenarioTask, setScenarioTask] = useState<Task | null>(null);
  const [showRiskAlertsDrawer, setShowRiskAlertsDrawer] = useState(false);
  const [isBudgetPaceDialogOpen, setIsBudgetPaceDialogOpen] = useState(false);
  const [isEvSnapshotDialogOpen, setIsEvSnapshotDialogOpen] = useState(false);
  const [isChangeOrderDialogOpen, setIsChangeOrderDialogOpen] = useState(false);
  const [evSnapshotView, setEvSnapshotView] = useState<EvSnapshotKey>("bac");
  const [budgetPaceView, setBudgetPaceView] = useState<"pv" | "ac">("pv");
  const [isPercentCompleteDialogOpen, setIsPercentCompleteDialogOpen] = useState(false);
  const [isBudgetUsageDialogOpen, setIsBudgetUsageDialogOpen] = useState(false);

  const atRiskTasks = useMemo(() => computeAtRiskTasks(tasks), [tasks]);
  const riskCounts = useMemo(() => summarizeRiskCounts(atRiskTasks), [atRiskTasks]);
  const taskPulse = useMemo<{
    mode: TaskPulseMode;
    title: string;
    kpiCount: number;
    kpiLabel: string;
    subtitle: string;
    total: number;
    rows: TaskPulseRow[];
  }>(() => {
    if (!tasks || tasks.length === 0) {
      return {
        mode: "upcoming",
        title: "Upcoming This Week",
        kpiCount: 0,
        kpiLabel: "in next 7d",
        subtitle: "Next wave of work due within 7 days.",
        total: 0,
        rows: [],
      };
    }

    const now = new Date();
    const severityOrder: Record<TaskPulseStatus, number> = {
      "at-risk": 0,
      active: 1,
      scheduled: 2,
    };

    const rows: TaskPulseRow[] = [];

    tasks.forEach((task) => {
      const rawStatus = getTaskStatus(task, now);
      if (rawStatus === "complete") {
        return;
      }

      const normalizedStatus: TaskPulseStatus =
        rawStatus === "at-risk" ? "at-risk" : rawStatus === "active" ? "active" : "scheduled";

      const fallbackDate = task.endDate ?? task.baselineEndDate ?? task.startDate;
      const parsedDate = fallbackDate ? new Date(fallbackDate) : now;
      const dueDate = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;
      const daysRemaining = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      rows.push({
        task,
        status: normalizedStatus,
        dueDate,
        daysRemaining,
        severity: severityOrder[normalizedStatus],
        progress: task.progressPercent ?? 0,
      });
    });

    const sorted = rows.sort((a, b) => {
      if (a.severity !== b.severity) {
        return a.severity - b.severity;
      }
      return a.dueDate.getTime() - b.dueDate.getTime();
    });
    const atRiskRows = sorted.filter((row) => row.status === "at-risk");
    if (atRiskRows.length > 0) {
      return {
        mode: "at-risk",
        title: "Top At-Risk Activities",
        kpiCount: atRiskRows.length,
        kpiLabel: "At Risk",
        subtitle: "Prioritize these recoveries before the next huddle.",
        total: atRiskRows.length,
        rows: atRiskRows.slice(0, 5),
      };
    }
    const upcomingWeekRows = sorted.filter((row) => row.daysRemaining >= 0 && row.daysRemaining <= 7);
    if (upcomingWeekRows.length > 0) {
      return {
        mode: "upcoming",
        title: "Upcoming This Week",
        kpiCount: upcomingWeekRows.length,
        kpiLabel: "in next 7d",
        subtitle: "Next wave of work due within 7 days.",
        total: upcomingWeekRows.length,
        rows: upcomingWeekRows.slice(0, 5),
      };
    }
    return {
      mode: "backlog",
      title: "Nearest Upcoming Activities",
      kpiCount: sorted.length,
      kpiLabel: "upcoming",
      subtitle: "No tasks are due this week; showing the next scheduled work.",
      total: sorted.length,
      rows: sorted.slice(0, 5),
    };
  }, [tasks]);
  const getTaskStatusBadgeClass = (status: TaskPulseStatus) => {
    switch (status) {
      case "at-risk":
        return "bg-rose-50 text-rose-600";
      case "active":
        return "bg-primary/10 text-primary";
      case "scheduled":
        return "bg-amber-50 text-amber-700";
      default:
        return "bg-muted text-muted-foreground";
    }
  };
  const getTaskStatusBarClass = (status: TaskPulseStatus) => {
    switch (status) {
      case "at-risk":
        return "bg-rose-500";
      case "active":
        return "bg-primary";
      case "scheduled":
        return "bg-amber-500";
      default:
        return "bg-muted-foreground/60";
    }
  };

  const parseCurrencyValue = (value: unknown): number => {
    const parsed = safeParseNumber(value);
    return parsed !== null && Number.isFinite(parsed) ? parsed : 0;
  };

  const resolveMetricNumber = (...values: unknown[]): number => {
    for (const value of values) {
      const parsed = safeParseNumber(value);
      if (parsed !== null && Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return 0;
  };

  const changeOrderInsights = useMemo<ChangeOrderInsights>(() => {
    if (!changeOrders || changeOrders.length === 0) {
      return {
        pendingTotal: 0,
        pendingCount: 0,
        approvedTotal: 0,
        approvedCount: 0,
        rejectedCount: 0,
        creditTotal: 0,
        largestPending: null,
      };
    }

    return changeOrders.reduce<ChangeOrderInsights>((acc, rawOrder) => {
      const amount = parseCurrencyValue(rawOrder.amount);
      const normalizedStatus = (rawOrder.status ?? "pending").toString().toLowerCase();
      const normalizedType = (rawOrder.type ?? "scope").toString().toLowerCase();
      const isCredit = normalizedType === "credit";
      const netAmount = isCredit ? -amount : amount;
      const magnitude = Math.abs(netAmount);
      const currentLeaderMagnitude = acc.largestPending ? Math.abs(acc.largestPending.amount) : -1;

      if (normalizedStatus === "approved") {
        acc.approvedTotal += netAmount;
        acc.approvedCount += 1;
        if (isCredit) {
          acc.creditTotal += amount;
        }
      } else if (normalizedStatus === "rejected") {
        acc.rejectedCount += 1;
      } else {
        acc.pendingTotal += netAmount;
        acc.pendingCount += 1;
        if (!acc.largestPending || magnitude > currentLeaderMagnitude) {
          const submittedDate =
            rawOrder.submittedDate instanceof Date
              ? rawOrder.submittedDate
              : rawOrder.submittedDate
              ? new Date(rawOrder.submittedDate)
              : null;
          const legacyOwnerName = typeof (rawOrder as any)?.owner === "string" ? (rawOrder as any).owner : null;
          const ownerName = (rawOrder as any)?.ownerName ?? legacyOwnerName ?? null;
          acc.largestPending = {
            id: rawOrder.id,
            title: rawOrder.title ?? "Pending change order",
            reference: rawOrder.reference ?? null,
            ownerId: rawOrder.ownerId ?? null,
            ownerName,
            amount: netAmount,
            submittedDate: Number.isNaN(submittedDate?.getTime() ?? NaN) ? null : submittedDate,
            isCredit,
          };
        }

        if (isCredit) {
          acc.creditTotal += amount;
        }
      }
      return acc;
    }, {
      pendingTotal: 0,
      pendingCount: 0,
      approvedTotal: 0,
      approvedCount: 0,
      rejectedCount: 0,
      creditTotal: 0,
      largestPending: null,
    });
  }, [changeOrders]);

  const projectStats = (project as any)?.stats ?? {};

  const plannedValue = resolveMetricNumber(
    (project as any)?.plannedValue,
    projectStats?.plannedValue,
    projectStats?.pv,
    earnedValueMetrics?.plannedValue,
    (earnedValueMetrics as any)?.pv,
  );

  const earnedValueValue = resolveMetricNumber(
    projectStats?.earnedValue,
    projectStats?.ev,
    earnedValueMetrics?.earnedValue,
    (earnedValueMetrics as any)?.ev,
  );

  const actualCostValue = resolveMetricNumber(
    projectStats?.actualCost,
    projectStats?.ac,
    earnedValueMetrics?.actualCost,
    (earnedValueMetrics as any)?.ac,
  );

  const resolvedSPI = resolveMetricNumber(
    projectStats?.schedulePerformanceIndex,
    projectStats?.spi,
    earnedValueMetrics?.schedulePerformanceIndex,
    earnedValueMetrics?.spi,
  );
  const currentSPI = Number.isFinite(resolvedSPI) ? resolvedSPI : 0;

  const resolvedCPI = resolveMetricNumber(
    projectStats?.costPerformanceIndex,
    projectStats?.cpi,
    earnedValueMetrics?.costPerformanceIndex,
    earnedValueMetrics?.cpi,
  );
  const currentCPI = Number.isFinite(resolvedCPI) ? resolvedCPI : 0;
  const displayCPI = actualCostValue > 0 ? currentCPI : null;

  const scheduleVarianceValue = resolveMetricNumber(
    projectStats?.scheduleVariance,
    projectStats?.sv,
    earnedValueMetrics?.scheduleVariance,
    earnedValueMetrics?.sv,
  );

  const costVarianceValue = resolveMetricNumber(
    projectStats?.costVariance,
    projectStats?.cv,
    earnedValueMetrics?.costVariance,
    earnedValueMetrics?.cv,
  );

  const budgetAtCompletionValue =
    earnedValueMetrics?.budgetAtCompletion ??
    (earnedValueMetrics as any)?.budgetAtCompletion ??
    actualProjectBudget;
  
  // If budgetAtCompletionValue assumes base budget (which is typical for initial project setup),
  // we should add approved change orders to get the Current Approved Budget.
  // However, if the backend already includes them, we might be double counting.
  // Given the current implementation of `actualProjectBudget` usually coming from `projects.totalBudget`
  // and `changeOrders` being separate, it's safer to assume we need to add them here for the dashboard view.
  const currentApprovedBudget = budgetAtCompletionValue + changeOrderInsights.approvedTotal;

  const serverEstimateAtCompletion =
    earnedValueMetrics?.estimateAtCompletion ?? (earnedValueMetrics as any)?.estimateAtCompletion;
  const estimateAtCompletionValue =
    typeof serverEstimateAtCompletion === "number" && Number.isFinite(serverEstimateAtCompletion)
      ? serverEstimateAtCompletion
      : currentCPI > 0
      ? actualCostValue + (currentApprovedBudget - earnedValueValue) / currentCPI
      : currentApprovedBudget;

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
  // Use CO-adjusted budget (Current Approved Budget) for all BAC references
  // This includes approved change orders to accurately reflect the authorized budget
  const totalBudgetValue = Number(currentApprovedBudget) || 0;
  const pvVsAcVariance = actualCostValue - plannedValue;
  const pvVsAcVarianceFormatted = formatCurrency(Math.abs(pvVsAcVariance));

  const pickPositiveNumber = (...values: unknown[]): number | null => {
    for (const value of values) {
      const parsed = safeParseNumber(value);
      if (parsed !== null && parsed > 0) {
        return parsed;
      }
    }
    return null;
  };
  const pendingChangeOrdersValue =
    changeOrderInsights.pendingCount > 0
      ? changeOrderInsights.pendingTotal
      : 0;
  const bacWithPending = currentApprovedBudget + pendingChangeOrdersValue;
  const eacWithPending = estimateAtCompletionValue + pendingChangeOrdersValue;
  const changeOrderDeltaPercent =
    currentApprovedBudget > 0
      ? Math.round((pendingChangeOrdersValue / currentApprovedBudget) * 100)
      : 0;
  const changeOrderImpactTone =
    pendingChangeOrdersValue === 0
      ? "text-muted-foreground"
      : changeOrderDeltaPercent < 0
      ? "text-emerald-600"
      : changeOrderDeltaPercent > 10
      ? "text-rose-600"
      : "text-amber-600";
  const changeOrderBadgeText =
    changeOrderInsights.pendingCount > 0
      ? `${changeOrderInsights.pendingCount} pending • ${changeOrderDeltaPercent > 0 ? "+" : ""}${changeOrderDeltaPercent}%`
      : changeOrderInsights.approvedCount > 0
      ? `${changeOrderInsights.approvedCount} approved`
      : "No COs";
  const changeOrderNarrative = (() => {
    if (changeOrderInsights.pendingCount > 0 && changeOrderInsights.largestPending) {
      const { title, reference, ownerId, ownerName, amount, isCredit } = changeOrderInsights.largestPending;
      const ownerDisplay = formatUserDisplay(
        ownerName ? { name: ownerName } : null,
        ownerId ?? null,
        null
      );
      const refText = reference ? ` (${reference})` : "";
      const ownerText = ownerDisplay ? ` • ${ownerDisplay}` : "";
      const descriptor = isCredit ? "credit" : "addition";
      return `${title}${refText} is the biggest pending ${descriptor} at ${formatCurrency(amount)}${ownerText}.`;
    }
    if (changeOrderInsights.approvedCount > 0) {
      const isNetReduction = changeOrderInsights.approvedTotal < 0;
      const actionVerb = isNetReduction ? "reduced scope by" : "added";
      const absAmount = Math.abs(changeOrderInsights.approvedTotal);
      const suffix = isNetReduction ? "." : " to scope.";
      return `${changeOrderInsights.approvedCount} approved CO${changeOrderInsights.approvedCount > 1 ? "s" : ""} ${actionVerb} ${formatCurrency(absAmount)}${suffix}`;
    }
    return "No change orders logged yet; scope equals the approved baseline.";
  })();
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
  const budgetPaceTaskBreakdown = useMemo<BudgetPaceTask[]>(() => {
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
      const status = getTaskStatus(task, now);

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
      } as BudgetPaceTask;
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

  const completionStats = useMemo(() => {
    return tasks.reduce(
      (acc, task) => {
        const progress = task.progressPercent ?? 0;
        if (progress >= 100) {
          acc.completed += 1;
        } else if (progress > 0) {
          acc.inProgress += 1;
        } else {
          acc.notStarted += 1;
        }
        return acc;
      },
      { completed: 0, inProgress: 0, notStarted: 0 }
    );
  }, [tasks]);

  const percentCompleteValue = Number.isFinite(percentComplete) ? Math.min(100, Math.max(0, Math.round(percentComplete))) : 0;
  const timelineProgressValue = Number.isFinite(timelineProgress)
    ? Math.min(100, Math.max(0, Math.round(timelineProgress ?? 0)))
    : 0;
  // PV for plan-today (PV/BAC); avoid identifier clash
  const pvForPlanToday = Number.isFinite(earnedValueMetrics?.plannedValue) ? (earnedValueMetrics as any).plannedValue : 0;
  const planTodayPercent =
    currentApprovedBudget > 0 && pvForPlanToday > 0
      ? Math.min(100, Math.max(0, Math.round((pvForPlanToday / currentApprovedBudget) * 100)))
      : null;
  const percentCompleteDelta = planTodayPercent !== null ? percentCompleteValue - planTodayPercent : 0;
  const hasScheduleBaseline = planTodayPercent !== null;
  // Use CO-adjusted budget to determine if we have a budget baseline
  const hasBudgetBaseline = currentApprovedBudget > 0;
  const percentCompleteStatus: PercentCompleteStatus = !hasBudgetBaseline
    ? "no-budget"
    : !hasScheduleBaseline
    ? "no-schedule"
    : percentCompleteValue === 0 && planTodayPercent === 0
    ? "no-progress"
    : percentCompleteDelta > 5
    ? "ahead"
    : percentCompleteDelta < -5
    ? "lagging"
    : "on-track";
  const percentCompleteStatusMeta: Record<PercentCompleteStatus, { accent: string; color: string; emphasis: string; barColor: string }> = {
    ahead: {
      accent: "border-l-emerald-500",
      color: "text-emerald-500",
      emphasis: "Ahead of schedule",
      barColor: "bg-emerald-500",
    },
    lagging: {
      accent: "border-l-rose-500",
      color: "text-rose-500",
      emphasis: "Behind schedule",
      barColor: "bg-rose-500",
    },
    "on-track": {
      accent: "border-l-amber-500",
      color: "text-amber-500",
      emphasis: "On plan",
      barColor: "bg-amber-500",
    },
    "no-budget": {
      accent: "border-l-slate-200",
      color: "text-muted-foreground",
      emphasis: "Budget baseline needed",
      barColor: "bg-muted-foreground/40",
    },
    "no-schedule": {
      accent: "border-l-slate-200",
      color: "text-muted-foreground",
      emphasis: "Schedule baseline needed",
      barColor: "bg-muted-foreground/40",
    },
    "no-progress": {
      accent: "border-l-slate-200",
      color: "text-muted-foreground",
      emphasis: "Awaiting updates",
      barColor: "bg-muted-foreground/40",
    },
  };
  const percentCompleteMeta = percentCompleteStatusMeta[percentCompleteStatus];
  const percentCompleteMessage = (() => {
    if (!hasBudgetBaseline) {
      return "Add your total budget to translate earned value into percent complete.";
    }
    if (!hasScheduleBaseline) {
      return "Add planned value (PV) and BAC to compare completion to the plan.";
    }
    if (percentCompleteStatus === "no-progress") {
      return "Log activity updates to start tracking completion.";
    }
    if (percentCompleteStatus === "ahead") {
      return `Work completion is ${Math.abs(percentCompleteDelta)}% ahead of schedule—keep resources aligned to maintain the lead.`;
    }
    if (percentCompleteStatus === "lagging") {
      return `Work completion is ${Math.abs(percentCompleteDelta)}% behind schedule—prioritize recovery activities.`;
    }
    return "Completion is pacing with the schedule baseline.";
  })();
  const formatPercentDelta = (value: number) => `${value >= 0 ? "+" : "-"}${Math.abs(value)}%`;
  const percentCompleteVarianceLabel = hasScheduleBaseline
    ? `${formatPercentDelta(percentCompleteDelta)} vs ${planTodayPercent}% plan`
    : "No schedule baseline";
  const percentCompletePlainEnglish = hasScheduleBaseline
    ? `We've completed ${percentCompleteValue}% of the work while the plan expected ${planTodayPercent}% by now (PV/BAC), so we're ${formatPercentDelta(percentCompleteDelta)} relative to plan.`
    : "Add planned value (PV) and BAC to compare completion to the plan.";

  const actualCostToDate = actualCostValue > 0 ? actualCostValue : totalActualCost;
  // Calculate budget utilization using CO-adjusted budget (Current Approved Budget)
  // This ensures approved change orders shift the utilization percentage correctly
  const budgetUtilizationCOAdjusted = currentApprovedBudget > 0 
    ? (actualCostToDate / currentApprovedBudget) * 100 
    : 0;
  const budgetUtilizationValue = Number.isFinite(budgetUtilizationCOAdjusted)
    ? Math.max(0, Math.round(budgetUtilizationCOAdjusted))
    : 0;
  const budgetUsageDelta = budgetUtilizationValue - percentCompleteValue;
  // Use CO-adjusted budget for remaining budget calculation
  const remainingBudgetValue = hasBudgetBaseline ? currentApprovedBudget - actualCostToDate : 0;
  const budgetUsageStatus: BudgetUsageStatus = !hasBudgetBaseline
    ? "no-budget"
    : budgetUsageDelta > 5
    ? "critical"
    : budgetUsageDelta > 0
    ? "watch"
    : "healthy";
  const budgetUsageStatusMeta: Record<BudgetUsageStatus, { accent: string; color: string; emphasis: string; barColor: string }> = {
    healthy: {
      accent: "border-l-emerald-500",
      color: "text-emerald-500",
      emphasis: "On Track",
      barColor: "bg-emerald-500",
    },
    watch: {
      accent: "border-l-amber-500",
      color: "text-amber-500",
      emphasis: "Watch",
      barColor: "bg-amber-500",
    },
    critical: {
      accent: "border-l-rose-500",
      color: "text-rose-500",
      emphasis: "Critical",
      barColor: "bg-rose-500",
    },
    "no-budget": {
      accent: "border-l-slate-200",
      color: "text-muted-foreground",
      emphasis: "Budget baseline needed",
      barColor: "bg-muted-foreground/40",
    },
  };
  const budgetUsageMeta = budgetUsageStatusMeta[budgetUsageStatus];
  const budgetUsageMessage = (() => {
    if (!hasBudgetBaseline) {
      return "Add the BAC to benchmark spending.";
    }
    if (budgetUsageStatus === "critical") {
      return `We’re burning cash ${Math.abs(budgetUsageDelta)}% faster than the work is getting done—slow the spend or speed up the work to avoid overruns.`;
    }
    if (budgetUsageStatus === "watch") {
      return `Spending is ${Math.abs(budgetUsageDelta)}% ahead of completed work—keep an eye on burn so it doesn’t turn into an overrun.`;
    }
    if (budgetUsageDelta < 0) {
      return `Spending is ${Math.abs(budgetUsageDelta)}% behind the work completed—double-check invoicing so billing keeps up.`;
    }
    return "Spend is pacing with earned progress.";
  })();
  const completionPercentLabel = hasBudgetBaseline ? `${percentCompleteValue}% complete` : "Completion unavailable";
  const budgetUsageVarianceLabel = hasBudgetBaseline
    ? `${formatPercentDelta(budgetUsageDelta)} vs ${completionPercentLabel}`
    : "Baseline not set";
  const remainingBudgetPercent = hasBudgetBaseline
    ? Math.max(0, Math.min(100, 100 - budgetUtilizationValue))
    : 0;

  const formatSignedCurrency = (value: number) => {
    if (!Number.isFinite(value)) return formatCurrency(0);
    const formatted = formatCurrency(Math.abs(value));
    return value < 0 ? `-${formatted}` : formatted;
  };

  const percentCompleteDialogStats = useMemo<DialogStat[]>(
    () => [
      { label: "Completed activities", value: `${completionStats.completed} / ${tasks.length}` },
      { label: "In progress", value: `${completionStats.inProgress}` },
      { label: "Not started", value: `${completionStats.notStarted}` },
      { label: "At risk", value: `${atRiskTasks.length}` },
      {
        label: "Schedule position",
        value: hasScheduleBaseline ? `${timelineProgressValue}%` : "No baseline",
        description: "Where the baseline schedule says we should be today.",
      },
      {
        label: "Variance",
        value: percentCompleteVarianceLabel,
        description: "Actual completion minus scheduled completion.",
      },
    ],
    [completionStats, tasks.length, atRiskTasks.length, hasScheduleBaseline, timelineProgressValue, percentCompleteVarianceLabel]
  );

  const budgetUsageDialogStats = useMemo<DialogStat[]>(
    () => [
      { 
        label: "Current Approved Budget", 
        value: hasBudgetBaseline ? formatCurrency(currentApprovedBudget) : "Not set",
        description: changeOrderInsights.approvedCount > 0 
          ? `Original ${formatCurrency(actualProjectBudget)} + ${changeOrderInsights.approvedCount} approved CO${changeOrderInsights.approvedCount > 1 ? 's' : ''}`
          : undefined
      },
      { label: "Actual spend", value: formatCurrency(actualCostToDate) },
      {
        label: "Budget remaining",
        value: hasBudgetBaseline ? `${formatSignedCurrency(remainingBudgetValue)} (${remainingBudgetPercent}% of BAC)` : "Not set",
      },
      {
        label: "Usage vs completion",
        value: budgetUsageVarianceLabel,
        description: "How far spend is pacing ahead of or behind completed work.",
      },
    ],
    [hasBudgetBaseline, currentApprovedBudget, actualProjectBudget, actualCostToDate, remainingBudgetValue, remainingBudgetPercent, budgetUsageVarianceLabel, changeOrderInsights.approvedCount]
  );

  const budgetUsagePlainEnglish = hasBudgetBaseline
    ? `You've spent ${budgetUtilizationValue}% of the budget (${formatCurrency(actualCostToDate)}) but only ${percentCompleteValue}% of the work is complete, so spend is ${formatPercentDelta(budgetUsageDelta)} ahead of progress.`
    : "Add the authorized budget (BAC) to show how spend compares to completed work.";

  const evSnapshotStats = [
    {
      key: "bac" as const,
      label: "Current Approved Budget (BAC)",
      shortLabel: "Current Approved Budget (BAC)",
      toggleLabel: "BAC",
      value: formatCurrency(totalBudgetValue),
      description: "Authorized budget including approved change orders.",
      highlight: changeOrderInsights.approvedCount > 0 
        ? `Includes ${changeOrderInsights.approvedCount} approved CO${changeOrderInsights.approvedCount > 1 ? 's' : ''} (${formatCurrency(changeOrderInsights.approvedTotal)} net).`
        : "Baseline funding ceiling for this contract.",
      formula: "BAC = Original Budget + Approved Change Orders",
      steps: [
        actualProjectBudget > 0
          ? `Original contract budget = ${formatCurrency(actualProjectBudget)}.`
          : "Project budget not set yet; update the contract value to enable BAC.",
        changeOrderInsights.approvedCount > 0
          ? `Plus ${changeOrderInsights.approvedCount} approved change order${changeOrderInsights.approvedCount > 1 ? 's' : ''}: ${changeOrderInsights.approvedTotal >= 0 ? '+' : ''}${formatCurrency(changeOrderInsights.approvedTotal)}.`
          : "No approved change orders; BAC equals the original contract value.",
        totalBudgetValue > 0
          ? `Current Approved Budget (BAC) = ${formatCurrency(totalBudgetValue)}.`
          : "Once provided, BAC reflects the original budget plus any approved COs.",
      ],
      callouts: [
        {
          label: "Original contract",
          value: actualProjectBudget > 0 ? formatCurrency(actualProjectBudget) : "Not set",
          description: "Base contract value before change orders.",
        },
        {
          label: "Approved COs",
          value: changeOrderInsights.approvedCount > 0 
            ? `${changeOrderInsights.approvedTotal >= 0 ? '+' : ''}${formatCurrency(changeOrderInsights.approvedTotal)}` 
            : "None",
          description: `${changeOrderInsights.approvedCount} approved change order${changeOrderInsights.approvedCount !== 1 ? 's' : ''}.`,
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
      formula: "AC = Σ (Actual Cost per Activity + expense logs)",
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
          label: "Activity actuals",
          value: formatCurrency(totalACFromTasks || actualCostValue),
          description: "Sum of activity-level actual cost entries.",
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
      formula: "PV = Σ (Activity Budget × % of time elapsed)",
      steps: [
        totalBudgetValue
          ? `Baseline budget reference = ${formatCurrency(totalBudgetValue)}.`
          : "Baseline budget missing; PV uses whatever plan data is available.",
        "For each activity: Activity budget × % schedule elapsed (time-based).",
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
          label: "Baseline dates",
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
      formula: "EV = Σ (Activity Budget × % Complete)",
      steps: [
        `Track % complete for ${(tasks?.length ?? 0)} activities via updates or progress dialog.`,
        "Multiply each activity's budget by its current % complete.",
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
          label: "Reporting activities",
          value: `${reportingTasksCount} with progress`,
          description: "Counts activities that have posted >0% progress.",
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
      formula: "PV = Σ (Activity Budget × % of Time Elapsed)",
      stats: [
        {
          label: "Plan coverage",
          value:
            planCoveragePercent !== null
              ? `${planCoveragePercent}% of total budget`
              : "Baseline not set",
        },
        {
          label: "Baseline dates",
          value: project
            ? formatDateRange(project.startDate.toString(), project.endDate.toString())
            : "Dates unavailable",
        },
      ],
      steps: [
        `Baseline budget total: ${totalBudgetValue ? formatCurrency(totalBudgetValue) : "N/A"}.`,
        "For each activity: Activity Budget × % of time elapsed (schedule-based).",
        `Sum of all interim totals = PV today → ${formatCurrency(totalPVFromTasks || plannedValue)}.`,
      ],
    },
    ac: {
      description: "Total cost incurred for work completed so far, combining labor, materials, and change orders.",
      formula: "AC = Σ (Actual Cost per Activity)",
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
        "Sum actual cost transactions logged against each activity.",
        "Add approved change orders and expense entries.",
        `Running total to date = AC today → ${formatCurrency(totalACFromTasks || actualCostValue)}.`,
      ],
    },
  } as const;

  const latestTaskUpdate = useMemo((): { date: Date; userId?: number; userName?: string | null } | null => {
    if (!tasks.length) return null;
    let latest: { date: Date; userId?: number; userName?: string | null } | null = null;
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
        // With FK relationships, only lastModifiedById is available
        // API should provide user data via join when needed
        latest = {
          date: candidate,
          userId: typeof task.lastModifiedById === "number" ? task.lastModifiedById : undefined,
          userName: null, // User name should come from API join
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
        name: task.name || "Untitled Activity",
        description: task.description || "No description",
        status: getTaskStatus(task, new Date()),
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

  const handleGoToPlanTasks = useCallback(
    (filter?: TaskFilter) => {
      if (filter) {
        setTaskFilter(filter);
      }
      setLocation("/schedule");
    },
    [setTaskFilter, setLocation]
  );

  const openTaskDetail = useCallback(
    (task: Task) => {
      // Navigate to Plan & Tasks page instead of opening drawer
      handleGoToPlanTasks();
    },
    [handleGoToPlanTasks]
  );


  if (isLoading || projectsLoading) {
    return <DashboardSkeleton />;
  }

  if ((projects?.length ?? 0) === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-24 pb-8">
          <Card className="max-w-lg border-dashed">
            <CardContent className="pt-6">
              <EmptyState
                icon={FolderOpen}
                title="No Projects Yet"
                description="Create your first project to unlock dashboard analytics, schedule intelligence, and reporting."
                action={
                  <Button asChild>
                    <Link href="/projects">Create Your First Project</Link>
                  </Button>
                }
              />
            </CardContent>
          </Card>
        </main>
      </div>
    );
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
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-24 pb-8">
          <Card className="max-w-lg border-dashed">
            <CardContent className="pt-6">
              <EmptyState
                icon={FolderOpen}
                title="No Project Selected"
                description="Select an existing project to view the dashboard, or create a new one to get started with construction intelligence."
                action={
                  <>
                    <Button asChild>
                      <Link href="/projects">
                        <FileText className="h-4 w-4 mr-2" />
                        View All Projects
                      </Link>
                    </Button>
                    <Button id="tour-new-project" variant="outline" onClick={() => setShowAddTaskDialog(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create New Project
                    </Button>
                  </>
                }
              />
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  // Empty tasks state
  if (tasks.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        {/* Onboarding is rendered at app level in App.tsx */}
        
        <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
          <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <Link href="/">
                  <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">Nivel</h1>
                </Link>
                <div id="tour-sidebar">
                  <Navigation />
                </div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                  <span className="text-primary-foreground text-sm font-medium">{userInitials}</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div id="dashboard-container" className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <Card className="max-w-lg border-dashed">
            <CardContent className="pt-6">
              <EmptyState
                icon={Rocket}
                title="Welcome to Construction Intelligence"
                description={`Start building your project schedule for "${project.name}". Add activities to track progress, costs, and earned value metrics.`}
                action={
                  <>
                    <Button id="tour-new-project" onClick={() => setShowAddTaskDialog(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Your First Activity
                    </Button>
                    <Button variant="outline" asChild>
                      <Link href="/projects">
                        <FileText className="h-4 w-4 mr-2" />
                        Back to Projects
                      </Link>
                    </Button>
                  </>
                }
              />
            </CardContent>
          </Card>
        </div>

        {/* AI Analysis Widget (hidden via feature flag) */}
        <div id="tour-ai-analysis">
          {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setShowAIDialog(true)} />}
        </div>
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
              <div id="tour-sidebar">
                <Navigation />
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div id="tour-user-profile" className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">{userInitials}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Offline mode banner */}
      <div className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-4">
        <OfflineModeBanner />
      </div>

      <main id="dashboard-container" className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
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
              <div id="tour-project-selector" className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select
                  value={Number.isFinite(projectId) && projectId > 0 ? projectId.toString() : undefined}
                  onValueChange={(value) => {
                    const id = parseInt(value);
                    if (!isNaN(id)) {
                      setProjectId(id);
                      saveProjectId(id);
                      setLocation(`/project/${id}`);
                    }
                  }}
                >
                  <SelectTrigger className="w-auto max-w-[320px] h-9 rounded-full truncate">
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
          </div>
        </div>

        <div className="mb-6 lg:mb-8">
          <ProjectHeader
            project={project}
            canEdit={canEdit}
            spi={currentSPI}
            cpi={displayCPI}
            percentComplete={percentComplete}
            budgetUtilization={budgetUtilization}
            timelineProgress={timelineProgress}
          />
        </div>

        <div className="space-y-6 lg:space-y-8">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 items-stretch">
              <HealthScoreCard spi={currentSPI} cpi={displayCPI} />
              <DailyDollarMeter
                projectId={projectId}
                actualCost={actualCostValue}
                earnedValue={earnedValueValue}
                projectBudget={currentApprovedBudget}
                projectStartDate={project.startDate}
              />
              <ScheduleStatusCard
                spi={currentSPI}
                scheduleVariance={scheduleVarianceValue}
                plannedValue={plannedValue}
                earnedValue={earnedValueValue}
              />
              <BudgetStatusCard
                cpi={displayCPI}
                budgetAtCompletion={currentApprovedBudget}
                estimateAtCompletion={estimateAtCompletionValue}
                costVariance={costVarianceValue}
                actualCost={actualCostValue}
                earnedValue={earnedValueValue}
              />
            </div>
            <div className="space-y-6 xl:space-y-0 xl:grid xl:grid-cols-[minmax(0,1fr)_340px] xl:items-start xl:gap-6">
              <div className="space-y-4 lg:space-y-8">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 items-stretch">
                  <div className="h-full">
                    <FinishForecastCard
                      projectStartDate={project.startDate}
                      projectEndDate={project.endDate}
                      schedulePerformanceIndex={currentSPI}
                      compactHeading
                      hideDialogIndicator
                      percentComplete={percentCompleteValue}
                      baselineCount={hasScheduleBaseline && hasBudgetBaseline ? 2 : hasScheduleBaseline || hasBudgetBaseline ? 1 : 0}
                    />
                  </div>
                  <Card
                    className={`rounded-2xl border border-border/60 bg-card/80 shadow-sm cursor-pointer transition hover:border-primary/40 border-l-4 ${percentCompleteMeta.accent} h-full flex flex-col`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setIsPercentCompleteDialogOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setIsPercentCompleteDialogOpen(true);
                      }
                    }}
                  >
                  <CardHeader className="space-y-1 pb-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                          Work Progress
                        </CardDescription>
                        <CardTitle className="text-lg text-foreground">Percent Complete</CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                    <CardContent className="space-y-3 text-sm pt-0 flex-1 flex flex-col">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-3xl font-semibold text-foreground">
                            {hasBudgetBaseline ? `${percentCompleteValue}%` : "—"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {hasBudgetBaseline ? `Based on ${formatCurrency(currentApprovedBudget)} BAC` : "Set BAC to enable"}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-medium rounded-full px-2 py-0.5 border-none bg-muted/50 ${percentCompleteMeta.color}`}
                        >
                          {percentCompleteMeta.emphasis}
                        </Badge>
                      </div>
                      <div className="relative pt-2">
                        <span className="absolute -top-4 right-0 text-[11px] font-semibold text-muted-foreground">
                          {hasBudgetBaseline ? `${percentCompleteValue}% complete` : "No baseline"}
                        </span>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${percentCompleteMeta.barColor}`}
                            style={{ width: hasBudgetBaseline ? `${percentCompleteValue}%` : "0%" }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-muted-foreground mt-1">
                          <span>Plan today {hasScheduleBaseline ? `${planTodayPercent}% (PV/BAC)` : "Data pending"}</span>
                        </div>
                      </div>
                      <div className={`flex items-center gap-2 text-[11px] leading-tight ${percentCompleteMeta.color} mt-auto`}>
                        <Gauge className="h-3.5 w-3.5" />
                        <span>{percentCompleteMessage}</span>
                      </div>
                    </CardContent>
                  </Card>
                  <Card
                    className={`rounded-2xl border border-border/60 bg-card/80 shadow-sm cursor-pointer transition hover:border-primary/40 border-l-4 ${budgetUsageMeta.accent} h-full flex flex-col`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setIsBudgetUsageDialogOpen(true)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setIsBudgetUsageDialogOpen(true);
                      }
                    }}
                  >
                  <CardHeader className="space-y-1 pb-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                          Spend Tracking
                        </CardDescription>
                        <CardTitle className="text-lg text-foreground">Budget Usage</CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                    <CardContent className="space-y-3 text-sm pt-0 flex-1 flex flex-col">
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-3xl font-semibold text-foreground">
                            {hasBudgetBaseline ? `${budgetUtilizationValue}%` : "—"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {hasBudgetBaseline ? `${formatCurrency(actualCostToDate)} spent` : "Set BAC to enable"}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-medium rounded-full px-2 py-0.5 border-none bg-muted/50 ${budgetUsageMeta.color}`}
                        >
                          {budgetUsageMeta.emphasis}
                        </Badge>
                      </div>
                      <div className="relative pt-2">
                        <span className="absolute -top-4 right-0 text-[11px] font-semibold text-muted-foreground">
                          {hasBudgetBaseline ? `${budgetUtilizationValue}% used` : "No baseline"}
                        </span>
                        <div className="h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${budgetUsageMeta.barColor}`}
                            style={{ width: hasBudgetBaseline ? `${Math.min(100, budgetUtilizationValue)}%` : "0%" }}
                          />
                        </div>
                        <div className="flex items-center justify-start text-[10px] text-muted-foreground mt-1">
                          <span>Spend {formatCurrency(actualCostToDate)}</span>
                        </div>
                      </div>
                      <div className={`flex items-center gap-2 text-[11px] leading-tight ${budgetUsageMeta.color} mt-auto`}>
                        <CircleDollarSign className="h-3.5 w-3.5" />
                        <span>{budgetUsageMessage}</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                <div className="grid gap-4 md:grid-cols-1 xl:grid-cols-3 items-stretch">
                  <Card
                    className={`rounded-2xl border border-border/60 bg-card/80 shadow-sm cursor-pointer transition hover:border-primary/40 border-l-4 ${evSnapshotMeta.accent} h-full flex flex-col`}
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
                    <CardContent className="space-y-2 text-sm pt-0 flex-1 flex flex-col">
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
                        } mt-auto`}
                      >
                        <TrendingUp className="h-3.5 w-3.5" />
                        <span>{evSnapshotMessage}</span>
                      </div>
                    </CardContent>
                  </Card>
                  <Card
                    className={`rounded-2xl border border-border/60 bg-card/80 shadow-sm cursor-pointer transition hover:border-primary/40 ${
                      pvVsAcOverrun ? "border-l-4 border-l-rose-500" : "border-l-4 border-l-emerald-500"
                    } h-full flex flex-col`}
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
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                          PV vs AC
                        </CardDescription>
                        <CardTitle className="text-lg text-foreground">Budget Pace Monitor</CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                    <CardContent className="space-y-3 text-sm pt-0 flex-1 flex flex-col">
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
                            className={`h-full rounded-full ${pvVsAcOverrun ? "bg-rose-500" : "bg-emerald-500"}`}
                            style={{ width: `${pvVsAcProgress}%` }}
                          />
                        </div>
                      </div>
                      <div className={`flex items-center gap-2 text-[11px] leading-tight whitespace-nowrap ${pvVsAcOverrun ? "text-rose-500" : "text-emerald-500"} mt-auto`}>
                        <TrendingUp className="h-3.5 w-3.5" />
                        <span>{pvVsAcMessage}</span>
                      </div>
                    </CardContent>
                  </Card>
                  <Card 
                    className="rounded-2xl border border-border/60 bg-card/80 shadow-sm h-full flex flex-col cursor-pointer transition-all hover:border-primary/40 hover:shadow-md"
                    onClick={() => setIsChangeOrderDialogOpen(true)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setIsChangeOrderDialogOpen(true);
                      }
                    }}
                  >
                    <CardHeader className="space-y-1 pb-1">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                            Change Order Impact
                          </CardDescription>
                          <CardTitle className="text-lg text-foreground">CO Exposure</CardTitle>
                        </div>
                        <Badge variant="outline" className="text-[10px] font-semibold rounded-full px-2 py-0.5">
                          {changeOrderBadgeText}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm pt-0 flex-1 flex flex-col">
                      {changeOrderInsights.pendingCount > 0 ? (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span>Pending COs</span>
                            <span className="text-base font-semibold text-foreground">
                              {formatCurrency(pendingChangeOrdersValue)}
                            </span>
                          </div>
                          <div className="space-y-1 text-[11px] text-muted-foreground">
                            <div className="flex items-center justify-between">
                              <span>BAC → BAC′</span>
                              <span className="font-semibold text-foreground">
                                {formatCurrency(currentApprovedBudget)} → {formatCurrency(bacWithPending)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span>EAC → EAC′</span>
                              <span className="font-semibold text-foreground">
                                {formatCurrency(estimateAtCompletionValue)} → {formatCurrency(eacWithPending)}
                              </span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col gap-3 flex-1 justify-center text-center py-2">
                          <div className="text-sm text-muted-foreground">
                            {changeOrders.length === 0 ? "No change orders logged." : "No pending change orders."}
                          </div>
                          <div className="space-y-1 text-[11px] text-muted-foreground opacity-80">
                             <div className="flex items-center justify-between">
                              <span>Current BAC</span>
                              <span className="font-semibold text-foreground">{formatCurrency(currentApprovedBudget)}</span>
                            </div>
                             <div className="flex items-center justify-between">
                              <span>Current EAC</span>
                              <span className="font-semibold text-foreground">{formatCurrency(estimateAtCompletionValue)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                      {(changeOrderInsights.pendingCount + changeOrderInsights.approvedCount + changeOrderInsights.rejectedCount) > 0 && (
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-2 border-t border-border/50">
                          <span>
                            {changeOrderInsights.pendingCount} pending • {changeOrderInsights.approvedCount} approved • {changeOrderInsights.rejectedCount} rejected
                          </span>
                          {changeOrderInsights.creditTotal > 0 && (
                            <span className="font-semibold text-foreground">
                              Credits {formatCurrency(changeOrderInsights.creditTotal)}
                            </span>
                          )}
                        </div>
                      )}
                      <div className={`flex items-center gap-2 text-[11px] leading-tight ${changeOrderImpactTone} mt-auto`}>
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>{changeOrderNarrative}</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                <ReadinessBoard
                  tasks={tasks}
                  onInspectTask={openTaskDetail}
                />
                <SubcontractorScorecard tasks={tasks} />
              </div>
              <aside className="space-y-4 lg:space-y-6 xl:sticky xl:top-24">
                <Card className="rounded-2xl border border-border/60 bg-card/80 shadow-sm">
                  <CardHeader className="pb-3 space-y-1">
                    <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                      Activity Pulse
                    </CardDescription>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-lg text-foreground">
                        {taskPulse.title}
                      </CardTitle>
                      <div
                        className={`min-w-[96px] rounded-xl border px-2.5 py-1.5 ${
                          taskPulse.mode === "at-risk"
                            ? "border-rose-200 bg-rose-50/90 text-rose-700"
                            : taskPulse.mode === "upcoming"
                              ? "border-sky-200 bg-sky-50/90 text-sky-700"
                              : "border-border/70 bg-muted/50 text-muted-foreground"
                        }`}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <span
                            className={`inline-flex h-4 w-4 items-center justify-center rounded-full ${
                              taskPulse.mode === "at-risk"
                                ? "bg-rose-100 text-rose-600"
                                : taskPulse.mode === "upcoming"
                                  ? "bg-sky-100 text-sky-600"
                                  : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {taskPulse.mode === "at-risk" ? (
                              <AlertTriangle className="h-2.5 w-2.5" />
                            ) : (
                              <Calendar className="h-2.5 w-2.5" />
                            )}
                          </span>
                          <div className="text-right">
                            <div className="text-base leading-none font-semibold tabular-nums text-foreground">
                              {taskPulse.kpiCount}
                            </div>
                            <div className="mt-0.5 text-[9px] leading-tight uppercase tracking-wide whitespace-nowrap">
                              {taskPulse.kpiLabel}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {taskPulse.subtitle}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {taskPulse.rows.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-sm text-muted-foreground">
                        All active activities are pacing as expected.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {taskPulse.rows.map((entry) => (
                          <div
                            key={entry.task.id ?? entry.task.name}
                            className="rounded-xl border border-border/70 bg-card/90 p-3.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-foreground line-clamp-1">{entry.task.name}</p>
                                <p className="text-[12px] text-muted-foreground">
                                  {entry.daysRemaining < 0
                                    ? `${Math.abs(entry.daysRemaining)}d overdue`
                                    : entry.daysRemaining === 0
                                    ? "Due today"
                                    : `Due in ${entry.daysRemaining}d`}{" "}
                                  • {formatDate(entry.dueDate)}
                                </p>
                              </div>
                              <Badge className={`text-[11px] font-medium capitalize ${getTaskStatusBadgeClass(entry.status)}`}>
                                {entry.status.replace("-", " ")}
                              </Badge>
                            </div>
                            <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                              <span>Progress</span>
                              <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-muted">
                                <div
                                  className={`h-full rounded-full ${getTaskStatusBarClass(entry.status)}`}
                                  style={{ width: `${Math.min(100, Math.max(0, entry.progress))}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-muted-foreground">{Math.round(entry.progress)}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-6 py-3 text-sm">
                    <span className="text-xs text-muted-foreground">
                      Showing {taskPulse.rows.length} of {taskPulse.total} activities
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1 text-sm"
                      onClick={() =>
                        handleGoToPlanTasks(
                          taskPulse.mode === "at-risk"
                            ? "at-risk"
                            : taskPulse.mode === "upcoming"
                              ? "scheduled"
                              : "all"
                        )
                      }
                    >
                      View Schedule
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </Card>
              </aside>
            </div>
          </div>
      </main>

      <ChangeOrderDialog
        open={isChangeOrderDialogOpen}
        onOpenChange={setIsChangeOrderDialogOpen}
        changeOrders={changeOrders}
        budgetAtCompletion={currentApprovedBudget}
        estimateAtCompletion={estimateAtCompletionValue}
        tasks={tasks}
      />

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
                      <BudgetPaceVirtualizedList
                        tasks={budgetPaceTaskBreakdown}
                        renderRow={(task) => (
                          <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                                  <span className="truncate">
                                    {task.status ?? "Scheduled"} • Schedule {task.timeProgress.toFixed(1)}% • Work{" "}
                                    {task.workProgress.toFixed(1)}%
                                  </span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button
                                          type="button"
                                          aria-label="How this is calculated"
                                          className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                        >
                                          <Info className="h-3.5 w-3.5" />
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                        <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                        <p>Schedule %: {task.timeProgress.toFixed(1)}% (elapsed start→end).</p>
                                        <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                        <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * (task.timeProgress / 100))} = Est. Budget × Schedule %.</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </p>
                              </div>
                              <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                                {formatCurrency(task.pvContribution)}
                              </p>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}% time elapsed
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Work {task.workProgress.toFixed(1)}% · Schedule {task.timeProgress.toFixed(1)}% · PV = {formatCurrency(task.pvContribution ?? task.estimatedCost * (task.timeProgress / 100))} (Est. Budget {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}%)
                            </p>
                          </div>
                        )}
                      />
                      <p className="text-sm font-semibold text-foreground">
                        Total PV (Σ activities) = {formatCurrency(totalPVFromTasks || plannedValue)}
                      </p>
                    </div>
                  )}
                  {stat.key === "ev" && (
                    <div className="space-y-2 pt-3">
                      <BudgetPaceVirtualizedList
                        tasks={budgetPaceTaskBreakdown}
                        renderRow={(task) => (
                          <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                                  <span className="truncate">
                                    {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                                  </span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button
                                          type="button"
                                          aria-label="How this is calculated"
                                          className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                        >
                                          <Info className="h-3.5 w-3.5" />
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                        <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                        <p>Schedule %: {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% (elapsed).</p>
                                        <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                        <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))}.</p>
                                        <p>EV: {formatCurrency(task.evContribution)} = Est. Budget × Work %.</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </p>
                              </div>
                              <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                                {formatCurrency(task.evContribution)}
                              </p>
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-xs text-muted-foreground">
                                {formatCurrency(task.estimatedCost)} × {task.workProgress.toFixed(1)}% complete
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Work {task.workProgress.toFixed(1)}% · Schedule {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% · EV = {formatCurrency(task.evContribution)} (Est. Budget {formatCurrency(task.estimatedCost)} × {task.workProgress.toFixed(1)}%) · PV = {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))}
                              </p>
                            </div>
                          </div>
                        )}
                      />
                      <p className="text-sm font-semibold text-foreground">
                        Total EV (Σ activities) = {formatCurrency(totalEVFromTasks || earnedValueValue)}
                      </p>
                    </div>
                  )}
                  {stat.key === "ac" && (
                    <div className="space-y-2 pt-3">
                      <BudgetPaceVirtualizedList
                        tasks={budgetPaceTaskBreakdown}
                        renderRow={(task) => (
                          <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                                <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                                  <span className="truncate">
                                    {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                                  </span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button
                                          type="button"
                                          aria-label="How this is calculated"
                                          className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                        >
                                          <Info className="h-3.5 w-3.5" />
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                        <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                        <p>Schedule %: {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% (elapsed).</p>
                                        <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                        <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))}.</p>
                                        <p>AC: {formatCurrency(task.actualCost)} (reported cost).</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </p>
                              </div>
                              <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                                {formatCurrency(task.actualCost)}
                              </p>
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-xs text-muted-foreground">
                                Logged spend (labor, materials, COs) = {formatCurrency(task.actualCost)}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Work {task.workProgress.toFixed(1)}% · Schedule {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% · PV = {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))} · AC = {formatCurrency(task.actualCost)}
                              </p>
                            </div>
                          </div>
                        )}
                      />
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
                        <BudgetPaceVirtualizedList
                          tasks={budgetPaceTaskBreakdown}
                          renderRow={(task) => (
                            <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                                    <span className="truncate">
                                      {task.status ?? "Scheduled"} • Schedule {task.timeProgress.toFixed(1)}% • Work {task.workProgress.toFixed(1)}%
                                    </span>
                                    <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <button
                                          type="button"
                                          aria-label="How this is calculated"
                                          className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                        >
                                          <Info className="h-3.5 w-3.5" />
                                        </button>
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                        <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                        <p>Schedule %: {task.timeProgress.toFixed(1)}% (elapsed start→end).</p>
                                        <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                        <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * (task.timeProgress / 100))} = Est. Budget × Schedule %.</p>
                                      </TooltipContent>
                                    </Tooltip>
                                    </TooltipProvider>
                                  </p>
                                </div>
                                <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                                  {formatCurrency(task.pvContribution)}
                                </p>
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}% time elapsed
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Work {task.workProgress.toFixed(1)}% · Schedule {task.timeProgress.toFixed(1)}% · PV = {formatCurrency(task.pvContribution ?? task.estimatedCost * (task.timeProgress / 100))} (Est. Budget {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}%)
                              </p>
                            </div>
                          )}
                          minHeight={200}
                        />
                        <p className="text-sm font-semibold text-foreground">
                          Total PV (Σ activities) = {formatCurrency(totalPVFromTasks || plannedValue)}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 pt-2">
                        <BudgetPaceVirtualizedList
                          tasks={budgetPaceTaskBreakdown}
                          renderRow={(task) => (
                            <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                                    <span className="truncate">
                                      {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                                    </span>
                                    <TooltipProvider>
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <button
                                            type="button"
                                            aria-label="How this is calculated"
                                            className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                          >
                                            <Info className="h-3.5 w-3.5" />
                                          </button>
                                        </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                        <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                        <p>Schedule %: {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% (elapsed).</p>
                                        <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                        <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))}.</p>
                                        <p>AC: {formatCurrency(task.actualCost)} (reported cost).</p>
                                      </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                  </p>
                                </div>
                                <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                                  {formatCurrency(task.actualCost)}
                                </p>
                              </div>
                            <div className="space-y-0.5">
                              <p className="text-xs text-muted-foreground">
                                Logged spend (labor, materials, COs) = {formatCurrency(task.actualCost)}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Work {task.workProgress.toFixed(1)}% · Schedule {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% · PV = {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))} · AC = {formatCurrency(task.actualCost)}
                              </p>
                            </div>
                            </div>
                          )}
                          minHeight={200}
                        />
                        <p className="text-sm font-semibold text-foreground">
                          Total AC (Σ activities) = {formatCurrency(totalACFromTasks || actualCostValue)}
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

      <Dialog
        open={isPercentCompleteDialogOpen}
        onOpenChange={setIsPercentCompleteDialogOpen}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Percent Complete</DialogTitle>
            <DialogDescription>
              Earned value progress compared to the total authorized budget.
            </DialogDescription>
          </DialogHeader>
          <Alert className="bg-muted/40 border border-border/60">
            <AlertDescription className={`text-sm ${percentCompleteMeta.color}`}>
              {percentCompleteMessage}
            </AlertDescription>
          </Alert>
          <div className="rounded-2xl border border-muted bg-background/80 p-3 space-y-1">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Plain language</p>
            <p className="text-sm text-muted-foreground">
              {percentCompletePlainEnglish}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {percentCompleteDialogStats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-border/60 bg-card/70 p-3 space-y-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                <p className="text-base font-semibold text-foreground">{stat.value}</p>
                {stat.description && (
                  <p className="text-[11px] text-muted-foreground">{stat.description}</p>
                )}
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Work complete</p>
            <p className="text-3xl font-semibold text-foreground">
              {hasBudgetBaseline ? `${percentCompleteValue}%` : "Baseline not set"}
            </p>
            <p className="text-sm text-muted-foreground">
              {hasBudgetBaseline
                ? `Calculated from BAC ${formatCurrency(currentApprovedBudget)} and earned value ${formatCurrency(earnedValueValue)}.`
                : "Add a BAC to unlock this metric."}
            </p>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                        <span>Plan today {hasScheduleBaseline ? `${planTodayPercent}% (PV/BAC)` : "Data pending"}</span>
                <span>Gap vs schedule</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full ${percentCompleteMeta.barColor}`}
                  style={{ width: hasBudgetBaseline ? `${percentCompleteValue}%` : "0%" }}
                />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-muted bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">How to read it</p>
            <p className="text-sm text-muted-foreground">
              Percent complete converts earned value into a schedule-ready percentage so you can see if work is pacing with the baseline.
            </p>
          </div>
          <div className="rounded-2xl border border-muted bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Formula</p>
            <p className="text-sm font-semibold text-foreground">Percent Complete = (Earned Value ÷ BAC) × 100</p>
          </div>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="percent-complete-steps">
              <AccordionTrigger className="text-sm text-muted-foreground hover:no-underline">
                Show calculation steps
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 text-sm text-muted-foreground">
                <p>1. Total earned value (Σ activity budget × % complete) = {formatCurrency(totalEVFromTasks || earnedValueValue)}.</p>
                  <p>
                    2. Current Approved Budget (BAC) ={" "}
                    {hasBudgetBaseline ? formatCurrency(currentApprovedBudget) : "Baseline not set"}
                    {changeOrderInsights.approvedCount > 0 && hasBudgetBaseline
                      ? ` (original ${formatCurrency(actualProjectBudget)} + ${changeOrderInsights.approvedCount} CO${changeOrderInsights.approvedCount > 1 ? 's' : ''})`
                      : ''}.
                  </p>
                  <p>
                    3. Percent Complete = (
                    {formatCurrency(totalEVFromTasks || earnedValueValue)} ÷{" "}
                    {hasBudgetBaseline ? formatCurrency(currentApprovedBudget) : "BAC"}
                    ) × 100 = {hasBudgetBaseline ? `${percentCompleteValue}%` : "N/A"}.
                  </p>
                </div>
                <div className="space-y-2 pt-3">
                  <BudgetPaceVirtualizedList
                    tasks={budgetPaceTaskBreakdown}
                    renderRow={(task) => (
                      <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                              <span className="truncate">
                                {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                              </span>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label="How this is calculated"
                                      className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                    >
                                      <Info className="h-3.5 w-3.5" />
                                    </button>
                                  </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                      <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                      <p>Schedule %: {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% (elapsed).</p>
                                      <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                      <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))}.</p>
                                      <p>EV: {formatCurrency(task.evContribution)} = Est. Budget × Work %.</p>
                                      <p>AC: {formatCurrency(task.actualCost)} (reported cost).</p>
                                    </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </p>
                          </div>
                          <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                            {formatCurrency(task.evContribution)}
                          </p>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(task.estimatedCost)} × {task.workProgress.toFixed(1)}% complete
                        </p>
                      </div>
                    )}
                    minHeight={200}
                  />
                  <p className="text-sm font-semibold text-foreground">
                    Σ EV = {formatCurrency(totalEVFromTasks || earnedValueValue)}
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isBudgetUsageDialogOpen}
        onOpenChange={setIsBudgetUsageDialogOpen}
      >
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Budget Usage</DialogTitle>
            <DialogDescription>
              Real-time view of spend versus the authorized budget.
            </DialogDescription>
          </DialogHeader>
          <Alert className="bg-muted/40 border border-border/60">
            <AlertDescription className={`text-sm ${budgetUsageMeta.color}`}>
              {budgetUsageMessage}
            </AlertDescription>
          </Alert>
          <div className="rounded-2xl border border-muted bg-background/80 p-3 space-y-1">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Plain language</p>
            <p className="text-sm text-muted-foreground">
              {budgetUsagePlainEnglish}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {budgetUsageDialogStats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-border/60 bg-card/70 p-3 space-y-1">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                <p className="text-base font-semibold text-foreground">{stat.value}</p>
                {stat.description && (
                  <p className="text-[11px] text-muted-foreground">{stat.description}</p>
                )}
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Budget burn</p>
            <p className="text-3xl font-semibold text-foreground">
              {hasBudgetBaseline ? `${budgetUtilizationValue}%` : "Baseline not set"}
            </p>
            <p className="text-sm text-muted-foreground">
              {hasBudgetBaseline
                ? `${formatCurrency(actualCostToDate)} of ${formatCurrency(currentApprovedBudget)} BAC spent to date.`
                : "Add a BAC to unlock budget usage."}
            </p>
            <div className="relative pt-2">
              <span className="absolute -top-4 right-0 text-[11px] font-semibold text-muted-foreground">
                {budgetUsageVarianceLabel}
              </span>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full ${budgetUsageMeta.barColor}`}
                  style={{ width: hasBudgetBaseline ? `${Math.min(100, budgetUtilizationValue)}%` : "0%" }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-1">
                <span>Spend {formatCurrency(actualCostToDate)}</span>
                <span>{hasBudgetBaseline ? formatCurrency(currentApprovedBudget) : "No baseline"} BAC</span>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-muted bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">How to read it</p>
            <p className="text-sm text-muted-foreground">
              The gauge compares money spent to work earned so you can see if cash burn is pacing with progress.
            </p>
          </div>
          <div className="rounded-2xl border border-muted bg-background/80 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Formula</p>
            <p className="text-sm font-semibold text-foreground">Budget Usage = (Actual Spend ÷ BAC) × 100</p>
          </div>
          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="budget-usage-steps">
              <AccordionTrigger className="text-sm text-muted-foreground hover:no-underline">
                Show calculation steps
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-3 text-sm text-muted-foreground">
                  <p>1. Sum activity-level actual cost entries = {formatCurrency(totalACFromTasks || actualCostToDate)}.</p>
                  <p>
                    2. Current Approved Budget (BAC) = {hasBudgetBaseline ? formatCurrency(currentApprovedBudget) : "Baseline not set"}
                    {changeOrderInsights.approvedCount > 0 && hasBudgetBaseline
                      ? ` (original ${formatCurrency(actualProjectBudget)} + ${changeOrderInsights.approvedCount} CO${changeOrderInsights.approvedCount > 1 ? 's' : ''})`
                      : ''}.
                  </p>
                  <p>
                    3. Budget Usage = (
                    {formatCurrency(totalACFromTasks || actualCostToDate)} ÷{" "}
                    {hasBudgetBaseline ? formatCurrency(currentApprovedBudget) : "BAC"}
                    ) × 100 = {hasBudgetBaseline ? `${budgetUtilizationValue}%` : "N/A"}.
                  </p>
                </div>
                <div className="space-y-2 pt-3">
                  <BudgetPaceVirtualizedList
                    tasks={budgetPaceTaskBreakdown}
                    renderRow={(task) => (
                      <div className="rounded-xl border border-border/40 bg-card/60 p-3 h-full overflow-hidden">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-foreground truncate">{task.name || "Untitled Activity"}</p>
                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
                              <span className="truncate">
                                {task.status ?? "Scheduled"} • Work {task.workProgress.toFixed(1)}%
                              </span>
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button
                                      type="button"
                                      aria-label="How this is calculated"
                                      className="text-muted-foreground hover:text-foreground transition-colors shrink-0"
                                    >
                                      <Info className="h-3.5 w-3.5" />
                                    </button>
                                  </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                                      <p>Work %: {task.workProgress.toFixed(1)}% (task progress).</p>
                                      <p>Schedule %: {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% (elapsed).</p>
                                      <p>Est. Budget: {formatCurrency(task.estimatedCost)}.</p>
                                      <p>PV: {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))}.</p>
                                      <p>AC: {formatCurrency(task.actualCost)} (reported cost).</p>
                                    </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            </p>
                          </div>
                          <p className="text-sm font-semibold text-foreground whitespace-nowrap shrink-0">
                            {formatCurrency(task.actualCost)}
                          </p>
                        </div>
                          <div className="space-y-0.5">
                            <p className="text-xs text-muted-foreground">
                              Logged spend = {formatCurrency(task.actualCost)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              Work {task.workProgress.toFixed(1)}% · Schedule {typeof task.timeProgress === "number" ? task.timeProgress.toFixed(1) : "0.0"}% · PV = {formatCurrency(task.pvContribution ?? task.estimatedCost * ((task.timeProgress ?? 0) / 100))} · AC = {formatCurrency(task.actualCost)}
                            </p>
                          </div>
                      </div>
                    )}
                    minHeight={200}
                  />
                  <p className="text-sm font-semibold text-foreground">
                    Σ Actual spend = {formatCurrency(totalACFromTasks || actualCostToDate)}
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </DialogContent>
      </Dialog>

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
      <RiskAlertsDrawer
        tasks={tasks}
        projectEndDate={project?.endDate ?? new Date()}
        open={showRiskAlertsDrawer}
        onOpenChange={setShowRiskAlertsDrawer}
        projectBudget={totalBudgetValue}
      />

      {FEATURE_FLAGS.AI_UI && (
        <>
          <AIAnalysisDialog
            open={showAIDialog}
            onOpenChange={setShowAIDialog}
            title="Insights Dashboard Analysis"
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
                  Insights Assistant Chat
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
      <div id="tour-ai-analysis">
        {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setShowAIDialog(true)} />}
      </div>
    </div>
  );
}

const BUDGET_PACE_ROW_HEIGHT = 64;

type BudgetPaceListData = {
  tasks: BudgetPaceTask[];
  renderRow: (task: BudgetPaceTask) => ReactNode;
};

type BudgetPaceVirtualizedListProps = {
  tasks: BudgetPaceTask[];
  renderRow: (task: BudgetPaceTask) => ReactNode;
  minHeight?: number;
  maxHeight?: number;
};

type VirtualizedRowProps = {
  index: number;
  style: React.CSSProperties;
  data: BudgetPaceListData;
};

const BudgetPaceVirtualizedRow = ({ index, style, data }: VirtualizedRowProps) => (
  <div style={style} className="px-0.5 py-1">
    {data.renderRow(data.tasks[index])}
  </div>
);

function BudgetPaceVirtualizedList({
  tasks,
  renderRow,
  minHeight = 240,
  maxHeight = 480,
}: BudgetPaceVirtualizedListProps) {
  if (!tasks || tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 p-4 text-center text-sm text-muted-foreground">
        No tasks available.
      </div>
    );
  }

  const minAllowedHeight = Math.max(BUDGET_PACE_ROW_HEIGHT, minHeight);
  const totalHeight = tasks.length * BUDGET_PACE_ROW_HEIGHT;
  const computedHeight = Math.min(Math.max(totalHeight, minAllowedHeight), maxHeight);

  return (
    <div className="w-full" style={{ height: computedHeight }}>
      <AutoSizer>
        {({ height, width }) => (
          <FixedSizeList<BudgetPaceListData>
            height={height}
            width={width}
            itemCount={tasks.length}
            itemSize={BUDGET_PACE_ROW_HEIGHT}
            itemData={{ tasks, renderRow }}
            itemKey={(index: number, data: BudgetPaceListData) =>
              data.tasks[index]?.id ?? index
            }
          >
            {BudgetPaceVirtualizedRow}
          </FixedSizeList>
        )}
      </AutoSizer>
    </div>
  );
}
