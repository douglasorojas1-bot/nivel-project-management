import { Task } from "@shared/schema";
import {
  countCalendarDayOffset,
  countCalendarDaysBetween,
  countWorkingDayOffset,
  countWorkingDaysBetween,
  type CalendarMode,
  type NonWorkingDatesInput,
} from "../../../shared/calendar-utils";

export interface CPMTask extends Task {
  es: number;
  ef: number;
  ls: number;
  lf: number;
  float: number;
  freeFloat: number;
  duration: number;
  isCritical: boolean;
  isDriving: boolean;
}

export interface CPMOptions {
  requiredFinishDate?: Date | string | null;
  calendarMode?: CalendarMode;
  nonWorkingDates?: NonWorkingDatesInput;
}

export interface MissingDependencyReference {
  taskId: number;
  dependencyId: number;
}

export interface CPMCalculationResult {
  tasks: CPMTask[];
  error: null | "circular_dependency" | "missing_dependency";
  message?: string;
  cycleTaskIds?: number[];
  missingDependencyIds?: number[];
  missingDependencies?: MissingDependencyReference[];
}

const CRITICAL_FLOAT_EPSILON = 0.01;

const parseDependencyIds = (dependencies?: string | null): number[] =>
  (dependencies || "")
    .split(",")
    .map((d) => parseInt(d.trim(), 10))
    .filter((id) => !Number.isNaN(id));

function findMissingDependencies(
  tasks: Pick<Task, "id" | "dependencies">[],
): MissingDependencyReference[] {
  const taskIds = new Set(tasks.map((task) => task.id));
  const missing: MissingDependencyReference[] = [];

  for (const task of tasks) {
    for (const dependencyId of parseDependencyIds(task.dependencies)) {
      if (!taskIds.has(dependencyId)) {
        missing.push({ taskId: task.id, dependencyId });
      }
    }
  }

  return missing;
}

export function getTaskDuration(task: Task, options: CPMOptions = {}): number {
  const start = new Date(task.startDate);
  const end = new Date(task.endDate);
  const mode = options.calendarMode ?? "business";
  if (mode === "business") {
    return Math.max(1, countWorkingDaysBetween(start, end, options.nonWorkingDates));
  }
  return Math.max(1, countCalendarDaysBetween(start, end));
}

function topologicalSort(
  cpmTasks: CPMTask[],
  taskMap: Map<number, CPMTask>,
): CPMTask[] {
  const inDegree = new Map<number, number>();
  const successors = new Map<number, number[]>();

  for (const task of cpmTasks) {
    inDegree.set(task.id, 0);
    successors.set(task.id, []);
  }

  for (const task of cpmTasks) {
    const depIds = parseDependencyIds(task.dependencies);
    inDegree.set(task.id, depIds.length);

    for (const depId of depIds) {
      successors.get(depId)?.push(task.id);
    }
  }

  const queue: number[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }

  const sorted: CPMTask[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const task = taskMap.get(id);
    if (task) sorted.push(task);

    for (const succId of successors.get(id) || []) {
      const newDeg = (inDegree.get(succId) || 1) - 1;
      inDegree.set(succId, newDeg);
      if (newDeg === 0) queue.push(succId);
    }
  }

  return sorted;
}

function buildSuccessorMap(cpmTasks: CPMTask[]): Map<number, number[]> {
  const successors = new Map<number, number[]>();
  for (const task of cpmTasks) {
    successors.set(task.id, []);
  }

  for (const task of cpmTasks) {
    for (const depId of parseDependencyIds(task.dependencies)) {
      successors.get(depId)?.push(task.id);
    }
  }

  return successors;
}

export function calculateCPM(
  tasks: Task[],
  options: CPMOptions = {},
): CPMCalculationResult {
  return calculateCPMWithOptions(tasks, options);
}

export function calculateCPMWithOptions(
  tasks: Task[],
  options: CPMOptions = {},
): CPMCalculationResult {
  if (!tasks || tasks.length === 0) {
    return { tasks: [], error: null };
  }

  const missingDependencies = findMissingDependencies(tasks);
  if (missingDependencies.length > 0) {
    const missingDependencyIds = Array.from(
      new Set(missingDependencies.map((entry) => entry.dependencyId)),
    ).sort((a, b) => a - b);
    return {
      tasks: [],
      error: "missing_dependency",
      message: `Missing dependency reference${missingDependencies.length === 1 ? "" : "s"}: ${missingDependencies
        .map((entry) => `task ${entry.taskId} -> ${entry.dependencyId}`)
        .join(", ")}`,
      missingDependencyIds,
      missingDependencies,
    };
  }

  const cpmTasks: CPMTask[] = tasks.map((task) => ({
    ...task,
    es: 0,
    ef: 0,
    ls: Infinity,
    lf: Infinity,
    float: 0,
    freeFloat: 0,
    duration: getTaskDuration(task, options),
    isCritical: false,
    isDriving: false,
  }));

  const taskMap = new Map<number, CPMTask>(cpmTasks.map((t) => [t.id, t]));
  const sorted = topologicalSort(cpmTasks, taskMap);

  if (sorted.length < cpmTasks.length) {
    const sortedIds = new Set(sorted.map((t) => t.id));
    const cycleTaskIds = cpmTasks
      .filter((task) => !sortedIds.has(task.id))
      .map((task) => task.id);
    return {
      tasks: [],
      error: "circular_dependency",
      message: "Circular dependency detected in task graph",
      cycleTaskIds,
    };
  }

  const successorMap = buildSuccessorMap(sorted);

  for (const task of sorted) {
    const predecessors = parseDependencyIds(task.dependencies)
      .map((id) => taskMap.get(id))
      .filter((p): p is CPMTask => p !== undefined);

    if (predecessors.length > 0) {
      task.es = Math.max(...predecessors.map((p) => p.ef));
    }
    task.ef = task.es + task.duration;
  }

  const projectFinishTime = Math.max(0, ...sorted.map((t) => t.ef));
  const requiredFinishDate = options.requiredFinishDate
    ? new Date(options.requiredFinishDate)
    : null;
  const hasRequiredFinish =
    requiredFinishDate !== null && !Number.isNaN(requiredFinishDate.getTime());
  const finiteStartTimes = sorted
    .map((t) => new Date(t.startDate).getTime())
    .filter((value) => Number.isFinite(value));
  const earliestStartDate = new Date(
    finiteStartTimes.length > 0 ? Math.min(...finiteStartTimes) : 0,
  );
  const calendarMode = options.calendarMode ?? "business";
  const requiredFinishOffsetDays =
    hasRequiredFinish &&
    finiteStartTimes.length > 0 &&
    !Number.isNaN(earliestStartDate.getTime())
      ? calendarMode === "business"
        ? countWorkingDayOffset(
            earliestStartDate,
            requiredFinishDate!,
            options.nonWorkingDates,
          )
        : countCalendarDayOffset(earliestStartDate, requiredFinishDate!)
      : null;
  const constrainedFinishTime =
    requiredFinishOffsetDays !== null && Number.isFinite(requiredFinishOffsetDays)
      ? requiredFinishOffsetDays
      : null;
  const backwardPassAnchor =
    constrainedFinishTime !== null ? constrainedFinishTime : projectFinishTime;

  sorted.forEach((task) => (task.lf = Infinity));
  sorted.forEach((task) => {
    if ((successorMap.get(task.id)?.length ?? 0) === 0) {
      task.lf = backwardPassAnchor;
    }
  });

  for (let i = sorted.length - 1; i >= 0; i--) {
    const task = sorted[i];
    if (!Number.isFinite(task.lf)) {
      task.lf = backwardPassAnchor;
    }

    task.ls = task.lf - task.duration;

    parseDependencyIds(task.dependencies).forEach((depId) => {
      const predecessor = taskMap.get(depId);
      if (predecessor) {
        predecessor.lf = Math.min(predecessor.lf, task.ls);
      }
    });
  }

  sorted.forEach((task) => {
    const successorIds = successorMap.get(task.id) ?? [];
    task.float = task.ls - task.es;
    if (successorIds.length === 0) {
      task.freeFloat = Math.max(0, projectFinishTime - task.ef);
      return;
    }
    const minSuccessorES = Math.min(
      ...successorIds
        .map((successorId) => taskMap.get(successorId)?.es)
        .filter((value): value is number => typeof value === "number"),
    );
    task.freeFloat = Number.isFinite(minSuccessorES)
      ? Math.max(0, minSuccessorES - task.ef)
      : 0;
  });

  const minFloat =
    sorted.length > 0
      ? sorted.reduce(
          (lowest, task) => Math.min(lowest, task.float),
          Number.POSITIVE_INFINITY,
        )
      : 0;

  sorted.forEach((task) => {
    task.isCritical = task.float <= CRITICAL_FLOAT_EPSILON;
    task.isDriving =
      Number.isFinite(minFloat) &&
      Math.abs(task.float - minFloat) <= CRITICAL_FLOAT_EPSILON;
  });

  return { tasks: sorted, error: null };
}

export function wouldCreateCycle(
  taskId: number,
  proposedPredecessorId: number,
  allTasks: { id: number; dependencies: string | null }[],
): boolean {
  if (taskId === proposedPredecessorId) return true;

  const successors = new Map<number, number[]>();
  for (const t of allTasks) {
    if (!successors.has(t.id)) successors.set(t.id, []);
    for (const depId of parseDependencyIds(t.dependencies)) {
      if (!successors.has(depId)) successors.set(depId, []);
      successors.get(depId)!.push(t.id);
    }
  }

  const visited = new Set<number>();
  const queue = [taskId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === proposedPredecessorId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const succ of successors.get(current) || []) {
      if (!visited.has(succ)) queue.push(succ);
    }
  }

  return false;
}

export function formatForVisNetwork(cpmTasks: CPMTask[]) {
  const nodes = cpmTasks.map((task) => {
    let statusLabel = "";
    let statusColor = "";
    if (task.status === "complete") {
      statusLabel = "complete";
      statusColor = "#10b981";
    } else if (task.status === "active") {
      statusLabel = "active";
      statusColor = "#3b82f6";
    } else if (task.status === "at-risk") {
      statusLabel = "at-risk";
      statusColor = "#ef4444";
    } else {
      statusLabel = "scheduled";
      statusColor = "#6b7280";
    }

    const pathLabel = task.isCritical
      ? "critical path"
      : task.isDriving
        ? "driving path"
        : statusLabel;
    const pathColor = task.isCritical ? "#dc2626" : task.isDriving ? "#f59e0b" : statusColor;

    const label = `<div style="padding: 8px; text-align: center;">
      <div style="text-align: left; margin-bottom: 4px;">
        <span style="font-size: 11px; color: ${statusColor};">● Task ${task.id}</span>
      </div>
      <div style="font-weight: bold; font-size: 12px; text-align: center; margin-bottom: 2px;">${task.name}</div>
      <div style="font-size: 10px; color: #6b7280; text-align: center; margin-bottom: 8px;">Progress: ${task.progressPercent}%</div>
      <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
        <tr>
          <td style="text-align: center; padding: 3px; width: 33.33%;"><div style="color: #888; font-size: 9px;">ES</div><div style="font-weight: bold;">${task.es}</div></td>
          <td style="text-align: center; padding: 3px; width: 33.33%; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb;"><div style="color: #888; font-size: 9px;">Duration</div><div style="font-weight: bold;">${task.duration}d</div></td>
          <td style="text-align: center; padding: 3px; width: 33.33%;"><div style="color: #888; font-size: 9px;">EF</div><div style="font-weight: bold;">${task.ef}</div></td>
        </tr>
        <tr>
          <td style="text-align: center; padding: 3px; border-top: 1px solid #e5e7eb;"><div style="color: #888; font-size: 9px;">LS</div><div style="font-weight: bold;">${task.ls}</div></td>
          <td style="text-align: center; padding: 3px; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; border-top: 1px solid #e5e7eb;"><div style="color: #888; font-size: 9px;">Total / Free Float</div><div style="font-weight: bold;">${task.float} / ${task.freeFloat}</div></td>
          <td style="text-align: center; padding: 3px; border-top: 1px solid #e5e7eb;"><div style="color: #888; font-size: 9px;">LF</div><div style="font-weight: bold;">${task.lf}</div></td>
        </tr>
      </table>
      <div style="margin-top: 6px; font-size: 10px; color: ${pathColor}; font-style: italic;">${pathLabel}</div>
    </div>`;

    const isNearCritical = task.float < 5;
    return {
      id: task.id,
      label,
      shape: "box",
      color: {
        background: task.isCritical ? "#fee2e2" : isNearCritical ? "#fef3c7" : "#d1fae5",
        border: task.isCritical ? "#dc2626" : task.isDriving ? "#f59e0b" : isNearCritical ? "#f59e0b" : "#10b981",
        highlight: {
          background: task.isCritical ? "#fecaca" : isNearCritical ? "#fed7aa" : "#a7f3d0",
          border: task.isCritical ? "#b91c1c" : task.isDriving ? "#ea580c" : isNearCritical ? "#ea580c" : "#059669",
        },
      },
      borderWidth: task.isCritical || task.isDriving ? 3 : 2,
      borderWidthSelected: task.isCritical || task.isDriving ? 4 : 3,
      font: { multi: "html", align: "center", color: "#111827", size: 12, face: "Inter, system-ui, sans-serif" },
      widthConstraint: { minimum: 140, maximum: 170 },
      heightConstraint: { minimum: 120 },
      margin: 10,
      shadow: { enabled: true, size: 10, x: 2, y: 2, color: "rgba(0, 0, 0, 0.1)" },
      shapeProperties: { borderRadius: 8 },
    };
  });

  const edges: any[] = [];
  const taskIds = new Set(cpmTasks.map((task) => task.id));
  cpmTasks.forEach((task) => {
    parseDependencyIds(task.dependencies)
      .filter((depId) => taskIds.has(depId))
      .forEach((depId) => {
        edges.push({
          from: depId,
          to: task.id,
          arrows: { to: { enabled: true, scaleFactor: 1.2, type: "arrow" } },
          color: {
            color: task.isCritical ? "#dc2626" : task.isDriving ? "#f59e0b" : "#6b7280",
            highlight: task.isCritical ? "#b91c1c" : task.isDriving ? "#ea580c" : "#4b5563",
            hover: task.isCritical ? "#991b1b" : task.isDriving ? "#c2410c" : "#374151",
          },
          width: task.isCritical || task.isDriving ? 3 : 2,
          smooth: { enabled: true, type: "cubicBezier", roundness: 0.5 },
          hoverWidth: task.isCritical || task.isDriving ? 4 : 3,
        });
      });
  });

  return { nodes, edges };
}

export const networkOptions = {
  layout: {
    hierarchical: {
      enabled: true,
      direction: "LR",
      sortMethod: "directed",
      nodeSpacing: 200,
      levelSeparation: 300,
      blockShifting: true,
      edgeMinimization: true,
      parentCentralization: true,
    },
  },
  physics: { enabled: false },
  interaction: {
    hover: true,
    tooltipDelay: 200,
    hideEdgesOnDrag: true,
    hideEdgesOnZoom: true,
  },
  nodes: { shape: "box", font: { multi: true } },
  edges: { smooth: { type: "cubicBezier" } },
};
