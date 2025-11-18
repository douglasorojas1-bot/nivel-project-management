import { Task } from "@shared/schema";
import { differenceInCalendarDays } from "date-fns";
import { calculateEarnedValueMetrics, EarnedValueMetrics } from "./earned-value-calculations";

const parseDependencies = (dependencies?: string | null): number[] => {
  if (!dependencies) return [];
  return dependencies
    .split(",")
    .map((entry) => parseInt(entry.trim(), 10))
    .filter((value) => !Number.isNaN(value));
};

const resolveDate = (value: string | Date): Date => {
  const candidate = value instanceof Date ? value : new Date(value);
  return Number.isNaN(candidate.getTime()) ? new Date() : candidate;
};

const WEEKEND_DAYS = new Set([0, 6]);

const formatDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const isNonWorkingDay = (date: Date, nonWorkingDates?: Set<string>): boolean => {
  if (WEEKEND_DAYS.has(date.getDay())) {
    return true;
  }
  if (nonWorkingDates?.size) {
    return nonWorkingDates.has(formatDateKey(date));
  }
  return false;
};

const addWorkingDays = (
  date: Date,
  days: number,
  nonWorkingDates?: Set<string>
): Date => {
  const cursor = new Date(date);
  if (days === 0) {
    return cursor;
  }
  const direction = days > 0 ? 1 : -1;
  let remaining = Math.abs(days);
  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + direction);
    if (!isNonWorkingDay(cursor, nonWorkingDates)) {
      remaining -= 1;
    }
  }
  return cursor;
};

const countWorkingDaysBetween = (
  start: Date,
  end: Date,
  nonWorkingDates?: Set<string>
): number => {
  if (end <= start) {
    return 0;
  }
  const cursor = new Date(start);
  let count = 0;
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    if (!isNonWorkingDay(cursor, nonWorkingDates)) {
      count += 1;
    }
  }
  return count;
};

const getTaskDurationDays = (
  task: Task,
  nonWorkingDates?: Set<string>
): number => {
  const start = resolveDate(task.startDate as any);
  const end = resolveDate(task.endDate as any);
  if (end < start) {
    console.warn(
      `[ScenarioEngine] Task ${task.id} has an end date before its start date. Duration defaulted to 1 working day.`
    );
    return 1;
  }
  const diff = countWorkingDaysBetween(start, end, nonWorkingDates);
  return Math.max(1, diff);
};

const toIsoString = (value: string | Date): string => resolveDate(value).toISOString();

const normalizeNumber = (value: unknown, fallback = 0): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const coerceDecimalToString = (value: unknown): string => {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return value.toString();
  }
  if (value === null || value === undefined) {
    return "0";
  }
  return String(value);
};

interface TimelineEntry {
  startOffset: number;
  finishOffset: number;
  startDate: string;
  endDate: string;
}

interface TimelineResult {
  schedule: Map<number, TimelineEntry>;
  unresolvedTaskIds: number[];
}

interface TimelineOptions {
  nonWorkingDays?: Set<string>;
}

const buildScenarioTimeline = (
  tasks: Task[],
  durationOverrides: Map<number, number>,
  projectStart: Date,
  baselineStartOffsets: Map<number, number>,
  options: TimelineOptions = {}
): TimelineResult => {
  const nonWorkingDays = options.nonWorkingDays;
  const schedule = new Map<number, TimelineEntry>();
  const dependencyMap = new Map<number, number[]>();
  const successorMap = new Map<number, number[]>();
  const indegree = new Map<number, number>();
  const durations = new Map<number, number>();
  const taskIds = tasks.map((t) => t.id);
  const unresolvedTaskIds: number[] = [];

  tasks.forEach((task) => {
    const deps = parseDependencies(task.dependencies);
    dependencyMap.set(task.id, deps);
    indegree.set(task.id, deps.length);

    deps.forEach((depId) => {
      if (!successorMap.has(depId)) {
        successorMap.set(depId, []);
      }
      successorMap.get(depId)!.push(task.id);
    });

    const baseDuration = getTaskDurationDays(task, nonWorkingDays);
    durations.set(task.id, durationOverrides.get(task.id) ?? baseDuration);
  });

  const queue = taskIds
    .filter((id) => (indegree.get(id) ?? 0) === 0)
    .sort(
      (a, b) =>
        (baselineStartOffsets.get(a) ?? 0) -
        (baselineStartOffsets.get(b) ?? 0)
    );
  const queueMembership = new Set(queue);

  const orderedInsert = (value: number) => {
    if (queueMembership.has(value)) {
      return;
    }
    const valueOffset = baselineStartOffsets.get(value) ?? 0;
    let low = 0;
    let high = queue.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      const midValue = queue[mid];
      const midOffset = baselineStartOffsets.get(midValue) ?? 0;
      if (midOffset === valueOffset) {
        if (midValue <= value) {
          low = mid + 1;
        } else {
          high = mid;
        }
      } else if (midOffset < valueOffset) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    queue.splice(low, 0, value);
    queueMembership.add(value);
  };

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    queueMembership.delete(currentId);
    const deps = dependencyMap.get(currentId) ?? [];
    const baseStart = baselineStartOffsets.get(currentId) ?? 0;
    const earliestDependencyFinish = deps.length
      ? Math.max(
          ...deps.map((depId) => {
            const entry = schedule.get(depId);
            if (!entry) {
              console.warn(
                `[ScenarioEngine] Dependency ${depId} was not scheduled before task ${currentId}.`
              );
              return 0;
            }
            return entry.finishOffset;
          })
        )
      : 0;

    const startOffset = Math.max(earliestDependencyFinish, baseStart);
    const duration = Math.max(1, durations.get(currentId) ?? 1);
    const finishOffset = startOffset + duration;
    const startDate = addWorkingDays(
      projectStart,
      startOffset,
      nonWorkingDays
    ).toISOString();
    const endDate = addWorkingDays(
      projectStart,
      finishOffset,
      nonWorkingDays
    ).toISOString();

    schedule.set(currentId, {
      startOffset,
      finishOffset,
      startDate,
      endDate,
    });

    const successors = successorMap.get(currentId) ?? [];
    successors.forEach((successorId) => {
      const nextIndegree = (indegree.get(successorId) ?? 0) - 1;
      indegree.set(successorId, nextIndegree);
      if (nextIndegree <= 0) {
        orderedInsert(successorId);
      }
    });
  }

  if (schedule.size !== taskIds.length) {
    tasks.forEach((task) => {
      if (schedule.has(task.id)) return;
      unresolvedTaskIds.push(task.id);
      const baseStart = baselineStartOffsets.get(task.id) ?? 0;
      const duration = Math.max(1, durations.get(task.id) ?? 1);
      const startOffset = baseStart;
      const finishOffset = baseStart + duration;
      schedule.set(task.id, {
        startOffset,
        finishOffset,
        startDate: addWorkingDays(
          projectStart,
          startOffset,
          nonWorkingDays
        ).toISOString(),
        endDate: addWorkingDays(
          projectStart,
          finishOffset,
          nonWorkingDays
        ).toISOString(),
      });
    });
  }

  return { schedule, unresolvedTaskIds };
};

const serializeTasksForMetrics = (tasks: Task[]): any[] =>
  tasks.map((taskRecord) => ({
    ...taskRecord,
    startDate: toIsoString(taskRecord.startDate as any),
    endDate: toIsoString(taskRecord.endDate as any),
    estimatedCost: coerceDecimalToString(taskRecord.estimatedCost),
    actualCost: coerceDecimalToString(taskRecord.actualCost),
  }));

export interface ScenarioSimulationResult {
  metrics: EarnedValueMetrics;
  baselineMetrics: EarnedValueMetrics;
  baselineFinishDate: string;
  scenarioFinishDate: string;
  finishDeltaDays: number;
  totalCostImpact: number;
  warnings: { unresolvedTaskIds: number[] };
}

interface ScenarioSimulationOptions {
  tasks: Task[];
  targetTaskId: number;
  durationDelta?: number;
  costDelta?: number;
  baselineMetrics?: EarnedValueMetrics;
  baselineFinishDate?: Date;
}

export function runScenarioSimulation({
  tasks,
  targetTaskId,
  durationDelta = 0,
  costDelta = 0,
  baselineMetrics,
  baselineFinishDate,
}: ScenarioSimulationOptions): ScenarioSimulationResult {
  if (!tasks || tasks.length === 0) {
    const emptyMetrics =
      baselineMetrics ??
      calculateEarnedValueMetrics([]);
    const baselineFinish =
      baselineFinishDate ?? new Date();
    return {
      metrics: emptyMetrics,
      baselineMetrics: emptyMetrics,
      baselineFinishDate: baselineFinish.toISOString(),
      scenarioFinishDate: baselineFinish.toISOString(),
      finishDeltaDays: 0,
      totalCostImpact: 0,
      warnings: { unresolvedTaskIds: [] },
    };
  }

  const baselineFinish =
    baselineFinishDate ??
    tasks.reduce((latest, current) => {
      const endDate = resolveDate(current.endDate as any);
      return endDate > latest ? endDate : latest;
    }, resolveDate(tasks[0].endDate as any));

  const normalizedBaselineTasks = serializeTasksForMetrics(tasks);
  const baselineMetricsComputed =
    baselineMetrics ?? calculateEarnedValueMetrics(normalizedBaselineTasks);

  const clonedTasks = tasks.map((taskRecord) => ({ ...taskRecord }));
  const projectStartCandidates = clonedTasks.map((t) =>
    resolveDate(t.startDate as any).getTime()
  );
  const projectStartDate = new Date(Math.min(...projectStartCandidates));

  const baselineStartOffsets = new Map<number, number>();
  clonedTasks.forEach((t) => {
    const startValue = resolveDate(t.startDate as any);
    const offset = Math.max(
      0,
      countWorkingDaysBetween(projectStartDate, startValue)
    );
    baselineStartOffsets.set(t.id, offset);
  });

  const durationOverrides = new Map<number, number>();
  // NOTE: Only the target task receives a direct duration override to avoid
  // surprising cascades. Propagation toggles can be layered on later if
  // scenario requirements call for auto-compressing successor chains.
  const selectedTask = clonedTasks.find((candidate) => candidate.id === targetTaskId);
  if (selectedTask) {
    const baseDuration = getTaskDurationDays(selectedTask);
    durationOverrides.set(
      selectedTask.id,
      Math.max(1, baseDuration + durationDelta)
    );
  }

  const { schedule, unresolvedTaskIds } = buildScenarioTimeline(
    clonedTasks as Task[],
    durationOverrides,
    projectStartDate,
    baselineStartOffsets
  );

  const scenarioTasks = clonedTasks.map((taskRecord) => {
    const scheduleEntry = schedule.get(taskRecord.id);
    const isPrimary = taskRecord.id === targetTaskId;
    const actualCost = normalizeNumber(taskRecord.actualCost, 0);
    const adjustedActual = isPrimary
      ? Math.max(0, actualCost + costDelta)
      : actualCost;

    return {
      ...taskRecord,
      startDate: scheduleEntry?.startDate ?? toIsoString(taskRecord.startDate as any),
      endDate: scheduleEntry?.endDate ?? toIsoString(taskRecord.endDate as any),
      estimatedCost: taskRecord.estimatedCost,
      actualCost: adjustedActual.toString(),
    };
  });

  const scenarioMetrics = calculateEarnedValueMetrics(scenarioTasks);
  const scenarioFinishDate = scenarioTasks.reduce((latest, currentTask) => {
    const endDate = resolveDate(currentTask.endDate as any);
    return endDate > latest ? endDate : latest;
  }, baselineFinish);

  const finishDeltaDays = differenceInCalendarDays(
    scenarioFinishDate,
    baselineFinish
  );

  return {
    metrics: scenarioMetrics,
    baselineMetrics: baselineMetricsComputed,
    baselineFinishDate: baselineFinish.toISOString(),
    scenarioFinishDate: scenarioFinishDate.toISOString(),
    finishDeltaDays,
    totalCostImpact:
      scenarioMetrics.actualCost - baselineMetricsComputed.actualCost,
    warnings: { unresolvedTaskIds },
  };
}

