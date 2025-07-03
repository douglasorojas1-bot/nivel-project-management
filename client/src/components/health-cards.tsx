import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, DollarSign, PieChart, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { calculateEarnedValue, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { HealthCardExplanationDialog } from "@/components/health-card-explanation-dialog";
import { TaskDrillDownDialog } from "@/components/task-drill-down-dialog";

interface HealthCardsProps {
  tasks: Task[];
  projectEndDate: Date | string;
  onJumpToGantt?: (taskId: number) => void;
}

export function HealthCards({ tasks, projectEndDate, onJumpToGantt }: HealthCardsProps) {
  const [selectedCard, setSelectedCard] = useState<'status' | 'progress' | 'budget' | 'schedule' | null>(null);
  const [drillDownType, setDrillDownType] = useState<'schedule' | 'budget' | 'progress' | null>(null);
  const metrics = calculateEarnedValue(tasks);
  const status = getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex);
  const daysRemaining = getDaysRemaining(projectEndDate);
  
  const overallProgress = tasks.length > 0 
    ? Math.round(tasks.reduce((sum, task) => sum + (task.progressPercent ?? 0), 0) / tasks.length)
    : 0;
  
  // Mock trend data (in a real app, this would come from historical data)
  const getTrendData = () => {
    return {
      spi: { current: metrics.schedulePerformanceIndex, previous: 0.52, trend: metrics.schedulePerformanceIndex > 0.52 ? 'up' : 'down' },
      cpi: { current: metrics.costPerformanceIndex, previous: 0.48, trend: metrics.costPerformanceIndex > 0.48 ? 'up' : 'down' },
      progress: { current: overallProgress, previous: 42, trend: overallProgress > 42 ? 'up' : 'down' },
      budget: { current: (metrics.actualCost / metrics.plannedValue) * 100, previous: 85, trend: (metrics.actualCost / metrics.plannedValue) * 100 > 85 ? 'up' : 'down' }
    };
  };
  
  const trendData = getTrendData();

  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'on-track':
        return { color: 'bg-green-500', text: 'On Track' };
      case 'at-risk':
        return { color: 'bg-yellow-500', text: 'At Risk' };
      case 'critical':
        return { color: 'bg-red-500', text: 'Critical' };
      default:
        return { color: 'bg-gray-500', text: 'Unknown' };
    }
  };

  const statusInfo = getStatusInfo(status);

  const getTrendIcon = (trend: string, value: number) => {
    if (trend === 'up') {
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    } else if (trend === 'down') {
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    }
    return <Minus className="h-4 w-4 text-gray-500" />;
  };

  const handleCardClick = (cardType: 'status' | 'progress' | 'budget' | 'schedule', hasProblems: boolean) => {
    if (hasProblems && (cardType === 'schedule' || cardType === 'budget' || cardType === 'progress')) {
      setDrillDownType(cardType);
    } else {
      setSelectedCard(cardType);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* Overall Status */}
      <Card className="cursor-pointer hover:shadow-lg transition-all duration-300" onClick={() => setSelectedCard('status')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className={`w-3 h-3 ${statusInfo.color} rounded-full`}></div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Project Status</dt>
                <dd className="text-lg font-semibold text-gray-900">{statusInfo.text}</dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule Performance */}
      <Card className={`cursor-pointer hover:shadow-lg transition-all duration-300 ${metrics.scheduleVariance < 0 ? 'ring-2 ring-red-200' : ''}`} 
            onClick={() => handleCardClick('schedule', metrics.scheduleVariance < 0)}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Clock className={`h-6 w-6 ${metrics.scheduleVariance < 0 ? 'text-red-500' : 'text-green-500'}`} />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate flex items-center gap-2">
                  Schedule Variance
                  {getTrendIcon(trendData.spi.trend, trendData.spi.current)}
                </dt>
                <dd className={`text-lg font-semibold ${metrics.scheduleVariance < 0 ? 'text-red-500' : 'text-green-500'}`}>
                  {formatCurrency(metrics.scheduleVariance)}
                  {metrics.scheduleVariance < 0 && (
                    <span className="ml-2 text-xs bg-red-100 text-red-800 px-2 py-1 rounded">DRILL DOWN</span>
                  )}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cost Performance */}
      <Card className={`cursor-pointer hover:shadow-lg transition-all duration-300 ${metrics.costVariance < 0 ? 'ring-2 ring-red-200' : ''}`} 
            onClick={() => handleCardClick('budget', metrics.costVariance < 0)}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DollarSign className={`h-6 w-6 ${metrics.costVariance < 0 ? 'text-red-500' : 'text-green-500'}`} />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate flex items-center gap-2">
                  Cost Variance
                  {getTrendIcon(trendData.cpi.trend, trendData.cpi.current)}
                </dt>
                <dd className={`text-lg font-semibold ${metrics.costVariance < 0 ? 'text-red-500' : 'text-green-500'}`}>
                  {formatCurrency(metrics.costVariance)}
                  {metrics.costVariance < 0 && (
                    <span className="ml-2 text-xs bg-red-100 text-red-800 px-2 py-1 rounded">DRILL DOWN</span>
                  )}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Overall Progress */}
      <Card className={`cursor-pointer hover:shadow-lg transition-all duration-300 ${overallProgress < 50 ? 'ring-2 ring-yellow-200' : ''}`} 
            onClick={() => handleCardClick('progress', overallProgress < 50)}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <PieChart className="h-6 w-6 text-blue-500" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate flex items-center gap-2">
                  Overall Progress
                  {getTrendIcon(trendData.progress.trend, trendData.progress.current)}
                </dt>
                <dd className="text-lg font-semibold text-gray-900">
                  {overallProgress}%
                  {overallProgress < 50 && (
                    <span className="ml-2 text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">DRILL DOWN</span>
                  )}
                </dd>
                <dd className="text-sm text-gray-500">{daysRemaining} days remaining</dd>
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
      
      <TaskDrillDownDialog 
        tasks={tasks}
        problemType={drillDownType}
        open={drillDownType !== null}
        onOpenChange={(open) => !open && setDrillDownType(null)}
        onJumpToGantt={onJumpToGantt}
      />
    </div>
  );
}
