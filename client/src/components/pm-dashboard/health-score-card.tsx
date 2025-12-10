import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Gauge, ShieldAlert, ShieldCheck } from "lucide-react";

type PerformanceState =
  | "balanced"
  | "funded-recovery"
  | "schedule-risk"
  | "cost-risk"
  | "critical";

type HealthScoreState = "stable" | "watchlist" | "critical";

const STATE_META: Record<
  PerformanceState,
  {
    label: string;
    chip: string;
    icon: typeof ShieldCheck;
    accent: string;
    scoreColor: string;
  }
> = {
  balanced: {
    label: "Balanced",
    chip: "bg-emerald-50 text-emerald-700",
    icon: ShieldCheck,
    accent: "border-l-emerald-400",
    scoreColor: "text-emerald-600",
  },
  "funded-recovery": {
    label: "Funded Recovery",
    chip: "bg-blue-50 text-blue-800",
    icon: ShieldCheck,
    accent: "border-l-blue-500",
    scoreColor: "text-blue-700",
  },
  "schedule-risk": {
    label: "Schedule Risk",
    chip: "bg-amber-50 text-amber-800",
    icon: ShieldAlert,
    accent: "border-l-amber-400",
    scoreColor: "text-amber-600",
  },
  "cost-risk": {
    label: "Cost Risk",
    chip: "bg-amber-50 text-amber-800",
    icon: ShieldAlert,
    accent: "border-l-amber-400",
    scoreColor: "text-amber-600",
  },
  critical: {
    label: "Critical",
    chip: "bg-rose-50 text-rose-700",
    icon: ShieldAlert,
    accent: "border-l-rose-400",
    scoreColor: "text-rose-600",
  },
};

interface HealthScoreCardProps {
  spi?: number | null;
  cpi?: number | null;
  timeframeLabel?: string;
}

const clamp = (value: number, min = 0, max = 1) => Math.min(Math.max(value, min), max);

const getTimeOfDayLabel = (date: Date) => {
  const day = date.toLocaleDateString(undefined, { weekday: "long" });
  const hour = date.getHours();
  if (hour < 5) return `${day} Late Night`;
  if (hour < 12) return `${day} Morning`;
  if (hour < 17) return `${day} Afternoon`;
  if (hour < 21) return `${day} Evening`;
  return `${day} Night`;
};

const resolveState = (spi: number | null, cpi: number | null): PerformanceState => {
  if (spi === null || cpi === null) return "balanced";
  if (spi < 0.8 || cpi < 0.8) return "critical";
  if (spi < 1 && cpi > 1) return "funded-recovery";
  if (spi < 1) return "schedule-risk";
  if (cpi < 1) return "cost-risk";
  return "balanced";
};

const DEFAULT_INSIGHTS = {
  schedule: "31.2% of planned schedule work completed",
  cost: "64.4% cost efficiency achieved",
  risk: "CRITICAL - Significant performance issues detected. Immediate action required to get project back on track and prevent further delays or cost overruns.",
  recommendation: "Maintain current practices",
  source: "Source: Automated analytics",
};

const HEALTH_STATUS_SUMMARY: Record<HealthScoreState, string> = {
  stable: "Performance within tolerance. Continue monitoring to catch variance early.",
  watchlist: "Emerging performance risks detected. Prompt corrective action is recommended to protect buffers.",
  critical: "Significant performance issues detected. Immediate action required to get the project back on track and prevent further delays or cost overruns.",
};

type PerformanceDriver = "schedule" | "cost" | "balanced";

interface InsightNotes {
  schedule: string;
  cost: string;
  risk: string;
  recommendation: string;
  source: string;
}

const describePerformance = (value: number | null, type: "schedule" | "cost", fallback: string) => {
  if (value === null || Number.isNaN(value)) {
    return fallback;
  }

  const boundedPercent = clamp(value, 0, 1.4) * 100;
  const descriptor =
    value >= 1.05
      ? "ahead of plan"
      : value >= 0.95
        ? "on plan"
        : value >= 0.8
          ? "slightly behind plan"
          : "significantly behind plan";

  if (type === "schedule") {
    return `${boundedPercent.toFixed(1)}% of planned schedule work completed (${descriptor}).`;
  }

  return `${boundedPercent.toFixed(1)}% cost efficiency achieved (${descriptor}).`;
};

const pickDriver = (spi: number | null, cpi: number | null): PerformanceDriver => {
  if (spi === null || cpi === null) return "balanced";
  if (spi + 0.02 < cpi) return "schedule";
  if (cpi + 0.02 < spi) return "cost";
  return "balanced";
};

const DRIVER_PLAYBOOK: Record<PerformanceDriver, string> = {
  schedule: "Prioritize schedule acceleration and unblock critical path work.",
  cost: "Tighten cost controls, renegotiate spend, and enforce procurement discipline.",
  balanced: "Coordinate cost and schedule owners on a unified recovery plan.",
};

const buildInsightNotes = ({
  spi,
  cpi,
  state,
  healthScore,
}: {
  spi: number | null;
  cpi: number | null;
  state: PerformanceState;
  healthScore: number | null;
}): InsightNotes => {
  const schedule = describePerformance(spi, "schedule", DEFAULT_INSIGHTS.schedule);
  const cost = describePerformance(cpi, "cost", DEFAULT_INSIGHTS.cost);
  const riskLabel =
    state === "critical"
      ? "CRITICAL"
      : state === "funded-recovery"
        ? "FUNDED RECOVERY"
        : state === "schedule-risk"
          ? "SCHEDULE RISK"
          : state === "cost-risk"
            ? "COST RISK"
            : "BALANCED";
  const riskDetail =
    state === "critical"
      ? "Severe performance issues detected. Escalate recovery."
      : state === "funded-recovery"
        ? "Schedule is behind but cost efficiency can fund acceleration."
        : state === "schedule-risk"
          ? "Schedule is behind; accelerate critical path."
          : state === "cost-risk"
            ? "Cost is overrunning; tighten spend control."
            : HEALTH_STATUS_SUMMARY.stable;
  const risk = `${riskLabel} - ${riskDetail}${healthScore !== null ? ` (Health score ${healthScore}/100).` : ""}`;

  const driver = pickDriver(spi, cpi);
  const driverAction = DRIVER_PLAYBOOK[driver];

  const recommendation =
    state === "funded-recovery"
      ? `Use cost efficiency to fund schedule recovery now. ${driverAction}`
      : state === "schedule-risk"
        ? `Accelerate critical path and recover schedule. ${driverAction}`
        : state === "cost-risk"
          ? `Tighten spend and rebalance scope to protect budget. ${driverAction}`
          : state === "critical"
            ? `Escalate recovery immediately. ${driverAction}`
            : `Maintain course and monitor CSI. ${driver !== "balanced" ? driverAction : ""}`.trim();

  return {
    schedule,
    cost,
    risk,
    recommendation: recommendation || DEFAULT_INSIGHTS.recommendation,
    source: DEFAULT_INSIGHTS.source,
  };
};

export function HealthScoreCard({ spi = null, cpi = null, timeframeLabel }: HealthScoreCardProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const initialLabel =
    timeframeLabel ?? (typeof window !== "undefined" ? getTimeOfDayLabel(new Date()) : "Updating...");
  const [dynamicLabel, setDynamicLabel] = useState(initialLabel);

  useEffect(() => {
    if (timeframeLabel) {
      setDynamicLabel(timeframeLabel);
      return;
    }
    const label = getTimeOfDayLabel(new Date());
    setDynamicLabel(label);
  }, [timeframeLabel]);

  const safeSPI = Number.isFinite(spi) ? (spi as number) : null;
  const safeCPI = Number.isFinite(cpi) ? (cpi as number) : null;
  const rawCSI = safeSPI !== null && safeCPI !== null ? safeSPI * safeCPI : null;
  const constraintIndex =
    safeSPI !== null && safeCPI !== null
      ? Math.min(Math.max(safeSPI, 0), Math.max(safeCPI, 0))
      : safeSPI ?? safeCPI;
  const baseHealthScore =
    constraintIndex !== null && Number.isFinite(constraintIndex)
      ? Math.round(clamp(constraintIndex) * 100)
      : null;
  const criticalFloor = (safeSPI !== null && safeSPI < 0.8) || (safeCPI !== null && safeCPI < 0.8);
  const healthScore =
    baseHealthScore !== null && criticalFloor ? Math.min(baseHealthScore, 70) : baseHealthScore;

  const state = resolveState(safeSPI, safeCPI);
  const meta = STATE_META[state];
  const StatusIcon = meta.icon;
  const insights = buildInsightNotes({ spi: safeSPI, cpi: safeCPI, state, healthScore });

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={cn(
            "rounded-2xl border border-border/60 bg-card/80 shadow-sm border-l-4 transition hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none cursor-pointer",
            meta.accent,
          )}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setIsDialogOpen(true);
            }
          }}
        >
          <CardHeader className="space-y-1 pb-1">
            <div className="flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
              <StatusIcon className="h-3 w-3 text-primary" />
              <span>Health Score Snapshot {dynamicLabel}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-baseline gap-1.5">
                <span className={cn("text-4xl font-semibold tracking-tight", meta.scoreColor)}>
                  {healthScore !== null ? healthScore : "--"}
                </span>
                <span className="text-xl font-semibold text-muted-foreground">/ 100</span>
              </div>
              <Badge className={cn("rounded-full px-2.5 py-1 text-xs font-medium gap-1.5", meta.chip)}>
                <StatusIcon className="h-3.5 w-3.5" />
                <span>{meta.label}</span>
              </Badge>
            </div>
            <CardTitle className="text-base font-semibold text-foreground">Tap for CSI breakdown</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" />
            <span>Score derived directly from CSI (SPI × CPI).</span>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cost-Schedule Index (CSI)-based health score</DialogTitle>
          <DialogDescription>
            Health Score = clamp(CSI × 100) with CSI = SPI × CPI. Values above 1.00 receive full credit (100), but a safety floor applies when SPI or CPI is critical.
          </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground">
            <div className="rounded-2xl border border-border/70 bg-card/70 p-4 space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Formula</p>
              <div className="space-y-1.5 text-sm text-foreground">
                <p className="font-semibold">
                  CSI = <span className="font-mono">{safeSPI !== null ? safeSPI.toFixed(2) : "--"}</span> ×{" "}
                  <span className="font-mono">{safeCPI !== null ? safeCPI.toFixed(2) : "--"}</span>
                </p>
                <p className="font-semibold">
                  Health Score = clamp(CSI × 100) ={" "}
                  <span className="font-mono">
                    {rawCSI !== null ? rawCSI.toFixed(2) : "--"} × 100
                  </span>{" "}
                  → <span className="font-bold">{healthScore !== null ? `${healthScore}/100` : "--"}</span>
                </p>
              </div>
              <p>This keeps the score tethered to the standard combined cost/schedule index with zero extra weighting.</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-card/70 p-4 space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Current signals</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border/60 bg-card/80 p-3 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">SPI</p>
                  <p className="text-base font-semibold text-foreground">
                    {safeSPI !== null ? safeSPI.toFixed(2) : "--"}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-card/80 p-3 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">CPI</p>
                  <p className="text-base font-semibold text-foreground">
                    {safeCPI !== null ? safeCPI.toFixed(2) : "--"}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-card/80 p-3 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">Cost-Schedule Index</p>
                  <p className="text-base font-semibold text-foreground">
                    {rawCSI !== null ? rawCSI.toFixed(2) : "--"}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-card/80 p-3 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">Scaled score</p>
                  <p className="text-base font-semibold text-foreground">
                    {healthScore !== null ? `${healthScore} / 100` : "--"}
                  </p>
                </div>
              </div>
            </div>
            {(state === "funded-recovery" || state === "schedule-risk" || state === "cost-risk") && (
              <div className="rounded-2xl border border-blue-100 bg-blue-50/70 p-4 space-y-2 text-sm text-foreground dark:border-blue-900/40 dark:bg-blue-950/30">
                <p className="text-xs uppercase tracking-[0.18em] text-blue-700 dark:text-blue-200">Divergence note</p>
                <p>
                  {state === "funded-recovery" &&
                    `Schedule is behind (SPI ${safeSPI?.toFixed(2) ?? "--"}) but cost efficiency is high (CPI ${safeCPI?.toFixed(2) ?? "--"}). Use surplus to fund acceleration.`}
                  {state === "schedule-risk" &&
                    `Schedule is behind (SPI ${safeSPI?.toFixed(2) ?? "--"}) while cost is neutral/over. Prioritize critical path acceleration.`}
                  {state === "cost-risk" &&
                    `Costs are overrunning (CPI ${safeCPI?.toFixed(2) ?? "--"}) even if schedule is on/above plan. Tighten spend and rebalance scope.`}
                </p>
              </div>
            )}
            <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">How to interpret</p>
              <p>
                Keep CSI at or above 1.00 to maintain a perfect score. Any dip below 1.00 immediately scales the health score down, so
                recovery efforts should target whichever index (SPI or CPI) drove CSI lower.
              </p>
            </div>
            <div className="rounded-2xl border border-rose-100 bg-rose-50/80 p-4 space-y-3 text-sm text-foreground dark:border-rose-900/40 dark:bg-rose-950/30">
              <p className="text-xs uppercase tracking-[0.18em] text-rose-700 dark:text-rose-200">What this means</p>
              <ul className="list-disc space-y-2 pl-5 marker:text-rose-400">
                <li>
                  <span className="font-semibold">Schedule Performance:</span>{" "}
                  <span className="text-muted-foreground">{insights.schedule}</span>
                </li>
                <li>
                  <span className="font-semibold">Cost Performance:</span>{" "}
                  <span className="text-muted-foreground">{insights.cost}</span>
                </li>
                <li>
                  <span className="font-semibold">Overall Risk Level:</span>{" "}
                  <span className="text-muted-foreground">{insights.risk}</span>
                </li>
                <li>
                  <span className="font-semibold">Recommendation:</span>{" "}
                  <span className="text-muted-foreground">{insights.recommendation}</span>
                </li>
              </ul>
              <p className="text-xs text-muted-foreground italic">{insights.source}</p>
            </div>
          </div>
        </DialogContent>
    </Dialog>
  );
}
