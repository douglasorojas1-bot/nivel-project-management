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

export interface CPMTask extends Task {
  es: number; // Early Start (days from project start)
  ef: number; // Early Finish
  ls: number; // Late Start
  lf: number; // Late Finish
  float: number; // Total Float (LS − ES)
  duration: number; // Duration in calendar days
  isCritical: boolean; // On the critical path when float ≈ 0
}

/** Duration in calendar days between a task's start and end dates. */
export function getTaskDuration(task: Task): number {
  const start = new Date(task.startDate);
  const end = new Date(task.endDate);
  return Math.ceil(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
  );
}

/**
 * Topologically sort CPM tasks using Kahn's algorithm.
 * Ensures predecessors are always processed before their dependents.
 *
 * Returns tasks in topological order. If cycles exist, the remaining
 * (cycle-involved) tasks are appended at the end so the caller can
 * still produce partial results.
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

  // Append any cycle-involved tasks at the end (graceful degradation)
  if (sorted.length < cpmTasks.length) {
    const sortedIds = new Set(sorted.map((t) => t.id));
    for (const task of cpmTasks) {
      if (!sortedIds.has(task.id)) sorted.push(task);
    }
  }

  return sorted;
}

/**
 * Run a full CPM analysis on a set of tasks.
 *
 * 1. Topological sort → ensure correct processing order.
 * 2. Forward pass  → compute ES, EF for every task.
 * 3. Backward pass → compute LF, LS for every task.
 * 4. Float & critical-path identification.
 */
export function calculateCPM(tasks: Task[]): CPMTask[] {
  if (!tasks || tasks.length === 0) {
    return [];
  }

  const cpmTasks: CPMTask[] = tasks.map((task) => ({
    ...task,
    es: 0,
    ef: 0,
    ls: Infinity,
    lf: Infinity,
    float: 0,
    duration: getTaskDuration(task),
    isCritical: false,
  }));

  const taskMap = new Map<number, CPMTask>(cpmTasks.map((t) => [t.id, t]));

  // Topological sort before forward/backward pass to ensure correct dependency ordering
  const sorted = topologicalSort(cpmTasks, taskMap);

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
      task.es = Math.max(...predecessors.map((p) => p.ef));
    }
    task.ef = task.es + task.duration;
  }

  // --- BACKWARD PASS (reverse topological order) ---
  const projectFinishTime = Math.max(0, ...sorted.map((t) => t.ef));

  // Initialise LF to the project finish time
  sorted.forEach((task) => (task.lf = projectFinishTime));

  // Iterate in reverse topological order
  for (let i = sorted.length - 1; i >= 0; i--) {
    const task = sorted[i];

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
    task.isCritical = Math.abs(task.float) < 0.01;
  });

  return sorted;
}

// ── Convenience wrappers ──────────────────────────────────────────────

/** Return only the tasks that sit on the critical path. */
export function calculateCriticalPath(tasks: Task[]): CPMTask[] {
  return calculateCPM(tasks).filter((t) => t.isCritical);
}

/**
 * Sum of total float across all tasks (dependency-based, not heuristic).
 * Useful as a single-number health indicator for reports.
 */
export function calculateTotalFloat(tasks: Task[]): number {
  return calculateCPM(tasks).reduce((sum, t) => sum + t.float, 0);
}
