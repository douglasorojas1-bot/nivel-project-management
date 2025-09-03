import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, getMonthAbbreviation } from "@/lib/date-utils";
import { calculateTaskStatus, getStatusBadgeVariant } from '@/lib/task-status';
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

  // Enhanced resource allocation for tasks
  const getTaskResource = (task: Task) => {
    const resourceMap = {
      'permits': { icon: '📋', team: 'Planning', lead: 'PM', priority: 'critical', effort: '40hrs' },
      'demo': { icon: '🔨', team: 'Demo Crew', lead: 'Demo Lead', priority: 'high', effort: '120hrs' },
      'structural': { icon: '🏗️', team: 'Structure', lead: 'Site Mgr', priority: 'high', effort: '200hrs' },
      'electrical': { icon: '⚡', team: 'Electrical', lead: 'Electrician', priority: 'medium', effort: '80hrs' },
      'plumbing': { icon: '🔧', team: 'Plumbing', lead: 'Plumber', priority: 'medium', effort: '60hrs' },
      'interior': { icon: '🎨', team: 'Finishes', lead: 'Finish Lead', priority: 'medium', effort: '100hrs' },
      'inspection': { icon: '✅', team: 'QA', lead: 'Inspector', priority: 'critical', effort: '20hrs' }
    };
    
    const taskType = task.name.toLowerCase();
    const matchedType = Object.keys(resourceMap).find(type => taskType.includes(type));
    return resourceMap[matchedType as keyof typeof resourceMap] || 
           { icon: '⚙️', team: 'General', lead: 'TBD', priority: 'medium', effort: '50hrs' };
  };

  // Enhanced budget variance calculation
  const getBudgetVariance = (task: Task) => {
    const estimated = parseFloat(task.estimatedCost?.toString() || '0');
    const actual = parseFloat(task.actualCost?.toString() || '0');
    if (estimated === 0) return { variance: 0, status: 'normal' };
    const variance = ((actual - estimated) / estimated) * 100;
    const status = variance > 15 ? 'over' : variance < -15 ? 'under' : 'normal';
    return { variance: Math.round(variance), status };
  };

  // Enhanced task dependencies mapping
  const getTaskDependencies = (task: Task) => {
    if (!task.dependencies) return [];
    return task.dependencies.split(',').map(dep => parseInt(dep.trim())).filter(id => !isNaN(id));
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

  const getStatusBadge = (task: Task) => {
    const today = new Date();
    const currentStatus = calculateTaskStatus(task, today);
    const variant = getStatusBadgeVariant(currentStatus);
    
    return <Badge className={variant}>{currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}</Badge>;
  };

  const getProgressColor = (task: Task, progressPercent: number) => {
    const today = new Date();
    const currentStatus = calculateTaskStatus(task, today);
    
    if (progressPercent === 100) return 'bg-success';
    if (currentStatus === 'at-risk') return 'bg-warning';
    if (currentStatus === 'active') return 'bg-primary';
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
              <div className="w-4 h-4 bg-muted rounded border border-border"></div>
              <span className="text-foreground font-medium">Original Plan</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0 relative">
        {/* TODAY LINE ACROSS ENTIRE CHART - RED DASHED */}
        <div 
          className="absolute top-0 bottom-0 w-1 z-50 pointer-events-none"
          style={{ 
            left: '45%', // Position roughly where January ends
            borderLeft: '4px dashed #ef4444'
          }}
          title="TODAY"
          aria-label="TODAY" 
          role="presentation"
        />
        
        {/* Enhanced Timeline Header */}
        <div className="bg-muted/30 border-b border-border px-6 py-3">
          <div className="grid grid-cols-16 gap-2">
            <div className="col-span-4 text-sm font-semibold text-foreground">Task & Resource</div>
            <div className="col-span-8 relative">
              <div className="flex justify-between text-xs text-muted-foreground font-medium">
                {months.map((month, index) => (
                  <div key={index} className="flex-1 text-center">{month}</div>
                ))}
              </div>
              {/* TODAY LINE - RED DASHED EXTENDS FULL HEIGHT */}
              <div 
                className="absolute top-0 bottom-0 w-1 z-50 pointer-events-none"
                style={{ 
                  left: '50%', // Position at middle for now
                  borderLeft: '3px dashed #ef4444'
                }}
                title="TODAY"
                aria-label="TODAY"
                role="presentation"
              />
            </div>
            <div className="col-span-1 text-sm font-semibold text-foreground text-center">Progress</div>
            <div className="col-span-1 text-sm font-semibold text-foreground text-center">Effort</div>
            <div className="col-span-1 text-sm font-semibold text-foreground text-center">Budget</div>
            <div className="col-span-1 text-sm font-semibold text-foreground text-center">Priority</div>
          </div>
        </div>

        {/* Enhanced Timeline Rows */}
        <div className="max-h-[600px] overflow-y-auto">
          {tasks.map((task) => {
            const today = new Date();
            const currentStatus = calculateTaskStatus(task, today);
            const riskAnalysis = getRiskAnalysis(task);
            const taskPos = getTaskPosition(task);
            const baselinePos = getBaselinePosition(task);
            const isCriticalPath = criticalPath.includes(task.id);
            const resource = getTaskResource(task);
            const budgetVariance = getBudgetVariance(task);
            const dependencies = getTaskDependencies(task);
            
            // Dynamic row background colors based on calculated status
            const getRowBackgroundColor = () => {
              if (currentStatus === 'complete') return 'bg-green-50 hover:bg-green-100 dark:bg-green-950 dark:hover:bg-green-900';
              if (currentStatus === 'active') return 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 dark:hover:bg-blue-900';
              if (currentStatus === 'at-risk') return 'bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900';
              if (currentStatus === 'scheduled') return 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800';
              return 'hover:bg-muted/20'; // fallback
            };
            
            return (
              <div key={task.id} className={`grid grid-cols-16 gap-2 items-center px-6 py-4 transition-colors border-b border-border/50 ${getRowBackgroundColor()}`}>
                <div className="col-span-4">
                  <div className="flex items-center gap-3">
                    {/* Enhanced task type icon */}
                    <div className={`p-2 rounded-lg ${
                              riskAnalysis.riskLevel === 'high' ? 'bg-error/10' :
        riskAnalysis.riskLevel === 'medium' ? 'bg-warning/10' :
        riskAnalysis.riskLevel === 'low' ? 'bg-success/10' :
        'bg-muted'
                    }`}>
                      <span className="text-lg">{resource.icon}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{task.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-2">
                        <span className="truncate">{formatDate(task.startDate)} → {formatDate(task.endDate)}</span>
                        {/* Show schedule variance if behind */}
                        {baselinePos && taskPos.left > baselinePos.left && (
                          <span className="text-red-600 whitespace-nowrap">+{Math.round((taskPos.left - baselinePos.left) * 2.27)}d</span>
                        )}
                      </div>
                      <div className="text-xs text-blue-600 font-medium truncate">
                        👤 {resource.team} • {resource.lead}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="col-span-8">
                  <div className="relative h-14 bg-muted/50 rounded-lg overflow-hidden cursor-pointer hover:bg-muted/70 transition-colors" onClick={() => handleTaskClick(task)}>
                    {/* Baseline shadow (if schedule slipped) */}
                    {baselinePos && Math.abs(taskPos.left - baselinePos.left) > 1 && (
                      <div
                        className="absolute top-3 bottom-3 bg-muted rounded border border-border"
                        style={{
                          left: `${baselinePos.left}%`,
                          width: `${baselinePos.width}%`
                        }}
                      />
                    )}
                    
                    {/* Main task bar with enhanced styling */}
                    <div
                      className={`absolute top-3 bottom-3 rounded-md shadow-lg ${
                        riskAnalysis.riskLevel === 'high' ? 'bg-gradient-to-r from-red-500 to-red-600' :
                        riskAnalysis.riskLevel === 'medium' ? 'bg-gradient-to-r from-yellow-500 to-orange-500' :
                        currentStatus === 'complete' ? 'bg-gradient-to-r from-green-500 to-green-600' :
                        currentStatus === 'active' ? 'bg-gradient-to-r from-blue-500 to-blue-600' :
                        'bg-gradient-to-r from-gray-400 to-gray-500'
                      } ${isCriticalPath ? 'ring-2 ring-red-500 ring-offset-1' : ''}`}
                      style={{
                        left: `${taskPos.left}%`,
                        width: `${taskPos.width}%`
                      }}
                    >
                      {/* Progress fill with pattern */}
                      <div
                        className="absolute left-0 top-0 bottom-0 bg-black/20 rounded-md"
                        style={{ width: `${task.progressPercent}%` }}
                      />
                      
                      {/* Progress text with enhanced visibility */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs font-bold text-white drop-shadow-md">
                          {task.progressPercent}%
                        </span>
                      </div>
                      
                      {/* Critical path indicator */}
                      {isCriticalPath && (
                        <div className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-bold shadow-md">
                          Critical
                        </div>
                      )}

                      {/* Dependencies indicator */}
                      {dependencies.length > 0 && (
                        <div className="absolute -left-2 top-0 bottom-0 flex items-center">
                          <div className="w-1 h-6 bg-blue-400 rounded-full"></div>
                        </div>
                      )}
                    </div>

                    {/* Dependency arrows (simplified) */}
                    {dependencies.length > 0 && (
                      <div className="absolute left-0 top-1 text-blue-500">
                        <div className="text-xs font-medium">← {dependencies.length}</div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="col-span-1 flex items-center justify-center">
                  <div className={`text-lg font-bold ${
                    task.progressPercent === 100 ? 'text-green-600' :
                    task.progressPercent >= 50 ? 'text-blue-600' :
                    task.progressPercent > 0 ? 'text-yellow-600' :
                    'text-muted-foreground'
                  }`}>
                    {task.progressPercent}%
                  </div>
                </div>
                <div className="col-span-1 flex items-center justify-center">
                  <div className="text-xs font-medium text-center">
                    <div className="text-blue-600">{resource.effort}</div>
                    <div className="text-muted-foreground">effort</div>
                  </div>
                </div>
                <div className="col-span-1 flex items-center justify-center">
                  <div className={`text-xs font-bold text-center ${
                    budgetVariance.status === 'over' ? 'text-red-600' :
                    budgetVariance.status === 'under' ? 'text-green-600' :
                    'text-foreground'
                  }`}>
                    <div>{budgetVariance.variance}%</div>
                    <div className="text-muted-foreground font-normal">variance</div>
                  </div>
                </div>
                <div className="col-span-1 flex items-center justify-center">
                  <div className={`px-2 py-1 rounded text-xs font-bold border ${
                    resource.priority === 'critical' ? 'bg-red-100 text-red-800 border-red-200' :
                    resource.priority === 'high' ? 'bg-orange-100 text-orange-800 border-orange-200' :
                    'bg-blue-100 text-blue-800 border-blue-200'
                  }`}>
                    {resource.priority.charAt(0).toUpperCase()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
      
      {/* Enhanced Professional Footer with Legend */}
      <div className="bg-muted/30 border-t border-border px-6 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Task Statistics */}
          <div className="text-sm text-muted-foreground">
            <div className="font-semibold mb-2">Project Overview</div>
            <div className="space-y-1">
              <div><span className="font-medium">{tasks.length}</span> total tasks</div>
              <div><span className="font-medium text-green-600">{tasks.filter(t => t.status === 'complete').length}</span> complete</div>
              <div><span className="font-medium text-blue-600">{tasks.filter(t => t.status === 'active').length}</span> active</div>
              <div><span className="font-medium text-red-600">{tasks.filter(t => t.status === 'at-risk').length}</span> at risk</div>
            </div>
          </div>

          {/* Visual Legend */}
          <div className="text-sm text-muted-foreground">
            <div className="font-semibold mb-2">Visual Legend</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gradient-to-r from-red-500 to-red-600 rounded"></div>
                <span>High Risk</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gradient-to-r from-yellow-500 to-orange-500 rounded"></div>
                <span>Medium Risk</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gradient-to-r from-green-500 to-green-600 rounded"></div>
                <span>Complete</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-blue-600 rounded"></div>
                <span>Active</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1 h-3 bg-blue-400 rounded-full"></div>
                <span>Has Dependencies</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-muted rounded border border-border"></div>
                <span>Baseline</span>
              </div>
            </div>
          </div>

          {/* Priority & Resource Legend */}
          <div className="text-sm text-muted-foreground">
            <div className="font-semibold mb-2">Priorities & Resources</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-red-100 text-red-800 border border-red-200 rounded text-center text-xs font-bold">C</div>
                <span>Critical</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-orange-100 text-orange-800 border border-orange-200 rounded text-center text-xs font-bold">H</div>
                <span>High</span>
              </div>
              <div className="flex items-center gap-2">
                <span>📋</span>
                <span>Planning</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🔨</span>
                <span>Construction</span>
              </div>
              <div className="flex items-center gap-2">
                <span>⚡</span>
                <span>Electrical</span>
              </div>
              <div className="flex items-center gap-2">
                <span>🎨</span>
                <span>Finishes</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-4 pt-3 border-t border-border/50 text-center text-sm text-muted-foreground">
          Click any task for detailed information • Hover for tooltips • Budget variance shows cost over/under estimates
        </div>
      </div>
      
      {/* Unified Task Detail Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        open={isTaskDetailOpen}
        onOpenChange={setIsTaskDetailOpen}
        projectId={selectedTask?.projectId || 1}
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
