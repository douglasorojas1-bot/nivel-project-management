import { useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { calculateCompleteEarnedValueMetrics, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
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
  
  // Use unified metrics - no need to recalculate
  const metrics = earnedValueMetrics || calculateCompleteEarnedValueMetrics(tasks);
  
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
          title: "Cost Variance",
          icon: <DollarSign className="h-5 w-5" />,
          value: formatCurrency(metrics.costVariance),
          description: metrics.costVariance >= 0 ? "Project is under budget" : "Project is over budget",
          formula: "CV = EV - AC (Earned Value - Actual Cost)",
          color: metrics.costVariance >= 0 ? 'green' : 'red'
        };
      case 'schedule':
        return {
          title: "Schedule Variance",
          icon: <Clock className="h-5 w-5" />,
          value: formatCurrency(metrics.scheduleVariance),
          description: metrics.scheduleVariance >= 0 ? "Project is ahead of schedule" : "Project is behind schedule",
          formula: "SV = EV - PV (Earned Value - Planned Value)",
          color: metrics.scheduleVariance >= 0 ? 'green' : 'red'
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

        <div className="space-y-6">
          {/* Summary Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <div className="text-sm text-muted-foreground">Current Value</div>
                  <div className={`text-3xl font-bold text-${details.color}-600`}>
                    {details.value}
                  </div>
                </div>
                <div>
                                  <div className="text-sm text-muted-foreground">Calculation</div>
                <div className="text-lg font-mono bg-muted p-2 rounded">
                    {details.formula}
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <div className="text-sm text-muted-foreground">Explanation</div>
                <div className="text-base">{details.description}</div>
              </div>
            </CardContent>
          </Card>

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
                  
                  {/* Real-time Performance Summary */}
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
                        <Badge variant={task.status === 'complete' ? 'default' : 'secondary'}>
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
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Planned Value</div>
                      <div className="text-xl font-bold">{formatCurrency(metrics.plannedValue)}</div>
                      <div className="text-sm">What should have been spent by now</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Actual Cost</div>
                      <div className="text-xl font-bold">{formatCurrency(metrics.actualCost)}</div>
                      <div className="text-sm">What has actually been spent</div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="text-sm text-muted-foreground mb-2">Budget Utilization Calculation</div>
                    <div className="text-lg">
                      {formatCurrency(metrics.actualCost)} ÷ {formatCurrency(875000)} × 100 = {(totalBudgetUsed || 0).toFixed(1)}%
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-muted rounded">
                    <div className="text-sm">
                      <div className="font-medium mb-1">Budget Utilization: {(totalBudgetUsed || 0).toFixed(1)}% of total project budget spent</div>
                      <div className="text-destructive font-medium">
                        ⚠️ Cost Performance: CPI = {metrics.costPerformanceIndex.toFixed(2)} (Getting ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢ of value per $1 spent)
                      </div>
                      <div className="text-destructive mt-1">
                        Cost Variance: {formatCurrency(metrics.costVariance)} - Project is significantly over budget for work completed
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'schedule' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Earned Value</div>
                      <div className="text-lg font-bold">
                        {formatCurrency(metrics.earnedValue)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Planned Value</div>
                      <div className="text-lg font-bold">
                        {formatCurrency(metrics.plannedValue)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="text-sm text-muted-foreground">Schedule Variance Calculation</div>
                    <div className="text-lg">
                      {formatCurrency(metrics.earnedValue)} - {formatCurrency(metrics.plannedValue)} = {formatCurrency(metrics.scheduleVariance)}
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-muted rounded">
                    <div className="text-sm">
                      <strong>Schedule Status:</strong> {
                        metrics.scheduleVariance >= 0 
                          ? "Positive schedule variance indicates the project is ahead of schedule"
                          : "Negative schedule variance indicates the project is behind schedule"
                      }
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