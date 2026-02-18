import { useState, useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, AlertTriangle, XCircle, Clock } from "lucide-react";
import { getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { formatDate, getDaysRemaining } from "@/lib/date-utils";
import { calculateScheduleOutlook } from "@/lib/schedule-outlook";
import { describeSchedulePerformance } from "@/lib/earned-value-performance";
import { HealthCardExplanationDialog } from "@/components/health-card-explanation-dialog";
import { TrendIndicator } from "@/components/trend-indicator";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

interface HealthCardsProps {
  projectId: number;
}

type MetricTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const metricToneClasses: Record<MetricTone, { card: string; icon: string; value: string }> = {
  success: { card: 'metric-tone-success', icon: 'text-success', value: 'text-success' },
  warning: { card: 'metric-tone-warning', icon: 'text-warning', value: 'text-warning' },
  danger: { card: 'metric-tone-danger', icon: 'text-error', value: 'text-error' },
  info: { card: 'metric-tone-info', icon: 'text-info', value: 'text-info' },
  neutral: { card: 'metric-tone-neutral', icon: 'text-muted-foreground', value: 'text-foreground' },
};

const describeBaselineDelta = (delta: number | null): string => {
  if (delta === null) return "Baseline forecast pending update.";
  if (delta === 0) return "Tracking to the baseline finish.";

  const absDelta = Math.abs(delta);
  const unit = absDelta === 1 ? "day" : "days";

  return delta > 0
    ? `${absDelta} ${unit} beyond the baseline finish.`
    : `${absDelta} ${unit} ahead of the baseline finish.`;
};

export function HealthCards({ projectId }: HealthCardsProps) {
  const [selectedCard, setSelectedCard] = useState<'status' | 'progress' | 'budget' | 'schedule' | null>(null);
  
  // UNIFIED DATA MANAGEMENT - Single Source of Truth
  const {
    tasks,
    project,
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    percentComplete,
    budgetUtilization,
    timelineProgress,
    currentApprovedBudget
  } = useUnifiedProjectData(projectId);
  
  // Use project data from unified source
  const projectStartDate = project?.startDate || new Date();
  const projectEndDate = project?.endDate || new Date();
  // Use CO-adjusted budget for budget display
  const totalProjectBudget = currentApprovedBudget;

  // Calculate remaining time and status based on unified data
  const daysRemaining = useMemo(() => getDaysRemaining(projectEndDate.toString()), [projectEndDate]);
  const schedulePerformanceIndex = earnedValueMetrics?.schedulePerformanceIndex;
  const schedulePerformanceState = (earnedValueMetrics as any)?.schedulePerformanceState as
    | "computed"
    | "on_plan_prestart"
    | "ahead_prestart"
    | undefined;
  const safeSPI = typeof schedulePerformanceIndex === "number" && Number.isFinite(schedulePerformanceIndex) ? schedulePerformanceIndex : null;
  const spiDisplay = safeSPI !== null
    ? describeSchedulePerformance(safeSPI, schedulePerformanceState)
    : "SPI 1.00";
  const scheduleOutlook = useMemo(
    () => calculateScheduleOutlook(projectStartDate, projectEndDate, safeSPI ?? undefined),
    [projectStartDate, projectEndDate, safeSPI]
  );
  const { baselineDays: outlookBaselineDays, projectedFinishDate } = scheduleOutlook;
  const baselineFinishDate = useMemo(() => {
    if (!projectEndDate) return null;
    const normalized = projectEndDate instanceof Date ? new Date(projectEndDate.getTime()) : new Date(projectEndDate);
    return Number.isNaN(normalized.getTime()) ? null : normalized;
  }, [projectEndDate]);
  const scheduleFinishDeltaDays = useMemo(() => {
    if (!baselineFinishDate || !projectedFinishDate) return null;
    const diffMs = projectedFinishDate.getTime() - baselineFinishDate.getTime();
    return Math.round(diffMs / (1000 * 60 * 60 * 24));
  }, [baselineFinishDate, projectedFinishDate]);
  const baselineRunwayDescription = useMemo(() => {
    if (outlookBaselineDays === null) {
      return "Baseline finish date needed to show the runway.";
    }
    const absDays = Math.abs(outlookBaselineDays);
    const unit = absDays === 1 ? "day" : "days";
    return outlookBaselineDays >= 0
      ? `${absDays} ${unit} remaining until the baseline finish`
      : `${absDays} ${unit} past the baseline finish`;
  }, [outlookBaselineDays]);
  const finishDeltaCopy = describeBaselineDelta(scheduleFinishDeltaDays);
  const projectedFinishText = projectedFinishDate ? formatDate(projectedFinishDate, "long") : "Forecast pending";
  const baselineFinishCopy = baselineFinishDate
    ? `Baseline finish date: ${formatDate(baselineFinishDate, "long")}`
    : "Baseline finish date not set";
  const status = useMemo(() => {
    if (!earnedValueMetrics) return 'unknown';
    return getProjectStatus(earnedValueMetrics.schedulePerformanceIndex, earnedValueMetrics.costPerformanceIndex);
  }, [earnedValueMetrics]);

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'on-track':
        return { 
          icon: <CheckCircle2 className="w-4 h-4 text-success" />, 
          text: 'On Track' 
        };
      case 'at-risk':
        return { 
          icon: <AlertTriangle className="w-4 h-4 text-warning" />, 
          text: 'At Risk' 
        };
      case 'critical':
        return { 
          icon: <XCircle className="w-4 h-4 text-error" />, 
          text: 'Critical' 
        };
      default:
        return { 
          icon: <Clock className="w-4 h-4 text-muted-foreground" />, 
          text: 'Unknown' 
        };
    }
  };

  const statusInfo = getStatusInfo(status);

  const getPerformanceTone = (metric: 'schedule' | 'budget' | 'progress'): MetricTone => {
    const spi = earnedValueMetrics?.schedulePerformanceIndex || 1.0;
    const cpi = earnedValueMetrics?.costPerformanceIndex || 1.0;

    if (metric === 'schedule') {
      if (spi >= 1.0) return 'success';
      if (spi >= 0.85) return 'warning';
      return 'danger';
    }

    if (metric === 'budget') {
      if (cpi >= 1.0) return 'success';
      if (cpi >= 0.85) return 'warning';
      return 'danger';
    }

    const overallPerformance = (spi + cpi) / 2;
    if (overallPerformance >= 1.0) return 'info';
    if (overallPerformance >= 0.85) return 'warning';
    return 'danger';
  };

  const getStatusTone = (): MetricTone => {
    switch (status) {
      case 'on-track':
        return 'success';
      case 'at-risk':
        return 'warning';
      case 'critical':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  const progressTone = getPerformanceTone('progress');
  const scheduleTone = getPerformanceTone('schedule');
  const budgetTone = getPerformanceTone('budget');
  const statusTone = getStatusTone();

  const progressClasses = metricToneClasses[progressTone];
  const budgetClasses = metricToneClasses[budgetTone];
  const scheduleClasses = metricToneClasses[scheduleTone];
  const statusClasses = metricToneClasses[statusTone];

  const baseCardClasses = "cursor-pointer metric-card transition-all duration-200 hover:-translate-y-0.5";

  // Loading state
  if (!project || !tasks.length) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="card-depth">
            <CardContent className="p-5">
              <div className="animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-8 bg-muted rounded w-1/2 mb-2"></div>
                <div className="h-3 bg-muted rounded w-2/3"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 mb-8">
      {/* Percent Complete - Industry-standard cost-weighted metric (EV/Budget) */}
      <Card className={`${baseCardClasses} ${progressClasses.card}`} onClick={() => setSelectedCard('progress')}>
        <CardContent className="p-4">
          <div className="flex flex-col space-y-2">
            {earnedValueMetricsWithTrends?.trends?.percentComplete && (
              <div className="flex justify-end">
                <TrendIndicator 
                  trend={earnedValueMetricsWithTrends.trends.percentComplete} 
                  size="sm"
                  formatValue={(value) => `${value.toFixed(1)}%`}
                />
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-muted-foreground">Percent Complete</p>
              <p className={`text-2xl font-bold ${progressClasses.value}`}>
                {percentComplete}%
              </p>
              <p className="text-xs text-muted-foreground">
                Cost-weighted completion
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Project Status - Overall health indicator */}
      <Card className={`${baseCardClasses} ${statusClasses.card}`} onClick={() => setSelectedCard('status')}>
        <CardContent className="p-4">
          <div className="flex flex-col space-y-2">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Project Status</p>
              <p className={`text-2xl font-bold ${statusClasses.value}`}>
                {statusInfo.text}
              </p>
              <p className="text-xs text-muted-foreground">
                Based on SPI & CPI
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Budget Usage - Actual spending vs total budget */}
      <Card className={`${baseCardClasses} ${budgetClasses.card}`} onClick={() => setSelectedCard('budget')}>
        <CardContent className="p-4">
          <div className="flex flex-col space-y-2">
            {earnedValueMetricsWithTrends?.trends?.actualCost && (
              <div className="flex justify-end">
                <TrendIndicator 
                  trend={earnedValueMetricsWithTrends.trends.actualCost} 
                  size="sm"
                  formatValue={(value) => formatCurrency(value)}
                />
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-muted-foreground">Budget Usage</p>
              <p className={`text-2xl font-bold ${budgetClasses.value}`}>
                {Math.round(budgetUtilization)}%
              </p>
              <p className="text-xs text-muted-foreground">
                {formatCurrency(earnedValueMetrics?.actualCost || 0)} of {formatCurrency(totalProjectBudget)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule Outlook - Combined legacy metric + finish forecast */}
      <Card className={`${baseCardClasses} ${scheduleClasses.card}`} onClick={() => setSelectedCard('schedule')}>
        <CardContent className="p-4 space-y-3">
          {earnedValueMetricsWithTrends?.trends?.schedulePerformanceIndex && (
            <div className="flex justify-end">
              <TrendIndicator 
                trend={earnedValueMetricsWithTrends.trends.schedulePerformanceIndex} 
                size="sm"
                formatValue={(value) => value.toFixed(3)}
              />
            </div>
          )}
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Baseline runway</p>
              <p className={`text-2xl font-bold ${scheduleClasses.value}`}>
                {daysRemaining}
              </p>
              <p className="text-xs text-muted-foreground">
                {daysRemaining === 1
                  ? 'day left before the baseline finish'
                  : daysRemaining === -1
                    ? 'day past the baseline finish'
                    : daysRemaining < 0
                      ? 'days past the baseline finish'
                      : 'days left before the baseline finish'}
              </p>
            </div>
            <div className="text-right space-y-1 min-w-[9rem]">
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Finish forecast</p>
              <p className="text-sm font-semibold text-foreground truncate" title={projectedFinishText}>
                {projectedFinishText}
              </p>
              <p className="text-[11px] text-muted-foreground">{spiDisplay}</p>
            </div>
          </div>
          <div className="rounded-2xl bg-card/70 p-3 space-y-1">
            <p className="text-sm font-medium text-foreground">Baseline details</p>
            <p className="text-[11px] leading-tight text-muted-foreground">
              {baselineRunwayDescription}
            </p>
            <p className="text-[11px] leading-tight text-muted-foreground">
              {finishDeltaCopy}
            </p>
            <p className="text-[11px] leading-tight text-muted-foreground">
              {baselineFinishCopy}
            </p>
          </div>
        </CardContent>
      </Card>

             {/* Health Card Explanation Dialog */}
       <HealthCardExplanationDialog
         projectId={projectId}
         cardType={selectedCard}
         open={selectedCard !== null}
         onOpenChange={(open) => {
           if (!open) {
             setSelectedCard(null);
           }
         }}
       />
    </div>
  );
}

