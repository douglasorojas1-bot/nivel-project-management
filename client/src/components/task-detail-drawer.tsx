import { useState, useEffect, useMemo } from "react";
import { Task, insertTaskSchema } from "@shared/schema";
import { 
  Drawer, 
  DrawerContent, 
  DrawerHeader, 
  DrawerTitle,
  DrawerDescription
} from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { 
  Calendar, 
  Clock,
  DollarSign, 
  Target, 
  Edit, 
  Save,
  MessageSquare,
  AlertCircle,
  CheckCircle2,
  CalendarIcon,
  X,
  ArrowLeft,
  XCircle,
  AlertTriangle,
  Loader2,
  Trash2,
  TrendingUp,
  Sparkles
} from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { calculateTaskStatus, getStatusBadgeVariant } from '@/lib/task-status';
import { ScenarioBuilder } from "@/components/scenario-builder";
import { formatDate } from "@/lib/date-utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useUpdateTask, useUpdateTaskProgress, useUpdateTaskCost, useDeleteTask } from "@/lib/server-data";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { AuditTrail } from "@/components/audit-trail";
import { RiskCalculator } from "@/lib/risk-config";

interface TaskDetailDrawerProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: number;
}

const editTaskSchema = z.object({
  projectId: z.number(),
  name: z.string().min(1, "Task name is required"),
  description: z.string().min(1, "Description is required"),
  startDate: z.date({
    required_error: "Start date is required",
    invalid_type_error: "Invalid start date",
  }),
  endDate: z.date({
    required_error: "End date is required",
    invalid_type_error: "Invalid end date",
  }),
  estimatedCost: z.string().regex(/^\d+(\.\d{0,2})?$/, "Invalid cost format"),
  actualCost: z.string().regex(/^\d+(\.\d{0,2})?$/, "Invalid cost format"),
  progressPercent: z.number().min(0).max(100),
  status: z.enum(["scheduled", "active", "complete", "at-risk"]),
  dependencies: z.string().optional(),
}).refine((data) => data.endDate >= data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
});

// Helper function to safely parse dates from API
const safeParseDate = (dateString: string | Date | undefined): Date => {
  if (!dateString) return new Date();
  try {
    const date = typeof dateString === 'string' ? parseISO(dateString) : dateString;
    return date;
  } catch (error) {
    console.warn('Date parsing error:', error);
    return new Date();
  }
};

// Helper function to format currency input
const formatCurrencyInput = (value: string): string => {
  return value.replace(/[^0-9.]/g, '').replace(/\.{2,}/g, '.');
};

export function TaskDetailDrawer({ task, open, onOpenChange, projectId }: TaskDetailDrawerProps) {
  const [localProgress, setLocalProgress] = useState(task?.progressPercent || 0);
  const [comment, setComment] = useState("");
  const [isEditingProgress, setIsEditingProgress] = useState(false);
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [localEstimatedCost, setLocalEstimatedCost] = useState(task?.estimatedCost || "0");
  const [localActualCost, setLocalActualCost] = useState(task?.actualCost || "0");

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // Get earned value metrics from project store
  const { earnedValueMetrics, updateTaskProgress } = useUnifiedProjectData(projectId);

  // Memoize form defaults to prevent unnecessary re-renders
  const formDefaults = useMemo(() => ({
    projectId: task?.projectId || projectId,
    name: task?.name || "",
    description: task?.description || "",
    startDate: safeParseDate(task?.startDate),
    endDate: safeParseDate(task?.endDate),
    estimatedCost: String(parseFloat(task?.estimatedCost?.toString() || "0")),
    actualCost: String(parseFloat(task?.actualCost?.toString() || "0")),
    progressPercent: task?.progressPercent || 0,
    status: (task?.status || "scheduled") as "scheduled" | "active" | "complete" | "at-risk",
    dependencies: task?.dependencies || "",
  }), [task, projectId]);

  const form = useForm<z.infer<typeof editTaskSchema>>({
    resolver: zodResolver(editTaskSchema),
    defaultValues: formDefaults,
  });

  // Update local progress, budget values, and form when task changes using memoized defaults
  useEffect(() => {
    if (task) {
      setLocalProgress(task.progressPercent || 0);
      setLocalEstimatedCost(task.estimatedCost || "0");
      setLocalActualCost(task.actualCost || "0");
      form.reset(formDefaults);
    }
  }, [task, form, formDefaults]);

  // Enhanced progress mutation with optimistic updates
  const progressMutation = useUpdateTaskProgress();

  // Enhanced task update mutation with optimistic updates and type safety
  const editTaskMutation = useUpdateTask();

  // Enhanced delete task mutation with proper error handling
  const deleteTaskMutation = useDeleteTask();

  // Enhanced budget/cost update mutation
  const costMutation = useUpdateTaskCost();

  const handleProgressUpdate = () => {
    if (task) {
      // Check if progress is being reduced
      if (localProgress < task.progressPercent && !window.confirm("Are you sure you want to reduce the progress percentage?")) {
        setLocalProgress(task.progressPercent);
        return;
      }
      
      progressMutation.mutate({
        taskId: task.id,
        progressPercent: localProgress,
        projectId: task.projectId
      });
    }
  };

  // updateTaskProgress is now available from useUnifiedProjectData above

  const handleProgressSliderChange = (value: number[]) => {
    setLocalProgress(value[0]);
    // Update Zustand store immediately for instant UI updates across all components
    if (task) {
      updateTaskProgress(task.id, value[0]);
    }
  };

  const handleEditTask = () => {
    setIsEditingTask(true);
  };

  const handleCancelEdit = () => {
    setIsEditingTask(false);
    if (task) {
      form.reset(formDefaults);
    }
  };

  const handleDeleteTask = () => {
    if (task && window.confirm("Are you sure you want to delete this task? This action cannot be undone.")) {
      deleteTaskMutation.mutate({
        taskId: task.id,
        projectId: task.projectId
      });
    }
  };

  const handleBudgetUpdate = () => {
    if (task) {
      const estimatedCost = parseFloat(localEstimatedCost) || 0;
      const actualCost = parseFloat(localActualCost) || 0;
      
      costMutation.mutate({
        taskId: task.id,
        estimatedCost,
        actualCost,
        projectId: task.projectId
      });
    }
  };

  const onSubmitEdit = (data: z.infer<typeof editTaskSchema>) => {
    if (task) {
      editTaskMutation.mutate({
        taskId: task.id,
        data: {
          ...data,
          startDate: data.startDate.toISOString(),
          endDate: data.endDate.toISOString(),
          estimatedCost: data.estimatedCost,
          actualCost: data.actualCost,
        } as any, // Type assertion to handle API interface mismatch
        projectId: task.projectId
      });
    }
  };

  if (!task) return null;

  const budgetUsed = parseFloat(task.actualCost || '0');
  const budgetAllocated = parseFloat(task.estimatedCost || '0');
  const budgetRemaining = budgetAllocated - budgetUsed;
  const budgetUtilization = budgetAllocated > 0 ? (budgetUsed / budgetAllocated) * 100 : 0;
  
  // Calculate current task status using centralized function
  const currentStatus = calculateTaskStatus(task, new Date());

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
    const budgetOverrun = budgetUsed > budgetAllocated;
    const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;
    
    // Schedule risk analysis
    const currentStatus = calculateTaskStatus(task, new Date());
    const isScheduleDelayed = timeElapsed > 0 && progressGap > 0 && currentStatus !== 'complete';
    
    // Determine overall severity (probability × impact)
    let riskLevel = 'low';
    let riskType = 'schedule';
    let riskDescription = 'On Track';
    
    if (budgetOverrun && budgetOverrunPercent > 50) {
      riskLevel = 'high';
      riskType = 'budget';
      riskDescription = `Critical Budget Overrun (+${Math.round(budgetOverrunPercent)}%)`;
    } else if (progressGap > 30) {
      riskLevel = 'high';
      riskType = 'schedule';
      riskDescription = `Critical Schedule Delay (-${Math.round(progressGap)}%)`;
    } else if (budgetOverrun && budgetOverrunPercent > 20) {
      riskLevel = 'medium';
      riskType = 'budget';
      riskDescription = `Budget Overrun (+${Math.round(budgetOverrunPercent)}%)`;
    } else {
      // Use centralized risk calculator for consistent thresholds
      const scheduleRisk = RiskCalculator.calculateScheduleRisk(progressGap);
      riskLevel = scheduleRisk;
      riskType = 'schedule';
      if (scheduleRisk === 'medium') {
        riskDescription = `Schedule Delay (-${Math.round(progressGap)}%)`;
      } else if (scheduleRisk === 'low') {
        riskDescription = `Minor Schedule Variance`;
      } else {
        riskDescription = `Significant Schedule Delay (-${Math.round(progressGap)}%)`;
      }
    }
    
    return {
      riskLevel,
      riskType,
      riskDescription,
      progressGap: Math.round(progressGap),
      budgetOverrunPercent: Math.round(budgetOverrunPercent),
      isScheduleDelayed,
      budgetOverrun
    };
  };

  const riskAnalysis = getRiskAnalysis(task);

  // EXECUTIVE SEVERITY ICONS: Professional risk indicators
  const getSeverityIcon = (riskLevel: string, riskType: string) => {
    if (riskLevel === 'high') {
      return riskType === 'schedule' ? 
        <XCircle className="h-4 w-4 text-white" /> :
        <AlertTriangle className="h-4 w-4 text-white" />;
    } else if (riskLevel === 'medium') {
      return riskType === 'schedule' ? 
        <AlertTriangle className="h-4 w-4 text-white" /> :
        <AlertCircle className="h-4 w-4 text-white" />;
    } else {
      return <CheckCircle2 className="h-4 w-4 text-white" />;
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

  const getSeverityBorder = (riskLevel: string) => {
    switch (riskLevel) {
      case 'high':
        return 'border-red-200 bg-red-50/50';
      case 'medium':
        return 'border-yellow-200 bg-yellow-50/50';
      default:
        return 'border-green-200 bg-green-50/50';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-500';
              case 'active': return 'bg-primary';
      case 'at-risk': return 'bg-yellow-500';
      case 'critical': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'complete': return <CheckCircle2 className="h-4 w-4 text-white" />;
      case 'active': return <Clock className="h-4 w-4 text-white" />;
      case 'at-risk': return <AlertCircle className="h-4 w-4 text-white" />;
      case 'critical': return <AlertCircle className="h-4 w-4 text-white" />;
      default: return <Calendar className="h-4 w-4 text-white" />;
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <style>{`
        .no-overlay > .fixed.inset-0.z-50.bg-black\/80 {
          background: transparent !important;
        }
      `}</style>
      <DrawerContent className="h-[90vh] max-w-2xl ml-auto task-detail-drawer">
        <DrawerHeader className="border-b">
          <DrawerTitle className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-lg ${getStatusColor(currentStatus)}`}>
                  {getStatusIcon(currentStatus)}
                </div>
                <div className={`p-2 rounded-lg ${getSeverityColor(riskAnalysis.riskLevel)}`}>
                  {getSeverityIcon(riskAnalysis.riskLevel, riskAnalysis.riskType)}
                </div>
              </div>
              <div>
                <div className="text-lg font-semibold">{task.name}</div>
                <div className="text-sm text-muted-foreground font-normal">
                  {isEditingTask ? "Edit Task Details" : "Task Details & Progress Management"}
                </div>
              </div>
            </div>
            
            {isEditingTask && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleCancelEdit}
                className="gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Details
              </Button>
            )}
          </DrawerTitle>
          
          {!isEditingTask && (
            <div className="flex items-center gap-4 pt-2">
              <Badge variant={currentStatus === 'complete' ? 'default' : 'secondary'} className="capitalize">
                {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
              </Badge>
              <Badge 
                variant={riskAnalysis.riskLevel === 'high' ? 'destructive' : riskAnalysis.riskLevel === 'medium' ? 'secondary' : 'outline'}
                className="text-xs font-medium"
              >
                {riskAnalysis.riskDescription}
              </Badge>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Target className="h-3 w-3" />
                <span>{task.progressPercent}% Complete</span>
              </div>
            </div>
          )}
        </DrawerHeader>
        
        <div className="px-6 pb-6 space-y-6 overflow-y-auto">
          {isEditingTask ? (
            // Edit Mode
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmitEdit)} className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Edit className="h-4 w-4" />
                      Edit Task Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold">Task Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter task name" className="text-base" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">Description</FormLabel>
                          <FormControl>
                            <Textarea
                              placeholder="Enter task description"
                              className="resize-none h-16 text-sm"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {/* Low Priority Fix: Responsive grid with better mobile experience */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <FormField
                        control={form.control}
                        name="startDate"
                        render={({ field }) => (
                          <FormItem>
                            <div className="bg-secondary rounded-lg p-3">
                              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                                <CalendarIcon className="h-3 w-3" />
                                <FormLabel className="text-xs font-medium m-0">Start Date</FormLabel>
                              </div>
                              <Popover>
                                <PopoverTrigger asChild>
                                  <FormControl>
                                    <Button
                                      variant={"outline"}
                                      className={cn(
                                        "w-full h-8 px-2 text-xs justify-start font-normal",
                                        !field.value && "text-muted-foreground"
                                      )}
                                    >
                                      {field.value ? (
                                        format(field.value, "MMM dd, yyyy")
                                      ) : (
                                        <span>Pick date</span>
                                      )}
                                    </Button>
                                  </FormControl>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                  <CalendarComponent
                                    mode="single"
                                    selected={field.value}
                                    onSelect={field.onChange}
                                    disabled={(date) => date < new Date("1900-01-01")}
                                    initialFocus
                                  />
                                </PopoverContent>
                              </Popover>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="endDate"
                        render={({ field }) => (
                          <FormItem>
                            <div className="bg-secondary rounded-lg p-3">
                              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                                <Clock className="h-3 w-3" />
                                <FormLabel className="text-xs font-medium m-0">End Date</FormLabel>
                              </div>
                              <Popover>
                                <PopoverTrigger asChild>
                                  <FormControl>
                                    <Button
                                      variant={"outline"}
                                      className={cn(
                                        "w-full h-8 px-2 text-xs justify-start font-normal",
                                        !field.value && "text-muted-foreground"
                                      )}
                                    >
                                      {field.value ? (
                                        format(field.value, "MMM dd, yyyy")
                                      ) : (
                                        <span>Pick date</span>
                                      )}
                                    </Button>
                                  </FormControl>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                  <CalendarComponent
                                    mode="single"
                                    selected={field.value}
                                    onSelect={field.onChange}
                                    disabled={(date) => date < new Date("1900-01-01")}
                                    initialFocus
                                  />
                                </PopoverContent>
                              </Popover>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="estimatedCost"
                        render={({ field }) => (
                          <FormItem>
                                    <div className="bg-primary/10 rounded-lg p-3">
          <div className="flex items-center gap-2 text-primary mb-2">
                                <DollarSign className="h-3 w-3" />
                                <FormLabel className="text-xs font-medium m-0">Budget</FormLabel>
                              </div>
                              <FormControl>
                                <div className="relative">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
                                  <Input
                                    type="text"
                                    placeholder="0.00"
                                    className="h-8 text-xs font-semibold border-blue-200 dark:border-blue-700 focus:border-blue-400 dark:focus:border-blue-500 pl-6"
                                    {...field}
                                    onChange={(e) => field.onChange(formatCurrencyInput(e.target.value))}
                                  />
                                </div>
                              </FormControl>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="actualCost"
                        render={({ field }) => (
                          <FormItem>
                            <div className="bg-orange-50 dark:bg-orange-900/20 rounded-lg p-3">
                              <div className="flex items-center gap-2 text-orange-600 dark:text-orange-400 mb-2">
                                <TrendingUp className="h-3 w-3" />
                                <FormLabel className="text-xs font-medium m-0">Actual Cost</FormLabel>
                              </div>
                              <FormControl>
                                <div className="relative">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
                                  <Input
                                    type="text"
                                    placeholder="0.00"
                                    className="h-8 text-xs font-semibold border-orange-200 dark:border-orange-700 focus:border-orange-400 dark:focus:border-orange-500 pl-6"
                                    {...field}
                                    onChange={(e) => field.onChange(formatCurrencyInput(e.target.value))}
                                  />
                                </div>
                              </FormControl>
                            </div>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Progress and Status Section */}
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="progressPercent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-medium">Progress (%)</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                placeholder="0"
                                className="h-10"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      
                      <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-medium">Status</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="h-10">
                                  <SelectValue placeholder="Select status" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="scheduled">Scheduled</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="at-risk">At Risk</SelectItem>
                                <SelectItem value="complete">Complete</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="flex justify-end space-x-2 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleCancelEdit}
                        disabled={editTaskMutation.isPending}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" disabled={editTaskMutation.isPending} className="gap-2">
                        {editTaskMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Updating...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4" />
                            Update Task
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </form>
            </Form>
          ) : (
            // View Mode
            <>
              {/* Task Overview */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Task Overview
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <div className="text-sm text-muted-foreground mb-1">Description</div>
                      <div className="text-sm">{task.description}</div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">Start Date</div>
                        <div className="text-sm font-medium">{formatDate(task.startDate)}</div>
                      </div>
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">End Date</div>
                        <div className="text-sm font-medium">{formatDate(task.endDate)}</div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
          
          {!isEditingTask && (
            <>

              {/* Progress Management */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Progress Management
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-sm text-muted-foreground mb-2">
                        <span>Current Progress</span>
                        <span>{localProgress}%</span>
                      </div>
                      <Progress value={localProgress} className="h-3" />
                    </div>

                    {isEditingProgress ? (
                      <div className="space-y-4">
                        <div>
                          <div className="text-sm text-muted-foreground mb-2">Adjust Progress</div>
                          <Slider
                            value={[localProgress]}
                            onValueChange={handleProgressSliderChange}
                            max={100}
                            step={5}
                            className="w-full"
                          />
                          <div className="text-xs text-muted-foreground mt-1">
                            Drag to adjust: {localProgress}%
                          </div>
                        </div>
                        
                        <div>
                          <div className="text-sm text-muted-foreground mb-2">Progress Comment (Optional)</div>
                          <Textarea
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="Add a comment about this progress update..."
                            className="min-h-[80px]"
                          />
                        </div>
                        
                        <div className="flex gap-2">
                          <Button 
                            onClick={handleProgressUpdate}
                            disabled={progressMutation.isPending}
                            className="flex-1 gap-2"
                          >
                            {progressMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Saving...
                              </>
                            ) : (
                              <>
                                <Save className="h-4 w-4" />
                                Save Progress
                              </>
                            )}
                          </Button>
                          <Button 
                            variant="outline" 
                            onClick={() => {
                              setIsEditingProgress(false);
                              setLocalProgress(task.progressPercent || 0);
                              setComment("");
                            }}
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button 
                        onClick={() => setIsEditingProgress(true)}
                        variant="outline" 
                        className="w-full"
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Update Progress
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Budget & Costs */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    Budget & Costs
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {isEditingBudget ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <div className="text-sm text-muted-foreground mb-2">Estimated Cost</div>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">$</span>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={localEstimatedCost}
                                onChange={(e) => setLocalEstimatedCost(e.target.value)}
                                placeholder="0.00"
                                className="pl-8 h-10"
                              />
                            </div>
                          </div>
                          <div>
                            <div className="text-sm text-muted-foreground mb-2">Actual Cost</div>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">$</span>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={localActualCost}
                                onChange={(e) => setLocalActualCost(e.target.value)}
                                placeholder="0.00"
                                className="pl-8 h-10"
                              />
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex gap-2">
                          <Button 
                            onClick={handleBudgetUpdate}
                            disabled={costMutation.isPending}
                            className="flex-1 gap-2"
                          >
                            {costMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Saving...
                              </>
                            ) : (
                              <>
                                <Save className="h-4 w-4" />
                                Save Budget
                              </>
                            )}
                          </Button>
                          <Button 
                            variant="outline" 
                            onClick={() => {
                              setIsEditingBudget(false);
                              setLocalEstimatedCost(task.estimatedCost || "0");
                              setLocalActualCost(task.actualCost || "0");
                            }}
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">Allocated Budget</div>
                            <div className="text-lg font-semibold">{formatCurrency(budgetAllocated)}</div>
                          </div>
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">Spent to Date</div>
                            <div className="text-lg font-semibold">{formatCurrency(budgetUsed)}</div>
                          </div>
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">Remaining Budget</div>
                            <div className={`text-lg font-semibold ${budgetRemaining < 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {formatCurrency(budgetRemaining)}
                            </div>
                          </div>
                          <div>
                            <div className="text-sm text-muted-foreground mb-1">Budget Utilization</div>
                            <div className="text-lg font-semibold">{budgetUtilization.toFixed(1)}%</div>
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-sm text-muted-foreground mb-2">
                            <span>Budget Usage</span>
                            <span>{budgetUtilization.toFixed(1)}%</span>
                          </div>
                          <Progress 
                            value={Math.min(100, budgetUtilization)} 
                            className="h-2"
                          />
                          {budgetUtilization > 100 && (
                            <div className="text-xs text-red-600 mt-1">
                              Over budget by {formatCurrency(budgetUsed - budgetAllocated)}
                            </div>
                          )}
                        </div>

                        <Button 
                          onClick={() => setIsEditingBudget(true)}
                          variant="outline" 
                          className="w-full"
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Update Budget & Costs
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Scenario Builder - Step 4 Implementation */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-purple-600" />
                    What-If Analysis
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ScenarioBuilder 
                    task={task} 
                    earnedValueMetrics={earnedValueMetrics}
                  />
                </CardContent>
              </Card>

              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Quick Actions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3">
                    <Button 
                      className="justify-start h-10 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 border-2 border-blue-500 hover:border-blue-400 text-white hover:text-blue-50 transition-all duration-200 hover:scale-105 hover:shadow-lg shadow-md" 
                      onClick={handleEditTask}
                    >
                      <div className="p-1 rounded bg-white bg-opacity-20 mr-2">
                        <Edit className="h-4 w-4 text-white" />
                      </div>
                      Edit Task
                    </Button>
                    <Button 
                      className="justify-start h-10 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 border-2 border-red-500 hover:border-red-400 text-white hover:text-red-50 transition-all duration-200 hover:scale-105 hover:shadow-lg shadow-md"
                      onClick={handleDeleteTask}
                      disabled={deleteTaskMutation.isPending}
                    >
                      {deleteTaskMutation.isPending ? (
                        <>
                          <div className="p-1 rounded bg-white bg-opacity-20 mr-2">
                            <Loader2 className="h-4 w-4 text-white animate-spin" />
                          </div>
                          Deleting...
                        </>
                      ) : (
                        <>
                          <div className="p-1 rounded bg-white bg-opacity-20 mr-2">
                            <Trash2 className="h-4 w-4 text-white" />
                          </div>
                          Delete Task
                        </>
                      )}
                    </Button>
                    <Button className="justify-start h-10 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 border-2 border-blue-500 hover:border-blue-400 text-white hover:text-blue-50 transition-all duration-200 hover:scale-105 hover:shadow-lg shadow-md">
                      <div className="p-1 rounded bg-white bg-opacity-20 mr-2">
                        <DollarSign className="h-4 w-4 text-white" />
                      </div>
                      Log Expense
                    </Button>
                    <Button className="justify-start h-10 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 border-2 border-blue-500 hover:border-blue-400 text-white hover:text-blue-50 transition-all duration-200 hover:scale-105 hover:shadow-lg shadow-md">
                      <div className="p-1 rounded bg-white bg-opacity-20 mr-2">
                        <MessageSquare className="h-4 w-4 text-white" />
                      </div>
                      Add Comment
                    </Button>
                  </div>
                  
                  {/* Delete confirmation is now handled by handleDeleteTask function */}
                </CardContent>
              </Card>

              {/* Audit Trail - Step 5 Implementation */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Audit Trail</CardTitle>
                </CardHeader>
                <CardContent className="px-6 pb-4">
                  <AuditTrail 
                    targetId={task.id.toString()} 
                    targetType="task"
                    targetName={task.name}
                    logs={[]} // Audit logs moved to unified system
                    compact={true}
                  />
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}