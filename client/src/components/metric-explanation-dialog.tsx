import { useState, useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { calculateCompleteEarnedValueMetrics, formatCurrency, calculatePlannedValue } from "@/lib/earned-value";
import { calculateTaskStatus } from "@/lib/task-status";
import { Calculator, Clock, DollarSign, TrendingUp, TrendingDown, ChevronDown, ChevronRight, CheckCircle2, Play, AlertTriangle, Calendar } from "lucide-react";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

interface MetricExplanationDialogProps {
  projectId: number;
  metricType: 'pv' | 'ev' | 'ac' | 'sv' | 'cv' | 'spi' | 'cpi' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MetricExplanationDialog({ projectId, metricType, open, onOpenChange }: MetricExplanationDialogProps) {
  // UNIFIED DATA MANAGEMENT - Single Source of Truth
  const { tasks, earnedValueMetrics } = useUnifiedProjectData(projectId);
  
  // State for collapsible step-by-step calculations
  const [showDetails, setShowDetails] = useState(false);
  
  // Use unified metrics - no need to recalculate
  // CRITICAL: Use unified metrics only - ensure synchronization
  const metrics = earnedValueMetrics || { 
    schedulePerformanceIndex: 1.0, 
    costPerformanceIndex: 1.0, 
    earnedValue: 0, 
    actualCost: 0,
    scheduleVariance: 0,
    costVariance: 0,
    plannedValue: 0
  };
  
  // Dynamic status icon function
  const getTaskStatusIcon = (status: string) => {
    switch (status) {
      case 'complete':
      case 'completed':
        return <CheckCircle2 className="h-4 w-4 text-green-600" />;
      case 'active':
        return <Play className="h-4 w-4 text-blue-600" />;
      case 'at-risk':
      case 'critical':
        return <AlertTriangle className="h-4 w-4 text-orange-600" />;
      case 'scheduled':
      default:
        return <Calendar className="h-4 w-4 text-gray-600" />;
    }
  };

  const getTaskStatusColor = (status: string) => {
    switch (status) {
      case 'complete':
      case 'completed':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'active':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'at-risk':
      case 'critical':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'scheduled':
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };
  
  // Performance optimization: avoid logging on every render
  // Only log in development when dialog opens
  useEffect(() => {
    if (open && process.env.NODE_ENV === 'development') {
      console.log('📊 Step-by-Step Dialog Opening:', {
        metricType,
        pv: metrics.plannedValue,
        ev: metrics.earnedValue,
        ac: metrics.actualCost,
        taskCount: tasks.length,
        taskStatuses: tasks.map(t => ({ id: t.id, name: t.name, status: t.status, progress: t.progressPercent }))
      });
    }
  }, [open, metricType, tasks]);

  // Debug: Log when tasks change to verify reactivity
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 Task data updated in MetricExplanationDialog:', {
        tasksCount: tasks.length,
        statuses: tasks.map(t => `${t.name}: ${t.status}`)
      });
    }
  }, [tasks]);
  


  const getMetricDetails = () => {
    switch (metricType) {
      case 'pv':
        return {
          title: "Planned Value (PV)",
          icon: <Clock className="h-5 w-5" />,
          value: formatCurrency(metrics.plannedValue),
          description: "The authorized budget for work scheduled to be completed by today",
          formula: "PV = Sum of (Estimated Cost × Time Elapsed %) for all tasks",
          color: "blue"
        };
      case 'ev':
        return {
          title: "Earned Value (EV)",
          icon: <TrendingUp className="h-5 w-5" />,
          value: formatCurrency(metrics.earnedValue),
          description: "The authorized budget for work actually completed by today",
          formula: "EV = Sum of (Estimated Cost × Progress %) for all tasks",
          color: "green"
        };
      case 'ac':
        return {
          title: "Actual Cost (AC)",
          icon: <DollarSign className="h-5 w-5" />,
          value: formatCurrency(metrics.actualCost),
          description: "The actual cost incurred for work completed by today",
          formula: "AC = Sum of Actual Costs for all tasks",
          color: "red"
        };
      case 'sv':
        return {
          title: "Schedule Variance (SV)",
          icon: metrics.scheduleVariance >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />,
          value: formatCurrency(metrics.scheduleVariance),
          description: metrics.scheduleVariance >= 0 ? "Project is ahead of schedule" : "Project is behind schedule",
          formula: "SV = EV - PV",
          color: metrics.scheduleVariance >= 0 ? "green" : "red"
        };
      case 'cv':
        return {
          title: "Cost Variance (CV)",
          icon: metrics.costVariance >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />,
          value: formatCurrency(metrics.costVariance),
          description: metrics.costVariance >= 0 ? "Project is under budget" : "Project is over budget",
          formula: "CV = EV - AC",
          color: metrics.costVariance >= 0 ? "green" : "red"
        };
      case 'spi':
        return {
          title: "Schedule Performance Index (SPI)",
          icon: <Calculator className="h-5 w-5" />,
          value: metrics.schedulePerformanceIndex.toFixed(3),
          description: metrics.schedulePerformanceIndex >= 1 ? "Schedule efficiency is good" : "Schedule efficiency needs improvement",
          formula: "SPI = EV ÷ PV",
          color: metrics.schedulePerformanceIndex >= 0.9 ? "green" : "red"
        };
      case 'cpi':
        return {
          title: "Cost Performance Index (CPI)",
          icon: <Calculator className="h-5 w-5" />,
          value: metrics.costPerformanceIndex.toFixed(3),
          description: metrics.costPerformanceIndex >= 1 ? "Cost efficiency is good" : "Cost efficiency needs improvement",
          formula: "CPI = EV ÷ AC",
          color: metrics.costPerformanceIndex >= 0.9 ? "green" : "red"
        };
      default:
        return null;
    }
  };

  const taskBreakdown = useMemo(() => {
    // Use fixed date for consistency across all calculations
    const currentDate = new Date();
    
    const breakdown = tasks.map(task => {
      const startDate = new Date(task.startDate);
      const endDate = new Date(task.endDate);
      const estimatedCost = parseFloat(task.estimatedCost ?? '0');
      const actualCost = parseFloat(task.actualCost ?? '0');
      const progress = (task.progressPercent ?? 0) / 100;

      // Calculate time progress
      let timeProgress = 0;
      if (currentDate >= endDate) {
        timeProgress = 1;
      } else if (currentDate >= startDate) {
        const totalDuration = endDate.getTime() - startDate.getTime();
        const elapsedDuration = currentDate.getTime() - startDate.getTime();
        timeProgress = Math.min(Math.max(elapsedDuration / totalDuration, 0), 1);
      }

      // CORRECT: Use time progress for PV calculation, work progress for EV
      const taskPV = Math.round(estimatedCost * timeProgress * 100) / 100;
      const taskEV = Math.round(estimatedCost * progress * 100) / 100;
      const taskAC = actualCost;

      const result = {
        id: task.id,
        name: task.name,
        status: task.status,
        startDate: task.startDate,
        endDate: task.endDate,
        progressPercent: task.progressPercent,
        estimatedCost,
        actualCost,
        progress: progress * 100,
        timeProgress: timeProgress * 100,
        taskPV,
        taskEV,
        taskAC
      };
      
      return result;
    });
    
    // Performance optimization: avoid console.log in production useMemo
    if (metricType === 'pv' && open && process.env.NODE_ENV === 'development') {
      console.log('📊 PV Task Breakdown:', breakdown.map(t => ({
        name: t.name,
        timeProgress: `${t.timeProgress.toFixed(1)}%`,
        workProgress: `${t.progress.toFixed(1)}%`,
        pv: t.taskPV
      })));
    }
    
    return breakdown;
  }, [tasks, metricType, open]); // Recalculate when tasks, metric type, or dialog state changes

  const details = getMetricDetails();

  if (!details) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {details.icon}
            <div className="flex-1">
              <div className="flex items-center gap-3">
                <span>{details.title}:</span>
                <span className={`text-2xl font-bold text-${details.color}-600`}>
                  {details.value}
                </span>
                <span className="text-sm font-mono bg-muted px-2 py-1 rounded">
                  {details.formula}
                </span>
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Executive Summary */}
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm text-muted-foreground">{details.description}</p>
          </div>

          {/* Collapsible Step-by-Step Calculations */}
          <Collapsible open={showDetails} onOpenChange={setShowDetails}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm">
                <span className="flex items-center gap-2">
                  <Calculator className="h-4 w-4" />
                  View Detailed Calculations
                </span>
                {showDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <Card className="mt-4">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Calculator className="h-5 w-5" />
                    Step-by-Step Calculation
                  </CardTitle>
                </CardHeader>
                <CardContent>
              <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                {metricType === 'pv' && (
                  <div className="space-y-2">
                    <div className="font-bold text-primary">Planned Value (PV) Calculation:</div>
                    {taskBreakdown.map((task, index) => (
                      <div key={task.id} className="pl-4 border-l-2 border-primary/30">
                        <div className="font-medium">{task.name}:</div>
                        <div className="text-foreground">
                          {formatCurrency(task.estimatedCost)} × {task.timeProgress.toFixed(1)}% (time elapsed) = {formatCurrency(task.taskPV)}
                        </div>
                        <div className="text-xs text-muted-foreground pl-2">
                          Time Progress: {task.timeProgress.toFixed(1)}% (schedule) | Work Progress: {task.progress.toFixed(1)}% (actual)
                        </div>
                      </div>
                    ))}
                    <div className="border-t pt-2 mt-2">
                      <div className="font-bold text-primary">
                        Total PV = {formatCurrency(taskBreakdown.reduce((sum, task) => sum + task.taskPV, 0))}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 space-y-1">
                        <div>✅ PV calculation uses time elapsed (schedule-based), not work progress</div>
                        <div>📅 PV represents what <strong>should have been completed</strong> by now according to the original schedule</div>
                        <div>💼 EV represents what <strong>was actually completed</strong> by now (uses work progress %)</div>
                        <div>🎯 This is the correct EVM standard - time elapsed vs work completed creates the schedule variance</div>
                      </div>
                    </div>
                  </div>
                )}
                
                {metricType === 'ev' && (
                  <div className="space-y-2">
                    <div className="font-bold text-success">Earned Value (EV) Calculation:</div>
                    {taskBreakdown.map((task, index) => (
                      <div key={task.id} className="pl-4 border-l-2 border-success/30">
                        <div className="font-medium">{task.name}:</div>
                        <div className="text-foreground">
                          {formatCurrency(task.estimatedCost)} × {task.progress.toFixed(1)}% (work completed) = {formatCurrency(task.taskEV)}
                        </div>
                        <div className="text-xs text-muted-foreground pl-2">
                          Work Progress: {task.progress.toFixed(1)}% (used for EV calculation)
                        </div>
                      </div>
                    ))}
                    <div className="border-t pt-2 mt-2 font-bold text-success">
                      Total EV = {taskBreakdown.map(t => formatCurrency(t.taskEV)).join(' + ')}
                    </div>
                    <div className="text-lg font-bold text-success">
                      Total EV = {formatCurrency(metrics.earnedValue)}
                    </div>
                  </div>
                )}
                
                {metricType === 'ac' && (
                  <div className="space-y-2">
                    <div className="font-bold text-destructive">Actual Cost (AC) Calculation:</div>
                    {taskBreakdown.map((task, index) => (
                      <div key={task.id} className="pl-4 border-l-2 border-destructive/30">
                        <div className="font-medium">{task.name}:</div>
                        <div className="text-foreground">
                          Actual Cost = {formatCurrency(task.taskAC)}
                        </div>
                      </div>
                    ))}
                    <div className="border-t pt-2 mt-2 font-bold text-destructive">
                      Total AC = {taskBreakdown.map(t => formatCurrency(t.taskAC)).join(' + ')}
                    </div>
                    <div className="text-lg font-bold text-destructive">
                      Total AC = {formatCurrency(metrics.actualCost)}
                    </div>
                  </div>
                )}
                
                {metricType === 'sv' && (
                  <div className="space-y-2">
                    <div className="font-bold text-foreground">Schedule Variance (SV) Calculation:</div>
                    <div className="pl-4 space-y-1">
                      <div>EV = {formatCurrency(metrics.earnedValue)}</div>
                      <div>PV = {formatCurrency(metrics.plannedValue)}</div>
                      <div className="border-t pt-2">
                        <strong>SV = EV - PV</strong>
                      </div>
                      <div className="text-lg font-bold">
                        SV = {formatCurrency(metrics.earnedValue)} - {formatCurrency(metrics.plannedValue)}
                      </div>
                      <div className={`text-xl font-bold ${metrics.scheduleVariance >= 0 ? 'text-success' : 'text-destructive'}`}>
                        SV = {formatCurrency(metrics.scheduleVariance)}
                      </div>
                    </div>
                  </div>
                )}
                
                {metricType === 'cv' && (
                  <div className="space-y-2">
                    <div className="font-bold text-gray-700">Cost Variance (CV) Calculation:</div>
                    <div className="pl-4 space-y-1">
                      <div>EV = {formatCurrency(metrics.earnedValue)}</div>
                      <div>AC = {formatCurrency(metrics.actualCost)}</div>
                      <div className="border-t pt-2">
                        <strong>CV = EV - AC</strong>
                      </div>
                      <div className="text-lg font-bold">
                        CV = {formatCurrency(metrics.earnedValue)} - {formatCurrency(metrics.actualCost)}
                      </div>
                      <div className={`text-xl font-bold ${metrics.costVariance >= 0 ? 'text-success' : 'text-destructive'}`}>
                        CV = {formatCurrency(metrics.costVariance)}
                      </div>
                    </div>
                  </div>
                )}
                
                {metricType === 'spi' && (
                  <div className="space-y-2">
                    <div className="font-bold text-gray-700">Schedule Performance Index (SPI) Calculation:</div>
                    <div className="pl-4 space-y-1">
                      <div>EV = {formatCurrency(metrics.earnedValue)}</div>
                      <div>PV = {formatCurrency(metrics.plannedValue)}</div>
                      <div className="border-t pt-2">
                        <strong>SPI = EV ÷ PV</strong>
                      </div>
                      <div className="text-lg font-bold">
                        SPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.plannedValue)}
                      </div>
                      <div className={`text-xl font-bold ${metrics.schedulePerformanceIndex >= 0.9 ? 'text-success' : 'text-destructive'}`}>
                        SPI = {metrics.schedulePerformanceIndex.toFixed(3)}
                      </div>
                    </div>
                  </div>
                )}
                
                {metricType === 'cpi' && (
                  <div className="space-y-2">
                    <div className="font-bold text-gray-700">Cost Performance Index (CPI) Calculation:</div>
                    <div className="pl-4 space-y-1">
                      <div>EV = {formatCurrency(metrics.earnedValue)}</div>
                      <div>AC = {formatCurrency(metrics.actualCost)}</div>
                      <div className="border-t pt-2">
                        <strong>CPI = EV ÷ AC</strong>
                      </div>
                      <div className="text-lg font-bold">
                        CPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.actualCost)}
                      </div>
                      <div className={`text-xl font-bold ${metrics.costPerformanceIndex >= 0.9 ? 'text-success' : 'text-destructive'}`}>
                        CPI = {metrics.costPerformanceIndex.toFixed(3)}
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Task Breakdown */}
              <Card className="mt-4">
                <CardHeader>
                  <CardTitle className="text-lg">Task-by-Task Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {taskBreakdown.map((row) => {
                      const originalTask = tasks.find(t => t.id === row.id)!;
                      const status = calculateTaskStatus(originalTask, new Date());
                      return (
                      <div key={`${row.id}-${status}-${originalTask.progressPercent}`} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="font-medium">{row.name}</div>
                          <div className={`flex items-center gap-2 px-3 py-1 rounded-full border ${getTaskStatusColor(status)}`}>
                            {getTaskStatusIcon(status)}
                            <span className="text-sm font-medium capitalize">{status}</span>
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="text-gray-600">Estimated Cost</div>
                            <div className="font-medium">{formatCurrency(row.estimatedCost)}</div>
                          </div>
                          <div>
                            <div className="text-gray-600">Actual Cost</div>
                            <div className="font-medium">{formatCurrency(row.actualCost)}</div>
                          </div>
                          <div>
                            <div className="text-gray-600">Work Progress</div>
                            <div className="font-medium">{row.progress.toFixed(1)}%</div>
                          </div>
                        </div>

                        {metricType === 'pv' && (
                          <div className="mt-3">
                            <div className="text-sm text-gray-600">Time Progress: {row.timeProgress.toFixed(1)}%</div>
                            <Progress value={row.timeProgress} className="mt-1" />
                            <div className="text-sm text-blue-600 mt-1">
                              PV Contribution: {formatCurrency(row.taskPV)}
                            </div>
                          </div>
                        )}

                        {metricType === 'ev' && (
                          <div className="mt-3">
                            <div className="text-sm text-gray-600">Work Progress: {row.progress.toFixed(1)}%</div>
                            <Progress value={row.progress} className="mt-1" />
                            <div className="text-sm text-success mt-1">
                              EV Contribution: {formatCurrency(row.taskEV)}
                            </div>
                          </div>
                        )}

                        {metricType === 'ac' && (
                          <div className="mt-3">
                            <div className="text-sm text-destructive">
                              AC Contribution: {formatCurrency(row.taskAC)}
                            </div>
                          </div>
                        )}

                        {(metricType === 'sv' || metricType === 'cv' || metricType === 'spi' || metricType === 'cpi') && (
                          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <span className="text-primary">PV: {formatCurrency(row.taskPV)}</span>
                            </div>
                            <div>
                              <span className="text-success">EV: {formatCurrency(row.taskEV)}</span>
                            </div>
                            <div>
                              <span className="text-destructive">AC: {formatCurrency(row.taskAC)}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    )})}
                  </div>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </CollapsibleContent>
      </Collapsible>

          {/* Interpretation Guide */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">How to Interpret This Metric</CardTitle>
            </CardHeader>
            <CardContent>
              {metricType === 'pv' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Planned Value (PV)</strong> shows how much work should have been completed by today according to your original schedule.</p>
                  <p>• <strong>High PV:</strong> You planned to complete a lot of work by now</p>
                  <p>• <strong>Low PV:</strong> You planned to complete less work by this point</p>
                  <p>• <strong>Time-based calculation:</strong> Based on how much time has passed for each task</p>
                </div>
              )}
              
              {metricType === 'ev' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Earned Value (EV)</strong> shows the value of work actually completed, measured in budget terms.</p>
                  <p>• <strong>High EV:</strong> You've completed a lot of valuable work</p>
                  <p>• <strong>Low EV:</strong> Less work has been completed than planned</p>
                  <p>• <strong>Progress-based calculation:</strong> Based on actual completion percentages</p>
                </div>
              )}

              {metricType === 'ac' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Actual Cost (AC)</strong> shows how much money you've actually spent on the project.</p>
                  <p>• <strong>High AC:</strong> You've spent more money than expected</p>
                  <p>• <strong>Low AC:</strong> You've spent less than budgeted</p>
                  <p>• <strong>Cost tracking:</strong> Sum of all actual expenses reported</p>
                </div>
              )}

              {metricType === 'sv' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Schedule Variance (SV)</strong> compares earned value to planned value.</p>
                  <p>• <strong>Positive SV:</strong> Ahead of schedule (EV greater than PV)</p>
                  <p>• <strong>Negative SV:</strong> Behind schedule (EV less than PV)</p>
                  <p>• <strong>Zero SV:</strong> Exactly on schedule (EV equals PV)</p>
                </div>
              )}

              {metricType === 'cv' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Cost Variance (CV)</strong> compares earned value to actual costs.</p>
                  <p>• <strong>Positive CV:</strong> Under budget (EV greater than AC)</p>
                  <p>• <strong>Negative CV:</strong> Over budget (EV less than AC)</p>
                  <p>• <strong>Zero CV:</strong> Exactly on budget (EV equals AC)</p>
                </div>
              )}

              {metricType === 'spi' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Schedule Performance Index (SPI)</strong> shows schedule efficiency as a ratio.</p>
                  <p>• <strong>SPI above 1.0:</strong> Ahead of schedule</p>
                  <p>• <strong>SPI equals 1.0:</strong> Exactly on schedule</p>
                  <p>• <strong>SPI below 1.0:</strong> Behind schedule</p>
                  <p>• <strong>Example:</strong> SPI of 0.8 means you're getting 80% of planned work done</p>
                </div>
              )}

              {metricType === 'cpi' && (
                <div className="space-y-2 text-sm">
                  <p><strong>Cost Performance Index (CPI)</strong> shows cost efficiency as a ratio.</p>
                  <p>• <strong>CPI above 1.0:</strong> Under budget (getting more value per dollar)</p>
                  <p>• <strong>CPI equals 1.0:</strong> Exactly on budget</p>
                  <p>• <strong>CPI below 1.0:</strong> Over budget (getting less value per dollar)</p>
                  <p>• <strong>Example:</strong> CPI of 0.8 means you're getting 80 cents of value per dollar spent</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}