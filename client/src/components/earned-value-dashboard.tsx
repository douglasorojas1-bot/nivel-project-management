import { useState, useEffect, useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { calculateEarnedValue, calculateEarnedValueWithTrends, formatCurrency, calculatePlannedValue, calculateWorkProgress } from "@/lib/earned-value";
import { MetricExplanationDialog } from "@/components/metric-explanation-dialog";
import { TrendIndicator } from "@/components/trend-indicator";
import { TriangleAlert, CheckCircle, TrendingUp, Info } from "lucide-react";
import { useDashboardState } from "@/lib/dashboard-state";

interface EarnedValueDashboardProps {
  tasks: Task[];
}

export function EarnedValueDashboard({ tasks: propTasks }: EarnedValueDashboardProps) {
  // STEP 2: Single Source of Truth - Centralized State Management
  const { tasks, metrics, setTasks } = useDashboardState();
  
  // Initialize dashboard state with prop tasks
  useEffect(() => {
    console.log('📊 EarnedValueDashboard: Initializing with tasks from props');
    setTasks(propTasks);
  }, [propTasks, setTasks]);
  
  // STEP 3: Pure Calculation Functions - Calculate fresh values when tasks change
  const freshMetrics = useMemo(() => {
    const freshPV = calculatePlannedValue(tasks);
    const freshWorkProgress = calculateWorkProgress(tasks);
    const freshEV = calculateEarnedValue(tasks);
    
    console.log('🔄 Fresh Calculations - PV:', freshPV, 'Work Progress:', freshWorkProgress);
    
    return {
      plannedValue: freshPV,
      workProgress: freshWorkProgress,
      earnedValue: freshEV.earnedValue,
      actualCost: freshEV.actualCost,
      scheduleVariance: freshEV.scheduleVariance,
      costVariance: freshEV.costVariance,
      schedulePerformanceIndex: freshEV.schedulePerformanceIndex,
      costPerformanceIndex: freshEV.costPerformanceIndex
    };
  }, [tasks]);
  
  const metricsWithTrends = useMemo(() => calculateEarnedValueWithTrends(tasks, 1), [tasks]);
  

  
  // Initialize with metric values to ensure they display immediately
  const [animatedValues, setAnimatedValues] = useState({
    plannedValue: 0,
    earnedValue: 0,
    actualCost: 0,
    spi: 0,
    cpi: 0
  });
  const [selectedMetric, setSelectedMetric] = useState<'pv' | 'ev' | 'ac' | 'sv' | 'cv' | 'spi' | 'cpi' | null>(null);
  const [dialogKey, setDialogKey] = useState(0);

  // STEP 4: Update Handler - Main function responsible for updating dashboard
  useEffect(() => {
    console.log('🔄 updateDashboardMetricsAndUI: Using fresh calculations');
    console.log('📊 EarnedValueDashboard: Updating animated values with fresh metrics:', freshMetrics);
    
    // Set values immediately for initial display, then animate
    setAnimatedValues({
      plannedValue: freshMetrics.plannedValue,
      earnedValue: freshMetrics.earnedValue,
      actualCost: freshMetrics.actualCost,
      spi: freshMetrics.schedulePerformanceIndex,
      cpi: freshMetrics.costPerformanceIndex
    });

    // Force dialog remount when tasks change
    setDialogKey(prev => prev + 1);
  }, [freshMetrics]);

  // Initial animation effect - runs only once on mount
  useEffect(() => {
    let mounted = true;
    
    // Start from zero for initial animation
    setAnimatedValues({
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      spi: 0,
      cpi: 0
    });

    const animationDuration = 1500;
    const steps = 60;
    const stepDuration = animationDuration / steps;

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      const progress = currentStep / steps;
      const easeOut = 1 - Math.pow(1 - progress, 3);

      setAnimatedValues({
        plannedValue: metrics.plannedValue * easeOut,
        earnedValue: metrics.earnedValue * easeOut,
        actualCost: metrics.actualCost * easeOut,
        spi: metrics.schedulePerformanceIndex * easeOut,
        cpi: metrics.costPerformanceIndex * easeOut
      });

      if (currentStep >= steps) {
        clearInterval(interval);
        if (mounted) {
          setAnimatedValues({
            plannedValue: metrics.plannedValue,
            earnedValue: metrics.earnedValue,
            actualCost: metrics.actualCost,
            spi: metrics.schedulePerformanceIndex,
            cpi: metrics.costPerformanceIndex
          });
        }
      }
    }, stepDuration);

    return () => {
      clearInterval(interval);
      if (!mounted) return;
    };
  }, []); // Run only once on mount

  // Calculate meaningful progress indicators for each metric - recalculate when tasks and animated values change
  const progressIndicators = useMemo(() => {
    const currentDate = new Date();
    
    // For PV: Calculate timeline progress (how far we are in the project schedule)
    const projectStartDate = tasks.length > 0 ? new Date(Math.min(...tasks.map(t => new Date(t.startDate).getTime()))) : new Date();
    const projectEndDate = tasks.length > 0 ? new Date(Math.max(...tasks.map(t => new Date(t.endDate).getTime()))) : new Date();
    const totalProjectDuration = projectEndDate.getTime() - projectStartDate.getTime();
    const elapsedProjectDuration = currentDate.getTime() - projectStartDate.getTime();
    const timelineProgress = totalProjectDuration > 0 ? Math.min(Math.max((elapsedProjectDuration / totalProjectDuration) * 100, 0), 100) : 0;
    
    // For EV: Calculate work completion progress (average progress across tasks)
    const workProgress = tasks.length > 0 ? tasks.reduce((sum, task) => sum + (task.progressPercent ?? 0), 0) / tasks.length : 0;
    
    return { timelineProgress, workProgress };
  }, [tasks]); // Only depend on tasks, not animated values to avoid infinite loops
  
  // For AC: Calculate budget utilization (actual cost vs total estimated cost) - use metrics directly
  const budgetUtilization = useMemo(() => {
    const totalEstimatedCost = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0);
    return totalEstimatedCost > 0 ? (metrics.actualCost / totalEstimatedCost) * 100 : 0;
  }, [tasks, metrics.actualCost]);

  return (
    <TooltipProvider>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <TrendingUp className="mr-2 h-5 w-5" />
            Earned Value Analysis
          </CardTitle>
          <p className="text-sm text-gray-500">Integrated project performance tracking - compares planned work, completed work, and actual costs to predict project health</p>
        </CardHeader>
        <CardContent>
          {/* EV Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {/* Planned Value Card - COPIED EXACTLY FROM EARNED VALUE */}
            <div 
              className="text-center p-4 border border-gray-200 rounded-lg bg-gradient-to-br from-blue-50 to-blue-100 hover:shadow-lg transition-all duration-300 cursor-pointer"
              onClick={() => setSelectedMetric('pv')}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-gray-600">Planned Value (PV)</span>
                    <Info className="h-3 w-3 text-gray-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The budget for work scheduled to be completed by a specific date. This is how much work should be done according to the plan.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-bold text-blue-600 transition-all duration-300 mt-2">
                {formatCurrency(animatedValues.plannedValue)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Work Progress</span>
                  <span>{Math.round(freshMetrics.workProgress)}%</span>
                </div>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div 
                    className="bg-blue-500 h-2 rounded-full transition-all duration-1500 ease-out"
                    style={{ width: `${freshMetrics.workProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Earned Value Card */}
            <div 
              className="text-center p-4 border border-gray-200 rounded-lg bg-gradient-to-br from-green-50 to-green-100 hover:shadow-lg transition-all duration-300 cursor-pointer"
              onClick={() => setSelectedMetric('ev')}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-gray-600">Earned Value (EV)</span>
                    <Info className="h-3 w-3 text-gray-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The authorized budget for work actually completed by a specific date. This represents the value of work you've finished so far.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-bold text-green-600 transition-all duration-300 mt-2">
                {formatCurrency(animatedValues.earnedValue)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Work Complete</span>
                  <span>{Math.round(progressIndicators.workProgress)}%</span>
                </div>
                <div className="w-full bg-green-200 rounded-full h-2">
                  <div 
                    className="bg-green-500 h-2 rounded-full transition-all duration-1500 ease-out"
                    style={{ width: `${progressIndicators.workProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Actual Cost Card */}
            <div 
              className="text-center p-4 border border-gray-200 rounded-lg bg-gradient-to-br from-red-50 to-red-100 hover:shadow-lg transition-all duration-300 cursor-pointer"
              onClick={() => setSelectedMetric('ac')}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-gray-600">Actual Cost (AC)</span>
                    <Info className="h-3 w-3 text-gray-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The actual cost incurred for work completed by a specific date. This is what you've actually spent so far on the project.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-bold text-red-600 transition-all duration-300 mt-2">
                {formatCurrency(animatedValues.actualCost)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Budget Used</span>
                  <span>{Math.round(budgetUtilization)}%</span>
                </div>
                <div className="w-full bg-red-200 rounded-full h-2">
                  <div 
                    className="bg-red-500 h-2 rounded-full transition-all duration-1500 ease-out"
                    style={{ width: `${budgetUtilization}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Performance Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Schedule Performance Index */}
            <div 
              className={`p-4 border rounded-lg transition-all duration-500 hover:shadow-lg cursor-pointer ${
                metrics.schedulePerformanceIndex < 0.9 
                  ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200' 
                  : 'bg-gradient-to-br from-green-50 to-green-100 border-green-200'
              }`}
              onClick={() => setSelectedMetric('spi')}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  {metrics.schedulePerformanceIndex < 0.9 ? (
                    <TriangleAlert className="text-red-500 mr-2 h-5 w-5" />
                  ) : (
                    <CheckCircle className="text-green-500 mr-2 h-5 w-5" />
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center space-x-1 cursor-help">
                        <span className={`text-sm font-medium ${
                          metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                        }`}>
                          Schedule Performance Index
                        </span>
                        <Info className="h-3 w-3 text-gray-400" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">SPI = EV / PV. Shows schedule efficiency. 1.0 = on schedule, above 1.0 = ahead of schedule, below 1.0 = behind schedule.</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <TrendIndicator 
                  trend={metricsWithTrends.trends.spi} 
                  size="sm"
                />
              </div>
              <div className="relative w-12 h-12 mt-3">
                <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 40 40">
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={metrics.schedulePerformanceIndex < 0.9 ? 'text-red-200' : 'text-green-200'}
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className={metrics.schedulePerformanceIndex < 0.9 ? 'text-red-500' : 'text-green-500'}
                    strokeDasharray={`${Math.min(animatedValues.spi * 100, 100)} 100`}
                    style={{
                      transition: 'stroke-dasharray 1.5s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-xs font-bold ${
                    metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                  }`}>
                    {Math.round(metrics.schedulePerformanceIndex * 100)}%
                  </span>
                </div>
              </div>
              <div className={`mt-2 text-2xl font-bold transition-all duration-300 ${
                metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
              }`}>
                {metrics.schedulePerformanceIndex.toFixed(2)}
              </div>
              <div className="text-xs text-gray-600">
                {metrics.schedulePerformanceIndex < 0.9 ? 'Behind schedule' : 'On or ahead of schedule'}
              </div>
            </div>

            {/* Cost Performance Index */}
            <div 
              className={`p-4 border rounded-lg transition-all duration-500 hover:shadow-lg cursor-pointer ${
                metrics.costPerformanceIndex < 0.9 
                  ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200' 
                  : 'bg-gradient-to-br from-green-50 to-green-100 border-green-200'
              }`}
              onClick={() => setSelectedMetric('cpi')}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  {metrics.costPerformanceIndex < 0.9 ? (
                    <TriangleAlert className="text-red-500 mr-2 h-5 w-5" />
                  ) : (
                    <CheckCircle className="text-green-500 mr-2 h-5 w-5" />
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center space-x-1 cursor-help">
                        <span className={`text-sm font-medium ${
                          metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                        }`}>
                          Cost Performance Index
                        </span>
                        <Info className="h-3 w-3 text-gray-400" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">CPI = EV / AC. Shows cost efficiency. 1.0 = on budget, above 1.0 = under budget, below 1.0 = over budget.</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <TrendIndicator 
                  trend={metricsWithTrends.trends.cpi} 
                  size="sm"
                />
              </div>
              <div className="relative w-12 h-12 mt-3">
                <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 40 40">
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className={metrics.costPerformanceIndex < 0.9 ? 'text-red-200' : 'text-green-200'}
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className={metrics.costPerformanceIndex < 0.9 ? 'text-red-500' : 'text-green-500'}
                    strokeDasharray={`${Math.min(animatedValues.cpi * 100, 100)} 100`}
                    style={{
                      transition: 'stroke-dasharray 1.5s cubic-bezier(0.4, 0, 0.2, 1)'
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`text-xs font-bold ${
                    metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                  }`}>
                    {Math.round(metrics.costPerformanceIndex * 100)}%
                  </span>
                </div>
              </div>
              <div className={`mt-2 text-2xl font-bold transition-all duration-300 ${
                metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
              }`}>
                {metrics.costPerformanceIndex.toFixed(2)}
              </div>
              <div className="text-xs text-gray-600">
                {metrics.costPerformanceIndex < 0.9 ? 'Over budget' : 'Under or on budget'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <MetricExplanationDialog 
        metricType={selectedMetric}
        open={selectedMetric !== null}
        onOpenChange={(open) => !open && setSelectedMetric(null)}
      />
    </TooltipProvider>
  );
}