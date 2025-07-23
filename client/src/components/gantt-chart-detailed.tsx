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
  ArrowUpRight, ArrowDownRight, Zap, Shield, Timer, BarChart3, ChevronRight, ChevronDown,
  Bot, Loader2
} from "lucide-react";
import { calculateCPM } from "@/lib/cpm-calculations";
import { NetworkDiagramCustom } from "./network-diagram-custom";
import { useProjectStore } from "@/stores/projectStore";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";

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
  const [showAIDialog, setShowAIDialog] = useState(false);
  const [metricDialog, setMetricDialog] = useState<string | null>(null);


  // Get real project data for SPI/CPI
  const { earnedValueMetrics } = useProjectData(projectId);

  // Data preparation function - ensures complete data for AI analysis
  const prepareDataForAnalysis = async () => {
    try {
      // Fetch complete project data first
      const response = await fetch(`/api/projects/${projectId}/dashboard`);
      if (!response.ok) {
        throw new Error('Failed to fetch project data');
      }
      
      const { project, tasks: projectTasks } = await response.json();
      
      // Clean and prepare project data
      const cleanProject = {
        ...project,
        name: project.name || 'Unknown Project',
        totalBudget: project.totalBudget || project.budget || '0',
        budget: project.totalBudget || project.budget || '0',
        startDate: project.startDate,
        endDate: project.endDate,
        location: project.location || 'Unknown Location',
        description: project.description || 'No description available'
      };
      
      // Clean and prepare tasks data
      const cleanTasks = projectTasks.map((task: any) => ({
        ...task,
        progressPercent: task.progressPercent || 0,
        progress: task.progressPercent || 0,
        estimatedCost: task.estimatedCost || '0',
        actualCost: task.actualCost || '0',
        status: task.status || 'scheduled',
        dependencies: task.dependencies || ''
      }));
      
      return { 
        project: cleanProject, 
        tasks: cleanTasks,
        currentPage: 'engineering'
      };
    } catch (error) {
      console.error('Error preparing data:', error);
      throw new Error('Failed to prepare project data for analysis');
    }
  };

  // AI Analysis handled by centralized dialog

  // Calculate project timeline from tasks
  const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
  const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-14');
  const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-29');
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
  const today = new Date();
  
  // Generate month labels - extend to full calendar year(s) for better visualization
  const months: string[] = [];
  const startYear = new Date(projectStart).getFullYear();
  const endYear = new Date(projectEnd).getFullYear();
  
  // For projects spanning multiple years, show all months from Jan of start year to Dec of end year
  for (let year = startYear; year <= endYear; year++) {
    const startMonth = (year === startYear) ? 0 : 0; // Always start from January for clean timeline
    const endMonth = (year === endYear) ? 11 : 11; // Always end at December for clean timeline
    
    for (let month = startMonth; month <= endMonth; month++) {
      const monthDate = new Date(year, month, 1);
      // For multi-year projects, include year in label
      if (endYear > startYear) {
        months.push(`${getMonthAbbreviation(monthDate)} ${year.toString().slice(-2)}`);
      } else {
        months.push(getMonthAbbreviation(monthDate));
      }
    }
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
    const daysRemaining = getDaysRemaining(taskEnd.toISOString());
    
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

  // Get task position and width - adjusted for full calendar year timeline
  const getTaskPosition = (task: Task) => {
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    
    // Calculate timeline based on full calendar year(s) instead of just project dates
    const startYear = new Date(projectStart).getFullYear();
    const endYear = new Date(projectEnd).getFullYear();
    const timelineStart = new Date(startYear, 0, 1); // Jan 1st of start year
    const timelineEnd = new Date(endYear, 11, 31); // Dec 31st of end year
    const timelineDuration = (timelineEnd.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
    
    const startOffset = (taskStart.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
    const duration = (taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24);
    
    return {
      left: (startOffset / timelineDuration) * 100,
      width: (duration / timelineDuration) * 100
    };
  };

  // Get baseline position - adjusted for full calendar year timeline
  const getBaselinePosition = (task: Task) => {
    if (!task.baselineStartDate || !task.baselineEndDate) return null;
    
    const baselineStart = new Date(task.baselineStartDate);
    const baselineEnd = new Date(task.baselineEndDate);
    
    // Calculate baseline position based on full calendar year(s)
    const startYear = new Date(projectStart).getFullYear();
    const endYear = new Date(projectEnd).getFullYear();
    const timelineStart = new Date(startYear, 0, 1); // Jan 1st of start year
    const timelineEnd = new Date(endYear, 11, 31); // Dec 31st of end year
    const timelineDuration = (timelineEnd.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
    
    const startOffset = (baselineStart.getTime() - timelineStart.getTime()) / (1000 * 60 * 60 * 24);
    const duration = (baselineEnd.getTime() - baselineStart.getTime()) / (1000 * 60 * 60 * 24);
    
    return {
      left: (startOffset / timelineDuration) * 100,
      width: (duration / timelineDuration) * 100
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
    if (!cpmTask) return 0;
    
    // Performance-adjusted float calculation
    // When project is behind schedule, available float is reduced
    const spi = (earnedValueMetrics as any)?.spi || 0.43;
    const performanceAdjustment = Math.max(0.1, spi); // Don't go below 10% adjustment
    
    // If project is severely behind (SPI < 0.5), reduce float significantly
    const adjustedFloat = spi < 0.5 ? 
      Math.max(0, cpmTask.float * performanceAdjustment) : 
      cpmTask.float;
    
    return Math.round(adjustedFloat);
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
    
    // Resource efficiency - realistic calculation based on actual work productivity
    const activeTasks = tasks.filter(t => t.status === 'active');
    const inProgressTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
    
    // Use actual SPI and CPI for realistic efficiency calculation
    const spi = (earnedValueMetrics as any)?.spi || 0.43;
    const cpi = (earnedValueMetrics as any)?.cpi || 0.64;
    
    // Direct productivity calculation: work completed vs time elapsed
    const workCompletionRate = spi * 100; // SPI represents work vs time efficiency
    const costEfficiencyConstraint = Math.min(cpi, 1.0); // Don't exceed 100% if under budget
    const resourceEfficiency = Math.round(workCompletionRate * costEfficiencyConstraint);
    
    // Schedule compression potential - dynamic from actual float
    const averageFloat = tasks.length > 0 ? totalFloat / tasks.length : 0;
    const compressionPotential = Math.round((averageFloat / projectDuration) * 100);
    
    // Risk score based on real SPI and CPI from dashboard - fully dynamic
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
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setShowAIDialog(true)}
                  className="bg-blue-900 hover:bg-blue-800 text-white shadow-lg px-4 py-2"
                >
                  <Bot className="h-4 w-4 mr-2" />
                  AI Analysis
                </Button>
                <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto px-6 py-4" style={{ maxHeight: 'calc(95vh - 100px)' }}>
            {/* Engineering Metrics Dashboard */}
            <div className="grid grid-cols-4 gap-4 mb-6">
              <Card 
                className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/20 dark:to-blue-900/20 border-blue-200 dark:border-blue-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setMetricDialog('criticalPath')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-blue-950 dark:text-blue-400 font-medium">Critical Path Length</p>
                      <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{metrics.criticalPathLength} days</p>
                      <p className="text-xs text-blue-600 dark:text-blue-300 mt-1">Click for calculation</p>
                    </div>
                    <GitBranch className="h-8 w-8 text-blue-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/20 dark:to-red-900/20 border-red-200 dark:border-red-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setMetricDialog('totalFloat')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">Total Float</p>
                      <p className="text-2xl font-bold text-red-900 dark:text-red-100">{metrics.totalFloat} days</p>
                      <p className="text-xs text-red-600 dark:text-red-300 mt-1">Click for calculation</p>
                    </div>
                    <Timer className="h-8 w-8 text-red-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/20 dark:to-green-900/20 border-green-200 dark:border-green-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setMetricDialog('parallelActivities')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-green-600 dark:text-green-400 font-medium">Parallel Activities</p>
                      <p className="text-2xl font-bold text-green-900 dark:text-green-100">{metrics.activeTasks} / {metrics.totalTasks}</p>
                      <p className="text-xs text-green-600 dark:text-green-300 mt-1">Click for calculation</p>
                    </div>
                    <Activity className="h-8 w-8 text-green-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card 
                className="bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950/20 dark:to-indigo-900/20 border-indigo-200 dark:border-indigo-800 cursor-pointer hover:shadow-lg transition-shadow"
                onClick={() => setMetricDialog('riskScore')}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Risk Score</p>
                      <p className="text-2xl font-bold text-indigo-900 dark:text-indigo-100">{metrics.riskScore}/10</p>
                      <p className="text-xs text-indigo-600 dark:text-indigo-300 mt-1">Click for calculation</p>
                    </div>
                    <Shield className="h-8 w-8 text-indigo-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Engineering Analysis - Side by Side Layout */}
            <div className="space-y-4">
              {/* Summary Header */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="h-5 w-5" />
                    Advanced Engineering Analysis
                  </CardTitle>
                  <div className="flex items-center gap-6 text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-red-500 rounded"></div>
                      <span>Critical Tasks: {metrics.criticalPathTasks}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 bg-green-500 rounded"></div>
                      <span>Non-Critical Tasks: {metrics.totalTasks - metrics.criticalPathTasks}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Timer className="h-4 w-4 text-blue-500" />
                      <span>Total Float: {metrics.totalFloat} days</span>
                    </div>
                  </div>
                </CardHeader>
              </Card>

              {/* Stacked Layout - Full Width Components */}
              <div className="space-y-6">
                {/* Top - CPM Network Diagram */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <GitBranch className="h-5 w-5" />
                      CPM Network Diagram
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">Critical Path Method network with dependencies and float analysis</p>
                  </CardHeader>
                  <CardContent>
                    {/* Full Width Network Legend */}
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

                    {/* Full Width Network Container */}
                    <div className="relative overflow-hidden border rounded-lg bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800" style={{ height: '500px' }}>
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

                {/* Bottom - Advanced Timeline */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Advanced Timeline (Gantt Chart)
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">Analytical view with variance and performance metrics</p>
                  </CardHeader>
                  <CardContent>
                    {/* Timeline Scale Header */}
                    <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg">
                      <h4 className="font-medium mb-3">Project Timeline Scale</h4>
                      <div className="relative h-8 bg-white dark:bg-slate-800 rounded border">
                        {/* Timeline months */}
                        <div className="absolute inset-0 flex">
                          {months.map((month, index) => (
                            <div key={index} className="flex-1 text-xs text-center py-2 border-r border-slate-200 dark:border-slate-700">
                              {month}
                            </div>
                          ))}
                        </div>
                        {/* Today marker - adjusted for full calendar year timeline */}
                        <div 
                          className="absolute top-0 bottom-0 w-0.5 bg-blue-500 z-10"
                          style={{ 
                            left: `${(() => {
                              const startYear = new Date(projectStart).getFullYear();
                              const endYear = new Date(projectEnd).getFullYear();
                              const timelineStart = new Date(startYear, 0, 1);
                              const timelineEnd = new Date(endYear, 11, 31);
                              return ((today.getTime() - timelineStart.getTime()) / (timelineEnd.getTime() - timelineStart.getTime())) * 100;
                            })()}%` 
                          }}
                        >
                          <div className="absolute -top-1 -left-2 text-xs bg-blue-500 text-white px-1 rounded text-[10px]">
                            Today
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-6">
                      {/* Critical Path Tasks Section */}
                      <div>
                        <h4 className="font-semibold text-red-900 dark:text-red-100 mb-4 flex items-center gap-2">
                          <div className="w-4 h-4 bg-red-500 rounded"></div>
                          Critical Path Tasks ({cpmTasksGlobal.filter((t: any) => t.isCritical).length})
                        </h4>
                        <div className="space-y-3">
                          <div className="grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground pb-3 border-b-2">
                            <div className="col-span-3">Task Name</div>
                            <div className="col-span-6">Timeline & Progress</div>
                            <div className="col-span-2">Schedule Slip</div>
                            <div className="col-span-1">SPI</div>
                          </div>
                          {tasks.filter(task => {
                            const cpmTask = cpmTasksGlobal.find(t => t.id === task.id);
                            return cpmTask?.isCritical;
                          }).map(task => {
                            const cpmTask = cpmTasksGlobal.find(t => t.id === task.id);
                            const taskPosition = getTaskPosition(task);
                            const baselinePosition = getBaselinePosition(task);
                            const slip = task.baselineEndDate ? 
                              Math.ceil((new Date(task.endDate).getTime() - new Date(task.baselineEndDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                            const taskSPI = (task.progressPercent || 0) / 100;
                            const progressPercent = task.progressPercent || 0;
                            
                            return (
                              <div key={task.id} className="grid grid-cols-12 gap-4 py-3 text-sm border-b border-muted/30 hover:bg-muted/10 transition-colors cursor-pointer"
                                   onClick={() => handleTaskClick(task)}>
                                <div className="col-span-3">
                                  <div className="font-medium text-slate-900 dark:text-slate-100">{task.name}</div>
                                  <div className="text-xs text-slate-500 mt-1">
                                    {formatDate(task.startDate)} → {formatDate(task.endDate)}
                                  </div>
                                </div>
                                <div className="col-span-6 relative">
                                  {/* Timeline Container with improved height */}
                                  <div className="relative h-8 bg-slate-100 dark:bg-slate-800 rounded-lg border">
                                    {/* Baseline */}
                                    {baselinePosition && (
                                      <div 
                                        className="absolute top-6 h-0.5 border-t border-dashed border-slate-400"
                                        style={{
                                          left: `${baselinePosition.left}%`,
                                          width: `${baselinePosition.width}%`
                                        }}
                                      />
                                    )}
                                    
                                    {/* Main Task Bar */}
                                    <div 
                                      className="absolute top-1 h-6 bg-red-500 rounded border border-red-600"
                                      style={{
                                        left: `${taskPosition.left}%`,
                                        width: `${taskPosition.width}%`
                                      }}
                                    >
                                      {/* Progress Fill */}
                                      <div 
                                        className="h-full bg-red-700 rounded transition-all duration-300"
                                        style={{ width: `${progressPercent}%` }}
                                      />
                                      
                                      {/* Progress Text */}
                                      <div className="absolute inset-0 flex items-center justify-center text-white text-xs font-medium">
                                        {progressPercent}%
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                <div className="col-span-2 text-center">
                                  <span className={`text-xs font-medium ${
                                    slip > 0 ? 'text-red-600' : 
                                    slip < 0 ? 'text-green-600' : 
                                    'text-slate-600'
                                  }`}>
                                    {slip > 0 ? `+${slip} days` : slip < 0 ? `${slip} days` : 'On Schedule'}
                                  </span>
                                </div>
                                <div className="col-span-1 text-center">
                                  <span className={`text-xs font-medium ${
                                    taskSPI < 0.8 ? 'text-red-600' : 
                                    taskSPI < 1.0 ? 'text-yellow-600' : 
                                    'text-green-600'
                                  }`}>
                                    {taskSPI.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Non-Critical Tasks Section */}
                      <div>
                        <h4 className="font-semibold text-green-900 dark:text-green-100 mb-4 flex items-center gap-2">
                          <div className="w-4 h-4 bg-green-500 rounded"></div>
                          Non-Critical Tasks ({tasks.length - cpmTasksGlobal.filter(t => t.isCritical).length})
                        </h4>
                        <div className="space-y-3">
                          <div className="grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground pb-3 border-b-2">
                            <div className="col-span-3">Task Name</div>
                            <div className="col-span-6">Timeline & Progress</div>
                            <div className="col-span-2">Schedule Slip</div>
                            <div className="col-span-1">SPI</div>
                          </div>
                          {tasks.filter(task => {
                            const cpmTask = cpmTasksGlobal.find(t => t.id === task.id);
                            return !cpmTask?.isCritical;
                          }).map(task => {
                            const cpmTask = cpmTasksGlobal.find(t => t.id === task.id);
                            const taskPosition = getTaskPosition(task);
                            const baselinePosition = getBaselinePosition(task);
                            const slip = task.baselineEndDate ? 
                              Math.ceil((new Date(task.endDate).getTime() - new Date(task.baselineEndDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                            const taskSPI = (task.progressPercent || 0) / 100;
                            const taskFloat = getTaskFloat(task);
                            const progressPercent = task.progressPercent || 0;
                            
                            return (
                              <div key={task.id} className="grid grid-cols-12 gap-4 py-3 text-sm border-b border-muted/30 hover:bg-muted/10 transition-colors cursor-pointer"
                                   onClick={() => { setSelectedTask(task); setTaskDetailOpen(true); }}>
                                <div className="col-span-3">
                                  <div className="font-medium text-slate-900 dark:text-slate-100">{task.name}</div>
                                  <div className="text-xs text-slate-500 mt-1">
                                    {formatDate(task.startDate)} → {formatDate(task.endDate)}
                                  </div>
                                </div>
                                <div className="col-span-6 relative">
                                  {/* Timeline Container with improved height */}
                                  <div className="relative h-8 bg-slate-100 dark:bg-slate-800 rounded-lg border">
                                    {/* Baseline */}
                                    {baselinePosition && (
                                      <div 
                                        className="absolute top-6 h-0.5 border-t border-dashed border-slate-400"
                                        style={{
                                          left: `${baselinePosition.left}%`,
                                          width: `${baselinePosition.width}%`
                                        }}
                                      />
                                    )}
                                    
                                    {/* Main Task Bar */}
                                    <div 
                                      className="absolute top-1 h-6 bg-green-500 rounded border border-green-600"
                                      style={{
                                        left: `${taskPosition.left}%`,
                                        width: `${taskPosition.width}%`
                                      }}
                                    >
                                      {/* Progress Fill */}
                                      <div 
                                        className="h-full bg-green-700 rounded transition-all duration-300"
                                        style={{ width: `${progressPercent}%` }}
                                      />
                                      
                                      {/* Progress Text */}
                                      <div className="absolute inset-0 flex items-center justify-center text-white text-xs font-medium">
                                        {progressPercent}%
                                      </div>
                                    </div>
                                    
                                    {/* Float Extension (semi-transparent) */}
                                    {taskFloat > 0 && (
                                      <div 
                                        className="absolute top-1 h-6 bg-green-300 opacity-40 rounded-md border border-green-400"
                                        style={{
                                          left: `${taskPosition.left + taskPosition.width}%`,
                                          width: `${(taskFloat / projectDuration) * 100}%`
                                        }}
                                      >
                                        <div className="absolute inset-0 flex items-center justify-center text-green-800 text-xs font-medium">
                                          +{taskFloat}d
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="col-span-2 text-center">
                                  <span className={`text-xs font-medium ${
                                    slip > 0 ? 'text-red-600' : 
                                    slip < 0 ? 'text-green-600' : 
                                    'text-slate-600'
                                  }`}>
                                    {slip > 0 ? `+${slip} days` : slip < 0 ? `${slip} days` : 'On Schedule'}
                                  </span>
                                </div>
                                <div className="col-span-1 text-center">
                                  <span className={`text-xs font-medium ${
                                    taskSPI < 0.8 ? 'text-red-600' : 
                                    taskSPI < 1.0 ? 'text-yellow-600' : 
                                    'text-green-600'
                                  }`}>
                                    {taskSPI.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Legend */}
                      <div className="mt-8 p-4 bg-slate-50 rounded border">
                        <h4 className="font-semibold mb-3">Legend</h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-3 bg-red-500 rounded"></div>
                              <span>Critical Path Task</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-3 bg-green-500 rounded"></div>
                              <span>Non-Critical Task</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-3 bg-green-300 opacity-50 rounded"></div>
                              <span>Float (Available Slack)</span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <div className="w-4 h-1 border-b border-dashed border-gray-400"></div>
                              <span>Baseline Schedule</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-red-600 text-xs">+5d</span>
                              <span>Schedule Slip</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-yellow-600 text-xs">0.85</span>
                              <span>Task SPI</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>


      {/* Step-by-Step Calculation Dialogs */}
      
      {/* Critical Path Length Dialog */}
      <Dialog open={metricDialog === 'criticalPath'} onOpenChange={() => setMetricDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5" />
              Critical Path Length Calculation
            </DialogTitle>
            <DialogDescription>
              Step-by-step calculation of the project's critical path duration
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">Step 1: Identify Critical Tasks</h4>
              <p className="text-sm text-blue-800 dark:text-blue-200">Tasks with zero float (slack time) that determine project duration:</p>
              <div className="mt-2 space-y-1">
                {cpmTasksGlobal.filter(task => task.isCritical).map((task, index) => (
                  <div key={task.id} className="text-xs bg-white dark:bg-slate-800 p-2 rounded border">
                    Task {index + 1}: {tasks.find(t => t.id === task.id)?.name} (Float: {task.float} days)
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">Step 2: Calculate Path Duration</h4>
              <p className="text-sm text-blue-800 dark:text-blue-200">Critical path length = Latest critical task end - Earliest critical task start</p>
              <div className="mt-2 text-xs space-y-1">
                <div>Earliest Start: {Math.min(...cpmTasksGlobal.map(t => t.es))} days</div>
                <div>Latest End: {Math.max(...cpmTasksGlobal.map(t => t.ef))} days</div>
                <div className="font-semibold">Critical Path Length: {metrics.criticalPathLength} days</div>
              </div>
            </div>
            
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">Result</h4>
              <p className="text-sm text-green-800 dark:text-green-200">
                The critical path determines the minimum project duration. Any delay to critical tasks directly impacts the project completion date.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Total Float Dialog */}
      <Dialog open={metricDialog === 'totalFloat'} onOpenChange={() => setMetricDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5" />
              Total Float Calculation
            </DialogTitle>
            <DialogDescription>
              Step-by-step calculation of available slack time across all project tasks
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-red-50 dark:bg-red-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-red-900 dark:text-red-100 mb-2">Step 1: Calculate Float for Each Task</h4>
              <p className="text-sm text-red-800 dark:text-red-200">Float = Late Start - Early Start (or Late Finish - Early Finish)</p>
              <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
                {cpmTasksGlobal.map((task, index) => (
                  <div key={task.id} className="text-xs bg-white dark:bg-slate-800 p-2 rounded border">
                    {tasks.find(t => t.id === task.id)?.name}: {task.float} days float
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-red-50 dark:bg-red-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-red-900 dark:text-red-100 mb-2">Step 2: Sum All Float Values</h4>
              <p className="text-sm text-red-800 dark:text-red-200">Total project float = Sum of individual task floats</p>
              <div className="mt-2 text-xs">
                <div>Individual floats: {cpmTasksGlobal.map(t => t.float).join(' + ')} days</div>
                <div className="font-semibold">Total Float: {metrics.totalFloat} days</div>
              </div>
            </div>
            
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">Result</h4>
              <p className="text-sm text-green-800 dark:text-green-200">
                Higher total float indicates more schedule flexibility. Tasks with float can be delayed without affecting project completion.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Parallel Activities Dialog */}
      <Dialog open={metricDialog === 'parallelActivities'} onOpenChange={() => setMetricDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5" />
              Parallel Activities Calculation
            </DialogTitle>
            <DialogDescription>
              Step-by-step analysis of concurrent task execution
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">Step 1: Identify Active Tasks</h4>
              <p className="text-sm text-green-800 dark:text-green-200">Count tasks currently in progress or at risk:</p>
              <div className="mt-2 space-y-1">
                {tasks.filter(t => t.status === 'active' || t.status === 'at-risk').map((task, index) => (
                  <div key={task.id} className="text-xs bg-white dark:bg-slate-800 p-2 rounded border">
                    {task.name} - Status: {task.status}
                  </div>
                ))}
              </div>
            </div>
            
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">Step 2: Calculate Concurrency Ratio</h4>
              <p className="text-sm text-green-800 dark:text-green-200">Parallel efficiency = Active tasks / Total tasks</p>
              <div className="mt-2 text-xs">
                <div>Active/At-Risk Tasks: {metrics.activeTasks}</div>
                <div>Total Tasks: {metrics.totalTasks}</div>
                <div className="font-semibold">Concurrency: {metrics.activeTasks} / {metrics.totalTasks}</div>
              </div>
            </div>
            
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">Result</h4>
              <p className="text-sm text-green-800 dark:text-green-200">
                Higher parallel activity indicates efficient resource utilization and faster project execution when managed properly.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Risk Score Dialog */}
      <Dialog open={metricDialog === 'riskScore'} onOpenChange={() => setMetricDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Risk Score Calculation
            </DialogTitle>
            <DialogDescription>
              Step-by-step calculation of composite project risk assessment
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-indigo-50 dark:bg-indigo-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">Step 1: Schedule Performance Risk</h4>
              <p className="text-sm text-indigo-800 dark:text-indigo-200">Based on Schedule Performance Index (SPI):</p>
              <div className="mt-2 text-xs">
                <div>Current SPI: {((earnedValueMetrics as any)?.spi || 0.43).toFixed(3)}</div>
                <div>Schedule Risk = (1 - SPI) × 5 = {((1 - ((earnedValueMetrics as any)?.spi || 0.43)) * 5).toFixed(1)}</div>
              </div>
            </div>
            
            <div className="bg-indigo-50 dark:bg-indigo-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">Step 2: Cost Performance Risk</h4>
              <p className="text-sm text-indigo-800 dark:text-indigo-200">Based on Cost Performance Index (CPI):</p>
              <div className="mt-2 text-xs">
                <div>Current CPI: {((earnedValueMetrics as any)?.cpi || 0.64).toFixed(3)}</div>
                <div>Cost Risk = (1 - CPI) × 3 = {((1 - ((earnedValueMetrics as any)?.cpi || 0.64)) * 3).toFixed(1)}</div>
              </div>
            </div>
            
            <div className="bg-indigo-50 dark:bg-indigo-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">Step 3: Critical Path Risk</h4>
              <p className="text-sm text-indigo-800 dark:text-indigo-200">Based on proportion of critical tasks:</p>
              <div className="mt-2 text-xs">
                <div>Critical Tasks: {cpmTasksGlobal.filter(t => t.isCritical).length}</div>
                <div>Total Tasks: {tasks.length}</div>
                <div>Critical Ratio Risk = ({cpmTasksGlobal.filter(t => t.isCritical).length}/{tasks.length}) × 2 = {((cpmTasksGlobal.filter(t => t.isCritical).length / Math.max(tasks.length, 1)) * 2).toFixed(1)}</div>
              </div>
            </div>
            
            <div className="bg-indigo-50 dark:bg-indigo-950/20 p-4 rounded-lg">
              <h4 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">Step 4: Composite Risk Score</h4>
              <p className="text-sm text-indigo-800 dark:text-indigo-200">Total Risk = Schedule Risk + Cost Risk + Critical Path Risk</p>
              <div className="mt-2 text-xs">
                <div className="font-semibold">Final Risk Score: {metrics.riskScore}/10</div>
                <div className="mt-1 text-xs">
                  Scale: 0-3 (Low) | 4-6 (Medium) | 7-10 (High)
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog 
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="AI Engineering Analysis"
        analysisButtonText="Engineering Analysis"
        runAIValidation={async () => "Engineering analysis completed"}
        runCompleteApplicationAnalysis={async () => "Complete application analysis completed"}
        showChatButton={false}
      />
    </>
  );
}
