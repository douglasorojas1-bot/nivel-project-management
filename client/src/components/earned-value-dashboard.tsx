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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Planned Value (PV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('pv')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Planned Value (PV)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
                      {formatCurrency(animatedValues.plannedValue)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <span className="text-blue-600 dark:text-blue-400 text-sm font-semibold">
                        {Math.round(progressIndicators.pv || 0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Earned Value (EV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('ev')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Earned Value (EV)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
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
                    <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                      <span className="text-green-600 dark:text-green-400 text-sm font-semibold">
                        {Math.round(progressIndicators.ev || 0)}%
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Actual Cost (AC) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('ac')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Actual Cost (AC)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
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
                    <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                      <span className="text-orange-600 dark:text-orange-400 text-sm font-semibold">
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
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('spi')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Schedule Performance (SPI)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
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
                    {animatedValues.spi >= 1.0 ? (
                      <CheckCircle className="h-6 w-6 text-success" />
                    ) : (
                      <TriangleAlert className="h-6 w-6 text-warning" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cost Performance Index (CPI) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('cpi')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Cost Performance (CPI)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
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
                    {animatedValues.cpi >= 1.0 ? (
                      <CheckCircle className="h-6 w-6 text-success" />
                    ) : (
                      <TriangleAlert className="h-6 w-6 text-warning" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Variance Analysis */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Schedule Variance (SV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('sv')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Schedule Variance (SV)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
                      {formatCurrency(metrics.scheduleVariance)}
                    </p>
                  </div>
                  <div className="flex items-center">
                    {metrics.scheduleVariance >= 0 ? (
                      <TrendingUp className="h-6 w-6 text-success" />
                    ) : (
                      <TriangleAlert className="h-6 w-6 text-warning" />
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cost Variance (CV) */}
            <Card 
              className="cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 bg-card"
              onClick={() => openMetricDialog('cv')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-hierarchy-secondary">Cost Variance (CV)</p>
                    <p className="text-2xl font-bold text-hierarchy-primary">
                      {formatCurrency(metrics.costVariance)}
                    </p>
                  </div>
                  <div className="flex items-center">
                    {metrics.costVariance >= 0 ? (
                      <TrendingUp className="h-6 w-6 text-success" />
                    ) : (
                      <TriangleAlert className="h-6 w-6 text-warning" />
                    )}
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