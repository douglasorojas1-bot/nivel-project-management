import { useMemo, useEffect, useState } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining, formatDate } from "@/lib/date-utils";
import { calculateTaskStatus } from "@/lib/task-status";
import { PieChart, Clock, DollarSign, BarChart, BarChart3 } from "lucide-react";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { getUnifiedRiskLevel } from "@/lib/risk";
import { calculateScheduleOutlook } from "@/lib/schedule-outlook";
import {
  describeSchedulePerformance,
  explainSchedulePerformance,
} from "@/lib/earned-value-performance";

interface HealthCardExplanationDialogProps {
  projectId: number;
  cardType: 'status' | 'progress' | 'budget' | 'schedule' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function HealthCardExplanationDialog({ 
  projectId,
  cardType, 
  open, 
  onOpenChange 
}: HealthCardExplanationDialogProps) {
  // UNIFIED DATA MANAGEMENT - Single Source of Truth
  const { tasks, project, earnedValueMetrics, currentApprovedBudget, timelineProgress } = useUnifiedProjectData(projectId);
  const budgetBaselineValue =
    typeof currentApprovedBudget === "number" && Number.isFinite(currentApprovedBudget)
      ? currentApprovedBudget
      : 0;
  const hasBudgetBaseline = budgetBaselineValue > 0;
  const projectStartDate = project?.startDate || new Date();
  const projectEndDate = project?.endDate || new Date();
  
  // CRITICAL: Use unified metrics only - ensure synchronization
  const metrics = earnedValueMetrics || { 
    schedulePerformanceIndex: 0, 
    schedulePerformanceState: "computed",
    costPerformanceIndex: 0, 
    earnedValue: 0, 
    actualCost: 0,
    scheduleVariance: 0,
    costVariance: 0,
    plannedValue: 0
  };
  const schedulePerformanceState = (metrics as any).schedulePerformanceState as
    | "computed"
    | "on_plan_prestart"
    | "ahead_prestart"
    | undefined;
  const schedulePerformanceDisplay = describeSchedulePerformance(
    metrics.schedulePerformanceIndex || 1,
    schedulePerformanceState,
  );
  const schedulePerformanceExplanation = explainSchedulePerformance(
    metrics.schedulePerformanceIndex || 1,
    schedulePerformanceState,
  );
  
  // Performance optimization: avoid logging on every render
  // Only log in development when dialog opens
  useEffect(() => {
    if (open && process.env.NODE_ENV === 'development') {
      console.log('🏥 Health Card Dialog - Opening with:', {
        cardType,
        spi: metrics.schedulePerformanceIndex,
        cpi: metrics.costPerformanceIndex,
        sv: metrics.scheduleVariance,
        cv: metrics.costVariance
      });
    }
  }, [open, cardType]);
  const status = useMemo(() => getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex), [metrics]);
  const daysRemaining = useMemo(() => getDaysRemaining(projectEndDate.toString()), [projectEndDate]);
  
  // Calculate industry-standard Percent Complete using EV/Budget (cost-weighted)
  // Use CO-adjusted budget (Current Approved Budget) for accurate calculations
  const percentComplete = useMemo(() => {
    return budgetBaselineValue > 0 ? Math.round((metrics.earnedValue / budgetBaselineValue) * 100) : 0;
  }, [metrics.earnedValue, budgetBaselineValue]);

  // Plan-today baseline: PV / BAC * 100; no fallback if missing
  const planTodayPercent =
    budgetBaselineValue > 0 && metrics.plannedValue > 0
      ? Math.round((metrics.plannedValue / budgetBaselineValue) * 100)
      : null;

  const totalBudgetUsed = useMemo(() => {
    // Calculate budget utilization against CO-adjusted budget
    return budgetBaselineValue > 0 ? (metrics.actualCost / budgetBaselineValue) * 100 : 0;
  }, [metrics.actualCost, budgetBaselineValue]);
  const scheduleOutlook = useMemo(
    () => calculateScheduleOutlook(projectStartDate, projectEndDate, metrics.schedulePerformanceIndex),
    [projectStartDate, projectEndDate, metrics.schedulePerformanceIndex]
  );
  const baselineFinishDate = useMemo(() => {
    if (!projectEndDate) return null;
    const normalized = projectEndDate instanceof Date ? new Date(projectEndDate.getTime()) : new Date(projectEndDate);
    return Number.isNaN(normalized.getTime()) ? null : normalized;
  }, [projectEndDate]);
  const baselineFinishText = baselineFinishDate ? formatDate(baselineFinishDate, "long") : null;
  const projectedFinishText = scheduleOutlook.projectedFinishDate ? formatDate(scheduleOutlook.projectedFinishDate, "long") : null;
  const todayText = formatDate(new Date(), "long");
  const baselineRunwaySummary = useMemo(() => {
    const baselineDays = scheduleOutlook.baselineDays;
    if (baselineDays === null) {
      return "Baseline finish date needed";
    }
    const absDays = Math.abs(baselineDays);
    const unit = absDays === 1 ? "day" : "days";
    return baselineDays >= 0
      ? `${absDays} ${unit} until the baseline finish`
      : `${absDays} ${unit} past the baseline finish`;
  }, [scheduleOutlook.baselineDays]);

  const getCardDetails = () => {
    switch (cardType) {
      case 'status': {
        const r = getUnifiedRiskLevel(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex);
        return {
          title: "Risk Level",
          icon: <PieChart className="h-5 w-5" />,
          value: r.level,
          description: "SPI & CPI Analysis - Combined performance assessment",
          formula: "Risk = Combined SPI and CPI performance thresholds",
          color: r.level === 'CRITICAL' ? 'red' : r.level === 'LOW' ? 'green' : 'yellow'
        };
      }
      case 'progress': {
        const totalBudget = budgetBaselineValue;
        return {
          title: "Project Progress",
          icon: <BarChart className="h-5 w-5" />,
          value: (() => {
            // IMPROVED LOGIC: Consider both progress AND schedule performance
            const earnedValue = metrics?.earnedValue || 0;
            const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
            
            // Calculate schedule performance indicators
            const spi = Number.isFinite(metrics?.schedulePerformanceIndex) ? metrics.schedulePerformanceIndex : 0;
            const currentDate = new Date();
            const overdueTasks = tasks?.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length || 0;
            
            // Calculate average task completion
            const avgTaskProgress = tasks?.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            
            // INTELLIGENT STATUS DETERMINATION
            if (overdueTasks > 2 && spi < 0.8) {
              return 'At Risk';
            } else if (overdueTasks > 0 && spi < 0.9) {
              return 'Behind Schedule';
            } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
              return 'On Track';
            } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
              return 'Making Progress';
            } else {
              return 'Early Stage';
            }
          })(),
          description: (() => {
            const earnedValue = metrics?.earnedValue || 0;
            const spi = Number.isFinite(metrics?.schedulePerformanceIndex) ? metrics.schedulePerformanceIndex : 0;
            const currentDate = new Date();
            const overdueTasks = tasks?.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length || 0;
            const avgTaskProgress = tasks?.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            
            if (overdueTasks > 2 && spi < 0.8) {
              return `${percentComplete}% - ${overdueTasks} overdue activities, SPI: ${spi.toFixed(2)}`;
            } else if (overdueTasks > 0 && spi < 0.9) {
              return `${percentComplete}% - ${overdueTasks} overdue ${overdueTasks > 1 ? 'activities' : 'activity'}, declining performance`;
            } else if (avgTaskProgress >= 75 || (totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0) >= 60) {
              return `${percentComplete}% - ${avgTaskProgress.toFixed(0)}% avg activity completion`;
            } else if (avgTaskProgress >= 25 || (totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0) >= 15) {
              return `${percentComplete}% - ${avgTaskProgress.toFixed(0)}% activities in progress`;
            } else {
              return `${percentComplete}% - Work completed to date`;
            }
          })(),
          formula: "Progress = (Earned Value ÷ Total Budget) × 100%",
          color: (() => {
            const earnedValue = metrics?.earnedValue || 0;
            const spi = Number.isFinite(metrics?.schedulePerformanceIndex) ? metrics.schedulePerformanceIndex : 0;
            const currentDate = new Date();
            const overdueTasks = tasks?.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length || 0;
            const avgTaskProgress = tasks?.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
            
            if (overdueTasks > 2 && spi < 0.8) {
              return 'red'; // At Risk
            } else if (overdueTasks > 0 && spi < 0.9) {
              return 'orange'; // Behind Schedule  
            } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
              return 'green'; // On Track
            } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
              return 'yellow'; // Making Progress
            } else {
              return 'blue'; // Early Stage
            }
          })()
        };
      }
      case 'budget':
        return {
          title: "Cost Performance",
          icon: <DollarSign className="h-5 w-5" />,
          value: (metrics.costPerformanceIndex >= 0.95 ? 'On Budget' :
                 metrics.costPerformanceIndex >= 0.8 ? 'Over Budget' : 'Critical Overrun'),
          description: `CPI: ${metrics.costPerformanceIndex.toFixed(2)} - ${
            (metrics.costVariance || 0) > 0 ? `$${Math.round(Math.abs(metrics.costVariance || 0)).toLocaleString()} under` : 
            (metrics.costVariance || 0) < 0 ? `$${Math.round(Math.abs(metrics.costVariance || 0)).toLocaleString()} over` : 'on budget'
          }`,
          formula: "CPI = Earned Value ÷ Actual Cost",
          color: metrics.costPerformanceIndex >= 0.95 ? 'green' : metrics.costPerformanceIndex >= 0.8 ? 'yellow' : 'red'
        };
      case 'schedule': {
        const baselineDays = scheduleOutlook.baselineDays;
        const absDays = baselineDays !== null ? Math.abs(baselineDays) : null;
        const unit = absDays === 1 ? 'day' : 'days';
        const baselineValue =
          baselineDays === null
            ? 'Baseline finish date needed'
            : baselineDays >= 0
              ? `${absDays} ${unit} until the baseline finish`
              : `${absDays} ${unit} past the baseline finish`;
        const baselineLabel = baselineFinishText ? `Baseline finish ${baselineFinishText}` : null;
        const forecastLabel = projectedFinishText ? `Finish forecast ${projectedFinishText}` : null;
        return {
          title: "Timeline outlook",
          icon: <Clock className="h-5 w-5" />,
          value: baselineValue,
          description: baselineLabel
            ? [baselineLabel, forecastLabel].filter(Boolean).join(" • ")
            : "Set a baseline finish date to see this runway.",
          formula: "Baseline runway = Baseline finish date − Today",
          color: baselineDays === null ? 'yellow' : baselineDays >= 0 ? 'green' : 'red'
        };
      }
      default:
        return null;
    }
  };

  const getStatusExplanation = () => {
    const spi = metrics.schedulePerformanceIndex;
    const cpi = metrics.costPerformanceIndex;
    
    if (spi >= 0.95 && cpi >= 0.95) {
      return "Both schedule and cost performance are excellent. Project is proceeding as planned with efficient resource utilization.";
    } else if (spi >= 0.85 && cpi >= 0.85) {
      return "Some performance issues detected. Project needs attention but is manageable with corrective actions.";
    } else {
      return "Significant performance issues detected. Immediate action required to get project back on track and prevent further delays or cost overruns.";
    }
  };

  const getDetailedMetrics = () => {
    return {
      scheduleHealth:
        schedulePerformanceState === 'ahead_prestart'
          ? 'Ahead pre-start'
          : schedulePerformanceState === 'on_plan_prestart'
            ? 'Pre-start baseline'
            : metrics.schedulePerformanceIndex >= 1
              ? 'Ahead'
              : metrics.schedulePerformanceIndex >= 0.9
                ? 'On Track'
                : 'Behind',
      costHealth: metrics.costPerformanceIndex >= 1 ? 'Under Budget' : metrics.costPerformanceIndex >= 0.9 ? 'On Budget' : 'Over Budget',
      workCompleted: `${percentComplete}%`,
      budgetUtilized: `${totalBudgetUsed.toFixed(1)}%`
    };
  };

  // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS
  // Pagination for optional task list
  const [showTasks, setShowTasks] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const pagedTasks = useMemo(() => {
    const start = (page - 1) * pageSize;
    return tasks.slice(start, start + pageSize);
  }, [tasks, page]);

  const details = getCardDetails();
  if (!details) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {details.icon}
            {details.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Stacked Card Layout: Current Value → What This Means → Calculation Method */}
          <div className="grid grid-cols-1 gap-4">
            {/* Current Value */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <h4 className="font-medium text-foreground mb-2">Current Value</h4>
                <div className={`text-3xl font-bold text-${details.color}-600 mb-2`}>
                  {details.value}
                </div>
                <div className="text-sm text-gray-600">
                  {details.title} status for this project
                </div>
              </CardContent>
            </Card>

            {/* Calculation Method */}
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium text-foreground mb-2">Calculation Method</h4>
                <div className="text-sm text-gray-600">
                  <p className="mb-2">Formula: {details.formula}</p>
                  <p className="mb-2">Real-time calculation based on current project data</p>
                  <p>Industry-standard project management metric for performance tracking</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Breakdown */}
                      <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Detailed Calculation Breakdown
              </h3>
                              {cardType === 'status' && (
                <div className="space-y-3">
                  <div className="text-sm text-foreground">
                    <strong>Risk Assessment Formula:</strong> Combined Performance Index
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-gray-300 rounded p-3">
                    <h4 className="font-medium text-foreground mb-2">Step 1: Current Performance Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>Schedule:</strong> {schedulePerformanceDisplay}</div>
                        <div><strong>CPI (Cost):</strong> {metrics.costPerformanceIndex?.toFixed(3) || '0.000'}</div>
                        <div><strong>Schedule Efficiency:</strong> {(metrics.schedulePerformanceIndex * 100)?.toFixed(1) || '0'}%</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>Cost Efficiency:</strong> {(metrics.costPerformanceIndex * 100)?.toFixed(1) || '0'}%</div>
                        <div><strong>Combined Index:</strong> {((metrics.schedulePerformanceIndex + metrics.costPerformanceIndex) / 2)?.toFixed(3) || '0.000'}</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Risk Level Calculation */}
                  <div className="bg-white border border-gray-300 rounded p-3">
                    <h4 className="font-medium text-foreground mb-2">Step 2: Risk Level Assessment</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> Risk Level = Combined Performance Thresholds</div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-red-50 border border-red-200 p-3 rounded-lg">
                          <strong>CRITICAL:</strong> Combined Index &lt; 0.80<br/>
                          <span className="text-red-600">Immediate intervention required</span>
                        </div>
                        <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                          <strong>HIGH:</strong> 0.80 - 0.90<br/>
                          <span className="text-orange-600">Attention required</span>
                        </div>
                        <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                          <strong>MEDIUM:</strong> 0.90 - 0.95<br/>
                          <span className="text-yellow-600">Monitor closely</span>
                        </div>
                        <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                          <strong>LOW:</strong> &gt; 0.95<br/>
                          <span className="text-green-600">Excellent performance</span>
                        </div>
                      </div>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 font-mono text-sm font-bold text-blue-900">
                        Current Combined Index: {((metrics.schedulePerformanceIndex + metrics.costPerformanceIndex) / 2)?.toFixed(3) || '0.000'} = {typeof details.value === 'string' ? details.value.toUpperCase() : 'UNKNOWN'} RISK
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Performance Analysis */}
                  <div className="bg-white border border-gray-300 rounded p-3">
                    <h4 className="font-medium text-foreground mb-2">Step 3: Performance Analysis</h4>
                    <div className="text-sm space-y-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <div><strong>Work Progress:</strong> {getDetailedMetrics().workCompleted}</div>
                          <div><strong>Budget Usage:</strong> {getDetailedMetrics().budgetUtilized}</div>
                        </div>
                        <div>
                          <div><strong>Schedule Health:</strong> {getDetailedMetrics().scheduleHealth}</div>
                          <div><strong>Cost Health:</strong> {getDetailedMetrics().costHealth}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interpretation moved up under Current Value (removed here) */}
                </div>
              )}

              {cardType === 'progress' && (
                <div className="space-y-3">
                  <div className="text-sm text-purple-800">
                    <strong>Progress Formula:</strong> Earned Value ÷ Total Budget
                  </div>
                  
                  {/* Step 1: Current Progress Values */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 1: Current Progress Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>EV (Earned Value):</strong> {formatCurrency(metrics.earnedValue)}</div>
                        <div><strong>Total Budget:</strong> {formatCurrency(budgetBaselineValue)}</div>
                        <div><strong>Percent Complete:</strong> {percentComplete}%</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>Days Remaining:</strong> {daysRemaining} days</div>
                        <div><strong>Activities Completed:</strong> {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length}/{tasks.length}</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 1b: Plan Today (PV/BAC) */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 1b: Plan today</h4>
                    <div className="text-xs space-y-1">
                      {planTodayPercent !== null ? (
                        <>
                          <div><strong>Plan today (PV/BAC):</strong> {planTodayPercent}%</div>
                          <div className="text-gray-700">
                            Computed from planned value and budget: (PV ÷ BAC) × 100.
                          </div>
                          <div className="text-gray-700 font-mono">
                            Plan today = {formatCurrency(metrics.plannedValue)} ÷ {formatCurrency(budgetBaselineValue)} × 100 = {planTodayPercent}%
                          </div>
                        </>
                      ) : (
                        <div className="text-gray-700">Plan today data pending (need PV and BAC).</div>
                      )}
                    </div>
                  </div>

                  {/* Step 2: Progress Calculation */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 2: Progress Calculation</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> Progress = EV ÷ Total Budget × 100</div>
                      <div className="font-mono text-xs text-purple-700">
                        Progress = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(budgetBaselineValue)} × 100
                      </div>
                      <div className="bg-purple-200 p-2 rounded font-mono text-xs font-bold text-purple-800">
                        Progress = {percentComplete}%
                      </div>
                      <div className="text-gray-700">
                        Compare to plan today {planTodayPercent !== null ? `${planTodayPercent}% (PV/BAC)` : "data pending"} to see if you are ahead/behind.
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Task Status Analysis */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 3: Activity Status Analysis</h4>
                  <div className="text-xs space-y-4">
                      {/* Status Overview Cards */}
                      <div className="grid grid-cols-4 gap-2">
                        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-green-500 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-green-700 font-medium">Completed</div>
                          <div className="text-lg font-bold text-green-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length}</div>
                        </div>
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-blue-500 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-blue-700 font-medium">In Progress</div>
                          <div className="text-lg font-bold text-blue-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active').length}</div>
                        </div>
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-orange-500 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-orange-700 font-medium">At Risk</div>
                          <div className="text-lg font-bold text-orange-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length}</div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-gray-400 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-gray-700 font-medium">Scheduled</div>
                          <div className="text-lg font-bold text-foreground">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'scheduled').length}</div>
                        </div>
                      </div>

                      {/* Progress Overview */}
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-sm font-medium text-gray-700">Overall Activity Progress</span>
                          <span className="text-sm font-bold text-foreground">
                            {Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length / tasks.length) * 100)}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                          <div 
                            className="bg-green-500 h-2 rounded-full transition-all duration-300" 
                            style={{
                              width: `${Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length / tasks.length) * 100)}%`
                            }}
                          ></div>
                        </div>
                        <div className="text-xs text-gray-600">
                          {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length} of {tasks.length} activities completed
                        </div>
                      </div>

                      {/* Task Details Preview */}
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-sm font-medium text-gray-700">Activity Details</span>
                          <span className="text-xs text-gray-500">
                            {tasks.length <= 10 ? `All ${tasks.length} activities` : `Top 10 of ${tasks.length} activities`}
                          </span>
                        </div>
                        <div className={`space-y-2 ${tasks.length > 10 ? 'max-h-64 overflow-y-auto' : ''}`}>
                          {tasks.slice(0, Math.min(10, tasks.length)).map((task) => {
                            const status = calculateTaskStatus(task, new Date());
                            const statusConfig = {
                              'complete': { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', dot: 'bg-green-500' },
                              'active': { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500' },
                              'at-risk': { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', dot: 'bg-orange-500' },
                              'scheduled': { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700', dot: 'bg-gray-400' }
                            };
                            const config = statusConfig[status] || statusConfig['scheduled'];
                            
                            return (
                              <div key={task.id} className={`${config.bg} ${config.border} border rounded-lg p-3`}>
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 ${config.dot} rounded-full`}></div>
                                    <span className="font-medium text-xs text-foreground truncate max-w-[140px]">{task.name}</span>
                                  </div>
                                  <Badge variant={status === 'complete' ? 'default' : 'secondary'} className="text-xs">
                                    {task.progressPercent || 0}%
                                  </Badge>
                                </div>
                                <div className="w-full bg-white/70 rounded-full h-1.5">
                                  <div 
                                    className={`${config.dot.replace('bg-', 'bg-')} h-1.5 rounded-full transition-all duration-300`}
                                    style={{ width: `${Math.max(2, task.progressPercent || 0)}%` }}
                                  ></div>
                                </div>
                              </div>
                            );
                          })}
                          {tasks.length > 10 && (
                            <div className="text-center">
                              <button 
                                className="text-xs text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-300 rounded-lg p-3 transition-colors duration-200 w-full font-medium cursor-pointer"
                                onClick={() => {
                                  // Future implementation: expand to show all activities
                                  console.log('Show all activities clicked - feature coming soon');
                                }}
                              >
                                +{tasks.length - 10} more activities in project
                                <div className="text-xs text-blue-500 mt-1">Click to view all activities</div>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      {/* Optional paginated task list for performance */}
                      <div className="mt-3">
                        <button onClick={() => setShowTasks(!showTasks)} className="text-purple-700 underline">
                          {showTasks ? 'Hide' : 'Show'} activities (paged)
                        </button>
                        {showTasks && (
                          <div className="mt-2 border rounded">
                            {pagedTasks.map((t) => (
                              <div key={t.id} className="flex items-center justify-between px-2 py-1 border-b last:border-b-0">
                                <span className="truncate max-w-[60%]" title={t.name}>{t.name}</span>
                                <span className="text-gray-500">{(t.progressPercent ?? 0)}%</span>
                              </div>
                            ))}
                            <div className="flex items-center justify-between p-2">
                              <button disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2 py-1 border rounded disabled:opacity-50">Prev</button>
                              <span className="text-gray-600">Page {page}</span>
                              <button disabled={page * pageSize >= tasks.length} onClick={() => setPage((p) => p + 1)} className="px-2 py-1 border rounded disabled:opacity-50">Next</button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Interpretation moved to top-level "What This Means" card */}
                </div>
              )}

              {cardType === 'budget' && (
                <div className="space-y-3">
                  <div className="text-sm text-teal-800">
                    <strong>Cost Formula:</strong> Earned Value ÷ Actual Cost
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 1: Current Cost Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>EV (Earned Value):</strong> {formatCurrency(metrics.earnedValue)}</div>
                        <div><strong>AC (Actual Cost):</strong> {formatCurrency(metrics.actualCost)}</div>
                        <div><strong>Cost Variance:</strong> {formatCurrency(metrics.costVariance)}</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>CPI:</strong> {metrics.costPerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>Cost Efficiency:</strong> {(metrics.costPerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: CPI Calculation */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 2: CPI Calculation</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> CPI = EV ÷ AC</div>
                      <div className="font-mono text-xs text-teal-700">
                        CPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.actualCost)}
                      </div>
                      <div className="bg-teal-200 p-2 rounded font-mono text-xs font-bold text-teal-800">
                        CPI = {metrics.costPerformanceIndex?.toFixed(3) || '1.000'}
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Budget Analysis */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 3: Budget Analysis</h4>
                    <div className="text-xs space-y-2">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                        <div><strong>Remaining Budget:</strong> {formatCurrency(budgetBaselineValue - metrics.actualCost)}</div>
                        <div><strong>Budget Usage:</strong> {hasBudgetBaseline ? `${((metrics.actualCost / budgetBaselineValue) * 100).toFixed(1)}%` : 'Baseline not set'}</div>
                        </div>
                        <div>
                          <div><strong>Value per $1:</strong> ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢</div>
                          <div><strong>Performance Status:</strong> {metrics.costPerformanceIndex >= 1 ? 'Under Budget' : 'Over Budget'}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interpretation moved to top-level "What This Means" card */}
                </div>
              )}

              {cardType === 'schedule' && (
                <div className="space-y-4">
                  <div className="border border-blue-200 bg-blue-50 rounded-lg p-4 space-y-2">
                    <h4 className="font-medium text-blue-900">Schedule Performance</h4>
                    <p className="text-sm text-blue-800">
                      {schedulePerformanceState === "computed"
                        ? "SPI compares earned value to planned value."
                        : schedulePerformanceExplanation}
                    </p>
                    <div className="space-y-1 text-sm text-blue-900">
                      <div><strong>Schedule:</strong> {schedulePerformanceDisplay}</div>
                      <div><strong>Earned Value (EV):</strong> {formatCurrency(metrics.earnedValue)}</div>
                      <div><strong>Planned Value (PV):</strong> {formatCurrency(metrics.plannedValue)}</div>
                      <div><strong>Schedule variance (SV):</strong> {formatCurrency(metrics.scheduleVariance)}</div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
                    <h4 className="font-medium text-slate-900">Calculation</h4>
                    <p className="text-sm text-slate-700">
                      {schedulePerformanceState === "computed"
                        ? "SPI = EV ÷ PV"
                        : "Pre-start interpretation"}
                    </p>
                    {schedulePerformanceState === "computed" ? (
                      <p className="font-mono text-xs text-slate-800">
                        SPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.plannedValue)}
                      </p>
                    ) : (
                      <p className="font-mono text-xs text-slate-800">
                        {schedulePerformanceExplanation}
                      </p>
                    )}
                    <p className="bg-slate-100 p-2 rounded font-mono text-xs font-bold text-slate-900">
                      {schedulePerformanceDisplay}
                    </p>
                    <p className="text-xs text-gray-600">
                      {schedulePerformanceState === "computed"
                        ? "A SPI below 1.0 indicates schedule slippage; above 1.0 indicates ahead of plan."
                        : "SPI is held neutral for pre-start conditions; use the schedule state label for interpretation."}
                    </p>
                  </div>
                </div>
              )}
            </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}
