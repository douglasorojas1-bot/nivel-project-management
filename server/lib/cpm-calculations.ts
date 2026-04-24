/**
 * Server-side CPM (Critical Path Method) calculations.
 *
 * Mirrors client/src/lib/cpm-calculations.ts without browser dependencies.
 */
import type { Task } from "@shared/schema";
import {
  countCalendarDayOffset,
  countCalendarDaysBetween,
  countWorkingDayOffset,
  countWorkingDaysBetween,
  type CalendarMode,
  type NonWorkingDatesInput,
} from "../../shared/calendar-utils";

export interface CPMTask extends Task {
  es: number;
  ef: number;
  ls: number;
  lf: number;
  float: number;
  duration: number;
  isCritical: boolean;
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
    duration: getTaskDuration(task, options),
    isCritical: false,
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
      task.es = predecessors.reduce(
        (max, p) => Math.max(max, p.ef),
        predecessors[0].ef,
      );
    }
    task.ef = task.es + task.duration;
  }

  const projectFinishTime =
    sorted.length > 0
      ? sorted.reduce((max, t) => Math.max(max, t.ef), 0)
      : 0;
  const requiredFinishDate = options.requiredFinishDate
    ? new Date(options.requiredFinishDate)
    : null;
  const hasRequiredFinish =
    requiredFinishDate !== null && !Number.isNaN(requiredFinishDate.getTime());
  const finiteStartTimes = sorted
    .map((t) => new Date(t.startDate).getTime())
    .filter((value) => Number.isFinite(value));
  const earliestStartDate = new Date(
    finiteStartTimes.length > 0
      ? finiteStartTimes.reduce((min, t) => Math.min(min, t), finiteStartTimes[0])
      : 0,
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
    task.float = task.ls - task.es;
  });

  const minFloat =
    sorted.length > 0
      ? sorted.reduce((min, t) => Math.min(min, t.float), Number.POSITIVE_INFINITY)
      : 0;
  const criticalThreshold =
    Number.isFinite(minFloat) && minFloat > CRITICAL_FLOAT_EPSILON
      ? minFloat + CRITICAL_FLOAT_EPSILON
      : CRITICAL_FLOAT_EPSILON;

  sorted.forEach((task) => {
    task.isCritical = task.float <= criticalThreshold;
  });

  return { tasks: sorted, error: null };
}
