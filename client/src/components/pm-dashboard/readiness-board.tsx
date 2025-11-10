import { useMemo, useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { calculateTaskStatus } from "@/lib/task-status";
import { formatCurrency } from "@/lib/earned-value";
import { cn } from "@/lib/utils";

type ConstraintName = "Permits" | "Submittals" | "Crew" | "Materials" | "Access";

const CONSTRAINTS: ConstraintName[] = ["Permits", "Submittals", "Crew", "Materials", "Access"];

const STATUS_BADGE: Record<"ready" | "at-risk" | "blocked", string> = {
  ready: "bg-emerald-100 text-emerald-700",
  "at-risk": "bg-amber-100 text-amber-700",
  blocked: "bg-rose-100 text-rose-700",
};

interface ReadinessBoardProps {
  tasks: Task[];
  onAddTask?: () => void;
}

interface ReadinessTask {
  task: Task;
  status: "ready" | "at-risk" | "blocked";
  readyCount: number;
  constraints: { name: ConstraintName; ready: boolean }[];
}

const parseNumber = (value: unknown): number => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const deriveConstraintState = (task: Task, now: Date): ReadinessTask => {
  const status = calculateTaskStatus(task, now);
  const progress = Math.max(0, Math.min(100, task.progressPercent ?? 0));
  const startDate = new Date(task.startDate);
  const endDate = new Date(task.endDate);
  const daysUntilStart = Math.round((startDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const daysToFinish = Math.round((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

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
    if (daysToFinish < 0 && status !== "complete") {
      readySlots = Math.min(readySlots, 2);
    }
  }

  readySlots = Math.max(0, Math.min(5, readySlots));

  const constraints = CONSTRAINTS.map((name, index) => ({
    name,
    ready: index < readySlots,
  }));

  const readiness: "ready" | "at-risk" | "blocked" =
    readySlots === 5 ? "ready" : readySlots >= 3 ? "at-risk" : "blocked";

  return {
    task,
    status: readiness,
    readyCount: readySlots,
    constraints,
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

export function ReadinessBoard({ tasks, onAddTask }: ReadinessBoardProps) {
  const [timeframe, setTimeframe] = useState<"7" | "14" | "30">("14");

  const now = useMemo(() => new Date(), []);

  const filteredTasks = useMemo(
    () => filterTasksByTimeframe(tasks, parseInt(timeframe, 10), now),
    [tasks, timeframe, now],
  );

  const { columns, topBlocker } = useMemo(() => {
    const buckets: Record<"ready" | "at-risk" | "blocked", ReadinessTask[]> = {
      ready: [],
      "at-risk": [],
      blocked: [],
    };
    const blockerCounter = new Map<ConstraintName, number>();

    filteredTasks.forEach((task) => {
      const readiness = deriveConstraintState(task, now);
      buckets[readiness.status].push(readiness);

      readiness.constraints
        .filter((constraint) => !constraint.ready)
        .forEach((constraint) => {
          blockerCounter.set(
            constraint.name,
            (blockerCounter.get(constraint.name) ?? 0) + 1,
          );
        });
    });

    (Object.keys(buckets) as Array<keyof typeof buckets>).forEach((key) => {
      buckets[key].sort((a, b) => {
        const aStart = new Date(a.task.startDate).getTime();
        const bStart = new Date(b.task.startDate).getTime();
        return aStart - bStart;
      });
    });

    let top: ConstraintName | "None" = "None";
    let maxCount = 0;
    blockerCounter.forEach((count, constraint) => {
      if (count > maxCount) {
        top = constraint;
        maxCount = count;
      }
    });

    return {
      columns: buckets,
      topBlocker: top,
    };
  }, [filteredTasks, now]);

  const renderTaskCard = (item: ReadinessTask) => {
    const budget = parseNumber(item.task.estimatedCost);
    const start = new Date(item.task.startDate);
    const end = new Date(item.task.endDate);

    return (
      <div
        key={item.task.id}
        className="rounded-lg border border-border bg-card/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-card-foreground">{item.task.name}</h4>
            <p className="text-xs text-muted-foreground line-clamp-2">
              {item.task.description || "No description provided."}
            </p>
          </div>
          <Badge className={cn("text-xs", STATUS_BADGE[item.status])}>
            {item.status === "ready"
              ? "Ready"
              : item.status === "at-risk"
              ? "At Risk"
              : "Blocked"}
          </Badge>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
          <div>
            <div className="font-medium text-foreground">Start • Finish</div>
            <div>
              {start.toLocaleDateString()} – {end.toLocaleDateString()}
            </div>
          </div>
          <div>
            <div className="font-medium text-foreground">Budget</div>
            <div>{formatCurrency(budget)}</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {item.constraints.map((constraint) => (
            <span
              key={constraint.name}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium",
                constraint.ready
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-600",
              )}
            >
              {constraint.name}
            </span>
          ))}
        </div>
      </div>
    );
  };

  const renderColumn = (
    label: string,
    status: "ready" | "at-risk" | "blocked",
    description: string,
  ) => {
    const items = columns[status];
    return (
      <div className="flex flex-1 flex-col rounded-xl border border-dashed border-border/70 bg-muted/20 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-foreground">{label}</h3>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
          <Badge variant="outline" className="text-xs">
            {items.length}
          </Badge>
        </div>
        <div className="mt-4 flex-1 space-y-3">
          {items.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-border/60 bg-background/60 py-6 text-xs text-muted-foreground">
              No items
            </div>
          ) : (
            items.map(renderTaskCard)
          )}
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base">Readiness Board</CardTitle>
          <div className="flex flex-wrap items-center gap-3">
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
                Add Task
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {renderColumn("Ready", "ready", "All constraints cleared")}
          {renderColumn("At Risk", "at-risk", "Some constraints pending")}
          {renderColumn("Blocked", "blocked", "Multiple blockers outstanding")}
        </div>
        <div className="text-xs text-muted-foreground">
          Top blocker:{" "}
          <span className="font-medium text-foreground">
            {topBlocker === "None" ? "None" : topBlocker}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

