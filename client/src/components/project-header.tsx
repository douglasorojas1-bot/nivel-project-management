import { useMemo, useState } from "react";
import { Project } from "@shared/schema";
import { formatDateRange } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";
import { CalendarDays, MapPin, Plus, Clock } from "lucide-react";

interface ProjectHeaderProps {
  project: Project;
  onAddTask?: () => void;
  canEdit?: boolean;
  spi?: number | null;
  cpi?: number | null;
  percentComplete?: number | null;
  budgetUtilization?: number | null;
  timelineProgress?: number | null;
}

type SummaryTone = "ahead" | "steady" | "watch" | "critical";

interface SummaryInsights {
  tone: SummaryTone;
  headline: string;
  detail: string;
  recommendation: string;
}

interface SummaryInput {
  projectName: string;
  spi?: number | null;
  cpi?: number | null;
  percentComplete?: number | null;
  budgetUtilization?: number | null;
  timelineProgress?: number | null;
}

const SUMMARY_THEME: Record<
  SummaryTone,
  {
    label: string;
    container: string;
    badge: string;
    textMuted: string;
    pillIdle: string;
    pillActive: string;
  }
> = {
  ahead: {
    label: "Ahead",
    container: "border-emerald-100 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-50",
    badge: "border-emerald-200 bg-white/70 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-900/40 dark:text-emerald-50",
    textMuted: "text-emerald-900/80 dark:text-emerald-100/80",
    pillIdle: "border-emerald-200 text-emerald-900 bg-emerald-50/80",
    pillActive: "border-emerald-500 bg-emerald-600 text-white shadow-inner",
  },
  steady: {
    label: "Stable",
    container: "border-sky-100 bg-sky-50/70 text-sky-900 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-50",
    badge: "border-sky-200 bg-white/70 text-sky-900 dark:border-sky-500/40 dark:bg-sky-900/40 dark:text-sky-50",
    textMuted: "text-sky-900/80 dark:text-sky-100/80",
    pillIdle: "border-sky-200 text-sky-900 bg-sky-50/80",
    pillActive: "border-sky-500 bg-sky-600 text-white shadow-inner",
  },
  watch: {
    label: "Watch",
    container: "border-amber-100 bg-amber-50/70 text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-50",
    badge: "border-amber-200 bg-white/70 text-amber-900 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-50",
    textMuted: "text-amber-900/80 dark:text-amber-100/80",
    pillIdle: "border-amber-200 text-amber-900 bg-amber-50/80",
    pillActive: "border-amber-500 bg-amber-600 text-white shadow-inner",
  },
  critical: {
    label: "Critical",
    container: "border-rose-100 bg-rose-50/70 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-50",
    badge: "border-rose-200 bg-white/70 text-rose-900 dark:border-rose-500/40 dark:bg-rose-900/40 dark:text-rose-50",
    textMuted: "text-rose-900/80 dark:text-rose-100/80",
    pillIdle: "border-rose-200 text-rose-900 bg-rose-50/80",
    pillActive: "border-rose-500 bg-rose-600 text-white shadow-inner",
  },
};

const clampPercentValue = (value?: number | null) => {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
};

const normalizeIndex = (value?: number | null) => {
  if (typeof value !== "number" || Number.isNaN(value)) return null;
  return Math.round(value * 100) / 100;
};

const determineDriver = (params: {
  spi: number | null;
  cpi: number | null;
  scheduleDelta: number | null;
  budgetDelta: number | null;
}): "schedule" | "cost" | "balanced" => {
  const { spi, cpi, scheduleDelta, budgetDelta } = params;
  if (spi !== null && cpi !== null) {
    const spiGap = Math.abs(spi - 1);
    const cpiGap = Math.abs(cpi - 1);
    if (spiGap - cpiGap > 0.05) return "schedule";
    if (cpiGap - spiGap > 0.05) return "cost";
  }
  if (budgetDelta !== null && budgetDelta > 4) return "cost";
  if (scheduleDelta !== null && scheduleDelta < -4) return "schedule";
  return "balanced";
};

const buildProjectSummary = ({
  projectName,
  spi,
  cpi,
  percentComplete,
  budgetUtilization,
  timelineProgress,
}: SummaryInput): SummaryInsights => {
  const safeSPI = normalizeIndex(spi);
  const safeCPI = normalizeIndex(cpi);
  const workComplete = clampPercentValue(percentComplete);
  const timelineElapsed = clampPercentValue(timelineProgress);
  const budgetSpent = clampPercentValue(budgetUtilization);

  const scheduleDelta =
    workComplete !== null && timelineElapsed !== null ? workComplete - timelineElapsed : null;
  const budgetDelta =
    budgetSpent !== null && workComplete !== null ? budgetSpent - workComplete : null;

  const tone: SummaryTone = (() => {
    if (safeSPI === null || safeCPI === null) return "watch";
    if (safeSPI >= 1.05 && safeCPI >= 1.02 && (scheduleDelta ?? 0) >= -2 && (budgetDelta ?? 0) <= 2) {
      return "ahead";
    }
    if (safeSPI >= 0.95 && safeCPI >= 0.97) {
      return "steady";
    }
    if (safeSPI >= 0.85 && safeCPI >= 0.9) {
      return "watch";
    }
    return "critical";
  })();

  const formatPercent = (value: number | null) => {
    if (value === null) return null;
    return `${value.toFixed(1)}%`;
  };

  const scheduleNarrative =
    workComplete === null || timelineElapsed === null
      ? null
      : `Schedule progress ${formatPercent(workComplete)} complete vs ${formatPercent(
          timelineElapsed,
        )} time elapsed.`;

  const budgetNarrative =
    budgetSpent === null || workComplete === null
      ? null
      : `Budget burn ${formatPercent(budgetSpent)} of funds vs ${formatPercent(
          workComplete,
        )} value earned.`;

  const detail = [scheduleNarrative, budgetNarrative].filter(Boolean).join(" ") ||
    "Live schedule and budget telemetry are syncing.";

  const driver = determineDriver({ spi: safeSPI, cpi: safeCPI, scheduleDelta, budgetDelta });
  const driverAction = {
    schedule: "stabilize the critical path with tighter look-aheads.",
    cost: "tighten field spending and true-up change approvals.",
    balanced: "keep daily coordination between cost and schedule leads.",
  }[driver];

  const recommendation = (() => {
    switch (tone) {
      case "ahead":
        return `We're ahead right now—protect the lead and ${driverAction}`;
      case "steady":
        return `Stay steady and ${driverAction}`;
      case "watch":
        return `We need to steady things this cycle. ${driverAction}`;
      case "critical":
      default:
        return `Start recovery actions now. ${driverAction}`;
    }
  })();

  const headline = (() => {
    if (safeSPI !== null && safeCPI !== null) {
      const scheduleSignal = safeSPI >= 1 ? "ahead of schedule" : "behind schedule";
      const costSignal = safeCPI >= 1 ? "under budget" : "over budget";
      return `Schedule ${scheduleSignal}, costs ${costSignal} (SPI ${safeSPI.toFixed(2)} / CPI ${safeCPI.toFixed(
        2,
      )}).`;
    }
    if (safeSPI !== null) {
      return `Schedule is ${safeSPI >= 1 ? "pacing ahead" : "trailing"} (SPI ${safeSPI.toFixed(2)}).`;
    }
    if (safeCPI !== null) {
      return `Cost performance is ${safeCPI >= 1 ? "favorable" : "overrunning"} (CPI ${safeCPI.toFixed(2)}).`;
    }
    return "Summary pending baseline metrics.";
  })();

  return {
    tone,
    headline,
    detail,
    recommendation,
  };
};

export function ProjectHeader({
  project,
  onAddTask,
  canEdit = true,
  spi,
  cpi,
  percentComplete,
  budgetUtilization,
  timelineProgress,
}: ProjectHeaderProps) {
  const [showSummary, setShowSummary] = useState(false);

  const durationLabel = useMemo(() => {
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const location = project.location ?? "Location TBD";
    return `${location} · ${diffDays}-day window`;
  }, [project.startDate, project.endDate, project.location]);

  const summaryInsights = useMemo(
    () =>
      buildProjectSummary({
        projectName: project.name,
        spi,
        cpi,
        percentComplete,
        budgetUtilization,
        timelineProgress,
      }),
    [project.name, spi, cpi, percentComplete, budgetUtilization, timelineProgress],
  );

  const summaryTheme = SUMMARY_THEME[summaryInsights.tone];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card/80 shadow-sm p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-foreground">{project.name}</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5" />
                {durationLabel}
              </span>
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm">
                <CalendarDays className="h-3 w-3" />
                {formatDateRange(project.startDate.toString(), project.endDate.toString())}
              </span>
            </div>
          </div>

          <div className="flex w-full items-center justify-end gap-2 lg:w-auto">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-200"
            >
              <Clock className="h-3 w-3" />
              Just updated
            </button>
            <button
              type="button"
              aria-pressed={showSummary}
              onClick={() => setShowSummary((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-primary/40 ${
                showSummary ? summaryTheme.pillActive : summaryTheme.pillIdle
              }`}
            >
              Summary
            </button>
          </div>
        </div>
      </div>

      {showSummary && (
        <div
          className={`rounded-2xl border px-5 py-4 text-sm shadow-sm transition-colors ${summaryTheme.container}`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em]">
              Project Summary
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${summaryTheme.badge}`}
            >
              {summaryTheme.label}
            </span>
          </div>
          <p className="mt-2 text-sm font-semibold">{summaryInsights.headline}</p>
          <p className={`mt-1 text-[13px] leading-relaxed ${summaryTheme.textMuted}`}>
            {summaryInsights.detail}
          </p>
          <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide opacity-80">
            Recommendation
          </p>
          <p className="text-[13px] leading-relaxed">{summaryInsights.recommendation}</p>
        </div>
      )}

      {canEdit && onAddTask && (
        <div className="flex">
          <Button id="tour-new-project" onClick={onAddTask} className="rounded-full px-6">
            <Plus className="mr-2 h-4 w-4" />
            Add Activity
          </Button>
        </div>
      )}
    </div>
  );
}
