import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { getMonthAbbreviation } from "@/lib/date-utils";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { Edit, XCircle, AlertTriangle, AlertCircle, CheckCircle2, Clock } from "lucide-react";

interface GanttChartProps {
  tasks: Task[];
}

export function GanttChart({ tasks }: GanttChartProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskDetailOpen, setIsTaskDetailOpen] = useState(false);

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
    
    const projectStart = new Date('2025-01-15');
    const projectEnd = new Date('2025-08-30');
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
    const projectStart = new Date('2025-01-15');
    const projectEnd = new Date('2025-08-30');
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
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="font-heading text-hierarchy-primary">Executive Project Timeline</CardTitle>
            <p className="text-sm text-muted-foreground font-body">Professional schedule with baseline comparison, critical path, and dependency analysis</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1">
              <div className="w-3 h-2 bg-gray-300 opacity-40 rounded"></div>
              <span className="text-muted-foreground">Baseline</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-2 bg-primary rounded"></div>
              <span className="text-muted-foreground">Current</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-2 bg-red-500 rounded ring-1 ring-red-500"></div>
              <span className="text-muted-foreground">Critical Path</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1 border-t-2 border-gray-400 border-dashed"></div>
              <span className="text-muted-foreground">Dependencies</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-3">
        {/* Timeline Header */}
        <div className="mb-4 grid grid-cols-12 gap-2 text-xs text-muted-foreground font-medium">
          <div className="col-span-3">Task</div>
          {months.map((month, index) => (
            <div key={index} className="col-span-1 text-center">{month}</div>
          ))}
          <div className="col-span-1 text-right">Status</div>
        </div>

        {/* Timeline Rows */}
        <div className="space-y-3">
          {tasks.map((task) => {
            const riskAnalysis = getRiskAnalysis(task);
            return (
              <div key={task.id} className="grid grid-cols-12 gap-2 items-center group hover:bg-secondary p-2 rounded-lg transition-colors">
                <div className="col-span-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`p-1 rounded ${getSeverityColor(riskAnalysis.riskLevel)}`}>
                        {getSeverityIcon(riskAnalysis.riskLevel, riskAnalysis.riskType)}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-hierarchy-primary">{task.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatCurrency(parseFloat(task.estimatedCost))}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTaskClick(task);
                      }}
                      className="opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0 hover:bg-accent"
                    >
                      <Edit className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
                <div className="col-span-8">
                  <div className="relative h-8 bg-muted rounded cursor-pointer hover:bg-accent transition-colors" onClick={() => handleTaskClick(task)}>
                    {/* EXECUTIVE BASELINE OVERLAY: Faint gray bar showing original plan */}
                    {(() => {
                      const baselinePos = getBaselinePosition(task);
                      if (baselinePos) {
                        return (
                          <div
                            className="absolute top-0 h-full bg-gray-300 opacity-40 rounded"
                            style={{
                              left: `${baselinePos.left}%`,
                              width: `${baselinePos.width}%`
                            }}
                            title={`Baseline: ${task.baselineStartDate && new Date(task.baselineStartDate).toLocaleDateString()} - ${task.baselineEndDate && new Date(task.baselineEndDate).toLocaleDateString()}`}
                          />
                        );
                      }
                      return null;
                    })()}
                    
                    {/* EXECUTIVE TASK BAR: Current schedule with critical path indication */}
                    {(() => {
                      const taskPos = getTaskPosition(task);
                      const isCriticalPath = criticalPath.includes(task.id);
                      const float = taskFloat.get(task.id) || 0;
                      
                      return (
                        <div
                          className={`absolute top-0 h-full rounded ${getProgressColor(task.status, task.progressPercent)} 
                            ${isCriticalPath ? 'ring-2 ring-red-500 ring-opacity-70' : ''}`}
                          style={{
                            left: `${taskPos.left}%`,
                            width: `${taskPos.width}%`
                          }}
                          title={`Current: ${new Date(task.startDate).toLocaleDateString()} - ${new Date(task.endDate).toLocaleDateString()}${isCriticalPath ? ' (CRITICAL PATH)' : ''} | Float: ${float.toFixed(1)} days`}
                        >
                          {/* Progress fill within task bar */}
                          <div
                            className="absolute left-0 top-0 h-full bg-black bg-opacity-20 rounded"
                            style={{ width: `${task.progressPercent}%` }}
                          />
                          
                          {/* Critical Path Badge */}
                          {isCriticalPath && (
                            <div className="absolute -top-1 -right-1 bg-red-500 text-white text-xs px-1 py-0.5 rounded-full font-bold">
                              CP
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    
                    {/* Progress Label */}
                    <div className="absolute inset-0 flex items-center px-2 pointer-events-none">
                      <span className={`text-xs font-medium ${
                        task.progressPercent > 50 ? 'text-white' : 'text-foreground'
                      }`}>
                        {task.progressPercent > 0 ? `${task.progressPercent}%` : 'Pending'}
                      </span>
                    </div>
                  </div>
                  
                  {/* EXECUTIVE DEPENDENCY LINES: Visual connections between tasks */}
                  {task.dependencies && task.dependencies.split(',').filter(Boolean).map(depId => {
                    const depTask = tasks.find(t => t.id === parseInt(depId));
                    if (!depTask) return null;
                    
                    const depIndex = tasks.findIndex(t => t.id === parseInt(depId));
                    const currentIndex = tasks.findIndex(t => t.id === task.id);
                    
                    if (depIndex === -1 || currentIndex === -1) return null;
                    
                    const lineHeight = (currentIndex - depIndex) * 60; // Approximate row height
                    
                    return (
                      <div
                        key={depId}
                        className="absolute left-0 top-0 pointer-events-none"
                        style={{
                          height: `${Math.abs(lineHeight)}px`,
                          top: lineHeight > 0 ? `-${lineHeight}px` : '0px'
                        }}
                      >
                        <svg
                          className="w-full h-full"
                          style={{ overflow: 'visible' }}
                        >
                          <defs>
                            <marker
                              id={`arrowhead-${task.id}-${depId}`}
                              markerWidth="10"
                              markerHeight="7"
                              refX="10"
                              refY="3.5"
                              orient="auto"
                            >
                              <polygon
                                points="0 0, 10 3.5, 0 7"
                                fill="rgb(156, 163, 175)"
                              />
                            </marker>
                          </defs>
                          <line
                            x1="2%"
                            y1={lineHeight > 0 ? "100%" : "0%"}
                            x2="2%"
                            y2={lineHeight > 0 ? "0%" : "100%"}
                            stroke="rgb(156, 163, 175)"
                            strokeWidth="2"
                            strokeDasharray="5,5"
                            markerEnd={`url(#arrowhead-${task.id}-${depId})`}
                          />
                        </svg>
                      </div>
                    );
                  })}
                </div>
                <div className="col-span-1 text-right">
                  {getStatusBadge(task.status)}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
      
      {/* Unified Task Detail Drawer */}
      <TaskDetailDrawer
        task={selectedTask}
        open={isTaskDetailOpen}
        onOpenChange={setIsTaskDetailOpen}
      />
    </Card>
  );
}
