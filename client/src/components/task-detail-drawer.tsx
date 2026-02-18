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
  FormDescription,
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
  Sparkles,
  Users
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
import { cn, toNumber, formatUserDisplay } from "@/lib/utils";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { PredecessorSelect } from "@/components/ui/predecessor-select";
import { AuditTrail } from "@/components/audit-trail";
import { RiskCalculator } from "@/lib/risk-config";

const PHASE_OPTIONS = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"];

// Helper function to format user display for task modifier
const getTaskLastModifierLabel = (task?: Task | null): string | null => {
  if (!task) return null;
  // API now hydrates user objects - access lastModifiedBy (user object)
  const userObj = (task as any).lastModifiedBy;
  return formatUserDisplay(userObj, task.lastModifiedById ?? null, null);
};

interface TaskDetailDrawerProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: number;
}

const editTaskSchema = z.object({
  projectId: z.number(),
  name: z.string().min(1, "Activity name is required"),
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
  dependencies: z.string().optional(),
  contractor: z.string().max(255).optional(),
  subcontractor: z.string().max(255).optional(),
  phase: z.enum(["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"]).default("Other"),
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

const normalizeCostInput = (value: unknown): string => {
  const numeric = toNumber(value as string | number | null | undefined, 0);
  return Number.isFinite(numeric) ? numeric.toString() : "0";
};

const normalizePartnerInput = (value: string): string => value.replace(/\s{2,}/g, " ").trim();

export function TaskDetailDrawer({ task, open, onOpenChange, projectId }: TaskDetailDrawerProps) {
  const [localProgress, setLocalProgress] = useState(task?.progressPercent || 0);
  const [comment, setComment] = useState("");
  const [isEditingProgress, setIsEditingProgress] = useState(false);
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [localEstimatedCost, setLocalEstimatedCost] = useState(() => normalizeCostInput(task?.estimatedCost));
  const [localActualCost, setLocalActualCost] = useState(() => normalizeCostInput(task?.actualCost));
  const [isEditingPartners, setIsEditingPartners] = useState(false);
  const [localContractorName, setLocalContractorName] = useState(task?.contractor || "");
  const [localSubcontractorName, setLocalSubcontractorName] = useState(task?.subcontractor || "");
  const lastModifiedLabel = getTaskLastModifierLabel(task);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // Get earned value metrics from project store
  const { earnedValueMetrics, tasks: projectTasks } = useUnifiedProjectData(projectId);

  // Memoize form defaults to prevent unnecessary re-renders
  const formDefaults = useMemo(() => ({
    projectId: task?.projectId || projectId,
    name: task?.name || "",
    description: task?.description || "",
    startDate: safeParseDate(task?.startDate),
    endDate: safeParseDate(task?.endDate),
    estimatedCost: normalizeCostInput(task?.estimatedCost),
    actualCost: normalizeCostInput(task?.actualCost),
    progressPercent: task?.progressPercent || 0,
    dependencies: task?.dependencies || "",
    contractor: task?.contractor || "",
    subcontractor: task?.subcontractor || "",
    phase: (task?.phase || "Other") as "Planning" | "Demolition" | "Structural" | "MEP" | "Finishes" | "Other",
  }), [task, projectId]);

  const form = useForm<z.infer<typeof editTaskSchema>>({
    resolver: zodResolver(editTaskSchema),
    defaultValues: formDefaults,
  });

  // Update local progress, budget values, and form when task changes using memoized defaults
  useEffect(() => {
    if (task) {
      setLocalProgress(task.progressPercent || 0);
      setLocalEstimatedCost(normalizeCostInput(task.estimatedCost));
      setLocalActualCost(normalizeCostInput(task.actualCost));
      setLocalContractorName(task.contractor || "");
      setLocalSubcontractorName(task.subcontractor || "");
      setIsEditingPartners(false);
      form.reset(formDefaults);
    }
  }, [task, form, formDefaults]);

  useEffect(() => {
    if (isEditingTask) {
      setIsEditingPartners(false);
    }
  }, [isEditingTask]);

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
      // Validate progress is a valid number
      const parsedProgress = Number(localProgress);
      if (isNaN(parsedProgress) || parsedProgress < 0 || parsedProgress > 100) {
        toast({
          title: "Invalid progress value",
          description: "Progress must be a number between 0 and 100.",
          variant: "destructive"
        });
        return;
      }
      
      // Check if progress is being reduced
      if (parsedProgress < task.progressPercent && !window.confirm("Are you sure you want to reduce the progress percentage?")) {
        setLocalProgress(task.progressPercent);
        return;
      }

      const previousActualCost = parseFloat(task.actualCost || "0");
      const nextActualCost = parseFloat(localActualCost);
      if (!Number.isFinite(nextActualCost) || nextActualCost < 0) {
        toast({
          title: "Actual Cost Required",
          description: "You cannot change progress without a valid Actual Cost update.",
          variant: "destructive"
        });
        return;
      }
      if (Math.abs(nextActualCost - previousActualCost) < 0.005) {
        toast({
          title: "Actual Cost Required",
          description: "You cannot change progress without affecting the Actual Cost.",
          variant: "destructive"
        });
        return;
      }
      
      progressMutation.mutate({
        taskId: task.id,
        progressPercent: parsedProgress,
        actualCost: nextActualCost,
        projectId: task.projectId
      });
    }
  };

  // updateTaskProgress is now available from useUnifiedProjectData above

  const handleProgressSliderChange = (value: number[]) => {
    setLocalProgress(value[0]);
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
    if (task && window.confirm("Are you sure you want to delete this activity? This action cannot be undone.")) {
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

  const handlePartnerSave = () => {
    if (!task) return;
    const contractorValue = normalizePartnerInput(localContractorName);
    const subcontractorValue = normalizePartnerInput(localSubcontractorName);

    if (contractorValue.length > 255 || subcontractorValue.length > 255) {
      toast({
        title: "Name is too long",
        description: "Contractor and subcontractor names must be 255 characters or less.",
        variant: "destructive"
      });
      return;
    }

    const previousContractor = normalizePartnerInput(task.contractor || "");
    const previousSubcontractor = normalizePartnerInput(task.subcontractor || "");
    const hasChanges =
      contractorValue !== previousContractor || subcontractorValue !== previousSubcontractor;

    if (!hasChanges) {
      setIsEditingPartners(false);
      return;
    }

    editTaskMutation.mutate(
      {
        taskId: task.id,
        projectId: task.projectId,
        data: {
          contractor: contractorValue.length ? contractorValue : null,
          subcontractor: subcontractorValue.length ? subcontractorValue : null,
        },
      },
      {
        onSuccess: () => {
          setIsEditingPartners(false);
          toast({
            title: "Trade partners updated",
              description: "Contractor assignments saved.",
              variant: "success"
          });
        },
        onError: (error) => {
            const message = error instanceof Error ? error.message : "Unable to save partners.";
          toast({
              title: "Update Failed",
              description: `Update Failed: ${message}`,
            variant: "destructive"
          });
        }
      }
    );
  };

  const onSubmitEdit = (data: z.infer<typeof editTaskSchema>) => {
    if (task) {
      const currentProgress = Number(task.progressPercent || 0);
      const nextProgress = Number(data.progressPercent || 0);
      const currentActualCost = parseFloat(String(task.actualCost || "0"));
      const nextActualCost = parseFloat(String(data.actualCost || "0"));
      const progressChanged = Math.abs(nextProgress - currentProgress) > 0.0001;
      const actualCostChanged =
        Number.isFinite(nextActualCost) &&
        Math.abs(nextActualCost - currentActualCost) > 0.005;

      if (progressChanged && !actualCostChanged) {
        toast({
          title: "Actual Cost Required",
          description: "You cannot change progress without affecting Actual Cost.",
          variant: "destructive",
        });
        return;
      }

      const payload = {
        ...data,
        startDate: data.startDate.toISOString(),
        endDate: data.endDate.toISOString(),
        estimatedCost: data.estimatedCost,
        actualCost: data.actualCost,
      } as any;

      editTaskMutation.mutate(
        {
          taskId: task.id,
          data: payload, // Type assertion to handle API interface mismatch
          projectId: task.projectId
        },
        {
          onSuccess: () => {
            setIsEditingTask(false);
            toast({
              title: "Activity updated",
              description: "Changes saved successfully.",
              variant: "success"
            });
          },
          onError: (error) => {
            console.error('Task update error:', error);
            const message = error instanceof Error ? error.message : "Please try again.";
            toast({
              title: "Update Failed",
              description: `Update Failed: ${message}`,
              variant: "destructive"
            });
          }
        }
      );
    }
  };

  if (!task) return null;
  const contractorName = task.contractor?.trim();
  const subcontractorName = task.subcontractor?.trim();
  const tradeLabel = task.phase?.trim();

  const budgetUsed = parseFloat(task.actualCost || '0');
  const budgetAllocated = parseFloat(task.estimatedCost || '0');
  const budgetRemaining = budgetAllocated - budgetUsed;
  const budgetUtilization = budgetAllocated > 0 ? (budgetUsed / budgetAllocated) * 100 : 0;
  
  // Calculate current task status using centralized function
  const currentStatus = calculateTaskStatus(task, new Date());

  // EXECUTIVE RISK SEVERITY ANALYSIS: Real-time probability × impact assessment
  const getRiskAssessment = (task: Task) => {
    const now = new Date();
    const taskEnd = new Date(task.endDate);
    const taskStart = new Date(task.startDate);
    const timeElapsed = (now.getTime() - taskStart.getTime()) / (taskEnd.getTime() - taskStart.getTime());
    const expectedProgress = Math.min(100, timeElapsed * 100);
    const actualProgress = task.progressPercent || 0;
    const progressGap = expectedProgress - actualProgress;
    
    // Budget risk assessment
    const budgetOverrun = budgetUsed > budgetAllocated;
    const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;
    
    // Schedule risk assessment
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

  const riskAssessment = getRiskAssessment(task);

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
        return 'bg-error';
      case 'medium':
        return 'bg-warning';
      default:
        return 'bg-success';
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
      case 'complete':
        return 'bg-success';
      case 'active':
        return 'bg-primary';
      case 'at-risk':
        return 'bg-warning';
      case 'critical':
        return 'bg-error';
      default:
        return 'bg-neutral-subtle';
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
      <DrawerContent className="h-[90vh] max-w-[740px] ml-auto task-detail-drawer">
        <DrawerHeader className="border-b">
          <DrawerTitle className="flex items-center justify-between">
              <div className="flex items-center gap-3">
              <div>
                <div className="text-lg font-semibold">{task.name}</div>
                <div className="text-sm text-muted-foreground font-normal">
                  {isEditingTask ? "Edit Activity Details" : "Activity Details & Progress Management"}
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
            <>
              <div className="flex items-center gap-4 pt-2">
                <Badge variant={currentStatus === 'complete' ? 'default' : 'secondary'} className="capitalize">
                  {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                </Badge>
                <Badge 
                  variant={riskAssessment.riskLevel === 'high' ? 'destructive' : riskAssessment.riskLevel === 'medium' ? 'secondary' : 'outline'}
                  className="text-xs font-medium"
                >
                  {riskAssessment.riskDescription}
                </Badge>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Target className="h-3 w-3" />
                  <span>{task.progressPercent}% Complete</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground pt-1">
                Status updates automatically from schedule, progress, and earned value inputs.
              </p>
              
              {lastModifiedLabel && task?.lastModifiedAt && (
                <div className="text-xs text-muted-foreground pt-1">
                  Last updated by {lastModifiedLabel} on {format(new Date(task.lastModifiedAt), 'MMM dd, yyyy \'at\' h:mm a')}
                </div>
              )}
              {(tradeLabel || contractorName || subcontractorName) && (
                <div className="flex flex-wrap gap-2 pt-2 text-[11px] text-muted-foreground">
                  {tradeLabel && (
                    <Badge variant="outline" className="rounded-full px-2 py-0 text-[10px] uppercase tracking-wide">
                      {tradeLabel}
                    </Badge>
                  )}
                  {contractorName && (
                    <Badge variant="secondary" className="rounded-full px-2 py-0 text-[10px]">
                      GC: {contractorName}
                    </Badge>
                  )}
                  {subcontractorName && (
                    <Badge variant="outline" className="rounded-full px-2 py-0 text-[10px]">
                      Sub: {subcontractorName}
                    </Badge>
                  )}
                </div>
              )}
            </>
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
                      Edit Activity Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base font-semibold">Activity Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter activity name" className="text-base" {...field} />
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
                              placeholder="Enter activity description"
                              className="resize-none h-16 text-sm"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <FormField
                        control={form.control}
                        name="contractor"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-medium">Contractor</FormLabel>
                            <FormControl>
                              <Input placeholder="Prime contractor" className="text-sm" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="subcontractor"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-sm font-medium">Subcontractor</FormLabel>
                            <FormControl>
                              <Input placeholder="Trade partner" className="text-sm" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="dependencies"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">Predecessors</FormLabel>
                          <FormControl>
                            <PredecessorSelect
                              tasks={projectTasks}
                              currentTaskId={task?.id}
                              value={field.value || ""}
                              onValueChange={field.onChange}
                              placeholder="Select predecessor tasks..."
                            />
                          </FormControl>
                          <FormDescription className="text-xs">
                            Tasks that must finish before this activity can start.
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="phase"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">Trade / Phase</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger className="h-10 text-sm">
                                <SelectValue placeholder="Select trade" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {PHASE_OPTIONS.map((option) => (
                                <SelectItem key={option} value={option}>
                                  {option}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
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

                    {/* Progress Section */}
                    <FormField
                      control={form.control}
                      name="progressPercent"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">Progress (%)</FormLabel>
                          <FormDescription className="text-xs">
                            Status updates automatically based on this progress and the schedule.
                          </FormDescription>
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
                            Update Activity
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
                    Activity Overview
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

                    <div>
                      <div className="text-sm text-muted-foreground mb-1">Predecessors</div>
                      {task.dependencies ? (
                        <div className="flex flex-wrap gap-1">
                          {task.dependencies.split(",").map((depId) => {
                            const id = parseInt(depId.trim());
                            if (isNaN(id)) return null;
                            const depTask = projectTasks.find((t) => t.id === id);
                            return (
                              <Badge key={id} variant="secondary" className="text-xs">
                                {depTask?.name || `Task #${id}`}
                              </Badge>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-sm text-muted-foreground italic">No predecessors</div>
                      )}
                    </div>
          </div>
                </CardContent>
              </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Trade & Partners
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isEditingPartners ? (
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                        Contractor
                      </div>
                      <Input
                        value={localContractorName}
                        onChange={(e) => setLocalContractorName(e.target.value)}
                        placeholder="Prime contractor"
                        maxLength={255}
                      />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                        Subcontractor
                      </div>
                      <Input
                        value={localSubcontractorName}
                        onChange={(e) => setLocalSubcontractorName(e.target.value)}
                        placeholder="Trade partner"
                        maxLength={255}
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setIsEditingPartners(false);
                          setLocalContractorName(task.contractor || "");
                          setLocalSubcontractorName(task.subcontractor || "");
                        }}
                        disabled={editTaskMutation.isPending}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="gap-2"
                        onClick={handlePartnerSave}
                        disabled={editTaskMutation.isPending}
                      >
                        {editTaskMutation.isPending ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Saving
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4" />
                            Save Partners
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                        Trade / Phase
                      </div>
                      <div className="text-base font-medium text-foreground">
                        {tradeLabel || "Not assigned"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                        Contractor
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        {contractorName || <span className="text-muted-foreground">Add contractor</span>}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">
                        Subcontractor
                      </div>
                      <div className="text-base font-semibold text-foreground">
                        {subcontractorName || <span className="text-muted-foreground">Add subcontractor</span>}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingPartners(true)}
                      className="gap-2"
                    >
                      <Edit className="h-4 w-4" />
                      Update Trade Partners
                    </Button>
                  </div>
                )}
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
                      className="justify-start h-10 bg-primary text-primary-foreground border border-primary/40 hover:bg-primary/90 hover:border-primary transition-transform duration-200 hover:-translate-y-0.5 shadow-sm hover:shadow-md"
                      onClick={handleEditTask}
                    >
                      <div className="p-1 rounded bg-white/20 mr-2">
                        <Edit className="h-4 w-4 text-primary-foreground" />
                      </div>
                      Edit Activity
                    </Button>
                    <Button
                      className="justify-start h-10 bg-error text-destructive-foreground border border-error/40 hover:bg-error/90 hover:border-error transition-transform duration-200 hover:-translate-y-0.5 shadow-sm hover:shadow-md"
                      onClick={handleDeleteTask}
                      disabled={deleteTaskMutation.isPending}
                    >
                      {deleteTaskMutation.isPending ? (
                        <>
                          <div className="p-1 rounded bg-white/20 mr-2">
                            <Loader2 className="h-4 w-4 text-destructive-foreground animate-spin" />
                          </div>
                          Deleting...
                        </>
                      ) : (
                        <>
                          <div className="p-1 rounded bg-white/20 mr-2">
                            <Trash2 className="h-4 w-4 text-destructive-foreground" />
                          </div>
                          Delete Activity
                        </>
                      )}
                    </Button>
                    <Button className="justify-start h-10 bg-primary-subtle text-primary border border-primary/30 hover:bg-primary/10 transition-transform duration-200 hover:-translate-y-0.5 shadow-sm hover:shadow-md">
                      <div className="p-1 rounded bg-primary/10 mr-2">
                        <DollarSign className="h-4 w-4 text-primary" />
                      </div>
                      Log Expense
                    </Button>
                    <Button className="justify-start h-10 bg-neutral-subtle text-foreground border border-neutral-200 hover:bg-surface-hover transition-transform duration-200 hover:-translate-y-0.5 shadow-sm hover:shadow-md">
                      <div className="p-1 rounded bg-muted/40 mr-2">
                        <MessageSquare className="h-4 w-4 text-foreground" />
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