/**
 * Main Schedule View controller handling routing, inline editing, risk analytics, and Gantt state.
 *
 * Note: High complexity due to shared state requirements between the Gantt chart, Task List, and Risk Level modules.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useParams, Link } from "wouter";

import { useQuery } from "@tanstack/react-query";

import { Project, Task } from "@shared/schema";



import Navigation from "@/components/navigation";
import { ProjectSidebar } from "@/components/project-sidebar";
import NivelLogo from "@/components/nivel-logo";
import { ScheduleSkeleton } from "@/components/skeletons";
import { EmptyState } from "@/components/ui/empty-state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardDescription, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useToast } from "@/hooks/use-toast";
import { TaskListEfficient } from "@/components/task-list-efficient";
import { RiskAlertsDrawer } from "@/components/risk-alerts-drawer";
import { TaskDetailDrawerV2 } from "@/components/task-detail-drawer-v2";
import { AddTaskDialog } from "@/components/add-task-dialog";
import { ProgressUpdateDialog } from "@/components/progress-update-dialog";
import { ExpenseLogDialog } from "@/components/expense-log-dialog";
import { SyncConflictDialog } from "@/components/sync-conflict-dialog";

import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useUpdateTaskBudget, useUpdateTaskCost } from "@/lib/server-data";
import { useProjectStore } from "@/stores/projectStore";
import { useTaskFilter } from "@/lib/ui-state";
import { getTaskStatus, isOverdueTask, isUpcomingTask } from "@/lib/task-status";
import { formatDate } from "@/lib/date-utils";
import { format } from "date-fns";
import { formatCurrency } from "@/lib/earned-value";
import { calculateCPM } from "@/lib/cpm-calculations";
import { resolveCPMRequiredFinishDate } from "@/lib/cpm-deadline";
import { toNumber, formatUserDisplay } from "@/lib/utils";
import { computeAtRiskTasks, summarizeRiskCounts } from "@/lib/task-risk";
import { FEATURE_FLAGS, FILTER_TYPES, VIEW_MODES, STORAGE_KEYS } from "@/lib/constants";
import { buildTaskDrawerData, type TaskDrawerData } from "./schedule/utils/task-drawer";
import { useUser } from "@/contexts/user-context";

import ProgressView from "./schedule/views/ProgressView";
import SplitView from "./schedule/views/SplitView";
import CalendarView from "./schedule/views/CalendarView";

import {
  Calendar,
  CalendarDays,
  Clock,
  DollarSign,
  BarChart3,
  CheckCircle2,
  ArrowRight,
  Activity,
  HeartPulse,
  ClipboardList,
  Lightbulb,
  MessageCircle,
  GitBranch,
  RefreshCw,
  Gauge,
  Shield,
  ChevronRight,
  AlertTriangle,
  CalendarX2,
  ShieldCheck,
} from "lucide-react";
import { getStoredProjectId, saveProjectId } from "@/lib/project-validation";



type ScheduleView = typeof VIEW_MODES[keyof typeof VIEW_MODES];



type InlineEditableParser<T> = (raw: string) => T | null;
type InlineEditableCommitResult = { warning?: string } | void;
type InlineEditableCommit<T> = (nextValue: T) => Promise<InlineEditableCommitResult> | InlineEditableCommitResult;

interface InlineEditableProps<T> {
  value: T;
  onCommit: InlineEditableCommit<T>;
  format: (value: T) => string;
  parse: InlineEditableParser<T>;
  className?: string;
  ariaLabel: string;
  placeholder?: string;
  onValidationError?: (message: string) => void;
  onValidationWarning?: (message: string) => void;
  invalidMessage?: string;
}

function InlineEditable<T>({
  value,
  onCommit,
  format,
  parse,
  className,
  ariaLabel,
  placeholder,
  onValidationError,
  onValidationWarning,
  invalidMessage,
}: InlineEditableProps<T>) {
  const ref = useRef<HTMLSpanElement>(null);
  const [isEditable, setIsEditable] = useState(false);
  const displayValue = format(value) || placeholder || "";
  const lastDisplayRef = useRef(displayValue);

  useEffect(() => {
    lastDisplayRef.current = displayValue;
    if (ref.current && document.activeElement !== ref.current) {
      ref.current.textContent = displayValue;
    }
  }, [displayValue]);

  const revert = useCallback(() => {
    if (ref.current) {
      ref.current.textContent = lastDisplayRef.current;
    }
  }, []);

  const commit = useCallback(async () => {
    const raw = ref.current?.textContent ?? "";
    const parsed = parse(raw);
    if (parsed === null) {
      onValidationError?.(invalidMessage ?? "Please enter a valid value.");
      revert();
      return;
    }

    try {
      const result = await onCommit(parsed);
      if (result && typeof result === "object" && "warning" in result && result.warning) {
        onValidationWarning?.(result.warning);
      }
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : "Unable to save change.";
      onValidationError?.(message);
      revert();
    }
  }, [onCommit, parse, revert, onValidationError, invalidMessage, onValidationWarning]);

  return (
    <span
      ref={ref}
      role="textbox"
      tabIndex={0}
      aria-label={ariaLabel}
      contentEditable={isEditable}
      suppressContentEditableWarning
      spellCheck={false}
      className={`${className ?? ""} cursor-text hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded px-1 -mx-1 focus:outline-none focus:ring-1 focus:ring-blue-400 focus:bg-blue-50 dark:focus:bg-blue-900/20 transition-all`}
      onMouseEnter={() => setIsEditable(true)}
      onMouseLeave={() => {
        if (document.activeElement === ref.current) {
          return;
        }
        setIsEditable(false);
      }}
      onFocus={() => setIsEditable(true)}
      onBlur={async () => {
        await commit();
        setIsEditable(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          ref.current?.blur();
        }
        if (event.key === "Escape") {
          event.preventDefault();
          revert();
          ref.current?.blur();
        }
      }}
    >
      {displayValue}
    </span>
  );
}

const parseCurrencyInput = (value: string): number | null => {
  if (!value) return null;
  const cleaned = value.replace(/[$,\s]/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatCurrencyString = (value: number): string => {
  if (!Number.isFinite(value)) {
    return "0";
  }
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(2);
};

const isSameDateValue = (a?: string | Date | null, b?: string | Date | null) => {
  if (!a && !b) return true;
  if (!a || !b) return false;
  const dateA = new Date(a);
  const dateB = new Date(b);
  if (Number.isNaN(dateA.getTime()) || Number.isNaN(dateB.getTime())) {
    return false;
  }
  return dateA.toISOString() === dateB.toISOString();
};


const coerceIsoDate = (value: string | Date): string => {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
};

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

const TASK_FILTER_OPTIONS = [
  { value: "all", label: "All activities" },
  { value: "active", label: "In progress" },
  { value: "at-risk", label: "At Risk" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
] as const;

type TaskFilterValue = (typeof TASK_FILTER_OPTIONS)[number]["value"];

export default function Schedule() {

  const params = useParams();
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

  const showValidationError = useCallback(
    (message: string) => {
      toast({
        title: "Invalid entry",
        description: message,
        variant: "destructive",
      });
    },
    [toast]
  );

  const showValidationWarning = useCallback(
    (message: string) => {
      toast({
        title: "Check this update",
        description: message,
      });
    },
    [toast]
  );

  const routeProjectId = params.id ? toNumber(params.id, Number.NaN) : Number.NaN;
  const storedProjectId = getStoredProjectId(Number.NaN);

  const [selectedProjectId, setSelectedProjectId] = useState<number>(() =>
    Number.isFinite(routeProjectId) ? routeProjectId : storedProjectId
  );

  useEffect(() => {
    if (Number.isFinite(selectedProjectId) && selectedProjectId > 0) {
      saveProjectId(selectedProjectId);
    }
  }, [selectedProjectId, saveProjectId]);
  // Milestone drawer state (keeping for statusToken calculation and other views)
  const [selectedMilestone, setSelectedMilestone] = useState<TaskDrawerData | null>(null);
  const [milestoneDrawerOpen, setMilestoneDrawerOpen] = useState(false);
  
  // Task drawer state (for TaskDetailDrawer - used in task tab)
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);
  
  // Add task dialog state
  const [addTaskDialogOpen, setAddTaskDialogOpen] = useState(false);
  
  // Progress update dialog state
  const [progressUpdateDialogOpen, setProgressUpdateDialogOpen] = useState(false);
  
  // Expense log dialog state
  const [expenseLogDialogOpen, setExpenseLogDialogOpen] = useState(false);
  const [budgetAdjustmentDraft, setBudgetAdjustmentDraft] = useState(0);
  const [expenseAdjustmentDraft, setExpenseAdjustmentDraft] = useState(0);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const selectedMilestoneLastUpdatedBy = selectedMilestone
    ? formatUserDisplay(
        selectedMilestone.lastModifiedByName ? { id: selectedMilestone.lastModifiedById, name: selectedMilestone.lastModifiedByName } : null,
        selectedMilestone.lastModifiedById ?? null,
        null
      )
    : null;

  // Risk drawer state
  const [riskDrawerOpen, setRiskDrawerOpen] = useState(false);



  const closeMilestoneDrawer = () => {

    setMilestoneDrawerOpen(false);

    setSelectedMilestone(null);

    setHasUnsavedChanges(false);

  };

  

  // Fetch project data for the selected project (moved here to be available for callbacks)

  const {
    project,
    tasks,
    changeOrders,
    earnedValueMetrics,
    isLoading,
    error,
    updateTask,
    updateTaskProgress,
    refreshAll,
    currentApprovedBudget,
    syncConflictDialogOpen,
    syncConflicts,
    setSyncConflictDialogOpen,
    resolveSyncConflict,
  } = useUnifiedProjectData(selectedProjectId);
  const selectedTask = useMemo(
    () => (selectedTaskId != null ? tasks.find((task) => task.id === selectedTaskId) ?? null : null),
    [tasks, selectedTaskId]
  );
  const projectIdFromData = project?.id;
  const updateBudgetMutation = useUpdateTaskBudget();
  const updateTaskCostMutation = useUpdateTaskCost();

  const recomputeSelectedMilestone = useCallback(
    (overrides?: Partial<TaskDrawerData>) => {
      setSelectedMilestone((previous) => {
        if (!previous) return previous;

        const context = overrides?.context ?? previous.context;
        const merged = { ...previous, ...(overrides ?? {}) } as Partial<TaskDrawerData> & { id: number };
        const dynamicFieldMeta = [
          { field: "progressNarrative" as const, metaKey: "progressNarrativeGenerated" as const },
          { field: "nextStep" as const, metaKey: "nextStepGenerated" as const },
          { field: "lastNote" as const, metaKey: "lastNoteGenerated" as const },
          { field: "health" as const, metaKey: "healthGenerated" as const },
          { field: "description" as const, metaKey: "descriptionGenerated" as const },
        ];

        const sanitized: Record<string, unknown> = { ...merged };
        for (const { field, metaKey } of dynamicFieldMeta) {
          const overrideIncludesField = overrides ? Object.prototype.hasOwnProperty.call(overrides, field) : false;
          if (!overrideIncludesField) {
            const wasGenerated = previous.meta?.[metaKey];
            if (wasGenerated) {
              delete sanitized[field];
            }
          }
        }

        delete sanitized.meta;

        const rebuilt = buildTaskDrawerData(sanitized as any, tasks, { context });
        return rebuilt;
      });
    },
    [tasks]
  );

  const openMilestoneDrawer = useCallback(
    (milestone: TaskDrawerData) => {
      if (FEATURE_FLAGS.DEBUG_LOGGING) {
        console.log('Opening milestone drawer with:', milestone);
      }

      const context = milestone.context;
      const sanitized = { ...milestone } as Record<string, unknown>;
      delete sanitized.meta;

      const computed = buildTaskDrawerData(sanitized as any, tasks, { context });

      setSelectedMilestone(computed);
      setMilestoneDrawerOpen(true);
      setHasUnsavedChanges(false);

      if (FEATURE_FLAGS.DEBUG_LOGGING) {
        console.log('After setting state - drawer should open');
      }
    },
    [tasks]
  );

  const focusTasksTab = useCallback(() => {
    setActiveView(VIEW_MODES.TASKS);
  }, []);

  const handleTaskInspect = useCallback(
    (task: Task) => {
      // Track the selected task by ID so updates stay in sync
      setSelectedTaskId(task.id);
      setTaskDrawerOpen(true);
      
      // Also set selectedMilestone for statusToken calculation (used elsewhere)
      const built = buildTaskDrawerData(task as any, tasks, { context: "tasks" });
      setSelectedMilestone(built);
    },
    [tasks]
  );

  const handleAddTask = useCallback(() => {
    setAddTaskDialogOpen(true);
  }, []);

  const handleUpdateProgress = useCallback(() => {
    setProgressUpdateDialogOpen(true);
  }, []);

  const handleLogExpense = useCallback(() => {
    setExpenseLogDialogOpen(true);
  }, []);

  const handleRefreshData = useCallback(() => {
    if (refreshAll) {
      refreshAll();
      toast({
        title: "Refreshing",
        description: "Project data is being refreshed.",
      });
    } else {
      toast({
        title: "Refresh",
        description: "Data refresh is in progress.",
      });
    }
  }, [refreshAll, toast]);

  useEffect(() => {
    if (!selectedMilestone) return;
    recomputeSelectedMilestone();
  }, [tasks, selectedMilestone?.id, recomputeSelectedMilestone]);

  useEffect(() => {
    setBudgetAdjustmentDraft(0);
    setExpenseAdjustmentDraft(0);
  }, [selectedMilestone?.id]);



  const handleTaskTitleCommit = useCallback(
    async (nextTitle: string): Promise<InlineEditableCommitResult> => {
      if (!selectedMilestone) return;
      const trimmed = nextTitle.trim();
      if (!trimmed) {
        throw new Error("Activity name is required.");
      }
      if (trimmed.length < 3) {
        throw new Error("Activity name must be at least 3 characters long.");
      }
      if (/^[0-9\s]+$/.test(trimmed)) {
        throw new Error("Activity name must include at least one letter.");
      }

      let warning: string | undefined;
      const normalizedTitle = trimmed.replace(/\s{2,}/g, " ");
      if (normalizedTitle !== trimmed) {
        warning = "Extra spaces were removed from the activity name.";
      }
      if (!warning && normalizedTitle.length > 60) {
        warning = "Activity name is quite long. Make sure it remains readable in reports.";
      }

      const previousTitle = selectedMilestone.title ?? "";
      if (normalizedTitle === previousTitle) {
        return warning ? { warning } : undefined;
      }

      const taskId = selectedMilestone.id;
      setHasUnsavedChanges(true);
      recomputeSelectedMilestone({ id: taskId, title: normalizedTitle });

      try {
        await updateTask(taskId, { name: normalizedTitle });
        // Keep indicator visible for minimum 800ms
        await new Promise((resolve) => setTimeout(resolve, 800));
        setHasUnsavedChanges(false);
        return warning ? { warning } : undefined;
      } catch (error) {
        recomputeSelectedMilestone({ id: taskId, title: previousTitle });
        setHasUnsavedChanges(false);
        throw error;
      }
    },
    [selectedMilestone, updateTask, recomputeSelectedMilestone]
  );



  const handleProgressCommit = useCallback(
    async (value: number): Promise<InlineEditableCommitResult> => {
      if (!selectedMilestone) return;
      if (!Number.isFinite(value)) {
        throw new Error("Progress must be a number between 0 and 100.");
      }
      const sanitized = Math.max(0, Math.min(100, Math.round(value)));
      const previousProgress = selectedMilestone.progressPercent ?? 0;
      const nowDate = new Date();
      let warning: string | undefined;

      const startDate = selectedMilestone.startDate ? new Date(selectedMilestone.startDate) : null;
      if (startDate && !Number.isNaN(startDate.getTime()) && startDate > nowDate && sanitized > 0) {
        warning = "Progress is recorded before the planned start date.";
      }

      const targetDate = selectedMilestone.targetDate ? new Date(selectedMilestone.targetDate) : null;
      if (!warning && targetDate && !Number.isNaN(targetDate.getTime()) && sanitized >= 100 && targetDate > nowDate) {
        warning = "Activity is marked complete ahead of its target date. Confirm the schedule update is intentional.";
      }

      if (!warning && sanitized < previousProgress && previousProgress - sanitized >= 20) {
        warning = "Progress dropped by more than 20 points. Double-check the rollback.";
      }

      if (!warning && sanitized > previousProgress && sanitized - previousProgress >= 40) {
        warning = "Progress jumped by 40 points or more. Confirm downstream activities are ready.";
      }

      if (sanitized === previousProgress) {
        return warning ? { warning } : undefined;
      }

      const taskId = selectedMilestone.id;
      const previousStatus = selectedMilestone.status;
      const previousActualCost = toNumber(selectedMilestone.costSpent, 0);
      const nextStatus = sanitized >= 100
        ? 'complete'
        : sanitized > 0 && previousStatus === 'scheduled'
          ? 'active'
          : previousStatus;

      setHasUnsavedChanges(true);
      recomputeSelectedMilestone({ id: taskId, progressPercent: sanitized, status: nextStatus });

      if (previousActualCost <= 0) {
        recomputeSelectedMilestone({ id: taskId, progressPercent: previousProgress, status: previousStatus });
        setHasUnsavedChanges(false);
        throw new Error(
          `You cannot change progress without recorded Actual Cost. Update Actual Cost first.`,
        );
      }

      try {
        await updateTaskProgress(taskId, sanitized, previousActualCost);
        // Keep indicator visible for minimum 800ms
        await new Promise((resolve) => setTimeout(resolve, 800));
        setHasUnsavedChanges(false);
        return warning ? { warning } : undefined;
      } catch (error) {
        recomputeSelectedMilestone({ id: taskId, progressPercent: previousProgress, status: previousStatus });
        setHasUnsavedChanges(false);
        throw error;
      }
    },
    [selectedMilestone, updateTaskProgress, recomputeSelectedMilestone]
  );



  const handleTimelineCommit = useCallback(
    async (field: 'startDate' | 'targetDate', isoValue: string): Promise<InlineEditableCommitResult> => {
      if (!selectedMilestone || !isoValue) return;
      const normalizedValue = coerceIsoDate(isoValue);
      if (!normalizedValue) {
        throw new Error('Enter a valid date.');
      }

      const normalizedDate = new Date(normalizedValue);
      if (Number.isNaN(normalizedDate.getTime())) {
        throw new Error('Enter a valid date.');
      }

      const taskId = selectedMilestone.id;
      const previousStart = selectedMilestone.startDate ?? null;
      const previousTarget = selectedMilestone.targetDate ?? selectedMilestone.endDate ?? null;
      const previousStartDate = previousStart ? new Date(previousStart) : null;
      const previousTargetDate = previousTarget ? new Date(previousTarget) : null;

      if (
        (field === 'startDate' && isSameDateValue(previousStart, normalizedValue)) ||
        (field === 'targetDate' && isSameDateValue(previousTarget, normalizedValue))
      ) {
        return;
      }

      if (field === 'startDate' && previousTargetDate && normalizedDate > previousTargetDate) {
        throw new Error('Start date cannot be after the current target date.');
      }

      if (field === 'targetDate' && previousStartDate && normalizedDate < previousStartDate) {
        throw new Error('Target date cannot be earlier than the start date.');
      }

      let warning: string | undefined;
      const nowDate = new Date();

      if (project) {
        const projectStart = new Date(project.startDate);
        const projectEnd = new Date(project.endDate);
        if (
          field === 'startDate' &&
          !Number.isNaN(projectStart.getTime()) &&
          normalizedDate < projectStart
        ) {
          warning = 'Start date is earlier than the project kickoff. Ensure the dependency order is correct.';
        }
        if (
          field === 'targetDate' &&
          !Number.isNaN(projectEnd.getTime()) &&
          normalizedDate > projectEnd
        ) {
          warning = warning ?? 'Target date extends past the project finish. Consider updating the project baseline.';
        }
      }

      if (
        field === 'targetDate' &&
        selectedMilestone.progressPercent < 100 &&
        normalizedDate < nowDate
      ) {
        warning = warning ?? 'Target date is in the past while the task is still open.';
      }

      if (previousStartDate && field === 'startDate') {
        const diffDays = Math.round((normalizedDate.getTime() - previousStartDate.getTime()) / (1000 * 60 * 60 * 24));
        if (Math.abs(diffDays) >= 30) {
          warning = warning ?? 'Start date moved by 30 days or more. Review linked tasks for ripple effects.';
        }
      }

      if (previousTargetDate && field === 'targetDate') {
        const diffDays = Math.round((normalizedDate.getTime() - previousTargetDate.getTime()) / (1000 * 60 * 60 * 24));
        if (Math.abs(diffDays) >= 30) {
          warning = warning ?? 'Target date shifted by at least 30 days. Confirm stakeholders are informed.';
        }
      }

      setHasUnsavedChanges(true);
      if (field === 'startDate') {
        recomputeSelectedMilestone({ id: taskId, startDate: normalizedValue });
      } else {
        recomputeSelectedMilestone({ id: taskId, targetDate: normalizedValue, endDate: normalizedValue });
      }

      try {
        if (field === 'startDate') {
          await updateTask(taskId, { startDate: new Date(normalizedValue) });
        } else {
          await updateTask(taskId, { endDate: new Date(normalizedValue) });
        }
        // Keep indicator visible for minimum 800ms
        await new Promise((resolve) => setTimeout(resolve, 800));
        setHasUnsavedChanges(false);
        return warning ? { warning } : undefined;
      } catch (error) {
        if (field === 'startDate') {
          recomputeSelectedMilestone({ id: taskId, startDate: previousStart ?? undefined });
        } else {
          const fallbackTarget = previousTarget ?? undefined;
          recomputeSelectedMilestone({ id: taskId, targetDate: fallbackTarget, endDate: fallbackTarget });
        }
        setHasUnsavedChanges(false);
        throw error;
      }
    },
    [selectedMilestone, updateTask, recomputeSelectedMilestone, project]
  );



  const handleBudgetCommit = useCallback(
    async (field: 'planned' | 'actual', amount: number): Promise<InlineEditableCommitResult> => {
      console.log('🎯 handleBudgetCommit CALLED:', {
        field,
        amount,
        selectedMilestone: selectedMilestone?.id,
        selectedMilestoneName: selectedMilestone?.title,
        hasSelectedMilestone: !!selectedMilestone
      });
      
      if (!selectedMilestone) {
        console.log('❌ NO selectedMilestone - returning early');
        return;
      }
      if (!Number.isFinite(amount)) {
        throw new Error('Enter a valid dollar amount.');
      }
      const normalized = Math.max(0, Math.round(amount * 100) / 100);
      const stringValue = (normalized % 1 === 0 ? normalized.toFixed(0) : normalized.toFixed(2));

      const taskId = selectedMilestone.id;
      const previousPlanned = selectedMilestone.costBudget;
      const previousActual = selectedMilestone.costSpent;
      const projectIdForMutation = selectedMilestone.projectId ?? projectIdFromData ?? selectedProjectId;
      
      console.log('📊 Budget commit values:', {
        taskId,
        field,
        normalized,
        stringValue,
        previousPlanned,
        previousActual,
        projectId: projectIdForMutation
      });

      const parseNumeric = (value: unknown): number | null => {
        if (value === null || value === undefined) return null;
        const cleaned =
          typeof value === 'string' ? value.replace(/[$,]/g, '') : String(value);
        const num = parseFloat(cleaned);
        return Number.isFinite(num) ? num : null;
      };

      const previousPlannedNumeric = parseNumeric(previousPlanned);
      const previousActualNumeric = parseNumeric(previousActual);

      console.log('🔍 Checking if value changed:', {
        field,
        normalized,
        previousPlannedNumeric,
        previousActualNumeric,
        difference: field === 'planned' 
          ? Math.abs((previousPlannedNumeric || 0) - normalized)
          : Math.abs((previousActualNumeric || 0) - normalized)
      });

      if (field === 'planned') {
        if (previousPlannedNumeric != null && Math.abs(previousPlannedNumeric - normalized) < 0.005) {
          console.log('⏭️ No change detected (planned) - returning early');
          return;
        }
      } else {
        if (previousActualNumeric != null && Math.abs(previousActualNumeric - normalized) < 0.005) {
          console.log('⏭️ No change detected (actual) - returning early');
          return;
        }
      }

      let warning: string | undefined;

      if (field === 'planned') {
        if (previousActualNumeric != null && normalized < previousActualNumeric) {
          warning = 'Planned budget is now below the amount already spent. Reports will show an overrun.';
        }
        if (!warning && previousPlannedNumeric != null) {
          const diff = normalized - previousPlannedNumeric;
          const diffRatio = previousPlannedNumeric === 0 ? (diff !== 0 ? Infinity : 0) : Math.abs(diff) / previousPlannedNumeric;
          if (diffRatio >= 0.5) {
            warning = 'Planned budget changed by 50% or more. Confirm updated approvals.';
          }
        }
        if (!warning && normalized === 0) {
          warning = 'Planned budget is zero. Make sure the task truly has no cost impact.';
        }
      } else {
        if (previousPlannedNumeric != null && previousPlannedNumeric > 0) {
          const variance = ((normalized - previousPlannedNumeric) / previousPlannedNumeric) * 100;
          if (variance >= 20) {
            warning = `Actual spend is ${Math.round(variance)}% over the plan. Review the variance drivers.`;
          } else if (variance <= -20) {
            warning = `Actual spend is ${Math.round(Math.abs(variance))}% under the plan. Confirm costs are recorded.`;
          }
        }
        if (!warning && selectedMilestone.progressPercent < 25 && normalized > 0) {
          if (previousPlannedNumeric != null && previousPlannedNumeric > 0) {
            const spendRatio = normalized / previousPlannedNumeric;
            if (spendRatio > 0.8) {
              warning = 'Spend is high relative to progress. Validate that invoices align with work completed.';
            }
          } else if (normalized > 0) {
            warning = 'Spend recorded before a plan budget exists. Update the planned cost for accurate variance.';
          }
        }
      }

      setHasUnsavedChanges(true);
      if (field === 'planned') {
        recomputeSelectedMilestone({ id: taskId, costBudget: stringValue });
      } else {
        recomputeSelectedMilestone({ id: taskId, costSpent: stringValue });
      }

      try {
        if (field === 'planned') {
          console.log('💵 CALLING budget mutation for estimatedCost:', {
            taskId,
            estimatedCost: stringValue,
            previousPlanned,
            projectId: projectIdForMutation
          });
          await updateBudgetMutation.mutateAsync({
            taskId,
            newAmount: stringValue,
            reason: 'Progress view: planned budget edited inline',
            projectId: projectIdForMutation
          });
        } else {
          console.log('💸 CALLING cost mutation for ACTUAL COST:', {
            taskId,
            actualCost: stringValue,
            previousActual,
            projectId: projectIdForMutation
          });
          await updateTaskCostMutation.mutateAsync({
            taskId,
            actualCost: normalized,
            description: 'Progress view: actual spend edited inline',
            projectId: projectIdForMutation
          });
        }
        // Keep indicator visible for minimum 800ms
        await new Promise((resolve) => setTimeout(resolve, 800));
        setHasUnsavedChanges(false);
        return warning ? { warning } : undefined;
      } catch (error) {
        if (field === 'planned') {
          recomputeSelectedMilestone({ id: taskId, costBudget: previousPlanned ?? undefined });
        } else {
          recomputeSelectedMilestone({ id: taskId, costSpent: previousActual ?? undefined });
        }
        setHasUnsavedChanges(false);
        throw error;
      }
    },
    [selectedMilestone, recomputeSelectedMilestone, updateBudgetMutation, updateTaskCostMutation, projectIdFromData, selectedProjectId]
  );

  const handleBudgetAdjustmentLineCommit = useCallback(
    async (delta: number): Promise<InlineEditableCommitResult> => {
      if (!selectedMilestone) return;
      if (!Number.isFinite(delta) || delta === 0) {
        throw new Error('Enter a non-zero amount (use negative values to decrease).');
      }
      const currentBudget = toNumber(selectedMilestone.costBudget, 0);
      const nextBudget = Math.round((currentBudget + delta) * 100) / 100;
      if (nextBudget < 0) {
        throw new Error('Budget cannot go below zero.');
      }
      const nextBudgetString = formatCurrencyString(nextBudget);
      const projectIdForMutation = selectedMilestone.projectId ?? projectIdFromData ?? selectedProjectId;
      try {
        await updateBudgetMutation.mutateAsync({
          taskId: selectedMilestone.id,
          newAmount: nextBudgetString,
          reason:
            delta > 0
              ? `Budget increased by ${formatCurrency(Math.abs(delta))}`
              : `Budget decreased by ${formatCurrency(Math.abs(delta))}`,
          projectId: projectIdForMutation,
        });
        recomputeSelectedMilestone({ id: selectedMilestone.id, costBudget: nextBudgetString });
        setBudgetAdjustmentDraft(0);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to adjust budget.';
        throw new Error(message);
      }
    },
    [selectedMilestone, updateBudgetMutation, recomputeSelectedMilestone, projectIdFromData, selectedProjectId]
  );

  const handleActualAdjustmentLineCommit = useCallback(
    async (delta: number): Promise<InlineEditableCommitResult> => {
      if (!selectedMilestone) return;
      if (!Number.isFinite(delta) || delta === 0) {
        throw new Error('Enter a non-zero amount (use negative values to reduce).');
      }
      const currentActual = toNumber(selectedMilestone.costSpent, 0);
      const nextActual = Math.round((currentActual + delta) * 100) / 100;
      if (nextActual < 0) {
        throw new Error('Actual spend cannot be negative.');
      }
      const projectIdForMutation = selectedMilestone.projectId ?? projectIdFromData ?? selectedProjectId;
      try {
        await updateTaskCostMutation.mutateAsync({
          taskId: selectedMilestone.id,
          actualCost: nextActual,
          description:
            delta > 0
              ? `Expense added (${formatCurrency(Math.abs(delta))})`
              : `Expense reduced (${formatCurrency(Math.abs(delta))})`,
          projectId: projectIdForMutation,
        });
        const nextActualString = formatCurrencyString(nextActual);
        recomputeSelectedMilestone({ id: selectedMilestone.id, costSpent: nextActualString });
        setExpenseAdjustmentDraft(0);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to adjust actual cost.';
        throw new Error(message);
      }
    },
    [selectedMilestone, updateTaskCostMutation, recomputeSelectedMilestone, projectIdFromData, selectedProjectId]
  );



  // Inject current date into store and set up midnight refresh

  const {

    setCurrentDate,

    enhancedTasks,

    recalculateTaskStatus

  } = useProjectStore();



  // Hoist now calculation for consistent use across the component

  const now = new Date();



  useEffect(() => {

    setCurrentDate(now);



    // Set up midnight refresh timer for real-time status updates

    const msUntilMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();

    const midnightTimer = setTimeout(() => {

      setCurrentDate(new Date());

      // Set up daily refresh

      const dailyTimer = setInterval(() => {

        setCurrentDate(new Date());

      }, 24 * 60 * 60 * 1000);

      return () => clearInterval(dailyTimer);

    }, msUntilMidnight);



    return () => clearTimeout(midnightTimer);

  }, [setCurrentDate]);



  // Fetch all projects for the dropdown

  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({

    queryKey: ['/api/projects'],

    staleTime: 15 * 1000, // Keep project list fresh after recent creates
    refetchOnMount: true,
    refetchOnWindowFocus: true,

  });

  useEffect(() => {
    if (!projects.length) {
      setSelectedProjectId(Number.NaN);
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
      }
      return;
    }

    const exists = projects.some((project) => project.id === selectedProjectId);
    if (!exists) {
      const fallbackId = projects[0]?.id ?? storedProjectId;
      if (fallbackId !== selectedProjectId) {
        setSelectedProjectId(fallbackId);
      }
    }
  }, [projects, selectedProjectId, storedProjectId, setSelectedProjectId]);

  const [activeView, setActiveView] = useState<ScheduleView>(VIEW_MODES.TASKS);
  const { taskFilter: globalTaskFilter, setTaskFilter: setGlobalTaskFilter } = useTaskFilter();
  const [taskFilter, setTaskFilterLocal] = useState<TaskFilterValue>(
    (globalTaskFilter as TaskFilterValue) ?? "all"
  );
  const setTaskFilter = useCallback(
    (nextFilter: TaskFilterValue) => {
      setTaskFilterLocal(nextFilter);
      setGlobalTaskFilter(nextFilter as any);
    },
    [setGlobalTaskFilter]
  );
  const [tradeFilter, setTradeFilter] = useState<string | null>(null);

  useEffect(() => {
    const nextFilter = (globalTaskFilter as TaskFilterValue) ?? "all";
    if (nextFilter !== taskFilter) {
      setTaskFilterLocal(nextFilter);
    }
  }, [globalTaskFilter, taskFilter]);

  const activeFilterLabel = useMemo(() => {
    return TASK_FILTER_OPTIONS.find((option) => option.value === taskFilter)?.label ?? "All activities";
  }, [taskFilter]);

  const handleResetTaskFilters = useCallback(() => {
    setTaskFilter("all");
    setTradeFilter(null);
  }, []);

  const handleFilterByTrade = useCallback(
    (trade: string) => {
      setTradeFilter(trade);
      focusTasksTab();
    },
    [focusTasksTab]
  );



  // Centralized filtering state

  const [searchTerm, setSearchTerm] = useState('');

  const [activeFilters, setActiveFilters] = useState<string[]>([]);



  // Centralized filtering logic

  const filteredTasks = useMemo(() => {

    const now = new Date();

    if (!tasks) return [];



    let filtered = tasks;



    // Search filter - check task name and description

    if (searchTerm) {

      filtered = filtered.filter(task =>

        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||

        (task.description && task.description.toLowerCase().includes(searchTerm.toLowerCase()))

      );

    }



    // Status-based filters

    if (activeFilters.length > 0) {

      filtered = filtered.filter(task => {

        const status = getTaskStatus(task, now);



        // If no filters are active, show all tasks

        if (activeFilters.length === 0) return true;



        // Check each active filter

        for (const filter of activeFilters) {

          switch (filter) {

            case FILTER_TYPES.AT_RISK:

              if (status === 'at-risk') return true;

              break;

            case FILTER_TYPES.OVERDUE:

              if (status === 'at-risk' || isOverdueTask(task, now)) return true;

              break;

            case FILTER_TYPES.UPCOMING:
              if (
                isUpcomingTask(task, 7, now)
              ) {
                return true;
              }
              break;

            case FILTER_TYPES.ACTIVE:

              if (status === 'active') return true;

              break;

            case FILTER_TYPES.COMPLETED:

              if (status === 'complete') return true;

              break;

            default:

              return true;

          }

        }

        return false;

      });

    }



    return filtered;

  }, [tasks, searchTerm, activeFilters]);



  // Schedule Metric Dialog State

  const [selectedMetric, setSelectedMetric] = useState<'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore' | null>(null);

  const [showDetails, setShowDetails] = useState(false);



  // Schedule card dialog functions

  const [selectedScheduleCard, setSelectedScheduleCard] = useState<'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining' | null>(null);



  // Detail View Card Dialog State

  const [selectedDetailCard, setSelectedDetailCard] = useState<'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance' | null>(null);



  // Open metric dialog function

  const openMetricDialog = (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => {

    setSelectedMetric(metric);

    setShowDetails(false); // Reset collapsible state when opening new dialog

  };



  // Schedule card dialog functions

  const openScheduleCardDialog = (card: 'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining') => {

    setSelectedScheduleCard(card);

  };



  const handleScheduleCardDialogClose = () => {

    setSelectedScheduleCard(null);

  };

  useEffect(() => {
    if (Number.isFinite(routeProjectId) && routeProjectId !== selectedProjectId) {
      setSelectedProjectId(routeProjectId);
    }
  }, [routeProjectId, selectedProjectId]);

  // Detail card dialog functions

  const openDetailCardDialog = (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance') => {

    setSelectedDetailCard(card);

  };



  const handleDetailCardDialogClose = () => {

    setSelectedDetailCard(null);

  };



  // Narrative signals and helper for Executive Summary dialogs (Schedule scope)

  const scheduleSignals = useMemo(() => {

    const total = tasks?.length || 0;

    const now = new Date();

    let completed = 0;

    let active = 0;

    let atRisk = 0;

    let totalProgress = 0;

    for (const task of tasks || []) {

      const status = getTaskStatus(task, now);

      if (status === 'complete') {

        completed += 1;

      } else if (status === 'active') {

        active += 1;

      } else if (status === 'at-risk') {

        atRisk += 1;

      }



      const baseProgress =

        typeof task.progressPercent === 'number'

          ? task.progressPercent

          : status === 'complete'

            ? 100

            : 0;

      const normalizedProgress = Math.min(100, Math.max(0, baseProgress));

      totalProgress += normalizedProgress;

    }



    const percentComplete = Math.min(100, Math.max(0, total > 0 ? totalProgress / total : 0));

    const today = new Date();

    const dayMs = 24 * 60 * 60 * 1000;

    const start = project ? new Date(project.startDate) : today;

    const end = project ? new Date(project.endDate) : new Date(today.getTime() + dayMs);

    const daysRemaining = Math.max(0, Math.ceil((end.getTime() - today.getTime()) / dayMs));

    const daysElapsed = Math.max(0, Math.ceil((today.getTime() - start.getTime()) / dayMs));

    const duration = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / dayMs));



    let status: 'healthy' | 'watch' | 'risk' | 'critical';

    const expectedPct = Math.min(100, Math.round((daysElapsed / duration) * 100));

    if (atRisk === 0 && percentComplete >= Math.max(0, expectedPct - 5)) status = 'healthy';

    else if (atRisk <= 2) status = 'watch';

    else if (atRisk >= 5 || daysRemaining <= 14) status = 'critical';

    else status = 'risk';



    return { total, completed, active, atRisk, percentComplete, daysRemaining, daysElapsed, duration, status };

  }, [tasks, project]);



  const heroStatusMeta = useMemo(() => {
    const map = {
      healthy: {
        label: "On plan",
        badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
      },
      watch: {
        label: "Watch list",
        badge: "border-amber-200 bg-amber-50 text-amber-700",
      },
      risk: {
        label: "At Risk",
        badge: "border-orange-200 bg-orange-50 text-orange-700",
      },
      critical: {
        label: "Critical",
        badge: "border-rose-200 bg-rose-50 text-rose-700",
      },
  } as const;
    return map[scheduleSignals.status] ?? map.watch;
  }, [scheduleSignals.status]);

  const heroMessage = useMemo(() => {
    const messages = {
      healthy: "Timeline is pacing well. Keep pushing to lock the next milestones.",
      watch: "Keep an eye on blockers and make sure upcoming work is staged.",
      risk: "Timeline is in the danger zone. Escalate blockers and consider rebaselining the plan.",
      critical: "Critical slippage detected. Pull leadership in and initiate recovery actions now.",
    };
    return messages[scheduleSignals.status] ?? messages.watch;
  }, [scheduleSignals.status]);

  const dueSoonCount = useMemo(() => {
    if (!tasks?.length) return 0;
    const now = new Date();
    const windowEnd = new Date(now.getTime() + 7 * ONE_DAY_MS);

    return tasks.filter((task) => {
      const status = getTaskStatus(task, now);
      if (status === "complete") return false;
      const due = new Date(task.endDate ?? task.baselineEndDate ?? now.toISOString());
      if (Number.isNaN(due.getTime())) return false;
      return due >= now && due <= windowEnd;
    }).length;
  }, [tasks, project?.endDate]);

  const commandDeckStats = useMemo(() => {
    const remaining = Math.max((scheduleSignals.total ?? 0) - (scheduleSignals.completed ?? 0), 0);
    return [
      { label: "Active activities", value: scheduleSignals.active, hint: "In motion now" },
      { label: "Remaining activities", value: remaining, hint: "Awaiting kickoff" },
      {
        label: "Due soon (7d)",
        value: dueSoonCount,
        hint: "Prep upcoming handoffs",
        tone: dueSoonCount > 3 ? "warning" : undefined,
      },
      {
        label: "Delivered",
        value: scheduleSignals.completed,
        hint: `${Math.round(scheduleSignals.percentComplete)}% of scope`,
        tone: "success" as const,
      },
    ];
  }, [scheduleSignals, dueSoonCount]);

  const budgetStats = useMemo(() => {
    // Use CO-adjusted budget (Current Approved Budget) for accurate budget display
    const totalBudget = currentApprovedBudget > 0 ? currentApprovedBudget : 0;
    const actualSpend =
      tasks?.reduce(
        (sum, task) => sum + (task.actualCost ? parseFloat(String(task.actualCost)) : 0),
        0
      ) ?? 0;
    const remaining = totalBudget ? Math.max(totalBudget - actualSpend, 0) : 0;
    const remainingTone =
      totalBudget && remaining / totalBudget < 0.1 ? "text-rose-600" : "text-emerald-600";

    return {
      usedLabel: totalBudget ? `${formatCurrency(actualSpend)} / ${formatCurrency(totalBudget)}` : formatCurrency(actualSpend),
      remainingLabel: totalBudget ? formatCurrency(remaining) : "—",
      remainingTone,
    };
  }, [currentApprovedBudget, tasks]);

  const burnRateStats = useMemo(() => {
    const totalBudget = currentApprovedBudget > 0 ? currentApprovedBudget : 0;
    const now = new Date();
    
    // Only count actual costs from tasks that have started or been completed
    // This gives a more accurate burn rate by excluding future/unstarted work
    const actualSpend =
      tasks?.reduce((sum, task) => {
        const taskStart = task.startDate ? new Date(task.startDate) : null;
        const taskEnd = task.endDate ? new Date(task.endDate) : null;
        const taskActualCost = task.actualCost ? parseFloat(String(task.actualCost)) : 0;
        
        // Only count costs from tasks that have started (or completed)
        // Future tasks shouldn't contribute to burn rate
        if (taskActualCost > 0 && taskStart && !Number.isNaN(taskStart.getTime())) {
          if (now >= taskStart || (taskEnd && now >= taskEnd)) {
            return sum + taskActualCost;
          }
        }
        return sum;
      }, 0) ?? 0;
    
    if (!project?.startDate || actualSpend === 0) {
      return {
        dailyRate: "—",
        monthlyRate: "—",
        tone: "text-muted-foreground",
      };
    }

    const projectStart = new Date(project.startDate);
    const daysElapsed = Math.max(1, Math.ceil((now.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
    const monthsElapsed = daysElapsed / 30.44; // Average days per month
    
    const dailyBurnRate = actualSpend / daysElapsed;
    const monthlyBurnRate = actualSpend / monthsElapsed;
    
    // Determine tone based on whether burn rate is sustainable
    let tone = "text-emerald-600";
    if (totalBudget > 0) {
      const projectEnd = project.endDate ? new Date(project.endDate) : null;
      if (projectEnd) {
        const totalDays = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
        const projectedSpend = dailyBurnRate * totalDays;
        const budgetVariance = projectedSpend / totalBudget;
        
        if (budgetVariance > 1.1) {
          tone = "text-rose-600"; // Over budget projection
        } else if (budgetVariance > 0.95) {
          tone = "text-amber-600"; // Close to budget
        }
      }
    }

    return {
      dailyRate: formatCurrency(dailyBurnRate),
      monthlyRate: formatCurrency(monthlyBurnRate),
      tone,
    };
  }, [currentApprovedBudget, tasks, project]);

  const urgentTasks = useMemo(() => {
    if (!tasks?.length) return [];
    const now = new Date();
    return tasks
      .map((task) => {
        const status = getTaskStatus(task, now);
        const dueCandidate = task.endDate ?? task.baselineEndDate ?? now.toISOString();
        const dueDate = new Date(dueCandidate);
        const validDue = Number.isNaN(dueDate.getTime()) ? now : dueDate;
        const daysRemaining = Math.ceil((validDue.getTime() - now.getTime()) / ONE_DAY_MS);
        return {
          task,
          status,
          dueDate: validDue,
          daysRemaining,
          trade: task.phase?.trim() || "General",
        };
      })
      .filter(
        (entry) =>
          entry.status !== "complete" && (entry.status === "at-risk" || entry.daysRemaining <= 5)
      )
      .sort((a, b) => {
        if (a.status === "at-risk" && b.status !== "at-risk") return -1;
        if (b.status === "at-risk" && a.status !== "at-risk") return 1;
        return a.daysRemaining - b.daysRemaining;
      })
      .slice(0, 4);
  }, [tasks]);

  const atRiskTasks = useMemo(() => computeAtRiskTasks(tasks), [tasks]);
  const riskCounts = useMemo(() => summarizeRiskCounts(atRiskTasks), [atRiskTasks]);

  const getCardNarrative = useCallback(

    (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'daysRemaining', section: 'what' | 'interpretation') => {

      const s = scheduleSignals;

      const pct = s.percentComplete;

      const ar = s.atRisk;

      const dr = s.daysRemaining;



      switch (card) {

        case 'completedTasks':

          if (section === 'what') {

            if (s.status === 'healthy') return `High completion (${pct}%) shows strong momentum with ${ar} at-risk tasks.`;

            if (s.status === 'watch') return `Completion at ${pct}% with ${ar} at-risk tasks; maintain pace to hit target date.`;

            if (s.status === 'risk') return `Completion at ${pct}% and ${ar} at-risk tasks — pace needs attention.`;

            return `Only ${pct}% complete with ${ar} at-risk and ${dr} days remaining — timeline risk is high.`;

          } else {

            if (s.status === 'healthy') return 'Sustain throughput; keep the critical path clear and approve quickly.';

            if (s.status === 'watch') return 'Focus on near-term milestones; unblock dependencies and maintain daily progress.';

            if (s.status === 'risk') return 'Re-sequence or add capacity on blockers to regain momentum.';

            return 'Escalate now: fast-track critical tasks, add resources, and consider rebaselining.';

          }

        case 'totalTasks':

          if (section === 'what') {

            return `Scope contains ${s.total} tasks (${s.completed} complete, ${s.active} in progress, ${ar} at risk).`;

          } else {

            if (ar > 0) return 'Balance workload on at‑risk areas and confirm owners for remaining scope.';

            return 'Scope looks stable; continue grooming and close out low‑risk items.';

          }

        case 'atRiskTasks':

          if (section === 'what') {

            if (ar === 0) return 'No tasks are currently at risk; schedule is on track.';

            if (ar <= 2) return `${ar} task(s) at risk — monitor closely and clear blockers.`;

            if (ar <= 5) return `${ar} tasks at risk — prioritize fixes to protect the critical path.`;

            return `${ar} tasks at risk with ${dr} days remaining — schedule is critical.`;

          } else {

            if (ar === 0) return 'Keep daily checks; maintain buffer and avoid new dependencies near deadlines.';

            if (ar <= 2) return 'Assign owners and due dates; verify predecessors and adjust sequencing.';

            if (ar <= 5) return 'Run a short recovery plan: add capacity, split work, or extend working windows.';

            return 'Launch a recovery plan now: crash/fast‑track critical tasks and align stakeholders.';

          }

        case 'daysRemaining':

          if (section === 'what') {

            if (dr > 30) return `${dr} days remain — sufficient time if momentum stays steady.`;

            if (dr > 14) return `${dr} days remain — window tightening; validate critical milestones.`;

            if (dr > 7) return `${dr} days remain — high urgency; de‑risk critical tasks.`;

            return `${dr} days remain — extreme urgency; focus only on critical path.`;

          } else {

            if (dr > 30) return 'Maintain cadence and keep buffers intact; avoid scope creep.';

            if (dr > 14) return 'Lock the plan, reduce thrash, and monitor slip indicators daily.';

            if (dr > 7) return 'Reprioritize to critical tasks and add coverage where needed.';

            return 'Escalate: timebox decisions, cut non-critical scope, and crash schedule.';

          }

      }

      return '';

    },

    [scheduleSignals]

  );



  // Calculate schedule metrics

  const scheduleMetrics = useMemo(() => {

    if (!tasks || tasks.length === 0) {
      return { criticalPathLength: 0, totalFloat: 0, parallelActivities: 0, riskScore: 0, cpmError: null as string | null };
    }



    const now = new Date();
    const requiredFinishDate = resolveCPMRequiredFinishDate({
      projectEndDate: project?.endDate ?? null,
      tasks,
    });
    const cpmResult = calculateCPM(tasks, { requiredFinishDate });
    if (cpmResult.error) {
      return { criticalPathLength: 0, totalFloat: 0, parallelActivities: 0, riskScore: 0, cpmError: cpmResult.error };
    }
    const cmpTasks = cpmResult.tasks;



    // Critical Path Length - proper CPM calculation

    const criticalTasks = cmpTasks.filter(t => t.isCritical);

    const criticalPathLength = criticalTasks.length > 0

      ? Math.max(

          0,

          Math.max(...criticalTasks.map(t => t.ef)) - Math.min(...criticalTasks.map(t => t.es))

        )

      : 0;



    // Total Float

    const totalFloat = cmpTasks.reduce((acc, task) => acc + task.float, 0);



    // Parallel Activities - count of concurrent tasks

    const dayMs = 24 * 60 * 60 * 1000;

    const concurrentIntervals = tasks

      .map(task => {

        const status = getTaskStatus(task, now);

        if (status !== 'active' && status !== 'at-risk') {

          return null;

        }



        const start = new Date(task.startDate);

        const end = new Date(task.endDate);

        const startMs = start.getTime();

        const endMs = end.getTime();

        if (Number.isNaN(startMs) || Number.isNaN(endMs)) {

          return null;

        }



        const normalizedStart = Math.min(startMs, endMs);

        const normalizedEnd = Math.max(endMs, startMs);

        const adjustedEnd = normalizedEnd <= normalizedStart ? normalizedStart + dayMs : normalizedEnd;

        return { start: normalizedStart, end: adjustedEnd };

      })

      .filter((interval): interval is { start: number; end: number } => interval !== null);



    let parallelActivities = 0;

    if (concurrentIntervals.length > 0) {

      const events = concurrentIntervals.flatMap(interval => [

        { time: interval.start, delta: 1 },

        { time: interval.end, delta: -1 },

      ]);

      events.sort((a, b) => (a.time === b.time ? b.delta - a.delta : a.time - b.time));

      let current = 0;

      for (const event of events) {

        current += event.delta;

        parallelActivities = Math.max(parallelActivities, current);

      }

    }



    // Risk Score - based on schedule performance

    const behindScheduleTasks = tasks.filter(t => getTaskStatus(t, now) === 'at-risk').length;

    const riskScore = Math.min(10, (behindScheduleTasks / Math.max(tasks.length, 1)) * 10);



    return { criticalPathLength, totalFloat, parallelActivities, riskScore, cpmError: null as string | null };

  }, [tasks]);

  useEffect(() => {
    if (scheduleMetrics.cpmError) {
      toast({
        title: "Circular dependency detected",
        description:
          "CPM analysis is unavailable because task dependencies form a loop. Fix dependency links to restore schedule metrics.",
        variant: "destructive",
      });
    }
  }, [scheduleMetrics.cpmError, toast]);



  // Calculate analytics for dialog content

  const analytics = useMemo(() => {

    if (!tasks || tasks.length === 0) {

      return {

        totalTasks: 0,

        completedTasks: 0,

        atRiskTasks: 0,

        overdueTasks: 0,

        totalEstimated: 0,

        totalActual: 0,

        avgProgress: 0,

        budgetVariance: 0,

        activeTasks: 0,

        onTrackTasks: 0,

      };

    }



    const currentDate = new Date();

    const completedTasks = tasks.filter(t => (t.progressPercent || 0) >= 100).length;

    const atRiskTasks = tasks.filter(t => getTaskStatus(t, currentDate) === 'at-risk').length;

    const activeTasks = tasks.filter(t => getTaskStatus(t, currentDate) === 'active').length;

    const overdueTasks = tasks.filter(t => {

      return isOverdueTask(t, currentDate);

    }).length;



    const totalEstimated = tasks.reduce((sum, t) => sum + toNumber(t.estimatedCost), 0);

    const totalActual = tasks.reduce((sum, t) => sum + toNumber(t.actualCost), 0);

    const avgProgress = tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length;

    const budgetVariance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;



    const onTrackTasks = Math.max(tasks.length - completedTasks - atRiskTasks, 0);

    return {

      totalTasks: tasks.length,

      completedTasks,

      atRiskTasks,

      overdueTasks,

      totalEstimated,

      totalActual,

      avgProgress,

      budgetVariance,

      activeTasks,

      onTrackTasks,

    };

  }, [tasks]);

  const milestoneBudgetPlanned = selectedMilestone?.costBudget != null ? Number(selectedMilestone.costBudget) : null;
  const milestoneBudgetActual = selectedMilestone?.costSpent != null ? Number(selectedMilestone.costSpent) : null;
  const milestoneProgress = selectedMilestone?.progressPercent ?? 0;

  const statusToken = useMemo(() => {
    const status = selectedMilestone?.status;
    if (!status) return null;

    switch (status) {
      case 'completed-on-time':
        return { label: 'Completed', badge: 'bg-green-100 text-green-800 border border-green-200', bar: 'bg-green-500', accentColor: '#34d399' };
      case 'completed-late':
        return { label: 'Completed Late', badge: 'bg-amber-100 text-amber-800 border border-amber-200', bar: 'bg-amber-500', accentColor: '#fbbf24' };
      case 'overdue':
        return { label: 'Overdue', badge: 'bg-red-100 text-red-800 border border-red-200', bar: 'bg-red-500', accentColor: '#f87171' };
      case 'at-risk':
        return { label: 'At Risk', badge: 'bg-orange-100 text-orange-800 border border-orange-200', bar: 'bg-orange-500', accentColor: '#fb923c' };
      case 'active':
        return { label: 'In Progress', badge: 'bg-blue-100 text-blue-800 border border-blue-200', bar: 'bg-blue-500', accentColor: '#3b82f6' };
      case 'upcoming':
        return { label: 'Upcoming', badge: 'bg-blue-50 text-blue-700 border border-blue-100', bar: 'bg-blue-400', accentColor: '#60a5fa' };
      case 'planned':
        return { label: 'Planned', badge: 'bg-slate-100 text-slate-700 border border-slate-200', bar: 'bg-slate-400', accentColor: '#94a3b8' };
      default:
        return { label: status.replace('-', ' '), badge: 'bg-slate-100 text-slate-700 border border-slate-200', bar: 'bg-blue-500', accentColor: '#3b82f6' };
    }
  }, [selectedMilestone?.status]);

  const hasBudgetData = milestoneBudgetPlanned != null || milestoneBudgetActual != null;

  const DrawerMetricCard = ({
    label,
    value,
    children,
    icon,
    accent = 'slate'
  }: {
    label: string;
    value?: React.ReactNode;
    children?: React.ReactNode;
    icon?: React.ReactNode;
    accent?: 'slate' | 'blue' | 'emerald' | 'amber' | 'indigo';
  }) => {
    const accentStyles: Record<string, { icon: string; ring: string }> = {
      slate: { icon: 'bg-slate-100 text-slate-600', ring: 'ring-slate-100' },
      blue: { icon: 'bg-blue-50 text-blue-600', ring: 'ring-blue-100' },
      emerald: { icon: 'bg-emerald-50 text-emerald-600', ring: 'ring-emerald-100' },
      amber: { icon: 'bg-amber-50 text-amber-700', ring: 'ring-amber-100' },
      indigo: { icon: 'bg-indigo-50 text-indigo-600', ring: 'ring-indigo-100' }
    };

    const styles = accentStyles[accent] ?? accentStyles.slate;
    const hasValue = value !== undefined && value !== null;

    return (
      <div className={`rounded-xl border border-gray-200 bg-white p-4 shadow-sm ring-1 ring-inset ${styles.ring} transition-shadow duration-200 hover:shadow-md`}>
        <div className="flex items-start gap-3">
          {icon && (
            <div className={`flex h-9 w-9 items-center justify-center rounded-full ${styles.icon}`}>
              {icon}
            </div>
          )}
          <div className="flex-1">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</div>
            {hasValue && (
              <div className="mt-2 text-lg font-semibold text-gray-900">{value}</div>
            )}
            {children}
          </div>
        </div>
      </div>
    );
  };

  const scheduleCardContent = useMemo(() => {
    if (!selectedScheduleCard) return null;
    if (!project) return null;
    const { daysRemaining, daysElapsed, duration, atRisk, percentComplete, status, total: totalTasks, completed, active } = scheduleSignals;
    const overdueCount = analytics.overdueTasks;
    const statusTokens: Record<string, { label: string; tone: 'positive' | 'warning' | 'danger' | 'info' }> = {
      healthy: { label: "On Track", tone: "positive" },
      watch: { label: "Watch", tone: "info" },
      risk: { label: "At Risk", tone: "warning" },
      critical: { label: "Critical", tone: "danger" }
    };
    const statusMeta = statusTokens[status] ?? { label: status, tone: "info" };
    switch (selectedScheduleCard) {
      case "plannedDuration":
        return {
          title: "Planned Duration",
          headline: `${duration} days`,
          supporting: `${formatDate(project.startDate)} – ${formatDate(project.endDate)}`,
          summary:
            "Total calendar time between the project start and end dates. Use it as the baseline for progress comparisons.",
          insight:
            "If milestones shift, adjust this baseline to keep downstream reporting accurate.",
          status: statusMeta,
          metrics: [
            { label: "Days Elapsed", value: `${daysElapsed}`, hint: `${Math.round((daysElapsed / Math.max(duration, 1)) * 100)}% of plan consumed` },
            { label: "Days Remaining", value: `${daysRemaining}`, hint: daysRemaining === 0 ? "Target window closing" : "Time left on current baseline" },
            { label: "Percent Complete", value: `${percentComplete.toFixed(0)}%`, hint: `${completed}/${totalTasks} activities complete` },
            { label: "Active Activities", value: `${active}`, hint: `${overdueCount} overdue • ${atRisk} at risk` }
          ],
          bullets: [
            `${statusMeta.label} overall health.`,
            `${completed} of ${totalTasks} activities delivered, ${atRisk} require attention.`,
            daysRemaining > 0 ? `Keep runway clear by resolving dependencies over the next ${daysRemaining} day(s).` : "Project is at its planned finish window." 
          ]
        };
      case "daysInProgress":
        return {
          title: "Days In Progress",
          headline: `${daysElapsed} days`,
          supporting: `Started ${formatDate(project.startDate)} • Planned finish ${formatDate(project.endDate)}`,
          summary: `${daysElapsed} calendar days have elapsed since the project kicked off.`,
          insight:
            `At ${percentComplete}% complete with ${daysRemaining} days remaining, watch the trend to stay ahead of the expected curve.`,
          status: statusMeta,
          metrics: [
            { label: "Elapsed vs. Planned", value: `${daysElapsed}/${duration}`, hint: `${Math.round((daysElapsed / Math.max(duration, 1)) * 100)}% of schedule used` },
            { label: "Current Progress", value: `${percentComplete.toFixed(0)}%`, hint: `${completed} completed • ${active} active` },
            { label: "Remaining Time", value: `${daysRemaining} days`, hint: `${overdueCount} overdue • ${atRisk} at risk` }
          ],
          bullets: [
            `${statusMeta.label} run rate with ${percentComplete.toFixed(0)}% delivered.`,
            `Focus on clearing ${atRisk} critical activities to protect the finish date.`,
            `Reconfirm resources for final ${daysRemaining} day(s).`
          ]
        };
      case "atRiskTasks":
        return {
          title: "Activities At Risk",
          headline: `${atRisk}`,
          supporting: getCardNarrative("atRiskTasks", "what"),
          summary: getCardNarrative("atRiskTasks", "what"),
          insight: getCardNarrative("atRiskTasks", "interpretation"),
          status: statusMeta,
          metrics: [
            { label: "At-Risk", value: `${atRisk}`, hint: `${overdueCount} overdue` },
            { label: "Active", value: `${active}`, hint: `${completed} complete` },
            { label: "Percent Complete", value: `${percentComplete.toFixed(0)}%`, hint: `${totalTasks - completed - atRisk} remaining` }
          ],
          bullets: [
            `${statusMeta.label}: ${atRisk} activity(ies) require attention.`,
            overdueCount > 0 ? `${overdueCount} activity(ies) are already late—triage immediately.` : `No overdue activities yet—keep intervening early.`,
            `Escalate blockers and review dependencies on each critical activity.`
          ]
        };
      case "daysRemaining":
        return {
          title: "Days Remaining",
          headline: `${daysRemaining}`,
          supporting: `${formatDate(project.endDate)} planned completion`,
          summary: getCardNarrative("daysRemaining", "what"),
          insight: getCardNarrative("daysRemaining", "interpretation"),
          status: statusMeta,
          metrics: [
            { label: "Days Remaining", value: `${daysRemaining}`, hint: daysRemaining === 0 ? "Completion window" : "Baseline runway" },
            { label: "Percent Complete", value: `${percentComplete.toFixed(0)}%`, hint: `${completed} completed • ${active} active` },
            { label: "At-Risk / Overdue", value: `${atRisk}/${overdueCount}`, hint: "Critical items that could delay finish" }
          ],
          bullets: [
            `${statusMeta.label} finish likelihood with ${daysRemaining} day(s) left.`,
            `${atRisk} at-risk and ${overdueCount} overdue activity(ies) must close to hit the plan.`,
            `Communicate schedule position to stakeholders and confirm readiness for go-live.`
          ]
        };
      default:
        return null;
    }
  }, [selectedScheduleCard, scheduleSignals, project, analytics]);

  const detailCardContent = useMemo(() => {
    if (!selectedDetailCard) return null;
    const totalTasks = analytics.totalTasks;
    const completedTasks = analytics.completedTasks;
    const atRiskCount = analytics.atRiskTasks;
    const overdueCount = analytics.overdueTasks;
    const avgProgress = Math.round(analytics.avgProgress);
    const onTrackCount = Math.max(analytics.onTrackTasks ?? totalTasks - completedTasks - atRiskCount, 0);
    const activeTaskCount = analytics.activeTasks ?? 0;
    const estimatedBudget = formatCurrency(analytics.totalEstimated);
    const actualBudget = formatCurrency(analytics.totalActual);
    const budgetVarianceValue = analytics.totalEstimated > 0 ? analytics.budgetVariance : 0;
    const budgetVariance = analytics.totalEstimated > 0 ? `${budgetVarianceValue.toFixed(1)}%` : "—";

    switch (selectedDetailCard) {
      case "totalTasks":
        return {
          title: "Total Scope",
          headline: `${totalTasks} activities`,
          summary: getCardNarrative("totalTasks", "what"),
          insight: getCardNarrative("totalTasks", "interpretation"),
          metrics: [
            { label: "Completed", value: `${completedTasks}`, hint: `${(completedTasks / Math.max(totalTasks, 1) * 100).toFixed(0)}% complete` },
            { label: "On Track", value: `${onTrackCount}`, hint: `${activeTaskCount} actively in progress` },
            { label: "At Risk / Overdue", value: `${atRiskCount}/${overdueCount}`, hint: "Critical workload" }
          ],
          bullets: [
            `${completedTasks} of ${totalTasks} activities are done.`,
            `${atRiskCount} activity(ies) flagged at risk and ${overdueCount} overdue.`,
            `Direct focus to clear blockers and rebalance resources.`
          ]
        };
      case "completedTasks":
        return {
          title: "Completed Activities",
          headline: `${completedTasks} done`,
          summary: getCardNarrative("completedTasks", "what"),
          insight: getCardNarrative("completedTasks", "interpretation"),
          metrics: [
            { label: "Share of Scope", value: `${(completedTasks / Math.max(totalTasks, 1) * 100).toFixed(0)}%`, hint: `${totalTasks} total activities` },
            { label: "In Progress", value: `${totalTasks - completedTasks}`, hint: "Remaining workload" },
            { label: "Average Progress", value: `${avgProgress}%`, hint: "Across all activities" }
          ],
          bullets: [
            `Throughput trending at ${avgProgress}% average completion.`,
            `Maintain cadence on ${totalTasks - completedTasks} active activities.`,
            `${atRiskCount} at-risk item(s) could impact momentum.`
          ]
        };
      case "atRiskTasks":
        return {
          title: "At-Risk Activities",
          headline: `${atRiskCount} flagged`,
          summary: getCardNarrative("atRiskTasks", "what"),
          insight: getCardNarrative("atRiskTasks", "interpretation"),
          metrics: [
            { label: "At-Risk", value: `${atRiskCount}`, hint: `${overdueCount} already overdue` },
            { label: "Remaining", value: `${totalTasks - completedTasks - atRiskCount}`, hint: "Still trending healthy" },
            { label: "Completed", value: `${completedTasks}`, hint: "Delivered work" }
          ],
          bullets: [
            `Escalate owners for each of the ${atRiskCount} at-risk activities.`,
            overdueCount > 0 ? `${overdueCount} activity(ies) have slipped—execute recovery plans.` : `Keep intervening early to avoid slippage.`,
            `Review dependencies and reinforce critical path coverage.`
          ]
        };
      case "overdueTasks":
        return {
          title: "Overdue Activities",
          headline: `${overdueCount} overdue`,
          summary: overdueCount === 0 ? "No overdue work detected." : `${overdueCount} activity(ies) have passed their planned finish date.`,
          insight: overdueCount === 0 ? "Keep tracking due dates daily to hold this position." : "Re-sequence or fast-track these items to prevent cascading delays.",
          metrics: [
            { label: "At-Risk", value: `${atRiskCount}`, hint: "Close to slipping" },
            { label: "Completed", value: `${completedTasks}`, hint: "Delivered work" },
            { label: "Remaining", value: `${totalTasks - completedTasks}`, hint: "Outstanding scope" }
          ],
          bullets: [
            overdueCount === 0 ? "Maintain proactive check-ins to keep this zero." : `Coordinate recovery plans for all ${overdueCount} overdue activity(ies).`,
            `${atRiskCount} activity(ies) are close behind—address root causes.`,
            `Communicate revised timelines to stakeholders when needed.`
          ]
        };
      case "estBudget":
        return {
          title: "Estimated Budget",
          headline: estimatedBudget,
          summary: "Sum of all activity-level planned costs.",
          insight: "Use this as the baseline when communicating budget consumption and forecast-to-complete.",
          metrics: [
            { label: "Actual Spend", value: actualBudget, hint: "Reported to date" },
            { label: "Variance", value: budgetVariance, hint: budgetVarianceValue > 0 ? "Over baseline" : budgetVarianceValue < 0 ? "Under baseline" : "On target" }
          ],
          bullets: [
            `Baseline approved funding totals ${estimatedBudget}.`,
            `Actual spend recorded: ${actualBudget}.`,
            budgetVarianceValue > 0 ? "Investigate overspend drivers and adjust forecast." : "Track savings opportunities and reinvest wisely."
          ]
        };
      case "actualCost":
        return {
          title: "Actual Cost",
          headline: actualBudget,
          summary: "Reported actual spend to date across all activities.",
          insight: "Compare against the estimate to spot run-rate changes early.",
          metrics: [
            { label: "Budget", value: estimatedBudget, hint: "Baseline" },
            { label: "Variance", value: budgetVariance, hint: budgetVarianceValue > 0 ? "Overspend" : budgetVarianceValue < 0 ? "Underspend" : "On plan" }
          ],
          bullets: [
            `Spend to date totals ${actualBudget}.`,
            `Variance vs. estimate: ${budgetVariance}.`,
            budgetVarianceValue > 0 ? "Coordinate with finance on mitigation / change requests." : "Use positive variance to accelerate priority work."
          ]
        };
      case "avgProgress":
        return {
          title: "Average Progress",
          headline: `${avgProgress}%`,
          summary: "Mean completion percentage across all scoped activities.",
          insight: "Track this alongside throughput to confirm the team is closing work, not just starting it.",
          metrics: [
            { label: "Completed", value: `${completedTasks}`, hint: "Closed work" },
            { label: "Active", value: `${totalTasks - completedTasks}`, hint: "In-flight activities" },
            { label: "At Risk", value: `${atRiskCount}`, hint: "Needs intervention" }
          ],
          bullets: [
            `Average completion is ${avgProgress}% across all work.`,
            `Reinforce daily standups to sustain throughput.`,
            `${atRiskCount} activity(ies) could reduce the average—clear blockers quickly.`
          ]
        };
      case "budgetVariance":
        return {
          title: "Budget Variance",
          headline: budgetVariance,
          summary: analytics.totalEstimated > 0 ? "Variance between actual and estimated cost." : "Budget variance requires estimated cost data.",
          insight: analytics.totalEstimated > 0 ? "Positive values signal overspend; negative values indicate underrun." : "Add estimates to unlock variance tracking.",
          metrics: [
            { label: "Budget", value: estimatedBudget, hint: "Baseline" },
            { label: "Actual", value: actualBudget, hint: "Spend to date" }
          ],
          bullets: [
            analytics.totalEstimated > 0 ? `Variance currently ${budgetVariance}.` : "Estimations missing for variance analysis.",
            budgetVarianceValue > 0 ? "Investigate overspend drivers and adjust forecasts." : budgetVarianceValue < 0 ? "Reallocate savings or pull in scope." : "Costs tracking exactly to plan." 
          ]
        };
      default:
        return null;
    }
  }, [selectedDetailCard, analytics, getCardNarrative]);

  const metricContent = useMemo(() => {
    if (!selectedMetric) return null;
    switch (selectedMetric) {
      case "criticalPath":
        return {
          title: "Critical Path Length",
          headline: `${scheduleMetrics.criticalPathLength || scheduleSignals.duration} days`,
          summary:
            "Approximate length of the zero-float sequence controlling the finish date.",
          insight:
            "Shorten the path by removing handoffs or overlapping dependent work where risk allows."
        };
      case "totalFloat":
        return {
          title: "Total Float",
          headline: `${scheduleMetrics.totalFloat.toFixed(1)} days`,
          summary: "Aggregate float available across all planned activities.",
          insight:
            "Use float to absorb slippage, but keep contingency for late-stage surprises."
        };
      case "parallelActivities":
        return {
          title: "Parallel Activities",
          headline: `${scheduleMetrics.parallelActivities}`,
          summary: "Activities currently active or at-risk in parallel.",
          insight:
            "High concurrency increases coordination cost—ensure owners have capacity."
        };
      case "riskScore":
        return {
          title: "Schedule Risk Score",
          headline: `${scheduleMetrics.riskScore.toFixed(1)} / 10`,
          summary:
            "Composite indicator combining at-risk throughput and overdue work.",
          insight:
            "Escalate when the score trends toward 7 or above; it signals systemic schedule pressure."
        };
      default:
        return null;
    }
  }, [selectedMetric, scheduleMetrics, scheduleSignals]);

  if (isLoading || projectsLoading) {
    return <ScheduleSkeleton />;
  }



  if ((projects?.length ?? 0) === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-24 pb-8">
          <Card className="border-dashed">
            <CardContent>
              <EmptyState
                icon={CalendarX2}
                title="No Projects Yet"
                description="Create your first project to build schedules and track milestones."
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

    return (

      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-24 pb-8">
          <Card className="border-dashed">
            <CardContent>
              <EmptyState
                icon={CalendarX2}
                title="Unable to Load Schedule"
                description="There was an error loading the project schedule data. Please try refreshing the page."
                action={
                  <Button onClick={() => window.location.reload()}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Refresh Page
                  </Button>
                }
              />
            </CardContent>
          </Card>
        </main>

      </div>

    );

  }

  if (!project) {
    return <ScheduleSkeleton />;
  }

  return (

    <div className="bg-background">

      {/* Header Navigation */}

      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">

        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">

          <div className="flex justify-between items-center h-16">

            <div className="flex items-center">

              <div className="flex-shrink-0 flex items-center">

                <Link href="/" className="flex items-center hover:opacity-90 transition-opacity" data-testid="link-logo-home" aria-label="Home">

                  <NivelLogo
                    className="h-10 w-10 flex-shrink-0"
                    data-testid="icon-logo"
                  />

                  <span className="text-xl font-bold text-foreground ml-3">Nivel</span>

              </Link>

              </div>

              <Navigation />

            </div>



            {/* Project Selector */}

            <div className="flex items-center space-x-4">

              <Select
                value={Number.isFinite(selectedProjectId) && selectedProjectId > 0 ? selectedProjectId.toString() : undefined}
                onValueChange={(value) => setSelectedProjectId(parseInt(value))}
              >

                <SelectTrigger className="w-auto max-w-[320px] h-9 rounded-full truncate">

                  <SelectValue placeholder="Select project" />

                </SelectTrigger>

                <SelectContent>

                  {(projects as Project[]).map((proj: Project) => (

                    <SelectItem key={proj.id} value={proj.id.toString()}>

                      {proj.name}

                    </SelectItem>

                  ))}

                </SelectContent>

              </Select>

              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">

                <span className="text-primary-foreground text-sm font-medium">{userInitials}</span>

              </div>

            </div>

          </div>

        </div>

      </header>



      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">

        <div className="space-y-4">

          {/* Page Header */}

          <div className="border-b border-border pb-6">

            <h1 className="text-3xl font-bold tracking-tight text-card-foreground">{project.name}: Project Schedule</h1>



            {/* Project Info */}

            <div className="flex items-center space-x-6 text-sm text-muted-foreground mt-4">

              <div className="flex items-center">

                <Calendar className="mr-2 h-4 w-4" />

                {formatDate(project.startDate)} - {formatDate(project.endDate)}

              </div>

              <div className="flex items-center">

                <DollarSign className="mr-2 h-4 w-4" />

                {formatCurrency(currentApprovedBudget)} Total Budget

              </div>

              <div className="flex items-center">

                <Clock className="mr-2 h-4 w-4" />

                {tasks.length} {tasks.length === 1 ? "Activity" : "Activities"}

              </div>

            </div>

          </div>



          {/* Project Cascade Button */}

          <div>

            <div className="flex items-center gap-4">

              <div className="flex items-center gap-2 text-sm text-muted-foreground">

                <Link href="/" className="hover:text-foreground transition-colors">Home</Link>

                <span>/</span>

                <span className="text-foreground font-medium">Project Schedule</span>

              </div>

              <div className="h-4 w-px bg-border" />

              <div className="flex items-center gap-2">

                <span className="text-sm text-muted-foreground">Project:</span>

                <Select
                  value={Number.isFinite(selectedProjectId) && selectedProjectId > 0 ? selectedProjectId.toString() : undefined}
                  onValueChange={(value) => setSelectedProjectId(parseInt(value))}
                >

                  <SelectTrigger className="w-auto max-w-[320px] h-9 rounded-full truncate">

                    <SelectValue placeholder="Select a project" />

                  </SelectTrigger>

                  <SelectContent>

                    <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">Active Projects</div>

                    {projects?.map((proj: any) => (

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



            <Card className="bg-card -mt-2">
              <div className="px-6 border-b bg-card">
              <nav className="-mb-px flex space-x-6">
                  {([VIEW_MODES.TASKS, VIEW_MODES.PROGRESS, VIEW_MODES.SPLIT, VIEW_MODES.CALENDAR] as ScheduleView[]).map((view) => (
                    <button
                      key={view}
                      onClick={() => setActiveView(view)}
                      className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeView === view
                          ? 'border-primary text-primary'
                          : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                      }`}
                    >
                    {view === VIEW_MODES.TASKS ? 'Activity List' :
                       view === VIEW_MODES.SPLIT ? 'Gantt & Grid' :
                     view === VIEW_MODES.PROGRESS ? 'Project Progress' :
                       view === VIEW_MODES.CALENDAR ? 'Calendar' : view}
                    </button>
                  ))}
                </nav>
              </div>

              {activeView === VIEW_MODES.CALENDAR ? (
                <CardContent className="p-0">
                  <div className="p-6">
                    <div className="h-[calc(100vh-180px)]">
                      <CalendarView
                        tasks={tasks}
                        filteredTasks={filteredTasks}
                        project={project}
                        earnedValueMetrics={earnedValueMetrics}
                        headerless={false}
                        searchTerm={searchTerm}
                        setSearchTerm={setSearchTerm}
                        activeFilters={activeFilters}
                        setActiveFilters={setActiveFilters}
                        openMilestoneDrawer={openMilestoneDrawer}
                      />
                    </div>
                  </div>
                </CardContent>
              ) : activeView === VIEW_MODES.TASKS ? (
                <CardContent className="p-6">
                  <div className="space-y-6">
                  <section className="rounded-3xl border border-border/60 bg-gradient-to-br from-card via-card to-muted/40 p-6 shadow-lg">
                    {/* Title and Dynamic Recommendation at the top */}
                    <div className="mb-6 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <h2 className="text-3xl font-semibold text-card-foreground">Execution Command Deck</h2>
                          <ClipboardList className="h-5 w-5 text-primary" />
                          <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${heroStatusMeta.badge}`}>
                            {heroStatusMeta.label}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button onClick={handleAddTask} size="sm" className="rounded-full">
                            Add activity
                          </Button>
                          <Button variant="secondary" onClick={handleUpdateProgress} size="sm" className="rounded-full">
                            Update progress
                          </Button>
                          <Button variant="outline" onClick={handleLogExpense} size="sm" className="rounded-full">
                            Log expense
                          </Button>
                          <button
                            type="button"
                            onClick={handleRefreshData}
                            className="inline-flex items-center gap-1.5 h-9 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
                          >
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                          </button>
                        </div>
                      </div>
                      <p className="max-w-3xl text-sm text-muted-foreground">{heroMessage}</p>
                    </div>

                    {/* Everything else below */}
                    <div className="grid gap-4 lg:grid-cols-3 items-stretch">
                        <div className="lg:col-span-2 flex flex-col">
                          <div className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2 items-stretch">
                            <Card className="rounded-xl border border-border/60 bg-gradient-to-br from-card via-card to-primary/5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col h-full">
                              <CardContent className="p-4 flex flex-col flex-1">
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-lg bg-primary/10">
                                      <Gauge className="h-4 w-4 text-primary" />
                                    </div>
                                    <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Work Progress</span>
                                  </div>
                                </div>
                                <div className="mb-3 flex-1 min-h-[120px] flex flex-col">
                                  <div className="flex items-baseline gap-2 mb-1.5">
                                    <span className="text-2xl font-bold text-card-foreground">{Math.round(scheduleSignals.percentComplete)}%</span>
                                    <span className="text-xs font-semibold text-muted-foreground">
                                      vs target {Math.round((scheduleSignals.daysElapsed / scheduleSignals.duration) * 100)}%
                                    </span>
                                  </div>
                                  <div className="h-2 rounded-full bg-muted/60 overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-gradient-to-r from-primary to-primary/80 transition-all duration-500"
                                      style={{ width: `${Math.min(100, Math.max(0, scheduleSignals.percentComplete))}%` }}
                                    />
                                  </div>
                                  <p className="text-[10px] text-muted-foreground mt-1">Target {Math.round((scheduleSignals.daysElapsed / scheduleSignals.duration) * 100)}%</p>
                                </div>
                                <div className="pt-3 border-t border-border/50">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-[10px] text-muted-foreground">Days left</p>
                                      <p className="text-sm font-semibold text-card-foreground">{scheduleSignals.daysRemaining}</p>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-[10px] text-muted-foreground">Target</p>
                                      <p className="text-xs font-medium text-card-foreground">
                                        {project ? formatDate(project.endDate, "short") : "TBD"}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>

                            <Card className="rounded-xl border border-border/60 bg-gradient-to-br from-card via-card to-rose-500/5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col h-full">
                              <CardContent className="p-4 flex flex-col flex-1">
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-500/10">
                                      <Shield className="h-4 w-4 text-rose-600" />
                                    </div>
                                    <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Risk Management</span>
                                  </div>
                                </div>
                                <div className="space-y-2 mb-3 flex-1 min-h-[120px] flex flex-col">
                                  <div className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/50">
                                    <div className="flex items-center gap-1.5">
                                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                                      <span className="text-xs font-medium text-muted-foreground">At Risk</span>
                                    </div>
                                    <span className="text-xl font-bold text-rose-600">{scheduleSignals.atRisk}</span>
                                  </div>
                                  {riskCounts.Critical > 0 && (
                                    <div className="flex items-center justify-between p-2 rounded-lg bg-red-50/50 border border-red-200/50">
                                      <div className="flex items-center gap-1.5">
                                        <div className="h-1.5 w-1.5 rounded-full bg-red-600 animate-pulse" />
                                        <span className="text-xs font-medium text-red-700">Critical</span>
                                      </div>
                                      <span className="text-lg font-bold text-red-600">{riskCounts.Critical}</span>
                                    </div>
                                  )}
                                  {riskCounts.High > 0 && (
                                    <div className="flex items-center justify-between p-2 rounded-lg bg-amber-50/50 border border-amber-200/50">
                                      <div className="flex items-center gap-1.5">
                                        <div className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                                        <span className="text-xs font-medium text-amber-700">High</span>
                                      </div>
                                      <span className="text-lg font-bold text-amber-600">{riskCounts.High}</span>
                                    </div>
                                  )}
                                  {riskCounts.Critical === 0 && riskCounts.High === 0 && scheduleSignals.atRisk === 0 && (
                                    <div className="flex items-center justify-center p-2 rounded-lg bg-emerald-50/50 border border-emerald-200/50">
                                      <CheckCircle2 className="h-4 w-4 text-emerald-600 mr-1.5" />
                                      <span className="text-xs font-medium text-emerald-700">All clear</span>
                                    </div>
                                  )}
                                </div>
                                <div className="pt-3 border-t border-border/50">
                                  <Button
                                    variant={riskCounts.Critical > 0 ? "destructive" : "outline"}
                                    size="sm"
                                    className="w-full justify-between h-8 text-xs group"
                                    onClick={() => setRiskDrawerOpen(true)}
                                  >
                                    <span className="text-xs font-medium">
                                      Review {riskCounts.Critical + riskCounts.High + riskCounts.Medium} risk
                                      {riskCounts.Critical + riskCounts.High + riskCounts.Medium !== 1 ? "s" : ""}
                                    </span>
                                    <ChevronRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                                  </Button>
                                </div>
                              </CardContent>
                            </Card>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-stretch">
                              {commandDeckStats.map((stat) => (
                                <div key={stat.label} className="rounded-2xl border border-border/60 bg-card/80 p-4 shadow-sm flex flex-col h-full">
                                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                                  <p
                                    className={`text-2xl font-semibold ${
                                      stat.tone === "danger"
                                        ? "text-rose-600"
                                        : stat.tone === "warning"
                                        ? "text-amber-600"
                                        : stat.tone === "success"
                                        ? "text-emerald-600"
                                        : "text-card-foreground"
                                    }`}
                                  >
                                    {stat.value}
                                  </p>
                                  <p className="text-xs text-muted-foreground">{stat.hint}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-3 mt-auto pt-4">
                            <div className="rounded-2xl border border-border/60 bg-card/90 p-4 shadow-sm">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Budget used</p>
                              <p className="text-lg font-semibold text-card-foreground">{budgetStats.usedLabel}</p>
                            </div>
                            <div className="rounded-2xl border border-border/60 bg-card/90 p-4 shadow-sm">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Burn rate</p>
                              <p className={`text-lg font-semibold ${burnRateStats.tone}`}>{burnRateStats.monthlyRate}/mo</p>
                              <p className="text-xs text-muted-foreground mt-0.5">{burnRateStats.dailyRate}/day</p>
                            </div>
                            <div className="rounded-2xl border border-border/60 bg-card/90 p-4 shadow-sm">
                              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Remaining</p>
                              <p className={`text-lg font-semibold ${budgetStats.remainingTone}`}>{budgetStats.remainingLabel}</p>
                            </div>
                          </div>
                        </div>

                        <Card className="rounded-xl border border-border/60 bg-card/80 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col">
                          <CardHeader className="space-y-1.5 pb-2 flex-shrink-0">
                            <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
                              Escalation queue
                            </CardDescription>
                            <CardTitle className="text-base">Critical follow-ups</CardTitle>
                            <p className="text-[11px] text-muted-foreground">
                              Auto-curated list of at-risk or near-term work that needs a check-in.
                            </p>
                          </CardHeader>
                          <CardContent className={`space-y-2 pb-4 ${urgentTasks.length > 4 ? "max-h-[320px] overflow-y-auto" : ""}`}>
                            {urgentTasks.length === 0 ? (
                              <div className="rounded-2xl border border-dashed border-border/70 p-3 text-sm text-muted-foreground">
                                All active activities are pacing within the next five days.
                              </div>
                            ) : (
                              urgentTasks.map((entry) => {
                                const dueLabel =
                                  entry.daysRemaining < 0
                                    ? `${Math.abs(entry.daysRemaining)}d overdue`
                                    : entry.daysRemaining === 0
                                    ? "Due today"
                                    : `${entry.daysRemaining}d remaining`;
                                return (
                                  <button
                                    key={entry.task.id ?? entry.task.name}
                                    type="button"
                                    onClick={() => handleTaskInspect(entry.task)}
                                    className="w-full rounded-xl border border-border/60 bg-card/90 p-2.5 text-left transition hover:-translate-y-0.5 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-card-foreground line-clamp-1">
                                          {entry.task.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                          Due {formatDate(entry.dueDate)} • {dueLabel}
                                        </p>
                                      </div>
                                      <Badge
                                        className={`text-[10px] font-medium flex-shrink-0 ${
                                          entry.status === "at-risk" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"
                                        }`}
                                      >
                                        {entry.status === "at-risk" ? "At Risk" : "Due soon"}
                                      </Badge>
                                    </div>
                                  </button>
                                );
                              })
                            )}
                          </CardContent>
                        </Card>
                      </div>

                    <div className="mt-4 rounded-2xl border border-border/60 bg-card/85 p-2 shadow-inner">
                      <div className="flex flex-wrap items-center justify-end gap-2 text-sm text-muted-foreground">
                        <div className="flex flex-wrap items-center gap-2">
                          {tradeFilter && (
                            <Button variant="ghost" size="sm" className="rounded-full text-xs" onClick={() => setTradeFilter(null)}>
                              Clear trade
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-full text-xs"
                            onClick={handleResetTaskFilters}
                          >
                            Reset filters
                          </Button>
                        </div>
                      </div>
                      <TaskListEfficient
                        variant="embedded"
                        tasks={tasks ?? []}
                        onEditTask={handleTaskInspect}
                            initialFilter={taskFilter}
                            onFilterChange={(filter) => {
                              setTaskFilter(filter);
                              focusTasksTab();
                            }}
                            tradeFilter={tradeFilter || undefined}
                            onTradeFilterChange={(trade) => setTradeFilter(trade)}
                            projectEndDate={project?.endDate}
                            changeOrders={changeOrders}
                          />
                    </div>
                  </section>

                    {project && tasks && (
                      <div className="xl:flex xl:justify-end">
                        <div className="space-y-4 xl:sticky xl:top-32 xl:w-[360px]">
                      <ProjectSidebar
                        project={project}
                        tasks={tasks}
                        riskCounts={riskCounts}
                        onFilterByTrade={handleFilterByTrade}
                        currentApprovedBudget={currentApprovedBudget}
                      />
                    </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              ) : (
                <CardContent className="p-6">
                  {activeView === VIEW_MODES.PROGRESS && (
                    <ProgressView
                      tasks={tasks}
                      filteredTasks={filteredTasks}
                      project={project}
                      earnedValueMetrics={earnedValueMetrics}
                      currentApprovedBudget={currentApprovedBudget}
                      changeOrders={changeOrders}
                      openScheduleCardDialog={openScheduleCardDialog}
                      openDetailCardDialog={openDetailCardDialog}
                      openMilestoneDrawer={openMilestoneDrawer}
                      searchTerm={searchTerm}
                      setSearchTerm={setSearchTerm}
                      activeFilters={activeFilters}
                      setActiveFilters={setActiveFilters}
                    />
                  )}
                  {activeView === VIEW_MODES.SPLIT && (
                    <SplitView
                      tasks={tasks}
                      filteredTasks={filteredTasks}
                      project={project}
                      earnedValueMetrics={earnedValueMetrics}
                      currentApprovedBudget={currentApprovedBudget}
                      changeOrders={changeOrders}
                      updateTask={updateTask}
                      updateTaskProgress={updateTaskProgress}
                      openDetailCardDialog={openDetailCardDialog}
                      openMetricDialog={openMetricDialog}
                      searchTerm={searchTerm}
                      setSearchTerm={setSearchTerm}
                      activeFilters={activeFilters}
                      setActiveFilters={setActiveFilters}
                    />
                  )}
                </CardContent>
              )}
            </Card>

        </div>

      </main>

      <SyncConflictDialog
        open={syncConflictDialogOpen}
        onOpenChange={setSyncConflictDialogOpen}
        conflicts={syncConflicts}
        onResolve={resolveSyncConflict}
      />

      {/* Schedule Card Explanation Dialog */}
      <Dialog open={selectedScheduleCard !== null} onOpenChange={(open) => {
        if (!open) {
          handleScheduleCardDialogClose();
        }
      }}>
        <DialogContent className="max-w-xl">
          {scheduleCardContent ? (
            <>
              <DialogHeader>
                <DialogTitle>{scheduleCardContent.title}</DialogTitle>
                {scheduleCardContent.supporting && (
                  <DialogDescription>{scheduleCardContent.supporting}</DialogDescription>
                )}
              </DialogHeader>
              <div className="space-y-5">
                <div>
                  {scheduleCardContent.status && (
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        scheduleCardContent.status.tone === "positive"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : scheduleCardContent.status.tone === "warning"
                          ? "border-amber-200 bg-amber-50 text-amber-700"
                          : scheduleCardContent.status.tone === "danger"
                          ? "border-red-200 bg-red-50 text-red-700"
                          : "border-blue-200 bg-blue-50 text-blue-700"
                      }`}
                    >
                      {scheduleCardContent.status.label}
                    </span>
                  )}
                  <div className="mt-2 text-3xl font-bold text-primary">{scheduleCardContent.headline}</div>
                  {scheduleCardContent.summary && (
                    <p className="mt-2 text-sm text-foreground">{scheduleCardContent.summary}</p>
                  )}
                  {scheduleCardContent.insight && (
                    <p className="mt-1 text-sm text-muted-foreground">{scheduleCardContent.insight}</p>
                  )}
                </div>

                {scheduleCardContent.metrics?.length ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {scheduleCardContent.metrics.map((metric) => (
                      <div
                        key={`${scheduleCardContent.title}-${metric.label}`}
                        className="rounded-lg border border-border bg-muted/40 p-3"
                      >
                        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{metric.label}</div>
                        <div className="text-lg font-semibold text-card-foreground">{metric.value}</div>
                        {metric.hint && (
                          <div className="text-xs text-muted-foreground mt-1">{metric.hint}</div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}

                {scheduleCardContent.bullets?.length ? (
                  <ul className="space-y-2 text-sm text-foreground">
                    {scheduleCardContent.bullets.map((item, idx) => (
                      <li key={`${scheduleCardContent.title}-bullet-${idx}`} className="flex items-start gap-2">
                        <ArrowRight className="mt-1 h-3 w-3 text-muted-foreground" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">Select a dashboard card to see more detail.</p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={selectedDetailCard !== null} onOpenChange={(open) => {
        if (!open) {
          handleDetailCardDialogClose();
        }
      }}>
        <DialogContent className="max-w-xl">
          {detailCardContent ? (
            <>
              <DialogHeader>
                <DialogTitle>{detailCardContent.title}</DialogTitle>
                {detailCardContent.summary && (
                  <DialogDescription>{detailCardContent.summary}</DialogDescription>
                )}
              </DialogHeader>
              <div className="space-y-5">
                <div className="text-2xl font-semibold text-card-foreground">{detailCardContent.headline}</div>
                {detailCardContent.insight && (
                  <p className="text-sm text-muted-foreground">{detailCardContent.insight}</p>
                )}

                {detailCardContent.metrics?.length ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detailCardContent.metrics.map((metric) => (
                      <div
                        key={`${detailCardContent.title}-${metric.label}`}
                        className="rounded-lg border border-border bg-muted/40 p-3"
                      >
                        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{metric.label}</div>
                        <div className="text-lg font-semibold text-card-foreground">{metric.value}</div>
                        {metric.hint && <div className="text-xs text-muted-foreground mt-1">{metric.hint}</div>}
                      </div>
                    ))}
                  </div>
                ) : null}

                {detailCardContent.bullets?.length ? (
                  <ul className="space-y-2 text-sm text-foreground">
                    {detailCardContent.bullets.map((item, idx) => (
                      <li key={`${detailCardContent.title}-bullet-${idx}`} className="flex items-start gap-2">
                        <ArrowRight className="mt-1 h-3 w-3 text-muted-foreground" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">Select a detail card to view supporting information.</p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={selectedMetric !== null} onOpenChange={(open) => {
        if (!open) {
          setSelectedMetric(null);
        }
      }}>
        <DialogContent className="max-w-xl">
          {metricContent ? (
            <>
              <DialogHeader>
                <DialogTitle>{metricContent.title}</DialogTitle>
                <DialogDescription>These values update with the latest project data.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="text-2xl font-semibold">{metricContent.headline}</div>
                <p className="text-sm text-foreground">{metricContent.summary}</p>
                <p className="text-sm text-muted-foreground">{metricContent.insight}</p>
              </div>
            </>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">Select a metric to inspect schedule health.</p>
          )}
        </DialogContent>
      </Dialog>

      {/* Task Detail Drawer V2 (for task tab) */}
      <TaskDetailDrawerV2
        task={selectedTask}
        open={taskDrawerOpen}
        onOpenChange={(open) => {
          setTaskDrawerOpen(open);
          if (!open) {
            setSelectedTaskId(null);
            setSelectedMilestone(null);
          }
        }}
        projectId={selectedProjectId}
      />

      {/* Add Task Dialog */}
      <AddTaskDialog
        projectId={selectedProjectId}
        projectName={project?.name || "Project"}
        open={addTaskDialogOpen}
        onOpenChange={setAddTaskDialogOpen}
      />

      {/* Progress Update Dialog */}
      <ProgressUpdateDialog
        tasks={tasks || []}
        open={progressUpdateDialogOpen}
        onOpenChange={setProgressUpdateDialogOpen}
      />

      {/* Expense Log Dialog */}
      <ExpenseLogDialog
        tasks={tasks || []}
        open={expenseLogDialogOpen}
        onOpenChange={setExpenseLogDialogOpen}
      />

      {/* Milestone Drawer (for other views like Progress, Calendar) */}
      <Drawer
        open={milestoneDrawerOpen}
        onOpenChange={(open) => {
          setMilestoneDrawerOpen(open);
          if (!open) setSelectedMilestone(null);
        }}
      >
        <DrawerContent
          className="w-full max-w-[46.5rem] ml-auto overflow-hidden rounded-t-2xl border-l border-gray-200 border-t-4 bg-white shadow-xl"
          style={{ borderTopColor: statusToken?.accentColor ?? '#e5e7eb' }}
        >
          <div className="flex max-h-[85vh] min-h-0 flex-col">
            <DrawerHeader className="border-b border-gray-200 bg-gradient-to-b from-white to-gray-50 pb-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <DrawerTitle className="text-2xl font-semibold text-gray-900">
                    {selectedMilestone && (
                      <InlineEditable
                        value={selectedMilestone.title || selectedMilestone.name || ''}
                        onCommit={handleTaskTitleCommit}
                        format={(v) => v}
                        parse={(raw) => raw.trim() || null}
                        ariaLabel="Activity name"
                        className="text-2xl font-semibold text-gray-900"
                        onValidationError={showValidationError}
                        onValidationWarning={showValidationWarning}
                        invalidMessage="Enter an activity name before saving."
                      />
                    )}
                    {!selectedMilestone && 'Milestone Details'}
                  </DrawerTitle>
                  {selectedMilestone?.description && (
                    <DrawerDescription className="mt-2 text-sm text-gray-600">
                      {selectedMilestone.description}
                    </DrawerDescription>
                  )}
                </div>
                {statusToken && (
                  <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${statusToken.badge}`}>
                    {statusToken.label}
                  </span>
                )}
              </div>
              {selectedMilestone && selectedMilestoneLastUpdatedBy && selectedMilestone.lastModifiedAt && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Last updated by {selectedMilestoneLastUpdatedBy} on {format(new Date(selectedMilestone.lastModifiedAt), 'MMM dd, yyyy \'at\' h:mm a')}
                </div>
              )}
              {selectedMilestone && (
                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-gray-600">
                  {hasUnsavedChanges && (
                    <span className="inline-flex items-center rounded-full bg-blue-600 px-3 py-1 text-xs font-medium text-white shadow-sm">
                      Saving...
                    </span>
                  )}
                  {selectedMilestone.startDate && (
                    <div className="flex items-center gap-2">
                      <CalendarDays className="h-4 w-4 text-blue-500" />
                      <span>Start {formatDate(selectedMilestone.startDate)}</span>
                    </div>
                  )}
                  {selectedMilestone.targetDate && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-amber-500" />
                      <span>Target {formatDate(selectedMilestone.targetDate)}</span>
                    </div>
                  )}
                  {selectedMilestone.actualDate && (
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-green-600" />
                      <span>Actual {formatDate(selectedMilestone.actualDate)}</span>
                    </div>
                  )}
                </div>
              )}
            </DrawerHeader>
            <div className="flex-1 overflow-y-auto bg-gray-50 px-6 py-6">
              {selectedMilestone ? (
                <div className="space-y-6">
                  <section className="grid gap-5 sm:grid-cols-2">
                    <DrawerMetricCard
                      label="Progress"
                      icon={<Activity className="h-4 w-4" />}
                      accent="blue"
                      value={
                        <div className="flex items-baseline gap-2">
                          <InlineEditable
                            value={milestoneProgress}
                            onCommit={handleProgressCommit}
                            format={(v) => `${v}%`}
                            parse={(raw) => {
                              const num = parseFloat(raw.replace('%', '').trim());
                              return Number.isNaN(num) ? null : num;
                            }}
                            ariaLabel="Progress percentage"
                            className="text-2xl font-semibold text-gray-900"
                            onValidationError={showValidationError}
                            onValidationWarning={showValidationWarning}
                            invalidMessage="Enter a number between 0 and 100."
                          />
                          <span className="text-xs font-medium text-gray-500">Complete</span>
                        </div>
                      }
                    >
                      <div className="mt-3 h-2 w-full rounded-full bg-slate-100">
                        <div
                          className={`h-2 rounded-full ${statusToken?.bar ?? 'bg-blue-500'}`}
                          style={{ width: `${Math.max(milestoneProgress, 2)}%` }}
                        />
                      </div>
                    </DrawerMetricCard>

                    <DrawerMetricCard
                      label="Timeline"
                      icon={<CalendarDays className="h-4 w-4" />}
                      accent="indigo"
                    >
                      <ul className="mt-3 space-y-2 text-sm text-gray-700">
                        {selectedMilestone.startDate && (
                          <li>
                            <span className="font-medium text-gray-600">Start</span> · <InlineEditable
                              value={selectedMilestone.startDate ? coerceIsoDate(selectedMilestone.startDate) : ''}
                              onCommit={(isoValue) => handleTimelineCommit('startDate', isoValue)}
                              format={(v) => (v ? formatDate(v) : '')}
                              parse={(raw) => {
                                const parsed = new Date(raw);
                                return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
                              }}
                              ariaLabel="Start date"
                              className="text-sm text-gray-700"
                              onValidationError={showValidationError}
                              onValidationWarning={showValidationWarning}
                              invalidMessage="Enter a valid date (e.g., 2025-03-15)."
                            />
                          </li>
                        )}
                        {selectedMilestone.targetDate && (
                          <li>
                            <span className="font-medium text-gray-600">Target</span> · <InlineEditable
                              value={selectedMilestone.targetDate ? coerceIsoDate(selectedMilestone.targetDate) : ''}
                              onCommit={(isoValue) => handleTimelineCommit('targetDate', isoValue)}
                              format={(v) => (v ? formatDate(v) : '')}
                              parse={(raw) => {
                                const parsed = new Date(raw);
                                return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
                              }}
                              ariaLabel="Target date"
                              className="text-sm text-gray-700"
                              onValidationError={showValidationError}
                              onValidationWarning={showValidationWarning}
                              invalidMessage="Enter a valid date (e.g., 2025-03-15)."
                            />
                          </li>
                        )}
                        {selectedMilestone.actualDate && (
                          <li>
                            <span className="font-medium text-gray-600">Actual</span> · {formatDate(selectedMilestone.actualDate)}
                          </li>
                        )}
                      </ul>
                    </DrawerMetricCard>

                    {hasBudgetData && (
                      <DrawerMetricCard
                        label="Budget"
                        icon={<BarChart3 className="h-4 w-4" />}
                        accent="emerald"
                        value={
                          milestoneBudgetPlanned != null
                            ? formatCurrency(milestoneBudgetPlanned)
                            : milestoneBudgetActual != null
                            ? formatCurrency(milestoneBudgetActual)
                            : '—'
                        }
                      >
                        <dl className="mt-3 space-y-2 text-sm text-gray-700">
                          {milestoneBudgetPlanned != null && (
                            <div className="flex items-center justify-between">
                              <dt className="text-gray-600">Planned</dt>
                              <dd className="font-semibold text-gray-900">
                                <InlineEditable
                                  value={milestoneBudgetPlanned}
                                  onCommit={(amount) => handleBudgetCommit('planned', amount)}
                                  format={(v) => formatCurrency(v)}
                                  parse={(raw) => {
                                    const cleaned = raw.replace(/[$,]/g, '').trim();
                                    const num = parseFloat(cleaned);
                                    return Number.isNaN(num) ? null : num;
                                  }}
                                  ariaLabel="Planned budget"
                                  className="font-semibold text-gray-900"
                                  onValidationError={showValidationError}
                                  onValidationWarning={showValidationWarning}
                                  invalidMessage="Enter a valid dollar amount."
                                />
                              </dd>
                            </div>
                          )}
                          {milestoneBudgetActual != null && (
                            <div className="flex items-center justify-between">
                              <dt className="text-gray-600">Actual</dt>
                              <dd className="font-semibold text-gray-900">
                                <InlineEditable
                                  value={milestoneBudgetActual}
                                  onCommit={(amount) => handleBudgetCommit('actual', amount)}
                                  format={(v) => formatCurrency(v)}
                                  parse={(raw) => {
                                    const cleaned = raw.replace(/[$,]/g, '').trim();
                                    const num = parseFloat(cleaned);
                                    return Number.isNaN(num) ? null : num;
                                  }}
                                  ariaLabel="Actual budget"
                                  className="font-semibold text-gray-900"
                                  onValidationError={showValidationError}
                                  onValidationWarning={showValidationWarning}
                                  invalidMessage="Enter a valid dollar amount."
                                />
                              </dd>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">Adjust Budget</dt>
                            <dd className="font-semibold text-gray-900">
                              <InlineEditable
                                value={budgetAdjustmentDraft}
                                onCommit={handleBudgetAdjustmentLineCommit}
                                format={(v) => (v === 0 ? '' : `${v > 0 ? '+' : '-'}${formatCurrency(Math.abs(v))}`)}
                                parse={(raw) => {
                                  const cleaned = raw.replace(/[$,]/g, '').trim();
                                  const num = parseFloat(cleaned);
                                  return Number.isNaN(num) ? null : num;
                                }}
                                ariaLabel="Adjust planned budget"
                                placeholder="+/- amount"
                                className="font-semibold text-gray-900"
                                onValidationError={showValidationError}
                                invalidMessage="Enter a positive or negative amount to adjust the budget."
                              />
                            </dd>
                          </div>
                          <div className="flex items-center justify-between">
                            <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">Adjust Actual</dt>
                            <dd className="font-semibold text-gray-900">
                              <InlineEditable
                                value={expenseAdjustmentDraft}
                                onCommit={handleActualAdjustmentLineCommit}
                                format={(v) => (v === 0 ? '' : `${v > 0 ? '+' : '-'}${formatCurrency(Math.abs(v))}`)}
                                parse={(raw) => {
                                  const cleaned = raw.replace(/[$,]/g, '').trim();
                                  const num = parseFloat(cleaned);
                                  return Number.isNaN(num) ? null : num;
                                }}
                                ariaLabel="Adjust actual spend"
                                placeholder="+/- amount"
                                className="font-semibold text-gray-900"
                                onValidationError={showValidationError}
                                invalidMessage="Enter a positive or negative amount to adjust actual cost."
                              />
                            </dd>
                          </div>
                        </dl>
                      </DrawerMetricCard>
                    )}

                    {selectedMilestone.health && (
                      <DrawerMetricCard
                        label="Health"
                        icon={<HeartPulse className="h-4 w-4" />}
                        accent="amber"
                        value={<span className="capitalize text-gray-900">{selectedMilestone.health.replace('-', ' ')}</span>}
                      >
                        <p className="mt-3 text-xs text-gray-600">
                          Snapshot derived from activity progress in the Project Progress view.
                        </p>
                      </DrawerMetricCard>
                    )}
                  </section>

                  {(selectedMilestone.progressNarrative || selectedMilestone.nextStep || selectedMilestone.lastNote) && (
                    <section className="grid gap-5 sm:grid-cols-2">
                      {selectedMilestone.progressNarrative && (
                        <DrawerMetricCard
                          label="Progress Update"
                          icon={<ClipboardList className="h-4 w-4" />}
                          accent="slate"
                        >
                          <p className="mt-3 text-sm leading-relaxed text-gray-700">{selectedMilestone.progressNarrative}</p>
                        </DrawerMetricCard>
                      )}
                      {selectedMilestone.nextStep && (
                        <DrawerMetricCard
                          label="Next Action"
                          icon={<Lightbulb className="h-4 w-4" />}
                          accent="blue"
                        >
                          <p className="mt-3 text-sm leading-relaxed text-gray-700">{selectedMilestone.nextStep}</p>
                        </DrawerMetricCard>
                      )}
                      {selectedMilestone.lastNote && (
                        <DrawerMetricCard
                          label="Latest Note"
                          icon={<MessageCircle className="h-4 w-4" />}
                          accent="indigo"
                        >
                          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">{selectedMilestone.lastNote}</p>
                        </DrawerMetricCard>
                      )}
                    </section>
                  )}

                  {(selectedMilestone.predecessors?.length || selectedMilestone.successors?.length) && (
                    <section className="grid gap-5 sm:grid-cols-2">
                      {selectedMilestone.predecessors?.length ? (
                        <DrawerMetricCard
                          label="Predecessor Activities"
                          icon={<GitBranch className="h-4 w-4" />}
                          accent="indigo"
                        >
                          <ul className="mt-3 space-y-2 text-sm text-gray-700">
                            {selectedMilestone.predecessors.map((pred: any) => (
                              <li key={`pred-${pred.id}`}>
                                <div className="font-medium text-gray-900">{pred.title}</div>
                                {pred.targetDate && (
                                  <div className="text-xs text-gray-500">Target {formatDate(pred.targetDate)}</div>
                                )}
                              </li>
                            ))}
                          </ul>
                        </DrawerMetricCard>
                      ) : null}

                      {selectedMilestone.successors?.length ? (
                        <DrawerMetricCard
                          label="Dependent Activities"
                          icon={<ArrowRight className="h-4 w-4" />}
                          accent="blue"
                        >
                          <ul className="mt-3 space-y-2 text-sm text-gray-700">
                            {selectedMilestone.successors.map((succ: any) => (
                              <li key={`succ-${succ.id}`}>
                                <div className="font-medium text-gray-900">{succ.title}</div>
                                {succ.targetDate && (
                                  <div className="text-xs text-gray-500">Target {formatDate(succ.targetDate)}</div>
                                )}
                              </li>
                            ))}
                          </ul>
                        </DrawerMetricCard>
                      ) : null}
                    </section>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-500">Select a milestone to view additional context.</p>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      <RiskAlertsDrawer
        tasks={tasks}
        projectEndDate={project?.endDate || new Date()}
        open={riskDrawerOpen}
        onOpenChange={setRiskDrawerOpen}
        onFilterByTrade={handleFilterByTrade}
        projectBudget={currentApprovedBudget}
        onEditTask={(task) => {
          setSelectedTaskId(task.id);
          setTaskDrawerOpen(true);
        }}
      />
    </div>
  );
}
