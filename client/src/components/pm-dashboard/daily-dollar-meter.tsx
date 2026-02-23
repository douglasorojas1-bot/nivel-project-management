import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { formatCurrency } from "@/lib/earned-value";

interface DailyDollarMeterProps {
  projectId: number;
  actualCost: number;
  earnedValue: number;
  projectBudget: number;
  projectStartDate?: string | Date;
}

type MeterHistoryEntry = {
  projectId: number;
  timestamp: number;
  actualCost: number;
  earnedValue: number;
};

const HISTORY_STORAGE_KEY = "dailyDollarMeterHistory_v1";
const MAX_HISTORY_ENTRIES = 90;
const DAY_IN_MS = 1000 * 60 * 60 * 24;

const clampNumber = (value: number) => (Number.isFinite(value) ? value : 0);

const isSameDay = (a: number, b: number) => {
  const da = new Date(a);
  const db = new Date(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
};

const getDeltaClass = (value: number) => {
  if (value > 0) return "text-success";
  if (value < 0) return "text-error";
  return "text-muted-foreground";
};

const readHistoryFromStorage = (projectId: number): MeterHistoryEntry[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const projectEntries = parsed?.[projectId];
    if (!Array.isArray(projectEntries)) return [];
    return projectEntries;
  } catch {
    return [];
  }
};

const writeHistoryToStorage = (projectId: number, entries: MeterHistoryEntry[]) => {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[projectId] = entries;
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors (private mode, etc.)
  }
};

const meterStatusMeta = {
  positive: { accent: "border-l-[#16A34A]", cardBg: "bg-card/80" },
  negative: { accent: "border-l-[#DC2626]", cardBg: "bg-[#FFF8F8]" },
  neutral: { accent: "border-l-[#E5E7EB]", cardBg: "bg-card/80" },
} as const;

type MeterStatus = keyof typeof meterStatusMeta;

export function DailyDollarMeter({
  projectId,
  actualCost,
  earnedValue,
  projectBudget,
  projectStartDate,
}: DailyDollarMeterProps) {
  const [history, setHistory] = useState<MeterHistoryEntry[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setHistory(readHistoryFromStorage(projectId));
  }, [projectId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setHistory((previous) => {
      const now = Date.now();
      const normalizedAC = clampNumber(actualCost);
      const normalizedEV = clampNumber(earnedValue);
      const last = previous[previous.length - 1];

      // Snapshot whenever there is a meaningful change OR ensure we have one entry per calendar day.
      const hasChange =
        !last ||
        Math.abs(last.actualCost - normalizedAC) >= 1 ||
        Math.abs(last.earnedValue - normalizedEV) >= 1;

      const lastForToday = [...previous].reverse().find((entry) => isSameDay(entry.timestamp, now));
      const needsDailySnapshot = !lastForToday;

      if (!hasChange && !needsDailySnapshot) {
        return previous;
      }

      const updated = [
        ...previous,
        { projectId, timestamp: now, actualCost: normalizedAC, earnedValue: normalizedEV },
      ];
      const trimmed = updated.slice(-MAX_HISTORY_ENTRIES);
      writeHistoryToStorage(projectId, trimmed);
      return trimmed;
    });
  }, [projectId, actualCost, earnedValue]);

  // Earned value math stays aligned with standard EV terms (AC, EV, BAC) shared across dashboard cards.
  const {
    burnedToday,
    earnedToday,
    delta,
    runwayDays,
    burnRate,
    remainingBudget,
    analysisWindowDays,
    recentEntries,
    burnCalculationText,
    earnedCalculationText,
    runwayCalculationText,
    runwaySourceText,
    runwayStabilityText,
    historyWindowLabel,
    projectBudgetValue,
    latestActualCost,
  } = useMemo(() => {
    const ac = clampNumber(actualCost);
    const ev = clampNumber(earnedValue);
    const now = Date.now();
    const normalizedBudget = Math.max(0, clampNumber(projectBudget));

    const lastHistoryEntry = history[history.length - 1];
    const seriesNeedsLatest =
      !lastHistoryEntry ||
      Math.abs(lastHistoryEntry.actualCost - ac) >= 1 ||
      Math.abs(lastHistoryEntry.earnedValue - ev) >= 1;

    const series: MeterHistoryEntry[] = seriesNeedsLatest
      ? [...history, { projectId, timestamp: now, actualCost: ac, earnedValue: ev }]
      : history;

    const effectiveHistory = series.length > 0 ? series : [{ projectId, timestamp: now, actualCost: ac, earnedValue: ev }];
    const latest = effectiveHistory[effectiveHistory.length - 1];
    const latestTimestamp = latest?.timestamp ?? now;

    const lookbackThreshold = latestTimestamp - DAY_IN_MS;
    let reference: MeterHistoryEntry | null = null;
    for (let i = effectiveHistory.length - 2; i >= 0; i--) {
      const entry = effectiveHistory[i];
      if (entry.timestamp <= lookbackThreshold) {
        reference = entry;
        break;
      }
    }
    if (!reference && effectiveHistory.length >= 2) {
      reference = effectiveHistory[effectiveHistory.length - 2];
    }

    const baseEntry = reference ?? effectiveHistory[0];
    const baseTimestamp = reference?.timestamp ?? baseEntry.timestamp;
    const spanMs = Math.max(1, latestTimestamp - (reference?.timestamp ?? latestTimestamp));
    const spanDays = Math.max(1, spanMs / DAY_IN_MS);
    const roundedSpanDays = Math.max(1, Math.round(spanDays));

    const burned = Math.max(0, latest.actualCost - baseEntry.actualCost) / spanDays;
    const earned = Math.max(0, latest.earnedValue - baseEntry.earnedValue) / spanDays;
    const deltaValue = earned - burned;

    const remainingBudget = Math.max(0, normalizedBudget - latest.actualCost);

    let elapsedDays = 1;
    if (projectStartDate) {
      const start = new Date(projectStartDate);
      const now = new Date();
      const diff = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      elapsedDays = Math.max(1, diff);
    }

    const fallbackBurnRate = latest.actualCost > 0 ? latest.actualCost / elapsedDays : 0;

    const burnSamples: number[] = [];
    for (let i = 1; i < effectiveHistory.length; i++) {
      const prev = effectiveHistory[i - 1];
      const entry = effectiveHistory[i];
      const diff = entry.actualCost - prev.actualCost;
      const periodDays = (entry.timestamp - prev.timestamp) / DAY_IN_MS;
      if (periodDays > 0 && diff >= 0) {
      burnSamples.push(diff / periodDays);
    }
    }

    const averageBurnSample =
      burnSamples.length > 0
        ? burnSamples.reduce((sum, value) => sum + value, 0) / burnSamples.length
        : null;

    const burnRate =
      (averageBurnSample ?? (burned > 0 ? burned : fallbackBurnRate)) || 0;
    const runway =
      burnRate > 0 ? Math.round(remainingBudget / burnRate) : null;
    const windowLabel =
      reference || effectiveHistory.length > 1
        ? `${formatTimestamp(baseTimestamp)} → ${formatTimestamp(latestTimestamp)}`
        : "Awaiting history (using latest readings)";

    const runwayCalculationText =
      burnRate > 0
        ? `We take the live budget (${formatCurrency(normalizedBudget)}) minus actual cost (${formatCurrency(latest.actualCost)}) to get ${formatCurrency(
            remainingBudget
          )} left, then divide by the burn rate of ${formatCurrency(burnRate)} per day for a ${runway ?? 0} day runway.`
        : `Budget (${formatCurrency(normalizedBudget)}) minus actual cost (${formatCurrency(
            latest.actualCost
          )}) shows ${formatCurrency(remainingBudget)} left, but with no positive burn yet we keep the runway at Stable until spend resumes.`;

    const runwaySourceText =
      burnRate > 0
        ? `Budget and actuals come from the same live feed used by the other EV cards. Burn rate (${formatCurrency(
            burnRate
          )}/day) reflects the ${roundedSpanDays}-day window listed under Analysis (${windowLabel}).`
        : `Budget minus actuals still use the shared feed, but the last ${roundedSpanDays} days (${windowLabel}) show no spend so there is nothing to divide into a depletion forecast.`;

    const runwayStabilityText =
      burnRate <= 0
        ? "Stable simply means the trailing window had no measurable spend, so the cash position stays flat until work picks up again."
        : null;

    return {
      burnedToday: burned,
      earnedToday: earned,
      delta: deltaValue,
      runwayDays: runway,
      burnRate,
      remainingBudget,
      analysisWindowDays: roundedSpanDays,
      recentEntries: effectiveHistory.slice(-6).reverse(),
      burnCalculationText:
        reference || effectiveHistory.length > 1
          ? `We spent ${formatCurrency(latest.actualCost)} minus ${formatCurrency(baseEntry.actualCost)} over ${spanDays.toFixed(
              1
            )} days, which averages to ${formatCurrency(burned)} per day.`
          : `No trailing history yet, so we divide the latest actual cost ${formatCurrency(latest.actualCost)} by ${elapsedDays} days since kickoff.`,
      earnedCalculationText:
        reference || effectiveHistory.length > 1
          ? `Progress climbed from ${formatCurrency(baseEntry.earnedValue)} to ${formatCurrency(latest.earnedValue)} in ${spanDays.toFixed(
              1
            )} days, or ${formatCurrency(earned)} per day.`
          : `Using the same start-date fallback: ${formatCurrency(latest.earnedValue)} spread across ${elapsedDays} days.`,
      runwayCalculationText,
      runwaySourceText,
      runwayStabilityText,
      historyWindowLabel: windowLabel,
      projectBudgetValue: normalizedBudget,
      latestActualCost: latest.actualCost,
    };
  }, [actualCost, earnedValue, projectBudget, projectStartDate, projectId, history]);

  const runwayLabel =
    runwayDays === null
      ? "Stable"
      : runwayDays === Infinity
      ? "∞ days"
      : `${Math.max(0, runwayDays)} d runway`;

  function formatTimestamp(timestamp: number) {
    const date = new Date(timestamp);
    return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  const meterStatus: MeterStatus = delta > 0 ? "positive" : delta < 0 ? "negative" : "neutral";
  const accentClass = meterStatusMeta[meterStatus].accent;
  const cardBgClass = meterStatusMeta[meterStatus].cardBg;
  const deltaDisplay = `${delta >= 0 ? "+" : "-"}${formatCurrency(Math.abs(delta))}`;

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={`cursor-pointer border border-border/60 shadow-sm border-l-4 ${accentClass} ${cardBgClass} focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none transition hover:border-primary/40`}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setIsDialogOpen(true);
            }
          }}
        >
          <CardHeader className="space-y-1 pb-1">
            <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
              Cash Efficiency Signal
            </CardDescription>
            <CardTitle className="text-lg text-foreground">Daily Dollar Meter</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm pt-0">
            <div>
              <div className="text-[11px] text-muted-foreground">Delta</div>
              <div className={`text-[48px] font-extrabold tracking-[-0.03em] leading-none ${getDeltaClass(delta)}`}>{deltaDisplay}</div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-0.5">
                <div className="text-[11px] text-muted-foreground">Burned Today</div>
                <div className="text-sm font-semibold text-foreground">{formatCurrency(burnedToday)}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-[11px] text-muted-foreground">Earned Today</div>
                <div className="text-sm font-semibold text-foreground">{formatCurrency(earnedToday)}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-[11px] text-muted-foreground">Budget Runway</div>
                <div className="text-sm font-semibold text-foreground">{runwayLabel}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Daily Dollar Meter</DialogTitle>
          <DialogDescription>
            Real-time view of burn velocity, earned value momentum, and runway so you can check cash efficiency without leaving the dashboard.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Burned (avg daily)</p>
            <p className="text-xl font-semibold text-foreground">{formatCurrency(burnedToday)}</p>
            <p className="text-xs text-muted-foreground">Based on the last {analysisWindowDays} day trend.</p>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Earned (avg daily)</p>
            <p className="text-xl font-semibold text-foreground">{formatCurrency(earnedToday)}</p>
            <p className="text-xs text-muted-foreground">Compares progress dollars to spend.</p>
          </div>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card/70 p-4 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Delta</span>
            <span className={`text-lg font-semibold ${getDeltaClass(delta)}`}>{deltaDisplay}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Average burn rate</span>
            <span className="text-lg font-semibold text-foreground">
              {formatCurrency(burnRate || 0)} / day
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Remaining budget</span>
            <span className="text-lg font-semibold text-foreground">
              {formatCurrency(remainingBudget)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Runway</span>
            <span className="text-lg font-semibold text-foreground">{runwayLabel}</span>
          </div>
        </div>
        <Accordion type="single" collapsible className="rounded-2xl border border-border/60 bg-card/70">
          <AccordionItem value="analysis">
            <AccordionTrigger className="px-4 py-3 text-sm font-semibold text-foreground">
              Analysis details
            </AccordionTrigger>
            <AccordionContent className="px-4 pb-4 pt-0 text-sm text-muted-foreground space-y-3">
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Analysis window</p>
                <p className="text-foreground">{historyWindowLabel}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Burned (avg daily)</p>
                <p className="text-foreground">{burnCalculationText}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Earned (avg daily)</p>
                <p className="text-foreground">{earnedCalculationText}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Budget runway</p>
                <p className="text-foreground">{runwayCalculationText}</p>
                <p className="text-xs text-muted-foreground">{runwaySourceText}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Source metrics</p>
                <div className="text-foreground space-y-1">
                  <p>Project budget (BAC): {formatCurrency(projectBudgetValue)}</p>
                  <p>Latest actual cost: {formatCurrency(latestActualCost)}</p>
                </div>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Data sync</p>
                <p className="text-foreground">
                  These numbers reuse the same task-driven earned value rollups as the EV Snapshot and Budget Pace cards, so edits to tasks update
                  every card together.
                </p>
              </div>
              {runwayStabilityText && (
                <div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Why it reads "Stable"</p>
                  <p className="text-foreground">{runwayStabilityText}</p>
                </div>
              )}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
        <div className="space-y-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Recent snapshots</p>
          {recentEntries.length === 0 ? (
            <p className="text-sm text-muted-foreground">Waiting on history for this project.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {recentEntries.map((entry) => (
                <div key={entry.timestamp} className="rounded-xl border border-border/50 bg-card/70 p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{formatTimestamp(entry.timestamp)}</p>
                    <p className="text-xs text-muted-foreground">EV: {formatCurrency(entry.earnedValue)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">AC</p>
                    <p className="text-base font-semibold text-foreground">{formatCurrency(entry.actualCost)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-muted bg-background/80 p-3 space-y-1 text-sm text-muted-foreground">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">How to read it</p>
          <p>
            Positive delta means earned value is outpacing burn across the trailing window; negative delta flags that spend velocity is
            exceeding progress. Use the runway estimate to quickly check how many days of budget remain at the current burn rate.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
