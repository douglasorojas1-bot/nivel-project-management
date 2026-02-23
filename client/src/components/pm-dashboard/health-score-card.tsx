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

const STATE_META: Record<
  PerformanceState,
  {
    label: string;
    chip: string;
    icon: typeof ShieldCheck;
    accent: string;
    valueColor: string;
  }
> = {
  balanced: {
    label: "Balanced",
    chip: "bg-emerald-50 text-emerald-700",
    icon: ShieldCheck,
    accent: "border-l-[#16A34A]",
    valueColor: "text-emerald-600",
    cardBg: "bg-card/80",
  },
  "funded-recovery": {
    label: "Funded Recovery",
    chip: "bg-blue-50 text-blue-800",
    icon: ShieldCheck,
    accent: "border-l-[#16A34A]",
    valueColor: "text-blue-700",
    cardBg: "bg-card/80",
  },
  "schedule-risk": {
    label: "Schedule Risk",
    chip: "bg-amber-50 text-amber-800",
    icon: ShieldAlert,
    accent: "border-l-[#D97706]",
    valueColor: "text-amber-600",
    cardBg: "bg-card/80",
  },
  "cost-risk": {
    label: "Cost Risk",
    chip: "bg-amber-50 text-amber-800",
    icon: ShieldAlert,
    accent: "border-l-[#D97706]",
    valueColor: "text-amber-600",
    cardBg: "bg-card/80",
  },
  critical: {
    label: "Critical",
    chip: "bg-rose-50 text-rose-700",
    icon: ShieldAlert,
    accent: "border-l-[#DC2626]",
    valueColor: "text-rose-600",
    cardBg: "bg-[#FFF8F8]",
  },
};

interface HealthScoreCardProps {
  spi?: number | null;
  cpi?: number | null;
  timeframeLabel?: string;
}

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

const CSI_STATUS_BANDS = {
  strong: { label: "Strong", detail: "Combined cost and schedule efficiency are meeting/exceeding plan." },
  watch: { label: "Watch", detail: "Minor combined slippage detected; monitor closely." },
  risk: { label: "At Risk", detail: "Combined performance is below target and needs corrective action." },
  critical: { label: "Critical", detail: "Severe combined variance; immediate recovery is required." },
  pending: { label: "Pending", detail: "CSI requires both valid SPI and CPI values." },
} as const;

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

  const boundedPercent = Math.min(Math.max(value, 0), 1.4) * 100;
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

const classifyCSI = (csi: number | null, spi: number | null, cpi: number | null) => {
  if (csi === null || !Number.isFinite(csi)) return CSI_STATUS_BANDS.pending;
  if (spi === null || cpi === null || !Number.isFinite(spi) || !Number.isFinite(cpi)) {
    return CSI_STATUS_BANDS.pending;
  }

  const minIndex = Math.min(spi, cpi);

  // Guardrail: one weak index cannot be hidden by the product.
  if (minIndex < 0.85) return CSI_STATUS_BANDS.critical;
  if (minIndex < 0.95) return CSI_STATUS_BANDS.risk;
  if (minIndex < 1.0) return CSI_STATUS_BANDS.watch;

  // Only call it strong when both indices are at/above plan.
  if (csi >= 1.0) return CSI_STATUS_BANDS.strong;
  if (csi >= 0.95) return CSI_STATUS_BANDS.watch;
  return CSI_STATUS_BANDS.critical;
};

const buildInsightNotes = ({
  spi,
  cpi,
  state,
  csi,
}: {
  spi: number | null;
  cpi: number | null;
  state: PerformanceState;
  csi: number | null;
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
  const csiDetail = csi !== null && Number.isFinite(csi) ? ` (CSI ${csi.toFixed(2)}).` : "";
  const riskDetail =
    state === "critical"
      ? "Severe performance issues detected. Escalate recovery."
      : state === "funded-recovery"
        ? "Schedule is behind but cost efficiency can fund acceleration."
        : state === "schedule-risk"
          ? "Schedule is behind; accelerate critical path."
          : state === "cost-risk"
            ? "Cost is overrunning; tighten spend control."
            : "Performance is within tolerance. Continue monitoring variances.";
  const risk = `${riskLabel} - ${riskDetail}${csiDetail}`;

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
  const csiStatus = classifyCSI(rawCSI, safeSPI, safeCPI);

  const state = resolveState(safeSPI, safeCPI);
  const meta = STATE_META[state];
  const StatusIcon = meta.icon;
  const insights = buildInsightNotes({ spi: safeSPI, cpi: safeCPI, state, csi: rawCSI });

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={cn(
            "rounded-2xl border border-border/60 shadow-sm border-l-4 transition hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none cursor-pointer",
            meta.accent,
            meta.cardBg,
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
              <span>CSI Snapshot {dynamicLabel}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-baseline gap-1.5">
                <span className={cn("text-[48px] font-extrabold tracking-[-0.03em] leading-none", meta.valueColor)}>
                  {rawCSI !== null ? rawCSI.toFixed(2) : "N/A"}
                </span>
              </div>
              <Badge className={cn("rounded-full px-2.5 py-1 text-xs font-medium gap-1.5", meta.chip)}>
                <StatusIcon className="h-3.5 w-3.5" />
                <span>{meta.label}</span>
              </Badge>
            </div>
            <CardTitle className="text-base font-semibold text-foreground">Tap for CSI details</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" />
            <span>CSI = SPI × CPI. Bands use the weaker index as guardrail.</span>
          </CardContent>
          <CardContent className="pt-0 pb-4">
            <div className="rounded-xl border border-border/60 bg-card/70 px-3 py-2 text-[11px] text-muted-foreground leading-relaxed">
              Bands: Strong (SPI & CPI {"\u003e="} 1.00) · Watch (either {"<"} 1.00) · At Risk (either {"<"} 0.95) · Critical (either {"<"} 0.85)
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cost-Schedule Index (CSI)</DialogTitle>
          <DialogDescription>
            CSI is the standard combined performance indicator from earned value management: SPI × CPI.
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
                  CSI = <span className="font-mono">{rawCSI !== null ? rawCSI.toFixed(2) : "N/A"}</span>
                </p>
              </div>
              <p>
                CSI is directional only. A high CPI can mask a low SPI (or vice versa), so interpretation is gated by the weaker index.
              </p>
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
                    {rawCSI !== null ? rawCSI.toFixed(2) : "N/A"}
                  </p>
                </div>
                <div className="rounded-xl border border-border/60 bg-card/80 p-3 space-y-1">
                  <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground">CSI status</p>
                  <p className="text-base font-semibold text-foreground">
                    {csiStatus.label}
                  </p>
                  <p className="text-xs text-muted-foreground">{csiStatus.detail}</p>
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
                Use CSI with SPI and CPI together. Even if CSI is above 1.00, any single index below 1.00 means performance is not fully on plan.
                Prioritize recovery on whichever index is weaker.
              </p>
              <div className="rounded-xl border border-border/60 bg-background/80 p-3 text-xs leading-relaxed">
                <p className="font-semibold text-foreground mb-1">Band thresholds (guardrailed)</p>
                <p>Strong: SPI and CPI {"\u003e="} 1.00</p>
                <p>Watch: either index below 1.00</p>
                <p>At Risk: either index below 0.95</p>
                <p>Critical: either index below 0.85</p>
              </div>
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
