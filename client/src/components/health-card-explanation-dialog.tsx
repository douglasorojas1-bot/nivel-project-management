import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { calculateEarnedValue, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { PieChart, Clock, DollarSign, BarChart } from "lucide-react";

interface HealthCardExplanationDialogProps {
  tasks: Task[];
  projectEndDate: Date | string;
  cardType: 'status' | 'progress' | 'budget' | 'timeline' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function HealthCardExplanationDialog({ 
  tasks, 
  projectEndDate, 
  cardType, 
  open, 
  onOpenChange 
}: HealthCardExplanationDialogProps) {
  const metrics = calculateEarnedValue(tasks);
  const status = getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex);
  const daysRemaining = getDaysRemaining(projectEndDate);
  
  const overallProgress = tasks.length > 0 
    ? Math.round(tasks.reduce((sum, task) => sum + (task.progressPercent ?? 0), 0) / tasks.length)
    : 0;

  const totalBudgetUsed = (metrics.actualCost / metrics.plannedValue) * 100;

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
          title: "Budget Usage",
          icon: <DollarSign className="h-5 w-5" />,
          value: `${totalBudgetUsed.toFixed(1)}%`,
          description: "Percentage of planned value that has been spent",
          formula: "Actual Cost ÷ Planned Value × 100",
          color: totalBudgetUsed <= 100 ? 'green' : totalBudgetUsed <= 115 ? 'yellow' : 'red'
        };
      case 'timeline':
        return {
          title: "Days Remaining",
          icon: <Clock className="h-5 w-5" />,
          value: `${daysRemaining} days`,
          description: "Time remaining until project completion deadline",
          formula: "Project end date - current date",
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
      return "Both schedule and cost performance are good. Project is proceeding as planned.";
    } else if (spi >= 0.85 && cpi >= 0.85) {
      return "Some performance issues detected. Project needs attention but is manageable.";
    } else {
      return "Significant performance issues. Immediate action required to get project back on track.";
    }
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
                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="text-sm font-medium mb-2">Status Determination Logic:</div>
                    <div className="text-sm">{getStatusExplanation()}</div>
                  </div>
                </div>
              )}

              {cardType === 'progress' && (
                <div className="space-y-4">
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
                      <strong>Calculation:</strong> ({tasks.map(t => `${t.progressPercent}%`).join(' + ')}) ÷ {tasks.length} = {overallProgress}%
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
                    <div className="text-sm text-gray-600 mb-2">Budget Usage Calculation</div>
                    <div className="text-lg">
                      {formatCurrency(metrics.actualCost)} ÷ {formatCurrency(metrics.plannedValue)} × 100 = {totalBudgetUsed.toFixed(1)}%
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="text-sm">
                      {totalBudgetUsed <= 100 
                        ? "Budget usage is within planned limits" 
                        : `Budget is ${(totalBudgetUsed - 100).toFixed(1)}% over planned spending`}
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'timeline' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-gray-600">Project End Date</div>
                      <div className="text-lg font-bold">
                        {new Date(projectEndDate).toLocaleDateString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Current Date</div>
                      <div className="text-lg font-bold">
                        {new Date().toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 p-3 bg-gray-50 rounded">
                    <div className="text-sm">
                      <strong>Time Status:</strong> {
                        daysRemaining > 30 ? "Plenty of time remaining" :
                        daysRemaining > 7 ? "Time is getting tight, monitor closely" :
                        daysRemaining > 0 ? "Critical - very little time left" :
                        "Project is overdue"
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