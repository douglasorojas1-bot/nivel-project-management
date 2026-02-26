/**
 * Server-side CPM (Critical Path Method) calculations.
 *
 * Ported from client/src/lib/cpm-calculations.ts — the same textbook
 * forward-pass / backward-pass algorithm used by the Schedule UI.
 *
 * This module has zero browser dependencies; it operates on the shared
 * Task type and the comma-separated `dependencies` text field.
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
  es: number; // Early Start (days from project start)
  ef: number; // Early Finish
  ls: number; // Late Start
  lf: number; // Late Finish
  float: number; // Total Float (LS − ES)
  duration: number; // Duration in selected calendar mode
  isCritical: boolean; // On the critical path when float ≈ 0
}

export interface CPMOptions {
  requiredFinishDate?: Date | string | null;
  calendarMode?: CalendarMode;
  nonWorkingDates?: NonWorkingDatesInput;
}

export interface CPMCalculationResult {
  tasks: CPMTask[];
  error: null | "circular_dependency";
  message?: string;
  cycleTaskIds?: number[];
}

/** Duration between a task's start/end in selected calendar mode. */
export function getTaskDuration(task: Task, options: CPMOptions = {}): number {
  const start = new Date(task.startDate);
  const end = new Date(task.endDate);
  const mode = options.calendarMode ?? "business";
  if (mode === "business") {
    return Math.max(1, countWorkingDaysBetween(start, end, options.nonWorkingDates));
  }
  return Math.max(1, countCalendarDaysBetween(start, end));
}

/**
 * Topologically sort CPM tasks using Kahn's algorithm.
 * Ensures predecessors are always processed before their dependents.
 *
 * Returns tasks in topological order. If cycles exist, the returned
 * array will be shorter than the input — callers detect this and
 * reject with an explicit error (strict-reject policy, matching client).
 */
function topologicalSort(
  cpmTasks: CPMTask[],
  taskMap: Map<number, CPMTask>,
): CPMTask[] {
  // Build adjacency (predecessor → successor) and in-degree maps
  const inDegree = new Map<number, number>();
  const successors = new Map<number, number[]>(); // predecessorId → [successorIds]

  for (const task of cpmTasks) {
    inDegree.set(task.id, 0);
    if (!successors.has(task.id)) successors.set(task.id, []);
  }

  for (const task of cpmTasks) {
    const depIds = (task.dependencies || "")
      .split(",")
      .map((d) => parseInt(d.trim()))
      .filter((id) => !isNaN(id) && taskMap.has(id));

    inDegree.set(task.id, depIds.length);

    for (const depId of depIds) {
      const list = successors.get(depId);
      if (list) list.push(task.id);
    }
  }

  // Kahn's algorithm: start with tasks that have no predecessors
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

function buildSuccessorMap(
  cpmTasks: CPMTask[],
  taskMap: Map<number, CPMTask>,
): Map<number, number[]> {
  const successors = new Map<number, number[]>();
  for (const task of cpmTasks) {
    successors.set(task.id, []);
  }

  for (const task of cpmTasks) {
    const depIds = (task.dependencies || "")
      .split(",")
      .map((d) => parseInt(d.trim(), 10))
      .filter((id) => !isNaN(id) && taskMap.has(id));
    for (const depId of depIds) {
      successors.get(depId)?.push(task.id);
    }
  }

  return successors;
}

/**
 * Run a full CPM analysis on a set of tasks.
 *
 * 1. Topological sort → ensure correct processing order.
 * 2. Forward pass  → compute ES, EF for every task.
 * 3. Backward pass → compute LF, LS for every task.
 * 4. Float & critical-path identification.
 */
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

  // Topological sort before forward/backward pass to ensure correct dependency ordering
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
  const successorMap = buildSuccessorMap(sorted, taskMap);

  // --- FORWARD PASS (topological order) ---
  for (const task of sorted) {
    const dependencies = (task.dependencies || "")
      .split(",")
      .map((d) => parseInt(d.trim()))
      .filter((id) => !isNaN(id));

    const predecessors = dependencies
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

  // --- BACKWARD PASS (reverse topological order) ---
  const projectFinishTime =
    sorted.length > 0
      ? sorted.reduce((max, t) => Math.max(max, t.ef), 0)
      : 0;
  const requiredFinishDate = options.requiredFinishDate
    ? new Date(options.requiredFinishDate)
    : null;
  const hasRequiredFinish =
    requiredFinishDate !== null &&
    !Number.isNaN(requiredFinishDate.getTime());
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

  // Virtual completion milestone: all terminal tasks implicitly connect
  // to a zero-duration project-finish node anchored at backwardPassAnchor.
  sorted.forEach((task) => (task.lf = Infinity));
  sorted.forEach((task) => {
    if ((successorMap.get(task.id)?.length ?? 0) === 0) {
      task.lf = backwardPassAnchor;
    }
  });

  // Iterate in reverse topological order
  for (let i = sorted.length - 1; i >= 0; i--) {
    const task = sorted[i];
    if (!Number.isFinite(task.lf)) {
      task.lf = backwardPassAnchor;
    }

    task.ls = task.lf - task.duration;

    const dependencies = (task.dependencies || "")
      .split(",")
      .map((d) => parseInt(d.trim()))
      .filter((id) => !isNaN(id));

    dependencies.forEach((depId) => {
      const predecessor = taskMap.get(depId);
      if (predecessor) {
        predecessor.lf = Math.min(predecessor.lf, task.ls);
      }
    });
  }

  // --- FLOAT & CRITICAL PATH ---
  sorted.forEach((task) => {
    task.float = task.ls - task.es;
  });

  // Defensive reduce for scalability (avoids call stack limits on 15k+ activity schedules)
  const minFloat =
    sorted.length > 0
      ? sorted.reduce((min, t) => Math.min(min, t.float), Number.POSITIVE_INFINITY)
      : 0;
  const epsilon = 0.01;
  const criticalThreshold =
    Number.isFinite(minFloat) && minFloat > epsilon ? minFloat + epsilon : epsilon;

  sorted.forEach((task) => {
    task.isCritical = task.float <= criticalThreshold;
  });

  return { tasks: sorted, error: null };
}
