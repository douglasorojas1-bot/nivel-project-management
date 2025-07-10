import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { getMonthAbbreviation } from "@/lib/date-utils";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { Edit, XCircle, AlertTriangle, AlertCircle, CheckCircle2 } from "lucide-react";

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
        <CardTitle className="font-heading text-hierarchy-primary">Project Timeline</CardTitle>
        <p className="text-sm text-muted-foreground font-body">Visual schedule with progress tracking</p>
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
                    <div
                      className={`absolute left-0 top-0 h-full rounded ${getProgressColor(task.status, task.progressPercent)}`}
                      style={{ width: `${task.progressPercent}%` }}
                    ></div>
                    <div className="absolute inset-0 flex items-center px-2">
                      <span className={`text-xs font-medium ${
                        task.progressPercent > 50 ? 'text-white' : 'text-foreground'
                      }`}>
                        {task.progressPercent > 0 ? `${task.progressPercent}%` : 'Pending'}
                      </span>
                    </div>
                  </div>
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
