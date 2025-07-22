import { useState } from "react";
import { Task } from "@shared/schema";
import { 
  Drawer, 
  DrawerContent, 
  DrawerDescription, 
  DrawerHeader, 
  DrawerTitle 
} from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { 
  AlertTriangle, 
  Clock, 
  Calendar, 
  DollarSign, 
  XCircle, 
  TrendingUp, 
  TrendingDown, 
  Edit, 
  Play, 
  Pause,
  Target,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Calculator
} from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { ScenarioBuilder } from "@/components/scenario-builder";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface RiskAlertsDrawerProps {
  tasks: Task[];
  projectEndDate: Date | string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFilterByTrade?: (trade: string) => void;
  projectBudget?: number; // Medium Priority Fix: Dynamic budget support
}

export function RiskAlertsDrawer({ tasks, projectEndDate, open, onOpenChange, onFilterByTrade, projectBudget = 875000 }: RiskAlertsDrawerProps) {
  const [whatIfDialogOpen, setWhatIfDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  const now = new Date();
  const projectEnd = new Date(projectEndDate);
  
  const handleWhatIfClick = (task: Task) => {
    setSelectedTask(task);
    setWhatIfDialogOpen(true);
  };

  // TRADE CLASSIFICATION: Identify construction trades from task names
  const getTaskTrade = (taskName: string): string => {
    const name = taskName.toLowerCase();
    if (name.includes('permit') || name.includes('planning') || name.includes('design')) return 'Planning';
    if (name.includes('demolition') || name.includes('demo') || name.includes('removal')) return 'Demolition';
    if (name.includes('structural') || name.includes('foundation') || name.includes('framing')) return 'Structural';
    if (name.includes('mep') || name.includes('electrical') || name.includes('plumbing') || name.includes('hvac') || name.includes('mechanical')) return 'MEP';
    if (name.includes('interior') || name.includes('finish') || name.includes('flooring') || name.includes('painting')) return 'Finishes';
    if (name.includes('roofing') || name.includes('siding') || name.includes('exterior')) return 'Exterior';
    if (name.includes('drywall') || name.includes('insulation') || name.includes('interior walls')) return 'Drywall';
    return 'General';
  };

  const handleTradeClick = (trade: string) => {
    onFilterByTrade?.(trade);
    onOpenChange(false); // Close the drawer
  };

  const handleUrgentAction = (task: Task) => {
    // Mark task as urgent/critical and set progress to minimum required
    const updatedTask = {
      ...task,
      status: 'critical' as const,
      priority: 'urgent'
    };
    
    // You could emit an event or call an API here
    console.log('Urgent action triggered for task:', task.name);
    // For now, just close the drawer - in a real app this would update the task
    onOpenChange(false);
  };

  const handleEditTask = (task: Task) => {
    // This would typically open a task editing dialog
    console.log('Edit task triggered for:', task.name);
    onOpenChange(false);
  };
  

  
  // Calculate different types of risks with enhanced details
  const scheduleDelays = tasks.filter(task => {
    const taskEnd = new Date(task.endDate);
    const progress = task.progressPercent || 0;
    const timeElapsed = (now.getTime() - new Date(task.startDate).getTime()) / 
                       (taskEnd.getTime() - new Date(task.startDate).getTime());
    return timeElapsed > 0 && progress < (timeElapsed * 100) && task.status !== 'complete';
  }).map(task => {
    const taskEnd = new Date(task.endDate);
    const taskStart = new Date(task.startDate);
    const timeElapsed = (now.getTime() - taskStart.getTime()) / (taskEnd.getTime() - taskStart.getTime());
    const expectedProgress = Math.min(100, timeElapsed * 100);
    const actualProgress = task.progressPercent || 0;
    const progressGap = expectedProgress - actualProgress;
    const daysOverdue = Math.ceil((now.getTime() - taskEnd.getTime()) / (1000 * 60 * 60 * 24));
    
    return {
      ...task,
      severity: progressGap > 30 ? 'high' : progressGap > 15 ? 'medium' : 'low',
      progressGap: Math.round(progressGap),
      daysOverdue: daysOverdue > 0 ? daysOverdue : 0,
      expectedProgress: Math.round(expectedProgress),
      riskLevel: progressGap > 30 ? 'Critical' : progressGap > 15 ? 'High' : 'Medium'
    };
  });

  const upcomingTasks = tasks.filter(task => {
    const taskStart = new Date(task.startDate);
    const daysDiff = Math.ceil((taskStart.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return daysDiff >= 0 && daysDiff <= 7 && task.status === 'scheduled';
  }).map(task => {
    const taskStart = new Date(task.startDate);
    const daysDiff = Math.ceil((taskStart.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const urgency = daysDiff <= 1 ? 'high' : daysDiff <= 3 ? 'medium' : 'low';
    
    return {
      ...task,
      daysUntilStart: daysDiff,
      urgency,
      readinessStatus: task.progressPercent === 0 ? 'ready' : 'in-progress'
    };
  });

  const budgetOverruns = tasks.filter(task => {
    const actual = parseFloat(task.actualCost || '0');
    const estimated = parseFloat(task.estimatedCost || '0');
    return actual > estimated && task.status !== 'complete';
  }).map(task => {
    const actual = parseFloat(task.actualCost || '0');
    const estimated = parseFloat(task.estimatedCost || '0');
    const overrunAmount = actual - estimated;
    const overrunPercent = (overrunAmount / estimated) * 100;
    
    return {
      ...task,
      overrunAmount,
      overrunPercent: Math.round(overrunPercent),
      severity: overrunPercent > 50 ? 'high' : overrunPercent > 20 ? 'medium' : 'low'
    };
  });

  const criticalTasks = tasks.filter(task => task.status === 'at-risk' || task.status === 'critical').map(task => ({
    ...task,
    priority: task.status === 'critical' ? 'high' : 'medium'
  }));

  // PRIORITY-ORGANIZED RISK ANALYTICS: Critical first, Medium last
  // Sort each category by severity for proper prioritization
  const sortedScheduleDelays = scheduleDelays.sort((a, b) => {
    const severityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
    return severityOrder[b.severity] - severityOrder[a.severity];
  });

  const sortedUpcomingTasks = upcomingTasks.sort((a, b) => {
    const urgencyOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
    return urgencyOrder[b.urgency] - urgencyOrder[a.urgency];
  });

  const sortedBudgetOverruns = budgetOverruns.sort((a, b) => {
    const severityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
    return severityOrder[b.severity] - severityOrder[a.severity];
  });

  const sortedCriticalTasks = criticalTasks.sort((a, b) => {
    const priorityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
    return priorityOrder[b.priority] - priorityOrder[a.priority];
  });

  // Create comprehensive risk assessment without duplicates
  const allRiskTasksWithSeverity = [
    ...sortedScheduleDelays.map(t => ({ ...t, riskType: 'schedule' })),
    ...sortedUpcomingTasks.map(t => ({ ...t, riskType: 'upcoming', severity: t.urgency })),
    ...sortedBudgetOverruns.map(t => ({ ...t, riskType: 'budget' })),
    ...sortedCriticalTasks.map(t => ({ ...t, riskType: 'critical', severity: t.priority }))
  ];

  // Remove duplicates by task ID, keeping the highest severity
  const uniqueRiskTasks = allRiskTasksWithSeverity.reduce((acc: any[], task: any) => {
    const existingTask = acc.find((t: any) => t.id === task.id);
    if (!existingTask) {
      acc.push(task);
    } else {
      // Keep the task with higher severity
      const severityOrder: Record<string, number> = { high: 3, medium: 2, low: 1 };
      if (severityOrder[task.severity] > severityOrder[existingTask.severity]) {
        const index = acc.findIndex((t: any) => t.id === task.id);
        acc[index] = task;
      }
    }
    return acc;
  }, []);

  const totalRisks = uniqueRiskTasks.length;
  
  const riskCounts = {
    critical: uniqueRiskTasks.filter((t: any) => t.severity === 'high').length,
    high: uniqueRiskTasks.filter((t: any) => t.severity === 'medium').length,
    medium: uniqueRiskTasks.filter((t: any) => t.severity === 'low').length
  };

  // EXECUTIVE SEVERITY ICONS: Professional risk indicators
  const getSeverityIcon = (severity: string, type: 'schedule' | 'upcoming' | 'budget' | 'critical') => {
    if (severity === 'high' || severity === 'critical') {
      return type === 'schedule' ? 
        <XCircle className="h-4 w-4 text-white" /> :
        type === 'upcoming' ? 
        <Target className="h-4 w-4 text-white" /> :
        <AlertTriangle className="h-4 w-4 text-white" />;
    } else if (severity === 'medium') {
      return type === 'schedule' ? 
        <AlertTriangle className="h-4 w-4 text-white" /> :
        type === 'upcoming' ? 
        <Calendar className="h-4 w-4 text-white" /> :
        <AlertCircle className="h-4 w-4 text-white" />;
    } else {
      return type === 'upcoming' ? 
        <Clock className="h-4 w-4 text-white" /> :
        <CheckCircle2 className="h-4 w-4 text-white" />;
    }
  };

  const getSeverityBg = (severity: string) => {
    switch (severity) {
      case 'high':
      case 'critical':
        return 'bg-gradient-to-r from-red-500 to-red-600';
      case 'medium':
        return 'bg-gradient-to-r from-yellow-500 to-orange-500';
      default:
        return 'bg-gradient-to-r from-blue-500 to-blue-600';
    }
  };

  const getSeverityBorder = (severity: string) => {
    switch (severity) {
      case 'high':
      case 'critical':
        return 'border-red-200 bg-red-50/50';
      case 'medium':
        return 'border-yellow-200 bg-yellow-50/50';
      default:
        return 'border-blue-200 bg-blue-50/50';
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[85vh] max-w-3xl ml-auto">
        <DrawerHeader className="border-b">
          <DrawerTitle className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-r from-red-500 to-orange-500 rounded-lg">
              <AlertTriangle className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-lg font-semibold">Risk Management Center</div>
              <div className="text-sm text-muted-foreground font-normal">
                Real-time project risk monitoring and alerts
              </div>
            </div>
          </DrawerTitle>
          {/* EXECUTIVE RISK DASHBOARD: Real-time severity indicators */}
          <div className="flex items-center gap-6 pt-3">
            <div className="flex items-center gap-2">
              <div className="relative">
                <div className="p-2 bg-gradient-to-r from-red-600 to-red-700 rounded-lg shadow-lg border-2 border-red-500">
                  <XCircle className="h-4 w-4 text-white" />
                </div>
                {riskCounts.critical > 0 && (
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-600 rounded-full animate-pulse" />
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-bold text-red-700 uppercase tracking-wide">
                  CRITICAL: {riskCounts.critical}
                </span>
                <span className="text-xs text-red-600">Immediate Action Required</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="p-1 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-full">
                <AlertTriangle className="h-3 w-3 text-white" />
              </div>
              <span className="text-sm font-medium">High: {riskCounts.high}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="p-1 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full">
                <CheckCircle2 className="h-3 w-3 text-white" />
              </div>
              <span className="text-sm font-medium">Medium: {riskCounts.medium}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span className="text-sm font-medium">Status: {totalRisks === 0 ? 'All Systems Green' : 'Active Monitoring'}</span>
            </div>
          </div>
        </DrawerHeader>
        
        <div className="px-6 pb-6 space-y-6 overflow-y-auto">
          {/* Schedule Delays */}
          {sortedScheduleDelays.length > 0 && (
            <Card className="border-destructive/20 bg-destructive/5">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-3">
                  <div className="p-2 bg-destructive rounded-lg">
                    <Clock className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <div>Schedule Delays</div>
                    <div className="text-sm font-normal text-muted-foreground">
                      {sortedScheduleDelays.length} task{sortedScheduleDelays.length > 1 ? 's' : ''} behind schedule
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {sortedScheduleDelays.map(task => {
                  const taskTrade = getTaskTrade(task.name);
                  return (
                    <div 
                      key={task.id} 
                      className={`rounded-lg p-4 border shadow-sm cursor-pointer transition-all hover:shadow-md hover:scale-[1.01] ${getSeverityBorder(task.severity)}`}
                      onClick={() => handleTradeClick(taskTrade)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3 flex-1">
                          <div className={`p-2 rounded-lg ${getSeverityBg(task.severity)}`}>
                            {getSeverityIcon(task.severity, 'schedule')}
                          </div>
                          <div className="flex-1">
                            <div className="font-semibold text-hierarchy-primary">{task.name}</div>
                            <div className="text-sm text-hierarchy-secondary mt-1">{task.description}</div>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className="text-xs bg-background/50">
                                {taskTrade} Trade
                              </Badge>
                              <div className="text-xs text-muted-foreground">
                                Click to filter tasks →
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant={task.severity === 'high' ? 'destructive' : 'secondary'}
                            className="text-xs font-medium"
                          >
                            {task.riskLevel}
                          </Badge>
                          <div className="text-xs text-muted-foreground">
                            -{task.progressGap}%
                          </div>
                        </div>
                      </div>
                    
                    <div className="grid grid-cols-2 gap-4 mb-3">
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Expected Progress</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{task.expectedProgress}%</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Actual Progress</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{task.progressPercent}%</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Progress Gap</div>
                        <div className="text-sm font-medium text-destructive">-{task.progressGap}%</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Due Date</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatDate(task.endDate)}</div>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>Progress</span>
                        <span>{task.progressPercent}%</span>
                      </div>
                      <Progress value={task.progressPercent} className="h-2" />
                    </div>
                    
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1">
                        <Edit className="h-3 w-3 mr-1" />
                        Edit Task
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        <Target className="h-3 w-3 mr-1" />
                        Update Progress
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1 bg-primary/10 hover:bg-primary/20 border-primary/20"
                        onClick={() => handleWhatIfClick(task)}
                      >
                        <ArrowRight className="h-3 w-3 mr-1" />
                        What-if
                      </Button>
                    </div>
                  </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Upcoming Tasks */}
          {sortedUpcomingTasks.length > 0 && (
            <Card className="border-primary/20 bg-primary/5">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-3">
                  <div className="p-2 bg-primary rounded-lg">
                    <Calendar className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <div>Upcoming Tasks</div>
                    <div className="text-sm font-normal text-muted-foreground">
                      {sortedUpcomingTasks.length} task{sortedUpcomingTasks.length > 1 ? 's' : ''} starting soon
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {sortedUpcomingTasks.map(task => {
                  const taskTrade = getTaskTrade(task.name);
                  return (
                    <div 
                      key={task.id} 
                      className={`rounded-lg p-4 border shadow-sm cursor-pointer transition-all hover:shadow-md hover:scale-[1.01] ${getSeverityBorder(task.urgency)}`}
                      onClick={() => handleTradeClick(taskTrade)}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3 flex-1">
                          <div className={`p-2 rounded-lg ${getSeverityBg(task.urgency)}`}>
                            {getSeverityIcon(task.urgency, 'upcoming')}
                          </div>
                          <div className="flex-1">
                            <div className="font-semibold text-hierarchy-primary">{task.name}</div>
                            <div className="text-sm text-hierarchy-secondary mt-1">{task.description}</div>
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="outline" className="text-xs bg-background/50">
                                {taskTrade} Trade
                              </Badge>
                              <div className="text-xs text-muted-foreground">
                                Click to filter tasks →
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                        <Badge 
                          variant={task.urgency === 'high' ? 'destructive' : task.urgency === 'medium' ? 'secondary' : 'outline'}
                          className="text-xs font-medium"
                        >
                          {task.urgency === 'high' ? 'URGENT' : task.urgency === 'medium' ? 'SOON' : 'SCHEDULED'}
                        </Badge>
                        <div className="text-xs text-muted-foreground">
                          {task.daysUntilStart}d
                        </div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 mb-3">
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Start Date</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatDate(task.startDate)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">End Date</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatDate(task.endDate)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Budget</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatCurrency(parseFloat(task.estimatedCost || '0'))}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Readiness</div>
                        <div className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-success" />
                          <span className="text-sm font-medium text-hierarchy-primary">Ready</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1">
                        <Play className="h-3 w-3 mr-1" />
                        Start Task
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        <Edit className="h-3 w-3 mr-1" />
                        Edit Details
                      </Button>
                    </div>
                  </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Budget Overruns */}
          {sortedBudgetOverruns.length > 0 && (
            <Card className="border-warning/20 bg-warning/5">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-3">
                  <div className="p-2 bg-warning rounded-lg">
                    <DollarSign className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <div>Budget Overruns</div>
                    <div className="text-sm font-normal text-muted-foreground">
                      {sortedBudgetOverruns.length} task{sortedBudgetOverruns.length > 1 ? 's' : ''} over budget
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {sortedBudgetOverruns.map(task => (
                  <div key={task.id} className="bg-card rounded-lg p-4 border border-warning/20 shadow-sm">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="font-semibold text-hierarchy-primary">{task.name}</div>
                        <div className="text-sm text-hierarchy-secondary mt-1">{task.description}</div>
                      </div>
                      <Badge 
                        variant={task.severity === 'high' ? 'destructive' : 'secondary'}
                        className="text-xs"
                      >
                        {task.overrunPercent}% Over
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 mb-3">
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Original Budget</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatCurrency(parseFloat(task.estimatedCost || '0'))}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Actual Spent</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatCurrency(parseFloat(task.actualCost || '0'))}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Overrun Amount</div>
                        <div className="text-sm font-medium text-warning">
                          {formatCurrency(task.overrunAmount)}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Progress</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{task.progressPercent}%</div>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>Budget Usage</span>
                        <span>{Math.round((parseFloat(task.actualCost || '0') / parseFloat(task.estimatedCost || '1')) * 100)}%</span>
                      </div>
                      <Progress 
                        value={Math.min(100, (parseFloat(task.actualCost || '0') / parseFloat(task.estimatedCost || '1')) * 100)} 
                        className="h-2"
                      />
                    </div>
                    
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1">
                        <DollarSign className="h-3 w-3 mr-1" />
                        Log Expense
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        <Edit className="h-3 w-3 mr-1" />
                        Adjust Budget
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Critical Tasks */}
          {sortedCriticalTasks.length > 0 && (
            <Card className="border-destructive/20 bg-destructive/5">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-3">
                  <div className="p-2 bg-destructive rounded-lg">
                    <XCircle className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <div>Critical Tasks</div>
                    <div className="text-sm font-normal text-muted-foreground">
                      {sortedCriticalTasks.length} task{sortedCriticalTasks.length > 1 ? 's' : ''} requiring immediate attention
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {sortedCriticalTasks.map(task => (
                  <div key={task.id} className="bg-card rounded-lg p-4 border border-destructive/20 shadow-sm">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <div className="font-semibold text-hierarchy-primary">{task.name}</div>
                        <div className="text-sm text-hierarchy-secondary mt-1">{task.description}</div>
                      </div>
                      <Badge 
                        variant="destructive"
                        className="text-xs"
                      >
                        {task.status.toUpperCase()}
                      </Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 mb-3">
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Progress</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{task.progressPercent}%</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Due Date</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatDate(task.endDate)}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Budget</div>
                        <div className="text-sm font-medium text-hierarchy-primary">{formatCurrency(parseFloat(task.estimatedCost || '0'))}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Priority</div>
                        <div className="flex items-center gap-1">
                          <AlertCircle className="h-3 w-3 text-destructive" />
                          <span className="text-sm font-medium capitalize text-hierarchy-primary">{task.priority}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      <div className="flex justify-between text-xs text-muted-foreground mb-1">
                        <span>Progress</span>
                        <span>{task.progressPercent}%</span>
                      </div>
                      <Progress value={task.progressPercent} className="h-2" />
                    </div>
                    
                    <div className="flex gap-2">
                      <Button 
                        size="sm" 
                        variant="destructive" 
                        className="flex-1"
                        onClick={() => handleUrgentAction(task)}
                      >
                        <AlertCircle className="h-3 w-3 mr-1" />
                        Urgent Action
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => handleEditTask(task)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit Task
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* No Risks Message */}
          {totalRisks === 0 && (
            <Card className="border-success/20 bg-success/5">
              <CardContent className="text-center py-12">
                <div className="p-4 bg-success rounded-full w-16 h-16 mx-auto mb-4">
                  <CheckCircle2 className="h-8 w-8 text-white mx-auto" />
                </div>
                <div className="text-lg font-semibold text-hierarchy-primary mb-2">
                  All Systems Green
                </div>
                <div className="text-sm text-hierarchy-secondary mb-4">
                  No current risks detected. All tasks are performing well and on schedule.
                </div>
                <Button variant="outline" size="sm">
                  <ArrowRight className="h-4 w-4 mr-2" />
                  View Project Dashboard
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </DrawerContent>
      
      {/* What-if Analysis Dialog - New ScenarioBuilder Implementation */}
      {selectedTask && (
        <Dialog open={whatIfDialogOpen} onOpenChange={setWhatIfDialogOpen}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div className="p-2 bg-gradient-to-r from-purple-500 to-purple-600 rounded-lg">
                  <Calculator className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="text-lg font-semibold">What-if Analysis</div>
                  <div className="text-sm text-gray-600 font-normal">
                    Advanced scenario modeling for: {selectedTask.name}
                  </div>
                </div>
              </DialogTitle>
            </DialogHeader>
            <ScenarioBuilder 
              task={selectedTask} 
              earnedValueMetrics={{
                schedulePerformanceIndex: 0.404,
                costPerformanceIndex: 0.644,
                scheduleVariance: -168000,
                costVariance: -63000
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </Drawer>
  );
}