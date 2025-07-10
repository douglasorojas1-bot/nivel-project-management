import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, getMonthAbbreviation, getDaysRemaining } from "@/lib/date-utils";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { 
  XCircle, AlertTriangle, AlertCircle, CheckCircle2, Clock, Calendar, DollarSign, 
  TrendingUp, TrendingDown, Activity, Users, Flag, ArrowRight, X
} from "lucide-react";

interface GanttChartDetailedProps {
  tasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GanttChartDetailed({ tasks, open, onOpenChange }: GanttChartDetailedProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);

  // Calculate project timeline
  const projectStart = new Date('2025-01-14');
  const projectEnd = new Date('2025-08-29');
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
  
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
      const dependentTasks = tasks.filter(t => 
        t.dependencies?.includes(task.id.toString()) && 
        new Date(t.startDate) < taskEnd
      );
      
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

  // Calculate float for each task
  const calculateFloat = (task: Task) => {
    const dependentTasks = tasks.filter(t => t.dependencies?.includes(task.id.toString()));
    if (dependentTasks.length === 0) return 999; // No dependencies
    
    const taskEnd = new Date(task.endDate);
    const earliestDependentStart = Math.min(...dependentTasks.map(t => new Date(t.startDate).getTime()));
    const float = (earliestDependentStart - taskEnd.getTime()) / (1000 * 60 * 60 * 24);
    
    return Math.max(0, float);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[95vw] w-[95vw] max-h-[95vh] h-[95vh] overflow-hidden p-0">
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
          
          <div className="h-[calc(95vh-100px)] overflow-y-auto px-6 py-4">
            <Card className="mb-4">
              <CardHeader className="pb-4 bg-gradient-to-r from-purple-50/50 to-blue-50/50 dark:from-purple-950/20 dark:to-blue-950/20">
                <div className="grid grid-cols-4 gap-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold text-purple-600">{tasks.filter(t => criticalPath.includes(t.id)).length}</div>
                    <div className="text-sm text-muted-foreground">Critical Path Tasks</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-red-600">{tasks.filter(t => getRiskAnalysis(t).riskLevel === 'high').length}</div>
                    <div className="text-sm text-muted-foreground">High Risk Tasks</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-yellow-600">{tasks.filter(t => calculateFloat(t) < 5).length}</div>
                    <div className="text-sm text-muted-foreground">Low Float Tasks</div>
                  </div>
                  <div className="text-center">
                    <div className="text-3xl font-bold text-blue-600">{tasks.filter(t => t.status === 'active').length}</div>
                    <div className="text-sm text-muted-foreground">Active Tasks</div>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {/* Detailed Gantt Chart */}
            <Card>
              <CardHeader>
                <CardTitle>Detailed Schedule with Dependencies</CardTitle>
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
                    const float = calculateFloat(task);
                    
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

            {/* Dependencies Visualization */}
            <Card className="mt-4">
              <CardHeader>
                <CardTitle>Task Dependencies & Critical Path</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {tasks.filter(t => t.dependencies).map(task => (
                    <div key={task.id} className="flex items-center gap-2 text-sm">
                      <Badge variant={criticalPath.includes(task.id) ? "destructive" : "outline"}>
                        {task.name}
                      </Badge>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">depends on</span>
                      {task.dependencies?.split(',').map(depId => {
                        const depTask = tasks.find(t => t.id === parseInt(depId));
                        return depTask ? (
                          <Badge key={depId} variant="secondary">{depTask.name}</Badge>
                        ) : null;
                      })}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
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