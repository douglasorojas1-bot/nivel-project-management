import { useState, useEffect } from "react";
import { Task, ChangeOrder } from "@shared/schema";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerClose } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Calendar,
  Clock,
  DollarSign,
  Target,
  Edit,
  Trash2,
  MoreHorizontal,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  Save,
  X,
  Loader2,
  CalendarIcon,
  Users,
  Plus,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  History,
  Link2
} from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { calculateTaskStatus } from '@/lib/task-status';
import { ScenarioBuilder } from "@/components/scenario-builder";
import { formatDate, formatDateTime } from "@/lib/date-utils";
import { useToast } from "@/hooks/use-toast";
import { useUpdateTask, useDeleteTask, useUpdateTaskBudget, useUpdateTaskCost, useProgressUpdates, useCreateProgressUpdate, useBudgetLogs, useAuditLogs } from "@/lib/server-data";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useCreateChangeOrder, useUpdateChangeOrder } from "@/hooks/use-change-orders";
import { AuditTrail } from "@/components/audit-trail";
import { PredecessorSelect } from "@/components/ui/predecessor-select";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { format } from "date-fns";
import { cn, formatUserDisplay } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const PHASE_OPTIONS = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"];
const CO_TYPE_OPTIONS = ["scope", "allowance", "credit", "contingency"];
const CO_STATUS_OPTIONS = ["pending", "approved", "rejected"];

type StakeholderEntry = {
  id: string;
  name: string;
  role: string;
};

const createStakeholderId = () => Math.random().toString(36).slice(2, 9);

// Helper function to format user display for task modifier
const getTaskLastModifierLabel = (task?: Task | null): string | null => {
  if (!task) return null;
  // API now hydrates user objects - access lastModifiedBy (user object)
  const userObj = (task as any).lastModifiedBy;
  return formatUserDisplay(userObj, task.lastModifiedById ?? null, null);
};

const buildStakeholderSeed = (task?: Task | null): StakeholderEntry[] => {
  if (!task) {
    return [{ id: createStakeholderId(), name: "Add stakeholder", role: "Role" }];
  }
  const seeds: StakeholderEntry[] = [];
  if (task.contractor) {
    seeds.push({ id: createStakeholderId(), name: task.contractor, role: "Owner" });
  }
  if (task.subcontractor) {
    seeds.push({ id: createStakeholderId(), name: task.subcontractor, role: "Field Lead" });
  }
  if (seeds.length === 0) {
    const reviewerName = getTaskLastModifierLabel(task);
    if (reviewerName) {
      seeds.push({ id: createStakeholderId(), name: reviewerName, role: "Reviewer" });
    }
  }
  return seeds.length ? seeds : [{ id: createStakeholderId(), name: "Unassigned stakeholder", role: "Contributor" }];
};

interface TaskDetailDrawerV2Props {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: number;
}

type TabType = "overview" | "dependencies" | "progress" | "budget" | "analysis" | "change-orders";

export function TaskDetailDrawerV2({ task, open, onOpenChange, projectId }: TaskDetailDrawerV2Props) {
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [localProgress, setLocalProgress] = useState(task?.progressPercent || 0);
  const [comment, setComment] = useState("");
  
  // Direct fetch state for debugging
  const [directProgressUpdates, setDirectProgressUpdates] = useState<any[]>([]);
  const [directBudgetLogs, setDirectBudgetLogs] = useState<any[]>([]);
  const [directAuditLogs, setDirectAuditLogs] = useState<any[]>([]);
  
  // Editing states
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [isEditingTimeline, setIsEditingTimeline] = useState(false);
  const [isEditingPartners, setIsEditingPartners] = useState(false);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [isEditingDependencies, setIsEditingDependencies] = useState(false);
  
  // Change Order states
  const [isCreatingCO, setIsCreatingCO] = useState(false);
  const [editingCO, setEditingCO] = useState<ChangeOrder | null>(null);
  const [coForm, setCoForm] = useState({
    title: "",
    reference: "",
    type: "scope",
    amount: "",
    status: "pending",
    description: "",
  });

  // Budget Update State
  const [isBudgetDialogOpen, setIsBudgetDialogOpen] = useState(false);
  const [isExpenseDialogOpen, setIsExpenseDialogOpen] = useState(false);
  const [budgetAdjustmentAmount, setBudgetAdjustmentAmount] = useState("");
  const [budgetAdjustmentReason, setBudgetAdjustmentReason] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseReason, setExpenseReason] = useState("");

  // Local values
  const [localDependencies, setLocalDependencies] = useState(task?.dependencies || "");
  const [localDescription, setLocalDescription] = useState(task?.description || "");
  const [localStartDate, setLocalStartDate] = useState<Date | undefined>(task?.startDate ? new Date(task.startDate) : undefined);
  const [localEndDate, setLocalEndDate] = useState<Date | undefined>(task?.endDate ? new Date(task.endDate) : undefined);
  const [localPhase, setLocalPhase] = useState(task?.phase || "Other");
  const [localContractor, setLocalContractor] = useState(task?.contractor || "");
  const [localSubcontractor, setLocalSubcontractor] = useState(task?.subcontractor || "");
  const [localEstimatedCost, setLocalEstimatedCost] = useState(task?.estimatedCost || "0");
  const [localActualCost, setLocalActualCost] = useState(task?.actualCost || "0");
  const [stakeholders, setStakeholders] = useState<StakeholderEntry[]>(() => buildStakeholderSeed(task));
  const [isEditingStakeholders, setIsEditingStakeholders] = useState(false);
  
  const { toast } = useToast();
  const { earnedValueMetrics, changeOrders: allChangeOrders, tasks: projectTasks } = useUnifiedProjectData(projectId);
  
  // Mutations
  const updateTaskMutation = useUpdateTask();
  const createProgressUpdateMutation = useCreateProgressUpdate();
  const deleteTaskMutation = useDeleteTask();
  const createCOMutation = useCreateChangeOrder();
  const updateCOMutation = useUpdateChangeOrder();
  const updateBudgetMutation = useUpdateTaskBudget();
  const updateTaskCostMutation = useUpdateTaskCost();

  // Queries - only fetch if task exists
  const { data: budgetLogs, refetch: refetchBudgetLogs } = useBudgetLogs(task?.id || 0);
  const { data: progressUpdates, refetch: refetchProgressUpdates } = useProgressUpdates(task?.id || 0);
  const { data: auditLogs, refetch: refetchAuditLogs } = useAuditLogs('Task', task?.id?.toString() || '0');


  // Filter change orders for this task
  const taskChangeOrders = allChangeOrders?.filter(co => co.taskId === task?.id) || [];
  const totalCOValue = taskChangeOrders.reduce((sum, co) => {
    const amount = parseFloat(co.amount);
    return co.type === 'credit' ? sum - amount : sum + amount;
  }, 0);

  const isProgressUpdating = createProgressUpdateMutation.isPending;

  // Direct fetch function for debugging
  const fetchDirectData = async () => {
    if (!task?.id) return;
    
    console.log('🔍 FETCHING DATA FOR TASK:', {
      taskId: task.id,
      taskName: task.name
    });
    
    try {
      const [progressRes, budgetRes, auditRes] = await Promise.all([
        fetch(`/api/tasks/${task.id}/progress-updates`),
        fetch(`/api/tasks/${task.id}/budget-logs`),
        fetch(`/api/audit-logs?entityType=Task&entityId=${task.id}`)
      ]);
      
      const [progressData, budgetData, auditData] = await Promise.all([
        progressRes.json(),
        budgetRes.json(),
        auditRes.json()
      ]);
      
      console.log('📦 FETCHED DATA:', {
        taskId: task.id,
        progressCount: progressData?.length || 0,
        budgetCount: budgetData?.length || 0,
        auditCount: auditData?.length || 0,
        budgetData: budgetData
      });
      
      setDirectProgressUpdates(progressData);
      setDirectBudgetLogs(budgetData);
      setDirectAuditLogs(auditData);
    } catch (error) {
      console.error('Direct fetch error:', error);
    }
  };

  // Update local state when task changes
  useEffect(() => {
    if (task) {
      setLocalProgress(task.progressPercent || 0);
      setLocalDependencies(task.dependencies || "");
      setLocalDescription(task.description || "");
      setLocalStartDate(task.startDate ? new Date(task.startDate) : undefined);
      setLocalEndDate(task.endDate ? new Date(task.endDate) : undefined);
      setLocalPhase(task.phase || "Other");
      setLocalContractor(task.contractor || "");
      setLocalSubcontractor(task.subcontractor || "");
      setLocalEstimatedCost(task.estimatedCost || "0");
      setLocalActualCost(task.actualCost || "0");
      setStakeholders(buildStakeholderSeed(task));
      setIsEditingStakeholders(false);
      setComment("");
      setIsEditingDescription(false);
      setIsEditingTimeline(false);
      setIsEditingPartners(false);
      setIsEditingBudget(false);
      setIsEditingDependencies(false);
      setIsCreatingCO(false);
      setEditingCO(null);
      setCoForm({ title: "", reference: "", type: "scope", amount: "", status: "pending", description: "" });
      
      // Fetch direct data for debugging
      fetchDirectData();
    }
  }, [task]);

  useEffect(() => {
    if (progressUpdates) {
      setDirectProgressUpdates(progressUpdates);
    } else {
      setDirectProgressUpdates([]);
    }
  }, [progressUpdates]);

  useEffect(() => {
    if (budgetLogs) {
      setDirectBudgetLogs(budgetLogs);
    } else {
      setDirectBudgetLogs([]);
    }
  }, [budgetLogs]);

  if (!task) return null;

  const currentStatus = calculateTaskStatus(task, new Date());
  const budgetUsed = parseFloat(task.actualCost || '0');
  const budgetAllocated = parseFloat(task.estimatedCost || '0');
  const budgetVariance = budgetAllocated - budgetUsed;
  const budgetUsedPercent = budgetAllocated > 0 ? (budgetUsed / budgetAllocated) * 100 : 0;
  const ownerName = task.contractor || getTaskLastModifierLabel(task) || "Owner not assigned";
  
  const startDate = new Date(task.startDate);
  const endDate = new Date(task.endDate);
  const today = new Date();
  const daysRemaining = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const taskDuration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  // Risk level determination
  const scheduleRiskLevel = daysRemaining < 0 ? "high" : daysRemaining < 3 ? "medium" : "low";
  const budgetRiskLevel = budgetUsedPercent > 100 ? "high" : budgetUsedPercent > 90 ? "medium" : "low";
  const overallRiskLevel = scheduleRiskLevel === "high" || budgetRiskLevel === "high" ? "high" : 
                           scheduleRiskLevel === "medium" || budgetRiskLevel === "medium" ? "medium" : "low";

  // Status color
  const getStatusColor = () => {
    switch (currentStatus) {
      case 'complete': return '#10B981';
      case 'active': return '#3B82F6';
      case 'at-risk': return '#F59E0B';
      default: return '#6B7280';
    }
  };

  const getStatusLabel = () => {
    switch (currentStatus) {
      case 'complete': return 'Complete';
      case 'active': return 'Active';
      case 'at-risk': return 'At Risk';
      case 'scheduled': return 'Scheduled';
      default: return 'Unknown';
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'high': return { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200' };
      case 'medium': return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200' };
      default: return { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200' };
    }
  };

  // Handler functions
  const handleProgressUpdate = () => {
    if (!task) return;

    const previousActualCost = parseFloat(task.actualCost || "0");
    const nextActualCost = parseFloat(localActualCost || "0");
    if (!Number.isFinite(nextActualCost) || nextActualCost < 0) {
      toast({
        title: "Actual Cost Required",
        description: "You cannot change progress without a valid Actual Cost update.",
        variant: "destructive",
      });
      return;
    }
    if (Math.abs(nextActualCost - previousActualCost) < 0.005) {
      toast({
        title: "Actual Cost Required",
        description: "You cannot change progress without affecting Actual Cost. Use Log Expenses first if needed.",
        variant: "destructive",
      });
      return;
    }
    
    createProgressUpdateMutation.mutate({
      taskId: task.id,
      progressPercent: localProgress,
      projectId: task.projectId,
      actualCost: nextActualCost,
      notes: comment || undefined
    }, {
      onSuccess: () => {
          toast({
            title: "Progress Updated",
            description: `Activity is now ${localProgress}% complete`,
          });
          setComment("");
          // Explicitly refetch to ensure history is up to date
          setTimeout(() => {
            refetchProgressUpdates();
            refetchAuditLogs();
            fetchDirectData(); // Also trigger direct fetch
          }, 100);
        },
      onError: () => {
        toast({
          title: "Update Failed",
          description: "Could not update progress",
          variant: "destructive",
        });
      }
    });
  };

  const handleDependenciesSave = () => {
    if (!task) return;
    
    updateTaskMutation.mutate({
      taskId: task.id,
      data: { dependencies: localDependencies || null },
      projectId: task.projectId
    }, {
      onSuccess: () => {
        toast({ title: "Dependencies Updated" });
        setIsEditingDependencies(false);
      },
      onError: () => {
        toast({
          title: "Update Failed",
          variant: "destructive",
        });
      }
    });
  };

  const handleDescriptionSave = () => {
    if (!task) return;
    
    updateTaskMutation.mutate({
      taskId: task.id,
      data: { description: localDescription },
      projectId: task.projectId
    }, {
      onSuccess: () => {
        toast({ title: "Description Updated" });
        setIsEditingDescription(false);
      },
      onError: () => {
        toast({
          title: "Update Failed",
          variant: "destructive",
        });
      }
    });
  };

  const handleTimelineSave = () => {
    if (!task || !localStartDate || !localEndDate) return;
    
    if (localEndDate < localStartDate) {
      toast({
        title: "Invalid Dates",
        description: "End date must be after start date",
        variant: "destructive",
      });
      return;
    }
    
    updateTaskMutation.mutate({
      taskId: task.id,
      data: { 
        startDate: localStartDate,
        endDate: localEndDate
      },
      projectId: task.projectId
    }, {
      onSuccess: () => {
        toast({ title: "Timeline Updated" });
        setIsEditingTimeline(false);
      },
      onError: (error) => {
        console.error('❌ Timeline update error:', error);
        toast({
          title: "Update Failed",
          description: error instanceof Error ? error.message : "Please try again.",
          variant: "destructive",
        });
      }
    });
  };

  const handlePartnersSave = () => {
    if (!task) return;
    
    updateTaskMutation.mutate({
      taskId: task.id,
      data: { 
        phase: localPhase,
        contractor: localContractor,
        subcontractor: localSubcontractor
      },
      projectId: task.projectId
    }, {
      onSuccess: () => {
        toast({ title: "Partners Updated" });
        setIsEditingPartners(false);
      },
      onError: () => {
        toast({
          title: "Update Failed",
          variant: "destructive",
        });
      }
    });
  };

  const handleBudgetAdjustment = () => {
    if (!task) return;
    
    // Calculate new amount: current estimated cost + adjustment (can be positive or negative)
    const currentAmount = parseFloat(task.estimatedCost || "0");
    const adjustment = parseFloat(budgetAdjustmentAmount);
    const newAmount = (currentAmount + adjustment).toString();
    
    if (parseFloat(newAmount) < 0) {
      toast({
        title: "Invalid Amount",
        description: "Budget cannot be negative",
        variant: "destructive",
      });
      return;
    }
    
    updateBudgetMutation.mutate({
      taskId: task.id,
      newAmount: newAmount,
      reason: budgetAdjustmentReason || (adjustment >= 0 ? `Increased budget by ${formatCurrency(adjustment)}` : `Decreased budget by ${formatCurrency(Math.abs(adjustment))}`),
      projectId: task.projectId
    }, {
      onSuccess: () => {
        toast({ 
          title: "Budget Adjusted", 
          description: adjustment >= 0 
            ? `Increased budget by ${formatCurrency(Math.abs(adjustment))}. New total: ${formatCurrency(parseFloat(newAmount))}`
            : `Decreased budget by ${formatCurrency(Math.abs(adjustment))}. New total: ${formatCurrency(parseFloat(newAmount))}`
        });
        setIsBudgetDialogOpen(false);
        setBudgetAdjustmentAmount("");
        setBudgetAdjustmentReason("");
        // Explicitly refetch logs after a short delay to ensure server has processed
        setTimeout(() => {
          refetchBudgetLogs();
          refetchAuditLogs();
          fetchDirectData(); // Also trigger direct fetch
        }, 300);
      },
      onError: () => {
        toast({
          title: "Update Failed",
          variant: "destructive",
        });
      }
    });
  };

  const handleExpenseLog = () => {
    if (!task) return;
    
    // Add to actual cost (spent)
    const currentSpent = parseFloat(task.actualCost || "0");
    const expense = parseFloat(expenseAmount);
    const newSpent = currentSpent + expense;
    
    updateTaskCostMutation.mutate({
      taskId: task.id,
      actualCost: newSpent,
      description: expenseReason,
      projectId: task.projectId
    }, {
      onSuccess: () => {
        toast({ 
          title: "Expense Logged", 
          description: `Added ${formatCurrency(expense)} to spent. New total: ${formatCurrency(newSpent)}` 
        });
        setIsExpenseDialogOpen(false);
        setExpenseAmount("");
        setExpenseReason("");
        // Explicitly refetch logs after a short delay to ensure server has processed
        setTimeout(() => {
          refetchBudgetLogs();
          refetchAuditLogs();
          fetchDirectData(); // Also trigger direct fetch
        }, 300);
      },
      onError: () => {
        toast({
          title: "Update Failed",
          variant: "destructive",
        });
      }
    });
  };

  const handleDeleteTask = () => {
    if (!task || !confirm("Are you sure you want to delete this activity?")) return;
    
    deleteTaskMutation.mutate(
      { taskId: task.id, projectId: task.projectId },
      {
        onSuccess: () => {
          toast({
            title: "Activity Deleted",
            description: "Activity has been removed successfully",
          });
          onOpenChange(false);
        },
        onError: () => {
          toast({
            title: "Delete Failed",
            description: "Could not delete activity",
            variant: "destructive",
          });
        }
      }
    );
  };

  const handleStakeholderFieldChange = (id: string, field: "name" | "role", value: string) => {
    setStakeholders((prev) => prev.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry)));
  };

  const handleAddStakeholder = () => {
    setStakeholders((prev) => [...prev, { id: createStakeholderId(), name: "", role: "" }]);
  };

  const handleRemoveStakeholder = (id: string) => {
    setStakeholders((prev) => (prev.length === 1 ? prev : prev.filter((entry) => entry.id !== id)));
  };

  const handleCOSave = () => {
    if (!task) return;
    
    const payload = {
      projectId: task.projectId,
      taskId: task.id,
      title: coForm.title,
      reference: coForm.reference,
      type: coForm.type as any,
      amount: coForm.amount,
      status: coForm.status as any,
      description: coForm.description,
      riskLevel: "medium" as const,
    };

    if (editingCO) {
      updateCOMutation.mutate({
        id: editingCO.id,
        data: payload,
        projectId: task.projectId
      }, {
        onSuccess: () => {
          toast({ title: "Change Order Updated" });
          setEditingCO(null);
          setCoForm({ title: "", reference: "", type: "scope", amount: "", status: "pending", description: "" });
          setTimeout(() => {
            refetchAuditLogs();
            fetchDirectData();
          }, 100);
        },
        onError: () => toast({ title: "Update Failed", variant: "destructive" })
      });
    } else {
      createCOMutation.mutate(payload, {
        onSuccess: () => {
          toast({ title: "Change Order Created" });
          setIsCreatingCO(false);
          setCoForm({ title: "", reference: "", type: "scope", amount: "", status: "pending", description: "" });
          setTimeout(() => {
            refetchAuditLogs();
            fetchDirectData();
          }, 100);
        },
        onError: () => toast({ title: "Creation Failed", variant: "destructive" })
      });
    }
  };

  const startEditingCO = (co: ChangeOrder) => {
    setEditingCO(co);
    setCoForm({
      title: co.title,
      reference: co.reference || "",
      type: co.type,
      amount: co.amount.toString(),
      status: co.status,
      description: co.description || "",
    });
    setIsCreatingCO(false);
  };

  const riskColors = getRiskColor(overallRiskLevel);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <style>{`
        .no-overlay > .fixed.inset-0.z-50.bg-black\/80 {
          background: transparent !important;
        }
      `}</style>
      <DrawerContent className="max-w-[850px] ml-auto h-[100dvh] flex flex-col border-l border-border bg-background text-foreground shadow-2xl">
        
        {/* Sticky Header with colored border */}
        <div className="sticky top-0 z-10 border-b border-border/80 bg-card/95 backdrop-blur" style={{ borderBottomColor: getStatusColor() }}>
          <DrawerHeader className="pb-4">
            <div className="mb-3 flex items-start justify-between">
              <div className="flex-1 pr-4">
                <DrawerTitle className="mb-2 text-2xl font-semibold leading-tight text-foreground">
                  {task.name}
                </DrawerTitle>
                <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.3em] text-muted-foreground">
                  <Badge className={cn(
                    "font-medium border border-border/60 bg-muted/60",
                    currentStatus === 'complete' && "text-emerald-600",
                    currentStatus === 'active' && "text-primary",
                    currentStatus === 'at-risk' && "text-rose-600",
                    currentStatus === 'scheduled' && "text-amber-600"
                  )}>
                    {getStatusLabel()}
                  </Badge>
                  <Badge className={cn("font-medium", riskColors.bg, riskColors.text, riskColors.border)}>
                    {overallRiskLevel === 'high' ? 'High Risk' : overallRiskLevel === 'medium' ? 'Medium Risk' : 'Low Risk'}
                  </Badge>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Target className="h-3 w-3" />
                    <span>{task.progressPercent}% Complete</span>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-foreground">{ownerName}</span>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground/80">Owner</span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <DrawerClose asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    title="Close panel"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </DrawerClose>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      title="More options"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem
                      onSelect={(event) => {
                        event.preventDefault();
                        onOpenChange(false);
                      }}
                    >
                      <X className="h-4 w-4" />
                      Close drawer
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-rose-600 focus:text-rose-600"
                      disabled={deleteTaskMutation.isPending}
                      onSelect={(event) => {
                        event.preventDefault();
                        handleDeleteTask();
                      }}
                    >
                      {deleteTaskMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Delete activity
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </DrawerHeader>

          {/* Hero Metrics Strip */}
          <div className="px-6 pb-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {/* Progress Metric */}
              <button
                onClick={() => setActiveTab("progress")}
                className={cn(
                  "rounded-2xl border border-border bg-card/70 p-4 text-left transition hover:border-primary/40 hover:bg-primary/5",
                  activeTab === "progress" && "border-primary shadow-lg shadow-primary/20"
                )}
              >
                <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <TrendingUp className="h-3 w-3 text-primary" />
                  Progress
                </div>
                <div className="text-2xl font-bold text-foreground">{task.progressPercent}%</div>
                <div className="mt-1.5">
                  <Progress value={task.progressPercent} className="h-1" />
                </div>
              </button>

              {/* Budget Metric */}
              <button
                onClick={() => setActiveTab("budget")}
                className={cn(
                  "rounded-2xl border border-border bg-card/70 p-4 text-left transition hover:border-primary/40 hover:bg-primary/5",
                  activeTab === "budget" && "border-primary shadow-lg shadow-primary/20"
                )}
              >
                <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <DollarSign className="h-3 w-3 text-amber-500" />
                  Budget
                </div>
                <div className="text-xl font-bold text-foreground">
                  ${(budgetAllocated / 1000).toFixed(0)}k
                </div>
                <div className={cn("mt-1 text-xs", budgetUsedPercent > 100 ? "text-rose-500" : "text-emerald-500")}>
                  {Math.round(budgetUsedPercent)}% spent
                </div>
              </button>

              {/* Schedule Metric */}
              <button
                onClick={() => setActiveTab("overview")}
                className={cn(
                  "rounded-2xl border border-border bg-card/70 p-4 text-left transition hover:border-primary/40 hover:bg-primary/5",
                  activeTab === "overview" && "border-primary shadow-lg shadow-primary/20"
                )}
              >
                <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Clock className="h-3 w-3 text-indigo-500" />
                  Schedule
                </div>
                <div className="text-xl font-bold text-foreground">{Math.max(0, daysRemaining)}d</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {daysRemaining < 0 ? 'overdue' : 'left'}
                </div>
              </button>

              {/* Risk Metric */}
              <button
                onClick={() => setActiveTab("analysis")}
                className={cn(
                  "rounded-2xl border border-border bg-card/70 p-4 text-left transition hover:border-primary/40 hover:bg-primary/5",
                  activeTab === "analysis" && "border-primary shadow-lg shadow-primary/20"
                )}
              >
                <div className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <AlertTriangle className="h-3 w-3 text-rose-500" />
                  Risk
                </div>
                <div
                  className={cn(
                    "text-xl font-bold",
                    overallRiskLevel === 'high'
                      ? 'text-rose-500'
                      : overallRiskLevel === 'medium'
                      ? 'text-amber-500'
                      : 'text-emerald-500'
                  )}
                >
                  {overallRiskLevel === 'high' ? 'High' : overallRiskLevel === 'medium' ? 'Medium' : 'Low'}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {overallRiskLevel === 'high' ? '⚠️' : overallRiskLevel === 'medium' ? '⚠️' : '✅'}
                </div>
              </button>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="px-6 pb-0">
            <div className="flex gap-1 border-b border-gray-200 overflow-x-auto">
              {[
                { key: "overview" as TabType, label: "Overview", icon: Calendar },
                { key: "dependencies" as TabType, label: "Dependencies", icon: Link2 },
                { key: "progress" as TabType, label: "Progress", icon: TrendingUp },
                { key: "budget" as TabType, label: "Budget", icon: DollarSign },
                { key: "analysis" as TabType, label: "Analysis", icon: BarChart3 },
                { key: "change-orders" as TabType, label: "Change Orders", icon: FileText }
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors relative whitespace-nowrap ${
                    activeTab === tab.key
                      ? "text-blue-600"
                      : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                  {activeTab === tab.key && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600"></div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tab Content (Scrollable) */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          <div className="space-y-6 pt-6">
            
            {/* OVERVIEW TAB */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                {/* Description */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Description</h3>
                    {!isEditingDescription && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-7 text-xs"
                        onClick={() => setIsEditingDescription(true)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                  {isEditingDescription ? (
                    <div className="space-y-2">
                      <Textarea 
                        value={localDescription}
                        onChange={(e) => setLocalDescription(e.target.value)}
                        className="min-h-[100px] text-sm"
                      />
                      <div className="flex gap-2 justify-end">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setIsEditingDescription(false);
                            setLocalDescription(task.description || "");
                          }}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleDescriptionSave}
                          disabled={updateTaskMutation.isPending}
                        >
                          {updateTaskMutation.isPending ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3 mr-1" />
                          )}
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-4 rounded-lg border border-gray-200">
                      {task.description || "No description provided"}
                    </p>
                  )}
                </div>

                {/* Timeline */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Timeline</h3>
                    {!isEditingTimeline && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-7 text-xs"
                        onClick={() => setIsEditingTimeline(true)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                  {isEditingTimeline ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <div className="text-xs text-gray-500 font-medium mb-2 uppercase">Start Date</div>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" className="w-full justify-start text-left font-normal">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {localStartDate ? format(localStartDate, "PPP") : "Pick a date"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <CalendarComponent
                                mode="single"
                                selected={localStartDate}
                                onSelect={setLocalStartDate}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500 font-medium mb-2 uppercase">End Date</div>
                          <Popover>
                            <PopoverTrigger asChild>
                              <Button variant="outline" className="w-full justify-start text-left font-normal">
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {localEndDate ? format(localEndDate, "PPP") : "Pick a date"}
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="start">
                              <CalendarComponent
                                mode="single"
                                selected={localEndDate}
                                onSelect={setLocalEndDate}
                                initialFocus
                              />
                            </PopoverContent>
                          </Popover>
                        </div>
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setIsEditingTimeline(false);
                            setLocalStartDate(task.startDate ? new Date(task.startDate) : undefined);
                            setLocalEndDate(task.endDate ? new Date(task.endDate) : undefined);
                          }}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleTimelineSave}
                          disabled={updateTaskMutation.isPending}
                        >
                          {updateTaskMutation.isPending ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3 mr-1" />
                          )}
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="rounded-lg border border-border bg-card p-4">
                          <div className="text-xs font-medium uppercase text-muted-foreground mb-1">Start Date</div>
                          <div className="text-lg font-semibold text-foreground">{formatDate(task.startDate)}</div>
                        </div>
                        <div className="rounded-lg border border-border bg-card p-4">
                          <div className="text-xs font-medium uppercase text-muted-foreground mb-1">End Date</div>
                          <div className="text-lg font-semibold text-foreground">{formatDate(task.endDate)}</div>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3">
                        <span className="text-sm text-muted-foreground">Duration</span>
                        <span className="text-sm font-semibold text-foreground">⏱ {taskDuration} days</span>
                      </div>
                    </>
                  )}
                </div>

                {/* Owner & Partners */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">Owner & Partners</h3>
                    {!isEditingPartners && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-7 text-xs"
                        onClick={() => setIsEditingPartners(true)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                  {isEditingPartners ? (
                    <div className="space-y-3">
                      <div>
                        <div className="text-xs text-muted-foreground font-medium mb-2 uppercase">Trade / Phase</div>
                        <Select value={localPhase} onValueChange={setLocalPhase}>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select phase" />
                          </SelectTrigger>
                          <SelectContent>
                            {PHASE_OPTIONS.map((phase) => (
                              <SelectItem key={phase} value={phase}>
                                {phase}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground font-medium mb-2 uppercase">Owner</div>
                        <Input
                          value={localContractor}
                          onChange={(e) => setLocalContractor(e.target.value)}
                          placeholder="Enter owner name"
                        />
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground font-medium mb-2 uppercase">Partner</div>
                        <Input
                          value={localSubcontractor}
                          onChange={(e) => setLocalSubcontractor(e.target.value)}
                          placeholder="Enter subcontractor name"
                        />
                      </div>
                      <div className="flex gap-2 justify-end">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setIsEditingPartners(false);
                            setLocalPhase(task.phase || "Other");
                            setLocalContractor(task.contractor || "");
                            setLocalSubcontractor(task.subcontractor || "");
                          }}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handlePartnersSave}
                          disabled={updateTaskMutation.isPending}
                        >
                          {updateTaskMutation.isPending ? (
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3 mr-1" />
                          )}
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="p-4 rounded-lg border border-border bg-card">
                        <div className="text-xs text-muted-foreground font-medium mb-1 uppercase">Trade / Phase</div>
                        <div className="text-base font-semibold text-foreground">{task.phase || "Not assigned"}</div>
                      </div>
                      <div className="p-4 rounded-lg border border-border bg-card">
                        <div className="text-xs text-muted-foreground font-medium mb-1 uppercase">Owner</div>
                        <div className="text-base font-semibold text-foreground">{ownerName}</div>
                      </div>
                      <div className="p-4 rounded-lg border border-border bg-card">
                        <div className="text-xs text-muted-foreground font-medium mb-1 uppercase">Partner</div>
                        <div className="text-base font-semibold text-foreground">{task.subcontractor || "Not assigned"}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Stakeholders */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">Stakeholders</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setIsEditingStakeholders((prev) => !prev)}
                    >
                      <Users className="mr-1 h-3 w-3" />
                      {isEditingStakeholders ? "Done" : "Edit"}
                    </Button>
                  </div>
                  {isEditingStakeholders ? (
                    <div className="space-y-3">
                      {stakeholders.map((entry) => (
                        <div key={entry.id} className="grid gap-2 rounded-2xl border border-border bg-muted/30 p-3 sm:grid-cols-[1fr_1fr_auto]">
                          <Input
                            value={entry.name}
                            onChange={(e) => handleStakeholderFieldChange(entry.id, "name", e.target.value)}
                            placeholder="Name"
                          />
                          <Input
                            value={entry.role}
                            onChange={(e) => handleStakeholderFieldChange(entry.id, "role", e.target.value)}
                            placeholder="Role"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            className="justify-self-end text-destructive hover:text-destructive"
                            onClick={() => handleRemoveStakeholder(entry.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={handleAddStakeholder}>
                          <Plus className="mr-1 h-4 w-4" />
                          Add stakeholder
                        </Button>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setStakeholders(buildStakeholderSeed(task));
                              setIsEditingStakeholders(false);
                            }}
                          >
                            Cancel
                          </Button>
                          <Button type="button" size="sm" onClick={() => setIsEditingStakeholders(false)}>
                            Save
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {stakeholders.length ? (
                        stakeholders.map((entry) => (
                          <div key={entry.id} className="rounded-2xl border border-border bg-muted/40 px-4 py-3">
                            <p className="text-sm font-semibold text-foreground">{entry.name}</p>
                            <p className="text-xs text-muted-foreground">{entry.role || "Role"}</p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">No stakeholders captured yet.</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* DEPENDENCIES TAB */}
            {activeTab === "dependencies" && (
              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Predecessors</h3>
                    {!isEditingDependencies && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-7 text-xs"
                        onClick={() => setIsEditingDependencies(true)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                  {isEditingDependencies ? (
                    <div className="space-y-3">
                      <PredecessorSelect
                        tasks={projectTasks}
                        currentTaskId={task.id}
                        value={localDependencies}
                        onValueChange={setLocalDependencies}
                        placeholder="Select predecessor tasks..."
                      />
                      <p className="text-xs text-muted-foreground">
                        Tasks that must finish before this activity can start (Finish-to-Start).
                      </p>
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setIsEditingDependencies(false);
                            setLocalDependencies(task.dependencies || "");
                          }}
                        >
                          Cancel
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleDependenciesSave}
                          disabled={updateTaskMutation.isPending}
                        >
                          {updateTaskMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {task.dependencies ? (
                        <div className="flex flex-wrap gap-2 bg-gray-50 p-4 rounded-lg border border-gray-200">
                          <Link2 className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                          {task.dependencies.split(",").map((depId) => {
                            const id = parseInt(depId.trim());
                            if (isNaN(id)) return null;
                            const depTask = projectTasks.find((t) => t.id === id);
                            return (
                              <Badge key={id} variant="secondary" className="text-xs px-2 py-1">
                                {depTask?.name || `Task #${id}`}
                              </Badge>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground italic bg-gray-50 p-4 rounded-lg border border-gray-200">
                          No predecessors — this activity can start independently.
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-2">
                        Tasks that must finish before this activity can start (Finish-to-Start).
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* PROGRESS TAB */}
            {activeTab === "progress" && (
              <div className="space-y-6">
                {/* Large Circular Progress */}
                <div className="flex flex-col items-center py-8">
                  <div className="relative w-48 h-48">
                    <svg className="w-full h-full transform -rotate-90">
                      <circle
                        cx="96"
                        cy="96"
                        r="88"
                        stroke="#E5E7EB"
                        strokeWidth="12"
                        fill="none"
                      />
                      <circle
                        cx="96"
                        cy="96"
                        r="88"
                        stroke="#3B82F6"
                        strokeWidth="12"
                        fill="none"
                        strokeDasharray={`${2 * Math.PI * 88}`}
                        strokeDashoffset={`${2 * Math.PI * 88 * (1 - localProgress / 100)}`}
                        strokeLinecap="round"
                        className="transition-all duration-500"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <div className="text-5xl font-bold text-gray-900">{localProgress}%</div>
                      <div className="text-sm text-gray-500 mt-1">Complete</div>
                    </div>
                  </div>
                </div>

                {/* Quick Progress Buttons */}
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-3">Quick Set</div>
                  <div className="flex gap-2">
                    {[0, 25, 50, 75, 100].map((percent) => (
                      <Button
                        key={percent}
                        variant="outline"
                        size="sm"
                        className={`flex-1 ${localProgress === percent ? 'bg-blue-50 border-blue-500 text-blue-700 font-semibold' : ''}`}
                        onClick={() => setLocalProgress(percent)}
                      >
                        {percent}%
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Progress Slider */}
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-3">Adjust Progress</div>
                  <div className="space-y-3">
                    <Slider
                      value={[localProgress]}
                      onValueChange={(values) => setLocalProgress(values[0])}
                      max={100}
                      step={5}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>0%</span>
                      <span className="font-semibold text-blue-600">{localProgress}%</span>
                      <span>100%</span>
                    </div>
                  </div>
                </div>

                {/* Progress Notes */}
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-2">Actual Cost to Date (Required)</div>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={localActualCost}
                      onChange={(e) => setLocalActualCost(e.target.value)}
                      placeholder="0.00"
                      className="pl-9"
                    />
                  </div>
                  <div className="text-xs text-red-600 mt-1">
                    Progress saves are blocked unless Actual Cost changes.
                  </div>
                </div>

                {/* Progress Notes */}
                <div>
                  <div className="text-sm font-medium text-gray-700 mb-2">Progress Notes</div>
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Add update notes here..."
                    className="min-h-[80px] text-sm"
                  />
                  <div className="text-xs text-gray-500 mt-1">
                    Optional: Add context about this progress update
                  </div>
                </div>

                {/* Save Button */}
                <Button 
                  className="w-full rounded-full border border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800"
                  onClick={handleProgressUpdate}
                  disabled={isProgressUpdating}
                >
                  {isProgressUpdating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Save Progress Update
                    </>
                  )}
                </Button>

                {/* Progress History */}
                <div className="mt-8">
                  <h4 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                    <History className="h-4 w-4" />
                    Progress History
                  </h4>
                  
                  {directProgressUpdates.length > 0 ? (
                    <div className="space-y-4">
                      {directProgressUpdates.sort((a: any, b: any) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).map((update: any) => (
                        <div key={update.id} className="flex items-start gap-4 p-3 rounded-lg border border-border bg-card/50">
                          <div className="mt-1 p-1.5 rounded-full bg-blue-100 text-blue-600">
                            <TrendingUp className="h-4 w-4" />
                          </div>
                          <div className="flex-1">
                            <div className="flex justify-between items-start">
                              <div>
                                <div className="font-medium text-foreground">
                                  Progress set to {update.progressPercent}%
                                </div>
                                {update.notes && (
                                  <div className="text-sm text-muted-foreground mt-0.5">
                                    {update.notes}
                                  </div>
                                )}
                              </div>
                              <div className="text-right">
                                <div className="text-xs text-muted-foreground">{formatDateTime(update.updatedAt)}</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 border border-dashed rounded-lg text-muted-foreground bg-muted/20">
                      <p>No progress updates recorded yet.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* BUDGET TAB */}
            {activeTab === "budget" && (
              <div className="space-y-8">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground">Financial Overview</h3>
                  
                  <div className="flex gap-2">
                    {/* Adjust Budget Dialog */}
                    <Dialog open={isBudgetDialogOpen} onOpenChange={setIsBudgetDialogOpen}>
                      <DialogTrigger asChild>
                        <Button variant="default" size="sm">
                          <Edit className="mr-2 h-3 w-3" />
                          Adjust Budget
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Adjust Budget</DialogTitle>
                          <DialogDescription>
                            Increase or decrease the estimated cost (budget). Enter a positive amount to increase, or a negative amount to decrease.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="p-3 bg-muted/50 rounded-lg border">
                            <div className="text-xs text-muted-foreground mb-1">Current Budget</div>
                            <div className="text-lg font-semibold">{formatCurrency(parseFloat(task.estimatedCost || "0"))}</div>
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Adjustment Amount ($)</label>
                            <Input 
                              type="number" 
                              step="0.01"
                              value={budgetAdjustmentAmount} 
                              onChange={(e) => setBudgetAdjustmentAmount(e.target.value)}
                              placeholder="Enter positive to increase, negative to decrease"
                            />
                            <div className="text-xs text-muted-foreground">
                              Use positive numbers to increase budget, negative to decrease
                            </div>
                          </div>
                          {budgetAdjustmentAmount && !isNaN(parseFloat(budgetAdjustmentAmount)) && (
                            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                              <div className="text-xs text-muted-foreground mb-1">New Budget</div>
                              <div className="text-lg font-semibold text-blue-600 dark:text-blue-400">
                                {formatCurrency(parseFloat(task.estimatedCost || "0") + parseFloat(budgetAdjustmentAmount || "0"))}
                              </div>
                            </div>
                          )}
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Reason for Adjustment</label>
                            <Textarea 
                              value={budgetAdjustmentReason}
                              onChange={(e) => setBudgetAdjustmentReason(e.target.value)}
                              placeholder="e.g. Scope change, vendor quote update, budget revision..."
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => {
                            setIsBudgetDialogOpen(false);
                            setBudgetAdjustmentAmount("");
                            setBudgetAdjustmentReason("");
                          }}>Cancel</Button>
                          <Button onClick={handleBudgetAdjustment} disabled={updateBudgetMutation.isPending || !budgetAdjustmentAmount || isNaN(parseFloat(budgetAdjustmentAmount))}>
                            {updateBudgetMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Adjust Budget
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>

                    {/* Log Expense Dialog */}
                    <Dialog open={isExpenseDialogOpen} onOpenChange={setIsExpenseDialogOpen}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Plus className="mr-2 h-3 w-3" />
                          Log Expense
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Log Expense</DialogTitle>
                          <DialogDescription>
                            Record an expense that has been spent. This will increase the "Spent" amount and decrease the "Remaining" budget.
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="p-3 bg-muted/50 rounded-lg border">
                            <div className="text-xs text-muted-foreground mb-1">Current Spent</div>
                            <div className="text-lg font-semibold">{formatCurrency(parseFloat(task.actualCost || "0"))}</div>
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Expense Amount ($)</label>
                            <Input 
                              type="number" 
                              min="0"
                              step="0.01"
                              value={expenseAmount} 
                              onChange={(e) => setExpenseAmount(e.target.value)}
                              placeholder="0.00"
                            />
                          </div>
                          {expenseAmount && parseFloat(expenseAmount) > 0 && (
                            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                              <div className="text-xs text-muted-foreground mb-1">New Spent Total</div>
                              <div className="text-lg font-semibold text-blue-600 dark:text-blue-400">
                                {formatCurrency(parseFloat(task.actualCost || "0") + parseFloat(expenseAmount || "0"))}
                              </div>
                              <div className="text-xs text-muted-foreground mt-2">
                                Remaining: {formatCurrency(parseFloat(task.estimatedCost || "0") - (parseFloat(task.actualCost || "0") + parseFloat(expenseAmount || "0")))}
                              </div>
                            </div>
                          )}
                          <div className="space-y-2">
                            <label className="text-sm font-medium">Expense Description <span className="text-red-500">*</span></label>
                            <Textarea 
                              value={expenseReason}
                              onChange={(e) => setExpenseReason(e.target.value)}
                              placeholder="e.g. Materials purchase, labor costs, equipment rental..."
                              required
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => {
                            setIsExpenseDialogOpen(false);
                            setExpenseAmount("");
                            setExpenseReason("");
                          }}>Cancel</Button>
                          <Button onClick={handleExpenseLog} disabled={updateTaskCostMutation.isPending || !expenseAmount || parseFloat(expenseAmount) <= 0 || !expenseReason.trim()}>
                            {updateTaskCostMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Log Expense
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>

                {/* Main Budget Metric - Hero Style */}
                <div className="flex flex-col items-center py-6 border-b border-border">
                  <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Total Estimated Cost</div>
                  <div className="text-5xl font-bold text-foreground mb-4">
                    {formatCurrency(budgetAllocated)}
                  </div>
                  
                  {/* Key Stats Grid */}
                  <div className="grid grid-cols-2 gap-8 w-full max-w-md">
                     <div className="text-center">
                       <div className="text-xs text-muted-foreground uppercase mb-1">Spent</div>
                       <div className="text-xl font-semibold text-foreground">{formatCurrency(budgetUsed)}</div>
                     </div>
                     <div className="text-center">
                       <div className="text-xs text-muted-foreground uppercase mb-1">Remaining</div>
                       <div className={cn(
                         "text-xl font-semibold",
                         budgetVariance < 0 ? "text-rose-500" : "text-emerald-500"
                       )}>
                         {formatCurrency(budgetVariance)}
                       </div>
                     </div>
                  </div>
                </div>

                {/* Budget History Log */}
                <div>
                  <h4 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                    <History className="h-4 w-4" />
                    Budget History ({directBudgetLogs.length} records)
                  </h4>
                  
                  {directBudgetLogs.length > 0 ? (
                    <div className="space-y-4">
                      {directBudgetLogs.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((log: any) => {
                        const isIncrease = parseFloat(log.changeAmount) > 0;
                        // API now hydrates user objects - access changedBy (user object)
                        const changedByLabel = formatUserDisplay(
                          log.changedBy,
                          log.changedById ?? null,
                          "System"
                        );
                        return (
                          <div key={log.id} className="flex items-start gap-4 p-3 rounded-lg border border-border bg-card/50">
                            <div className={cn(
                              "mt-1 p-1.5 rounded-full",
                              isIncrease ? "bg-rose-100 text-rose-600" : "bg-emerald-100 text-emerald-600"
                            )}>
                              {isIncrease ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between items-start">
                                <div>
                                  <div className="font-medium text-foreground">
                                    {isIncrease ? "Increased" : "Decreased"} by {formatCurrency(Math.abs(parseFloat(log.changeAmount)))}
                                  </div>
                                  <div className="text-sm text-muted-foreground mt-0.5">
                                    {log.reason || "No reason provided"}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</div>
                                  <div className="text-xs font-medium text-muted-foreground mt-1">
                                    {formatCurrency(parseFloat(log.previousAmount))} → {formatCurrency(parseFloat(log.newAmount))}
                                  </div>
                                </div>
                              </div>
                              <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                Changed by {changedByLabel || "System"}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-8 border border-dashed rounded-lg text-muted-foreground bg-muted/20">
                      <p>No budget changes recorded yet.</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ANALYSIS TAB */}
            {activeTab === "analysis" && (
              <div className="space-y-6">
                {/* Risk Overview */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-3">Risk Overview</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {/* Schedule Risk */}
                    <div className={cn(
                      "p-4 rounded-lg border",
                      scheduleRiskLevel === 'high' ? "bg-red-50 border-red-200" :
                      scheduleRiskLevel === 'medium' ? "bg-orange-50 border-orange-200" :
                      "bg-green-50 border-green-200"
                    )}>
                      <div className="flex items-center gap-2 mb-2">
                        <AlertTriangle className={cn(
                          "h-4 w-4",
                          scheduleRiskLevel === 'high' ? "text-red-600" :
                          scheduleRiskLevel === 'medium' ? "text-orange-600" :
                          "text-green-600"
                        )} />
                        <div className={cn(
                          "text-xs font-medium uppercase",
                          scheduleRiskLevel === 'high' ? "text-red-600" :
                          scheduleRiskLevel === 'medium' ? "text-orange-600" :
                          "text-green-600"
                        )}>
                          Schedule Risk
                        </div>
                      </div>
                      <div className={cn(
                        "text-xl font-bold mb-1",
                        scheduleRiskLevel === 'high' ? "text-red-900" :
                        scheduleRiskLevel === 'medium' ? "text-orange-900" :
                        "text-green-900"
                      )}>
                        {scheduleRiskLevel === 'high' ? 'High' : scheduleRiskLevel === 'medium' ? 'Medium' : 'Low'}
                      </div>
                      <div className={cn(
                        "text-xs",
                        scheduleRiskLevel === 'high' ? "text-red-700" :
                        scheduleRiskLevel === 'medium' ? "text-orange-700" :
                        "text-green-700"
                      )}>
                        {daysRemaining < 0 ? `${Math.abs(daysRemaining)} days overdue` : 
                         daysRemaining < 3 ? `${daysRemaining} days left` : 
                         'On track'}
                      </div>
                    </div>

                    {/* Budget Risk */}
                    <div className={cn(
                      "p-4 rounded-lg border",
                      budgetRiskLevel === 'high' ? "bg-red-50 border-red-200" :
                      budgetRiskLevel === 'medium' ? "bg-orange-50 border-orange-200" :
                      "bg-green-50 border-green-200"
                    )}>
                      <div className="flex items-center gap-2 mb-2">
                        {budgetRiskLevel === 'high' || budgetRiskLevel === 'medium' ? (
                          <AlertTriangle className={cn(
                            "h-4 w-4",
                            budgetRiskLevel === 'high' ? "text-red-600" : "text-orange-600"
                          )} />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-green-600" />
                        )}
                        <div className={cn(
                          "text-xs font-medium uppercase",
                          budgetRiskLevel === 'high' ? "text-red-600" :
                          budgetRiskLevel === 'medium' ? "text-orange-600" :
                          "text-green-600"
                        )}>
                          Budget Risk
                        </div>
                      </div>
                      <div className={cn(
                        "text-xl font-bold mb-1",
                        budgetRiskLevel === 'high' ? "text-red-900" :
                        budgetRiskLevel === 'medium' ? "text-orange-900" :
                        "text-green-900"
                      )}>
                        {budgetRiskLevel === 'high' ? 'High' : budgetRiskLevel === 'medium' ? 'Medium' : 'Low'}
                      </div>
                      <div className={cn(
                        "text-xs",
                        budgetRiskLevel === 'high' ? "text-red-700" :
                        budgetRiskLevel === 'medium' ? "text-orange-700" :
                        "text-green-700"
                      )}>
                        {budgetUsedPercent > 100 ? 'Over budget' : 'Under budget'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* What-If Scenarios */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-3">What-If Scenarios</h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <ScenarioBuilder 
                      task={task} 
                      earnedValueMetrics={earnedValueMetrics}
                    />
                  </div>
                </div>

                {/* Audit Trail */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-3">Audit Trail</h3>
                  
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <AuditTrail 
                    targetId={task.id.toString()} 
                    targetType="task"
                    targetName={task.name}
                    logs={directAuditLogs}
                    compact={true}
                  />
                  </div>
                </div>
              </div>
            )}
            
            {/* CHANGE ORDERS TAB */}
            {activeTab === "change-orders" && (
              <div className="space-y-6">
                {/* CO Hero Metric */}
                {!isCreatingCO && !editingCO && (
                  <div className="flex flex-col items-center py-6 border-b border-border">
                    <div className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Total CO Value</div>
                    <div className={cn(
                      "text-5xl font-bold mb-2",
                      totalCOValue > 0 ? "text-rose-600" : totalCOValue < 0 ? "text-emerald-600" : "text-foreground"
                    )}>
                      {totalCOValue > 0 ? "+" : ""}{formatCurrency(totalCOValue)}
                    </div>
                    <div className="text-xs text-muted-foreground bg-muted/50 px-3 py-1 rounded-full">
                      {taskChangeOrders.length} active change orders
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">Change Orders</h3>
                  {!isCreatingCO && !editingCO && (
                    <Button 
                      size="sm" 
                      onClick={() => {
                        setIsCreatingCO(true);
                        setEditingCO(null);
                        setCoForm({ title: "", reference: "", type: "scope", amount: "", status: "pending", description: "" });
                      }}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Add Change Order
                    </Button>
                  )}
                </div>
                
                {isCreatingCO || editingCO ? (
                  <div className="rounded-lg border border-border bg-card p-4 space-y-4">
                    <h4 className="font-medium mb-2">{editingCO ? "Edit Change Order" : "New Change Order"}</h4>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <label className="text-xs font-medium uppercase text-muted-foreground">Title</label>
                        <Input 
                          placeholder="e.g. Additional electrical outlets" 
                          value={coForm.title}
                          onChange={(e) => setCoForm({...coForm, title: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium uppercase text-muted-foreground">Ref #</label>
                        <Input 
                          placeholder="e.g. CO-001" 
                          value={coForm.reference}
                          onChange={(e) => setCoForm({...coForm, reference: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium uppercase text-muted-foreground">Amount</label>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                          <Input 
                            type="number" 
                            className="pl-7" 
                            placeholder="0.00"
                            value={coForm.amount}
                            onChange={(e) => setCoForm({...coForm, amount: e.target.value})}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium uppercase text-muted-foreground">Type</label>
                        <Select 
                          value={coForm.type} 
                          onValueChange={(val) => setCoForm({...coForm, type: val})}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CO_TYPE_OPTIONS.map(type => (
                              <SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium uppercase text-muted-foreground">Status</label>
                        <Select 
                          value={coForm.status} 
                          onValueChange={(val) => setCoForm({...coForm, status: val})}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CO_STATUS_OPTIONS.map(status => (
                              <SelectItem key={status} value={status} className="capitalize">{status}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium uppercase text-muted-foreground">Description</label>
                      <Textarea 
                        placeholder="Details about this change order..."
                        value={coForm.description}
                        onChange={(e) => setCoForm({...coForm, description: e.target.value})}
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setIsCreatingCO(false);
                          setEditingCO(null);
                        }}
                      >
                        Cancel
                      </Button>
                      <Button 
                        onClick={handleCOSave}
                        disabled={!coForm.title || !coForm.amount || createCOMutation.isPending || updateCOMutation.isPending}
                      >
                        {(createCOMutation.isPending || updateCOMutation.isPending) && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        Save Change Order
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {taskChangeOrders.length === 0 ? (
                      <div className="text-center py-8 border border-dashed rounded-lg text-muted-foreground bg-muted/20">
                        <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p>No change orders associated with this task.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {taskChangeOrders.map(co => (
                          <div 
                            key={co.id} 
                            className="rounded-lg border border-border bg-card p-4 hover:bg-muted/40 transition-colors cursor-pointer"
                            onClick={() => startEditingCO(co)}
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <div className="font-medium text-foreground">{co.title}</div>
                                <div className="text-sm text-muted-foreground mt-1 line-clamp-1">{co.description || "No description"}</div>
                                <div className="flex gap-2 mt-2">
                                  <Badge variant="outline" className="capitalize text-[10px]">{co.type}</Badge>
                                  <Badge 
                                    className={cn(
                                      "capitalize text-[10px]", 
                                      co.status === 'approved' ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-100" : 
                                      co.status === 'rejected' ? "bg-rose-100 text-rose-700 hover:bg-rose-100" : 
                                      "bg-amber-100 text-amber-700 hover:bg-amber-100"
                                    )}
                                  >
                                    {co.status}
                                  </Badge>
                                </div>
                              </div>
                              <div className={cn(
                                "font-bold text-sm",
                                co.type === 'credit' ? "text-emerald-600" : "text-foreground"
                              )}>
                                {co.type === 'credit' ? '-' : '+'}{formatCurrency(Number(co.amount))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

      </DrawerContent>
    </Drawer>
  );
}
