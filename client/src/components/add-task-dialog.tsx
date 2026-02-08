import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { CalendarIcon, Clock, DollarSign, TrendingUp, Plus, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useCreateTask } from "@/lib/server-data";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { taskBaseSchema, InsertTask } from "@shared/schema";
import { PredecessorSelect } from "@/components/ui/predecessor-select";

// Create a specific schema for the add task form
const addTaskFormSchema = taskBaseSchema
  .omit({
  actualCost: true,
  progressPercent: true,
  baselineStartDate: true,
  baselineEndDate: true,
  statusOverride: true,
  status: true,
  })
  .refine((data) => {
    if (!data.endDate || !data.startDate) return true;
    return data.endDate >= data.startDate;
  }, {
    message: "End date must be after start date",
    path: ["endDate"],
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
  const { tasks } = useUnifiedProjectData(projectId);
  const mockAssignees = [
    { label: "Unassigned", value: "unassigned" },
    { label: "Project Lead (User #1)", value: "1" },
    { label: "Coordinator (User #2)", value: "2" },
  ];

  const form = useForm<AddTaskFormValues>({
    resolver: zodResolver(addTaskFormSchema),
    defaultValues: {
      projectId,
      name: "",
      description: "",
      startDate: undefined,
      endDate: undefined,
      estimatedCost: "",
      phase: "Other",
      contractor: "",
      subcontractor: "",
      assigneeId: undefined,
      dependencies: "",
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
        phase: "Other",
        contractor: "",
        subcontractor: "",
        assigneeId: undefined,
        dependencies: "",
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
        phase: data.phase as InsertTask["phase"],
        contractor: data.contractor || undefined,
        subcontractor: data.subcontractor || undefined,
        dependencies: data.dependencies || null,
        assigneeId: data.assigneeId ? Number(data.assigneeId) : undefined,
      },
      {
        onSuccess: () => {
          toast({
            title: "Activity Created",
            description: "Your new activity has been added successfully",
            variant: "success",
          });
          form.reset();
          onOpenChange(false);
        },
        onError: (error) => {
          const message = error instanceof Error ? error.message : "Please check your inputs and try again";
          toast({
            title: "Update Failed",
            description: `Update Failed: ${message}`,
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
                            value={field.value ?? ""}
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
                            value={field.value ?? ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="assigneeId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          Assignee <span className="text-muted-foreground">(Optional)</span>
                        </FormLabel>
                        <FormControl>
                          <Select
                            value={field.value ? String(field.value) : "unassigned"}
                            onValueChange={(value) => {
                              if (value === "unassigned") {
                                field.onChange(undefined);
                                return;
                              }
                              field.onChange(Number(value));
                            }}
                          >
                            <SelectTrigger className="rounded-full">
                              <SelectValue placeholder="Select a team member" />
                            </SelectTrigger>
                            <SelectContent>
                              {mockAssignees.map((option) => (
                                <SelectItem key={option.value || "unassigned"} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormDescription className="text-xs">
                          Sample list for now—connect to your user directory when available.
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

                {/* Predecessors (Dependencies) */}
                <FormField
                  control={form.control}
                  name="dependencies"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium flex items-center gap-2">
                        Predecessors
                        <span className="text-muted-foreground">(Optional)</span>
                      </FormLabel>
                      <FormControl>
                        <PredecessorSelect
                          tasks={tasks}
                          currentTaskId={undefined}
                          value={field.value || ""}
                          onValueChange={field.onChange}
                          placeholder="Select predecessor tasks..."
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        Tasks that must finish before this activity can start (Finish-to-Start).
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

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

              {/* Progress Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-purple-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Progress Tracking</h3>
                </div>
                <div className="rounded-2xl border border-dashed border-purple-300/80 bg-purple-50/50 p-4 space-y-2">
                  <p className="text-sm text-foreground font-medium">
                    Activities start at 0% complete. Update progress later from the dashboard or schedule grid.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Status badges update automatically based on progress, dates, and earned-value signals—no manual selection needed.
                  </p>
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
