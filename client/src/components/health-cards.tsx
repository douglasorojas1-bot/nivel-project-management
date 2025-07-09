import { useState, useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, DollarSign, PieChart, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { calculateCompleteEarnedValueMetrics, calculateEarnedValueWithTrends, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { HealthCardExplanationDialog } from "@/components/health-card-explanation-dialog";
import { TrendIndicator } from "@/components/trend-indicator";
import { useDashboardState } from "@/lib/dashboard-state";

interface HealthCardsProps {
  tasks: Task[];
  projectEndDate: Date | string;
  totalProjectBudget?: number;
}

export function HealthCards({ tasks: propTasks, projectEndDate, totalProjectBudget }: HealthCardsProps) {
  const [selectedCard, setSelectedCard] = useState<'status' | 'progress' | 'budget' | 'schedule' | null>(null);
  
  // Use centralized dashboard state for real-time synchronization
  const { tasks: centralizedTasks } = useDashboardState();
  const tasks = centralizedTasks.length > 0 ? centralizedTasks : propTasks;
  
  // Memoized calculations that update when tasks change
  const metrics = useMemo(() => calculateCompleteEarnedValueMetrics(tasks), [tasks]);
  const metricsWithTrends = useMemo(() => calculateEarnedValueWithTrends(tasks, 1), [tasks]);
  const status = useMemo(() => getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex), [metrics]);
  const daysRemaining = useMemo(() => getDaysRemaining(projectEndDate), [projectEndDate]);
  
  const overallProgress = useMemo(() => {
    if (tasks.length === 0) return 0;
    
    // Use weighted average based on task cost for more accurate progress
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

  // Calculate correct budget usage: actualCost / totalProjectBudget * 100
  const budgetUsage = useMemo(() => {
    // Always use actual project budget ($875,000), not task sum
    const actualProjectBudget = totalProjectBudget || 875000;
    return Math.round((metrics.actualCost / actualProjectBudget) * 100);
  }, [metrics.actualCost, totalProjectBudget]);

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'on-track':
        return { 
          icon: <CheckCircle2 className="w-4 h-4 text-green-500" />, 
          text: 'On Track' 
        };
      case 'at-risk':
        return { 
          icon: <AlertTriangle className="w-4 h-4 text-yellow-500" />, 
          text: 'At Risk' 
        };
      case 'critical':
        return { 
          icon: <XCircle className="w-4 h-4 text-red-500" />, 
          text: 'Critical' 
        };
      default:
        return { 
          icon: <Clock className="w-4 h-4 text-gray-500" />, 
          text: 'Unknown' 
        };
    }
  };

  const statusInfo = getStatusInfo(status);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* Overall Progress - MOVED TO FAR LEFT for PM priority (Western reading order) */}
      <Card className="cursor-pointer hover:shadow-lg dark:hover:shadow-lg dark:shadow-gray-800 transition-all duration-300 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700" onClick={() => setSelectedCard('progress')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <PieChart className="h-6 w-6 text-blue-500 dark:text-blue-400" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-444 dark:text-gray-300 truncate">Overall Progress</span>
                  <div aria-live="polite" aria-label="Overall Progress trend indicator">
                    <TrendIndicator 
                      trend={metricsWithTrends.trends.overallProgress} 
                      size="sm"
                      formatValue={(value) => `${value.toFixed(1)}%`}
                    />
                  </div>
                </dt>
                <dd className="text-lg font-data text-gray-900 dark:text-gray-100">{overallProgress}%</dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Overall Status - Enhanced with real-time metrics */}
      <Card className="cursor-pointer hover:shadow-lg dark:hover:shadow-lg dark:shadow-gray-800 transition-all duration-300 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700" onClick={() => setSelectedCard('status')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              {statusInfo.icon}
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-444 dark:text-gray-300 truncate">Project Status</span>
                  <div className="text-xs text-gray-444 dark:text-gray-400">
                    SPI: {(metrics.schedulePerformanceIndex || 0).toFixed(2)} | CPI: {(metrics.costPerformanceIndex || 0).toFixed(2)}
                  </div>
                </dt>
                <dd className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-gray-900 dark:text-gray-100">{statusInfo.text}</span>
                  <div aria-live="polite" aria-label="Project Status trend indicator">
                    <TrendIndicator 
                      trend={metricsWithTrends.trends.overallProgress} 
                      size="sm"
                      showValue={false}
                    />
                  </div>
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule Variance */}
      <Card className="cursor-pointer hover:shadow-lg dark:hover:shadow-lg dark:shadow-gray-800 transition-all duration-300 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700" onClick={() => setSelectedCard('schedule')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Clock className={`h-6 w-6 ${metrics.scheduleVariance < 0 ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400'}`} />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-444 dark:text-gray-300 truncate">Schedule Variance</span>
                  <div className="text-xs text-gray-400 dark:text-gray-500" aria-live="polite" aria-label="Schedule Performance Index">
                    SPI: {(metrics.schedulePerformanceIndex || 0).toFixed(2)}
                  </div>
                </dt>
                <dd className={`text-lg font-semibold ${metrics.scheduleVariance < 0 ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400'}`}>
                  {formatCurrency(metrics.scheduleVariance)}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Budget Usage */}
      <Card className="cursor-pointer hover:shadow-lg dark:hover:shadow-lg dark:shadow-gray-800 transition-all duration-300 bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700" onClick={() => setSelectedCard('budget')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DollarSign className={`h-6 w-6 ${metrics.costVariance < 0 ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400'}`} />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-444 dark:text-gray-300 truncate">Cost Variance</span>
                  <div className="text-xs text-gray-400 dark:text-gray-500" aria-live="polite" aria-label="Cost Performance Index">
                    CPI: {(metrics.costPerformanceIndex || 0).toFixed(2)}
                  </div>
                </dt>
                <dd className={`text-lg font-semibold ${metrics.costVariance < 0 ? 'text-red-500 dark:text-red-400' : 'text-green-500 dark:text-green-400'}`}>
                  {formatCurrency(metrics.costVariance)}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      <HealthCardExplanationDialog 
        tasks={tasks}
        projectEndDate={projectEndDate}
        cardType={selectedCard}
        open={selectedCard !== null}
        onOpenChange={(open) => !open && setSelectedCard(null)}
      />
    </div>
  );
}
