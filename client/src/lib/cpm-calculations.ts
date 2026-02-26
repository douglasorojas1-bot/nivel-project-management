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
  es: number; // Early Start
  ef: number; // Early Finish
  ls: number; // Late Start
  lf: number; // Late Finish
  float: number; // Total Float
  duration: number; // Task duration in days
  isCritical: boolean; // Is on critical path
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

const CRITICAL_FLOAT_EPSILON = 0.01;

// Calculate task duration in days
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
 */
function topologicalSort(
  cpmTasks: CPMTask[],
  taskMap: Map<number, CPMTask>,
): CPMTask[] {
  const inDegree = new Map<number, number>();
  const successors = new Map<number, number[]>();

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

// Main CPM calculation function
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

  const cpmTasks: CPMTask[] = tasks.map(task => ({
    ...task,
    es: 0,
    ef: 0,
    ls: Infinity,
    lf: Infinity,
    float: 0,
    duration: getTaskDuration(task, options),
    isCritical: false,
  }));

  const taskMap = new Map<number, CPMTask>(cpmTasks.map(t => [t.id, t]));

  // Topological sort: ensures predecessors are processed before dependents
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
      .split(',')
      .map(d => parseInt(d.trim()))
      .filter(id => !isNaN(id));
      
    const predecessors = dependencies
      .map(id => taskMap.get(id))
      .filter((p): p is CPMTask => p !== undefined);

    if (predecessors.length > 0) {
      task.es = Math.max(...predecessors.map(p => p.ef));
    }
    task.ef = task.es + task.duration;
  }

  // --- BACKWARD PASS (reverse topological order) ---
  const projectFinishTime = Math.max(0, ...sorted.map(t => t.ef));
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

  // Virtual completion milestone: all terminal tasks implicitly connect
  // to a zero-duration project-finish node anchored at backwardPassAnchor.
  sorted.forEach(task => (task.lf = Infinity));
  sorted.forEach(task => {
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
    
    // Recalculate Late Start based on Late Finish
    task.ls = task.lf - task.duration;

    // Find predecessors and update their Late Finish
    const dependencies = (task.dependencies || "")
      .split(',')
      .map(d => parseInt(d.trim()))
      .filter(id => !isNaN(id));

    dependencies.forEach(depId => {
      const predecessor = taskMap.get(depId);
      if (predecessor) {
        predecessor.lf = Math.min(predecessor.lf, task.ls);
      }
    });
  }

  // --- CALCULATE FLOAT AND CRITICAL PATH ---
  sorted.forEach((task) => {
    task.float = task.ls - task.es;
  });

  const minFloat =
    sorted.length > 0
      ? sorted.reduce(
          (lowest, task) => Math.min(lowest, task.float),
          Number.POSITIVE_INFINITY,
        )
      : 0;

  // When a required finish date leaves global project float, every task can have
  // positive float. In that case, use the minimum-float chain as critical.
  const criticalThreshold =
    Number.isFinite(minFloat) && minFloat > CRITICAL_FLOAT_EPSILON
      ? minFloat + CRITICAL_FLOAT_EPSILON
      : CRITICAL_FLOAT_EPSILON;

  sorted.forEach((task) => {
    task.isCritical = task.float <= criticalThreshold;
  });

  return { tasks: sorted, error: null };
}

/**
 * Check whether adding a dependency (taskId depends on proposedPredecessorId)
 * would create a circular dependency in the task graph.
 *
 * Logic: Build a successor map from existing dependencies, then BFS from taskId
 * following successors. If proposedPredecessorId is reachable, adding the link
 * would close a loop.
 */
export function wouldCreateCycle(
  taskId: number,
  proposedPredecessorId: number,
  allTasks: { id: number; dependencies: string | null }[],
): boolean {
  if (taskId === proposedPredecessorId) return true;

  // Build successor map: for each task, which tasks depend on it?
  const successors = new Map<number, number[]>();
  for (const t of allTasks) {
    if (!successors.has(t.id)) successors.set(t.id, []);
    const depIds = (t.dependencies || "")
      .split(",")
      .map((d) => parseInt(d.trim()))
      .filter((id) => !isNaN(id));
    for (const depId of depIds) {
      if (!successors.has(depId)) successors.set(depId, []);
      successors.get(depId)!.push(t.id);
    }
  }

  // BFS from taskId through successors — if we reach proposedPredecessorId, it's a cycle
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

// Format CPM data for vis-network
export function formatForVisNetwork(cpmTasks: CPMTask[]) {
  // Create nodes with the design from the screenshot
  const nodes = cpmTasks.map(task => {
    // Determine status label and color
    let statusLabel = '';
    let statusColor = '';
    if (task.status === 'complete') {
      statusLabel = 'complete';
      statusColor = '#10b981'; // green
    } else if (task.status === 'active') {
      statusLabel = 'active';
      statusColor = '#3b82f6'; // blue
    } else if (task.status === 'at-risk') {
      statusLabel = 'at-risk';
      statusColor = '#ef4444'; // red
    } else {
      statusLabel = 'scheduled';
      statusColor = '#6b7280'; // gray
    }

    // Create HTML label matching the screenshot exactly
    const label = `<div style="padding: 8px; text-align: center;">
      <div style="text-align: left; margin-bottom: 4px;">
        <span style="font-size: 11px; color: ${statusColor};">● Task ${task.id}</span>
      </div>
      <div style="font-weight: bold; font-size: 12px; text-align: center; margin-bottom: 2px;">${task.name}</div>
      <div style="font-size: 10px; color: #6b7280; text-align: center; margin-bottom: 8px;">Progress: ${task.progressPercent}%</div>
      
      <table style="width: 100%; border-collapse: collapse; font-size: 10px;">
        <tr>
          <td style="text-align: center; padding: 3px; width: 33.33%;">
            <div style="color: #888; font-size: 9px;">ES</div>
            <div style="font-weight: bold;">${task.es}</div>
          </td>
          <td style="text-align: center; padding: 3px; width: 33.33%; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb;">
            <div style="color: #888; font-size: 9px;">Duration</div>
            <div style="font-weight: bold;">${task.duration}d</div>
          </td>
          <td style="text-align: center; padding: 3px; width: 33.33%;">
            <div style="color: #888; font-size: 9px;">EF</div>
            <div style="font-weight: bold;">${task.ef}</div>
          </td>
        </tr>
        <tr>
          <td style="text-align: center; padding: 3px; border-top: 1px solid #e5e7eb;">
            <div style="color: #888; font-size: 9px;">LS</div>
            <div style="font-weight: bold;">${task.ls}</div>
          </td>
          <td style="text-align: center; padding: 3px; border-left: 1px solid #e5e7eb; border-right: 1px solid #e5e7eb; border-top: 1px solid #e5e7eb;">
            <div style="color: #888; font-size: 9px;">Float</div>
            <div style="font-weight: bold;">${task.float}</div>
          </td>
          <td style="text-align: center; padding: 3px; border-top: 1px solid #e5e7eb;">
            <div style="color: #888; font-size: 9px;">LF</div>
            <div style="font-weight: bold;">${task.lf}</div>
          </td>
        </tr>
      </table>
      
      <div style="margin-top: 6px; font-size: 10px; color: ${statusColor}; font-style: italic;">${statusLabel}</div>
    </div>`;

    return {
      id: task.id,
      label: label,
      shape: 'box',
      color: {
        background: task.isCritical ? '#fee2e2' : task.float < 5 ? '#fef3c7' : '#d1fae5',
        border: task.isCritical ? '#dc2626' : task.float < 5 ? '#f59e0b' : '#10b981',
        highlight: {
          background: task.isCritical ? '#fecaca' : task.float < 5 ? '#fed7aa' : '#a7f3d0',
          border: task.isCritical ? '#b91c1c' : task.float < 5 ? '#ea580c' : '#059669'
        }
      },
      borderWidth: task.isCritical ? 3 : 2,
      borderWidthSelected: task.isCritical ? 4 : 3,
      font: {
        multi: 'html',
        align: 'center',
        color: '#111827',
        size: 12,
        face: 'Inter, system-ui, sans-serif'
      },
      widthConstraint: { minimum: 140, maximum: 160 },
      heightConstraint: { minimum: 120 },
      margin: 10,
      shadow: {
        enabled: true,
        size: 10,
        x: 2,
        y: 2,
        color: 'rgba(0, 0, 0, 0.1)'
      },
      shapeProperties: {
        borderRadius: 8
      }
    };
  });

  // Create edges
  const edges: any[] = [];
  cpmTasks.forEach(task => {
    const dependencies = task.dependencies ? 
      task.dependencies.split(',').map(d => parseInt(d.trim())).filter(id => !isNaN(id)) : 
      [];
    
    dependencies.forEach(depId => {
      edges.push({
        from: depId,
        to: task.id,
        arrows: {
          to: {
            enabled: true,
            scaleFactor: 1.2,
            type: 'arrow'
          }
        },
        color: {
          color: task.isCritical ? '#dc2626' : '#6b7280',
          highlight: task.isCritical ? '#b91c1c' : '#4b5563',
          hover: task.isCritical ? '#991b1b' : '#374151'
        },
        width: task.isCritical ? 3 : 2,
        smooth: {
          enabled: true,
          type: 'cubicBezier',
          roundness: 0.5
        },
        hoverWidth: task.isCritical ? 4 : 3
      });
    });
  });

  return { nodes, edges };
}

// Network options for vis-network
export const networkOptions = {
  layout: {
    hierarchical: {
      enabled: true,
      direction: 'LR', // Left to Right
      sortMethod: 'directed',
      nodeSpacing: 200,
      levelSeparation: 300,
      blockShifting: true,
      edgeMinimization: true,
      parentCentralization: true
    }
  },
  physics: {
    enabled: false // Disable physics for clean hierarchical view
  },
  interaction: {
    hover: true,
    tooltipDelay: 200,
    hideEdgesOnDrag: true,
    hideEdgesOnZoom: true
  },
  nodes: {
    shape: 'box',
    font: {
      multi: true
    }
  },
  edges: {
    smooth: {
      type: 'cubicBezier'
    }
  }
};