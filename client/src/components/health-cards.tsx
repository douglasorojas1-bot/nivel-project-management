import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, DollarSign, PieChart } from "lucide-react";
import { calculateEarnedValue, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { HealthCardExplanationDialog } from "@/components/health-card-explanation-dialog";

interface HealthCardsProps {
  tasks: Task[];
  projectEndDate: Date | string;
}

export function HealthCards({ tasks, projectEndDate }: HealthCardsProps) {
  const [selectedCard, setSelectedCard] = useState<'status' | 'progress' | 'budget' | 'timeline' | null>(null);
  const metrics = calculateEarnedValue(tasks);
  const status = getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex);
  const daysRemaining = getDaysRemaining(projectEndDate);
  
  const overallProgress = tasks.length > 0 
    ? Math.round(tasks.reduce((sum, task) => sum + (task.progressPercent ?? 0), 0) / tasks.length)
    : 0;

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
      <Card className="cursor-pointer hover:shadow-lg transition-all duration-300" onClick={() => setSelectedCard('timeline')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Clock className={`h-6 w-6 ${metrics.scheduleVariance < 0 ? 'text-red-500' : 'text-green-500'}`} />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Schedule Variance</dt>
                <dd className={`text-lg font-semibold ${metrics.scheduleVariance < 0 ? 'text-red-500' : 'text-green-500'}`}>
                  {formatCurrency(metrics.scheduleVariance)}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cost Performance */}
      <Card className="cursor-pointer hover:shadow-lg transition-all duration-300" onClick={() => setSelectedCard('budget')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <DollarSign className={`h-6 w-6 ${metrics.costVariance < 0 ? 'text-red-500' : 'text-green-500'}`} />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Cost Variance</dt>
                <dd className={`text-lg font-semibold ${metrics.costVariance < 0 ? 'text-red-500' : 'text-green-500'}`}>
                  {formatCurrency(metrics.costVariance)}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Overall Progress */}
      <Card className="cursor-pointer hover:shadow-lg transition-all duration-300" onClick={() => setSelectedCard('progress')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <PieChart className="h-6 w-6 text-blue-500" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Overall Progress</dt>
                <dd className="text-lg font-semibold text-gray-900">{overallProgress}%</dd>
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
