/**
 * =============================================================================
 * Kahn's Algorithm – Critical Path Method (CPM) Scheduling Engine
 * =============================================================================
 *
 * This module implements a production-grade CPM scheduler built on Kahn's
 * topological sort algorithm (1962). It is purpose-built for construction
 * project scheduling with support for:
 *
 *  - Forward Pass  (Early Start / Early Finish)
 *  - Backward Pass (Late Start / Late Finish)
 *  - Total Float & Free Float computation
 *  - Critical Path identification
 *  - Cycle detection (dependency loops)
 *  - Working-day calendars (weekends + custom holidays)
 *  - Dependency-chain cascade analysis
 *
 * References:
 *  - Kahn, A.B. (1962) "Topological sorting of large networks",
 *    Communications of the ACM, 5(11), pp. 558–562.
 *  - PMI PMBOK Guide, 7th Edition – Schedule Management
 *  - AACE International Recommended Practice 29R-03
 *
 * @module kahn-cpm-engine
 */

import type { Task } from "@shared/schema";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Represents a single task node enriched with CPM timing data. */
export interface CPMNode {
  /** Original task ID */
  id: number;
  /** Human-readable task name */
  name: string;
  /** Duration in working days */
  duration: number;
  /** IDs of predecessor tasks */
  predecessors: number[];
  /** IDs of successor tasks */
  successors: number[];

  // Forward pass results
  /** Early Start (working days from project origin) */
  es: number;
  /** Early Finish = ES + Duration */
  ef: number;

  // Backward pass results
  /** Late Start */
  ls: number;
  /** Late Finish */
  lf: number;

  // Float analysis
  /** Total Float = LS - ES (or LF - EF) */
  totalFloat: number;
  /** Free Float – slack available without delaying any immediate successor */
  freeFloat: number;

  /** Whether this node lies on the critical path (totalFloat ≈ 0) */
  isCritical: boolean;

  /** Topological order index produced by Kahn's algorithm */
  topoOrder: number;

  /** Calendar dates computed from the project start date */
  startDate: string;
  endDate: string;

  /** Original task record for downstream consumption */
  originalTask: Task;
}

/** Calendar configuration for the CPM engine. */
export interface CalendarConfig {
  /** Set of ISO date strings (YYYY-MM-DD) for non-working days (holidays). */
  holidays?: Set<string>;
  /** Working days of the week (0=Sunday … 6=Saturday). Default: [1,2,3,4,5] */
  workingDays?: number[];
}

/** Full result of a CPM analysis run. */
export interface CPMResult {
  /** All task nodes with computed CPM data, in topological order */
  nodes: CPMNode[];
  /** Ordered list of task IDs forming the critical path */
  criticalPath: number[];
  /** Project duration in working days */
  projectDuration: number;
  /** Earliest project completion date (ISO string) */
  projectFinishDate: string;
  /** IDs of tasks involved in dependency cycles (empty if DAG is valid) */
  cyclicTaskIds: number[];
  /** Topological order produced by Kahn's algorithm */
  topologicalOrder: number[];
  /** Summary statistics */
  stats: CPMStats;
}

/** Aggregate statistics for the CPM analysis. */
export interface CPMStats {
  totalTasks: number;
  criticalTasks: number;
  nearCriticalTasks: number; // float <= nearCriticalThreshold
  averageFloat: number;
  maxFloat: number;
  minFloat: number;
  criticalPathLength: number; // in working days
  parallelismFactor: number; // ratio of sum-of-durations to critical-path-length
}

// ---------------------------------------------------------------------------
// Calendar Helpers
// ---------------------------------------------------------------------------

const WEEKEND_DAYS = new Set([0, 6]); // Sunday, Saturday

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isWorkingDay(date: Date, config: CalendarConfig): boolean {
  const dow = date.getDay();
  const workingDays = config.workingDays ?? [1, 2, 3, 4, 5];
  if (!workingDays.includes(dow)) return false;
  if (config.holidays?.has(formatDateKey(date))) return false;
  return true;
}

/**
 * Advance a date by `n` working days according to the calendar.
 * Negative values move the date backward.
 */
export function addWorkingDays(
  from: Date,
  days: number,
  config: CalendarConfig = {}
): Date {
  const cursor = new Date(from);
  if (days === 0) return cursor;
  const direction = days > 0 ? 1 : -1;
  let remaining = Math.abs(days);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + direction);
    if (isWorkingDay(cursor, config)) {
      remaining--;
    }
  }
  return cursor;
}

/**
 * Count working days between two dates (exclusive of start, inclusive of end).
 */
export function countWorkingDays(
  start: Date,
  end: Date,
  config: CalendarConfig = {}
): number {
  if (end <= start) return 0;
  const cursor = new Date(start);
  let count = 0;
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    if (isWorkingDay(cursor, config)) {
      count++;
    }
  }
  return count;
}

// ---------------------------------------------------------------------------
// Dependency Parsing
// ---------------------------------------------------------------------------

function parseDependencies(deps: string | null | undefined): number[] {
  if (!deps || deps.trim() === "") return [];
  return deps
    .split(",")
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => !Number.isNaN(n));
}

function getTaskDuration(task: Task, config: CalendarConfig = {}): number {
  const start = new Date(task.startDate as any);
  const end = new Date(task.endDate as any);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 1;
  if (end < start) return 1;
  const days = countWorkingDays(start, end, config);
  return Math.max(1, days);
}

// ---------------------------------------------------------------------------
// Kahn's Topological Sort
// ---------------------------------------------------------------------------

/**
 * Performs Kahn's topological sort on the task dependency graph.
 *
 * **Algorithm (BFS-based)**:
 *   1. Compute in-degree for every node.
 *   2. Enqueue all nodes with in-degree 0 (no predecessors).
 *   3. While the queue is non-empty:
 *      a. Dequeue node u, append to sorted order.
 *      b. For each successor v of u, decrement in-degree(v).
 *         If in-degree(v) becomes 0, enqueue v.
 *   4. If sorted order contains fewer nodes than the graph,
 *      the remaining nodes are part of one or more cycles.
 *
 * **Complexity**: O(V + E) where V = tasks, E = dependency edges.
 *
 * @returns Object with the topological order and any cyclic node IDs.
 */
export function kahnTopologicalSort(
  taskIds: number[],
  predecessorMap: Map<number, number[]>,
  successorMap: Map<number, number[]>
): { order: number[]; cyclicIds: number[] } {
  // Step 1: Compute in-degrees
  const inDegree = new Map<number, number>();
  for (const id of taskIds) {
    inDegree.set(id, (predecessorMap.get(id) ?? []).length);
  }

  // Step 2: Seed the queue with zero in-degree nodes
  const queue: number[] = [];
  for (const id of taskIds) {
    if ((inDegree.get(id) ?? 0) === 0) {
      queue.push(id);
    }
  }

  // Step 3: BFS processing
  const order: number[] = [];
  while (queue.length > 0) {
    const u = queue.shift()!;
    order.push(u);
    for (const v of successorMap.get(u) ?? []) {
      const deg = (inDegree.get(v) ?? 1) - 1;
      inDegree.set(v, deg);
      if (deg === 0) {
        queue.push(v);
      }
    }
  }

  // Step 4: Detect cycles
  const orderedSet = new Set(order);
  const cyclicIds = taskIds.filter((id) => !orderedSet.has(id));

  return { order, cyclicIds };
}

// ---------------------------------------------------------------------------
// Forward Pass
// ---------------------------------------------------------------------------

/**
 * **Forward Pass** — determines the earliest possible start (ES) and
 * finish (EF) for every task, processing nodes in topological order.
 *
 * For each task u in topological order:
 *   ES(u) = max { EF(p) | p ∈ predecessors(u) }, or 0 if no predecessors
 *   EF(u) = ES(u) + duration(u)
 *
 * @returns Map of taskId -> { es, ef }
 */
function forwardPass(
  topoOrder: number[],
  durations: Map<number, number>,
  predecessorMap: Map<number, number[]>
): Map<number, { es: number; ef: number }> {
  const timing = new Map<number, { es: number; ef: number }>();

  for (const id of topoOrder) {
    const preds = predecessorMap.get(id) ?? [];
    let es = 0;
    for (const p of preds) {
      const predTiming = timing.get(p);
      if (predTiming && predTiming.ef > es) {
        es = predTiming.ef;
      }
    }
    const ef = es + (durations.get(id) ?? 1);
    timing.set(id, { es, ef });
  }

  return timing;
}

// ---------------------------------------------------------------------------
// Backward Pass
// ---------------------------------------------------------------------------

/**
 * **Backward Pass** — determines the latest allowable start (LS) and
 * finish (LF) for every task, processing nodes in reverse topological order.
 *
 * Project finish time T = max { EF(u) | u ∈ all tasks }
 *
 * For each task u in reverse topological order:
 *   LF(u) = min { LS(s) | s ∈ successors(u) }, or T if no successors
 *   LS(u) = LF(u) - duration(u)
 *
 * @returns Map of taskId -> { ls, lf }
 */
function backwardPass(
  topoOrder: number[],
  durations: Map<number, number>,
  successorMap: Map<number, number[]>,
  projectDuration: number
): Map<number, { ls: number; lf: number }> {
  const timing = new Map<number, { ls: number; lf: number }>();

  // Initialize all tasks with project duration as LF
  for (const id of topoOrder) {
    timing.set(id, { ls: 0, lf: projectDuration });
  }

  // Process in reverse topological order
  const reversed = [...topoOrder].reverse();
  for (const id of reversed) {
    const succs = successorMap.get(id) ?? [];
    let lf = projectDuration;
    for (const s of succs) {
      const succTiming = timing.get(s);
      if (succTiming && succTiming.ls < lf) {
        lf = succTiming.ls;
      }
    }
    const ls = lf - (durations.get(id) ?? 1);
    timing.set(id, { ls, lf });
  }

  return timing;
}

// ---------------------------------------------------------------------------
// Free Float Calculation
// ---------------------------------------------------------------------------

/**
 * **Free Float** for task u:
 *   FF(u) = min { ES(s) | s ∈ successors(u) } - EF(u)
 *
 * If u has no successors, FF(u) = LF(u) - EF(u) (= Total Float).
 *
 * Free float represents the amount a task can be delayed without
 * affecting the early start of ANY immediate successor.
 */
function computeFreeFloat(
  id: number,
  ef: number,
  lf: number,
  successorMap: Map<number, number[]>,
  forwardTiming: Map<number, { es: number; ef: number }>
): number {
  const succs = successorMap.get(id) ?? [];
  if (succs.length === 0) {
    return lf - ef;
  }
  let minSuccEs = Infinity;
  for (const s of succs) {
    const sTiming = forwardTiming.get(s);
    if (sTiming && sTiming.es < minSuccEs) {
      minSuccEs = sTiming.es;
    }
  }
  return Math.max(0, minSuccEs - ef);
}

// ---------------------------------------------------------------------------
// Main CPM Engine
// ---------------------------------------------------------------------------

const NEAR_CRITICAL_THRESHOLD = 3; // working days

/**
 * Runs the full CPM analysis on a set of project tasks.
 *
 * **Pipeline**:
 *  1. Parse dependencies and build adjacency lists.
 *  2. Run Kahn's topological sort (detects cycles).
 *  3. Forward pass → ES, EF for each task.
 *  4. Determine project duration = max(EF).
 *  5. Backward pass → LS, LF for each task.
 *  6. Compute Total Float, Free Float, and Critical Path.
 *  7. Map working-day offsets to calendar dates.
 *  8. Compute summary statistics.
 *
 * @param tasks  - Array of project Task records from the database.
 * @param projectStartDate - The project origin date for calendar mapping.
 * @param calendar - Optional calendar configuration (holidays, work days).
 * @returns Full CPM result with all computed scheduling data.
 */
export function runKahnCPM(
  tasks: Task[],
  projectStartDate: Date,
  calendar: CalendarConfig = {}
): CPMResult {
  if (!tasks || tasks.length === 0) {
    return {
      nodes: [],
      criticalPath: [],
      projectDuration: 0,
      projectFinishDate: projectStartDate.toISOString(),
      cyclicTaskIds: [],
      topologicalOrder: [],
      stats: {
        totalTasks: 0,
        criticalTasks: 0,
        nearCriticalTasks: 0,
        averageFloat: 0,
        maxFloat: 0,
        minFloat: 0,
        criticalPathLength: 0,
        parallelismFactor: 0,
      },
    };
  }

  // ------------------------------------------------------------------
  // Step 1: Build adjacency lists
  // ------------------------------------------------------------------
  const taskIds = tasks.map((t) => t.id);
  const taskIdSet = new Set(taskIds);
  const taskMap = new Map<number, Task>(tasks.map((t) => [t.id, t]));
  const predecessorMap = new Map<number, number[]>();
  const successorMap = new Map<number, number[]>();
  const durations = new Map<number, number>();

  for (const task of tasks) {
    const rawDeps = parseDependencies(task.dependencies);
    // Filter to only include dependencies that exist in this task set
    const preds = rawDeps.filter((d) => taskIdSet.has(d));
    predecessorMap.set(task.id, preds);
    durations.set(task.id, getTaskDuration(task, calendar));

    if (!successorMap.has(task.id)) {
      successorMap.set(task.id, []);
    }
    for (const p of preds) {
      if (!successorMap.has(p)) {
        successorMap.set(p, []);
      }
      successorMap.get(p)!.push(task.id);
    }
  }

  // ------------------------------------------------------------------
  // Step 2: Kahn's topological sort
  // ------------------------------------------------------------------
  const { order: topoOrder, cyclicIds } = kahnTopologicalSort(
    taskIds,
    predecessorMap,
    successorMap
  );

  // For cyclic tasks, place them at the end of the order with fallback scheduling
  const fullOrder = [...topoOrder, ...cyclicIds];

  // ------------------------------------------------------------------
  // Step 3: Forward pass
  // ------------------------------------------------------------------
  const forwardTiming = forwardPass(fullOrder, durations, predecessorMap);

  // ------------------------------------------------------------------
  // Step 4: Project duration
  // ------------------------------------------------------------------
  let projectDuration = 0;
  for (const [, timing] of forwardTiming) {
    if (timing.ef > projectDuration) {
      projectDuration = timing.ef;
    }
  }

  // ------------------------------------------------------------------
  // Step 5: Backward pass
  // ------------------------------------------------------------------
  const backwardTiming = backwardPass(
    fullOrder,
    durations,
    successorMap,
    projectDuration
  );

  // ------------------------------------------------------------------
  // Step 6: Compute floats, critical path, and build CPMNodes
  // ------------------------------------------------------------------
  const nodes: CPMNode[] = [];
  const criticalPathIds: number[] = [];

  for (let i = 0; i < fullOrder.length; i++) {
    const id = fullOrder[i];
    const task = taskMap.get(id)!;
    const fwd = forwardTiming.get(id) ?? { es: 0, ef: 0 };
    const bwd = backwardTiming.get(id) ?? { ls: 0, lf: projectDuration };
    const duration = durations.get(id) ?? 1;

    const totalFloat = bwd.ls - fwd.es;
    const freeFloat = computeFreeFloat(
      id,
      fwd.ef,
      bwd.lf,
      successorMap,
      forwardTiming
    );

    const isCritical = Math.abs(totalFloat) < 0.01;
    if (isCritical) {
      criticalPathIds.push(id);
    }

    const startDate = addWorkingDays(projectStartDate, fwd.es, calendar);
    const endDate = addWorkingDays(projectStartDate, fwd.ef, calendar);

    nodes.push({
      id,
      name: task.name,
      duration,
      predecessors: predecessorMap.get(id) ?? [],
      successors: successorMap.get(id) ?? [],
      es: fwd.es,
      ef: fwd.ef,
      ls: bwd.ls,
      lf: bwd.lf,
      totalFloat,
      freeFloat,
      isCritical,
      topoOrder: i,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
      originalTask: task,
    });
  }

  // ------------------------------------------------------------------
  // Step 7: Sort critical path by topological order
  // ------------------------------------------------------------------
  const criticalPath = nodes
    .filter((n) => n.isCritical)
    .sort((a, b) => a.es - b.es)
    .map((n) => n.id);

  // ------------------------------------------------------------------
  // Step 8: Compute statistics
  // ------------------------------------------------------------------
  const projectFinishDate = addWorkingDays(
    projectStartDate,
    projectDuration,
    calendar
  );

  const floats = nodes.map((n) => n.totalFloat);
  const totalDurationSum = nodes.reduce((s, n) => s + n.duration, 0);

  const stats: CPMStats = {
    totalTasks: nodes.length,
    criticalTasks: criticalPath.length,
    nearCriticalTasks: nodes.filter(
      (n) =>
        !n.isCritical && n.totalFloat <= NEAR_CRITICAL_THRESHOLD
    ).length,
    averageFloat:
      floats.length > 0
        ? floats.reduce((a, b) => a + b, 0) / floats.length
        : 0,
    maxFloat: floats.length > 0 ? Math.max(...floats) : 0,
    minFloat: floats.length > 0 ? Math.min(...floats) : 0,
    criticalPathLength: projectDuration,
    parallelismFactor:
      projectDuration > 0 ? totalDurationSum / projectDuration : 0,
  };

  return {
    nodes,
    criticalPath,
    projectDuration,
    projectFinishDate: projectFinishDate.toISOString(),
    cyclicTaskIds: cyclicIds,
    topologicalOrder: fullOrder,
    stats,
  };
}

// ---------------------------------------------------------------------------
// Cascade Impact Analysis
// ---------------------------------------------------------------------------

/**
 * Analyzes the cascade impact of delaying a specific task.
 *
 * Given a task and a delay (in working days), this function:
 *  1. Runs the baseline CPM.
 *  2. Overrides the target task's duration with (original + delay).
 *  3. Re-runs the CPM.
 *  4. Computes the delta in project finish, affected successors,
 *     float changes, and whether the critical path shifted.
 *
 * This is the bridge between CPM and the Scenario Simulation Engine.
 */
export interface CascadeImpact {
  /** Change in project finish date (working days) */
  projectDelayDays: number;
  /** Tasks whose start dates shifted */
  affectedTasks: Array<{
    id: number;
    name: string;
    startShift: number;
    endShift: number;
    floatChange: number;
    becameCritical: boolean;
  }>;
  /** Whether the critical path changed */
  criticalPathChanged: boolean;
  /** Original critical path IDs */
  originalCriticalPath: number[];
  /** New critical path IDs after the delay */
  newCriticalPath: number[];
}

export function analyzeCascadeImpact(
  tasks: Task[],
  targetTaskId: number,
  delayDays: number,
  projectStartDate: Date,
  calendar: CalendarConfig = {}
): CascadeImpact {
  // Baseline CPM
  const baseline = runKahnCPM(tasks, projectStartDate, calendar);

  // Clone and modify the target task's end date to simulate the delay
  const modifiedTasks = tasks.map((t) => {
    if (t.id !== targetTaskId) return t;
    const origEnd = new Date(t.endDate as any);
    const newEnd = addWorkingDays(origEnd, delayDays, calendar);
    return { ...t, endDate: newEnd.toISOString() } as Task;
  });

  // Re-run CPM with modified schedule
  const scenario = runKahnCPM(modifiedTasks, projectStartDate, calendar);

  // Compute deltas
  const baselineNodeMap = new Map(baseline.nodes.map((n) => [n.id, n]));
  const affectedTasks: CascadeImpact["affectedTasks"] = [];

  for (const sNode of scenario.nodes) {
    const bNode = baselineNodeMap.get(sNode.id);
    if (!bNode) continue;

    const startShift = sNode.es - bNode.es;
    const endShift = sNode.ef - bNode.ef;
    const floatChange = sNode.totalFloat - bNode.totalFloat;
    const becameCritical = sNode.isCritical && !bNode.isCritical;

    if (
      Math.abs(startShift) > 0.01 ||
      Math.abs(endShift) > 0.01 ||
      Math.abs(floatChange) > 0.01 ||
      becameCritical
    ) {
      affectedTasks.push({
        id: sNode.id,
        name: sNode.name,
        startShift,
        endShift,
        floatChange,
        becameCritical,
      });
    }
  }

  const criticalPathChanged =
    JSON.stringify(baseline.criticalPath) !==
    JSON.stringify(scenario.criticalPath);

  return {
    projectDelayDays: scenario.projectDuration - baseline.projectDuration,
    affectedTasks,
    criticalPathChanged,
    originalCriticalPath: baseline.criticalPath,
    newCriticalPath: scenario.criticalPath,
  };
}

// ---------------------------------------------------------------------------
// Dependency Chain Utilities
// ---------------------------------------------------------------------------

/**
 * Returns all tasks reachable downstream from a given task (transitive successors).
 * Uses BFS on the successor adjacency list.
 */
export function getDownstreamTasks(
  taskId: number,
  successorMap: Map<number, number[]>
): number[] {
  const visited = new Set<number>();
  const queue = [taskId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const succ of successorMap.get(current) ?? []) {
      if (!visited.has(succ)) {
        visited.add(succ);
        queue.push(succ);
      }
    }
  }
  return [...visited];
}

/**
 * Returns all tasks reachable upstream from a given task (transitive predecessors).
 * Uses BFS on the predecessor adjacency list.
 */
export function getUpstreamTasks(
  taskId: number,
  predecessorMap: Map<number, number[]>
): number[] {
  const visited = new Set<number>();
  const queue = [taskId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const pred of predecessorMap.get(current) ?? []) {
      if (!visited.has(pred)) {
        visited.add(pred);
        queue.push(pred);
      }
    }
  }
  return [...visited];
}
