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
    const totalProjectBudget = parseFloat(project?.totalBudget || '875000');
    const actualCostProgress = totalProjectBudget > 0 ? (metrics.actualCost / totalProjectBudget) * 100 : 0;
    
    return {
      pv: Math.min(100, actualTimelineProgress),
      ev: Math.min(100, averageTaskProgress),
      ac: Math.min(100, actualCostProgress)
    };
  }, [metrics, timelineProgress, tasks, project]);

  // Performance-based dynamic styling for earned value cards
  const getEVCardColors = (cardType: 'pv' | 'ev' | 'ac') => {
    const spi = metrics?.schedulePerformanceIndex || 0;
    const cpi = metrics?.costPerformanceIndex || 0;
    
    switch (cardType) {
      case 'pv':
        // Planned Value - neutral blue theme
        return {
          border: 'border-blue-200',
          bg: 'bg-gradient-to-br from-blue-50 to-blue-100',
          circle: 'bg-blue-100 dark:bg-blue-900/30',
          circleText: 'text-blue-600 dark:text-blue-400',
          value: 'text-blue-700',
          accent: 'bg-blue-500'
        };
      
      case 'ev':
        // Earned Value - performance-based green/yellow/red
        if (spi >= 1.0) return {
          border: 'border-green-200',
          bg: 'bg-gradient-to-br from-green-50 to-green-100',
          circle: 'bg-green-100 dark:bg-green-900/30',
          circleText: 'text-green-600 dark:text-green-400',
          value: 'text-green-700',
          accent: 'bg-green-500'
        };
        if (spi >= 0.8) return {
          border: 'border-yellow-200',
          bg: 'bg-gradient-to-br from-yellow-50 to-yellow-100',
          circle: 'bg-yellow-100 dark:bg-yellow-900/30',
          circleText: 'text-yellow-600 dark:text-yellow-400',
          value: 'text-yellow-700',
          accent: 'bg-yellow-500'
        };
        return {
          border: 'border-red-200',
          bg: 'bg-gradient-to-br from-red-50 to-red-100',
          circle: 'bg-red-100 dark:bg-red-900/30',
          circleText: 'text-red-600 dark:text-red-400',
          value: 'text-red-700',
          accent: 'bg-red-500'
        };
      
      case 'ac':
        // Actual Cost - performance-based on CPI
        if (cpi >= 1.0) return {
          border: 'border-green-200',
          bg: 'bg-gradient-to-br from-green-50 to-green-100',
          circle: 'bg-green-100 dark:bg-green-900/30',
          circleText: 'text-green-600 dark:text-green-400',
          value: 'text-green-700',
          accent: 'bg-green-500'
        };
        if (cpi >= 0.8) return {
          border: 'border-orange-200',
          bg: 'bg-gradient-to-br from-orange-50 to-orange-100',
          circle: 'bg-orange-100 dark:bg-orange-900/30',
          circleText: 'text-orange-600 dark:text-orange-400',
          value: 'text-orange-700',
          accent: 'bg-orange-500'
        };
        return {
          border: 'border-red-200',
          bg: 'bg-gradient-to-br from-red-50 to-red-100',
          circle: 'bg-red-100 dark:bg-red-900/30',
          circleText: 'text-red-600 dark:text-red-400',
          value: 'text-red-700',
          accent: 'bg-red-500'
        };
    }
  };

  const pvColors = getEVCardColors('pv');
  const evColors = getEVCardColors('ev');
  const acColors = getEVCardColors('ac');

  // Performance indicators color functions
  const getPerformanceIndicatorColors = (indicatorType: 'spi' | 'cpi') => {
    const value = indicatorType === 'spi' 
      ? metrics?.schedulePerformanceIndex || 0 
      : metrics?.costPerformanceIndex || 0;
    
    if (value >= 1.0) return {
      border: 'border-green-200',
      bg: 'bg-gradient-to-br from-green-50 to-green-100',
      value: 'text-green-700',
      icon: 'text-green-600',
      accent: 'bg-green-500'
    };
    if (value >= 0.8) return {
      border: 'border-yellow-200',
      bg: 'bg-gradient-to-br from-yellow-50 to-yellow-100',
      value: 'text-yellow-700',
      icon: 'text-yellow-600',
      accent: 'bg-yellow-500'
    };
    return {
      border: 'border-red-200',
      bg: 'bg-gradient-to-br from-red-50 to-red-100',
      value: 'text-red-700',
      icon: 'text-red-600',
      accent: 'bg-red-500'
    };
  };

  const getVarianceColors = (varianceType: 'sv' | 'cv') => {
    const value = varianceType === 'sv' 
      ? metrics?.scheduleVariance || 0 
      : metrics?.costVariance || 0;
    
    if (value >= 0) return {
      border: 'border-green-200',
      bg: 'bg-gradient-to-br from-green-50 to-green-100',
      value: 'text-green-700',
      icon: 'text-green-600',
      accent: 'bg-green-500'
    };
    if (value >= -50000) return { // Less than $50k negative variance
      border: 'border-orange-200',
      bg: 'bg-gradient-to-br from-orange-50 to-orange-100',
      value: 'text-orange-700',
      icon: 'text-orange-600',
      accent: 'bg-orange-500'
    };
    return {
      border: 'border-red-200',
      bg: 'bg-gradient-to-br from-red-50 to-red-100',
      value: 'text-red-700',
      icon: 'text-red-600',
      accent: 'bg-red-500'
    };
  };

  const spiColors = getPerformanceIndicatorColors('spi');
  const cpiColors = getPerformanceIndicatorColors('cpi');
  const svColors = getVarianceColors('sv');
  const cvColors = getVarianceColors('cv');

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
      <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-gray-900 flex items-center justify-between">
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Planned Value (PV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('pv')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Planned Value (PV)</p>
                    <p className={`text-2xl font-bold ${pvColors.value}`}>
                      {formatCurrency(animatedValues.plannedValue)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className={`w-12 h-12 rounded-full ${pvColors.circle} flex items-center justify-center`}>
                      <span className={`${pvColors.circleText} text-sm font-semibold`}>
                        {Math.round(progressIndicators.pv || 0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Earned Value (EV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('ev')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Earned Value (EV)</p>
                    <p className={`text-2xl font-bold ${evColors.value}`}>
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
                  <div className="text-right">
                    <div className={`w-12 h-12 rounded-full ${evColors.circle} flex items-center justify-center`}>
                      <span className={`${evColors.circleText} text-sm font-semibold`}>
                        {Math.round(progressIndicators.ev || 0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Actual Cost (AC) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('ac')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Actual Cost (AC)</p>
                    <p className={`text-2xl font-bold ${acColors.value}`}>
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
                  <div className="text-right">
                    <div className={`w-12 h-12 rounded-full ${acColors.circle} flex items-center justify-center`}>
                      <span className={`${acColors.circleText} text-sm font-semibold`}>
                        {Math.round(progressIndicators.ac || 0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Performance Indices */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Schedule Performance Index (SPI) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('spi')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Schedule Performance (SPI)</p>
                    <p className={`text-2xl font-bold ${spiColors.value}`}>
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
                  <div className="flex items-center">
                    <div className={`p-2 rounded-full ${spiColors.accent} bg-opacity-10`}>
                      {animatedValues.spi >= 1.0 ? (
                        <CheckCircle className={`h-6 w-6 ${spiColors.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-6 w-6 ${spiColors.icon}`} />
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cost Performance Index (CPI) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('cpi')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Cost Performance (CPI)</p>
                    <p className={`text-2xl font-bold ${cpiColors.value}`}>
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
                  <div className="flex items-center">
                    <div className={`p-2 rounded-full ${cpiColors.accent} bg-opacity-10`}>
                      {animatedValues.cpi >= 1.0 ? (
                        <CheckCircle className={`h-6 w-6 ${cpiColors.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-6 w-6 ${cpiColors.icon}`} />
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Variance Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Schedule Variance (SV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('sv')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Schedule Variance (SV)</p>
                    <p className={`text-2xl font-bold ${svColors.value}`}>
                      {formatCurrency(metrics.scheduleVariance)}
                    </p>
                  </div>
                  <div className="flex items-center">
                    <div className={`p-2 rounded-full ${svColors.accent} bg-opacity-10`}>
                      {metrics.scheduleVariance >= 0 ? (
                        <TrendingUp className={`h-6 w-6 ${svColors.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-6 w-6 ${svColors.icon}`} />
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cost Variance (CV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-white border border-gray-200 rounded-lg shadow-sm"
              onClick={() => openMetricDialog('cv')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Cost Variance (CV)</p>
                    <p className={`text-2xl font-bold ${cvColors.value}`}>
                      {formatCurrency(metrics.costVariance)}
                    </p>
                  </div>
                  <div className="flex items-center">
                    <div className={`p-2 rounded-full ${cvColors.accent} bg-opacity-10`}>
                      {metrics.costVariance >= 0 ? (
                        <TrendingUp className={`h-6 w-6 ${cvColors.icon}`} />
                      ) : (
                        <TriangleAlert className={`h-6 w-6 ${cvColors.icon}`} />
                      )}
                    </div>
                  </div>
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