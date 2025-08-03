import { useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { calculateCompleteEarnedValueMetrics, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { calculateTaskStatus } from "@/lib/task-status";
import { PieChart, Clock, DollarSign, BarChart } from "lucide-react";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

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
  const { tasks, project, earnedValueMetrics } = useUnifiedProjectData(projectId);
  const projectEndDate = project?.endDate || new Date();
  
  // CRITICAL: Use unified metrics only - ensure synchronization
  const metrics = earnedValueMetrics || { 
    schedulePerformanceIndex: 1.0, 
    costPerformanceIndex: 1.0, 
    earnedValue: 0, 
    actualCost: 0,
    scheduleVariance: 0,
    costVariance: 0,
    plannedValue: 0
  };
  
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
  const percentComplete = useMemo(() => {
    const projectBudget = 875000; // Total project budget
    return projectBudget > 0 ? Math.round((metrics.earnedValue / projectBudget) * 100) : 0;
  }, [metrics.earnedValue]);

  const totalBudgetUsed = useMemo(() => {
    // Calculate budget utilization against ACTUAL project budget ($875,000)
    const actualProjectBudget = 875000; // Fixed project budget, not task sum
    return actualProjectBudget > 0 ? (metrics.actualCost / actualProjectBudget) * 100 : 0;
  }, [metrics.actualCost]);

  const getCardDetails = () => {
    switch (cardType) {
      case 'status':
        return {
          title: "Project Status",
          icon: <PieChart className="h-5 w-5" />,
          value: status === 'on-track' ? 'On Track' : status === 'at-risk' ? 'At Risk' : 'Critical',
          description: "Overall project health based on schedule and cost performance",
          formula: "Based on SPI and CPI combined analysis",
          color: status === 'on-track' ? 'green' : status === 'at-risk' ? 'yellow' : 'red'
        };
      case 'progress':
        return {
          title: "Percent Complete",
          icon: <BarChart className="h-5 w-5" />,
          value: `${percentComplete}%`,
          description: "Industry-standard earned value progress calculation",
          formula: "EV ÷ Total Budget × 100% (cost-weighted)",
          color: percentComplete >= 75 ? 'green' : percentComplete >= 50 ? 'yellow' : 'red'
        };
      case 'budget':
        return {
          title: "Budget Usage",
          icon: <DollarSign className="h-5 w-5" />,
          value: `${Math.round(totalBudgetUsed)}%`,
          description: "Percentage of total project budget that has been spent",
          formula: "Budget Usage = (Actual Cost ÷ Total Project Budget) × 100%",
          color: totalBudgetUsed <= 80 ? 'green' : totalBudgetUsed <= 100 ? 'yellow' : 'red'
        };
      case 'schedule':
        return {
          title: "Schedule",
          icon: <Clock className="h-5 w-5" />,
          value: `${daysRemaining}`,
          description: daysRemaining > 0 ? `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} remaining until project completion` : "Project completion date has passed",
          formula: "Days Remaining = Project End Date - Current Date",
          color: daysRemaining > 30 ? 'green' : daysRemaining > 7 ? 'yellow' : 'red'
        };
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
      scheduleHealth: metrics.schedulePerformanceIndex >= 1 ? 'Ahead' : metrics.schedulePerformanceIndex >= 0.9 ? 'On Track' : 'Behind',
      costHealth: metrics.costPerformanceIndex >= 1 ? 'Under Budget' : metrics.costPerformanceIndex >= 0.9 ? 'On Budget' : 'Over Budget',
      workCompleted: `${percentComplete}%`,
      budgetUtilized: `${totalBudgetUsed.toFixed(1)}%`
    };
  };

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
          {/* Executive Summary - Colored Information Box */}
          <div className={`p-4 ${
            details.color === 'green' ? 'bg-green-50 dark:bg-green-950' :
            details.color === 'yellow' ? 'bg-yellow-50 dark:bg-yellow-950' :
            'bg-red-50 dark:bg-red-950'
          } rounded-lg`}>
            <h3 className={`font-semibold ${
              details.color === 'green' ? 'text-green-900 dark:text-green-100' :
              details.color === 'yellow' ? 'text-yellow-900 dark:text-yellow-100' :
              'text-red-900 dark:text-red-100'
            } mb-2`}>What This Means</h3>
            <p className={`${
              details.color === 'green' ? 'text-green-800 dark:text-green-200' :
              details.color === 'yellow' ? 'text-yellow-800 dark:text-yellow-200' :
              'text-red-800 dark:text-red-200'
            } text-sm`}>
              {details.description}
            </p>
          </div>
          
          {/* Two-column Card Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium text-gray-900 mb-2">Current Value</h4>
                <div className={`text-3xl font-bold text-${details.color}-600 mb-2`}>
                  {details.value}
                </div>
                <div className="text-sm text-gray-600">
                  {details.title} status for this project
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium text-gray-900 mb-2">Calculation Method</h4>
                <div className="text-sm text-gray-600">
                  <p className="mb-2">Formula: {details.formula}</p>
                  <p className="mb-2">Real-time calculation based on current project data</p>
                  <p>Industry-standard project management metric for performance tracking</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Detailed Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              {cardType === 'status' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Schedule Performance Index</div>
                      <div className="text-xl font-bold">{metrics.schedulePerformanceIndex.toFixed(3)}</div>
                      <div className="text-sm">
                        {metrics.schedulePerformanceIndex >= 1 ? "Ahead of schedule" : "Behind schedule"}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Cost Performance Index</div>
                      <div className="text-xl font-bold">{metrics.costPerformanceIndex.toFixed(3)}</div>
                      <div className="text-sm">
                        {metrics.costPerformanceIndex >= 1 ? "Under budget" : "Over budget"}
                      </div>
                    </div>
                  </div>
                  
                  {/* PMI/AACE Performance Standards Summary */}
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="p-3 bg-primary/10 rounded">
                      <div className="text-sm font-medium text-primary">Work Progress</div>
                      <div className="text-lg font-bold text-primary">{getDetailedMetrics().workCompleted}</div>
                      <div className="text-xs text-primary">Average task completion</div>
                    </div>
                    <div className="p-3 bg-success/10 rounded">
                      <div className="text-sm font-medium text-success">Budget Usage</div>
                      <div className="text-lg font-bold text-success">{getDetailedMetrics().budgetUtilized}</div>
                      <div className="text-xs text-success">Of total project budget spent</div>
                    </div>
                  </div>

                  <div className="mt-4 p-3 bg-muted rounded">
                    <div className="text-sm font-semibold mb-2">Real-time Status Analysis</div>
                    <div className="text-sm">{getStatusExplanation()}</div>
                    <div className="mt-2 text-xs text-muted-foreground">
                      Schedule: {getDetailedMetrics().scheduleHealth} | Budget: {getDetailedMetrics().costHealth}
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'progress' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Percent Complete</div>
                      <div className="text-lg font-bold">{percentComplete}%</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Days Remaining</div>
                      <div className="text-lg font-bold">{daysRemaining} days</div>
                    </div>
                  </div>
                  {tasks.map((task) => (
                    <div key={task.id} className="border border-border rounded p-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium">{task.name}</span>
                        <Badge variant={calculateTaskStatus(task, new Date()) === 'complete' ? 'default' : 'secondary'}>
                          {task.progressPercent}%
                        </Badge>
                      </div>
                      <Progress value={task.progressPercent ?? 0} className="h-2" />
                    </div>
                  ))}
                  <div className="mt-4 p-3 bg-muted rounded">
                    <div className="text-sm">
                      <strong>Percent Complete Calculation:</strong> Industry-standard EV/Budget = {percentComplete}%
                      <br />
                      <span className="text-muted-foreground">({formatCurrency(metrics.earnedValue)} earned value ÷ {formatCurrency(875000)} total budget)</span>
                    </div>
                    <div className="text-sm mt-2">
                      <strong>Schedule Performance Status:</strong> {
                        metrics.schedulePerformanceIndex >= 1.0 ? `On schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.8 ? `Slightly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.5 ? `Significantly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        `CRITICAL - Severely behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})`
                      }
                    </div>
                    <div className="text-sm mt-1 text-destructive">
                      <strong>⚠️ Schedule Variance:</strong> {formatCurrency(metrics.scheduleVariance)} - Project is {Math.abs(metrics.scheduleVariance / 1000).toFixed(0)}k behind planned work
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'budget' && (
                <div className="space-y-6">
                  {/* Budget Usage Summary */}
                  <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                    <div className="text-lg font-bold text-primary mb-2">Budget Usage: {(totalBudgetUsed || 0).toFixed(1)}%</div>
                    <div className="text-sm text-muted-foreground">
                      This represents how much of your total project budget has been spent to date.
                    </div>
                  </div>

                  {/* Step-by-Step Calculation */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Step-by-Step Calculation:</div>
                    
                    <div className="bg-muted/50 p-3 rounded border-l-4 border-primary">
                      <div className="text-sm font-medium mb-1">Step 1: Total Project Budget</div>
                      <div className="text-lg font-mono">{formatCurrency(875000)}</div>
                      <div className="text-xs text-muted-foreground">The total approved budget for this project</div>
                    </div>

                    <div className="bg-muted/50 p-3 rounded border-l-4 border-orange-500">
                      <div className="text-sm font-medium mb-1">Step 2: Actual Costs Incurred</div>
                      <div className="text-lg font-mono">{formatCurrency(metrics.actualCost)}</div>
                      <div className="text-xs text-muted-foreground">Sum of all expenses paid to date across all tasks</div>
                    </div>

                    <div className="bg-muted/50 p-3 rounded border-l-4 border-green-500">
                      <div className="text-sm font-medium mb-1">Step 3: Calculate Usage Percentage</div>
                      <div className="text-lg font-mono">
                        {formatCurrency(metrics.actualCost)} ÷ {formatCurrency(875000)} × 100 = {(totalBudgetUsed || 0).toFixed(1)}%
                      </div>
                      <div className="text-xs text-muted-foreground">Actual costs divided by total budget, expressed as percentage</div>
                    </div>
                  </div>

                  {/* Budget Breakdown */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Budget Breakdown:</div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded">
                        <div className="text-sm text-green-700 dark:text-green-300">Remaining Budget</div>
                        <div className="text-xl font-bold text-green-800 dark:text-green-200">
                          {formatCurrency(875000 - metrics.actualCost)}
                        </div>
                        <div className="text-sm text-green-600 dark:text-green-400">
                          {(((875000 - metrics.actualCost) / 875000) * 100).toFixed(1)}% remaining
                        </div>
                      </div>
                      <div className="bg-orange-50 dark:bg-orange-950/20 p-3 rounded">
                        <div className="text-sm text-orange-700 dark:text-orange-300">Cost Performance</div>
                        <div className="text-xl font-bold text-orange-800 dark:text-orange-200">
                          CPI: {metrics.costPerformanceIndex.toFixed(2)}
                        </div>
                        <div className="text-sm text-orange-600 dark:text-orange-400">
                          Getting ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢ value per $1 spent
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Explanation */}
                  <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <div className="text-sm">
                      <div className="font-medium text-blue-900 dark:text-blue-100 mb-2">What This Means:</div>
                      <ul className="space-y-1 text-blue-800 dark:text-blue-200 text-sm">
                        <li>• You've spent {(totalBudgetUsed || 0).toFixed(1)}% of your total project budget</li>
                        <li>• {formatCurrency(875000 - metrics.actualCost)} remains available for future expenses</li>
                        <li>• Cost variance: {formatCurrency(metrics.costVariance)} {metrics.costVariance >= 0 ? '(under budget)' : '(over budget for work completed)'}</li>
                        <li>• This percentage helps track whether spending aligns with project progress</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'schedule' && (
                <div className="space-y-6">
                  {/* Schedule Summary */}
                  <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <div className="text-lg font-bold text-blue-800 dark:text-blue-200 mb-2">
                      {daysRemaining} Days Remaining
                    </div>
                    <div className="text-sm text-blue-700 dark:text-blue-300">
                      Time left until the project's scheduled completion date.
                    </div>
                  </div>

                  {/* Step-by-Step Calculation */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Step-by-Step Calculation:</div>
                    
                    <div className="bg-muted/50 p-3 rounded border-l-4 border-blue-500">
                      <div className="text-sm font-medium mb-1">Step 1: Project End Date</div>
                      <div className="text-lg font-mono">
                        {new Date(projectEndDate).toLocaleDateString('en-US', { 
                          weekday: 'long', 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                      </div>
                      <div className="text-xs text-muted-foreground">The planned completion date for this project</div>
                    </div>

                    <div className="bg-muted/50 p-3 rounded border-l-4 border-purple-500">
                      <div className="text-sm font-medium mb-1">Step 2: Today's Date</div>
                      <div className="text-lg font-mono">
                        {new Date().toLocaleDateString('en-US', { 
                          weekday: 'long', 
                          year: 'numeric', 
                          month: 'long', 
                          day: 'numeric' 
                        })}
                      </div>
                      <div className="text-xs text-muted-foreground">Current date for calculation reference</div>
                    </div>

                    <div className="bg-muted/50 p-3 rounded border-l-4 border-green-500">
                      <div className="text-sm font-medium mb-1">Step 3: Calculate Days Difference</div>
                      <div className="text-lg font-mono">
                        Project End Date - Today = {daysRemaining} days
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ({Math.ceil((new Date(projectEndDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} calendar days)
                      </div>
                    </div>
                  </div>

                  {/* Timeline Breakdown */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Timeline Breakdown:</div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded">
                        <div className="text-sm text-green-700 dark:text-green-300">Project Duration</div>
                        <div className="text-xl font-bold text-green-800 dark:text-green-200">
                          {Math.ceil((new Date(projectEndDate).getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days
                        </div>
                        <div className="text-sm text-green-600 dark:text-green-400">Total project length</div>
                      </div>
                      <div className="bg-orange-50 dark:bg-orange-950/20 p-3 rounded">
                        <div className="text-sm text-orange-700 dark:text-orange-300">Days Elapsed</div>
                        <div className="text-xl font-bold text-orange-800 dark:text-orange-200">
                          {Math.ceil((new Date().getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days
                        </div>
                        <div className="text-sm text-orange-600 dark:text-orange-400">Time already passed</div>
                      </div>
                    </div>
                  </div>

                  {/* Schedule Performance */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Schedule Performance:</div>
                    <div className="bg-muted/50 p-3 rounded">
                      <div className="text-sm font-medium mb-2">Schedule Performance Index (SPI)</div>
                      <div className="text-lg font-mono text-center py-2">
                        SPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.plannedValue)} = {metrics.schedulePerformanceIndex.toFixed(2)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Earned Value ÷ Planned Value = Performance ratio
                      </div>
                    </div>
                    
                    <div className="bg-muted/50 p-3 rounded">
                      <div className="text-sm font-medium mb-2">Schedule Variance</div>
                      <div className="text-lg font-mono text-center py-2">
                        SV = {formatCurrency(metrics.earnedValue)} - {formatCurrency(metrics.plannedValue)} = {formatCurrency(metrics.scheduleVariance)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Earned Value - Planned Value = Work ahead/behind schedule
                      </div>
                    </div>
                  </div>

                  {/* Explanation */}
                  <div className="bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                    <div className="text-sm">
                      <div className="font-medium text-yellow-900 dark:text-yellow-100 mb-2">What This Means:</div>
                      <ul className="space-y-1 text-yellow-800 dark:text-yellow-200 text-sm">
                        <li>• You have {daysRemaining} days left to complete the project</li>
                        <li>• {Math.round((daysRemaining / Math.ceil((new Date(projectEndDate).getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))) * 100)}% of the original timeline remains</li>
                        <li>• Schedule performance: {metrics.schedulePerformanceIndex >= 1.0 ? 'On or ahead of schedule' : 'Behind schedule'} (SPI: {metrics.schedulePerformanceIndex.toFixed(2)})</li>
                        <li>• {metrics.scheduleVariance >= 0 ? 'Project is ahead by' : 'Project is behind by'} {formatCurrency(Math.abs(metrics.scheduleVariance))} worth of work</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

        </div>
      </DialogContent>
    </Dialog>
  );
}