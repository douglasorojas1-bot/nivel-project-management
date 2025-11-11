import { useState, useEffect, useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { formatCurrency } from "@/lib/earned-value";
import { MetricExplanationDialog } from "@/components/metric-explanation-dialog";
import { TrendIndicator } from "@/components/trend-indicator";
import { TriangleAlert, CheckCircle, TrendingUp, Info } from "lucide-react";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

interface EarnedValueDashboardProps {
  projectId: number;
}

type MetricTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneStyles: Record<MetricTone, { card: string; icon: string; value: string; subtle: string; accent: string }> = {
  success: {
    card: 'metric-tone-success',
    icon: 'text-success',
    value: 'text-success',
    subtle: 'bg-success-subtle',
    accent: 'metric-accent metric-accent-success',
  },
  warning: {
    card: 'metric-tone-warning',
    icon: 'text-warning',
    value: 'text-warning',
    subtle: 'bg-warning-subtle',
    accent: 'metric-accent metric-accent-warning',
  },
  danger: {
    card: 'metric-tone-danger',
    icon: 'text-error',
    value: 'text-error',
    subtle: 'bg-error-subtle',
    accent: 'metric-accent metric-accent-danger',
  },
  info: {
    card: 'metric-tone-info',
    icon: 'text-info',
    value: 'text-info',
    subtle: 'bg-info-subtle',
    accent: 'metric-accent metric-accent-info',
  },
  neutral: {
    card: 'metric-tone-neutral',
    icon: 'text-muted-foreground',
    value: 'text-foreground',
    subtle: 'bg-neutral-subtle',
    accent: 'metric-accent metric-accent-neutral',
  },
};

export function EarnedValueDashboard({ projectId }: EarnedValueDashboardProps) {
  // UNIFIED DATA MANAGEMENT - Single Source of Truth
  const {
    tasks,
    project,
    earnedValueMetrics: metrics,
    earnedValueMetricsWithTrends: trendsData,
    timelineProgress
  } = useUnifiedProjectData(projectId);

  // Initialize with metric values to ensure they display immediately
  const [animatedValues, setAnimatedValues] = useState({
    plannedValue: 0,
    earnedValue: 0,
    actualCost: 0,
    spi: 0,
    cpi: 0
  });
  const [selectedMetric, setSelectedMetric] = useState<'pv' | 'ev' | 'ac' | 'sv' | 'cv' | 'spi' | 'cpi' | null>(null);

  // Update animated values when metrics change (memoized to prevent excessive updates)
  useEffect(() => {
    if (metrics) {
      setAnimatedValues({
        plannedValue: metrics.plannedValue,
        earnedValue: metrics.earnedValue,
        actualCost: metrics.actualCost,
        spi: metrics.schedulePerformanceIndex,
        cpi: metrics.costPerformanceIndex
      });
      // Removed dialogKey update - this was causing unnecessary re-renders and blinking
    }
  }, [metrics]);

  // Calculate meaningful progress indicators for each metric
  const progressIndicators = useMemo(() => {
    if (!metrics) return {};
    
    // For PV: Use actual project timeline progress
    const actualTimelineProgress = timelineProgress || 0;
    
    // For EV: Calculate based on task completion
    const taskProgressSum = tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0);
    const averageTaskProgress = tasks.length > 0 ? taskProgressSum / tasks.length : 0;
    
    // For AC: Calculate spending rate based on actual costs
    const totalProjectBudget = project ? parseFloat(project.totalBudget) : 0;
    const actualCostProgress = totalProjectBudget > 0 ? (metrics.actualCost / totalProjectBudget) * 100 : 0;
    
    return {
      pv: Math.min(100, actualTimelineProgress),
      ev: Math.min(100, averageTaskProgress),
      ac: Math.min(100, actualCostProgress)
    };
  }, [metrics, timelineProgress, tasks, project]);

  const getEVCardTone = (cardType: 'pv' | 'ev' | 'ac'): MetricTone => {
    const spi = metrics?.schedulePerformanceIndex || 0;
    const cpi = metrics?.costPerformanceIndex || 0;
    
    switch (cardType) {
      case 'pv':
        return 'info';
      
      case 'ev':
        if (spi >= 1.0) return 'success';
        if (spi >= 0.85) return 'warning';
        return 'danger';
      
      case 'ac':
        if (cpi >= 1.0) return 'success';
        if (cpi >= 0.85) return 'warning';
        return 'danger';
    }
  };

  const getPerformanceIndicatorTone = (indicatorType: 'spi' | 'cpi'): MetricTone => {
    const value = indicatorType === 'spi' 
      ? metrics?.schedulePerformanceIndex || 0 
      : metrics?.costPerformanceIndex || 0;
    
    if (value >= 1.0) return 'success';
    if (value >= 0.85) return 'warning';
    return 'danger';
  };

  const getVarianceTone = (varianceType: 'sv' | 'cv'): MetricTone => {
    const value = varianceType === 'sv' 
      ? metrics?.scheduleVariance || 0 
      : metrics?.costVariance || 0;
    
    if (value >= 0) return 'success';
    if (value >= -50000) return 'warning';
    return 'danger';
  };

  const pvTone = getEVCardTone('pv');
  const evTone = getEVCardTone('ev');
  const acTone = getEVCardTone('ac');

  const spiTone = getPerformanceIndicatorTone('spi');
  const cpiTone = getPerformanceIndicatorTone('cpi');
  const svTone = getVarianceTone('sv');
  const cvTone = getVarianceTone('cv');

  const baseMetricCardClasses = "cursor-pointer metric-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md";
  const pvClasses = toneStyles[pvTone];
  const evClasses = toneStyles[evTone];
  const acClasses = toneStyles[acTone];
  const spiClasses = toneStyles[spiTone];
  const cpiClasses = toneStyles[cpiTone];
  const svClasses = toneStyles[svTone];
  const cvClasses = toneStyles[cvTone];

  // Handle dialog close
  const handleDialogClose = () => {
    setSelectedMetric(null);
  };

  const openMetricDialog = (metric: 'pv' | 'ev' | 'ac' | 'sv' | 'cv' | 'spi' | 'cpi') => {
    setSelectedMetric(metric);
  };

  // Loading or no data state
  if (!metrics || !tasks.length) {
    return (
      <Card className="card-depth">
        <CardHeader className="pb-3">
          <CardTitle className="text-hierarchy-primary">Earned Value Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            No task data available for earned value analysis
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card className="card-depth">
        <CardHeader className="pb-3">
          <CardTitle className="text-hierarchy-primary flex items-center justify-between">
            <span>Earned Value Analysis</span>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="text-muted-foreground hover:text-foreground transition-colors">
                    <Info className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Industry-standard earned value management metrics</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Core Metrics Grid */}
          <div className="grid grid-cols-2 gap-3">
            {/* Planned Value (PV) */}
            <Card 
              className={`${baseMetricCardClasses} ${pvClasses.card}`}
              onClick={() => openMetricDialog('pv')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Planned Value (PV)</p>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${pvClasses.subtle}`}>
                      <span className={`${pvClasses.icon} text-xs font-semibold`}>
                        {Math.round(progressIndicators.pv || 0)}%
                      </span>
                    </div>
                  </div>
                  <p className={`text-2xl font-bold ${pvClasses.value}`}>
                    {formatCurrency(animatedValues.plannedValue)}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Earned Value (EV) */}
            <Card 
              className={`${baseMetricCardClasses} ${evClasses.card}`}
              onClick={() => openMetricDialog('ev')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Earned Value (EV)</p>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${evClasses.subtle}`}>
                      <span className={`${evClasses.icon} text-xs font-semibold`}>
                        {Math.round(progressIndicators.ev || 0)}%
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${evClasses.value}`}>
                      {formatCurrency(animatedValues.earnedValue)}
                    </p>
                    {trendsData?.trends?.earnedValue && (
                      <TrendIndicator 
                        trend={trendsData.trends.earnedValue} 
                        size="sm"
                        formatValue={(value) => formatCurrency(value)}
                      />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Actual Cost (AC) */}
            <Card 
              className={`${baseMetricCardClasses} ${acClasses.card}`}
              onClick={() => openMetricDialog('ac')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Actual Cost (AC)</p>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${acClasses.subtle}`}>
                      <span className={`${acClasses.icon} text-xs font-semibold`}>
                        {Math.round(progressIndicators.ac || 0)}%
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${acClasses.value}`}>
                      {formatCurrency(animatedValues.actualCost)}
                    </p>
                    {trendsData?.trends?.actualCost && (
                      <TrendIndicator 
                        trend={trendsData.trends.actualCost} 
                        size="sm"
                        formatValue={(value) => formatCurrency(value)}
                      />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Schedule Performance Index (SPI) */}
            <Card 
              className={`${baseMetricCardClasses} ${spiClasses.card}`}
              onClick={() => openMetricDialog('spi')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Schedule Performance (SPI)</p>
                    <div className={`p-1 rounded-full ${spiClasses.subtle}`}>
                      {animatedValues.spi >= 1.0 ? (
                        <CheckCircle className={`h-3 w-3 ${spiClasses.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-3 w-3 ${spiClasses.icon}`} />
                      )}
                    </div>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${spiClasses.value}`}>
                      {animatedValues.spi.toFixed(3)}
                    </p>
                    {trendsData?.trends?.schedulePerformanceIndex && (
                      <TrendIndicator 
                        trend={trendsData.trends.schedulePerformanceIndex} 
                        size="sm"
                        formatValue={(value) => value.toFixed(3)}
                      />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Additional Metrics - CPI and Variance in compact 2x1 grid */}
          <div className="grid grid-cols-2 gap-3">
            {/* Cost Performance Index (CPI) */}
            <Card 
              className={`${baseMetricCardClasses} ${cpiClasses.card}`}
              onClick={() => openMetricDialog('cpi')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Cost Performance (CPI)</p>
                    <div className={`p-1 rounded-full ${cpiClasses.subtle}`}>
                      {animatedValues.cpi >= 1.0 ? (
                        <CheckCircle className={`h-3 w-3 ${cpiClasses.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-3 w-3 ${cpiClasses.icon}`} />
                      )}
                    </div>
                  </div>
                  <div>
                    <p className={`text-2xl font-bold ${cpiClasses.value}`}>
                      {animatedValues.cpi.toFixed(3)}
                    </p>
                    {trendsData?.trends?.costPerformanceIndex && (
                      <TrendIndicator 
                        trend={trendsData.trends.costPerformanceIndex} 
                        size="sm"
                        formatValue={(value) => value.toFixed(3)}
                      />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Schedule Variance (SV) */}
            <Card 
              className={`${baseMetricCardClasses} ${svClasses.card}`}
              onClick={() => openMetricDialog('sv')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Schedule Variance (SV)</p>
                    <div className={`p-1 rounded-full ${svClasses.subtle}`}>
                      {metrics.scheduleVariance >= 0 ? (
                        <TrendingUp className={`h-3 w-3 ${svClasses.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-3 w-3 ${svClasses.icon}`} />
                      )}
                    </div>
                  </div>
                  <p className={`text-2xl font-bold ${svClasses.value}`}>
                    {formatCurrency(metrics.scheduleVariance)}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Cost Variance (CV) */}
            <Card 
              className={`${baseMetricCardClasses} ${cvClasses.card}`}
              onClick={() => openMetricDialog('cv')}
            >
              <CardContent className="p-3">
                <div className="flex flex-col space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Cost Variance (CV)</p>
                    <div className={`p-1 rounded-full ${cvClasses.subtle}`}>
                      {metrics.costVariance >= 0 ? (
                        <TrendingUp className={`h-3 w-3 ${cvClasses.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-3 w-3 ${cvClasses.icon}`} />
                      )}
                    </div>
                  </div>
                  <p className={`text-2xl font-bold ${cvClasses.value}`}>
                    {formatCurrency(metrics.costVariance)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

             {/* Metric Explanation Dialog */}
       <MetricExplanationDialog
         projectId={projectId}
         open={selectedMetric !== null}
         onOpenChange={handleDialogClose}
         metricType={selectedMetric}
       />
    </div>
  );
}