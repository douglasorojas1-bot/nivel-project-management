import type { ChangeOrder, Project, Task } from "@shared/schema";
import { ApiRequestError } from "@/lib/api-errors";
import { safeParseNumber } from "@/lib/project-validation";

export interface SnapshotStatus {
  count: number;
  lastSnapshotDate: string | null;
  lastSnapshotDaysAgo: number | null;
  autoSnapshotsEnabled: boolean;
}

export interface ChangeOrderInsights {
  pendingTotal: number;
  pendingCount: number;
  approvedTotal: number;
  approvedCount: number;
  rejectedCount: number;
}

export type SyncConflictType = "progress" | "cost" | "status" | "dates";
export type SyncConflictResolution = "keep-local" | "keep-server" | "merge";

export interface SyncConflictData {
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

export interface UnifiedProjectData {
  project: Project | undefined;
  tasks: Task[];
  changeOrders: ChangeOrder[];
  isLoading: boolean;
  error: any;

  earnedValueMetrics: any;
  earnedValueMetricsWithTrends: any;
  cpmTasks: Task[];
  percentComplete: number;
  budgetUtilization: number;
  timelineProgress: number;
  totalBudget: number;
  actualProjectBudget: number;
  currentApprovedBudget: number;
  changeOrderInsights: ChangeOrderInsights;
  totalActualCost: number;

  snapshotStatus: SnapshotStatus | null;

  adaptiveThresholds: any;
  projectContext: any;
  refreshStrategy: any;
  lastUpdated: Date;

  updateTask: (taskId: number, updates: Partial<Task>) => Promise<void>;
  updateTaskProgress: (taskId: number, progress: number, actualCost: number) => Promise<void>;
  addTask: (task: Omit<Task, "id">) => Promise<void>;
  deleteTask: (taskId: number) => Promise<void>;
  updateProject: (projectId: number, updates: Partial<Project>) => Promise<void>;

  syncConflictDialogOpen: boolean;
  syncConflicts: SyncConflictData[];
  setSyncConflictDialogOpen: (open: boolean) => void;
  resolveSyncConflict: (resolution: SyncConflictResolution) => Promise<void>;

  refreshAll: () => Promise<void>;
}

export function coerceToNumber(value: unknown): number {
  const parsed = safeParseNumber(value);
  return parsed !== null && Number.isFinite(parsed) ? parsed : 0;
}

export function buildSyncConflicts(
  taskId: number,
  updates: Partial<Task>,
  error: ApiRequestError,
): SyncConflictData[] {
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
    conflicts.push({
      taskId,
      taskName,
      localValue: {
        estimatedCost: updates.estimatedCost,
        actualCost: updates.actualCost,
      },
      serverValue: {
        estimatedCost: currentTask.estimatedCost,
        actualCost: currentTask.actualCost,
      },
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
    conflicts.push({
      taskId,
      taskName,
      localValue: {
        startDate: updates.startDate,
        endDate: updates.endDate,
      },
      serverValue: {
        startDate: currentTask.startDate,
        endDate: currentTask.endDate,
      },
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
}
