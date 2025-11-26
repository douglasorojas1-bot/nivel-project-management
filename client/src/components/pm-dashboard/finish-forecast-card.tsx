import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { calculateScheduleOutlook } from "@/lib/schedule-outlook";
import { formatDate } from "@/lib/date-utils";
import { ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

interface FinishForecastCardProps {
  projectEndDate?: string | Date;
  schedulePerformanceIndex: number;
  compactHeading?: boolean;
  hideDialogIndicator?: boolean;
}

type ScheduleState = "ahead" | "neutral" | "behind";

const DAY_IN_MS = 1000 * 60 * 60 * 24;

const scheduleStateMeta: Record<
  ScheduleState,
  { label: string; accent: string; badge: string; copy: string; guardrail: string; action: string; actionTone: string }
> = {
  ahead: {
    label: "Ahead of plan",
    accent: "border-l-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200",
    copy: "Float on hand — keep crews sequenced so we can bank the gain.",
    guardrail: "Protect SPI ≥ 1.02 to hold the buffer.",
    action: "Use extra float to pull the next milestone forward.",
    actionTone: "text-emerald-500",
  },
  neutral: {
    label: "On baseline",
    accent: "border-l-slate-300 dark:border-l-slate-600",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800/70 dark:text-slate-200",
    copy: "Baseline and forecast are aligned — keep the crews steady.",
    guardrail: "Keep SPI within ±0.05 of 1.00.",
    action: "Guard buffers and avoid scope churn.",
    actionTone: "text-muted-foreground",
  },
  behind: {
    label: "Recovery focus",
    accent: "border-l-rose-500",
    badge: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200",
    copy: "Forecast slipping — critical path needs acceleration.",
    guardrail: "Lift SPI above 0.95 to regain float.",
    action: "Stack resources on the blockers and update recovery activities.",
    actionTone: "text-rose-500",
  },
};

const normalizeDate = (value?: string | Date): Date | null => {
  if (!value) return null;
  const normalized = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(normalized.getTime()) ? null : normalized;
};

const buildBaselineDisplay = (days: number | null) => {
  if (days === null) {
    return { value: "--", unit: "", context: "Baseline pending" };
  }

  if (days === 0) {
    return { value: "0", unit: "d", context: "Due today" };
  }

  const absValue = Math.abs(days);
  const unitLabel = absValue === 1 ? "day" : "days";

  return {
    value: `${absValue}`,
    unit: "d",
    context: days > 0 ? `${unitLabel} remaining` : `${unitLabel} overdue`,
  };
};

const describeDelta = (deltaDays: number | null) => {
  if (deltaDays === null) {
    return { text: "Awaiting baseline comparison", tone: "text-muted-foreground" };
  }
  if (deltaDays === 0) {
    return { text: "Landing on plan", tone: "text-foreground" };
  }
  if (deltaDays > 0) {
    return { text: `+${deltaDays} day${deltaDays === 1 ? "" : "s"} past baseline`, tone: "text-rose-500" };
  }
  const aheadBy = Math.abs(deltaDays);
  return { text: `${aheadBy} day${aheadBy === 1 ? "" : "s"} ahead of baseline`, tone: "text-emerald-500" };
};

const describeAdjustedDuration = (days: number | null) => {
  if (days === null) {
    return { value: "--", detail: "Awaiting SPI" };
  }
  return {
    value: `${days}d`,
    detail: "SPI-adjusted work window",
  };
};

const summarizeBuffer = (deltaDays: number | null) => {
  if (deltaDays === null) {
    return { value: "--", detail: "Update baseline to read float" };
  }
  if (deltaDays === 0) {
    return { value: "On plan", detail: "No float gained or lost" };
  }
  if (deltaDays > 0) {
    return { value: `-${deltaDays}d float`, detail: "Recovery sprint required" };
  }
  const buffer = Math.abs(deltaDays);
  return { value: `+${buffer}d float`, detail: "Banked buffer available" };
};

const determineScheduleState = (spi: number | null, deltaDays: number | null, baselineDays: number | null): ScheduleState => {
  if (spi !== null) {
    if (spi >= 1.04) return "ahead";
    if (spi <= 0.96) return "behind";
  }
  if (deltaDays !== null) {
    if (deltaDays <= -3) return "ahead";
    if (deltaDays >= 3) return "behind";
  }
  if (baselineDays !== null && baselineDays < 0) {
    return "behind";
  }
  return "neutral";
};

export function FinishForecastCard({
  projectEndDate,
  schedulePerformanceIndex,
  compactHeading = false,
  hideDialogIndicator = false,
}: FinishForecastCardProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { baselineDays, adjustedDurationDays, projectedFinishDate } = useMemo(
    () => calculateScheduleOutlook(projectEndDate, schedulePerformanceIndex),
    [projectEndDate, schedulePerformanceIndex]
  );

  const safeSPI = Number.isFinite(schedulePerformanceIndex) ? schedulePerformanceIndex : null;
  const spiDisplay = safeSPI !== null ? safeSPI.toFixed(2) : "1.00";

  const baselineDate = useMemo(() => normalizeDate(projectEndDate), [projectEndDate]);
  const baselineDateText = baselineDate ? formatDate(baselineDate, "long") : "Baseline pending";
  const todayLabel = formatDate(new Date(), "long");

  const finishDeltaDays = useMemo(() => {
    if (!baselineDate || !projectedFinishDate) return null;
    const diffMs = projectedFinishDate.getTime() - baselineDate.getTime();
    return Math.round(diffMs / DAY_IN_MS);
  }, [baselineDate, projectedFinishDate]);

  const baselineDisplay = buildBaselineDisplay(baselineDays);
  const deltaDescriptor = describeDelta(finishDeltaDays);
  const adjustedDurationDisplay = describeAdjustedDuration(adjustedDurationDays);
  const bufferSummary = summarizeBuffer(finishDeltaDays);
  const state = determineScheduleState(safeSPI, finishDeltaDays, baselineDays);
  const meta = scheduleStateMeta[state];

  const projectedFinishText = projectedFinishDate ? formatDate(projectedFinishDate, "long") : "Forecast pending";

  const baselineNarrative =
    baselineDays === null
      ? "Baseline runway pending."
      : baselineDays > 0
        ? `${baselineDays} day${baselineDays === 1 ? "" : "s"} remain on the baseline clock.`
        : baselineDays === 0
          ? "Baseline finish hits today."
          : `${Math.abs(baselineDays)} day${Math.abs(baselineDays) === 1 ? "" : "s"} past the plan.`;

  const forecastNarrative = projectedFinishDate
    ? `Forecast landing ${projectedFinishText} (${deltaDescriptor.text.toLowerCase()}).`
    : "Waiting on forecast once SPI publishes.";

  const spiNarrative = `Current SPI ${spiDisplay}.`;

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={`cursor-pointer rounded-2xl bg-card/80 shadow-md border-l-4 ${meta.accent} focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none h-full flex flex-col`}
        >
          <CardHeader className="space-y-1 pb-1">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <CardDescription className="text-sm text-muted-foreground">Schedule outlook</CardDescription>
                <CardTitle className={`${compactHeading ? "text-base" : "text-lg"} text-foreground`}>Finish Forecast</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <Badge className={`rounded-full px-3 py-1 text-[11px] font-medium ${meta.badge}`}>{meta.label}</Badge>
                  {!hideDialogIndicator && (
                    <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isDialogOpen ? "rotate-180" : ""}`} />
                  )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm pt-0 flex-1 flex flex-col">
            <div className="flex flex-wrap items-start gap-4 justify-between">
              <div className="flex flex-col min-w-[140px]">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Time left on plan</p>
                <div className="flex items-baseline gap-2">
                  <div className="flex items-baseline gap-1">
                    <p className="text-2xl font-semibold text-foreground">{baselineDisplay.value}</p>
                    <span className="text-sm font-semibold text-muted-foreground">days</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{baselineDisplay.context}</p>
                </div>
                <p className="text-[11px] text-muted-foreground">{baselineDateText}</p>
              </div>
              <div className="flex flex-col text-right min-w-[170px] sm:text-left">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Projected finish date</p>
                <p className="text-lg font-semibold text-foreground whitespace-nowrap">{projectedFinishText}</p>
              </div>
            </div>
            <p className={`${deltaDescriptor.tone} text-[11px] leading-snug`}>{deltaDescriptor.text}</p>
            <p className={`text-[11px] leading-snug ${meta.actionTone}`}>{meta.copy}</p>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Schedule outlook window</DialogTitle>
          <DialogDescription>Detailed guardrails, SPI context, and actionable recovery guidance.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-card/70 p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">Time left on plan</p>
              <div className="flex items-baseline gap-1">
                <p className="text-3xl font-semibold text-foreground">{baselineDisplay.value}</p>
                {baselineDisplay.unit && <span className="text-base font-semibold text-muted-foreground">{baselineDisplay.unit}</span>}
              </div>
              <p className="text-xs text-muted-foreground">{baselineDisplay.context}</p>
              <p className="text-[11px] text-muted-foreground">{baselineDateText}</p>
            </div>
            <div className="rounded-2xl bg-card/70 p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">Projected finish date</p>
              <p className="text-xl font-semibold text-foreground">{projectedFinishText}</p>
              <p className={`${deltaDescriptor.tone} text-[11px]`}>{deltaDescriptor.text}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-[11px] leading-tight">
            <div className="rounded-xl bg-card/60 p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">SPI target</p>
              <p className="text-sm font-semibold text-foreground">{spiDisplay}</p>
              <p className="text-muted-foreground">{meta.guardrail}</p>
            </div>
            <div className="rounded-xl bg-card/60 p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">Work window</p>
              <p className="text-sm font-semibold text-foreground">{adjustedDurationDisplay.value}</p>
              <p className="text-muted-foreground">{adjustedDurationDisplay.detail}</p>
            </div>
            <div className="rounded-xl bg-card/60 p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">Schedule buffer</p>
              <p className={`text-sm font-semibold ${deltaDescriptor.tone}`}>{bufferSummary.value}</p>
              <p className="text-muted-foreground">{bufferSummary.detail}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-card/70 p-3 space-y-2 text-[11px] leading-tight shadow-inner">
            <p className="text-xs font-semibold text-muted-foreground">Where these numbers come from</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                <span className="font-semibold text-foreground">Baseline finish date:</span> {baselineDateText}
                <span className="text-muted-foreground"> — Source for “time left on plan”.</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">Today:</span> {todayLabel}
                <span className="text-muted-foreground"> — Used to count remaining days.</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">Current SPI:</span> {spiDisplay}
                <span className="text-muted-foreground"> — Stretches or compresses the work window.</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">Finish forecast:</span> {projectedFinishText}
                <span className="text-muted-foreground"> — Today + SPI-adjusted work window.</span>
              </li>
            </ul>
            <p className="text-muted-foreground">
              Baseline runway = Baseline finish date − Today. Finish forecast = Today + SPI-adjusted work window.
            </p>
          </div>
          <div className="rounded-2xl bg-card/70 p-3 space-y-1 text-[11px] leading-tight shadow-inner">
            <p className="text-muted-foreground">{baselineNarrative}</p>
            <p className="text-muted-foreground">{forecastNarrative}</p>
            <p className={`${meta.actionTone} font-medium`}>{meta.action}</p>
            <p className="text-muted-foreground">{spiNarrative}</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}