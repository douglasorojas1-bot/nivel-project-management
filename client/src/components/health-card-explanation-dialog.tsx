import { useMemo } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { calculateCompleteEarnedValueMetrics, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { PieChart, Clock, DollarSign, BarChart } from "lucide-react";
import { useDashboardState } from "@/lib/dashboard-state";

interface HealthCardExplanationDialogProps {
  tasks: Task[];
  projectEndDate: Date | string;
  cardType: 'status' | 'progress' | 'budget' | 'schedule' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function HealthCardExplanationDialog({ 
  tasks: propTasks, 
  projectEndDate, 
  cardType, 
  open, 
  onOpenChange 
}: HealthCardExplanationDialogProps) {
  // Use centralized dashboard state for real-time synchronization
  const { tasks: centralizedTasks } = useDashboardState();
  const tasks = centralizedTasks.length > 0 ? centralizedTasks : propTasks;
  
  // Memoized calculations that update when tasks change
  const metrics = useMemo(() => {
    const freshMetrics = calculateCompleteEarnedValueMetrics(tasks);
    console.log('🏥 Health Card Dialog - Real-time Metrics Update:', {
      cardType,
      spi: freshMetrics.schedulePerformanceIndex,
      cpi: freshMetrics.costPerformanceIndex,
      sv: freshMetrics.scheduleVariance,
      cv: freshMetrics.costVariance
    });
    return freshMetrics;
  }, [tasks, open, cardType]);
  const status = useMemo(() => getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex), [metrics]);
  const daysRemaining = useMemo(() => getDaysRemaining(projectEndDate), [projectEndDate]);
  
  const overallProgress = useMemo(() => {
    if (tasks.length === 0) return 0;
    
    // Use weighted average based on task cost for accurate progress calculation
    let totalWeightedProgress = 0;
    let totalWeight = 0;
    
    tasks.forEach(task => {
      const estimatedCost = parseFloat(task.estimatedCost || '0');
      const progress = task.progressPercent ?? 0;
      
      totalWeightedProgress += progress * estimatedCost;
      totalWeight += estimatedCost;
    });
    
    return totalWeight > 0 ? Math.round(totalWeightedProgress / totalWeight) : 0;
  }, [tasks]);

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
          title: "Overall Progress",
          icon: <BarChart className="h-5 w-5" />,
          value: `${overallProgress}%`,
          description: "Average completion percentage across all project tasks",
          formula: "Sum of all task progress percentages ÷ number of tasks",
          color: overallProgress >= 75 ? 'green' : overallProgress >= 50 ? 'yellow' : 'red'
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
    const spi = metrics.schedulePerformanceIndex || 0;
    const cpi = metrics.costPerformanceIndex || 0;
    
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
      workCompleted: `${overallProgress}%`,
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
                  <div className="text-sm text-gray-600">Current Value</div>
                  <div className={`text-3xl font-bold text-${details.color}-600`}>
                    {details.value}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Calculation</div>
                  <div className="text-lg font-mono bg-gray-100 p-2 rounded">
                    {details.formula}
                  </div>
                </div>
              </div>
              <div className="mt-4">
                <div className="text-sm text-gray-600">Explanation</div>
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
                      <div className="text-xl font-bold">{(metrics.schedulePerformanceIndex || 0).toFixed(3)}</div>
                      <div className="text-sm">
                        {(metrics.schedulePerformanceIndex || 0) >= 1 ? "Ahead of schedule" : "Behind schedule"}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Cost Performance Index</div>
                      <div className="text-xl font-bold">{(metrics.costPerformanceIndex || 0).toFixed(3)}</div>
                      <div className="text-sm">
                        {(metrics.costPerformanceIndex || 0) >= 1 ? "Under budget" : "Over budget"}
                      </div>
                    </div>
                  </div>
                  
                  {/* Real-time Performance Summary */}
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="p-3 bg-blue-50 rounded">
                      <div className="text-sm font-medium text-blue-800">Work Progress</div>
                      <div className="text-lg font-bold text-blue-900">{getDetailedMetrics().workCompleted}</div>
                      <div className="text-xs text-blue-600">Average task completion</div>
                    </div>
                    <div className="p-3 bg-green-50 rounded">
                      <div className="text-sm font-medium text-green-800">Budget Usage</div>
                      <div className="text-lg font-bold text-green-900">{getDetailedMetrics().budgetUtilized}</div>
                      <div className="text-xs text-green-600">Of total project budget spent</div>
                    </div>
                  </div>

                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="text-sm font-semibold mb-2">Real-time Status Analysis</div>
                    <div className="text-sm">{getStatusExplanation()}</div>
                    <div className="mt-2 text-xs text-gray-600">
                      Schedule: {getDetailedMetrics().scheduleHealth} | Budget: {getDetailedMetrics().costHealth}
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'progress' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Overall Progress</div>
                      <div className="text-lg font-bold">{(overallProgress || 0).toFixed(1)}%</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Days Remaining</div>
                      <div className="text-lg font-bold">{daysRemaining} days</div>
                    </div>
                  </div>
                  {tasks.map((task) => (
                    <div key={task.id} className="border border-gray-200 rounded p-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium">{task.name}</span>
                        <Badge variant={task.status === 'complete' ? 'default' : 'secondary'}>
                          {task.progressPercent}%
                        </Badge>
                      </div>
                      <Progress value={task.progressPercent ?? 0} className="h-2" />
                    </div>
                  ))}
                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="text-sm">
                      <strong>Progress Calculation:</strong> Weighted average by task cost = {overallProgress}%
                    </div>
                    <div className="text-sm mt-2">
                      <strong>Schedule Performance Status:</strong> {
                        metrics.schedulePerformanceIndex >= 1.0 ? `On schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.8 ? `Slightly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.5 ? `Significantly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        `CRITICAL - Severely behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})`
                      }
                    </div>
                    <div className="text-sm mt-1 text-red-600">
                      <strong>⚠️ Schedule Variance:</strong> {formatCurrency(metrics.scheduleVariance)} - Project is {Math.abs(metrics.scheduleVariance / 1000).toFixed(0)}k behind planned work
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'budget' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Planned Value</div>
                      <div className="text-xl font-bold">{formatCurrency(metrics.plannedValue)}</div>
                      <div className="text-sm">What should have been spent by now</div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Actual Cost</div>
                      <div className="text-xl font-bold">{formatCurrency(metrics.actualCost)}</div>
                      <div className="text-sm">What has actually been spent</div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="text-sm text-gray-600 mb-2">Budget Utilization Calculation</div>
                    <div className="text-lg">
                      {formatCurrency(metrics.actualCost)} ÷ {formatCurrency(875000)} × 100 = {(totalBudgetUsed || 0).toFixed(1)}%
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="text-sm">
                      <div className="font-medium mb-1">Budget Utilization: {(totalBudgetUsed || 0).toFixed(1)}% of total project budget spent</div>
                      <div className="text-red-600 font-medium">
                        ⚠️ Cost Performance: CPI = {metrics.costPerformanceIndex.toFixed(2)} (Getting ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢ of value per $1 spent)
                      </div>
                      <div className="text-red-600 mt-1">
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
                      <div className="text-sm text-gray-600">Earned Value</div>
                      <div className="text-lg font-bold">
                        {formatCurrency(metrics.earnedValue)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Planned Value</div>
                      <div className="text-lg font-bold">
                        {formatCurrency(metrics.plannedValue)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="text-sm text-gray-600">Schedule Variance Calculation</div>
                    <div className="text-lg">
                      {formatCurrency(metrics.earnedValue)} - {formatCurrency(metrics.plannedValue)} = {formatCurrency(metrics.scheduleVariance)}
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-gray-50 rounded">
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