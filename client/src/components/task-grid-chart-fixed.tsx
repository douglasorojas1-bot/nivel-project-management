import { useState, useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/date-utils";
import { calculateTaskStatus } from '@/lib/task-status';
import { TaskDetailDrawer } from "./task-detail-drawer";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { 
  TrendingUp, TrendingDown, Activity
} from "lucide-react";
import { calculateCPM } from "@/lib/cpm-calculations";
import { resolveCPMRequiredFinishDate } from "@/lib/cpm-deadline";

interface TaskGridChartFixedProps {
  projectId?: number;
}

export function TaskGridChartFixed({ projectId = 1 }: TaskGridChartFixedProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);

  // CRITICAL FIX #1: Use fresh projectTasks instead of stale tasks prop
  const { earnedValueMetrics, project, tasks: projectTasks } = useUnifiedProjectData(projectId);

  // SYSTEM-WIDE DIAGNOSTIC: Compare calculated status vs DOM reality
  useEffect(() => {
    if (projectTasks && projectTasks.length > 0) {
      console.log('🔍 FIXED TASK GRID STATUS DIAGNOSTIC:');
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

  // Calculate project timeline from projectTasks
  const allDates = projectTasks ? projectTasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]) : [];
  const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-14');
  const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-29');
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);

  // CRITICAL FIX #2: Use fresh projectTasks for CPM calculation
  const cmpTasksGlobal = useMemo(() => {
    if (!projectTasks || projectTasks.length === 0) return [];
    const requiredFinishDate = resolveCPMRequiredFinishDate({
      projectEndDate: project?.endDate ?? null,
      tasks: projectTasks,
    });
    return calculateCPM(projectTasks, { requiredFinishDate }).tasks;
  }, [project?.endDate, projectTasks]);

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
    const spi = earnedValueMetrics?.schedulePerformanceIndex || earnedValueMetrics?.spi || 1.0;
    const performanceAdjustment = Math.max(0.1, spi);
    
    const adjustedFloat = spi < 0.5 ? 
      Math.max(0, cmpTask.float * performanceAdjustment) : 
      cmpTask.float;
    
    return Math.round(adjustedFloat);
  };

  if (!projectTasks || projectTasks.length === 0) {
    return <div className="text-center text-muted-foreground">No tasks available</div>;
  }

  return (
    <>
      <div className="space-y-8">
        {/* Critical Path Tasks Section */}
        <div>
          <h4 className="font-semibold text-red-900 dark:text-red-100 mb-4 flex items-center gap-2">
            <div className="w-4 h-4 bg-red-500 rounded"></div>
            Critical Path Activities ({cmpTasksGlobal.filter((t: any) => t.isCritical).length})
          </h4>
          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-4 text-base font-medium text-muted-foreground pb-3 border-b-2">
              <div className="col-span-2">Activity Name</div>
              <div className="col-span-4">Timeline & Progress</div>
              <div className="col-span-2">EVM Metrics</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-1">Trend</div>
              <div className="col-span-1">SPI</div>
            </div>
            {projectTasks.filter(task => {
              const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
              return cmpTask?.isCritical;
            }).map(task => {
              const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
              const taskPosition = getTaskPosition(task);
              const baselinePosition = getBaselinePosition(task);
              const slip = task.baselineEndDate ? 
                Math.ceil((new Date(task.endDate).getTime() - new Date(task.baselineEndDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
              const taskProgressRatio = (task.progressPercent || 0) / 100;
              const taskFloat = getTaskFloat(task);
              const progressPercent = task.progressPercent || 0;

              // CRITICAL FIX #3: Calculate status fresh on every render
              const currentStatus = calculateTaskStatus(task, new Date());
              
              // Get status-based colors with fresh calculation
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
                <div 
                  key={`${task.id}-${currentStatus}`} // CRITICAL FIX #4: Force React re-render with status
                  data-task-id={task.id}
                  className="grid grid-cols-12 gap-4 py-3 text-base border-b border-muted/30 hover:bg-muted/10 transition-colors cursor-pointer"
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
                      Progress Ratio: <span className={taskProgressRatio > 0.9 ? "text-green-600" : taskProgressRatio > 0.7 ? "text-yellow-600" : "text-red-600"}>
                        {taskProgressRatio.toFixed(2)}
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
                      {taskProgressRatio > 1.0 ? (
                      <TrendingUp className="h-4 w-4 text-green-600 mx-auto" />
                      ) : taskProgressRatio < 0.8 ? (
                      <TrendingDown className="h-4 w-4 text-red-600 mx-auto" />
                    ) : (
                      <Activity className="h-4 w-4 text-yellow-600 mx-auto" />
                    )}
                  </div>
                    <div className="col-span-1 text-center">
                      <span className={`text-xs font-medium ${
                        taskProgressRatio > 0.9 ? "text-green-600" : taskProgressRatio > 0.7 ? "text-yellow-600" : "text-red-600"
                      }`}>
                        {taskProgressRatio.toFixed(2)}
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
            Non-Critical Activities ({projectTasks.length - cmpTasksGlobal.filter(t => t.isCritical).length})
          </h4>
          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-4 text-base font-medium text-muted-foreground pb-3 border-b-2">
              <div className="col-span-2">Activity Name</div>
              <div className="col-span-4">Timeline & Progress</div>
              <div className="col-span-2">EVM Metrics</div>
              <div className="col-span-2">Status</div>
              <div className="col-span-1">Trend</div>
              <div className="col-span-1">SPI</div>
            </div>
            {projectTasks.filter(task => {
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

              // Calculate status fresh on every render
              const currentStatus = calculateTaskStatus(task, new Date());
              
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
                <div 
                  key={`${task.id}-${currentStatus}`} // Force React re-render with status
                  data-task-id={task.id}
                  className="grid grid-cols-12 gap-4 py-3 text-base border-b border-muted/30 hover:bg-muted/10 transition-colors cursor-pointer"
                  onClick={() => { setSelectedTask(task); setTaskDetailOpen(true); }}>
                  <div className="col-span-2">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{task.name}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {formatDate(task.startDate)} → {formatDate(task.endDate)}
                    </div>
                  </div>
                  <div className="col-span-4 relative">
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

      {/* Task Detail Drawer */}
      <TaskDetailDrawer 
        task={selectedTask}
        open={taskDetailOpen}
        onOpenChange={setTaskDetailOpen}
        projectId={project?.id || 1}
      />
    </>
  );
}