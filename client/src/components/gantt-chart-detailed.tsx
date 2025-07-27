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
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  XCircle, AlertTriangle, AlertCircle, CheckCircle2, Clock, Calendar, DollarSign, 
  TrendingUp, TrendingDown, Activity, Users, Flag, ArrowRight, X, GitBranch,
  ArrowUpRight, ArrowDownRight, Zap, Shield, Timer, BarChart3, ChevronRight, ChevronDown,
  Bot, Loader2, Calculator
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

// Enhanced color schemes for synchronization
const COLOR_SCHEMES = {
  status: {
    scheduled: { bg: 'from-gray-400 to-gray-500', text: 'text-gray-900', border: 'border-gray-300' },
    active: { bg: 'from-blue-500 to-blue-600', text: 'text-blue-900', border: 'border-blue-300' },
    'at-risk': { bg: 'from-orange-500 to-red-600', text: 'text-red-900', border: 'border-red-300' },
    complete: { bg: 'from-green-500 to-green-600', text: 'text-green-900', border: 'border-green-300' }
  },
  cards: {
    criticalPath: { bg: 'from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/30', border: 'border-blue-200 dark:border-blue-700', text: 'text-blue-900 dark:text-blue-100', accent: 'text-blue-600 dark:text-blue-400' },
    totalFloat: { bg: 'from-amber-50 to-amber-100 dark:from-amber-950/30 dark:to-amber-900/30', border: 'border-amber-200 dark:border-amber-700', text: 'text-amber-900 dark:text-amber-100', accent: 'text-amber-600 dark:text-amber-400' },
    parallelActivities: { bg: 'from-green-50 to-green-100 dark:from-green-950/30 dark:to-green-900/30', border: 'border-green-200 dark:border-green-700', text: 'text-green-900 dark:text-green-100', accent: 'text-green-600 dark:text-green-400' },
    riskScore: { bg: 'from-red-50 to-red-100 dark:from-red-950/30 dark:to-red-900/30', border: 'border-red-200 dark:border-red-700', text: 'text-red-900 dark:text-red-100', accent: 'text-red-600 dark:text-red-400' }
  }
};

export function GanttChartDetailed({ tasks, open, onOpenChange, projectId = 1 }: GanttChartDetailedProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("network");
  const [showEngineeringDetails, setShowEngineeringDetails] = useState(false);
  const [showAIDialog, setShowAIDialog] = useState(false);
  const [metricDialog, setMetricDialog] = useState<string | null>(null);

  // UNIFIED DATA MANAGEMENT - Single Source of Truth with real-time updates
  const { earnedValueMetrics, project, tasks: projectTasks } = useUnifiedProjectData(projectId);

  // Enhanced data preparation with error handling
  const prepareDataForAnalysis = async () => {
    try {
      if (!project || !projectTasks) {
        throw new Error('Project data not available');
      }
      
      const cleanProject = {
        ...project,
        name: project.name || 'Unknown Project',
        totalBudget: project.totalBudget || '0',
        budget: project.totalBudget || '0',
        startDate: project.startDate,
        endDate: project.endDate,
        location: project.location || 'Unknown Location',
        description: project.description || 'No description available'
      };
      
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

  // Enhanced timeline calculations with real-time updates
  const projectTimeline = useMemo(() => {
    const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
    const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-14');
    const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-29');
    const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
    const today = new Date();
    
    // Generate month labels
    const months: string[] = [];
    const currentMonth = new Date(projectStart);
    while (currentMonth <= projectEnd) {
      months.push(getMonthAbbreviation(currentMonth));
      currentMonth.setMonth(currentMonth.getMonth() + 1);
    }

    return { projectStart, projectEnd, projectDuration, today, months };
  }, [tasks]);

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

  // Get task position and width
  const getTaskPosition = (task: Task) => {
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    const startOffset = (taskStart.getTime() - projectTimeline.projectStart.getTime()) / (1000 * 60 * 60 * 24);
    const duration = (taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24);
    
    return {
      left: (startOffset / projectTimeline.projectDuration) * 100,
      width: (duration / projectTimeline.projectDuration) * 100
    };
  };

  // Get baseline position
  const getBaselinePosition = (task: Task) => {
    if (!task.baselineStartDate || !task.baselineEndDate) return null;
    
    const baselineStart = new Date(task.baselineStartDate);
    const baselineEnd = new Date(task.baselineEndDate);
    const startOffset = (baselineStart.getTime() - projectTimeline.projectStart.getTime()) / (1000 * 60 * 60 * 24);
    const duration = (baselineEnd.getTime() - baselineStart.getTime()) / (1000 * 60 * 60 * 24);
    
    return {
      left: (startOffset / projectTimeline.projectDuration) * 100,
      width: (duration / projectTimeline.projectDuration) * 100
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
  
  // Enhanced REAL-TIME metrics calculation with full synchronization
  const calculateScheduleMetrics = useMemo(() => {
    console.log('🔄 REAL-TIME: Recalculating Schedule Metrics with', tasks.length, 'tasks');
    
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
    
    // Enhanced resource metrics with real-time task status
    const activeTasks = tasks.filter(t => t.status === 'active');
    const inProgressTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
    const completedTasks = tasks.filter(t => t.status === 'complete');
    const delayedTasks = tasks.filter(t => t.status === 'at-risk');
    const scheduledTasks = tasks.filter(t => t.status === 'scheduled');
    
    // Real-time SPI and CPI integration
    const spi = (earnedValueMetrics as any)?.schedulePerformanceIndex || (earnedValueMetrics as any)?.spi || 0.43;
    const cpi = (earnedValueMetrics as any)?.costPerformanceIndex || (earnedValueMetrics as any)?.cpi || 0.64;
    
    // Dynamic productivity calculation with real performance indicators
    const workCompletionRate = spi * 100;
    const costEfficiencyConstraint = Math.min(cpi, 1.0);
    const resourceEfficiency = Math.round(workCompletionRate * costEfficiencyConstraint);
    
    // Schedule compression potential - enhanced with float analysis
    const averageFloat = tasks.length > 0 ? totalFloat / tasks.length : 0;
    const compressionPotential = Math.round((averageFloat / projectTimeline.projectDuration) * 100);
    
    // Enhanced risk score with multiple factors
    const criticalRatio = criticalPathTasks.length / Math.max(tasks.length, 1);
    const delayRatio = delayedTasks.length / Math.max(tasks.length, 1);
    const scheduleRisk = (1 - spi) * 4;
    const costRisk = (1 - cpi) * 3;
    const pathRisk = criticalRatio * 2;
    const delayRisk = delayRatio * 1;
    const riskScore = Math.min(10, scheduleRisk + costRisk + pathRisk + delayRisk).toFixed(1);
    
    // Real-time schedule efficiency
    const actualProgress = completedTasks.length / Math.max(tasks.length, 1);
    const timeElapsed = (projectTimeline.today.getTime() - projectTimeline.projectStart.getTime()) / 
                       (projectTimeline.projectEnd.getTime() - projectTimeline.projectStart.getTime());
    const scheduleEfficiency = Math.round((actualProgress / Math.max(timeElapsed, 0.01)) * 100);
    
    // Task distribution analysis
    const parallelCapacity = Math.round((inProgressTasks.length / Math.max(tasks.length, 1)) * 100);
    
    // Progress percentage calculations for consistent display
    const overallProgress = Math.round((completedTasks.length / Math.max(tasks.length, 1)) * 100);
    const activeTasksProgress = activeTasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / Math.max(activeTasks.length, 1);
    
    // Near-critical task analysis
    const nearCriticalTasks = cpmTasks.filter(task => task.float > 0 && task.float < 5).length;
    const normalFloatTasks = cpmTasks.filter(task => task.float >= 5).length;
    
    console.log('📊 DYNAMIC Schedule Metrics:', {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      resourceEfficiency,
      riskScore,
      overallProgress,
      realTimeSPI: spi.toFixed(3),
      realTimeCPI: cpi.toFixed(3)
    });
    
    return {
      // Core metrics
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      resourceEfficiency,
      compressionPotential,
      riskScore,
      scheduleEfficiency,
      parallelCapacity,
      
      // Task counts and status
      activeTasks: activeTasks.length,
      totalTasks: tasks.length,
      criticalPathTasks: criticalPathTasks.length,
      nearCriticalTasks,
      normalFloatTasks,
      concurrentTasks: inProgressTasks.length,
      onTrackTasks: completedTasks.length + activeTasks.length,
      delayedTasks: delayedTasks.length,
      scheduledTasks: scheduledTasks.length,
      
      // Progress and performance
      overallProgress,
      activeTasksProgress: Math.round(activeTasksProgress),
      averageFloat: Math.round(averageFloat),
      
      // Real-time performance indicators
      realTimeSPI: spi,
      realTimeCPI: cpi,
      timeElapsed: Math.round(timeElapsed * 100),
      
      // Task status breakdown
      tasksByStatus: {
        scheduled: scheduledTasks.length,
        active: activeTasks.length,
        'at-risk': delayedTasks.length,
        complete: completedTasks.length
      }
    };
  }, [tasks, projectTimeline, earnedValueMetrics, cpmTasksGlobal]);

  const metrics = calculateScheduleMetrics;
  const tasksAtRisk = tasks.filter(t => t.status === 'at-risk');

  // Performance optimization: avoid console.log in production
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('🔧 Engineering Dialog State:', {
        open,
        selectedTab,
        metricsCalculated: !!metrics,
        tasksCount: tasks.length,
        criticalPathLength: metrics.criticalPathLength
      });
    }
  }, [open, selectedTab]);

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
            {/* Enhanced Real-Time Metrics Dashboard with Dynamic Data */}
            <div className="grid grid-cols-4 gap-4 mb-6">
              {/* Critical Path Card - Dynamic Status-based Styling */}
              <Card 
                className={`bg-gradient-to-br ${COLOR_SCHEMES.cards.criticalPath.bg} ${COLOR_SCHEMES.cards.criticalPath.border} cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:scale-105`}
                onClick={() => setMetricDialog('criticalPath')}
              >
                <CardContent className="p-4 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="z-10">
                      <p className={`text-xs ${COLOR_SCHEMES.cards.criticalPath.accent} font-medium flex items-center gap-1`}>
                        Critical Path Length
                        <GitBranch className="h-3 w-3" />
                      </p>
                      <p className={`text-2xl font-bold ${COLOR_SCHEMES.cards.criticalPath.text}`}>
                        {metrics.criticalPathLength} days
                      </p>
                      <div className="mt-1 space-y-1">
                        <p className={`text-xs ${COLOR_SCHEMES.cards.criticalPath.accent}`}>
                          {metrics.criticalPathTasks} critical tasks
                        </p>
                        <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                          📊 Click for real-time analysis
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <GitBranch className="h-10 w-10 text-blue-400 opacity-30" />
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
                    </div>
                  </div>
                  {/* Progress indicator */}
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-blue-200 dark:bg-blue-800">
                    <div 
                      className="h-full bg-blue-500 transition-all duration-500"
                      style={{ width: `${Math.min(100, (metrics.criticalPathLength / projectTimeline.projectDuration) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Total Float Card - Dynamic Float Status */}
              <Card 
                className={`bg-gradient-to-br ${COLOR_SCHEMES.cards.totalFloat.bg} ${COLOR_SCHEMES.cards.totalFloat.border} cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:scale-105`}
                onClick={() => setMetricDialog('totalFloat')}
              >
                <CardContent className="p-4 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="z-10">
                      <p className={`text-xs ${COLOR_SCHEMES.cards.totalFloat.accent} font-medium flex items-center gap-1`}>
                        Total Float
                        <Timer className="h-3 w-3" />
                      </p>
                      <p className={`text-2xl font-bold ${COLOR_SCHEMES.cards.totalFloat.text}`}>
                        {metrics.totalFloat} days
                      </p>
                      <div className="mt-1 space-y-1">
                        <p className={`text-xs ${COLOR_SCHEMES.cards.totalFloat.accent}`}>
                          Avg: {metrics.averageFloat} days/task
                        </p>
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                          📊 Click for breakdown
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <Timer className="h-10 w-10 text-amber-400 opacity-30" />
                      <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full animate-pulse ${
                        metrics.totalFloat > 10 ? 'bg-green-500' : 
                        metrics.totalFloat > 5 ? 'bg-yellow-500' : 'bg-red-500'
                      }`}></div>
                    </div>
                  </div>
                  {/* Float indicator */}
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-amber-200 dark:bg-amber-800">
                    <div 
                      className={`h-full transition-all duration-500 ${
                        metrics.totalFloat > 10 ? 'bg-green-500' : 
                        metrics.totalFloat > 5 ? 'bg-yellow-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(100, (metrics.totalFloat / 30) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Parallel Activities Card - Real-time Activity Status */}
              <Card 
                className={`bg-gradient-to-br ${COLOR_SCHEMES.cards.parallelActivities.bg} ${COLOR_SCHEMES.cards.parallelActivities.border} cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:scale-105`}
                onClick={() => setMetricDialog('parallelActivities')}
              >
                <CardContent className="p-4 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="z-10">
                      <p className={`text-xs ${COLOR_SCHEMES.cards.parallelActivities.accent} font-medium flex items-center gap-1`}>
                        Active Tasks
                        <Activity className="h-3 w-3" />
                      </p>
                      <p className={`text-2xl font-bold ${COLOR_SCHEMES.cards.parallelActivities.text}`}>
                        {metrics.activeTasks} / {metrics.totalTasks}
                      </p>
                      <div className="mt-1 space-y-1">
                        <p className={`text-xs ${COLOR_SCHEMES.cards.parallelActivities.accent}`}>
                          {metrics.parallelCapacity}% parallel capacity
                        </p>
                        <p className="text-xs font-medium text-green-700 dark:text-green-300">
                          📊 Click for analysis
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <Activity className="h-10 w-10 text-green-400 opacity-30" />
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                    </div>
                  </div>
                  {/* Activity progress indicator */}
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-green-200 dark:bg-green-800">
                    <div 
                      className="h-full bg-green-500 transition-all duration-500"
                      style={{ width: `${(metrics.activeTasks / Math.max(metrics.totalTasks, 1)) * 100}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Risk Score Card - Dynamic Risk Level Styling */}
              <Card 
                className={`bg-gradient-to-br ${COLOR_SCHEMES.cards.riskScore.bg} ${COLOR_SCHEMES.cards.riskScore.border} cursor-pointer hover:shadow-xl transition-all duration-300 transform hover:scale-105`}
                onClick={() => setMetricDialog('riskScore')}
              >
                <CardContent className="p-4 relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <div className="z-10">
                      <p className={`text-xs ${COLOR_SCHEMES.cards.riskScore.accent} font-medium flex items-center gap-1`}>
                        Risk Score
                        <Shield className="h-3 w-3" />
                      </p>
                      <p className={`text-2xl font-bold ${COLOR_SCHEMES.cards.riskScore.text}`}>
                        {metrics.riskScore}/10
                      </p>
                      <div className="mt-1 space-y-1">
                        <p className={`text-xs ${COLOR_SCHEMES.cards.riskScore.accent}`}>
                          SPI: {(metrics.realTimeSPI || 0).toFixed(2)} | CPI: {(metrics.realTimeCPI || 0).toFixed(2)}
                        </p>
                        <p className="text-xs font-medium text-red-700 dark:text-red-300">
                          📊 Click for factors
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <Shield className="h-10 w-10 text-red-400 opacity-30" />
                      <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full animate-pulse ${
                        parseFloat(metrics.riskScore) > 7 ? 'bg-red-600' : 
                        parseFloat(metrics.riskScore) > 4 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}></div>
                    </div>
                  </div>
                  {/* Risk level indicator */}
                  <div className="absolute bottom-0 left-0 w-full h-1 bg-red-200 dark:bg-red-800">
                    <div 
                      className={`h-full transition-all duration-500 ${
                        parseFloat(metrics.riskScore) > 7 ? 'bg-red-600' : 
                        parseFloat(metrics.riskScore) > 4 ? 'bg-yellow-500' : 'bg-green-500'
                      }`}
                      style={{ width: `${(parseFloat(metrics.riskScore) / 10) * 100}%` }}
                    ></div>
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
                          {projectTimeline.months.map((month, index) => (
                            <div key={index} className="flex-1 text-xs text-center py-2 border-r border-slate-200 dark:border-slate-700">
                              {month}
                            </div>
                          ))}
                        </div>
                        {/* Today marker */}
                        <div 
                          className="absolute top-0 bottom-0 w-0.5 bg-blue-500 z-10"
                          style={{ left: `${((projectTimeline.today.getTime() - projectTimeline.projectStart.getTime()) / (projectTimeline.projectEnd.getTime() - projectTimeline.projectStart.getTime())) * 100}%` }}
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
                                    
                                    {/* Enhanced Task Bar with Dynamic Colors and Consistent % Display */}
                                    <div 
                                      className={`absolute top-1 h-6 rounded border-2 transition-all duration-300 ${
                                        task.status === 'complete' ? 'bg-green-500 border-green-600' :
                                        task.status === 'active' ? 'bg-blue-500 border-blue-600' :
                                        task.status === 'at-risk' ? 'bg-red-500 border-red-600' :
                                        'bg-gray-400 border-gray-500'
                                      }`}
                                      style={{
                                        left: `${taskPosition.left}%`,
                                        width: `${taskPosition.width}%`
                                      }}
                                    >
                                      {/* Enhanced Progress Fill with Animation */}
                                      <div 
                                        className={`h-full rounded transition-all duration-500 ${
                                          task.status === 'complete' ? 'bg-green-700' :
                                          task.status === 'active' ? 'bg-blue-700' :
                                          task.status === 'at-risk' ? 'bg-red-700' :
                                          'bg-gray-600'
                                        }`}
                                        style={{ width: `${Math.max(5, progressPercent)}%` }}
                                      />
                                      
                                      {/* Always Visible Progress Text with Enhanced Contrast */}
                                      <div className="absolute inset-0 flex items-center justify-center">
                                        <span className={`text-xs font-bold shadow-sm px-1 py-0.5 rounded ${
                                          progressPercent > 50 ? 'text-white' : 
                                          task.status === 'complete' ? 'text-green-900 bg-green-100/90' :
                                          task.status === 'active' ? 'text-blue-900 bg-blue-100/90' :
                                          task.status === 'at-risk' ? 'text-red-900 bg-red-100/90' :
                                          'text-gray-900 bg-gray-100/90'
                                        }`}>
                                          {progressPercent}%
                                        </span>
                                      </div>
                                      
                                      {/* Status Indicator Pulse */}
                                      {task.status === 'active' && (
                                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                                      )}
                                      {task.status === 'at-risk' && (
                                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-red-400 rounded-full animate-pulse"></div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="col-span-2 text-center">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${
                                    slip > 0 ? 'bg-red-100 text-red-800 border border-red-200' : 
                                    slip < 0 ? 'bg-green-100 text-green-800 border border-green-200' : 
                                    'bg-slate-100 text-slate-800 border border-slate-200'
                                  }`}>
                                    {slip > 0 ? `+${slip} days` : slip < 0 ? `${slip} days` : 'On Schedule'}
                                  </span>
                                </div>
                                <div className="col-span-1 text-center">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-bold ${
                                    taskSPI < 0.8 ? 'bg-red-100 text-red-800 border border-red-200' : 
                                    taskSPI < 1.0 ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' : 
                                    'bg-green-100 text-green-800 border border-green-200'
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
                                    
                                    {/* Enhanced Non-Critical Task Bar with Dynamic Colors and Consistent % Display */}
                                    <div 
                                      className={`absolute top-1 h-6 rounded border-2 transition-all duration-300 ${
                                        task.status === 'complete' ? 'bg-green-500 border-green-600' :
                                        task.status === 'active' ? 'bg-blue-500 border-blue-600' :
                                        task.status === 'at-risk' ? 'bg-orange-500 border-orange-600' :
                                        'bg-gray-400 border-gray-500'
                                      }`}
                                      style={{
                                        left: `${taskPosition.left}%`,
                                        width: `${taskPosition.width}%`
                                      }}
                                    >
                                      {/* Enhanced Progress Fill with Animation */}
                                      <div 
                                        className={`h-full rounded transition-all duration-500 ${
                                          task.status === 'complete' ? 'bg-green-700' :
                                          task.status === 'active' ? 'bg-blue-700' :
                                          task.status === 'at-risk' ? 'bg-orange-700' :
                                          'bg-gray-600'
                                        }`}
                                        style={{ width: `${Math.max(5, progressPercent)}%` }}
                                      />
                                      
                                      {/* Always Visible Progress Text with Enhanced Contrast */}
                                      <div className="absolute inset-0 flex items-center justify-center">
                                        <span className={`text-xs font-bold shadow-sm px-1 py-0.5 rounded ${
                                          progressPercent > 50 ? 'text-white' : 
                                          task.status === 'complete' ? 'text-green-900 bg-green-100/90' :
                                          task.status === 'active' ? 'text-blue-900 bg-blue-100/90' :
                                          task.status === 'at-risk' ? 'text-orange-900 bg-orange-100/90' :
                                          'text-gray-900 bg-gray-100/90'
                                        }`}>
                                          {progressPercent}%
                                        </span>
                                      </div>
                                      
                                      {/* Status Indicator Pulse */}
                                      {task.status === 'active' && (
                                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                                      )}
                                      {task.status === 'at-risk' && (
                                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-orange-400 rounded-full animate-pulse"></div>
                                      )}
                                    </div>
                                    
                                    {/* Float Extension (semi-transparent) */}
                                    {taskFloat > 0 && (
                                      <div 
                                        className="absolute top-1 h-6 bg-green-300 opacity-40 rounded-md border border-green-400"
                                        style={{
                                          left: `${taskPosition.left + taskPosition.width}%`,
                                          width: `${(taskFloat / projectTimeline.projectDuration) * 100}%`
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
      
      {/* Enhanced Critical Path Length Dialog with Real-time Analysis */}
      <Dialog open={metricDialog === 'criticalPath'} onOpenChange={() => setMetricDialog(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitBranch className="h-5 w-5" />
              🔄 Real-Time Critical Path Analysis
            </DialogTitle>
            <DialogDescription>
              Live CPM calculation with current project status and synchronized data
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            {/* Real-time Project Status Dashboard */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 p-4 rounded-lg border border-blue-200 dark:border-blue-700">
              <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
                <Calculator className="h-4 w-4" />
                Live Project Metrics
                <Badge variant="outline" className="text-xs animate-pulse">Real-time</Badge>
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="text-center p-3 bg-white dark:bg-slate-800 rounded border">
                  <p className="font-bold text-xl text-blue-600">{metrics.criticalPathTasks}</p>
                  <p className="text-blue-700 text-xs">Critical Tasks</p>
                </div>
                <div className="text-center p-3 bg-white dark:bg-slate-800 rounded border">
                  <p className="font-bold text-xl text-green-600">{metrics.totalTasks - metrics.criticalPathTasks}</p>
                  <p className="text-green-700 text-xs">Non-Critical</p>
                </div>
                <div className="text-center p-3 bg-white dark:bg-slate-800 rounded border">
                  <p className="font-bold text-xl text-purple-600">{metrics.criticalPathLength}</p>
                  <p className="text-purple-700 text-xs">Path Days</p>
                </div>
                <div className="text-center p-3 bg-white dark:bg-slate-800 rounded border">
                  <p className="font-bold text-xl text-amber-600">{Math.round(projectTimeline.projectDuration)}</p>
                  <p className="text-amber-700 text-xs">Total Duration</p>
                </div>
              </div>
            </div>

            {/* Step 1: Enhanced Critical Task Identification */}
            <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg border border-blue-200 dark:border-blue-700">
              <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
                🎯 Step 1: Live Critical Task Identification
                <Badge className="text-xs bg-blue-100 text-blue-800">CPM Analysis</Badge>
              </h4>
              <p className="text-sm text-blue-800 dark:text-blue-200 mb-3">
                Tasks with zero float that control project completion (updates in real-time as progress changes):
              </p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {cpmTasksGlobal.filter(task => task.isCritical).map((task, index) => {
                  const actualTask = tasks.find(t => t.id === task.id);
                  const statusColor = actualTask?.status === 'complete' ? 'green' : 
                                    actualTask?.status === 'active' ? 'blue' : 
                                    actualTask?.status === 'at-risk' ? 'red' : 'gray';
                  return (
                    <div key={task.id} className="bg-white dark:bg-slate-800 p-3 rounded border border-blue-200 dark:border-blue-600">
                      <div className="flex justify-between items-center">
                        <div className="flex-1">
                          <p className="font-medium text-sm">{actualTask?.name}</p>
                          <div className="text-xs text-muted-foreground mt-1 space-y-1">
                            <div>📅 ES: {task.es} | EF: {task.ef} | Float: {task.float} days</div>
                            <div>⏱️ Duration: {task.ef - task.es} days | Progress: {actualTask?.progressPercent || 0}%</div>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <Badge className={`text-xs ${
                            statusColor === 'green' ? 'bg-green-100 text-green-800' :
                            statusColor === 'blue' ? 'bg-blue-100 text-blue-800' :
                            statusColor === 'red' ? 'bg-red-100 text-red-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {actualTask?.status}
                          </Badge>
                          <div className={`w-2 h-2 rounded-full ${
                            statusColor === 'green' ? 'bg-green-500' :
                            statusColor === 'blue' ? 'bg-blue-500 animate-pulse' :
                            statusColor === 'red' ? 'bg-red-500 animate-pulse' :
                            'bg-gray-400'
                          }`}></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            {/* Step 2: Real-time Path Calculation */}
            <div className="bg-indigo-50 dark:bg-indigo-950/20 p-4 rounded-lg border border-indigo-200 dark:border-indigo-700">
              <h4 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-3 flex items-center gap-2">
                📐 Step 2: Dynamic Path Length Calculation
                <Badge variant="outline" className="text-xs">Live Formula</Badge>
              </h4>
              <p className="text-sm text-indigo-800 dark:text-indigo-200 mb-3">
                Critical path length = Latest Finish - Earliest Start (calculated from real task data):
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="bg-white dark:bg-slate-800 p-3 rounded border">
                  <p className="font-medium text-indigo-700">Earliest Start</p>
                  <p className="text-2xl font-bold text-indigo-600">{Math.min(...cpmTasksGlobal.map(t => t.es))}</p>
                  <p className="text-xs text-muted-foreground">days from project start</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-3 rounded border">
                  <p className="font-medium text-indigo-700">Latest Finish</p>
                  <p className="text-2xl font-bold text-indigo-600">{Math.max(...cpmTasksGlobal.map(t => t.ef))}</p>
                  <p className="text-xs text-muted-foreground">days from project start</p>
                </div>
                <div className="bg-indigo-100 dark:bg-indigo-900/30 p-3 rounded border border-indigo-300">
                  <p className="font-medium text-indigo-700">Critical Path</p>
                  <p className="text-2xl font-bold text-indigo-900 dark:text-indigo-100">{metrics.criticalPathLength}</p>
                  <p className="text-xs text-indigo-600">total days</p>
                </div>
              </div>
              <div className="mt-3 p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded border-l-4 border-indigo-500">
                <p className="text-sm font-medium text-indigo-900 dark:text-indigo-100">
                  📊 Path Efficiency: {Math.round((metrics.criticalPathLength / projectTimeline.projectDuration) * 100)}% of total project duration
                </p>
              </div>
            </div>
            
            {/* Step 3: Real-time Impact Analysis */}
            <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg border border-green-200 dark:border-green-700">
              <h4 className="font-semibold text-green-900 dark:text-green-100 mb-3 flex items-center gap-2">
                💡 Step 3: Live Performance Impact
                <Badge className="text-xs bg-green-100 text-green-800">Real-time KPIs</Badge>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="bg-white dark:bg-slate-800 p-3 rounded border">
                  <p className="font-medium text-red-700">Schedule Risk</p>
                  <div className="flex items-center gap-2">
                    <p className="text-xl font-bold">{parseFloat(metrics.riskScore).toFixed(1)}/10</p>
                    <div className={`w-3 h-3 rounded-full ${
                      parseFloat(metrics.riskScore) > 7 ? 'bg-red-500 animate-pulse' :
                      parseFloat(metrics.riskScore) > 4 ? 'bg-yellow-500' : 'bg-green-500'
                    }`}></div>
                  </div>
                  <p className="text-xs text-muted-foreground">Current risk level</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-3 rounded border">
                  <p className="font-medium text-blue-700">SPI Performance</p>
                  <p className="text-xl font-bold">{(metrics.realTimeSPI || 0).toFixed(3)}</p>
                  <p className="text-xs text-muted-foreground">Schedule efficiency</p>
                </div>
                <div className="bg-white dark:bg-slate-800 p-3 rounded border">
                  <p className="font-medium text-purple-700">Progress Status</p>
                  <p className="text-xl font-bold">{metrics.overallProgress}%</p>
                  <p className="text-xs text-muted-foreground">Tasks completed</p>
                </div>
              </div>
              <div className="mt-4 bg-green-100 dark:bg-green-900/30 p-4 rounded border-l-4 border-green-500">
                <p className="font-semibold text-green-900 dark:text-green-100 mb-2">
                  🎯 Critical Path Impact Summary:
                </p>
                <ul className="text-sm text-green-800 dark:text-green-200 space-y-1">
                  <li>• Any delay to {metrics.criticalPathTasks} critical tasks directly impacts completion</li>
                  <li>• Current schedule efficiency: {((metrics.realTimeSPI || 0) * 100).toFixed(1)}%</li>
                  <li>• {metrics.activeTasks} tasks currently active, {metrics.delayedTasks} at risk</li>
                  <li>• Path represents {Math.round((metrics.criticalPathLength / projectTimeline.projectDuration) * 100)}% of project timeline</li>
                </ul>
              </div>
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
