import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useEffect, useState } from "react";
import { useProjectSSE } from '@/hooks/use-sse';
import { usePageVisibility } from '@/hooks/use-page-visibility';
import { Task, Project, ChangeOrder } from "@shared/schema";
import { calculateEarnedValueWithTrends } from "@/lib/earned-value";
import { calculateCPM } from "@/lib/cpm-calculations";
import { resolveCPMRequiredFinishDate } from "@/lib/cpm-deadline";
import { useToast } from "@/hooks/use-toast";
import { safeParseNumber } from "@/lib/project-validation";
import { QUERY_KEYS } from "@/lib/constants";
import { ApiRequestError } from "@/lib/api-errors";
import { 
  analyzeProjectContext, 
  calculateAdaptiveThresholds, 
  getOptimalRefreshStrategy 
} from "@/lib/dynamic-behavior-engine";

/**
 * UNIFIED PROJECT DATA MANAGEMENT SYSTEM
 * 
 * This is the SINGLE SOURCE OF TRUTH for all project data across the entire application.
 * All components on all pages must use this hook to ensure perfect synchronization.
 * 
 * Features:
 * - React Query as primary data source
 * - Automatic cache invalidation on mutations
 * - Real-time calculated metrics
 * - Synchronized across all pages and components
 * - Optimistic updates for instant UI feedback
 */

interface SnapshotStatus {
  count: number;
  lastSnapshotDate: string | null;
  lastSnapshotDaysAgo: number | null;
  autoSnapshotsEnabled: boolean;
}

interface ChangeOrderInsights {
  pendingTotal: number;
  pendingCount: number;
  approvedTotal: number;
  approvedCount: number;
  rejectedCount: number;
}

type SyncConflictType = "progress" | "cost" | "status" | "dates";
type SyncConflictResolution = "keep-local" | "keep-server" | "merge";

interface SyncConflictData {
  taskId: number;
  taskName: string;
  localValue: unknown;
  serverValue: unknown;
  conflictType: SyncConflictType;
  lastModified: {
    local: Date;
    server: Date;
  };
}

interface UnifiedProjectData {
  // Raw server data
  project: Project | undefined;
  tasks: Task[];
  changeOrders: ChangeOrder[];
  isLoading: boolean;
  error: any;
  
  // Calculated metrics (auto-updated)
  earnedValueMetrics: any;
  earnedValueMetricsWithTrends: any;
  cpmTasks: Task[];
  percentComplete: number;
  budgetUtilization: number;
  timelineProgress: number;
  totalBudget: number;
  actualProjectBudget: number;
  currentApprovedBudget: number;  // CO-adjusted budget (BAC + approved COs)
  changeOrderInsights: ChangeOrderInsights;
  totalActualCost: number;
  
  // Snapshot status (auto-tracking)
  snapshotStatus: SnapshotStatus | null;
  
  // Dynamic behavior features
  adaptiveThresholds: any;
  projectContext: any;
  refreshStrategy: any;
  lastUpdated: Date;
  
  // Mutation functions (auto-sync all data)
  updateTask: (taskId: number, updates: Partial<Task>) => Promise<void>;
  updateTaskProgress: (taskId: number, progress: number, actualCost: number) => Promise<void>;
  addTask: (task: Omit<Task, 'id'>) => Promise<void>;
  deleteTask: (taskId: number) => Promise<void>;
  updateProject: (projectId: number, updates: Partial<Project>) => Promise<void>;

  // Sync conflict resolution state
  syncConflictDialogOpen: boolean;
  syncConflicts: SyncConflictData[];
  setSyncConflictDialogOpen: (open: boolean) => void;
  resolveSyncConflict: (resolution: SyncConflictResolution) => Promise<void>;
  
  // Force refresh all data
  refreshAll: () => Promise<void>;
}

export function useUnifiedProjectData(projectId: number | null | undefined): UnifiedProjectData {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [syncConflictDialogOpen, setSyncConflictDialogOpen] = useState(false);
  const [syncConflicts, setSyncConflicts] = useState<SyncConflictData[]>([]);
  const pendingConflictRef = useRef<{ taskId: number; updates: Partial<Task> } | null>(null);
  const normalizedProjectId =
    typeof projectId === "number" && Number.isFinite(projectId) && projectId > 0
      ? projectId
      : null;
  const hasProjectId = normalizedProjectId !== null;
  const showSuccessToast = (title: string, description?: string) =>
    toast({ title, description, variant: "success" });
  const showErrorToast = (error: unknown, fallback: string) => {
    if (error instanceof ApiRequestError && error.status === 409) {
      const detail = (error.details as any)?.conflict;
      const currentTaskName = detail?.currentTask?.name;
      const currentLastModifiedAt = detail?.currentLastModifiedAt;
      const when = currentLastModifiedAt
        ? new Date(currentLastModifiedAt).toLocaleString()
        : "recently";
      toast({
        title: "Update Conflict",
        description: currentTaskName
          ? `"${currentTaskName}" changed on the server (${when}). Reload to review latest values, then retry.`
          : "This item changed on the server. Reload to review latest values, then retry.",
        variant: "destructive",
      });
      return;
    }

    const message = error instanceof Error ? error.message : fallback;
    toast({
      title: "Update Failed",
      description: `Update Failed: ${message}`,
      variant: "destructive",
    });
  };

  const buildSyncConflicts = (
    taskId: number,
    updates: Partial<Task>,
    error: ApiRequestError,
  ): SyncConflictData[] => {
    const detail = (error.details as any)?.conflict;
    const currentTask = detail?.currentTask ?? {};
    const taskName = currentTask?.name || `Task ${taskId}`;
    const localModifiedAtRaw = detail?.expectedLastModifiedAt;
    const serverModifiedAtRaw = detail?.currentLastModifiedAt;
    const localModifiedAt = localModifiedAtRaw
      ? new Date(localModifiedAtRaw)
      : new Date();
    const serverModifiedAt = serverModifiedAtRaw
      ? new Date(serverModifiedAtRaw)
      : new Date();

    const conflicts: SyncConflictData[] = [];
    if (updates.progressPercent !== undefined) {
      conflicts.push({
        taskId,
        taskName,
        localValue: updates.progressPercent,
        serverValue: currentTask.progressPercent,
        conflictType: "progress",
        lastModified: { local: localModifiedAt, server: serverModifiedAt },
      });
    }
    if (updates.estimatedCost !== undefined || updates.actualCost !== undefined) {
      const localCost = {
        estimatedCost: updates.estimatedCost,
        actualCost: updates.actualCost,
      };
      const serverCost = {
        estimatedCost: currentTask.estimatedCost,
        actualCost: currentTask.actualCost,
      };
      conflicts.push({
        taskId,
        taskName,
        localValue: localCost,
        serverValue: serverCost,
        conflictType: "cost",
        lastModified: { local: localModifiedAt, server: serverModifiedAt },
      });
    }
    if (updates.status !== undefined) {
      conflicts.push({
        taskId,
        taskName,
        localValue: updates.status,
        serverValue: currentTask.status,
        conflictType: "status",
        lastModified: { local: localModifiedAt, server: serverModifiedAt },
      });
    }
    if (updates.startDate !== undefined || updates.endDate !== undefined) {
      const localDates = {
        startDate: updates.startDate,
        endDate: updates.endDate,
      };
      const serverDates = {
        startDate: currentTask.startDate,
        endDate: currentTask.endDate,
      };
      conflicts.push({
        taskId,
        taskName,
        localValue: localDates,
        serverValue: serverDates,
        conflictType: "dates",
        lastModified: { local: localModifiedAt, server: serverModifiedAt },
      });
    }

    if (conflicts.length === 0) {
      conflicts.push({
        taskId,
        taskName,
        localValue: updates,
        serverValue: currentTask,
        conflictType: "status",
        lastModified: { local: localModifiedAt, server: serverModifiedAt },
      });
    }

    return conflicts;
  };
  const dashboardQueryKey = [`/api/projects/${normalizedProjectId ?? "none"}/dashboard`] as const;

  // ==========================================
  // PRIMARY DATA SOURCE - React Query
  // ==========================================
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: dashboardQueryKey,
    staleTime: 1000 * 30, // 30s – rely on SSE for push where available
    refetchInterval: false, // push-based updates preferred
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
    refetchIntervalInBackground: false, // Only when tab is active
    enabled: hasProjectId,
  });

  const project: Project | undefined = (data as any)?.project;
  const tasks: Task[] = (data as any)?.tasks || [];
  const changeOrders: ChangeOrder[] = (data as any)?.changeOrders || [];
  const snapshotStatus: SnapshotStatus | null = (data as any)?.snapshotStatus || null;

  // Subscribe to SSE for this project (push-based updates) and pause when hidden
  const isVisible = usePageVisibility();
  useProjectSSE(normalizedProjectId ?? 0, { enabled: isVisible && hasProjectId });

  // ==========================================
  // UNIFIED METRICS - Use server-calculated data for perfect synchronization
  // ==========================================
  const coerceToNumber = (value: unknown): number => {
    const parsed = safeParseNumber(value);
    return parsed !== null && Number.isFinite(parsed) ? parsed : 0;
  };
  const requireProjectId = (): number => {
    if (!normalizedProjectId) {
      throw new Error("No project selected");
    }
    return normalizedProjectId;
  };

  const resolveProjectBudget = (): unknown => {
    if (!project) return 0;
    const projectRecord = project as Record<string, unknown>;
    if (projectRecord.totalBudget !== undefined && projectRecord.totalBudget !== null) {
      return projectRecord.totalBudget;
    }
    return projectRecord.budget;
  };

  const earnedValueMetrics = useMemo(() => {
    // CRITICAL: Use server-provided EVM metrics to ensure synchronization
    const serverMetrics = (data as any)?.earnedValueMetrics;
    if (!serverMetrics) {
      return null;
    }
    return {
      // Map server response to client interface
      schedulePerformanceIndex: serverMetrics.spi,
      schedulePerformanceState: serverMetrics.schedulePerformanceState ?? "computed",
      schedulePerformanceIndexRaw: serverMetrics.schedulePerformanceIndexRaw ?? null,
      costPerformanceIndex: serverMetrics.cpi,
      costPerformanceState: serverMetrics.costPerformanceState ?? "computed",
      costPerformanceIndexRaw: serverMetrics.costPerformanceIndexRaw ?? null,
      scheduleVariance: serverMetrics.sv,
      costVariance: serverMetrics.cv,
      plannedValue: serverMetrics.pv,
      earnedValue: serverMetrics.ev,
      actualCost: serverMetrics.ac,
      // Also provide server format for compatibility
      spi: serverMetrics.spi,
      cpi: serverMetrics.cpi,
      sv: serverMetrics.sv,
      cv: serverMetrics.cv,
      pv: serverMetrics.pv,
      ev: serverMetrics.ev,
      ac: serverMetrics.ac
    };
  }, [data]); // Only depend on data since tasks is derived from data

  const earnedValueMetricsWithTrends = useMemo(() => {
    if (tasks.length === 0) {
      return null;
    }
    const projectBudget = project ? coerceToNumber(resolveProjectBudget()) : 0;
    if (!normalizedProjectId) {
      return null;
    }
    return calculateEarnedValueWithTrends(tasks, normalizedProjectId, projectBudget);
  }, [tasks, normalizedProjectId, project]);

  const cpmTasks = useMemo(() => {
    const requiredFinishDate = resolveCPMRequiredFinishDate({
      projectEndDate: project?.endDate ?? null,
      tasks,
    });
    return tasks.length > 0
      ? calculateCPM(tasks, { requiredFinishDate }).tasks
      : [];
  }, [project?.endDate, tasks]);

  // Calculate industry-standard metrics with memoization
  const actualProjectBudget = useMemo(() => {
    if (!project) return 0;
    return coerceToNumber(resolveProjectBudget());
  }, [project]);

  // Calculate change order insights for CO-adjusted budget
  const changeOrderInsights = useMemo<ChangeOrderInsights>(() => {
    if (!changeOrders || changeOrders.length === 0) {
      return {
        pendingTotal: 0,
        pendingCount: 0,
        approvedTotal: 0,
        approvedCount: 0,
        rejectedCount: 0,
      };
    }

    return changeOrders.reduce<ChangeOrderInsights>((acc, order) => {
      const amount = coerceToNumber(order.amount);
      const normalizedStatus = (order.status ?? "pending").toString().toLowerCase();
      const normalizedType = ((order as any).type ?? "scope").toString().toLowerCase();
      const isCredit = normalizedType === "credit";
      const netAmount = isCredit ? -amount : amount;

      if (normalizedStatus === "approved") {
        acc.approvedTotal += netAmount;
        acc.approvedCount += 1;
      } else if (normalizedStatus === "rejected") {
        acc.rejectedCount += 1;
      } else {
        acc.pendingTotal += netAmount;
        acc.pendingCount += 1;
      }
      return acc;
    }, {
      pendingTotal: 0,
      pendingCount: 0,
      approvedTotal: 0,
      approvedCount: 0,
      rejectedCount: 0,
    });
  }, [changeOrders]);

  // Current Approved Budget = Original Budget + Approved Change Orders
  // This is the CO-adjusted BAC that should be used for all budget calculations
  const currentApprovedBudget = useMemo(() => {
    return actualProjectBudget + changeOrderInsights.approvedTotal;
  }, [actualProjectBudget, changeOrderInsights.approvedTotal]);

  const totalActualCost = useMemo(() => {
    return tasks.reduce((sum, task) => sum + coerceToNumber(task.actualCost), 0);
  }, [tasks]);

  const totalBudget = useMemo(() => {
    return tasks.reduce((sum, task) => sum + coerceToNumber(task.estimatedCost), 0);
  }, [tasks]);

  const percentComplete = useMemo(() => {
    if (!earnedValueMetrics || actualProjectBudget <= 0) {
      return 0;
    }
    const earnedValue = coerceToNumber(
      (earnedValueMetrics as any).earnedValue ?? (earnedValueMetrics as any).ev
    );
    const ratio = actualProjectBudget > 0 ? (earnedValue / actualProjectBudget) * 100 : 0;
    return Number.isFinite(ratio) ? Math.max(0, Math.round(ratio)) : 0;
  }, [earnedValueMetrics, actualProjectBudget]);

  // Budget utilization uses CO-adjusted budget for accurate tracking
  const budgetUtilization = useMemo(() => {
    if (currentApprovedBudget <= 0) {
      return 0;
    }
    const utilization = (totalActualCost / currentApprovedBudget) * 100;
    return Number.isFinite(utilization) ? utilization : 0;
  }, [currentApprovedBudget, totalActualCost]);

  const timelineProgress = useMemo(() => {
    if (!project) return 0;

    const startDate = new Date(project.startDate);
    const endDate = new Date(project.endDate);
    const currentDate = new Date();

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return 0;
    }

    if (currentDate <= startDate) return 0;
    if (currentDate >= endDate) return 100;

    const totalDuration = endDate.getTime() - startDate.getTime();
    if (totalDuration <= 0) {
      return 100;
    }
    const elapsedDuration = currentDate.getTime() - startDate.getTime();
    const progress = (elapsedDuration / totalDuration) * 100;
    return Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.round(progress))) : 0;
  }, [project]);

  // ==========================================
  // UNIVERSAL CACHE INVALIDATION
  // ==========================================
  const invalidateAllData = async () => {
    await queryClient.invalidateQueries({ 
      predicate: (query) => {
        const key = query.queryKey[0] as string;
        return key.includes('/api/projects') || 
               key.includes('/api/baselines') ||
               key.includes('dashboard') ||
               key.includes('portfolio');
      }
    });
  };

  // ==========================================
  // MUTATION FUNCTIONS - Auto-sync everything
  // ==========================================
  
  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, updates }: { taskId: number; updates: Partial<Task> }) => {
      console.log('🚀 CLIENT: updateTask mutation called:', {
        taskId,
        updates,
        url: `/api/tasks/${taskId}`,
        hasEstimatedCost: 'estimatedCost' in updates,
        hasActualCost: 'actualCost' in updates
      });
      
      const currentTask = (queryClient.getQueryData<any>(dashboardQueryKey)?.tasks ?? [])
        .find((task: Task) => task.id === taskId);
      const expectedLastModifiedAt = currentTask?.lastModifiedAt;
      const payload = expectedLastModifiedAt
        ? { ...updates, expectedLastModifiedAt }
        : updates;

      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      
      console.log('📥 CLIENT: Server response:', {
        status: response.status,
        ok: response.ok
      });
      
      if (!response.ok) {
        let serverMessage = 'Update failed';
        let serverDetails: unknown;
        try {
          const payload = await response.clone().json();
          serverMessage = payload?.error?.message || payload?.message || serverMessage;
          serverDetails = payload?.error?.details;
          console.error('❌ CLIENT: Server returned error:', payload);
        } catch {
          const errorText = await response.text();
          console.error('❌ CLIENT: Server returned error:', errorText);
        }
        throw new ApiRequestError(
          serverMessage,
          response.status,
          undefined,
          serverDetails,
        );
      }
      const data = await response.json();
      console.log('📦 CLIENT: Response data:', data);
      return data;
    },
    onMutate: async ({ taskId, updates }) => {
      await queryClient.cancelQueries({ queryKey: dashboardQueryKey });
      const previousData = queryClient.getQueryData<any>(dashboardQueryKey);
      if (previousData) {
        const updatedTasks = (previousData.tasks ?? []).map((task: Task) =>
          task.id === taskId ? { ...task, ...updates } : task
        );
        queryClient.setQueryData(dashboardQueryKey, {
          ...previousData,
          tasks: updatedTasks,
        });
      }
      return { previousData };
    },
    onSuccess: () => {
      showSuccessToast("Activity updated", "All data synchronized across the application");
    },
    onError: (error, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(dashboardQueryKey, context.previousData);
      }
      if (
        error instanceof ApiRequestError &&
        error.status === 409 &&
        _variables?.taskId &&
        _variables?.updates
      ) {
        pendingConflictRef.current = {
          taskId: _variables.taskId,
          updates: _variables.updates,
        };
        setSyncConflicts(buildSyncConflicts(_variables.taskId, _variables.updates, error));
        setSyncConflictDialogOpen(true);
        return;
      }
      showErrorToast(error, "Unable to update activity");
    },
    onSettled: async () => {
      await invalidateAllData();
    }
  });

  const updateTaskProgressMutation = useMutation({
    mutationFn: async ({ taskId, progress, actualCost }: { taskId: number; progress: number; actualCost: number }) => {
      if (!Number.isFinite(actualCost) || actualCost < 0) {
        throw new Error("Actual cost is required when updating progress.");
      }
      const response = await fetch(`/api/tasks/${taskId}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ progressPercent: progress, actualCost }),
      });
      if (!response.ok) throw new Error('Failed to update progress');
      return response.json();
    },
    onMutate: async ({ taskId, progress, actualCost }) => {
      await queryClient.cancelQueries({ queryKey: dashboardQueryKey });
      const previousData = queryClient.getQueryData<any>(dashboardQueryKey);
      if (previousData) {
        const updatedTasks = (previousData.tasks ?? []).map((task: Task) => {
          if (task.id !== taskId) return task;
          const nextStatus = progress >= 100
            ? "complete"
            : progress > 0 && task.status === "scheduled"
            ? "active"
            : task.status === "complete" && progress < 100
            ? "active"
            : task.status;
          return {
            ...task,
            progressPercent: progress,
            actualCost,
            status: nextStatus,
          };
        });
        queryClient.setQueryData(dashboardQueryKey, {
          ...previousData,
          tasks: updatedTasks,
        });
      }
      return { previousData };
    },
    onSuccess: (_data, variables) => {
      showSuccessToast("Progress updated", "All calculations refreshed across the application");
      if (variables?.taskId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROGRESS_UPDATES(variables.taskId) });
      }
    },
    onError: (error, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(dashboardQueryKey, context.previousData);
      }
      showErrorToast(error, "Unable to update progress");
    },
    onSettled: async () => {
      await invalidateAllData();
    }
  });

  const addTaskMutation = useMutation({
    mutationFn: async (newTask: Omit<Task, 'id'>) => {
      const projectIdForMutation = requireProjectId();
      const response = await fetch(`/api/projects/${projectIdForMutation}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(newTask),
      });
      if (!response.ok) throw new Error('Failed to add task');
      return response.json();
    },
    onSuccess: async () => {
      await invalidateAllData();
      showSuccessToast("Activity added", "All views updated with the new activity");
    },
    onError: (error) => {
      showErrorToast(error, "Unable to add activity");
    }
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to delete task');
      if (response.status !== 204) {
        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('application/json')) {
          await response.json().catch(() => undefined);
        }
      }
    },
    onSuccess: async () => {
      await invalidateAllData();
      showSuccessToast("Activity deleted", "All data synchronized");
    },
    onError: (error) => {
      showErrorToast(error, "Unable to delete activity");
    }
  });

  const updateProjectMutation = useMutation({
    mutationFn: async ({ projectId, updates }: { projectId: number; updates: Partial<Project> }) => {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update project');
      return response.json();
    },
    onSuccess: async () => {
      await invalidateAllData();
      showSuccessToast("Project updated", "All data synchronized");
    },
    onError: (error) => {
      showErrorToast(error, "Unable to update project");
    }
  });

  // Dynamic behavior calculations
  const projectContext = useMemo(() => {
    const spi = (earnedValueMetrics as any)?.spi || (earnedValueMetrics as any)?.schedulePerformanceIndex || 1.0;
    const cpi = (earnedValueMetrics as any)?.cpi || (earnedValueMetrics as any)?.costPerformanceIndex || 1.0;
    return analyzeProjectContext(tasks, spi, cpi);
  }, [tasks, earnedValueMetrics]);

  const adaptiveThresholds = useMemo(() => {
    return calculateAdaptiveThresholds(projectContext);
  }, [projectContext]);

  const refreshStrategy = useMemo(() => {
    const lastUpdated = new Date();
    const userActivity = false; // Could be enhanced with actual user activity tracking
    return getOptimalRefreshStrategy(projectContext, lastUpdated, userActivity);
  }, [projectContext]);

  const resolveSyncConflict = async (
    resolution: SyncConflictResolution,
  ): Promise<void> => {
    const pending = pendingConflictRef.current;
    setSyncConflictDialogOpen(false);

    if (!pending) return;

    if (resolution === "keep-server") {
      pendingConflictRef.current = null;
      setSyncConflicts([]);
      await refetch();
      toast({
        title: "Server version kept",
        description: "Latest server values were loaded.",
        variant: "default",
      });
      return;
    }

    try {
      // Refresh first so the retry sends the latest concurrency token.
      await refetch();
      await updateTaskMutation.mutateAsync({
        taskId: pending.taskId,
        updates: pending.updates,
      });
      pendingConflictRef.current = null;
      setSyncConflicts([]);
      toast({
        title: "Local changes reapplied",
        description: "Your changes were retried against the latest server version.",
        variant: "success",
      });
    } catch (error) {
      showErrorToast(error, "Unable to resolve conflict");
    }
  };

  // ==========================================
  // RETURN UNIFIED DATA INTERFACE
  // ==========================================
  return {
    // Raw data
    project,
    tasks,
    changeOrders,
    isLoading,
    error,
    
    // Calculated metrics
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    cpmTasks,
    percentComplete,
    budgetUtilization,
    timelineProgress,
    totalBudget,
    actualProjectBudget,
    currentApprovedBudget,
    changeOrderInsights,
    totalActualCost,
    
    // Snapshot status (auto-tracking)
    snapshotStatus,
    
    // Dynamic behavior features
    adaptiveThresholds,
    projectContext,
    refreshStrategy,
    lastUpdated: new Date(),
    
    // Mutation functions
    updateTask: (taskId: number, updates: Partial<Task>) => 
      updateTaskMutation.mutateAsync({ taskId, updates }),
    updateTaskProgress: (taskId: number, progress: number, actualCost: number) => 
      updateTaskProgressMutation.mutateAsync({ taskId, progress, actualCost }),
    addTask: (task: Omit<Task, 'id'>) => 
      addTaskMutation.mutateAsync(task),
    deleteTask: (taskId: number) => 
      deleteTaskMutation.mutateAsync(taskId),
    updateProject: (projectId: number, updates: Partial<Project>) => 
      updateProjectMutation.mutateAsync({ projectId: projectId || requireProjectId(), updates }),

    // Sync conflict resolution
    syncConflictDialogOpen,
    syncConflicts,
    setSyncConflictDialogOpen,
    resolveSyncConflict,
    
    // Force refresh
    refreshAll: async () => {
      await invalidateAllData();
      await refetch();
    }
  };
} 
