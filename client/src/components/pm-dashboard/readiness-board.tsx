import { useCallback, useEffect, useMemo, useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { getTaskStatus } from "@/lib/task-status";
import { formatCurrency } from "@/lib/earned-value";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertTriangle, Ban } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ConstraintName = "Schedule Clearance" | "Dependencies" | "Cost Exposure" | "None";
type ReadinessStatus = "ready" | "at-risk" | "blocked";

const ONE_DAY_MS = 1000 * 60 * 60 * 24;
const READINESS_OVERRIDES_STORAGE_KEY = "pm.readiness.manualOverrides";

const STATUS_BADGE: Record<ReadinessStatus, string> = {
  ready: "bg-emerald-100 text-emerald-700",
  "at-risk": "bg-amber-100 text-amber-700",
  blocked: "bg-rose-100 text-rose-700",
};

const STATUS_LABELS: Record<ReadinessStatus, string> = {
  ready: "Ready",
  "at-risk": "At Risk",
  blocked: "Blocked",
};

interface ReadinessBoardProps {
  tasks: Task[];
  onAddTask?: () => void;
  onInspectTask?: (task: Task) => void;
}

interface ManualOverride {
  status: ReadinessStatus;
  updatedAt: number;
}

interface ReadinessTask {
  task: Task;
  status: ReadinessStatus;
  readyCount: number;
  constraints: { name: ConstraintName; ready: boolean }[];
  baselineStatus: ReadinessStatus;
  scheduleReady: boolean;
  dependenciesReady: boolean;
  costExposure: number;
  manualOverride?: ManualOverride;
}

interface ConstraintInsight {
  name: ConstraintName;
  count: number;
  percent: number;
}

const parseNumber = (value: unknown): number => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const parseDependencies = (dependencies?: string | null): number[] => {
  if (!dependencies) return [];
  return dependencies
    .split(",")
    .map((entry) => parseInt(entry.trim(), 10))
    .filter((value) => Number.isFinite(value));
};

const deriveConstraintState = (
  task: Task,
  now: Date,
  taskLookup: Map<number, Task>
): ReadinessTask => {
  const status = getTaskStatus(task, now);
  const progress = Math.max(0, Math.min(100, task.progressPercent ?? 0));
  const startDate = new Date(task.startDate);
  const endDate = new Date(task.endDate);
  const daysUntilStart = Math.round((startDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const daysToFinish = Math.round((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const estimatedBudget = parseNumber(task.estimatedCost);
  const actualBudget = parseNumber(task.actualCost);
  const remainingBudget = Math.max(0, estimatedBudget - actualBudget);

  let readySlots = Math.round(progress / 20);

  if (status === "complete") {
    readySlots = 5;
  } else {
    if (status === "at-risk") {
      readySlots = Math.min(readySlots, 3);
    }
    if (status === "active" && readySlots < 3) {
      readySlots = 3;
    }
    if (status === "scheduled") {
      if (daysUntilStart > 14) {
        readySlots = Math.min(readySlots, 2);
      } else if (daysUntilStart > 7) {
        readySlots = Math.max(readySlots, 2);
      } else {
        readySlots = Math.max(readySlots, 3);
      }
    }
    if (daysToFinish < 0) {
      readySlots = Math.min(readySlots, 2);
    }
  }

  readySlots = Math.max(0, Math.min(5, readySlots));

  const dependencyIds = parseDependencies(task.dependencies);
  const dependenciesReady =
    dependencyIds.length === 0 ||
    dependencyIds.every((depId) => {
      const dependencyTask = taskLookup.get(depId);
      if (!dependencyTask) return false;
      const depStatus = getTaskStatus(dependencyTask, now);
      return (dependencyTask.progressPercent ?? 0) >= 100 || depStatus === "complete";
    });

  const scheduleReady = dependenciesReady && (readySlots >= 3 || status === "complete");
  const costExposure = remainingBudget;
  const costExposureReady = scheduleReady || costExposure === 0;

  const constraints: ReadinessTask["constraints"] = [
    { name: "Schedule Clearance", ready: scheduleReady },
    { name: "Dependencies", ready: dependenciesReady },
    { name: "Cost Exposure", ready: costExposureReady },
  ];

  const readiness: ReadinessStatus =
    !dependenciesReady
      ? "blocked"
      : readySlots === 5
      ? "ready"
      : readySlots >= 3
      ? "at-risk"
      : "blocked";

  return {
    task,
    status: readiness,
    readyCount: readySlots,
    constraints,
    baselineStatus: readiness,
    scheduleReady,
    dependenciesReady,
    costExposure,
  };
};

const filterTasksByTimeframe = (tasks: Task[], timeframeDays: number, now: Date) => {
  if (timeframeDays <= 0) return [];
  const windowEnd = new Date(now);
  windowEnd.setDate(windowEnd.getDate() + timeframeDays);

  return tasks.filter((task) => {
    const start = new Date(task.startDate);
    const end = new Date(task.endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
    return start <= windowEnd && end >= now;
  });
};

const formatDaysDistance = (value: number | null) => {
  if (value === null || Number.isNaN(value)) return "TBD";
  if (value === 0) return "Today";
  return value > 0 ? `${value}d` : `${Math.abs(value)}d ago`;
};

const readinessNarrative = (confidence: number, blockedBudgetPercent: number) => {
  if (confidence === 0) {
    return "No activities fall into this lookahead yet—pull the next set forward.";
  }
  if (confidence >= 70 && blockedBudgetPercent < 15) {
    return "Lookahead coverage is healthy; keep the make-ready cadence steady.";
  }
  if (confidence >= 50) {
    return "Coverage is thin. Burn down blockers daily to stay on track for the PPC conversation.";
  }
  return "Critical gap: near-term work lacks clearance. Escalate blockers before the next commitment meeting.";
};

export function ReadinessBoard({ tasks, onAddTask, onInspectTask }: ReadinessBoardProps) {
  const [timeframe, setTimeframe] = useState<"7" | "14" | "30">("14");
  const [manualOverrides, setManualOverrides] = useState<Record<number, ManualOverride>>({});
  const [overrideTask, setOverrideTask] = useState<ReadinessTask | null>(null);
  const [isOverrideDialogOpen, setIsOverrideDialogOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(READINESS_OVERRIDES_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, ManualOverride>;
      const restored: Record<number, ManualOverride> = {};
      Object.entries(parsed).forEach(([taskId, override]) => {
        const numericId = parseInt(taskId, 10);
        if (!Number.isFinite(numericId)) return;
        if (!override || (override.status !== "ready" && override.status !== "at-risk" && override.status !== "blocked")) return;
        restored[numericId] = {
          status: override.status,
          updatedAt: Number.isFinite(override.updatedAt) ? override.updatedAt : Date.now(),
        };
      });
      setManualOverrides(restored);
    } catch {
      // ignore invalid persisted readiness state
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(READINESS_OVERRIDES_STORAGE_KEY, JSON.stringify(manualOverrides));
  }, [manualOverrides]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const taskLookup = useMemo(() => {
    const lookup = new Map<number, Task>();
    tasks.forEach((task) => {
      if (typeof task.id === "number") {
        lookup.set(task.id, task);
      }
    });
    return lookup;
  }, [tasks]);

  const filteredTasks = useMemo(
    () => filterTasksByTimeframe(tasks, parseInt(timeframe, 10), now),
    [tasks, timeframe, now],
  );

  const {
    columns,
    topBlocker,
    constraintInsights,
    totalBudgetByStatus,
    totalBudget,
    totalTasksInWindow,
    earliestBlockedStartDays,
  } = useMemo(() => {
    const buckets: Record<ReadinessStatus, ReadinessTask[]> = {
      ready: [],
      "at-risk": [],
      blocked: [],
    };
    const blockerCounter = new Map<ConstraintName, number>();
    const budgetByStatus: Record<ReadinessStatus, number> = {
      ready: 0,
      "at-risk": 0,
      blocked: 0,
    };
    let windowBudget = 0;
    let earliestBlocked: number | null = null;

    filteredTasks.forEach((task) => {
      const baseReadiness = deriveConstraintState(task, now, taskLookup);
      const taskId = typeof task.id === "number" ? task.id : null;
      const override = taskId !== null ? manualOverrides[taskId] : undefined;
      const resolved: ReadinessTask = override
        ? { ...baseReadiness, status: override.status, manualOverride: override }
        : baseReadiness;

      buckets[resolved.status].push(resolved);

      const taskBudget = parseNumber(task.estimatedCost);
      const remainingBudget = resolved.costExposure;
      windowBudget += taskBudget;
      budgetByStatus[resolved.status] += remainingBudget;

      if (resolved.status === "blocked") {
        const start = new Date(task.startDate);
        const daysUntilStart = Math.round((start.getTime() - now.getTime()) / ONE_DAY_MS);
        if (earliestBlocked === null || daysUntilStart < earliestBlocked) {
          earliestBlocked = daysUntilStart;
        }
      }

      resolved.constraints
        .filter((constraint) => !constraint.ready)
        .forEach((constraint) => {
          blockerCounter.set(
            constraint.name,
            (blockerCounter.get(constraint.name) ?? 0) + 1,
          );
        });
    });

    (Object.keys(buckets) as ReadinessStatus[]).forEach((key) => {
      buckets[key].sort((a, b) => {
        const aStart = new Date(a.task.startDate).getTime();
        const bStart = new Date(b.task.startDate).getTime();
        return aStart - bStart;
      });
    });

    const total = filteredTasks.length;
    const constraintInsightsList = Array.from(blockerCounter.entries())
      .sort((a, b) => b[1] - a[1])
      .map<ConstraintInsight>(([name, count]) => ({
        name,
        count,
        percent: total > 0 ? Math.round((count / total) * 100) : 0,
      }));

    return {
      columns: buckets,
      topBlocker: constraintInsightsList[0]?.name ?? "None",
      constraintInsights: constraintInsightsList,
      totalBudgetByStatus: budgetByStatus,
      totalBudget: windowBudget,
      totalTasksInWindow: total,
      earliestBlockedStartDays: earliestBlocked,
    };
  }, [filteredTasks, manualOverrides, now, taskLookup]);

  const readyCount = columns.ready.length;
  const atRiskCount = columns["at-risk"].length;
  const blockedCount = columns.blocked.length;
  const totalInWindow = totalTasksInWindow;
  const readyPercent = totalInWindow > 0 ? Math.round((readyCount / totalInWindow) * 100) : 0;
  const plannedCoverage =
    totalInWindow > 0 ? Math.round(((readyCount + atRiskCount) / totalInWindow) * 100) : 0;

  const readyBudget = totalBudgetByStatus.ready;
  const atRiskBudget = totalBudgetByStatus["at-risk"];
  const blockedBudget = totalBudgetByStatus.blocked;
  const blockedBudgetPercent = totalBudget > 0 ? Math.round((blockedBudget / totalBudget) * 100) : 0;

  const readinessMessage = readinessNarrative(readyPercent, blockedBudgetPercent);

  const atRiskNextStart = columns["at-risk"][0]
    ? Math.round((new Date(columns["at-risk"][0].task.startDate).getTime() - now.getTime()) / ONE_DAY_MS)
    : null;

  const manualOverrideCount = Object.keys(manualOverrides).length;
  const overrideTaskId =
    typeof overrideTask?.task?.id === "number" ? overrideTask.task.id : null;

  const openOverrideDialog = useCallback((task: ReadinessTask) => {
    setOverrideTask(task);
    setIsOverrideDialogOpen(true);
  }, []);

  const closeOverrideDialog = useCallback(() => {
    setIsOverrideDialogOpen(false);
    setOverrideTask(null);
  }, []);

  const handleOverrideSelection = useCallback(
    (status: ReadinessStatus) => {
      if (overrideTaskId === null) {
        return;
      }
      const timestamp = Date.now();
      setManualOverrides((prev) => ({
        ...prev,
        [overrideTaskId]: { status, updatedAt: timestamp },
      }));
      closeOverrideDialog();
    },
    [closeOverrideDialog, overrideTaskId],
  );

  const handleOverrideReset = useCallback(() => {
    if (overrideTaskId === null) {
      return;
    }
    setManualOverrides((prev) => {
      const next = { ...prev };
      delete next[overrideTaskId];
      return next;
    });
    closeOverrideDialog();
  }, [closeOverrideDialog, overrideTaskId]);
  const lookaheadLabel =
    totalInWindow === 1 ? "1 activity" : `${totalInWindow} activities`;

  const nextBlockedMessage =
    earliestBlockedStartDays === null
      ? "No blocked activities scheduled in this lookahead window."
      : earliestBlockedStartDays < 0
      ? `Blocked work slipped ${Math.abs(earliestBlockedStartDays)}d ago.`
      : `Blocked work needs clearance in ${earliestBlockedStartDays}d.`;

  const topBlockerLabel =
    (topBlocker as string) === "None" ? "None" : `${topBlocker} (${constraintInsights[0]?.count ?? 0})`;

  const lookaheadWindowLabel = `Next ${timeframe} days`;
  const lookaheadBudgetLabel = formatCurrency(totalBudget);
  const atRiskNextStartLabel = formatDaysDistance(atRiskNextStart);
  
  // ... (rest of the file)

  const gaugeValue = Math.max(0, Math.min(100, readyPercent));
  const gaugeAngle = (gaugeValue / 100) * 360;
  const gaugeColor = gaugeValue >= 70 ? "#059669" : gaugeValue >= 50 ? "#d97706" : "#e11d48";
  const gaugeBackground = {
    background: `conic-gradient(${gaugeColor} 0deg ${gaugeAngle}deg, #E4E4E7 ${gaugeAngle}deg 360deg)`,
  };
  const constraintDisplayLabel =
    (topBlocker as string) === "None" ? "None" : `${topBlocker} (${constraintInsights[0]?.count ?? 0})`;
  const showConstraintPopover = constraintInsights.length > 1;

  const renderTaskCard = (item: ReadinessTask, options?: { compact?: boolean }) => {
    const compact = options?.compact ?? false;
    const budget = parseNumber(item.task.estimatedCost);
    const start = new Date(item.task.startDate);
    const end = new Date(item.task.endDate);
    const hasOverride = Boolean(item.manualOverride);
    const taskId = typeof item.task.id === "number" ? item.task.id : null;
    const isInteractive = Boolean(onInspectTask);

    const handleInspect = () => {
      if (onInspectTask) {
        onInspectTask(item.task);
      }
    };

    return (
      <div
        key={item.task.id ?? item.task.name}
        className={cn(
          "rounded-lg border border-border bg-card/80 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
          compact ? "p-2.5" : "p-3.5",
          isInteractive ? "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1" : "",
        )}
        role={isInteractive ? "button" : undefined}
        tabIndex={isInteractive ? 0 : undefined}
        onClick={isInteractive ? handleInspect : undefined}
        onKeyDown={
          isInteractive
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleInspect();
                }
              }
            : undefined
        }
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className={cn("font-semibold text-card-foreground leading-tight", compact ? "text-[12px]" : "text-sm")}>
              {item.task.name}
            </h4>
            {!compact && (
              <>
                <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
              {item.task.description || "No description provided."}
            </p>
                {hasOverride && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Auto classified it {STATUS_LABELS[item.baselineStatus]}; you set {STATUS_LABELS[item.status]}.
                  </p>
                )}
              </>
            )}
          </div>
          <Badge className={cn("text-xs", STATUS_BADGE[item.status])}>{STATUS_LABELS[item.status]}</Badge>
        </div>
        <div
          className={cn(
            "mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-muted-foreground",
            compact ? "text-[10px] gap-x-4" : "text-[11px]",
          )}
        >
          <div>
            <span className="font-medium text-foreground">Start • Finish</span>{" "}
            <span>
              {start.toLocaleDateString()} – {end.toLocaleDateString()}
            </span>
          </div>
          <div>
            <span className="font-medium text-foreground">Budget</span>{" "}
            <span>{formatCurrency(budget)}</span>
          </div>
        </div>
        <div
          className={cn(
            "mt-3 flex flex-wrap gap-1.5",
            compact ? "text-[10px]" : "text-[11px]",
          )}
        >
          {item.constraints.map((constraint) => (
            <span
              key={constraint.name}
              className={cn(
                "rounded-full px-2.5 py-0.5 font-medium",
                constraint.ready ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-600",
              )}
            >
              {constraint.name}
            </span>
          ))}
        </div>
        {taskId !== null && (
          <div
            className={cn(
              "mt-2 flex flex-wrap items-center justify-end gap-2",
              compact ? "text-[10px]" : "text-[11px]",
            )}
          >
            {onInspectTask && (
              <Button
                size="sm"
                variant="ghost"
                className={cn(
                  "px-2 text-muted-foreground hover:text-foreground",
                  compact ? "h-6 text-[10px]" : "h-7 px-3 text-[11px]",
                )}
                onClick={(event) => {
                  event.stopPropagation();
                  handleInspect();
                }}
              >
                View
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              className={cn(
                "rounded-full font-semibold",
                compact ? "h-6 px-3 text-[10px]" : "h-7 px-4 text-[11px]",
              )}
              onClick={(event) => {
                event.stopPropagation();
                openOverrideDialog(item);
              }}
            >
              Adjust
            </Button>
            {hasOverride && (
              <Badge
                variant="outline"
                className={cn(
                  "border-dashed uppercase tracking-wide text-indigo-700",
                  compact ? "text-[9px]" : "text-[10px]",
                )}
              >
                Manual
              </Badge>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderColumn = (label: string, status: ReadinessStatus, description: string) => {
    const items = columns[status];
    return (
      <div className="flex h-full flex-col rounded-2xl border border-border/70 bg-card/80 p-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/50">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{status === "ready" ? "Ready" : status === "at-risk" ? "At Risk" : "Blocked"}</p>
            <h3 className="text-sm font-semibold text-foreground">{label}</h3>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
          <Badge variant="outline" className="text-xs">
            {items.length}
          </Badge>
        </div>
        <div
          className={cn(
            "mt-4 flex-1 space-y-3",
            items.length > 5 ? "max-h-[520px] overflow-y-auto pr-1" : "",
          )}
        >
          {items.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/60 bg-background/60 py-4 text-center text-xs text-muted-foreground">
              Nothing in this lane
            </p>
          ) : (
            items.map((item, index) =>
              renderTaskCard(item, { compact: index >= 5 }),
            )
          )}
        </div>
      </div>
    );
  };

  return (
    <>
    <Card className="bg-[#FFFDF5] border-l-4 border-l-[#D97706]">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Readiness board</p>
              <CardTitle className="text-lg">
                In the next {timeframe}-day window, what can truly start?
              </CardTitle>
              <CardDescription>
                {lookaheadLabel} · {lookaheadWindowLabel}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon" className="rounded-full">
                    <Info className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-[320px] text-sm leading-relaxed">
                  <p className="mb-2 font-semibold">How blockers work</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li><strong>Schedule clearance</strong>: all predecessors are complete and the task is within the lookahead window.</li>
                    <li><strong>Dependencies</strong>: upstream activities tied to this work are confirmed 100% done.</li>
                    <li><strong>Cost exposure</strong>: dollars remaining on a task stay “at risk” until schedule clearance flips green.</li>
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Automation updates these automatically; override when the field gives a different commitment.
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Timeframe</span>
              <ToggleGroup
                type="single"
                value={timeframe}
                onValueChange={(value) => value && setTimeframe(value as typeof timeframe)}
                className="rounded-full border border-border bg-background/80 p-1"
              >
                <ToggleGroupItem value="7" className="rounded-full px-3 py-1 text-xs">
                  7d
                </ToggleGroupItem>
                <ToggleGroupItem value="14" className="rounded-full px-3 py-1 text-xs">
                  14d
                </ToggleGroupItem>
                <ToggleGroupItem value="30" className="rounded-full px-3 py-1 text-xs">
                  30d
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            {onAddTask && (
              <Button size="sm" onClick={onAddTask} className="rounded-full px-4">
                Add Activity
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
            <div className="flex w-full flex-col gap-4">
              <div className="rounded-2xl border border-border/70 bg-card/80 p-4">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Schedule</p>
                <h3 className="text-lg font-semibold">Next-start schedule health</h3>
                <div className="mt-3 flex items-center gap-4">
                  <div className="relative h-28 w-28">
                    <div className="h-full w-full rounded-full" style={gaugeBackground} />
                    <div className="absolute inset-3 flex flex-col items-center justify-center rounded-full bg-card text-center">
                      <span className="text-2xl font-semibold text-foreground">{gaugeValue}%</span>
                      <span className="text-[11px] text-muted-foreground">ready</span>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div>
                      <p className="text-muted-foreground">On-time starts</p>
                      <p className="text-base font-semibold text-foreground">{readyCount} activities</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Need intervention</p>
                      <p className="text-base font-semibold text-foreground">
                        {atRiskCount + blockedCount} activities
                      </p>
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  {readinessMessage}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Top blocker: <span className="font-medium text-foreground">{constraintDisplayLabel}</span>
                  </span>
                  {showConstraintPopover && (
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="link" size="sm" className="px-0 text-[11px]">
                          View blockers
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-64 space-y-2 text-sm">
                        {constraintInsights.map((constraint) => (
                          <div key={constraint.name} className="flex items-center justify-between text-xs">
                            <span className="font-medium text-foreground">{constraint.name}</span>
                            <span className="text-muted-foreground">{constraint.count} activities</span>
                          </div>
                        ))}
                      </PopoverContent>
                    </Popover>
                  )}
                </div>
              </div>
              <div className="rounded-2xl border border-border/70 bg-card/80 p-4 border-l-4 border-l-[#D97706]">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Budget</p>
                <h3 className="text-lg font-semibold">Capital at risk this window</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {formatCurrency(atRiskBudget + blockedBudget)} tied to activities that cannot start on schedule. {nextBlockedMessage}
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">At-risk spend</p>
                    <p className="text-xl font-semibold text-amber-800">{formatCurrency(atRiskBudget)}</p>
                    <p className="text-[11px] text-amber-800/80">
                      {atRiskCount} {atRiskCount === 1 ? "activity" : "activities"} • next start {atRiskNextStartLabel}
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">Blocked spend</p>
                    <p className="text-xl font-semibold text-rose-800">{formatCurrency(blockedBudget)}</p>
                    <p className="text-[11px] text-rose-800/80">{blockedBudgetPercent}% of the lookahead budget</p>
                  </div>
                </div>
                <div className="mt-3 text-xs text-muted-foreground">Window total • {lookaheadBudgetLabel}</div>
              </div>
            </div>
            <div className="flex w-full flex-col gap-3">
              {renderColumn("Ready to start", "ready", "All schedule gates cleared")}
              {renderColumn("Needs follow-up", "at-risk", "Schedule or budget gate pending")}
              {renderColumn("Blocked", "blocked", "Needs escalation before commitment")}
            </div>
        </div>
          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
            <span>
              Manual overrides: <span className="font-medium text-foreground">{manualOverrideCount}</span>
          </span>
            <span>Lookahead: {lookaheadLabel}</span>
            <span>Window: {lookaheadWindowLabel}</span>
        </div>
      </CardContent>
    </Card>

      <Dialog
        open={isOverrideDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            closeOverrideDialog();
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust readiness</DialogTitle>
            <DialogDescription>
              Confirm what you would commit to in the huddle—automation stays intact, but we log your call.
            </DialogDescription>
          </DialogHeader>
          {overrideTask ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-border/60 bg-muted/30 p-3">
                <p className="text-sm font-semibold text-foreground">{overrideTask.task.name}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(overrideTask.task.startDate).toLocaleDateString()} –{" "}
                  {new Date(overrideTask.task.endDate).toLocaleDateString()}
                </p>
              </div>
              <div className="text-xs text-muted-foreground">
                Pick the status the field would sign off on right now.
              </div>
              <div className="flex flex-wrap gap-2">
                {(["ready", "at-risk", "blocked"] as ReadinessStatus[]).map((state) => {
                  const Icon = state === "ready" ? CheckCircle2 : state === "at-risk" ? AlertTriangle : Ban;
                  return (
                    <Button
                      key={state}
                      type="button"
                      variant="outline"
                      className="flex-1 min-w-[120px] rounded-full px-3 py-2 text-sm"
                      onClick={() => handleOverrideSelection(state)}
                    >
                      <Icon className="mr-1.5 h-4 w-4" />
                      {STATUS_LABELS[state]}
                    </Button>
                  );
                })}
              </div>
              {overrideTaskId !== null && manualOverrides[overrideTaskId] && (
                <Button type="button" variant="secondary" className="w-full" onClick={handleOverrideReset}>
                  Use automatic status
                </Button>
              )}
              <Button type="button" variant="ghost" className="w-full" onClick={closeOverrideDialog}>
                Cancel
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Select a task to adjust.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
