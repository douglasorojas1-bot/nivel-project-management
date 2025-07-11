import { useState, useEffect, useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { calculateCompleteEarnedValueMetrics, calculateEarnedValueWithTrends, formatCurrency, calculatePlannedValue, calculateWorkProgress, calculateTimelineProgress } from "@/lib/earned-value";
import { MetricExplanationDialog } from "@/components/metric-explanation-dialog";
import { TrendIndicator } from "@/components/trend-indicator";
import { TriangleAlert, CheckCircle, TrendingUp, Info } from "lucide-react";
import { useDashboardState } from "@/lib/dashboard-state";
import { useProjectStore } from "@/stores/projectStore";

interface EarnedValueDashboardProps {
  tasks: Task[];
}

export function EarnedValueDashboard({ tasks: propTasks }: EarnedValueDashboardProps) {
  // STEP 2: Single Source of Truth - Centralized State Management
  const { tasks, metrics, setTasks } = useDashboardState();
  
  // Initialize dashboard state with prop tasks
  useEffect(() => {

    setTasks(propTasks);
  }, [propTasks, setTasks]);
  
  // STEP 3: Pure Calculation Functions - Calculate fresh values when tasks change
  const freshMetrics = useMemo(() => {
    const freshWorkProgress = calculateWorkProgress(tasks);
    const freshTimelineProgress = calculateTimelineProgress(tasks);
    const freshCompleteMetrics = calculateCompleteEarnedValueMetrics(tasks);
    

    
    return {
      workProgress: freshWorkProgress,
      timelineProgress: freshTimelineProgress,
      ...freshCompleteMetrics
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

    
    // Set values immediately for display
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

  // Initial setup - set values immediately when component mounts
  useEffect(() => {
    if (freshMetrics.plannedValue || freshMetrics.earnedValue || freshMetrics.actualCost) {
      setAnimatedValues({
        plannedValue: freshMetrics.plannedValue,
        earnedValue: freshMetrics.earnedValue,
        actualCost: freshMetrics.actualCost,
        spi: freshMetrics.schedulePerformanceIndex,
        cpi: freshMetrics.costPerformanceIndex
      });
    }
  }, []); // Run only once on mount

  // Calculate meaningful progress indicators for each metric - recalculate when tasks and animated values change
  const progressIndicators = useMemo(() => {
    const currentDate = new Date();
    
    // For PV: Calculate timeline progress (how far we are in the project schedule)
    const projectStartDate = tasks.length > 0 ? new Date(Math.min(...tasks.map(t => new Date(t.startDate).getTime()))) : new Date();
    const projectEndDate = tasks.length > 0 ? new Date(Math.max(...tasks.map(t => new Date(t.endDate).getTime()))) : new Date();
    const totalProjectDuration = projectEndDate.getTime() - projectStartDate.getTime();
    const elapsedProjectDuration = currentDate.getTime() - projectStartDate.getTime();
    
    // FIXED: Use more precise timeline progress calculation with proper boundaries
    let timelineProgress = 0;
    if (totalProjectDuration > 0) {
      if (currentDate < projectStartDate) {
        timelineProgress = 0;
      } else if (currentDate > projectEndDate) {
        timelineProgress = 100;
      } else {
        timelineProgress = (elapsedProjectDuration / totalProjectDuration) * 100;
      }
    }
    
    // Debug timeline progress calculation
    console.log('🔄 PV Timeline Progress Debug:', {
      projectStart: projectStartDate.toDateString(),
      projectEnd: projectEndDate.toDateString(),
      today: currentDate.toDateString(),
      totalDurationDays: Math.round(totalProjectDuration / (1000 * 60 * 60 * 24)),
      elapsedDurationDays: Math.round(elapsedProjectDuration / (1000 * 60 * 60 * 24)),
      timelineProgress: timelineProgress.toFixed(2) + '%'
    });
    
    // For EV: Calculate work completion progress (weighted average by task cost)
    const workProgress = tasks.length > 0 ? (() => {
      let totalWeightedProgress = 0;
      let totalWeight = 0;
      
      tasks.forEach(task => {
        const estimatedCost = parseFloat(task.estimatedCost || '0');
        const progress = task.progressPercent ?? 0;
        
        totalWeightedProgress += progress * estimatedCost;
        totalWeight += estimatedCost;
      });
      
      return totalWeight > 0 ? totalWeightedProgress / totalWeight : 0;
    })() : 0;
    
    return { timelineProgress, workProgress };
  }, [tasks]); // Only depend on tasks, not animated values to avoid infinite loops
  
  // For AC: Calculate budget utilization (actual cost vs ACTUAL project budget) - use freshMetrics directly
  const budgetUtilization = useMemo(() => {
    // Use ACTUAL project budget ($875,000), not task sum
    const actualProjectBudget = 875000;
    return actualProjectBudget > 0 ? (freshMetrics.actualCost / actualProjectBudget) * 100 : 0;
  }, [freshMetrics.actualCost]);

  return (
    <TooltipProvider>
      <Card className="shadow-medium border-border">
        <CardHeader>
          <CardTitle className="flex items-center text-card-foreground">
            <TrendingUp className="mr-2 h-5 w-5 text-primary" />
            Earned Value Analysis
          </CardTitle>
          <p className="text-sm text-muted-foreground">Integrated project performance tracking - compares planned work, completed work, and actual costs to predict project health</p>
        </CardHeader>
        <CardContent>
          {/* EV Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
            {/* Planned Value Card - Enhanced with professional dark mode */}
            <div 
              className="text-center p-5 border border-border rounded-lg bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 card-hover shadow-soft transition-all duration-300 cursor-pointer"
              onClick={() => setSelectedMetric('pv')}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-muted-foreground">Planned Value (PV)</span>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The budget for work scheduled to be completed by a specific date. This is how much work should be done according to the plan.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-data text-primary transition-all duration-300 mt-2">
                {formatCurrency(animatedValues.plannedValue)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Schedule Elapsed</span>
                  <span>{Math.round(progressIndicators.timelineProgress)}%</span>
                </div>
                <div className="w-full bg-primary/20 rounded-full h-2">
                  <div 
                    className="bg-primary h-2 rounded-full transition-all duration-1500 ease-out"
                    style={{ width: `${Math.min(100, progressIndicators.timelineProgress)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Earned Value Card - Enhanced with professional dark mode */}
            <div 
              className="text-center p-5 border border-border rounded-lg bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 card-hover shadow-soft transition-all duration-300 cursor-pointer"
              onClick={() => setSelectedMetric('ev')}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-muted-foreground">Earned Value (EV)</span>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The authorized budget for work actually completed by a specific date. This represents the value of work you've finished so far.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-data text-green-600 dark:text-green-400 transition-all duration-300 mt-2">
                {formatCurrency(animatedValues.earnedValue)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Work Complete</span>
                  <span>{Math.round(progressIndicators.workProgress)}%</span>
                </div>
                <div className="w-full bg-green-600/20 rounded-full h-2">
                  <div 
                    className="bg-green-600 h-2 rounded-full transition-all duration-1500 ease-out"
                    style={{ width: `${progressIndicators.workProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Actual Cost Card - Enhanced with professional dark mode */}
            <div 
              className="text-center p-5 border border-border rounded-lg bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 card-hover shadow-soft transition-all duration-300 cursor-pointer"
              onClick={() => setSelectedMetric('ac')}
            >
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-muted-foreground">Actual Cost (AC)</span>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The actual cost incurred for work completed by a specific date. This is what you've actually spent so far on the project.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-data text-red-600 dark:text-red-400 transition-all duration-300 mt-2">
                {formatCurrency(animatedValues.actualCost)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                  <span>Budget Utilization</span>
                  <span>{Math.round(budgetUtilization)}%</span>
                </div>
                <div className="w-full bg-red-600/20 rounded-full h-2">
                  <div 
                    className="bg-red-600 h-2 rounded-full transition-all duration-1500 ease-out"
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
                <div aria-live="polite" aria-label="Schedule Performance Index trend">
                  <TrendIndicator 
                    trend={metricsWithTrends.trends.spi} 
                    size="sm"
                  />
                </div>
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
              <div className="text-xs text-gray-444">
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
                <div aria-live="polite" aria-label="Cost Performance Index trend">
                  <TrendIndicator 
                    trend={metricsWithTrends.trends.cpi} 
                    size="sm"
                  />
                </div>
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
              <div className="text-xs text-gray-444">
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