import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, getMonthAbbreviation } from "@/lib/date-utils";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { GanttChartDetailed } from "./gantt-chart-detailed";
import { Edit, XCircle, AlertTriangle, AlertCircle, CheckCircle2, Clock, Layers } from "lucide-react";

interface GanttChartProps {
  tasks: Task[];
}

export function GanttChart({ tasks }: GanttChartProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskDetailOpen, setIsTaskDetailOpen] = useState(false);
  const [detailedViewOpen, setDetailedViewOpen] = useState(false);

  // Debug log
  console.log('📊 GanttChart Render:', {
    tasksCount: tasks?.length || 0,
    tasksWithDependencies: tasks?.filter(t => t.dependencies)?.length || 0
  });

  // Generate month headers for the timeline
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'];

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setIsTaskDetailOpen(true);
  };

  // EXECUTIVE CRITICAL PATH ANALYSIS: Calculate critical path and task float
  const getCriticalPathAnalysis = () => {
    const taskMap = new Map(tasks.map(task => [task.id, task]));
    const criticalPath: number[] = [];
    const taskFloat = new Map<number, number>();
    
    // Calculate Early Start/Finish and Late Start/Finish for each task
    const calculateSchedule = () => {
      const earlyStart = new Map<number, Date>();
      const earlyFinish = new Map<number, Date>();
      const lateStart = new Map<number, Date>();
      const lateFinish = new Map<number, Date>();
      
      // Forward pass - calculate early start/finish
      tasks.forEach(task => {
        let earliestStart = new Date(task.startDate);
        
        // Check dependencies
        if (task.dependencies) {
          const deps = task.dependencies.split(',').filter(Boolean).map(Number);
          deps.forEach(depId => {
            const depTask = taskMap.get(depId);
            if (depTask) {
              const depFinish = earlyFinish.get(depId) || new Date(depTask.endDate);
              if (depFinish >= earliestStart) {
                earliestStart = new Date(depFinish.getTime() + 24 * 60 * 60 * 1000); // Next day
              }
            }
          });
        }
        
        earlyStart.set(task.id, earliestStart);
        const duration = new Date(task.endDate).getTime() - new Date(task.startDate).getTime();
        earlyFinish.set(task.id, new Date(earliestStart.getTime() + duration));
      });
      
      // Find project end date
      const projectEnd = Math.max(...Array.from(earlyFinish.values()).map(d => d.getTime()));
      
      // Backward pass - calculate late start/finish
      tasks.slice().reverse().forEach(task => {
        let latestFinish = new Date(projectEnd);
        
        // Find tasks that depend on this task
        const successors = tasks.filter(t => 
          t.dependencies?.split(',').includes(task.id.toString())
        );
        
        if (successors.length > 0) {
          latestFinish = new Date(Math.min(...successors.map(s => 
            lateStart.get(s.id)?.getTime() || latestFinish.getTime()
          )));
        }
        
        lateFinish.set(task.id, latestFinish);
        const duration = new Date(task.endDate).getTime() - new Date(task.startDate).getTime();
        lateStart.set(task.id, new Date(latestFinish.getTime() - duration));
      });
      
      // Calculate float for each task
      tasks.forEach(task => {
        const early = earlyStart.get(task.id)?.getTime() || 0;
        const late = lateStart.get(task.id)?.getTime() || 0;
        const float = Math.max(0, (late - early) / (24 * 60 * 60 * 1000)); // Convert to days
        taskFloat.set(task.id, float);
        
        // Tasks with zero float are on critical path
        if (float === 0) {
          criticalPath.push(task.id);
        }
      });
    };
    
    calculateSchedule();
    return { criticalPath, taskFloat };
  };

  const { criticalPath, taskFloat } = getCriticalPathAnalysis();

  // EXECUTIVE BASELINE OVERLAY: Calculate baseline positioning
  const getBaselinePosition = (task: Task) => {
    if (!task.baselineStartDate || !task.baselineEndDate) return null;
    
    // Get project dates from tasks or use defaults
    const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
    const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-15');
    const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-30');
    const projectDuration = projectEnd.getTime() - projectStart.getTime();
    
    const baselineStart = new Date(task.baselineStartDate);
    const baselineEnd = new Date(task.baselineEndDate);
    
    const baselineStartOffset = baselineStart.getTime() - projectStart.getTime();
    const baselineDuration = baselineEnd.getTime() - baselineStart.getTime();
    
    const leftPercent = (baselineStartOffset / projectDuration) * 100;
    const widthPercent = (baselineDuration / projectDuration) * 100;
    
    return { left: Math.max(0, leftPercent), width: Math.max(1, widthPercent) };
  };

  // EXECUTIVE TASK POSITIONING: Calculate current task positioning
  const getTaskPosition = (task: Task) => {
    // Get project dates from tasks or use defaults
    const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
    const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-15');
    const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-30');
    const projectDuration = projectEnd.getTime() - projectStart.getTime();
    
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    
    const taskStartOffset = taskStart.getTime() - projectStart.getTime();
    const taskDuration = taskEnd.getTime() - taskStart.getTime();
    
    const leftPercent = (taskStartOffset / projectDuration) * 100;
    const widthPercent = (taskDuration / projectDuration) * 100;
    
    return { left: Math.max(0, leftPercent), width: Math.max(1, widthPercent) };
  };

  // EXECUTIVE RISK SEVERITY ANALYSIS: Real-time probability × impact assessment  
  const getRiskAnalysis = (task: Task) => {
    const now = new Date();
    const taskEnd = new Date(task.endDate);
    const taskStart = new Date(task.startDate);
    const timeElapsed = (now.getTime() - taskStart.getTime()) / (taskEnd.getTime() - taskStart.getTime());
    const expectedProgress = Math.min(100, timeElapsed * 100);
    const actualProgress = task.progressPercent || 0;
    const progressGap = expectedProgress - actualProgress;
    
    // Budget risk analysis
    const budgetUsed = parseFloat(task.actualCost || '0');
    const budgetAllocated = parseFloat(task.estimatedCost || '0');
    const budgetOverrun = budgetUsed > budgetAllocated;
    const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;
    
    // Determine overall severity (probability × impact)
    let riskLevel = 'low';
    let riskType = 'schedule';
    
    if (budgetOverrun && budgetOverrunPercent > 50) {
      riskLevel = 'high';
      riskType = 'budget';
    } else if (progressGap > 30) {
      riskLevel = 'high';
      riskType = 'schedule';
    } else if (budgetOverrun && budgetOverrunPercent > 20) {
      riskLevel = 'medium';
      riskType = 'budget';
    } else if (progressGap > 15) {
      riskLevel = 'medium';
      riskType = 'schedule';
    } else if (progressGap > 5) {
      riskLevel = 'low';
      riskType = 'schedule';
    }
    
    return { riskLevel, riskType };
  };

  // EXECUTIVE SEVERITY ICONS: Professional risk indicators
  const getSeverityIcon = (riskLevel: string, riskType: string) => {
    if (riskLevel === 'high') {
      return riskType === 'schedule' ? 
        <XCircle className="h-3 w-3 text-white" /> :
        <AlertTriangle className="h-3 w-3 text-white" />;
    } else if (riskLevel === 'medium') {
      return riskType === 'schedule' ? 
        <AlertTriangle className="h-3 w-3 text-white" /> :
        <AlertCircle className="h-3 w-3 text-white" />;
    } else {
      return <CheckCircle2 className="h-3 w-3 text-white" />;
    }
  };

  const getSeverityColor = (riskLevel: string) => {
    switch (riskLevel) {
      case 'high':
        return 'bg-gradient-to-r from-red-500 to-red-600';
      case 'medium':
        return 'bg-gradient-to-r from-yellow-500 to-orange-500';
      default:
        return 'bg-gradient-to-r from-green-500 to-green-600';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'complete':
        return <Badge className="bg-success/10 text-success border-success/20">Complete</Badge>;
      case 'active':
        return <Badge className="bg-primary/10 text-primary border-primary/20">Active</Badge>;
      case 'at-risk':
        return <Badge className="bg-warning/10 text-warning border-warning/20">At Risk</Badge>;
      case 'scheduled':
        return <Badge className="bg-secondary text-secondary-foreground border-border">Scheduled</Badge>;
      default:
        return <Badge className="bg-muted text-muted-foreground border-border">{status}</Badge>;
    }
  };

  const getProgressColor = (status: string, progressPercent: number) => {
    if (progressPercent === 100) return 'bg-success';
    if (status === 'at-risk') return 'bg-warning';
    if (status === 'active') return 'bg-primary';
    return 'bg-muted';
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-4 bg-gradient-to-r from-blue-50/50 to-purple-50/50 dark:from-blue-950/20 dark:to-purple-950/20">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <CardTitle className="font-heading text-2xl text-hierarchy-primary">Project Timeline</CardTitle>
            <p className="text-sm text-muted-foreground font-body mt-1">Dynamic risk assessment based on actual performance vs plan</p>
          </div>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDetailedViewOpen(true)}
            className="gap-2"
          >
            <Layers className="h-4 w-4" />
            Engineering View
          </Button>
          <div className="flex items-center gap-4 text-sm ml-4">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-green-500 rounded"></div>
              <span className="text-foreground font-medium">Low Risk</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-yellow-500 rounded"></div>
              <span className="text-foreground font-medium">Medium Risk</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-red-500 rounded"></div>
              <span className="text-foreground font-medium">High Risk</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 bg-gray-400/20 rounded border border-gray-400/30"></div>
              <span className="text-foreground font-medium">Original Plan</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {/* Clean Timeline Header */}
        <div className="bg-muted/30 border-b border-border px-6 py-3">
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3 text-sm font-semibold text-foreground">Task Name</div>
            <div className="col-span-8 relative">
              <div className="flex justify-between text-xs text-muted-foreground font-medium">
                {months.map((month, index) => (
                  <div key={index} className="flex-1 text-center">{month}</div>
                ))}
              </div>
            </div>
            <div className="col-span-1 text-sm font-semibold text-foreground text-center">Progress</div>
          </div>
        </div>

        {/* Timeline Rows */}
        <div className="max-h-[600px] overflow-y-auto">
          {tasks.map((task) => {
            const riskAnalysis = getRiskAnalysis(task);
            const taskPos = getTaskPosition(task);
            const baselinePos = getBaselinePosition(task);
            const isCriticalPath = criticalPath.includes(task.id);
            
            return (
              <div key={task.id} className="grid grid-cols-12 gap-2 items-center px-6 py-4 hover:bg-muted/20 transition-colors border-b border-border/50">
                <div className="col-span-3">
                  <div className="flex items-center gap-3">
                    {/* Dynamic icon based on actual task performance */}
                    <div className={`p-2 rounded-lg ${
                      riskAnalysis.riskLevel === 'high' ? 'bg-red-100 dark:bg-red-900/30' :
                      riskAnalysis.riskLevel === 'medium' ? 'bg-yellow-100 dark:bg-yellow-900/30' :
                      riskAnalysis.riskLevel === 'low' ? 'bg-green-100 dark:bg-green-900/30' :
                      'bg-gray-100 dark:bg-gray-900/30'
                    }`}>
                      {/* Dynamic icon based on risk analysis */}
                      {riskAnalysis.riskLevel === 'high' ? 
                        <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" /> :
                       riskAnalysis.riskLevel === 'medium' ? 
                        <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-400" /> :
                       task.status === 'complete' ? 
                        <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" /> :
                       <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-foreground">{task.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {formatDate(task.startDate)} → {formatDate(task.endDate)}
                        {/* Show schedule variance if behind */}
                        {baselinePos && taskPos.left > baselinePos.left && (
                          <span className="text-red-600 ml-2">({Math.round((taskPos.left - baselinePos.left) * 2.27)} days late)</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="col-span-8">
                  <div className="relative h-12 bg-muted/50 rounded-lg overflow-hidden cursor-pointer hover:bg-muted/70 transition-colors" onClick={() => handleTaskClick(task)}>
                    {/* Baseline shadow (if schedule slipped) - shows original planned schedule */}
                    {baselinePos && Math.abs(taskPos.left - baselinePos.left) > 1 && (
                      <div
                        className="absolute top-2 bottom-2 bg-gray-400/20 rounded border border-gray-400/30"
                        style={{
                          left: `${baselinePos.left}%`,
                          width: `${baselinePos.width}%`
                        }}
                      />
                    )}
                    
                    {/* Main task bar - dynamically colored based on performance */}
                    <div
                      className={`absolute top-2 bottom-2 rounded-md shadow-sm ${
                        riskAnalysis.riskLevel === 'high' ? 'bg-red-500' :
                        riskAnalysis.riskLevel === 'medium' ? 'bg-yellow-500' :
                        task.status === 'complete' ? 'bg-green-500' :
                        task.status === 'active' ? 'bg-blue-500' :
                        'bg-gray-400'
                      } ${isCriticalPath ? 'ring-2 ring-red-500 ring-offset-1' : ''}`}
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
                      
                      {/* Critical path indicator */}
                      {isCriticalPath && (
                        <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-bold shadow-md">
                          Critical
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-span-1 flex items-center justify-center">
                  <div className={`text-2xl font-bold ${
                    task.progressPercent === 100 ? 'text-green-600' :
                    task.progressPercent >= 50 ? 'text-blue-600' :
                    task.progressPercent > 0 ? 'text-yellow-600' :
                    'text-gray-400'
                  }`}>
                    {task.progressPercent}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
      
      {/* Professional Footer */}
      <div className="bg-muted/30 border-t border-border px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            <span className="font-medium">{tasks.length}</span> total tasks • 
            <span className="font-medium text-green-600 ml-2">{tasks.filter(t => t.status === 'complete').length}</span> complete • 
            <span className="font-medium text-yellow-600 ml-2">{tasks.filter(t => t.status === 'at-risk').length}</span> at risk
          </div>
          <div className="text-sm text-muted-foreground">
            Click any task for detailed information
          </div>
        </div>
      </div>
      
      {/* Unified Task Detail Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        open={isTaskDetailOpen}
        onOpenChange={setIsTaskDetailOpen}
      />
      
      {/* Detailed Engineering View */}
      <GanttChartDetailed
        tasks={tasks}
        open={detailedViewOpen}
        onOpenChange={setDetailedViewOpen}
      />
    </Card>
  );
}
