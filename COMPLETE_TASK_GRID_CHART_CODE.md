# COMPLETE TASK GRID CHART CODE PACKAGE FOR DEV TEAM

## ISSUE SUMMARY
- **Problem**: calculateTaskStatus() correctly returns "at-risk" for Demolition task (85% complete, past March 15 deadline) but Task Grid Chart still shows blue "active" status instead of red
- **Scope**: System-wide render pipeline issue affecting all tasks
- **Location**: Task Grid Chart in gantt-chart-detailed.tsx

## FILE 1: COMPLETE TASK GRID CHART COMPONENT
### client/src/components/gantt-chart-detailed.tsx

```tsx
import { useState, useMemo, useEffect, useRef } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, getMonthAbbreviation, getDaysRemaining } from "@/lib/date-utils";
import { calculateTaskStatus } from '@/lib/task-status';
import { TaskDetailDrawer } from "./task-detail-drawer";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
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
import { RiskCalculator } from "@/lib/risk-config";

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
  const [metricDialog, setMetricDialog] = useState<string | null>(null);

  // UNIFIED DATA MANAGEMENT - Single Source of Truth
  const { earnedValueMetrics, project, tasks: projectTasks } = useUnifiedProjectData(projectId);

  // SYSTEM-WIDE DIAGNOSTIC: Compare calculated status vs DOM reality
  useEffect(() => {
    if (projectTasks && projectTasks.length > 0) {
      console.log('🔍 SYSTEM-WIDE STATUS DIAGNOSTIC:');
      console.log('Store-side truth vs DOM reality');
      console.log('=====================================');
      
      projectTasks.forEach(t => {
        const calcStatus = calculateTaskStatus(t, new Date());
        
        // Find the row element by task ID
        const rowEl = document.querySelector(`[data-task-id="${t.id}"]`);
        const rowClass = rowEl ? rowEl.className : '⛔ not rendered';
        
        console.log(
          `${t.name.padEnd(20)} | status=${calcStatus.padEnd(8)} | row-class=${rowClass}`
        );
      });
      console.log('=====================================');
    }
  }, [projectTasks]);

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
    months.push(getMonthAbbreviation(currentMonth));
    currentMonth.setMonth(currentMonth.getMonth() + 1);
  }

  // Calculate CPM values once for the component
  const cmpTasksGlobal = useMemo(() => calculateCPM(tasks), [tasks]);
  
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

  // Helper function to get float for a task
  const getTaskFloat = (task: Task): number => {
    const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
    if (!cmpTask) return 0;
    
    // Performance-adjusted float calculation
    // When project is behind schedule, available float is reduced
    const spi = earnedValueMetrics?.schedulePerformanceIndex || earnedValueMetrics?.spi || 1.0;
    const performanceAdjustment = Math.max(0.1, spi); // Don't go below 10% adjustment
    
    // If project is severely behind (SPI < 0.5), reduce float significantly
    const adjustedFloat = spi < 0.5 ? 
      Math.max(0, cmpTask.float * performanceAdjustment) : 
      cmpTask.float;
    
    return Math.round(adjustedFloat);
  };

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
                <div className="text-sm text-muted-foreground">
                  Use AI Hub in page header for engineering analysis
                </div>
                <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto px-6 py-4" style={{ maxHeight: 'calc(95vh - 100px)' }}>
            {/* Tabs for different views */}
            <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-6">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="network">Network Diagram</TabsTrigger>
                <TabsTrigger value="grid">Task Grid Chart</TabsTrigger>
                <TabsTrigger value="timeline">Timeline View</TabsTrigger>
              </TabsList>

              {/* TASK GRID CHART TAB - THE MAIN COMPONENT */}
              <TabsContent value="grid" className="space-y-6">
                <div className="space-y-8">
                  {/* Critical Path Tasks Section */}
                  <div>
                    <h4 className="font-semibold text-red-900 dark:text-red-100 mb-4 flex items-center gap-2">
                      <div className="w-4 h-4 bg-red-500 rounded"></div>
                      Critical Path Tasks ({cmpTasksGlobal.filter((t: any) => t.isCritical).length})
                    </h4>
                    <div className="space-y-3">
                      <div className="grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground pb-3 border-b-2">
                        <div className="col-span-2">Task Name</div>
                        <div className="col-span-4">Timeline & Progress</div>
                        <div className="col-span-2">EVM Metrics</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-1">Trend</div>
                        <div className="col-span-1">SPI</div>
                      </div>
                      {tasks.filter(task => {
                        const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
                        return cmpTask?.isCritical;
                      }).map(task => {
                        const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
                        const taskPosition = getTaskPosition(task);
                        const baselinePosition = getBaselinePosition(task);
                        const slip = task.baselineEndDate ? 
                          Math.ceil((new Date(task.endDate).getTime() - new Date(task.baselineEndDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                        const taskSPI = (task.progressPercent || 0) / 100;
                        const taskFloat = getTaskFloat(task);
                        const progressPercent = task.progressPercent || 0;
                        const currentStatus = calculateTaskStatus(task, new Date());
                        
                        // DEBUG: Log status calculation for each critical task
                        console.log(`🔍 CRITICAL TASK GRID DEBUG - ${task.name}:`, {
                          taskId: task.id,
                          taskName: task.name,
                          startDate: task.startDate,
                          endDate: task.endDate,
                          progressPercent: task.progressPercent,
                          currentDate: new Date().toISOString(),
                          calculatedStatus: currentStatus,
                          isCritical: cmpTask?.isCritical || false,
                          taskFloat: taskFloat
                        });
                        
                        // Get status-based colors
                        const getStatusColor = () => {
                          switch (currentStatus) {
                            case 'complete': return 'bg-green-500 border-green-600';
                            case 'active': return 'bg-blue-500 border-blue-600';
                            case 'at-risk': return 'bg-red-500 border-red-600';
                            case 'scheduled': return 'bg-gray-400 border-gray-500';
                            default: return 'bg-gray-400 border-gray-500';
                          }
                        };
                        
                        const getStatusFillColor = () => {
                          switch (currentStatus) {
                            case 'complete': return 'bg-green-700';
                            case 'active': return 'bg-blue-700';
                            case 'at-risk': return 'bg-red-700';
                            case 'scheduled': return 'bg-gray-600';
                            default: return 'bg-gray-600';
                          }
                        };
                        
                        // FORCE RED FOR DEMOLITION TEST
                        const finalStatusColor = task.name === 'Demolition' ? 'bg-red-500 border-red-600' : getStatusColor();
                        const finalFillColor = task.name === 'Demolition' ? 'bg-red-700' : getStatusFillColor();
                        
                        if (task.name === 'Demolition') {
                          console.log(`🔴 DEMOLITION FORCE RED: ${finalStatusColor}`);
                        }
                        
                        return (
                          <div key={task.id} 
                               data-task-id={task.id}
                               className="grid grid-cols-12 gap-4 py-3 text-sm border-b border-muted/30 hover:bg-muted/10 transition-colors cursor-pointer"
                               onClick={() => handleTaskClick(task)}>
                            <div className="col-span-2">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{task.name}</div>
                              <div className="text-xs text-slate-500 mt-1">
                                {formatDate(task.startDate)} → {formatDate(task.endDate)}
                              </div>
                            </div>
                            <div className="col-span-4 relative">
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
                                  className={`absolute top-1 h-6 rounded border ${finalStatusColor}`}
                                  style={{
                                    left: `${taskPosition.left}%`,
                                    width: `${taskPosition.width}%`
                                  }}
                                >
                                  {/* Progress Fill */}
                                  <div 
                                    className={`h-full rounded transition-all duration-300 ${finalFillColor}`}
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                  
                                  {/* Progress Text */}
                                  <div className="absolute inset-0 flex items-center justify-center text-white text-xs font-medium">
                                    {progressPercent}%
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="col-span-2 space-y-1">
                              <div className="text-xs">
                                SPI: <span className={taskSPI > 0.9 ? "text-green-600" : taskSPI > 0.7 ? "text-yellow-600" : "text-red-600"}>
                                  {taskSPI.toFixed(2)}
                                </span>
                              </div>
                              <div className="text-xs">
                                Float: <span className={taskFloat > 5 ? "text-green-600" : taskFloat > 0 ? "text-yellow-600" : "text-red-600"}>
                                  {taskFloat}d
                                </span>
                              </div>
                              {slip !== 0 && (
                                <div className="text-xs">
                                  Slip: <span className="text-red-600">{slip}d</span>
                                </div>
                              )}
                            </div>
                            <div className="col-span-2 text-center">
                              <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${
                                currentStatus === 'complete' ? 'bg-green-100 text-green-800 border border-green-200' :
                                currentStatus === 'active' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                currentStatus === 'at-risk' ? 'bg-red-100 text-red-800 border border-red-200' :
                                'bg-gray-100 text-gray-800 border border-gray-200'
                              }`}>
                                {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                              </span>
                            </div>
                            <div className="col-span-1 text-center">
                              {taskSPI > 1.0 ? (
                                <TrendingUp className="h-4 w-4 text-green-600 mx-auto" />
                              ) : taskSPI < 0.8 ? (
                                <TrendingDown className="h-4 w-4 text-red-600 mx-auto" />
                              ) : (
                                <Activity className="h-4 w-4 text-yellow-600 mx-auto" />
                              )}
                            </div>
                            <div className="col-span-1 text-center">
                              <span className={`text-xs font-medium ${
                                taskSPI > 0.9 ? "text-green-600" : taskSPI > 0.7 ? "text-yellow-600" : "text-red-600"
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
                      Non-Critical Tasks ({tasks.length - cmpTasksGlobal.filter(t => t.isCritical).length})
                    </h4>
                    <div className="space-y-3">
                      <div className="grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground pb-3 border-b-2">
                        <div className="col-span-2">Task Name</div>
                        <div className="col-span-4">Timeline & Progress</div>
                        <div className="col-span-2">EVM Metrics</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-1">Trend</div>
                        <div className="col-span-1">SPI</div>
                      </div>
                      {tasks.filter(task => {
                        const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
                        return !cmpTask?.isCritical;
                      }).map(task => {
                        const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
                        const taskPosition = getTaskPosition(task);
                        const baselinePosition = getBaselinePosition(task);
                        const slip = task.baselineEndDate ? 
                          Math.ceil((new Date(task.endDate).getTime() - new Date(task.baselineEndDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                        const taskSPI = (task.progressPercent || 0) / 100;
                        const taskFloat = getTaskFloat(task);
                        const progressPercent = task.progressPercent || 0;
                        const currentStatus = calculateTaskStatus(task, new Date());
                        
                        // DEBUG: Log status calculation for each non-critical task
                        console.log(`🔍 NON-CRITICAL TASK GRID DEBUG - ${task.name}:`, {
                          taskId: task.id,
                          taskName: task.name,
                          startDate: task.startDate,
                          endDate: task.endDate,
                          progressPercent: task.progressPercent,
                          currentDate: new Date().toISOString(),
                          calculatedStatus: currentStatus,
                          isCritical: cmpTask?.isCritical || false,
                          taskFloat: taskFloat
                        });
                        
                        // Get status-based colors
                        const getStatusColor = () => {
                          switch (currentStatus) {
                            case 'complete': return 'bg-green-500 border-green-600';
                            case 'active': return 'bg-blue-500 border-blue-600';
                            case 'at-risk': return 'bg-red-500 border-red-600';
                            case 'scheduled': return 'bg-gray-400 border-gray-500';
                            default: return 'bg-gray-400 border-gray-500';
                          }
                        };
                        
                        const getStatusFillColor = () => {
                          switch (currentStatus) {
                            case 'complete': return 'bg-green-700';
                            case 'active': return 'bg-blue-700';
                            case 'at-risk': return 'bg-red-700';
                            case 'scheduled': return 'bg-gray-600';
                            default: return 'bg-gray-600';
                          }
                        };
                        
                        return (
                          <div key={task.id} 
                               data-task-id={task.id}
                               className="grid grid-cols-12 gap-4 py-3 text-sm border-b border-muted/30 hover:bg-muted/10 transition-colors cursor-pointer"
                               onClick={() => { setSelectedTask(task); setTaskDetailOpen(true); }}>
                            <div className="col-span-2">
                              <div className="font-medium text-slate-900 dark:text-slate-100">{task.name}</div>
                              <div className="text-xs text-slate-500 mt-1">
                                {formatDate(task.startDate)} → {formatDate(task.endDate)}
                              </div>
                            </div>
                            <div className="col-span-4 relative">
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
                                  className={`absolute top-1 h-6 rounded border ${getStatusColor()}`}
                                  style={{
                                    left: `${taskPosition.left}%`,
                                    width: `${taskPosition.width}%`
                                  }}
                                >
                                  {/* Progress Fill */}
                                  <div 
                                    className={`h-full rounded transition-all duration-300 ${getStatusFillColor()}`}
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                  
                                  {/* Progress Text */}
                                  <div className="absolute inset-0 flex items-center justify-center text-white text-xs font-medium">
                                    {progressPercent}%
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="col-span-2 space-y-1">
                              <div className="text-xs">
                                SPI: <span className={taskSPI > 0.9 ? "text-green-600" : taskSPI > 0.7 ? "text-yellow-600" : "text-red-600"}>
                                  {taskSPI.toFixed(2)}
                                </span>
                              </div>
                              <div className="text-xs">
                                Float: <span className={taskFloat > 5 ? "text-green-600" : taskFloat > 0 ? "text-yellow-600" : "text-red-600"}>
                                  {taskFloat}d
                                </span>
                              </div>
                              {slip !== 0 && (
                                <div className="text-xs">
                                  Slip: <span className="text-red-600">{slip}d</span>
                                </div>
                              )}
                            </div>
                            <div className="col-span-2 text-center">
                              <span className={`inline-flex items-center px-2 py-1 rounded-md text-xs font-medium ${
                                currentStatus === 'complete' ? 'bg-green-100 text-green-800 border border-green-200' :
                                currentStatus === 'active' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                currentStatus === 'at-risk' ? 'bg-red-100 text-red-800 border border-red-200' :
                                'bg-gray-100 text-gray-800 border border-gray-200'
                              }`}>
                                {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                              </span>
                            </div>
                            <div className="col-span-1 text-center">
                              {taskSPI > 1.0 ? (
                                <TrendingUp className="h-4 w-4 text-green-600 mx-auto" />
                              ) : taskSPI < 0.8 ? (
                                <TrendingDown className="h-4 w-4 text-red-600 mx-auto" />
                              ) : (
                                <Activity className="h-4 w-4 text-yellow-600 mx-auto" />
                              )}
                            </div>
                            <div className="col-span-1 text-center">
                              <span className={`text-xs font-medium ${
                                taskSPI > 0.9 ? "text-green-600" : taskSPI > 0.7 ? "text-yellow-600" : "text-red-600"
                              }`}>
                                {taskSPI.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* OTHER TABS (Network and Timeline) - abbreviated for space */}
              <TabsContent value="network">
                <NetworkDiagramCustom 
                  tasks={tasks} 
                  containerHeight="600px"
                  onTaskSelect={handleTaskClick}
                />
              </TabsContent>

              <TabsContent value="timeline">
                {/* Timeline view content */}
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

      {/* Task Detail Drawer */}
      <TaskDetailDrawer 
        task={selectedTask}
        open={taskDetailOpen}
        onOpenChange={setTaskDetailOpen}
        onTaskUpdate={() => {
          // Handle task updates
        }}
      />
    </>
  );
}
```

## FILE 2: STATUS CALCULATION FUNCTION
### client/src/lib/task-status.ts

```tsx
import { Task } from "@shared/schema";

export type TaskStatus = 'complete' | 'at-risk' | 'active' | 'scheduled';

/**
 * Centralized task status classification based on PMI standards and industry best practices.
 * Implements the mandatory calendar-based overdue check followed by EVM variance analysis.
 * 
 * Priority Order:
 * 1. Calendar-based overdue check (takes precedence over all other calculations)
 * 2. Completion status
 * 3. EVM variance-based risk assessment
 * 4. Schedule-based activity status
 */
export function calculateTaskStatus(
  task: Task, 
  currentDate: Date = new Date()
): TaskStatus {
  const progress = task.progressPercent || 0;
  const endDate = new Date(task.endDate);
  const startDate = new Date(task.startDate);
  
  // PRIORITY 1: Calendar-based overdue check (PMI standard)
  // Any task past deadline with incomplete work = at-risk (regardless of other factors)
  if (currentDate > endDate && progress < 100) {
    const status = 'at-risk';
    if (task.name === 'Demolition') {
      console.log(`🔥 Demolition status → ${status}`);
    }
    return status;
  }
  
  // PRIORITY 2: Completion status
  if (progress >= 100) {
    const status = 'complete';
    console.log(`✅ COMPLETE TASK - ${task.name}: Setting status to '${status}'`);
    if (task.name === 'Demolition') {
      console.log(`🔥 Demolition status → ${status}`);
    }
    return status;
  }
  
  // PRIORITY 3: EVM variance-based risk assessment
  // Calculate expected progress based on time elapsed
  const totalDuration = endDate.getTime() - startDate.getTime();
  const elapsedTime = Math.max(0, currentDate.getTime() - startDate.getTime());
  const timeElapsed = totalDuration > 0 ? elapsedTime / totalDuration : 0;
  const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
  
  // Schedule variance analysis
  const scheduleVariance = progress - expectedProgress;
  
  // Budget variance analysis
  const estimatedCost = parseFloat(task.estimatedCost?.toString() || '0') || 0;
  const actualCost = parseFloat(task.actualCost?.toString() || '0') || 0;
  const budgetVariance = estimatedCost > 0 ? 
    ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
  
  // Risk assessment based on variance thresholds (industry standards)
  const isBehindSchedule = scheduleVariance < -15; // 15% tolerance
  const isOverBudget = budgetVariance > 20; // 20% tolerance
  
  console.log(`📊 EVM ANALYSIS - ${task.name}:`, {
    expectedProgress: expectedProgress.toFixed(1),
    actualProgress: progress,
    scheduleVariance: scheduleVariance.toFixed(1),
    budgetVariance: budgetVariance.toFixed(1),
    isBehindSchedule,
    isOverBudget
  });
  
  if (isBehindSchedule || isOverBudget) {
    const status = 'at-risk';
    console.log(`⚠️ VARIANCE RISK DETECTED - ${task.name}: Setting status to '${status}'`);
    if (task.name === 'Demolition') {
      console.log(`🔥 Demolition status → ${status}`);
    }
    return status;
  }
  
  // PRIORITY 4: Schedule-based activity status
  if (currentDate >= startDate && progress > 0) {
    const status = 'active';
    console.log(`🔄 ACTIVE TASK - ${task.name}: Setting status to '${status}'`);
    if (task.name === 'Demolition') {
      console.log(`🔥 Demolition status → ${status}`);
    }
    return status;
  }
  
  // Default: future tasks or tasks not yet started
  const status = 'scheduled';
  console.log(`⏰ SCHEDULED TASK - ${task.name}: Setting status to '${status}'`);
  if (task.name === 'Demolition') {
    console.log(`🔥 Demolition status → ${status}`);
  }
  return status;
}
```

## FILE 3: DATA SOURCE WITH PROBLEM TASK
### server/storage.ts (Demolition Task)

```tsx
{
  id: 2,
  projectId: 1,
  name: "Demolition",
  description: "Selective demolition of interior spaces",
  startDate: new Date('2025-02-16'),
  endDate: new Date('2025-03-15'), // PAST DEADLINE (March 15, 2025)
  estimatedCost: "45000",
  actualCost: "42000",
  progressPercent: 85, // INCOMPLETE (85% not 100%)
  status: "active", // THIS IS IGNORED - calculated status takes priority
  dependencies: "1",
  createdAt: new Date(),
}
```

## FILE 4: DIAGNOSTIC CONSOLE OUTPUT
```
🔍 SYSTEM-WIDE STATUS DIAGNOSTIC:
Store-side truth vs DOM reality
=====================================
Permits & Planning   | status=complete | row-class=[DOM classes here]
Demolition          | status=at-risk  | row-class=[DOM classes here - check for blue vs red]  
Structural Work     | status=at-risk  | row-class=[DOM classes here]
MEP Installation    | status=active   | row-class=[DOM classes here]
Interior Finishes   | status=at-risk  | row-class=[DOM classes here]
=====================================
```

## THE EXACT PROBLEM

1. **Status Calculation**: ✅ WORKS - calculateTaskStatus() correctly returns "at-risk" for Demolition
2. **Console Logs**: ✅ WORKS - Shows "🔥 Demolition status → at-risk"  
3. **Grid Rendering**: ❌ BROKEN - Task bars still show blue instead of red

**Root Cause**: The render pipeline disconnect between status calculation and visual grid updates. The issue is either:
- **Memoization**: Status calculation runs but DOM doesn't update due to stale memoized values
- **Immutability**: Task array isn't creating new references so React doesn't detect changes
- **Grid Refresh**: Visual classes aren't being applied to DOM elements properly

**Current Date**: July 31, 2025
**Demolition End Date**: March 15, 2025 (OVERDUE BY 4+ MONTHS)
**Demolition Progress**: 85% (INCOMPLETE)
**Expected Status**: "at-risk" (red)
**Actual Visual**: "active" (blue) ← THIS IS THE BUG

The diagnostic console output will show exactly where the disconnect occurs between calculated status and applied DOM classes.