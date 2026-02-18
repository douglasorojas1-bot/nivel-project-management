import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { CalendarIcon, Clock, DollarSign, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { TradeCombobox } from "@/components/ui/trade-combobox";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { PredecessorSelect } from "@/components/ui/predecessor-select";
import { insertTaskSchema, taskBaseSchema, Task } from "@shared/schema";

interface EditTaskDialogProps {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: number;
}

// Use the base task schema and omit status fields so they remain automated
const editTaskSchema = taskBaseSchema.omit({
  status: true,
  statusOverride: true,
});

type EditTaskFormValues = z.infer<typeof editTaskSchema>;

export function EditTaskDialog({ task, open, onOpenChange, projectId }: EditTaskDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { updateTask, tasks: projectTasks } = useUnifiedProjectData(projectId);

  const form = useForm<EditTaskFormValues, any, EditTaskFormValues>({
    resolver: zodResolver(editTaskSchema),
    defaultValues: {
      projectId: task.projectId,
      name: task.name,
      description: task.description || "",
      startDate: new Date(task.startDate),
      endDate: new Date(task.endDate),
      estimatedCost: task.estimatedCost,
      actualCost: task.actualCost,
      progressPercent: task.progressPercent,
      phase: (task.phase ?? "Other") as EditTaskFormValues["phase"],
      contractor: task.contractor || "",
      subcontractor: task.subcontractor || "",
      dependencies: task.dependencies || "",
    },
  });

  // Update form when task changes
  useEffect(() => {
    if (task) {
      form.reset({
        projectId: task.projectId,
        name: task.name,
        description: task.description || "",
        startDate: new Date(task.startDate),
        endDate: new Date(task.endDate),
        estimatedCost: task.estimatedCost,
        actualCost: task.actualCost,
        progressPercent: task.progressPercent,
        phase: (task.phase ?? "Other") as EditTaskFormValues["phase"],
        contractor: task.contractor || "",
        subcontractor: task.subcontractor || "",
        dependencies: task.dependencies || "",
      });
    }
  }, [task, form]);

  const mutation = useMutation({
    mutationFn: async (taskData: EditTaskFormValues) => {
      try {
        const requestPayload = {
          ...taskData,
          startDate: taskData.startDate.toISOString(),
          endDate: taskData.endDate.toISOString(),
        };
        const response = await apiRequest("PATCH", `/api/tasks/${task.id}`, {
          ...requestPayload,
        });
        return response.json();
      } catch (error) {

        throw error;
      }
    },
    onSuccess: (updatedTask) => {
      // Update Zustand store (optimistic update)
      updateTask(task.id, updatedTask);
      
      // Invalidate React Query cache for complete system sync
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${task.projectId}/dashboard`] });
      queryClient.invalidateQueries({ queryKey: ['projects', task.projectId] });
      queryClient.invalidateQueries({ queryKey: ['tasks', task.projectId] });
      
      toast({
        title: "Activity Updated",
        description: "Activity updated successfully",
      });
      onOpenChange(false);
      form.reset();
    },
    onError: (error) => {

      toast({
        title: "Error",
        description: "Failed to update activity. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: EditTaskFormValues) => {
    const currentProgress = Number(task.progressPercent || 0);
    const nextProgress = Number(data.progressPercent || 0);
    const currentActualCost = parseFloat(String(task.actualCost || "0"));
    const nextActualCost = parseFloat(String(data.actualCost || "0"));
    const progressChanged = Math.abs(nextProgress - currentProgress) > 0.0001;
    const actualCostChanged = Number.isFinite(nextActualCost)
      && Math.abs(nextActualCost - currentActualCost) > 0.005;

    if (progressChanged && !actualCostChanged) {
      toast({
        title: "Actual Cost Required",
        description: "You cannot change progress without affecting Actual Cost.",
        variant: "destructive",
      });
      return;
    }

    mutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Edit Activity</DialogTitle>
          <DialogDescription>
            Update the activity details below. All changes will be reflected across the dashboard.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Task Header */}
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

            {/* Compact 4-column info grid matching task cards */}
            <div className="grid grid-cols-4 gap-3">
              <FormField
                control={form.control}
                name="startDate"
                render={({ field }) => (
                  <FormItem>
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-gray-500 mb-2">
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
                                format(field.value, "MMM dd")
                              ) : (
                                <span>Pick date</span>
                              )}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date < new Date("1900-01-01")
                            }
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
                    <div className="bg-gray-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-gray-500 mb-2">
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
                                format(field.value, "MMM dd")
                              ) : (
                                <span>Pick date</span>
                              )}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value}
                            onSelect={field.onChange}
                            disabled={(date) =>
                              date < new Date("1900-01-01")
                            }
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
                    <div className="bg-blue-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-blue-600 mb-2">
                        <DollarSign className="h-3 w-3" />
                        <FormLabel className="text-xs font-medium m-0">Budget</FormLabel>
                      </div>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="0"
                          className="h-8 text-xs font-semibold border-blue-200 focus:border-blue-400"
                          {...field}
                        />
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
                    <div className="bg-orange-50 rounded-lg p-3">
                      <div className="flex items-center gap-2 text-orange-600 mb-2">
                        <TrendingUp className="h-3 w-3" />
                        <FormLabel className="text-xs font-medium m-0">Actual Cost</FormLabel>
                      </div>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="0"
                          className="h-8 text-xs font-semibold border-orange-200 focus:border-orange-400"
                          {...field}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Trade / Phase Field */}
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
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Predecessors (Dependencies) */}
            <FormField
              control={form.control}
              name="dependencies"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium">Predecessors</FormLabel>
                  <FormControl>
                    <PredecessorSelect
                      tasks={projectTasks}
                      currentTaskId={task.id}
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

            {/* Progress Section */}
            <FormField
              control={form.control}
              name="progressPercent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium">Progress (%)</FormLabel>
                  <FormDescription className="text-xs">
                    Status is auto-classified from progress, dates, and spend; no manual edits needed.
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

            <div className="flex justify-end space-x-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={mutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Updating..." : "Update Activity"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}