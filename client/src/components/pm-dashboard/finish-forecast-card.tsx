import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { calculateScheduleOutlook } from "@/lib/schedule-outlook";
import { formatDate } from "@/lib/date-utils";
import { computeForecastConfidence } from "@/lib/forecasting";
import type { ForecastConfidenceResult } from "@/lib/forecasting";
import { ChevronDown, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ConfidenceBandsTooltip } from "@/components/confidence-bands-tooltip";

interface FinishForecastCardProps {
  projectStartDate?: string | Date;
  projectEndDate?: string | Date;
  schedulePerformanceIndex: number;
  compactHeading?: boolean;
  hideDialogIndicator?: boolean;
  percentComplete?: number;
  baselineCount?: number;
}

type ScheduleState = "ahead" | "neutral" | "behind";

const DAY_IN_MS = 1000 * 60 * 60 * 24;

const scheduleStateMeta: Record<
  ScheduleState,
  { label: string; accent: string; badge: string; copy: string; guardrail: string; action: string; actionTone: string; cardBg: string }
> = {
  ahead: {
    label: "Ahead of schedule",
    accent: "border-l-[#16A34A]",
    badge: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-200",
    copy: "Float on hand — keep crews sequenced so we can bank the gain.",
    guardrail: "Protect SPI ≥ 1.02 to hold the buffer.",
    action: "Use extra float to pull the next milestone forward.",
    actionTone: "text-emerald-500",
    cardBg: "bg-card/80",
  },
  neutral: {
    label: "On schedule",
    accent: "border-l-[#E5E7EB]",
    badge: "bg-slate-100 text-slate-700 dark:bg-slate-800/70 dark:text-slate-200",
    copy: "Baseline and forecast are aligned — keep the crews steady.",
    guardrail: "Keep SPI within ±0.05 of 1.00.",
    action: "Guard buffers and avoid scope churn.",
    actionTone: "text-muted-foreground",
    cardBg: "bg-card/80",
  },
  behind: {
    label: "Behind schedule",
    accent: "border-l-[#DC2626]",
    badge: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-200",
    copy: "Forecast slipping — critical path needs acceleration.",
    guardrail: "Lift SPI above 0.95 to regain float.",
    action: "Stack resources on the blockers and update recovery activities.",
    actionTone: "text-rose-500",
    cardBg: "bg-[#FFF8F8]",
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
  projectStartDate,
  projectEndDate,
  schedulePerformanceIndex,
  compactHeading = false,
  hideDialogIndicator = false,
  percentComplete = 0,
  baselineCount = 0,
}: FinishForecastCardProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { baselineDays, plannedDuration, adjustedDurationDays, projectedFinishDate, delayDays } = useMemo(
    () => calculateScheduleOutlook(projectStartDate, projectEndDate, schedulePerformanceIndex),
    [projectStartDate, projectEndDate, schedulePerformanceIndex]
  );

  // Compute forecast confidence based on progress and baseline history
  const forecastConfidence = useMemo((): ForecastConfidenceResult => {
    return computeForecastConfidence(percentComplete, baselineCount);
  }, [percentComplete, baselineCount]);

  const safeSPI = Number.isFinite(schedulePerformanceIndex) ? schedulePerformanceIndex : null;
  const spiDisplay = safeSPI !== null ? safeSPI.toFixed(2) : "1.00";

  const startDate = useMemo(() => normalizeDate(projectStartDate), [projectStartDate]);
  const startDateText = startDate ? formatDate(startDate, "long") : "Start date pending";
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

  // Calculate early/late finish window dates based on variance
  const finishWindow = useMemo(() => {
    if (!projectedFinishDate || finishDeltaDays === null || Math.abs(finishDeltaDays) <= 7) {
      return null; // No significant variance, show single date
    }
    
    // Window factor based on confidence: LOW=40%, MEDIUM=25%, HIGH=15%
    const windowFactor = forecastConfidence.level === 'LOW' ? 0.4 
      : forecastConfidence.level === 'MEDIUM' ? 0.25 
      : 0.15;
      
    const windowDays = Math.round(Math.abs(finishDeltaDays) * windowFactor);
    const earlyDate = new Date(projectedFinishDate.getTime() - windowDays * DAY_IN_MS);
    const lateDate = new Date(projectedFinishDate.getTime() + windowDays * DAY_IN_MS);
    
    return {
      early: earlyDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      late: lateDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      expected: projectedFinishDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      windowDays,
      windowFactor: Math.round(windowFactor * 100),
    };
  }, [projectedFinishDate, finishDeltaDays, forecastConfidence.level]);

  const windowExplanation = forecastConfidence.level === 'LOW'
    ? 'Limited data available — wider range reflects higher uncertainty.'
    : forecastConfidence.level === 'MEDIUM'
    ? 'Moderate baseline history — range reflects trend variability.'
    : 'Strong historical data — narrower range indicates higher confidence.';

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
          className={`cursor-pointer rounded-2xl shadow-md border-l-4 ${meta.accent} ${meta.cardBg} focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none flex flex-col h-full min-h-0`}
        >
          <CardHeader className="space-y-0.5 pb-0.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <CardDescription className="text-sm text-muted-foreground">Schedule outlook</CardDescription>
                <CardTitle className="tracking-tight text-lg font-bold text-foreground">Finish Forecast</CardTitle>
              </div>
              {!hideDialogIndicator && (
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isDialogOpen ? "rotate-180" : ""}`} />
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-1 text-sm pt-0 flex-1 flex flex-col min-h-0">
            <div className="flex flex-wrap items-start gap-1.5 justify-between">
              <div className="flex flex-col min-w-[140px]">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Time left on plan</p>
                <div className="flex items-baseline gap-2">
                  <div className="flex items-baseline gap-1">
                    <p className="text-xl font-semibold text-foreground">{baselineDisplay.value}</p>
                    <span className="text-xs font-semibold text-muted-foreground">days remaining</span>
                  </div>
                  <Badge className={`rounded-full px-2.5 py-1 text-xs font-medium ${meta.badge}`}>{meta.label}</Badge>
                </div>
                <p className="text-[10px] text-muted-foreground leading-tight">{baselineDateText}</p>
              </div>
              <div className="flex flex-col text-right min-w-[170px] sm:text-left">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                  {finishWindow ? 'Finish Window' : 'Projected finish date'}
                </p>
                {finishWindow ? (
                  <>
                    <div className="text-xs leading-tight">
                      <span className="text-muted-foreground">Early: </span>
                      <span className="font-semibold text-foreground">{finishWindow.early}</span>
                      <span className="text-muted-foreground"> — Late: </span>
                      <span className="font-semibold text-foreground">{finishWindow.late}</span>
                    </div>
                    <p className="text-[9px] text-muted-foreground">Expected: {finishWindow.expected}</p>
                  </>
                ) : (
                  <p className="text-base font-semibold text-foreground whitespace-nowrap">{projectedFinishText}</p>
                )}
              </div>
            </div>
            {forecastConfidence.showWarningBanner && (
              <div className="border border-amber-200 bg-amber-50/50 text-amber-800 text-[10px] rounded-md px-2 py-1 flex items-center gap-1.5">
                <AlertTriangle className="h-3 w-3 flex-shrink-0" />
                <span className="font-medium">{forecastConfidence.level}:</span>
                <span>{forecastConfidence.reason}</span>
              </div>
            )}
            <div className="space-y-0.5">
              <p className={`${deltaDescriptor.tone} text-[10px] leading-tight`}>{deltaDescriptor.text}</p>
              <p className={`text-[10px] leading-tight ${meta.actionTone}`}>{meta.copy}</p>
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>Schedule outlook window</DialogTitle>
          <DialogDescription>Detailed guardrails, SPI context, and actionable recovery guidance.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">Time left on plan</p>
              <div className="flex items-baseline gap-1">
                <p className="text-[41px] font-extrabold tracking-[-0.03em] leading-none text-foreground">{baselineDisplay.value}</p>
                {baselineDisplay.unit && <span className="text-base font-semibold text-muted-foreground">{baselineDisplay.unit}</span>}
              </div>
              <p className="text-xs text-muted-foreground">{baselineDisplay.context}</p>
              <p className="text-[11px] text-muted-foreground">{baselineDateText}</p>
            </div>
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1 shadow-inner">
              <p className="text-xs font-medium text-muted-foreground">
                {finishWindow ? 'Finish Window' : 'Projected finish date'}
              </p>
              {finishWindow ? (
                <>
                  <div className="text-lg font-semibold text-foreground">
                    {finishWindow.early} — {finishWindow.late}
                  </div>
                  <p className="text-[11px] text-muted-foreground">Expected: {finishWindow.expected}</p>
                </>
              ) : (
                <p className="text-xl font-semibold text-foreground">{projectedFinishText}</p>
              )}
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
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-2 text-[11px] leading-tight shadow-inner">
            <p className="text-xs font-semibold text-muted-foreground">Where these numbers come from (EVMS TEAC Formula)</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>
                <span className="font-semibold text-foreground">Project Start:</span> {startDateText}
              </li>
              <li>
                <span className="font-semibold text-foreground">Baseline End:</span> {baselineDateText}
              </li>
              <li>
                <span className="font-semibold text-foreground">Planned Duration (PD):</span> {plannedDuration ?? '--'} days
                <span className="text-muted-foreground"> — Original project duration.</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">Current SPI:</span> {spiDisplay}
                <span className="text-muted-foreground"> — Schedule Performance Index (EV ÷ PV).</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">TEAC:</span> {adjustedDurationDays ?? '--'} days
                <span className="text-muted-foreground"> — Time Estimate at Completion = PD ÷ SPI = {plannedDuration ?? '--'} ÷ {spiDisplay}.</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">Finish forecast:</span> {projectedFinishText}
                <span className="text-muted-foreground"> — Project Start + TEAC.</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">Schedule variance:</span> {delayDays !== null ? (delayDays > 0 ? `+${delayDays}` : delayDays) : '--'} days
                <span className="text-muted-foreground"> — TEAC − PD (positive = delay).</span>
              </li>
              {finishWindow && (
                <li>
                  <span className="font-semibold text-foreground">Finish Window:</span> {finishWindow.early} — {finishWindow.late}
                  <span className="text-muted-foreground"> — Expected ±{finishWindow.windowDays} days ({finishWindow.windowFactor}% of variance).</span>
                </li>
              )}
            </ul>
            <p className="text-muted-foreground">
              Standard EVMS formula: TEAC = PD ÷ SPI. Projected Finish = Project Start + TEAC.
            </p>
            {finishWindow && (
              <p className="text-xs text-muted-foreground">{windowExplanation}</p>
            )}
          </div>
          <div className={`rounded-2xl p-3 space-y-1 text-[11px] leading-tight shadow-inner ${
            forecastConfidence.level === 'HIGH' 
              ? 'bg-green-50/70 border border-green-200' 
              : forecastConfidence.level === 'MEDIUM'
              ? 'bg-blue-50/70 border border-blue-200'
              : 'bg-amber-50/70 border border-amber-200'
          }`}>
            <div className="flex items-center gap-2">
              <span className={`font-semibold ${
                forecastConfidence.level === 'HIGH' 
                  ? 'text-green-700' 
                  : forecastConfidence.level === 'MEDIUM'
                  ? 'text-blue-700'
                  : 'text-amber-700'
              }`}>
                Forecast Confidence: {forecastConfidence.level}
              </span>
              <ConfidenceBandsTooltip 
                currentLevel={forecastConfidence.level}
                percentComplete={percentComplete}
                baselineCount={baselineCount}
                side="right"
              />
            </div>
            <p className="text-muted-foreground">{forecastConfidence.reason}</p>
            {forecastConfidence.level === 'LOW' && (
              <p className="text-amber-700 font-medium">
                Consider this projection as directional only until more progress data is available.
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1 text-[11px] leading-tight shadow-inner">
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
