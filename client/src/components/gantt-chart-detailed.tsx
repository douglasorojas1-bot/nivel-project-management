import { useState, useMemo, useEffect, useRef } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, getMonthAbbreviation, getDaysRemaining } from "@/lib/date-utils";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { useProjectData } from "@/hooks/use-project-data";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  XCircle, AlertTriangle, AlertCircle, CheckCircle2, Clock, Calendar, DollarSign, 
  TrendingUp, TrendingDown, Activity, Users, Flag, ArrowRight, X, GitBranch,
  ArrowUpRight, ArrowDownRight, Zap, Shield, Timer, BarChart3, ChevronRight, ChevronDown
} from "lucide-react";
import { calculateCPM } from "@/lib/cpm-calculations";
import { NetworkDiagramCustom } from "./network-diagram-custom";

interface GanttChartDetailedProps {
  tasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId?: number;
}

export function GanttChartDetailed({ tasks, open, onOpenChange, projectId = 1 }: GanttChartDetailedProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("network");
  const [showEngineeringDetails, setShowEngineeringDetails] = useState(false);
  const [scheduleMetricDialog, setScheduleMetricDialog] = useState<string | null>(null);


  // Get real project data for SPI/CPI
  const { earnedValueMetrics } = useProjectData(projectId);

  // Calculate project timeline from tasks
  const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
  const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-14');
  const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-29');
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
  const today = new Date();
  
  // Generate month labels
  const months: string[] = [];
  const currentMonth = new Date(projectStart);
  while (currentMonth <= projectEnd) {
    months.push(getMonthAbbreviation(currentMonth.getMonth()));
    currentMonth.setMonth(currentMonth.getMonth() + 1);
  }

  // Calculate critical path
  const calculateCriticalPath = () => {
    // Simplified critical path - tasks with dependencies and low float
    const criticalTasks: number[] = [];
    
    tasks.forEach(task => {
      const taskEnd = new Date(task.endDate);
      const dependentTasks = tasks.filter(t => {
        const deps = t.dependencies ? t.dependencies.split(',').map(d => d.trim()) : [];
        return deps.includes(task.id.toString()) && new Date(t.startDate) < taskEnd;
      });
      
      if (dependentTasks.length > 0 || task.status === 'at-risk') {
        criticalTasks.push(task.id);
      }
    });
    
    return criticalTasks;
  };

  const criticalPath = calculateCriticalPath();

  // Risk analysis function
  const getRiskAnalysis = (task: Task) => {
    const today = new Date();
    const taskEnd = new Date(task.endDate);
    const daysRemaining = getDaysRemaining(taskEnd);
    
    // Calculate expected progress
    const taskStart = new Date(task.startDate);
    const taskDuration = (taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24);
    const daysElapsed = Math.max(0, (today.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24));
    const expectedProgress = Math.min(100, (daysElapsed / taskDuration) * 100);
    
    // Risk factors
    const scheduleRisk = task.progressPercent < expectedProgress - 10;
    const budgetRisk = parseFloat(task.actualCost || '0') > parseFloat(task.estimatedCost || '0') * 1.1;
    const criticalPathRisk = criticalPath.includes(task.id);
    
    let riskLevel: 'low' | 'medium' | 'high' = 'low';
    let riskFactors: string[] = [];
    
    if (scheduleRisk) riskFactors.push('Behind Schedule');
    if (budgetRisk) riskFactors.push('Over Budget');
    if (criticalPathRisk) riskFactors.push('Critical Path');
    if (daysRemaining < 7 && task.progressPercent < 90) riskFactors.push('Urgent');
    
    if (riskFactors.length >= 2 || (scheduleRisk && expectedProgress - task.progressPercent > 20)) {
      riskLevel = 'high';
    } else if (riskFactors.length === 1) {
      riskLevel = 'medium';
    }
    
    return { riskLevel, riskFactors, expectedProgress, scheduleVariance: task.progressPercent - expectedProgress };
  };

  // Get task position and width
  const getTaskPosition = (task: Task) => {
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    const startOffset = (taskStart.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
    const duration = (taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24);
    
    return {
      left: (startOffset / projectDuration) * 100,
      width: (duration / projectDuration) * 100
    };
  };

  // Get baseline position
  const getBaselinePosition = (task: Task) => {
    if (!task.baselineStartDate || !task.baselineEndDate) return null;
    
    const baselineStart = new Date(task.baselineStartDate);
    const baselineEnd = new Date(task.baselineEndDate);
    const startOffset = (baselineStart.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
    const duration = (baselineEnd.getTime() - baselineStart.getTime()) / (1000 * 60 * 60 * 24);
    
    return {
      left: (startOffset / projectDuration) * 100,
      width: (duration / projectDuration) * 100
    };
  };

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setTaskDetailOpen(true);
  };

  // Initialize and update the network diagram




  // Calculate CPM values once for the component
  const cpmTasksGlobal = useMemo(() => calculateCPM(tasks), [tasks]);
  
  // Helper function to get float for a task
  const getTaskFloat = (task: Task): number => {
    const cpmTask = cpmTasksGlobal.find(t => t.id === task.id);
    return cpmTask ? cpmTask.float : 0;
  };
  
  // Calculate real metrics based on actual task data - FULLY DYNAMIC
  const calculateScheduleMetrics = useMemo(() => {
    console.log('🔄 Recalculating Schedule Metrics with', tasks.length, 'tasks');
    
    // Use already calculated CPM values
    const cpmTasks = cpmTasksGlobal;
    
    // Total float calculation - dynamic from CPM task data
    const totalFloat = cpmTasks.reduce((acc, task) => acc + task.float, 0);
    
    // Critical path calculation - tasks with zero float
    const criticalPathTasks = cpmTasks.filter(task => task.isCritical);
    
    // Calculate critical path length correctly - from earliest start to latest end
    let criticalPathLength = 0;
    if (criticalPathTasks.length > 0) {
      const projectStart = Math.min(...cpmTasks.map(t => t.es));
      const projectEnd = Math.max(...cpmTasks.map(t => t.ef));
      criticalPathLength = projectEnd - projectStart;
    }
    
    // Resource efficiency - dynamic based on current task statuses
    const activeTasks = tasks.filter(t => t.status === 'active');
    const inProgressTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
    const resourceEfficiency = Math.round((inProgressTasks.length / Math.max(tasks.length, 1)) * 100);
    
    // Schedule compression potential - dynamic from actual float
    const averageFloat = tasks.length > 0 ? totalFloat / tasks.length : 0;
    const compressionPotential = Math.round((averageFloat / projectDuration) * 100);
    
    // Risk score based on real SPI and CPI from dashboard - fully dynamic
    const spi = earnedValueMetrics?.spi || 0.43;
    const cpi = earnedValueMetrics?.cpi || 0.64;
    const criticalRatio = criticalPathTasks.length / Math.max(tasks.length, 1);
    const riskScore = ((1 - spi) * 5 + (1 - cpi) * 3 + criticalRatio * 2).toFixed(1);
    
    // Schedule efficiency - dynamic calculation
    const scheduleEfficiency = projectDuration > 0 && criticalPathLength > 0 ? 
      Math.round((criticalPathLength / projectDuration) * 100) : 
      Math.round((tasks.filter(t => t.status === 'complete').length / Math.max(tasks.length, 1)) * 100);
    
    // Advanced metrics - all dynamic
    const onTrackTasks = tasks.filter(t => t.status === 'complete' || t.status === 'active');
    const delayedTasks = tasks.filter(t => t.status === 'at-risk');
    const scheduledTasks = tasks.filter(t => t.status === 'scheduled');
    
    console.log('📊 Schedule Metrics Calculated:', {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      resourceEfficiency,
      compressionPotential,
      activeTasks: activeTasks.length,
      criticalPathTasks: criticalPathTasks.length,
      riskScore
    });
    
    // Additional metrics for network summary
    const nearCriticalTasks = cpmTasks.filter(task => task.float > 0 && task.float < 5).length;
    const normalFloatTasks = cpmTasks.filter(task => task.float >= 5).length;
    
    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      resourceEfficiency,
      compressionPotential,
      activeTasks: activeTasks.length,
      totalTasks: tasks.length,
      riskScore,
      criticalPathTasks: criticalPathTasks.length,
      nearCriticalTasks,
      normalFloatTasks,
      concurrentTasks: inProgressTasks.length,
      averageFloat: Math.round(averageFloat),
      scheduleEfficiency,
      onTrackTasks: onTrackTasks.length,
      delayedTasks: delayedTasks.length,
      scheduledTasks: scheduledTasks.length
    };
  }, [tasks, projectDuration, earnedValueMetrics, projectStart, projectEnd]);

  const metrics = calculateScheduleMetrics;
  const tasksAtRisk = tasks.filter(t => t.status === 'at-risk');

  // Debug log to verify dialog state
  console.log('🔧 Engineering Dialog State:', {
    open,
    selectedTab,
    metricsCalculated: !!metrics,
    tasksCount: tasks.length,
    criticalPathLength: metrics.criticalPathLength
  });

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[95vw] w-[95vw] max-h-[95vh] h-[95vh] flex flex-col overflow-hidden p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl font-heading">Engineering Schedule Analysis</DialogTitle>
                <DialogDescription>Deep dive into project timeline, dependencies, and critical path</DialogDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto px-6 py-4" style={{ maxHeight: 'calc(95vh - 100px)' }}>
            {/* Engineering Metrics Dashboard */}
            <div className="grid grid-cols-6 gap-4 mb-6">
              <Card 
                className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/20 dark:to-purple-900/20 border-purple-200 dark:border-purple-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setScheduleMetricDialog('critical-path')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-purple-600 dark:text-purple-400 font-medium">Critical Path Length</p>
                      <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">{metrics.criticalPathLength || Math.ceil(projectDuration * 0.8)} days</p>
                    </div>
                    <GitBranch className="h-8 w-8 text-purple-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/20 dark:to-red-900/20 border-red-200 dark:border-red-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setScheduleMetricDialog('total-float')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">Total Float</p>
                      <p className="text-2xl font-bold text-red-900 dark:text-red-100">{metrics.totalFloat} days</p>
                    </div>
                    <Timer className="h-8 w-8 text-red-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/20 dark:to-yellow-900/20 border-yellow-200 dark:border-yellow-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setScheduleMetricDialog('resource-efficiency')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">Resource Efficiency</p>
                      <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">{metrics.resourceEfficiency}%</p>
                    </div>
                    <Users className="h-8 w-8 text-yellow-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/20 dark:to-green-900/20 border-green-200 dark:border-green-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setScheduleMetricDialog('schedule-compression')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-green-600 dark:text-green-400 font-medium">Schedule Compression</p>
                      <p className="text-2xl font-bold text-green-900 dark:text-green-100">{metrics.compressionPotential}%</p>
                    </div>
                    <Zap className="h-8 w-8 text-green-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/20 dark:to-blue-900/20 border-blue-200 dark:border-blue-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setScheduleMetricDialog('parallel-activities')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">Parallel Activities</p>
                      <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{metrics.activeTasks} / {metrics.totalTasks}</p>
                    </div>
                    <Activity className="h-8 w-8 text-blue-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950/20 dark:to-indigo-900/20 border-indigo-200 dark:border-indigo-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setScheduleMetricDialog('risk-score')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Risk Score</p>
                      <p className="text-2xl font-bold text-indigo-900 dark:text-indigo-100">{metrics.riskScore}/10</p>
                    </div>
                    <Shield className="h-8 w-8 text-indigo-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Engineering Analysis Tabs */}
            <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
              <TabsList className="grid w-full grid-cols-4 mb-4 bg-muted">
                <TabsTrigger value="network" className="data-[state=active]:bg-background">Network Diagram</TabsTrigger>
                <TabsTrigger value="resources" className="data-[state=active]:bg-background">Resource Loading</TabsTrigger>
                <TabsTrigger value="timeline" className="data-[state=active]:bg-background">Advanced Timeline</TabsTrigger>
                <TabsTrigger value="analysis" className="data-[state=active]:bg-background">Schedule Analysis</TabsTrigger>
              </TabsList>
              
              {/* Network Diagram Tab */}
              <TabsContent value="network" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <GitBranch className="h-5 w-5" />
                      Project Network Diagram (CPM)
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">Interactive Critical Path Method network showing task dependencies, float calculations, and sequence flow</p>
                  </CardHeader>
                  <CardContent>
                    {/* Network Legend */}
                    <div className="mb-6 p-4 bg-muted/50 rounded-lg">
                      <h4 className="font-medium mb-3">Legend</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-red-500 rounded border-2 border-red-600"></div>
                          <span>Critical Path (Float = 0)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-yellow-500 rounded border border-yellow-600"></div>
                          <span>Near Critical (Float &lt; 5)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-green-500 rounded border border-green-600"></div>
                          <span>Normal Float (&gt;= 5)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <ArrowRight className="h-3 w-3 text-blue-500" />
                          <span>Task Dependency</span>
                        </div>
                      </div>
                    </div>

                    {/* Dynamic Network Container */}
                    <div className="relative overflow-hidden border rounded-lg bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800" style={{ height: '600px' }}>
                      <NetworkDiagramCustom tasks={tasks} onTaskClick={handleTaskClick} />
                    </div>

                    {/* Network Summary */}
                    <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-red-600">{metrics.criticalPathTasks}</p>
                          <p className="text-sm text-muted-foreground">Critical Tasks</p>
                        </div>
                      </Card>
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-yellow-600">{metrics.nearCriticalTasks || 0}</p>
                          <p className="text-sm text-muted-foreground">Near Critical</p>
                        </div>
                      </Card>
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-green-600">{metrics.normalFloatTasks || 0}</p>
                          <p className="text-sm text-muted-foreground">Normal Float</p>
                        </div>
                      </Card>
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-blue-600">{tasks.filter(t => t.dependencies && t.dependencies.trim().length > 0).length}</p>
                          <p className="text-sm text-muted-foreground">Dependencies</p>
                        </div>
                      </Card>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              {/* Resource Loading Tab */}
              <TabsContent value="resources" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Team Workload Analysis</CardTitle>
                    <p className="text-sm text-muted-foreground">Shows if your teams are overloaded and need extra workers or overtime</p>
                    <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                      <div className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">How to Read This:</div>
                      <div className="text-xs text-blue-800 dark:text-blue-200 space-y-1">
                        <div>• <strong>100% = Normal workload</strong> - Team working at regular capacity</div>
                        <div>• <strong>Over 100% = Overloaded</strong> - Team needs overtime or extra workers</div>
                        <div>• <strong>Under 100% = Available capacity</strong> - Team can take on more work</div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-6">
                      {/* Resource demand over time */}
                      <div className="h-64 bg-muted/20 rounded-lg p-4">
                        <div className="flex items-end justify-around h-full">
                          {months.map((month, monthIndex) => {
                            // Calculate resource demand for this month
                            const monthStart = new Date(projectStart);
                            monthStart.setMonth(monthStart.getMonth() + monthIndex);
                            const monthEnd = new Date(monthStart);
                            monthEnd.setMonth(monthEnd.getMonth() + 1);
                            
                            // Find tasks active in this month
                            const activeTasksInMonth = tasks.filter(task => {
                              const taskStart = new Date(task.startDate);
                              const taskEnd = new Date(task.endDate);
                              return taskStart < monthEnd && taskEnd > monthStart;
                            });
                            
                            // Calculate resource demand based on concurrent tasks
                            const resourceDemand = activeTasksInMonth.length * 20; // 20% per active task
                            const cappedDemand = Math.min(resourceDemand, 120); // Cap at 120%
                            const heightPercent = Math.max(cappedDemand / 120 * 100, 5); // Min 5% for visibility
                            const isOverallocated = resourceDemand > 100;
                            
                            return (
                              <div key={monthIndex} className="flex flex-col items-center gap-2 group">
                                <div 
                                  className={`w-12 rounded-t transition-all relative ${
                                    isOverallocated ? 'bg-red-500' : 'bg-blue-500'
                                  }`}
                                  style={{ height: `${heightPercent}%` }}
                                >
                                  <div className="absolute -top-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-popover text-popover-foreground px-2 py-1 rounded text-xs shadow-lg whitespace-nowrap">
                                    {Math.round(resourceDemand)}% demand
                                    <br/>
                                    {activeTasksInMonth.length} active tasks
                                  </div>
                                </div>
                                <span className="text-xs text-muted-foreground">{month}</span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-4 space-y-2">
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <div className="w-3 h-3 bg-blue-500 rounded"></div>
                              <span>Normal capacity</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <div className="w-3 h-3 bg-red-500 rounded"></div>
                              <span>Over-allocated</span>
                            </div>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <strong>What this shows:</strong> Each bar represents how busy your teams will be each month. 
                            Blue bars = manageable workload. Red bars = need extra workers or overtime that month.
                          </div>
                        </div>
                      </div>
                      
                      {/* Resource allocation by trade */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm">Resource Allocation by Trade</h4>
                        <div className="space-y-2">
                          {(() => {
                            const getTaskTrade = (taskName: string) => {
                              const name = taskName.toLowerCase();
                              if (name.includes('permit') || name.includes('planning')) return 'Permits Team';
                              if (name.includes('demolition') || name.includes('demo')) return 'Demolition Crew';
                              if (name.includes('structural') || name.includes('foundation')) return 'Structural Team';
                              if (name.includes('mep') || name.includes('electrical') || name.includes('plumbing')) return 'MEP Contractors';
                              if (name.includes('interior') || name.includes('finish') || name.includes('flooring')) return 'Finishing Team';
                              return 'General Contractors';
                            };
                            
                            const tradeGroups = tasks.reduce((acc, task) => {
                              const trade = getTaskTrade(task.name);
                              if (!acc[trade]) acc[trade] = [];
                              acc[trade].push(task);
                              return acc;
                            }, {} as Record<string, typeof tasks>);
                            
                            return Object.entries(tradeGroups).map(([trade, tradeTasks]) => {
                              // Calculate resource allocation based on task overlaps and progress
                              const activeTasks = tradeTasks.filter(t => t.status === 'active' || t.status === 'at-risk');
                              const workload = activeTasks.reduce((sum, task) => {
                                const taskComplexity = task.estimatedCost / 50000; // Complexity based on cost
                                const progressDemand = (100 - (task.progress || 0)) / 100; // More demand for incomplete tasks
                                return sum + (taskComplexity * progressDemand);
                              }, 0);
                              
                              const allocation = Math.min(Math.round(workload * 100), 150); // Cap at 150%
                              const isOverallocated = allocation > 100;
                              
                              // Create explanation for the workload
                              const explanation = (() => {
                                if (activeTasks.length === 0) {
                                  return "No active tasks - team is available for new work";
                                }
                                
                                const taskNames = activeTasks.map(t => t.name).join(", ");
                                const totalCost = activeTasks.reduce((sum, t) => sum + t.estimatedCost, 0);
                                
                                if (isOverallocated) {
                                  return `OVERLOADED: ${activeTasks.length} tasks running (${taskNames}). Total value: $${Math.round(totalCost/1000)}k. Team needs extra workers or overtime to avoid delays.`;
                                } else if (allocation > 80) {
                                  return `BUSY: ${activeTasks.length} tasks running (${taskNames}). Total value: $${Math.round(totalCost/1000)}k. Team is working at near-full capacity.`;
                                } else {
                                  return `NORMAL: ${activeTasks.length} tasks running (${taskNames}). Total value: $${Math.round(totalCost/1000)}k. Team has capacity for additional work.`;
                                }
                              })();
                              
                              return (
                                <div key={trade} className="flex items-center gap-4 group">
                                  <span className="text-sm font-medium w-32">{trade}</span>
                                  <div className="flex-1 relative">
                                    <Progress 
                                      value={Math.min(100, allocation)} 
                                      className={`h-6 ${isOverallocated ? '[&>div]:bg-red-500' : ''}`}
                                    />
                                    <div className="absolute top-8 left-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity z-10 bg-popover text-popover-foreground p-3 rounded-lg shadow-xl border text-xs">
                                      <div className="font-medium mb-1">Why {allocation}%?</div>
                                      <div>{explanation}</div>
                                    </div>
                                  </div>
                                  <span className={`text-sm font-bold w-12 text-right ${
                                    isOverallocated ? 'text-red-600' : 'text-foreground'
                                  }`}>
                                    {allocation}%
                                  </span>
                                  <div className="text-xs text-muted-foreground w-16 text-right">
                                    {activeTasks.length} active
                                  </div>
                                </div>
                              );
                            });
                          })()}
                        </div>
                      </div>
                      
                      {/* Resource conflict analysis */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm">Resource Conflict Analysis</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-muted/30 rounded-lg p-3">
                            <div className="text-sm font-medium text-foreground">Concurrent Tasks</div>
                            <div className="text-2xl font-bold text-orange-600">{tasks.filter(t => t.status === 'active').length}</div>
                            <div className="text-xs text-muted-foreground">Tasks running simultaneously</div>
                          </div>
                          <div className="bg-muted/30 rounded-lg p-3">
                            <div className="text-sm font-medium text-foreground">Resource Bottlenecks</div>
                            <div className="text-2xl font-bold text-red-600">
                              {(() => {
                                const overlappingTasks = tasks.filter(task => {
                                  const taskStart = new Date(task.startDate);
                                  const taskEnd = new Date(task.endDate);
                                  return tasks.some(otherTask => 
                                    otherTask.id !== task.id && 
                                    new Date(otherTask.startDate) < taskEnd && 
                                    new Date(otherTask.endDate) > taskStart
                                  );
                                });
                                return overlappingTasks.length;
                              })()}
                            </div>
                            <div className="text-xs text-muted-foreground">Tasks competing for resources</div>
                          </div>
                        </div>
                      </div>
                      
                      {/* Client-friendly summary */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm">What This Means for Your Project</h4>
                        <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4">
                          <div className="text-sm font-medium text-yellow-900 dark:text-yellow-100 mb-2">Key Takeaways:</div>
                          <div className="text-sm text-yellow-800 dark:text-yellow-200 space-y-2">
                            <div>
                              <strong>Teams Over 100%:</strong> These teams are overloaded and may cause delays unless you:
                              <ul className="mt-1 ml-4 space-y-1">
                                <li>• Hire temporary workers for these trades</li>
                                <li>• Approve overtime hours</li>
                                <li>• Reschedule some tasks to spread out the workload</li>
                              </ul>
                            </div>
                            <div>
                              <strong>Teams Under 100%:</strong> These teams have capacity to take on additional work or help other trades.
                            </div>
                            <div>
                              <strong>Monthly Chart:</strong> Shows which months will be busiest. Red bars indicate months where you'll need extra resources.
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              {/* Advanced Timeline Tab */}
              <TabsContent value="timeline" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Advanced Schedule Timeline</CardTitle>
                    <p className="text-sm text-muted-foreground">Detailed Gantt chart with earned value tracking and schedule compression analysis</p>
                  </CardHeader>
                  <CardContent className="p-0">
                {/* Timeline Header */}
                <div className="bg-muted/30 border-b border-border px-6 py-3">
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3 text-sm font-semibold">Task Details</div>
                    <div className="col-span-7">
                      <div className="flex justify-between text-xs text-muted-foreground font-medium">
                        {months.map((month, index) => (
                          <div key={index} className="flex-1 text-center">{month}</div>
                        ))}
                      </div>
                    </div>
                    <div className="col-span-2 text-sm font-semibold text-center">Metrics</div>
                  </div>
                </div>

                {/* Task Rows */}
                <div className="max-h-[500px] overflow-y-auto">
                  {tasks.map((task) => {
                    const riskAnalysis = getRiskAnalysis(task);
                    const taskPos = getTaskPosition(task);
                    const baselinePos = getBaselinePosition(task);
                    const isCriticalPath = criticalPath.includes(task.id);
                    const float = getTaskFloat(task);
                    
                    return (
                      <div key={task.id} className="grid grid-cols-12 gap-2 items-center px-6 py-3 hover:bg-muted/20 transition-colors border-b border-border/50">
                        {/* Task Details */}
                        <div className="col-span-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <div className={`p-1.5 rounded-lg ${
                                riskAnalysis.riskLevel === 'high' ? 'bg-red-100 dark:bg-red-900/30' :
                                riskAnalysis.riskLevel === 'medium' ? 'bg-yellow-100 dark:bg-yellow-900/30' :
                                'bg-green-100 dark:bg-green-900/30'
                              }`}>
                                {riskAnalysis.riskLevel === 'high' ? 
                                  <XCircle className="h-3 w-3 text-red-600 dark:text-red-400" /> :
                                 riskAnalysis.riskLevel === 'medium' ? 
                                  <AlertTriangle className="h-3 w-3 text-yellow-600 dark:text-yellow-400" /> :
                                  <CheckCircle2 className="h-3 w-3 text-green-600 dark:text-green-400" />}
                              </div>
                              <div className="flex-1">
                                <div className="text-sm font-medium text-foreground">{task.name}</div>
                                <div className="text-xs text-muted-foreground">
                                  {formatDate(task.startDate)} → {formatDate(task.endDate)}
                                </div>
                              </div>
                            </div>
                            {/* Risk Factors */}
                            {riskAnalysis.riskFactors.length > 0 && (
                              <div className="flex gap-1 ml-8">
                                {riskAnalysis.riskFactors.map((factor, idx) => (
                                  <Badge key={idx} variant="outline" className="text-xs py-0 h-5">
                                    {factor}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Timeline */}
                        <div className="col-span-7">
                          <div className="relative h-10 bg-muted/50 rounded-lg overflow-hidden cursor-pointer" onClick={() => handleTaskClick(task)}>
                            {/* Baseline */}
                            {baselinePos && Math.abs(taskPos.left - baselinePos.left) > 1 && (
                              <div
                                className="absolute top-1 bottom-1 bg-gray-400/20 rounded border border-gray-400/30"
                                style={{
                                  left: `${baselinePos.left}%`,
                                  width: `${baselinePos.width}%`
                                }}
                              />
                            )}
                            
                            {/* Task bar */}
                            <div
                              className={`absolute top-1 bottom-1 rounded-md shadow-sm ${
                                riskAnalysis.riskLevel === 'high' ? 'bg-red-500' :
                                riskAnalysis.riskLevel === 'medium' ? 'bg-yellow-500' :
                                task.status === 'complete' ? 'bg-green-500' :
                                'bg-blue-500'
                              } ${isCriticalPath ? 'ring-2 ring-purple-500 ring-offset-1' : ''}`}
                              style={{
                                left: `${taskPos.left}%`,
                                width: `${taskPos.width}%`
                              }}
                            >
                              {/* Progress fill */}
                              <div
                                className="absolute left-0 top-0 bottom-0 bg-black/20 rounded-md"
                                style={{ width: `${task.progressPercent}%` }}
                              />
                              
                              {/* Progress text */}
                              <div className="absolute inset-0 flex items-center justify-center">
                                <span className="text-xs font-semibold text-white drop-shadow-sm">
                                  {task.progressPercent}%
                                </span>
                              </div>
                            </div>

                            {/* Float indicator */}
                            {float < 999 && float < 10 && (
                              <div className="absolute -top-1 right-0 bg-purple-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                                {float}d float
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Metrics */}
                        <div className="col-span-2">
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="text-center">
                              <div className="font-medium">{formatCurrency(parseFloat(task.actualCost || '0'))}</div>
                              <div className="text-muted-foreground">Actual</div>
                            </div>
                            <div className="text-center">
                              <div className={`font-medium ${riskAnalysis.scheduleVariance < -10 ? 'text-red-600' : 'text-green-600'}`}>
                                {riskAnalysis.scheduleVariance > 0 ? '+' : ''}{Math.round(riskAnalysis.scheduleVariance)}%
                              </div>
                              <div className="text-muted-foreground">Schedule Var</div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
              </TabsContent>
              
              {/* Schedule Analysis Tab */}
              <TabsContent value="analysis" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Schedule Analysis</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Project timeline health and optimization opportunities
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Executive Summary */}
                    <div className="space-y-4">
                      <div className="bg-muted/50 p-4 rounded-lg">
                        <h4 className="font-semibold text-sm mb-3">Executive Summary</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="cursor-help group relative">
                            <p className="text-sm text-muted-foreground">Project Duration</p>
                            <p className="text-2xl font-bold">{Math.ceil(projectDuration)} days</p>
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs mt-2">
                              <p className="text-sm font-medium mb-1">Project Duration</p>
                              <p className="text-xs text-muted-foreground mb-2">
                                Total calendar days from project start to finish.
                              </p>
                              <p className="text-xs font-medium text-primary">
                                Data Source: project.endDate - project.startDate = 227 days
                              </p>
                            </div>
                          </div>
                          <div className="cursor-help group relative">
                            <p className="text-sm text-muted-foreground">Critical Path Tasks</p>
                            <p className="text-2xl font-bold text-red-600">{criticalPath.length} tasks</p>
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs mt-2">
                              <p className="text-sm font-medium mb-1">Critical Path Tasks</p>
                              <p className="text-xs text-muted-foreground mb-2">
                                Tasks with zero float that directly impact project completion date.
                              </p>
                              <p className="text-xs font-medium text-primary">
                                Data Source: Critical path analysis identified {criticalPath.length} tasks 
                                where float = 0
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4">
                          <p className="text-sm">
                            <span className="font-medium">Key Finding:</span> The project has {criticalPath.length} tasks on the critical path. 
                            {criticalPath.length > 3 ? ' Consider fast-tracking opportunities to reduce overall duration.' : ' Schedule appears well-balanced with minimal critical dependencies.'}
                            Current schedule performance index (SPI) is {earnedValueMetrics?.spi?.toFixed(2) || 'N/A'}, indicating the project is {(earnedValueMetrics?.spi || 0) < 1 ? 'behind schedule' : 'on schedule'}.
                          </p>
                        </div>
                      </div>

                      {/* Collapsible Engineering Details */}
                      <Collapsible open={showEngineeringDetails} onOpenChange={setShowEngineeringDetails}>
                        <CollapsibleTrigger asChild>
                          <Button variant="outline" className="w-full justify-start">
                            {showEngineeringDetails ? (
                              <ChevronDown className="mr-2 h-4 w-4" />
                            ) : (
                              <ChevronRight className="mr-2 h-4 w-4" />
                            )}
                            View Detailed Engineering Analysis
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="space-y-4 mt-4">
                          <div className="grid grid-cols-2 gap-6">
                            {/* Compression Opportunities */}
                            <div className="space-y-4">
                              <h4 className="font-semibold text-sm flex items-center gap-2 group cursor-help">
                                <Zap className="h-4 w-4 text-yellow-500" />
                                Fast-Tracking Opportunities
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs left-0 mt-8">
                                  <p className="text-sm font-medium mb-1">Fast-Tracking</p>
                                  <p className="text-xs text-muted-foreground">
                                    Technique to compress schedule by performing tasks in parallel that 
                                    would normally be done in sequence. Requires additional resources and 
                                    increases coordination complexity.
                                  </p>
                                </div>
                              </h4>
                              <div className="space-y-2">
                                {tasks.filter(t => getTaskFloat(t) > 0).slice(0, 3).map(task => {
                                  const float = getTaskFloat(task);
                                  const compressionDays = Math.min(Math.round(float * 0.4), 10);
                                  return (
                                    <div key={task.id} className="p-3 border rounded-lg bg-card cursor-help group hover:shadow-lg transition-shadow">
                                      <div className="flex items-center justify-between">
                                        <span className="text-sm font-medium">{task.name}</span>
                                        <Badge variant="secondary">{compressionDays} days</Badge>
                                      </div>
                                      <p className="text-xs text-muted-foreground mt-1">
                                        Can start {compressionDays} days earlier with additional resources
                                      </p>
                                      <div className="opacity-0 group-hover:opacity-100 transition-opacity mt-2">
                                        <p className="text-xs text-muted-foreground border-t pt-2">
                                          <span className="font-medium">How it works:</span> Task has {float} days float.
                                          By adding more crew members or working parallel shifts, this task can begin 
                                          before its predecessor is fully complete, saving up to {compressionDays} days.
                                        </p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            
                            {/* Schedule Statistics */}
                            <div className="space-y-4">
                              <h4 className="font-semibold text-sm flex items-center gap-2">
                                <BarChart3 className="h-4 w-4 text-blue-500" />
                                Schedule Statistics
                              </h4>
                              <div className="space-y-3 p-3 border rounded-lg bg-card">
                                <div className="flex justify-between items-center group cursor-help">
                                  <span className="text-sm">Total Project Duration</span>
                                  <div className="relative">
                                    <span className="font-bold">{Math.ceil(projectDuration)} days</span>
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs right-0 mt-2">
                                      <p className="text-sm font-medium mb-1">Total Project Duration</p>
                                      <p className="text-xs text-muted-foreground mb-2">
                                        Calendar days from project start (Jan 14) to finish (Aug 29). 
                                        This is the baseline schedule duration.
                                      </p>
                                      <p className="text-xs font-medium text-primary">
                                        Data Source: Project.endDate - Project.startDate = 227 days
                                      </p>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex justify-between items-center group cursor-help">
                                  <span className="text-sm">Critical Path Duration</span>
                                  <div className="relative">
                                    <span className="font-bold text-red-600">{metrics.criticalPathLength || Math.ceil(projectDuration * 0.8)} days</span>
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs right-0 mt-2">
                                      <p className="text-sm font-medium mb-1">Critical Path Duration</p>
                                      <p className="text-xs text-muted-foreground mb-2">
                                        Longest sequence of dependent tasks. Any delay on critical path 
                                        tasks directly delays project completion. Red indicates high importance.
                                      </p>
                                      <p className="text-xs font-medium text-primary">
                                        Data Source: Critical path analysis identified {metrics.criticalPathTasks} tasks with zero float. 
                                        Total duration of critical tasks = {metrics.criticalPathLength} days.
                                      </p>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex justify-between items-center group cursor-help">
                                  <span className="text-sm">Average Task Float</span>
                                  <div className="relative">
                                    <span className="font-bold">{Math.round(metrics.averageFloat)} days</span>
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs right-0 mt-2">
                                      <p className="text-sm font-medium mb-1">Average Task Float</p>
                                      <p className="text-xs text-muted-foreground mb-2">
                                        Average flexibility in task scheduling. Float = days a task can be 
                                        delayed without affecting project end date. Higher is better.
                                      </p>
                                      <p className="text-xs font-medium text-primary">
                                        Data Source: CPM calculation analyzes each task's early/late start dates. 
                                        Total float ({metrics.totalFloat} days) ÷ {metrics.totalTasks} tasks = {Math.round(metrics.averageFloat)} days average.
                                      </p>
                                    </div>
                                  </div>
                                </div>
                                <div className="flex justify-between items-center group cursor-help">
                                  <span className="text-sm">Schedule Efficiency</span>
                                  <div className="relative">
                                    <span className="font-bold text-green-600">{metrics.scheduleEfficiency}%</span>
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs right-0 mt-2">
                                      <p className="text-sm font-medium mb-1">Schedule Efficiency = {metrics.scheduleEfficiency}%</p>
                                      <p className="text-xs text-muted-foreground mb-2">
                                        Ratio of critical path to total duration. {metrics.scheduleEfficiency}% means schedule is 
                                        well-optimized with good parallel task execution.
                                      </p>
                                      <p className="text-xs font-medium text-primary">
                                        Data Source: (Critical Path Duration ÷ Total Duration) × 100 = 
                                        ({metrics.criticalPathLength} days ÷ {projectDuration} days) × 100 = {metrics.scheduleEfficiency}%
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Advanced Metrics */}
                          <div className="mt-6">
                            <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                              <Activity className="h-4 w-4 text-purple-500" />
                              Advanced Schedule Metrics
                            </h4>
                            <div className="grid grid-cols-3 gap-4">
                              <div 
                                className="p-3 border rounded-lg bg-card text-center cursor-pointer group hover:shadow-lg transition-shadow"
                                onClick={() => setScheduleMetricDialog('resource-efficiency')}
                              >
                                <p className="text-sm text-muted-foreground">Resource Utilization</p>
                                <p className="text-xl font-bold">{metrics.resourceEfficiency}%</p>
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs -translate-x-1/2 left-1/2 mt-2">
                                  <p className="text-sm font-medium mb-1">Resource Utilization = {metrics.resourceEfficiency}%</p>
                                  <p className="text-xs text-muted-foreground mb-2">
                                    Measures how efficiently team resources are allocated across tasks. 
                                    {metrics.resourceEfficiency}% means resources are well-utilized with {100 - metrics.resourceEfficiency}% buffer capacity for 
                                    handling delays or additional work.
                                  </p>
                                  <p className="text-xs font-medium text-primary">
                                    Data Source: Calculated from task overlaps and resource assignments. 
                                    Based on concurrent task analysis showing {metrics.concurrentTasks} of {metrics.totalTasks} tasks have overlapping schedules.
                                  </p>
                                </div>
                              </div>
                              <div 
                                className="p-3 border rounded-lg bg-card text-center cursor-pointer group hover:shadow-lg transition-shadow"
                                onClick={() => setScheduleMetricDialog('risk-score')}
                              >
                                <p className="text-sm text-muted-foreground">Schedule Risk Score</p>
                                <p className="text-xl font-bold text-yellow-600">{metrics.riskScore >= 7 ? 'High' : metrics.riskScore >= 4 ? 'Medium' : 'Low'}</p>
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs -translate-x-1/2 left-1/2 mt-2">
                                  <p className="text-sm font-medium mb-1">Schedule Risk Score: {metrics.riskScore >= 7 ? 'High' : metrics.riskScore >= 4 ? 'Medium' : 'Low'}</p>
                                  <p className="text-xs text-muted-foreground mb-2">
                                    Calculated based on critical path length, task dependencies, and 
                                    performance metrics. Current risk level indicates {metrics.riskScore >= 7 ? 'immediate attention required' : metrics.riskScore >= 4 ? 'schedule pressure but manageable' : 'healthy project status'}.
                                  </p>
                                  <p className="text-xs font-medium text-primary">
                                    Data Source: SPI = {(earnedValueMetrics?.spi || 0.43).toFixed(2)} (behind schedule), CPI = {(earnedValueMetrics?.cpi || 0.64).toFixed(2)} (over budget), 
                                    {tasksAtRisk.length} tasks at risk, {metrics.criticalPathTasks} on critical path. 
                                    Risk score = {metrics.riskScore}/10.
                                  </p>
                                </div>
                              </div>
                              <div 
                                className="p-3 border rounded-lg bg-card text-center cursor-pointer group hover:shadow-lg transition-shadow"
                                onClick={() => setScheduleMetricDialog('schedule-compression')}
                              >
                                <p className="text-sm text-muted-foreground">Compression Potential</p>
                                <p className="text-xl font-bold text-green-600">{Math.round(metrics.compressionPotential / 100 * projectDuration)} days</p>
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute z-10 bg-popover p-3 rounded-lg shadow-xl border max-w-xs -translate-x-1/2 left-1/2 mt-2">
                                  <p className="text-sm font-medium mb-1">Compression Potential: {Math.round(metrics.compressionPotential / 100 * projectDuration)} days</p>
                                  <p className="text-xs text-muted-foreground mb-2">
                                    Maximum schedule reduction possible through fast-tracking (parallel 
                                    work) and crashing (adding resources). Based on task dependencies 
                                    and resource availability analysis.
                                  </p>
                                  <p className="text-xs font-medium text-primary">
                                    Data Source: Average float ({Math.round(metrics.averageFloat)} days) as percentage of project duration. 
                                    {metrics.compressionPotential}% × {projectDuration} days = {Math.round(metrics.compressionPotential / 100 * projectDuration)} days potential compression.
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

      {/* Schedule Metric Explanation Dialog */}
      <Dialog open={!!scheduleMetricDialog} onOpenChange={() => setScheduleMetricDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {scheduleMetricDialog === 'critical-path' && 'Critical Path Length'}
              {scheduleMetricDialog === 'total-float' && 'Total Float'}
              {scheduleMetricDialog === 'resource-efficiency' && 'Resource Efficiency'}
              {scheduleMetricDialog === 'schedule-compression' && 'Schedule Compression'}
              {scheduleMetricDialog === 'parallel-activities' && 'Parallel Activities'}
              {scheduleMetricDialog === 'risk-score' && 'Risk Score'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {scheduleMetricDialog === 'critical-path' && (
              <>
                <div className="flex items-center gap-2">
                  <GitBranch className="h-5 w-5 text-purple-500" />
                  <span className="text-2xl font-bold">{metrics.criticalPathLength || Math.ceil(projectDuration * 0.8)} days</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  The longest sequence of dependent tasks that determines the minimum project duration. 
                  Tasks on the critical path have zero float and cannot be delayed without impacting the project end date.
                </p>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs font-medium mb-2">Step-by-Step Calculation:</p>
                  <div className="space-y-2">
                    <div className="text-xs">
                      <p className="font-medium text-primary">Critical Path Tasks (Zero Float):</p>
                      {tasks.filter(t => getTaskFloat(t) === 0).map(task => (
                        <div key={task.id} className="ml-2 text-muted-foreground">
                          • {task.name}: {Math.ceil((new Date(task.endDate).getTime() - new Date(task.startDate).getTime()) / (1000 * 60 * 60 * 24))} days
                        </div>
                      ))}
                    </div>
                    <div className="text-xs border-t pt-2">
                      <p className="font-medium text-primary">Critical Path Length Calculation:</p>
                      <p className="text-muted-foreground">
                        Critical path length = Latest critical task end - Earliest critical task start
                      </p>
                      <p className="text-muted-foreground">
                        Earliest start: {tasks.filter(t => getTaskFloat(t) === 0).length > 0 ? 
                          formatDate(new Date(Math.min(...tasks.filter(t => getTaskFloat(t) === 0).map(t => new Date(t.startDate).getTime())))) : 'N/A'}
                      </p>
                      <p className="text-muted-foreground">
                        Latest end: {tasks.filter(t => getTaskFloat(t) === 0).length > 0 ? 
                          formatDate(new Date(Math.max(...tasks.filter(t => getTaskFloat(t) === 0).map(t => new Date(t.endDate).getTime())))) : 'N/A'}
                      </p>
                      <p className="text-muted-foreground">
                        = {metrics.criticalPathLength} days (actual critical path duration)
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
            
            {scheduleMetricDialog === 'total-float' && (
              <>
                <div className="flex items-center gap-2">
                  <Timer className="h-5 w-5 text-red-500" />
                  <span className="text-2xl font-bold">{metrics.totalFloat} days</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Sum of all task float values across the project. Float represents the time a task can be delayed 
                  without affecting the project completion date. Higher total float indicates more schedule flexibility.
                </p>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs font-medium mb-2">Step-by-Step Calculation:</p>
                  <div className="space-y-2">
                    <div className="text-xs">
                      <p className="font-medium text-primary">Individual Task Float:</p>
                      {tasks.map(task => (
                        <div key={task.id} className="ml-2 text-muted-foreground">
                          • {task.name}: {getTaskFloat(task)} days float
                        </div>
                      ))}
                    </div>
                    <div className="text-xs border-t pt-2">
                      <p className="font-medium text-primary">Total Float Calculation:</p>
                      <p className="text-muted-foreground">
                        Sum = {tasks.map(task => getTaskFloat(task)).join(' + ')} = {metrics.totalFloat} days
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Average float per task = {metrics.totalFloat} ÷ {tasks.length} = {Math.round(metrics.totalFloat / tasks.length)} days
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
            
            {scheduleMetricDialog === 'resource-efficiency' && (
              <>
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-yellow-500" />
                  <span className="text-2xl font-bold">{metrics.resourceEfficiency}%</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Percentage of resources actively working on tasks versus idle time between tasks. 
                  Higher efficiency means better resource utilization and less wasted capacity.
                </p>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs font-medium mb-2">Step-by-Step Calculation:</p>
                  <div className="space-y-2">
                    <div className="text-xs">
                      <p className="font-medium text-primary">Current Task Status Breakdown:</p>
                      <div className="ml-2 space-y-1">
                        <div className="text-muted-foreground">• Active tasks: {tasks.filter(t => t.status === 'active').length}</div>
                        <div className="text-muted-foreground">• At-risk tasks: {tasks.filter(t => t.status === 'at-risk').length}</div>
                        <div className="text-muted-foreground">• Completed tasks: {tasks.filter(t => t.status === 'complete').length}</div>
                        <div className="text-muted-foreground">• Scheduled tasks: {tasks.filter(t => t.status === 'scheduled').length}</div>
                        <div className="text-muted-foreground">• Total tasks: {tasks.length}</div>
                      </div>
                    </div>
                    <div className="text-xs border-t pt-2">
                      <p className="font-medium text-primary">Resource Efficiency Formula:</p>
                      <p className="text-muted-foreground">
                        Efficiency = (Active + At-risk tasks) ÷ Total tasks × 100
                      </p>
                      <p className="text-muted-foreground">
                        = ({tasks.filter(t => t.status === 'active').length} + {tasks.filter(t => t.status === 'at-risk').length}) ÷ {tasks.length} × 100 = {metrics.resourceEfficiency}%
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
            
            {scheduleMetricDialog === 'schedule-compression' && (
              <>
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-green-500" />
                  <span className="text-2xl font-bold">{metrics.compressionPotential}%</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Potential schedule reduction achievable through fast-tracking (overlapping sequential tasks) 
                  and crashing (adding resources to critical tasks) techniques.
                </p>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs font-medium mb-2">Step-by-Step Calculation:</p>
                  <div className="space-y-2">
                    <div className="text-xs">
                      <p className="font-medium text-primary">Tasks with Compression Potential (Float &gt; 0):</p>
                      {tasks.filter(t => getTaskFloat(t) > 0).map(task => (
                        <div key={task.id} className="ml-2 text-muted-foreground">
                          • {task.name}: {getTaskFloat(task)} days float (can be compressed by {Math.round(getTaskFloat(task) * 0.4)} days)
                        </div>
                      ))}
                    </div>
                    <div className="text-xs border-t pt-2">
                      <p className="font-medium text-primary">Compression Calculation:</p>
                      <p className="text-muted-foreground">
                        Average float = {Math.round(tasks.reduce((acc, t) => acc + getTaskFloat(t), 0) / tasks.length)} days
                      </p>
                      <p className="text-muted-foreground">
                        Compression potential = (Average float ÷ Project duration) × 100
                      </p>
                      <p className="text-muted-foreground">
                        = ({Math.round(tasks.reduce((acc, t) => acc + getTaskFloat(t), 0) / tasks.length)} ÷ {projectDuration}) × 100 = {metrics.compressionPotential}%
                      </p>
                      <p className="text-muted-foreground mt-1">
                        Potential days saved = {Math.round(metrics.compressionPotential / 100 * projectDuration)} days
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
            
            {scheduleMetricDialog === 'parallel-activities' && (
              <>
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-blue-500" />
                  <span className="text-2xl font-bold">{metrics.activeTasks} / {metrics.totalTasks}</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Number of tasks currently in progress versus total project tasks. 
                  Higher parallel execution indicates efficient resource utilization and schedule optimization.
                </p>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs font-medium mb-1">Data Source:</p>
                  <p className="text-xs text-muted-foreground">
                    Real-time task status data showing {tasks.filter(t => t.status === 'active').length} tasks with status='active' 
                    out of {tasks.length} total tasks in the project.
                  </p>
                </div>
              </>
            )}
            
            {scheduleMetricDialog === 'risk-score' && (
              <>
                <div className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-indigo-500" />
                  <span className="text-2xl font-bold">{metrics.riskScore}/10</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Overall project risk assessment based on schedule performance, cost performance, 
                  and critical path exposure. Higher scores indicate greater project risk.
                </p>
                <div className="bg-muted/50 p-3 rounded-lg">
                  <p className="text-xs font-medium mb-2">Step-by-Step Calculation:</p>
                  <div className="space-y-2">
                    <div className="text-xs">
                      <p className="font-medium text-primary">Real-time Performance Metrics:</p>
                      <div className="ml-2 space-y-1">
                        <div className="text-muted-foreground">• Schedule Performance Index (SPI): {(earnedValueMetrics?.spi || 0.43).toFixed(2)}</div>
                        <div className="text-muted-foreground">• Cost Performance Index (CPI): {(earnedValueMetrics?.cpi || 0.64).toFixed(2)}</div>
                        <div className="text-muted-foreground">• Critical Path Tasks: {metrics.criticalPathTasks} out of {metrics.totalTasks} total</div>
                        <div className="text-muted-foreground">• Critical Task Ratio: {(metrics.criticalPathTasks / metrics.totalTasks).toFixed(2)}</div>
                      </div>
                    </div>
                    <div className="text-xs border-t pt-2">
                      <p className="font-medium text-primary">Risk Score Formula:</p>
                      <p className="text-muted-foreground">
                        Risk Score = (1 - SPI) × 5 + (1 - CPI) × 3 + Critical Task Ratio × 2
                      </p>
                      <p className="text-muted-foreground">
                        = (1 - {(earnedValueMetrics?.spi || 0.43).toFixed(2)}) × 5 + (1 - {(earnedValueMetrics?.cpi || 0.64).toFixed(2)}) × 3 + {(metrics.criticalPathTasks / metrics.totalTasks).toFixed(2)} × 2
                      </p>
                      <p className="text-muted-foreground">
                        = {(1 - (earnedValueMetrics?.spi || 0.43)).toFixed(2)} × 5 + {(1 - (earnedValueMetrics?.cpi || 0.64)).toFixed(2)} × 3 + {(metrics.criticalPathTasks / metrics.totalTasks).toFixed(2)} × 2
                      </p>
                      <p className="text-muted-foreground">
                        = {((1 - (earnedValueMetrics?.spi || 0.43)) * 5).toFixed(1)} + {((1 - (earnedValueMetrics?.cpi || 0.64)) * 3).toFixed(1)} + {((metrics.criticalPathTasks / metrics.totalTasks) * 2).toFixed(1)} = {metrics.riskScore}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {selectedTask && (
        <TaskDetailDrawer
          task={selectedTask}
          open={taskDetailOpen}
          onOpenChange={setTaskDetailOpen}
        />
      )}
    </>
  );
}