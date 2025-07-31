import { useState, useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Clock, DollarSign, PieChart, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { HealthCardExplanationDialog } from "@/components/health-card-explanation-dialog";
import { TrendIndicator } from "@/components/trend-indicator";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

interface HealthCardsProps {
  projectId: number;
}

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
    timelineProgress
  } = useUnifiedProjectData(projectId);
  
  // Use project data from unified source
  const projectEndDate = project?.endDate || new Date();
  const totalProjectBudget = project ? parseFloat(project.totalBudget) : 875000;

  // Calculate remaining time and status based on unified data
  const daysRemaining = useMemo(() => getDaysRemaining(projectEndDate.toString()), [projectEndDate]);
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

  // Performance-based dynamic styling functions
  const getPerformanceColors = (metric: 'schedule' | 'cost' | 'budget' | 'progress') => {
    const spi = earnedValueMetrics?.schedulePerformanceIndex || 1.0;
    const cpi = earnedValueMetrics?.costPerformanceIndex || 1.0;
    
    switch (metric) {
      case 'schedule':
        if (spi >= 1.0) return {
          border: 'border-green-200',
          bg: 'bg-gradient-to-br from-green-50 to-green-100',
          icon: 'text-green-600',
          value: 'text-green-700',
          accent: 'bg-green-500'
        };
        if (spi >= 0.8) return {
          border: 'border-yellow-200',
          bg: 'bg-gradient-to-br from-yellow-50 to-yellow-100',
          icon: 'text-yellow-600',
          value: 'text-yellow-700',
          accent: 'bg-yellow-500'
        };
        return {
          border: 'border-red-200',
          bg: 'bg-gradient-to-br from-red-50 to-red-100',
          icon: 'text-red-600',
          value: 'text-red-700',
          accent: 'bg-red-500'
        };
      
      case 'cost':
      case 'budget':
        if (cpi >= 1.0) return {
          border: 'border-green-200',
          bg: 'bg-gradient-to-br from-green-50 to-green-100',
          icon: 'text-green-600',
          value: 'text-green-700',
          accent: 'bg-green-500'
        };
        if (cpi >= 0.8) return {
          border: 'border-yellow-200',
          bg: 'bg-gradient-to-br from-yellow-50 to-yellow-100',
          icon: 'text-yellow-600',
          value: 'text-yellow-700',
          accent: 'bg-yellow-500'
        };
        return {
          border: 'border-red-200',
          bg: 'bg-gradient-to-br from-red-50 to-red-100',
          icon: 'text-red-600',
          value: 'text-red-700',
          accent: 'bg-red-500'
        };
      
      case 'progress':
        const overallPerformance = (spi + cpi) / 2;
        if (overallPerformance >= 1.0) return {
          border: 'border-blue-200',
          bg: 'bg-gradient-to-br from-blue-50 to-blue-100',
          icon: 'text-blue-600',
          value: 'text-blue-700',
          accent: 'bg-blue-500'
        };
        if (overallPerformance >= 0.8) return {
          border: 'border-purple-200',
          bg: 'bg-gradient-to-br from-purple-50 to-purple-100',
          icon: 'text-purple-600',
          value: 'text-purple-700',
          accent: 'bg-purple-500'
        };
        return {
          border: 'border-orange-200',
          bg: 'bg-gradient-to-br from-orange-50 to-orange-100',
          icon: 'text-orange-600',
          value: 'text-orange-700',
          accent: 'bg-orange-500'
        };
    }
  };

  const getStatusColors = () => {
    switch (status) {
      case 'on-track':
        return {
          border: 'border-green-200',
          bg: 'bg-gradient-to-br from-green-50 to-green-100',
          icon: 'text-green-600',
          value: 'text-green-700',
          accent: 'bg-green-500'
        };
      case 'at-risk':
        return {
          border: 'border-yellow-200',
          bg: 'bg-gradient-to-br from-yellow-50 to-yellow-100',
          icon: 'text-yellow-600',
          value: 'text-yellow-700',
          accent: 'bg-yellow-500'
        };
      case 'critical':
        return {
          border: 'border-red-200',
          bg: 'bg-gradient-to-br from-red-50 to-red-100',
          icon: 'text-red-600',
          value: 'text-red-700',
          accent: 'bg-red-500'
        };
      default:
        return {
          border: 'border-gray-200',
          bg: 'bg-gradient-to-br from-gray-50 to-gray-100',
          icon: 'text-gray-600',
          value: 'text-gray-700',
          accent: 'bg-gray-500'
        };
    }
  };

  // Performance indicators for each card
  const progressColors = getPerformanceColors('progress');
  const statusColors = getStatusColors();
  const budgetColors = getPerformanceColors('budget');
  const scheduleColors = getPerformanceColors('schedule');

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
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* Percent Complete - Industry-standard cost-weighted metric (EV/Budget) */}
      <Card className={`cursor-pointer card-depth transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 ${progressColors.border} ${progressColors.bg}`} onClick={() => setSelectedCard('progress')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className={`p-2 rounded-full ${progressColors.accent} bg-opacity-10`}>
                <PieChart className={`h-6 w-6 ${progressColors.icon}`} />
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground truncate">Percent Complete</span>
                  <div aria-live="polite" aria-label="Percent Complete trend indicator">
                    {earnedValueMetricsWithTrends?.trends?.percentComplete && (
                      <TrendIndicator 
                        trend={earnedValueMetricsWithTrends.trends.percentComplete} 
                        size="sm"
                        formatValue={(value) => `${value.toFixed(1)}%`}
                      />
                    )}
                  </div>
                </dt>
                <dd className={`mt-1 text-3xl font-bold ${progressColors.value}`}>
                  {percentComplete}%
                </dd>
                <dd className="text-sm text-muted-foreground">
                  Cost-weighted completion
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Project Status - Overall health indicator */}
      <Card className={`cursor-pointer card-depth transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 ${statusColors.border} ${statusColors.bg}`} onClick={() => setSelectedCard('status')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className={`p-2 rounded-full ${statusColors.accent} bg-opacity-10`}>
                <div className={statusColors.icon}>
                  {statusInfo.icon}
                </div>
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-muted-foreground truncate">Project Status</dt>
                <dd className={`mt-1 text-3xl font-bold ${statusColors.value}`}>
                  {statusInfo.text}
                </dd>
                <dd className="text-sm text-muted-foreground">
                  Based on SPI & CPI
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Budget Usage - Actual spending vs total budget */}
      <Card className={`cursor-pointer card-depth transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 ${budgetColors.border} ${budgetColors.bg}`} onClick={() => setSelectedCard('budget')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className={`p-2 rounded-full ${budgetColors.accent} bg-opacity-10`}>
                <DollarSign className={`h-6 w-6 ${budgetColors.icon}`} />
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground truncate">Budget Usage</span>
                  <div aria-live="polite" aria-label="Budget usage trend indicator">
                    {earnedValueMetricsWithTrends?.trends?.actualCost && (
                      <TrendIndicator 
                        trend={earnedValueMetricsWithTrends.trends.actualCost} 
                        size="sm"
                        formatValue={(value) => formatCurrency(value)}
                      />
                    )}
                  </div>
                </dt>
                <dd className={`mt-1 text-3xl font-bold ${budgetColors.value}`}>
                  {Math.round(budgetUtilization)}%
                </dd>
                <dd className="text-sm text-muted-foreground">
                  {formatCurrency(earnedValueMetrics?.actualCost || 0)} of {formatCurrency(totalProjectBudget)}
                </dd>
              </dl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schedule - Days remaining until completion */}
      <Card className={`cursor-pointer card-depth transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 ${scheduleColors.border} ${scheduleColors.bg}`} onClick={() => setSelectedCard('schedule')}>
        <CardContent className="p-5">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className={`p-2 rounded-full ${scheduleColors.accent} bg-opacity-10`}>
                <Clock className={`h-6 w-6 ${scheduleColors.icon}`} />
              </div>
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="flex items-center justify-between">
                  <span className="text-sm font-medium text-muted-foreground truncate">Schedule</span>
                  <div aria-live="polite" aria-label="Schedule performance trend indicator">
                    {earnedValueMetricsWithTrends?.trends?.schedulePerformanceIndex && (
                      <TrendIndicator 
                        trend={earnedValueMetricsWithTrends.trends.schedulePerformanceIndex} 
                        size="sm"
                        formatValue={(value) => value.toFixed(3)}
                      />
                    )}
                  </div>
                </dt>
                <dd className={`mt-1 text-3xl font-bold ${scheduleColors.value}`}>
                  {daysRemaining}
                </dd>
                <dd className="text-sm text-muted-foreground">
                  {daysRemaining === 1 ? 'day remaining' : 'days remaining'}
                </dd>
              </dl>
            </div>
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
