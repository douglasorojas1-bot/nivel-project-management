import { Project, Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { StakeholderSectionVisibility, StakeholderChangeLogEntry } from "@/hooks/use-stakeholder-preferences";
import { MilestoneMediaItem } from "@/hooks/use-milestone-media";
import { StakeholderMilestone, StakeholderMilestoneTimeline } from "@/components/stakeholder-milestone-timeline";
import { formatCurrency } from "@/lib/earned-value";
import { ExecutiveMetricsGrid } from "@/components/executive-metrics-card";
import { TrendIndicator } from "@/components/trend-indicator";
import { AlertTriangle, BarChart3, CheckCircle2, Clock, LineChart, Users } from "lucide-react";
import { useMemo } from "react";

type RiskCounts = { Critical: number; High: number; Medium: number };

interface StakeholderTaskRisk {
  id: number;
  name: string;
  endDate: string;
  riskLevel: string;
  progressGap: number;
  expectedProgress: number;
  budgetOverrunPercent: number;
  trade?: string | null;
}

interface StakeholderDashboardViewProps {
  project: Project;
  tasks: Task[];
  percentComplete: number;
  budgetUtilization: number;
  timelineProgress: number;
  earnedValueMetrics: any;
  earnedValueMetricsWithTrends: any;
  sections: StakeholderSectionVisibility;
  changeLog: StakeholderChangeLogEntry[];
  riskCounts: RiskCounts;
  atRiskTasks: StakeholderTaskRisk[];
  viewMode: "pm" | "stakeholder";
  lastUpdatedBy?: string;
  lastUpdatedAt?: string;
  projectManagerName?: string;
  getMediaForMilestone: (milestoneId: string) => MilestoneMediaItem[];
  onUploadMilestonePhoto?: (milestoneId: string, file: File) => Promise<void>;
  onRemoveMilestonePhoto?: (milestoneId: string, mediaId: string) => void;
  milestones?: StakeholderMilestone[];
}

type MilestoneStatus = "completed" | "late" | "at-risk" | "upcoming";

const SECTION_TITLES = {
  health: "Project Health Overview",
  executiveSummary: "Executive Summary",
  milestones: "Milestone Timeline",
  alerts: "Critical Alerts",
  auditTrail: "Transparency Log",
};

const deriveProjectDurationDays = (project: Project): number => {
  const start = new Date(project.startDate);
  const end = new Date(project.endDate);
  const diffMs = end.getTime() - start.getTime();
  if (Number.isNaN(diffMs) || diffMs <= 0) return 0;
  return Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
};

const calculateHealthScore = (
  percentComplete: number,
  spi: number,
  cpi: number,
  riskCounts: RiskCounts
) => {
  const stabilityScore = ((spi + cpi) / 2) * 50; // Weighted base
  const progressScore = percentComplete * 0.4;
  const riskPenalty = riskCounts.Critical * 12 + riskCounts.High * 6 + riskCounts.Medium * 3;
  return Math.max(0, Math.min(100, Math.round(stabilityScore + progressScore - riskPenalty)));
};

const mapTrend = (trend?: string): "up" | "down" | "neutral" => {
  if (trend === "up") return "up";
  if (trend === "down") return "down";
  return "neutral";
};

export function StakeholderDashboardView({
  project,
  tasks,
  percentComplete,
  budgetUtilization,
  timelineProgress,
  earnedValueMetrics,
  earnedValueMetricsWithTrends,
  sections,
  changeLog,
  riskCounts,
  atRiskTasks,
  viewMode,
  lastUpdatedBy,
  lastUpdatedAt,
  projectManagerName,
  getMediaForMilestone,
  onUploadMilestonePhoto,
  onRemoveMilestonePhoto,
  milestones,
}: StakeholderDashboardViewProps) {
  const spi = earnedValueMetrics?.schedulePerformanceIndex ?? earnedValueMetrics?.spi ?? 1;
  const cpi = earnedValueMetrics?.costPerformanceIndex ?? earnedValueMetrics?.cpi ?? 1;
  const actualCost = earnedValueMetrics?.actualCost ?? earnedValueMetrics?.ac ?? 0;
  const plannedValue = earnedValueMetrics?.plannedValue ?? earnedValueMetrics?.pv ?? 0;
  const earnedValue = earnedValueMetrics?.earnedValue ?? earnedValueMetrics?.ev ?? 0;

  const projectDurationDays = deriveProjectDurationDays(project);
  const scheduleGap = timelineProgress - percentComplete;
  const projectedDelayDays = scheduleGap > 0 && projectDurationDays > 0
    ? Math.max(0, Math.round((scheduleGap / 100) * projectDurationDays))
    : 0;

  const healthScore = calculateHealthScore(percentComplete, spi, cpi, riskCounts);

  const computedMilestones = useMemo(() => {
    const phases = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"];
    const phaseMilestones = phases
      .map((phase) => {
        const phaseTasks = tasks.filter((task) => (task.phase ?? "Other") === phase);
        if (phaseTasks.length === 0) return null;

        const plannedDate =
          phaseTasks
            .map((task) => task.baselineEndDate ?? task.endDate)
            .map((date) => new Date(date))
            .sort((a, b) => a.getTime() - b.getTime())[0]?.toISOString() ?? project.endDate.toString();

        const actualCompletion = phaseTasks
          .filter((task) => (task.progressPercent ?? 0) >= 100)
          .map((task) => new Date(task.endDate))
          .sort((a, b) => b.getTime() - a.getTime())[0];

        let status: MilestoneStatus = "upcoming";
        const anyAtRisk = phaseTasks.some((task) => (task.statusOverride ?? task.status) === "at-risk");
        const allComplete = phaseTasks.every((task) => (task.progressPercent ?? 0) >= 100);
        if (allComplete && actualCompletion) {
          const planned = new Date(plannedDate);
          status = actualCompletion.getTime() > planned.getTime() ? "late" : "completed";
        } else if (anyAtRisk) {
          status = "at-risk";
        }

        const avgProgress =
          phaseTasks.reduce((sum, task) => sum + (task.progressPercent ?? 0), 0) / phaseTasks.length;

        const representativeTask = phaseTasks.sort((a, b) => (b.progressPercent ?? 0) - (a.progressPercent ?? 0))[0];

        return {
          id: `phase-${phase.toLowerCase()}`,
          title: `${phase} Phase`,
          description: representativeTask?.description,
          plannedDate,
          actualDate: actualCompletion?.toISOString(),
          status,
          impactSummary: status === "at-risk"
            ? "This phase requires attention – the project team is actively managing recovery plans."
            : undefined,
          media: getMediaForMilestone(`phase-${phase.toLowerCase()}`),
          progressPercent: Math.round(avgProgress),
        };
      })
      .filter((milestone): milestone is NonNullable<typeof milestone> => milestone !== null);

    return phaseMilestones.length > 0 ? phaseMilestones : [];
  }, [tasks, project, getMediaForMilestone]);

  const effectiveMilestones = milestones ?? computedMilestones;

  const healthTrend = earnedValueMetricsWithTrends?.trends?.percentComplete;
  const spiTrend = earnedValueMetricsWithTrends?.trends?.spi;
  const cpiTrend = earnedValueMetricsWithTrends?.trends?.cpi;

  const riskLevel: "Critical" | "High" | "Medium" | "Low" =
    riskCounts.Critical > 0
      ? "Critical"
      : riskCounts.High > 0
      ? "High"
      : riskCounts.Medium > 0
      ? "Medium"
      : "Low";

  const executiveMetrics = {
    scheduleEfficiency: {
      value: spi,
      label: `SPI ${spi.toFixed(2)}`,
      trend: mapTrend(spiTrend?.trend),
    },
    costEfficiency: {
      value: cpi,
      label: `CPI ${cpi.toFixed(2)}`,
      trend: mapTrend(cpiTrend?.trend),
    },
    projectedDelay: projectedDelayDays,
    budgetVariance: earnedValue - actualCost,
    riskLevel,
    performanceScore: healthScore,
  };

  const lastUpdatedText = (() => {
    const updatedBy = lastUpdatedBy ?? projectManagerName;
    if (!lastUpdatedAt || !updatedBy) return null;
    const formattedDate = new Date(lastUpdatedAt).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
    return `Last updated by ${updatedBy} on ${formattedDate}`;
  })();

  return (
    <div className="space-y-8">
      {lastUpdatedText && (
        <div className="rounded-xl border bg-muted/40 px-4 py-3 text-sm text-muted-foreground flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          {lastUpdatedText}
        </div>
      )}

      {sections.health && (
        <Card className="border border-primary/50 shadow-sm">
          <CardHeader className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">{SECTION_TITLES.health}</CardTitle>
            </div>
            <CardDescription>
              Investor-grade view of how the project is performing this week.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-[280px,1fr]">
            <div className="rounded-xl border bg-background p-6 text-center">
              <p className="text-sm font-medium text-muted-foreground">Executive Health Score</p>
              <p className="mt-2 text-5xl font-bold text-foreground">{healthScore}</p>
              <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
                Weighted SPI/CPI + schedule risk
              </p>
              {healthTrend && (
                <div className="mt-4 flex items-center justify-center gap-2 text-sm">
                  <TrendIndicator trend={healthTrend} size="sm" formatValue={(value) => `${value.toFixed(1)}%`} />
                  <span className="text-muted-foreground">vs. last reporting cycle</span>
                </div>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="text-xs uppercase text-muted-foreground font-medium">Percent Complete (EV)</p>
                <p className="mt-2 text-3xl font-semibold text-foreground">{Math.round(percentComplete)}%</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Earned value vs. total baseline budget of {formatCurrency(plannedValue)}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="text-xs uppercase text-muted-foreground font-medium">Budget Burn</p>
                <p className="mt-2 text-3xl font-semibold text-foreground">{Math.round(budgetUtilization)}%</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatCurrency(actualCost)} spent vs {formatCurrency(plannedValue || actualCost)}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="text-xs uppercase text-muted-foreground font-medium">Schedule Progress</p>
                <p className="mt-2 text-3xl font-semibold text-foreground">{Math.round(timelineProgress)}%</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Timeline indicates {projectedDelayDays > 0 ? `${projectedDelayDays} day delay` : "on-track"}
                </p>
              </div>
              <div className="rounded-xl border bg-muted/20 p-4">
                <p className="text-xs uppercase text-muted-foreground font-medium">Performance Signals</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="outline" className="gap-1">
                    SPI {spi.toFixed(2)}
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    CPI {cpi.toFixed(2)}
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    EV {formatCurrency(earnedValue)}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {sections.executiveSummary && (
        <Card className="border shadow-sm">
          <CardHeader className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <LineChart className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">{SECTION_TITLES.executiveSummary}</CardTitle>
            </div>
            <CardDescription>
              Quick-glance metrics designed for investment committees and asset managers.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <ExecutiveMetricsGrid metrics={executiveMetrics} />
            <Separator />
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs uppercase font-medium text-muted-foreground">Burn Rate</p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  {formatCurrency(actualCost / Math.max(1, projectDurationDays / 30))}
                  <span className="text-xs text-muted-foreground ml-1">per month</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Based on actuals through {new Date().toLocaleDateString("en-US")}
                </p>
              </div>
              <div>
                <p className="text-xs uppercase font-medium text-muted-foreground">Projected Completion</p>
                <p className="mt-2 text-lg font-semibold text-foreground">
                  {projectedDelayDays > 0
                    ? `${projectedDelayDays} days behind`
                    : "On schedule"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Trend based on SPI delta vs. baseline
                </p>
              </div>
              <div>
                <p className="text-xs uppercase font-medium text-muted-foreground">Executive Commentary</p>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {spi >= 1 && cpi >= 1
                    ? "Project is outperforming baseline. Continue current execution strategy."
                    : spi < 0.9 || cpi < 0.9
                    ? "Project requires recovery actions. Capital partners have been notified of mitigations."
                    : "Minor schedule/cost variance under control. Next update in weekly cadence."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {sections.milestones && (
        <StakeholderMilestoneTimeline
          milestones={effectiveMilestones}
          mode="stakeholder"
          onUploadPhoto={viewMode === "pm" ? onUploadMilestonePhoto : undefined}
          onRemovePhoto={viewMode === "pm" ? onRemoveMilestonePhoto : undefined}
        />
      )}

      {sections.alerts && (
        <Card className="border border-red-200 bg-red-50/60 shadow-sm">
          <CardHeader className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <CardTitle className="text-lg text-red-900">{SECTION_TITLES.alerts}</CardTitle>
            </div>
            <CardDescription className="text-red-700">
              Only the critical items stakeholders must know about. All remediation plans owned by the PM team.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {atRiskTasks.length === 0 ? (
              <p className="text-sm text-red-700">No critical alerts at this time. PM team will notify you of changes.</p>
            ) : (
              atRiskTasks.slice(0, 5).map((task) => (
                <div key={task.id} className="rounded-lg border border-red-100 bg-white px-4 py-3 shadow-sm">
                  <div className="flex items-center justify-between text-sm">
                    <p className="font-semibold text-red-900">{task.name}</p>
                    <Badge variant="destructive" className="capitalize">
                      {task.riskLevel.toLowerCase()}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>Expected {task.expectedProgress}% vs actual gap {task.progressGap}%</span>
                    <span>•</span>
                    <span>Budget variance {task.budgetOverrunPercent}%</span>
                    <span>•</span>
                    <span>Due {new Date(task.endDate).toLocaleDateString("en-US")}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {sections.auditTrail && (
        <Card className="border shadow-sm">
          <CardHeader className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">{SECTION_TITLES.auditTrail}</CardTitle>
            </div>
            <CardDescription>
              A verifiable record of what PMs have shared with stakeholders.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {changeLog.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Stakeholder view has not been changed yet. All sections are currently visible.
              </p>
            ) : (
              <ol className="space-y-2 text-sm">
                {changeLog.slice(0, 10).map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-lg border bg-muted/20 px-4 py-3"
                  >
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{entry.userName}</span>
                      <span>{new Date(entry.timestamp).toLocaleString("en-US")}</span>
                    </div>
                    <p className="text-sm text-foreground mt-1">{entry.message}</p>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
