import { useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface SubcontractorScorecardProps {
  tasks: Task[];
}

interface SubcontractorMetric {
  key: string;
  trade: string;
  subcontractor: string;
  spi: number | null;
  cpi: number | null;
  taskCount: number;
  avgProgress: number;
}

const toNumber = (value: unknown): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const parseDate = (value: unknown): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return value;
  const date = new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? null : date;
};

const getTimeProgress = (task: Task, now: Date): number => {
  // Align with project-level EV calculations: use live start/end dates.
  const start = parseDate(task.startDate);
  const end = parseDate(task.endDate);
  if (start && end && end > start) {
    if (now >= end) return 1;
    if (now <= start) return 0;
    const duration = end.getTime() - start.getTime();
    const elapsed = now.getTime() - start.getTime();
    return Math.min(1, Math.max(0, elapsed / duration));
  }
  if (start && now > start) return 1;
  return 0;
};

const calculateSubcontractorMetrics = (tasks: Task[]): SubcontractorMetric[] => {
  const now = new Date();
  const groups = new Map<string, {
    trade: string;
    subcontractor: string;
    pv: number;
    ev: number;
    ac: number;
    taskCount: number;
    progressSum: number;
  }>();

  tasks.forEach((task) => {
    const trade = task.phase || "Other";
    const subcontractor = (task.subcontractor || "Unassigned").trim() || "Unassigned";
    const key = `${trade}__${subcontractor}`;

    const estimatedCost = toNumber(task.estimatedCost);
    const actualCost = toNumber(task.actualCost);
    const timeProgress = getTimeProgress(task, now);
    const workProgress = Math.min(1, Math.max(0, (task.progressPercent ?? 0) / 100));

    if (!groups.has(key)) {
      groups.set(key, {
        trade,
        subcontractor,
        pv: 0,
        ev: 0,
        ac: 0,
        taskCount: 0,
        progressSum: 0,
      });
    }

    const bucket = groups.get(key)!;
    bucket.pv += estimatedCost * timeProgress;
    bucket.ev += estimatedCost * workProgress;
    bucket.ac += actualCost;
    bucket.taskCount += 1;
    bucket.progressSum += task.progressPercent ?? 0;
  });

  return Array.from(groups.values())
    .map((group) => ({
      key: `${group.trade}-${group.subcontractor}`,
      trade: group.trade,
      subcontractor: group.subcontractor,
      spi: group.pv > 0 ? group.ev / group.pv : null,
      cpi: group.ac > 0 ? group.ev / group.ac : null,
      taskCount: group.taskCount,
      avgProgress: group.taskCount > 0 ? group.progressSum / group.taskCount : 0,
    }))
    .sort((a, b) => {
      const aSpi = a.spi ?? 2;
      const bSpi = b.spi ?? 2;
      if (aSpi === bSpi) {
        const aCpi = a.cpi ?? 2;
        const bCpi = b.cpi ?? 2;
        return aCpi - bCpi;
      }
      return aSpi - bSpi;
    });
};

const getMetricTone = (value: number | null) => {
  if (value === null) return "text-muted-foreground";
  if (value >= 1.0) return "text-emerald-600";
  if (value >= 0.9) return "text-amber-600";
  return "text-rose-600 font-semibold";
};

const getMetricIcon = (value: number | null) => {
  if (value === null) return <Minus className="h-3 w-3 text-muted-foreground" />;
  if (value >= 1.0) return <TrendingUp className="h-3 w-3 text-emerald-500" />;
  if (value >= 0.9) return <Minus className="h-3 w-3 text-amber-500" />;
  return <TrendingDown className="h-3 w-3 text-rose-500" />;
};

const getHealthBadge = (spi: number | null, cpi: number | null) => {
  if (spi === null && cpi === null) {
    return <Badge variant="outline" className="text-muted-foreground">No data</Badge>;
  }
  const isCritical = (spi ?? 1) < 0.9 || (cpi ?? 1) < 0.9;
  const isWatch = !isCritical && ((spi ?? 1) < 1 || (cpi ?? 1) < 1);
  if (isCritical) {
    return <Badge className="bg-rose-100 text-rose-700">At Risk</Badge>;
  }
  if (isWatch) {
    return <Badge className="bg-amber-100 text-amber-700">Watch</Badge>;
  }
  return <Badge className="bg-emerald-100 text-emerald-700">On Track</Badge>;
};

export function SubcontractorScorecard({ tasks }: SubcontractorScorecardProps) {
  const metrics = useMemo(() => calculateSubcontractorMetrics(tasks ?? []), [tasks]);
  const tradeCount = useMemo(() => new Set(metrics.map((m) => m.trade)).size, [metrics]);
  const atRiskCount = useMemo(
    () => metrics.filter((m) => (m.spi ?? 1) < 0.9 || (m.cpi ?? 1) < 0.9).length,
    [metrics]
  );

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Subcontractor Scorecard</CardTitle>
        <CardDescription>
          SPI and CPI by trade so you can hold partners accountable in seconds.
        </CardDescription>
        <div className="flex flex-wrap gap-2 pt-3 text-xs">
          <Badge variant="secondary" className="rounded-full">
            {tradeCount} trades monitored
          </Badge>
          <Badge variant={atRiskCount > 0 ? "destructive" : "outline"} className="rounded-full">
            {atRiskCount} subs flagged
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {metrics.length === 0 ? (
          <div className="text-sm text-muted-foreground border border-dashed rounded-xl p-4">
            Add subcontractor info to activities to unlock SPI/CPI accountability by trade.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-b-2 border-border">
                <TableHead className="px-3">Trade</TableHead>
                <TableHead className="w-[200px] px-3">Subcontractor</TableHead>
                <TableHead className="w-[90px] px-3">SPI</TableHead>
                <TableHead className="w-[90px] px-3">CPI</TableHead>
                <TableHead className="w-[140px] px-3">Workload</TableHead>
                <TableHead className="w-[120px] px-3 text-center">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {metrics.map((row, index) => (
                <TableRow key={row.key} className={index % 2 === 1 ? "bg-[#F9FAFB]" : "bg-[#FFFFFF]"}>
                  <TableCell className="px-3 font-medium whitespace-nowrap">{row.trade}</TableCell>
                  <TableCell className="w-[200px] px-3 whitespace-nowrap">{row.subcontractor}</TableCell>
                  <TableCell className="w-[90px] px-3">
                    <div className="flex items-center gap-1">
                      {getMetricIcon(row.spi)}
                      <span className={cn("text-sm font-medium", getMetricTone(row.spi))}>
                        {row.spi !== null ? row.spi.toFixed(2) : "—"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="w-[90px] px-3">
                    <div className="flex items-center gap-1">
                      {getMetricIcon(row.cpi)}
                      <span className={cn("text-sm font-medium", getMetricTone(row.cpi))}>
                        {row.cpi !== null ? row.cpi.toFixed(2) : "—"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="w-[140px] px-3 text-sm text-muted-foreground whitespace-nowrap">
                    {row.taskCount} {row.taskCount === 1 ? "activity" : "activities"} · {row.avgProgress.toFixed(0)}%
                  </TableCell>
                  <TableCell className="w-[120px] px-3 text-center">{getHealthBadge(row.spi, row.cpi)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

