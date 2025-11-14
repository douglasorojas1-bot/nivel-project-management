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
const SIX_HOURS_IN_MS = 1000 * 60 * 60 * 6;
const DAY_IN_MS = 1000 * 60 * 60 * 24;

const clampNumber = (value: number) => (Number.isFinite(value) ? value : 0);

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
  positive: { accent: "border-l-emerald-500" },
  negative: { accent: "border-l-rose-500" },
  neutral: { accent: "border-l-slate-200" },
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
      const hasMeaningfulChange =
        !last ||
        Math.abs(last.actualCost - normalizedAC) >= 1 ||
        Math.abs(last.earnedValue - normalizedEV) >= 1 ||
        now - last.timestamp > SIX_HOURS_IN_MS;

      if (!hasMeaningfulChange) {
        return previous;
      }

      const updated = [...previous, { projectId, timestamp: now, actualCost: normalizedAC, earnedValue: normalizedEV }];
      const trimmed = updated.slice(-MAX_HISTORY_ENTRIES);
      writeHistoryToStorage(projectId, trimmed);
      return trimmed;
    });
  }, [projectId, actualCost, earnedValue]);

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
    historyWindowLabel,
  } = useMemo(() => {
    const ac = clampNumber(actualCost);
    const ev = clampNumber(earnedValue);
    const now = Date.now();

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

    const burned = Math.max(0, latest.actualCost - baseEntry.actualCost) / spanDays;
    const earned = Math.max(0, latest.earnedValue - baseEntry.earnedValue) / spanDays;
    const deltaValue = earned - burned;

    const remainingBudget = Math.max(0, clampNumber(projectBudget) - latest.actualCost);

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

    return {
      burnedToday: burned,
      earnedToday: earned,
      delta: deltaValue,
      runwayDays: runway,
      burnRate,
      remainingBudget,
      analysisWindowDays: Math.round(spanDays),
      recentEntries: effectiveHistory.slice(-6).reverse(),
      burnCalculationText:
        reference || effectiveHistory.length > 1
          ? `(${formatCurrency(latest.actualCost)} - ${formatCurrency(baseEntry.actualCost)}) ÷ ${spanDays.toFixed(1)} days = ${formatCurrency(
              burned
            )} per day`
          : `Using latest actual cost relative to start date (${formatCurrency(latest.actualCost)} ÷ ${elapsedDays} days).`,
      earnedCalculationText:
        reference || effectiveHistory.length > 1
          ? `(${formatCurrency(latest.earnedValue)} - ${formatCurrency(baseEntry.earnedValue)}) ÷ ${spanDays.toFixed(1)} days = ${formatCurrency(
              earned
            )} per day`
          : `Using latest earned value relative to start date (${formatCurrency(latest.earnedValue)} ÷ ${elapsedDays} days).`,
      runwayCalculationText:
        burnRate > 0
          ? `${formatCurrency(remainingBudget)} ÷ ${formatCurrency(burnRate)} per day = ${runway ?? 0} days`
          : "Need burn history to project runway.",
      historyWindowLabel: windowLabel,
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

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={`cursor-pointer border border-border/60 bg-card/80 shadow-sm border-l-4 ${accentClass} focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none transition hover:border-primary/40`}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setIsDialogOpen(true);
            }
          }}
        >
          <CardHeader className="gap-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">Cash Efficiency Signal</div>
            <CardTitle className="text-lg font-semibold text-foreground">Daily Dollar Meter</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Tracking spend velocity against earned value to highlight burn efficiency.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Burned Today</div>
              <div className="text-base font-semibold text-foreground">{formatCurrency(burnedToday)}</div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Earned Today</div>
              <div className="text-base font-semibold text-foreground">{formatCurrency(earnedToday)}</div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Delta</div>
              <div className={`text-base font-semibold ${getDeltaClass(delta)}`}>
                {delta >= 0 ? "+" : "-"}
                {formatCurrency(Math.abs(delta))}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Budget Runway</div>
              <div className="text-base font-semibold text-foreground">{runwayLabel}</div>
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
            <p className="text-xs text-muted-foreground">Based on {analysisWindowDays} day trend.</p>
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
            <span className={`text-lg font-semibold ${getDeltaClass(delta)}`}>
              {delta >= 0 ? "+" : "-"}
              {formatCurrency(Math.abs(delta))}
            </span>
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
              </div>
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
