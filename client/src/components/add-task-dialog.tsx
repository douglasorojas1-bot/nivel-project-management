import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { TradeCombobox } from "@/components/ui/trade-combobox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { CalendarIcon, Clock, DollarSign, TrendingUp, Plus, Info, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useCreateTask } from "@/lib/server-data";
import { insertTaskSchema, InsertTask } from "@shared/schema";

// Phase options are now managed by TradeCombobox with full construction trade list
const STATUS_OPTIONS = ["scheduled", "active", "at-risk", "complete"] as const;

// Create a specific schema for the add task form
const addTaskFormSchema = insertTaskSchema.omit({
  actualCost: true,
  progressPercent: true,
  baselineStartDate: true,
  baselineEndDate: true,
  statusOverride: true,
  dependencies: true,
});

type AddTaskFormValues = z.infer<typeof addTaskFormSchema>;

interface AddTaskDialogProps {
  projectId: number;
  projectName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddTaskDialog({ projectId, projectName, open, onOpenChange }: AddTaskDialogProps) {
  const { toast } = useToast();
  const createTaskMutation = useCreateTask();

  const form = useForm<AddTaskFormValues>({
    resolver: zodResolver(addTaskFormSchema),
    defaultValues: {
      projectId,
      name: "",
      description: "",
      startDate: undefined,
      endDate: undefined,
      estimatedCost: "",
      status: "scheduled",
      phase: "Other",
      contractor: "",
      subcontractor: "",
    },
  });

  // Update projectId when prop changes
  useEffect(() => {
    form.setValue("projectId", projectId);
  }, [projectId, form]);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      form.reset({
        projectId,
        name: "",
        description: "",
        startDate: undefined,
        endDate: undefined,
        estimatedCost: "",
        status: "scheduled",
        phase: "Other",
        contractor: "",
        subcontractor: "",
      });
    }
  }, [open, projectId, form]);

  const onSubmit = (data: AddTaskFormValues) => {
    createTaskMutation.mutate(
      {
        projectId,
        name: data.name.trim(),
        description: data.description?.trim() || undefined,
        startDate: data.startDate,
        endDate: data.endDate,
        estimatedCost: data.estimatedCost,
        actualCost: "0",
        progressPercent: 0,
        status: data.status as InsertTask["status"],
        phase: data.phase as InsertTask["phase"],
        contractor: data.contractor || undefined,
        subcontractor: data.subcontractor || undefined,
        dependencies: undefined,
      },
      {
        onSuccess: () => {
          toast({
            title: "Activity Created",
            description: "Your new activity has been added successfully",
          });
          form.reset();
          onOpenChange(false);
        },
        onError: () => {
          toast({
            title: "Failed to Create Activity",
            description: "Please check your inputs and try again",
            variant: "destructive",
          });
        },
      }
    );
  };

  // Calculate task duration
  const watchStartDate = form.watch("startDate");
  const watchEndDate = form.watch("endDate");
  
  const getTaskDuration = () => {
    if (watchStartDate && watchEndDate) {
      const start = new Date(watchStartDate);
      const end = new Date(watchEndDate);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    }
    return 0;
  };

  const taskDuration = getTaskDuration();
  const showDuration = watchStartDate && watchEndDate && !form.formState.errors.endDate;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        <div className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-6 pr-16 border-b-2 border-primary">
          <DrawerHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Plus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <DrawerTitle className="text-xl font-semibold">Create New Activity</DrawerTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Add a new activity to your project with detailed planning information
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs">
                {projectName || `Project #${projectId}`}
              </Badge>
            </div>
          </DrawerHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-20">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-6">
              {/* Basic Information Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-blue-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
                </div>

                <div className="space-y-3">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          Activity Name
                          <span className="text-red-500">*</span>
                          <Info className="h-3 w-3 text-muted-foreground" />
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Install electrical wiring, Complete foundation work"
                            className="mt-1 rounded-full"
                            {...field}
                          />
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
                        <FormLabel className="text-sm font-medium">
                          Description <span className="text-muted-foreground">(Optional)</span>
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Provide additional details about this activity, requirements, or special notes..."
                            className="resize-none h-20 text-sm mt-1"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          This will appear in activity cards and help team members understand the scope
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="contractor"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">
                            Contractor <span className="text-muted-foreground">(Optional)</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g., North River Builders"
                              className="rounded-full"
                              {...field}
                            />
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
                          <FormLabel className="text-sm font-medium">
                            Subcontractor <span className="text-muted-foreground">(Optional)</span>
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="e.g., Brooklyn MEP Co"
                              className="rounded-full"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="phase"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Trade / Phase</FormLabel>
                        <FormControl>
                          <TradeCombobox
                            value={field.value || ""}
                            onValueChange={field.onChange}
                            placeholder="Select or type a trade..."
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          Select from standard trades or type a custom value.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Schedule & Budget Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-green-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Schedule & Budget</h3>
                </div>

                {/* Date Range */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                          Start Date
                          <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            className="rounded-full"
                            value={field.value ? new Date(field.value).toISOString().split("T")[0] : ""}
                            onChange={(e) => {
                              const date = e.target.value ? new Date(e.target.value) : undefined;
                              field.onChange(date);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          End Date
                          <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="date"
                            className="rounded-full"
                            value={field.value ? new Date(field.value).toISOString().split("T")[0] : ""}
                            onChange={(e) => {
                              const date = e.target.value ? new Date(e.target.value) : undefined;
                              field.onChange(date);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Duration Display */}
                {showDuration && (
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                      <Clock className="h-4 w-4" />
                      <span className="text-sm font-medium">
                        Duration: {taskDuration} day{taskDuration !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                )}

                {/* Budget Section */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="estimatedCost"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <DollarSign className="h-4 w-4 text-muted-foreground" />
                          Estimated Budget
                          <span className="text-red-500">*</span>
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-sm">
                              $
                            </span>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="pl-8 rounded-full"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2">
                    <FormLabel className="text-sm font-medium flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      Actual Cost
                    </FormLabel>
                    <div className="h-10 px-3 text-sm text-muted-foreground bg-muted/50 rounded-md border flex items-center">
                      Starts at $0.00
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Track actual spending as the activity progresses
                    </p>
                  </div>
                </div>
              </div>

              {/* Status & Progress Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-purple-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Status & Progress</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Initial Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-10 rounded-full">
                              <SelectValue placeholder="Select initial status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="scheduled">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                                Scheduled
                              </div>
                            </SelectItem>
                            <SelectItem value="active">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                Active
                              </div>
                            </SelectItem>
                            <SelectItem value="at-risk">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                                At Risk
                              </div>
                            </SelectItem>
                            <SelectItem value="complete">
                              <div className="flex items-center gap-2">
                                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                                Complete
                              </div>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription className="text-xs">
                          You can update this later as work progresses
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2">
                    <FormLabel className="text-sm font-medium">Progress</FormLabel>
                    <div className="h-10 px-3 text-sm text-muted-foreground bg-muted/50 rounded-md border flex items-center justify-between">
                      <span>Starts at 0%</span>
                      <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Update progress percentage as the activity is completed
                    </p>
                  </div>
                </div>
              </div>
            </form>
          </Form>
        </div>

        {/* Sticky Footer with Actions */}
        <div className="sticky bottom-0 bg-background border-t pt-4 pb-6 px-6 mt-auto">
          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset();
                onOpenChange(false);
              }}
              disabled={createTaskMutation.isPending}
              className="px-6 rounded-full"
            >
              Cancel
            </Button>
            <Button
              onClick={form.handleSubmit(onSubmit)}
              disabled={createTaskMutation.isPending}
              className="px-6 rounded-full bg-primary hover:bg-primary/90"
            >
              {createTaskMutation.isPending ? "Creating..." : "Create Activity"}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
