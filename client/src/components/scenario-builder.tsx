// Task-level scenario builder with EV recalculation, dependency propagation, and scenario saving.
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, AlertTriangle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Task } from "@shared/schema";
import { useProjectStore } from "@/stores/projectStore";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { toNumber } from "@/lib/utils";
import { calculateCompleteEarnedValueMetrics } from "@/lib/earned-value";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { addWorkingDays, countWorkingDaysBetween } from "../../../shared/calendar-utils";

interface ScenarioBuilderProps {
  open: boolean;
  onClose: () => void;
  task: Task;
  earnedValueMetrics?: {
    schedulePerformanceIndex: number;
    costPerformanceIndex: number;
    scheduleVariance: number;
    costVariance: number;
  };
}

interface ScenarioImpacts {
  spi: number;
  cpi: number;
  sv: number;
  cv: number;
  pv: number;
  ev: number;
  ac: number;
  newEndDate: string;
  baselineEndDate: string;
  finishDeltaDays: number;
  totalCostImpact: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const coerceMetric = (value: unknown, fallback: number): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === "string") {
    return toNumber(value, fallback);
  }
  return fallback;
};

const resolveDate = (value: string | Date): Date => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

const parseDependencies = (dependencies?: string | null): number[] => {
  if (!dependencies) return [];
  return dependencies
    .split(",")
    .map((entry) => parseInt(entry.trim(), 10))
    .filter((value) => !Number.isNaN(value));
};

const getTaskDurationDays = (
  task: Task,
  nonWorkingDates?: Set<string>,
): number => {
  const start = resolveDate(task.startDate as any);
  const end = resolveDate(task.endDate as any);
  if (end < start) {
    console.warn(
      `[ScenarioBuilder] Task ${task.id} has an end date before its start date. Duration set to 1 working day.`,
    );
    return 1;
  }
  const diff = countWorkingDaysBetween(start, end, nonWorkingDates);
  return Math.max(1, diff);
};

const formatDateOnly = (value: string | Date): string => {
  return format(resolveDate(value), "yyyy-MM-dd");
};

const countSignedWorkingDaysBetween = (
  start: Date,
  end: Date,
  nonWorkingDates?: Set<string>,
): number => {
  if (end >= start) {
    return countWorkingDaysBetween(start, end, nonWorkingDates);
  }
  return -countWorkingDaysBetween(end, start, nonWorkingDates);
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
  validation: ScenarioGraphValidation;
}

interface TimelineOptions {
  nonWorkingDays?: Set<string>;
}

export interface MissingScenarioDependency {
  taskId: number;
  dependencyId: number;
}

export type ScenarioGraphValidation =
  | { valid: true; type: null; missingDependencies: []; unresolvedTaskIds: [] }
  | {
      valid: false;
      type: "missing_dependency";
      missingDependencies: MissingScenarioDependency[];
      unresolvedTaskIds: number[];
    }
  | {
      valid: false;
      type: "circular_dependency";
      missingDependencies: [];
      unresolvedTaskIds: number[];
    };

const validateScenarioDependencies = (tasks: Task[]): ScenarioGraphValidation => {
  const taskIds = new Set(tasks.map((task) => task.id));
  const missingDependencies: MissingScenarioDependency[] = [];

  tasks.forEach((task) => {
    parseDependencies(task.dependencies).forEach((dependencyId) => {
      if (!taskIds.has(dependencyId)) {
        missingDependencies.push({ taskId: task.id, dependencyId });
      }
    });
  });

  if (missingDependencies.length > 0) {
    return {
      valid: false,
      type: "missing_dependency",
      missingDependencies,
      unresolvedTaskIds: Array.from(
        new Set(missingDependencies.map((entry) => entry.taskId)),
      ),
    };
  }

  return {
    valid: true,
    type: null,
    missingDependencies: [],
    unresolvedTaskIds: [],
  };
};

export const buildScenarioTimeline = (
  tasks: Task[],
  durationOverrides: Map<number, number>,
  projectStart: Date,
  baselineStartOffsets: Map<number, number>,
  options: TimelineOptions = {},
): TimelineResult => {
  const nonWorkingDays = options.nonWorkingDays;
  const schedule = new Map<number, TimelineEntry>();
  const dependencyMap = new Map<number, number[]>();
  const successorMap = new Map<number, number[]>();
  const indegree = new Map<number, number>();
  const durations = new Map<number, number>();
  const taskIds = tasks.map((t) => t.id);
  const dependencyValidation = validateScenarioDependencies(tasks);

  if (!dependencyValidation.valid) {
    return {
      schedule,
      unresolvedTaskIds: dependencyValidation.unresolvedTaskIds,
      validation: dependencyValidation,
    };
  }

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
        (baselineStartOffsets.get(a) ?? 0) - (baselineStartOffsets.get(b) ?? 0),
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
    const earliestFromDeps = deps.length
      ? Math.max(
          ...deps.map((depId) => {
            const entry = schedule.get(depId);
            if (!entry) {
              console.warn(
                `[ScenarioBuilder] Dependency ${depId} was not scheduled before task ${currentId}.`,
              );
              return 0;
            }
            return entry.finishOffset;
          }),
        )
      : 0;

    const startOffset = Math.max(earliestFromDeps, baseStart);
    const duration = Math.max(1, durations.get(currentId) ?? 1);
    const finishOffset = startOffset + duration;
    const startDate = addWorkingDays(
      projectStart,
      startOffset,
      nonWorkingDays,
    ).toISOString();
    const endDate = addWorkingDays(
      projectStart,
      finishOffset,
      nonWorkingDays,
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
    const unresolvedTaskIds = tasks
      .filter((task) => !schedule.has(task.id))
      .map((task) => task.id);
    return {
      schedule: new Map(),
      unresolvedTaskIds,
      validation: {
        valid: false,
        type: "circular_dependency",
        missingDependencies: [],
        unresolvedTaskIds,
      },
    };
  }

  return {
    schedule,
    unresolvedTaskIds: [],
    validation: {
      valid: true,
      type: null,
      missingDependencies: [],
      unresolvedTaskIds: [],
    },
  };
};

const buildBaselineImpacts = (
  baseMetrics: {
    spi: number;
    cpi: number;
    sv: number;
    cv: number;
    pv: number;
    ev: number;
    ac: number;
  },
  baselineProjectFinish: Date,
): ScenarioImpacts => ({
  spi: baseMetrics.spi,
  cpi: baseMetrics.cpi,
  sv: baseMetrics.sv,
  cv: baseMetrics.cv,
  pv: baseMetrics.pv,
  ev: baseMetrics.ev,
  ac: baseMetrics.ac,
  newEndDate: formatDateOnly(baselineProjectFinish),
  baselineEndDate: formatDateOnly(baselineProjectFinish),
  finishDeltaDays: 0,
  totalCostImpact: 0,
});

const formatScenarioPreview = (rawResults: unknown): string | null => {
  try {
    const parsed =
      typeof rawResults === "string" ? JSON.parse(rawResults) : rawResults;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }
    const deltaSPI =
      typeof (parsed as any).deltaSPI === "number"
        ? (parsed as any).deltaSPI
        : undefined;
    const deltaCPI =
      typeof (parsed as any).deltaCPI === "number"
        ? (parsed as any).deltaCPI
        : undefined;
    const deltaFinishDays =
      typeof (parsed as any).deltaFinishDays === "number"
        ? (parsed as any).deltaFinishDays
        : undefined;

    const parts: string[] = [];
    if (typeof deltaSPI === "number") {
      parts.push(`ΔSPI ${deltaSPI >= 0 ? "+" : ""}${deltaSPI.toFixed(2)}`);
    }
    if (typeof deltaCPI === "number") {
      parts.push(`ΔCPI ${deltaCPI >= 0 ? "+" : ""}${deltaCPI.toFixed(2)}`);
    }
    if (typeof deltaFinishDays === "number") {
      parts.push(
        `ΔFinish ${deltaFinishDays >= 0 ? "+" : ""}${deltaFinishDays}wd`,
      );
    }

    return parts.length > 0 ? parts.join(" · ") : null;
  } catch {
    return null;
  }
};

export function ScenarioBuilder({
  task,
  earnedValueMetrics,
}: Omit<ScenarioBuilderProps, "open" | "onClose">) {
  const [durationAdj, setDurationAdj] = useState(0);
  const [costAdj, setCostAdj] = useState(0);
  const [scenarioSummary, setScenarioSummary] = useState("");

  const { toast } = useToast();
  const { addAuditLog } = useProjectStore();
  const {
    tasks: projectTasks,
    project,
    earnedValueMetrics: unifiedEarnedValue,
    currentApprovedBudget,
  } = useUnifiedProjectData(task.projectId);

  const baseMetrics = useMemo(() => {
    const metricsSource = unifiedEarnedValue ?? earnedValueMetrics;
    if (metricsSource) {
      const spi = clamp(
        coerceMetric(
          (metricsSource as any)?.schedulePerformanceIndex ??
            (metricsSource as any)?.spi,
          1,
        ),
        0.1,
        3,
      );
      const cpi = clamp(
        coerceMetric(
          (metricsSource as any)?.costPerformanceIndex ??
            (metricsSource as any)?.cpi,
          1,
        ),
        0.1,
        3,
      );
      const sv = coerceMetric(
        (metricsSource as any)?.scheduleVariance ?? (metricsSource as any)?.sv,
        0,
      );
      const cv = coerceMetric(
        (metricsSource as any)?.costVariance ?? (metricsSource as any)?.cv,
        0,
      );
      const pv = coerceMetric(
        (metricsSource as any)?.plannedValue ?? (metricsSource as any)?.pv,
        0,
      );
      const ev = coerceMetric(
        (metricsSource as any)?.earnedValue ?? (metricsSource as any)?.ev,
        0,
      );
      const ac = coerceMetric(
        (metricsSource as any)?.actualCost ?? (metricsSource as any)?.ac,
        0,
      );
      return { spi, cpi, sv, cv, pv, ev, ac };
    }

    if (projectTasks.length) {
      const fallback = calculateCompleteEarnedValueMetrics(
        projectTasks,
        currentApprovedBudget > 0 ? currentApprovedBudget : undefined,
      );
      return {
        spi: fallback.schedulePerformanceIndex,
        cpi: fallback.costPerformanceIndex,
        sv: fallback.scheduleVariance,
        cv: fallback.costVariance,
        pv: fallback.plannedValue,
        ev: fallback.earnedValue,
        ac: fallback.actualCost,
      };
    }

    return { spi: 1, cpi: 1, sv: 0, cv: 0, pv: 0, ev: 0, ac: 0 };
  }, [
    earnedValueMetrics,
    unifiedEarnedValue,
    projectTasks,
    currentApprovedBudget,
  ]);

  const baselineProjectFinish = useMemo(() => {
    const collection = projectTasks.length > 0 ? projectTasks : [task];
    const fallback = resolveDate(task.endDate as any);
    if (collection.length === 0) {
      return fallback;
    }
    return collection.reduce((latest, currentTask) => {
      const currentEnd = resolveDate(currentTask.endDate as any);
      return currentEnd > latest ? currentEnd : latest;
    }, fallback);
  }, [projectTasks, task]);

  const baselineProjectStart = useMemo(() => {
    const collection = projectTasks.length > 0 ? projectTasks : [task];
    if (collection.length === 0) {
      return resolveDate(task.startDate as any);
    }
    let earliest = resolveDate(collection[0].startDate as any);
    collection.forEach((currentTask) => {
      const currentStart = resolveDate(currentTask.startDate as any);
      if (currentStart < earliest) {
        earliest = currentStart;
      }
    });
    return earliest;
  }, [projectTasks, task]);

  const durationBounds = useMemo(() => {
    const start = resolveDate(task.startDate as any);
    const end = resolveDate(task.endDate as any);
    const baselineDuration = getTaskDurationDays(task);
    const dynamicRange = Math.max(1, Math.round(baselineDuration * 0.4));
    const accelerationRoom = Math.min(
      dynamicRange,
      Math.max(0, baselineDuration - 1),
    );
    const projectEnd = project ? resolveDate(project.endDate as any) : end;
    const extendBuffer =
      projectEnd > end ? countWorkingDaysBetween(end, projectEnd) : 0;
    const extendRange = Math.min(
      dynamicRange,
      extendBuffer > 0 ? extendBuffer : dynamicRange,
    );
    return {
      min: -accelerationRoom,
      max: extendRange,
      baselineDuration,
    };
  }, [project, task.startDate, task.endDate]);

  const costBounds = useMemo(() => {
    const estimatedCost = Math.max(0, toNumber(task.estimatedCost as any, 0));
    const baseRange = Math.round(estimatedCost * 0.25);
    const safeRange = Math.max(500, Math.min(baseRange || 0, 500000));
    const step = Math.max(100, Math.round(safeRange / 50));
    return {
      min: -safeRange,
      max: safeRange,
      step,
    };
  }, [task.estimatedCost]);

  // NEW: Dynamic Scenario Management
  const queryClient = useQueryClient();

  // Load existing scenarios for this task
  const { data: savedScenarios = [] } = useQuery({
    queryKey: ["/api/tasks", task.id, "scenarios"],
    queryFn: () =>
      fetch(`/api/tasks/${task.id}/scenarios`).then((res) => res.json()),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Mutation for saving scenarios
  const saveScenarioMutation = useMutation({
    mutationFn: async (scenarioData: {
      name: string;
      description?: string;
      parameters: any;
      results: any;
    }) => {
      const response = await fetch(`/api/tasks/${task.id}/scenarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...scenarioData,
          projectId: task.projectId,
          taskId: task.id,
          parameters: JSON.stringify(scenarioData.parameters),
          results: JSON.stringify(scenarioData.results),
        }),
      });
      if (!response.ok) throw new Error("Failed to save scenario");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/tasks", task.id, "scenarios"],
      });
      toast({
        title: "Scenario Saved",
        description: "Scenario analysis has been saved successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to save scenario",
        variant: "destructive",
      });
    },
  });

  // Mutation for deleting scenarios
  const deleteScenarioMutation = useMutation({
    mutationFn: async (scenarioId: number) => {
      const response = await fetch(`/api/scenarios/${scenarioId}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete scenario");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/tasks", task.id, "scenarios"],
      });
      toast({
        title: "Scenario Deleted",
        description: "Scenario has been deleted successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete scenario",
        variant: "destructive",
      });
    },
  });

  // Reset values when task changes
  useEffect(() => {
    setDurationAdj(0);
    setCostAdj(0);
    setScenarioSummary("");
  }, [task.id]);

  useEffect(() => {
    setDurationAdj((prev) =>
      clamp(prev, durationBounds.min, durationBounds.max),
    );
  }, [durationBounds.min, durationBounds.max]);

  useEffect(() => {
    setCostAdj((prev) => clamp(prev, costBounds.min, costBounds.max));
  }, [costBounds.min, costBounds.max]);

  const analysis = useMemo(() => {
    const tasksSource = projectTasks.length > 0 ? projectTasks : [task];
    if (tasksSource.length === 0) {
      return {
        impacts: buildBaselineImpacts(baseMetrics, baselineProjectFinish),
        validation: {
          valid: true,
          type: null,
          missingDependencies: [],
          unresolvedTaskIds: [],
        },
        unresolvedTaskIds: [],
      } satisfies {
        impacts: ScenarioImpacts;
        validation: ScenarioGraphValidation;
        unresolvedTaskIds: number[];
      };
    }

    const clonedTasks = tasksSource.map((taskRecord) => ({ ...taskRecord }));
    const projectStartCandidates = clonedTasks.map((t) =>
      resolveDate(t.startDate as any).getTime(),
    );
    const projectStartDate =
      projectStartCandidates.length > 0
        ? new Date(Math.min(...projectStartCandidates))
        : resolveDate(task.startDate as any);

    const baselineStartOffsets = new Map<number, number>();
    clonedTasks.forEach((t) => {
      const startValue = resolveDate(t.startDate as any);
      const offset = Math.max(
        0,
        countWorkingDaysBetween(projectStartDate, startValue),
      );
      baselineStartOffsets.set(t.id, offset);
    });

    const durationOverrides = new Map<number, number>();
    // NOTE: Duration overrides are intentionally scoped to the focused task.
    // Future iterations can introduce a propagation toggle to cascade changes
    // once product requirements for auto-crashing successors are finalized.
    const selectedTask = clonedTasks.find(
      (candidate) => candidate.id === task.id,
    );
    if (selectedTask) {
      const baseDuration = getTaskDurationDays(selectedTask);
      durationOverrides.set(
        selectedTask.id,
        Math.max(1, baseDuration + durationAdj),
      );
    }

    const {
      schedule: timeline,
      unresolvedTaskIds,
      validation,
    } = buildScenarioTimeline(
      clonedTasks as Task[],
      durationOverrides,
      projectStartDate,
      baselineStartOffsets,
    );

    if (!validation.valid) {
      return {
        impacts: buildBaselineImpacts(baseMetrics, baselineProjectFinish),
        validation,
        unresolvedTaskIds,
      };
    }

    const scenarioTasks = clonedTasks.map((taskRecord) => {
      const schedule = timeline.get(taskRecord.id);
      const isPrimary = taskRecord.id === task.id;
      const actualCost = toNumber(taskRecord.actualCost as any, 0);
      return {
        ...taskRecord,
        startDate: schedule?.startDate ?? taskRecord.startDate,
        endDate: schedule?.endDate ?? taskRecord.endDate,
        estimatedCost: taskRecord.estimatedCost,
        actualCost: isPrimary
          ? Math.max(0, actualCost + costAdj).toString()
          : taskRecord.actualCost,
      };
    }) as Task[];

    const scenarioMetrics = calculateCompleteEarnedValueMetrics(
      scenarioTasks,
      currentApprovedBudget > 0 ? currentApprovedBudget : undefined,
    );
    const scenarioFinishDate = scenarioTasks.reduce((latest, currentTask) => {
      const endDate = resolveDate(currentTask.endDate as any);
      return endDate > latest ? endDate : latest;
    }, baselineProjectFinish);

    const finishDeltaDays = countSignedWorkingDaysBetween(
      baselineProjectFinish,
      scenarioFinishDate,
    );

    return {
      impacts: {
        spi: scenarioMetrics.schedulePerformanceIndex,
        cpi: scenarioMetrics.costPerformanceIndex,
        sv: scenarioMetrics.scheduleVariance,
        cv: scenarioMetrics.costVariance,
        pv: scenarioMetrics.plannedValue,
        ev: scenarioMetrics.earnedValue,
        ac: scenarioMetrics.actualCost,
        newEndDate: formatDateOnly(scenarioFinishDate),
        baselineEndDate: formatDateOnly(baselineProjectFinish),
        finishDeltaDays,
        totalCostImpact: scenarioMetrics.actualCost - baseMetrics.ac,
      },
      validation,
      unresolvedTaskIds,
    };
  }, [
    projectTasks,
    task,
    durationAdj,
    costAdj,
    baseMetrics,
    baselineProjectFinish,
    currentApprovedBudget,
  ]);
  const impacts = analysis.impacts;
  const graphValidation = analysis.validation;
  const unresolvedTaskIds = analysis.unresolvedTaskIds;

  const finishDeltaText =
    impacts.finishDeltaDays === 0
      ? "No change"
      : `${impacts.finishDeltaDays > 0 ? "+" : ""}${impacts.finishDeltaDays} working days`;
  const finishDeltaTone =
    impacts.finishDeltaDays > 0
      ? "text-red-600"
      : impacts.finishDeltaDays < 0
        ? "text-green-600"
        : "text-gray-600";

  const unresolvedTaskNames = useMemo(() => {
    if (unresolvedTaskIds.length === 0) {
      return [];
    }
    const source = projectTasks.length > 0 ? projectTasks : [task];
    const nameById = new Map<number, string>();
    source.forEach((entry) => {
      nameById.set(entry.id, entry.name ?? `Task #${entry.id}`);
    });
    return unresolvedTaskIds.map(
      (taskId) => nameById.get(taskId) ?? `Task #${taskId}`,
    );
  }, [unresolvedTaskIds, projectTasks, task]);

  const missingDependencyText = useMemo(() => {
    if (
      !graphValidation ||
      graphValidation.valid ||
      graphValidation.type !== "missing_dependency"
    ) {
      return "";
    }
    return graphValidation.missingDependencies
      .map((entry) => `Task #${entry.taskId} -> missing #${entry.dependencyId}`)
      .join(", ");
  }, [graphValidation]);

  // NEW: Enhanced save scenario function
  const handleSaveScenario = async () => {
    if (!graphValidation.valid) {
      toast({
        title: "Dependency forecast blocked",
        description: "Fix missing or circular dependency references before saving this forecast.",
        variant: "destructive",
      });
      return;
    }

    const scenarioName = `${task.name} - Scenario ${new Date().toLocaleDateString()}`;
    const notes = scenarioSummary.trim();
    const defaultDescription = `Duration ${durationAdj >= 0 ? "+" : ""}${durationAdj}wd, Cost ${costAdj >= 0 ? "+" : ""}$${Math.abs(costAdj).toLocaleString()}, Finish ${impacts.finishDeltaDays >= 0 ? "+" : ""}${impacts.finishDeltaDays}wd`;
    const scenarioParams = {
      durationAdj,
      costAdj,
      durationBounds,
      costBounds,
      baselineFinish: impacts.baselineEndDate,
      baseSPI: baseMetrics.spi,
      baseCPI: baseMetrics.cpi,
      timestamp: new Date().toISOString(),
    };
    const scenarioResults = {
      ...impacts,
      deltaSPI: impacts.spi - baseMetrics.spi,
      deltaCPI: impacts.cpi - baseMetrics.cpi,
      deltaFinishDays: impacts.finishDeltaDays,
      deltaCost: impacts.totalCostImpact,
    };

    await saveScenarioMutation.mutateAsync({
      name: scenarioName,
      description: notes || defaultDescription,
      parameters: scenarioParams,
      results: scenarioResults,
    });

    // Log to audit trail
    addAuditLog({
      date: new Date().toLocaleDateString(),
      userInitials: "CU",
      userName: "Current User",
      userRole: "Manager",
      action: "create",
      change: `Created scenario analysis for ${task.name}`,
      targetType: "task",
      targetId: task.id.toString(),
      targetName: task.name,
    });
  };

  // Load saved scenario
  const loadScenario = (scenario: any) => {
    try {
      const params = JSON.parse(scenario.parameters);
      const nextDuration =
        typeof params.durationAdj === "number" ? params.durationAdj : 0;
      const nextCost = typeof params.costAdj === "number" ? params.costAdj : 0;
      setDurationAdj(
        clamp(nextDuration, durationBounds.min, durationBounds.max),
      );
      setCostAdj(clamp(nextCost, costBounds.min, costBounds.max));
      setScenarioSummary(scenario.description || "");

      toast({
        title: "Scenario Loaded",
        description: `Loaded scenario: ${scenario.name}`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load scenario",
        variant: "destructive",
      });
    }
  };

  // Digital Twin: Simple visual comparison
  const renderMiniGantt = () => {
    const baselineDuration = Math.max(
      1,
      Math.abs(
        countSignedWorkingDaysBetween(
          baselineProjectStart,
          baselineProjectFinish,
        ),
      ) || 1,
    );
    const scenarioDuration = Math.max(
      1,
      baselineDuration + impacts.finishDeltaDays,
    );
    const baselineWidth = 55;
    const scenarioWidth = Math.max(
      20,
      Math.min(90, (scenarioDuration / baselineDuration) * baselineWidth),
    );
    const finishDeltaLabel =
      impacts.finishDeltaDays === 0
        ? "No change"
        : `${impacts.finishDeltaDays > 0 ? "+" : ""}${impacts.finishDeltaDays} working days`;

    return (
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-600 mb-2">Schedule Preview:</p>
        <div className="space-y-2">
          <div>
            <p className="text-xs text-gray-500 mb-1">Baseline</p>
            <div className="h-3 bg-gray-200 rounded">
              <div
                className="h-full bg-blue-400 rounded transition-all duration-300"
                style={{ width: `${baselineWidth}%` }}
              />
            </div>
          </div>
          <div>
            <p className="text-xs text-gray-500 mb-1">Scenario</p>
            <div className="h-3 bg-gray-200 rounded">
              <div
                className={`h-full rounded transition-all duration-300 ${
                  scenarioDuration >= baselineDuration
                    ? "bg-red-400"
                    : "bg-green-400"
                }`}
                style={{ width: `${scenarioWidth}%` }}
              />
            </div>
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Project finish shift: {finishDeltaLabel}
        </p>
      </div>
    );
  };

  const getIndexColor = (value: number) => {
    if (!Number.isFinite(value)) {
      return "text-gray-500";
    }
    if (value >= 1) {
      return "text-green-600";
    }
    if (value >= 0.9) {
      return "text-amber-600";
    }
    return "text-red-600";
  };

  const getVarianceColor = (value: number) => {
    if (!Number.isFinite(value)) {
      return "text-gray-500";
    }
    if (value > 0) {
      return "text-green-600";
    }
    if (value < 0) {
      return "text-red-600";
    }
    return "text-gray-600";
  };

  const formatVariance = (value: number) => {
    if (!Number.isFinite(value) || value === 0) {
      return "$0";
    }
    const formatted = Math.abs(value).toLocaleString();
    const sign = value > 0 ? "+" : "-";
    return `${sign}$${formatted}`;
  };

  return (
    <div className="space-y-4">
      <div className="text-sm text-gray-600">
        Test adjustments for: <strong>{task.name}</strong>
      </div>

      {unresolvedTaskIds.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>
            {graphValidation.type === "missing_dependency"
              ? "Missing dependency detected"
              : "Circular dependency detected"}
          </AlertTitle>
          <AlertDescription>
            Dependency forecast is unavailable until the graph is valid.{" "}
            {graphValidation.type === "missing_dependency" ? (
              <>
                Missing references:{" "}
                <span className="font-medium">{missingDependencyText}</span>.
              </>
            ) : (
              <>
                Circular references affect:{" "}
                <span className="font-medium">
                  {unresolvedTaskNames.join(", ")}
                </span>
                .
              </>
            )}{" "}
            Fix dependencies before saving or relying on this preview.
          </AlertDescription>
        </Alert>
      )}

      {/* NEW: Saved Scenarios Section */}
      {savedScenarios.length > 0 && (
        <Card>
          <CardContent className="pt-4">
            <h4 className="text-lg font-semibold mb-3">📚 Saved Scenarios</h4>
            <div className="grid gap-2 max-h-32 overflow-y-auto">
              {savedScenarios.map((scenario: any) => {
                const resultSummary = formatScenarioPreview(scenario.results);
                return (
                  <div
                    key={scenario.id}
                    className="flex items-center justify-between p-2 border rounded hover:bg-gray-50"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-sm">{scenario.name}</p>
                      <p className="text-xs text-gray-500">
                        {scenario.description || "No notes provided"}
                      </p>
                      {resultSummary && (
                        <p className="text-xs text-gray-500 mt-1">
                          {resultSummary}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => loadScenario(scenario)}
                        className="text-xs"
                      >
                        Load
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          deleteScenarioMutation.mutate(scenario.id)
                        }
                        className="text-xs text-red-600 hover:text-red-700"
                        disabled={deleteScenarioMutation.isPending}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="space-y-6">
        {/* Current Status */}
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between">
              <Badge variant="outline" className="text-sm">
                {task.progressPercent}% Complete
              </Badge>
              <div className="text-sm text-gray-600">
                Current End: {new Date(task.endDate).toLocaleDateString()}
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Controls Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Dependency Forecast Controls</h3>

            {/* Duration Adjustment */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">
                  Duration Adjustment
                </label>
                <span className="text-sm text-blue-600">
                  {durationAdj > 0 ? "+" : ""}
                  {durationAdj} working days
                </span>
              </div>
              <Slider
                value={[durationAdj]}
                min={durationBounds.min}
                max={durationBounds.max}
                step={1}
                onValueChange={([v]) => setDurationAdj(v)}
                className="w-full"
                disabled={durationBounds.min === 0 && durationBounds.max === 0}
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>{durationBounds.min}wd (accelerate)</span>
                <span>
                  {durationBounds.max >= 0
                    ? `+${durationBounds.max}`
                    : durationBounds.max}
                  wd (delay)
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Applies only to this activity; successors don&apos;t auto-crash yet. If tasks are tightly linked, the change may have limited effect.
              </p>
            </div>

            {/* Cost Adjustment */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Cost Adjustment</label>
                <span className="text-sm text-blue-600">
                  {costAdj > 0 ? "+" : ""}${costAdj.toLocaleString()}
                </span>
              </div>
              <Slider
                value={[costAdj]}
                min={costBounds.min}
                max={costBounds.max}
                step={costBounds.step}
                onValueChange={([v]) => setCostAdj(v)}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500">
                <span>{costBounds.min.toLocaleString()} (decrease AC)</span>
                <span>{`+${costBounds.max.toLocaleString()}`} (increase AC)</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Adjusts Actual Cost for this activity only; use negative for savings, positive for overruns. Budget/BAC is unchanged.
              </p>
            </div>

            {/* Digital Twin Preview */}
            <div>
              <h4 className="text-sm font-medium mb-2">Dependency Forecast Preview</h4>
              {renderMiniGantt()}
            </div>
          </div>

          {/* Impacts Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Forecast Impacts</h3>

            <div className="grid grid-cols-2 gap-3">
              <Card>
                <CardContent className="pt-3">
                  <div className="text-center">
                    <TrendingUp className="h-5 w-5 mx-auto mb-1 text-blue-600" />
                    <p className="text-xs text-gray-600">SPI</p>
                    <p
                      className={`text-sm font-semibold ${getIndexColor(impacts.spi)}`}
                    >
                      {impacts.spi.toFixed(3)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-3">
                  <div className="text-center">
                    <TrendingUp className="h-5 w-5 mx-auto mb-1 text-green-600" />
                    <p className="text-xs text-gray-600">CPI</p>
                    <p
                      className={`text-sm font-semibold ${getIndexColor(impacts.cpi)}`}
                    >
                      {impacts.cpi.toFixed(3)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-3">
                  <div className="text-center">
                    <AlertTriangle className="h-5 w-5 mx-auto mb-1 text-orange-600" />
                    <p className="text-xs text-gray-600">Schedule Variance</p>
                    <p
                      className={`text-sm font-semibold ${getVarianceColor(impacts.sv)}`}
                    >
                      {formatVariance(impacts.sv)}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-3">
                  <div className="text-center">
                    <AlertTriangle className="h-5 w-5 mx-auto mb-1 text-red-600" />
                    <p className="text-xs text-gray-600">Cost Variance</p>
                    <p
                      className={`text-sm font-semibold ${getVarianceColor(impacts.cv)}`}
                    >
                      {formatVariance(impacts.cv)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="pt-3">
                <p className="text-sm">
                  <strong>Scenario Finish:</strong> {impacts.newEndDate}{" "}
                  <span className={`ml-1 text-xs ${finishDeltaTone}`}>
                    ({finishDeltaText})
                  </span>
                </p>
                <p className="text-xs text-gray-500">
                  Baseline finish: {impacts.baselineEndDate}
                </p>
                <p className="text-sm mt-2">
                  <strong>Total Cost Impact:</strong>{" "}
                  {formatVariance(impacts.totalCostImpact)}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Save Scenario Section */}
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Scenario Notes</label>
            <Textarea
              value={scenarioSummary}
              onChange={(event) => setScenarioSummary(event.target.value)}
              rows={3}
              placeholder="Describe the assumption, mitigation, or risk you're modeling."
            />
            <p className="text-xs text-gray-500">
              Notes appear in the Saved Scenarios list to help teammates
              understand intent.
            </p>
          </div>
          <Button
            onClick={handleSaveScenario}
            disabled={
              unresolvedTaskIds.length > 0 || saveScenarioMutation.isPending
            }
            variant="default"
            className="flex items-center w-full"
          >
            {saveScenarioMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              "💾"
            )}
            Save Dependency Forecast
          </Button>
          {unresolvedTaskIds.length > 0 && (
            <p className="text-xs text-red-600">
              Fix the highlighted dependency issues before saving this scenario.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
