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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { insertTaskSchema, Task } from "@shared/schema";

interface EditTaskDialogProps {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: number;
}

const editTaskSchema = z.object({
  name: z.string().min(1, "Task name is required").max(255, "Task name too long"),
  description: z.string().min(1, "Task description is required").max(1000, "Description too long"),
  startDate: z.date().min(new Date(2020, 0, 1), "Start date must be after 2020"),
  endDate: z.date().max(new Date(2030, 11, 31), "End date must be before 2030"),
  estimatedCost: z.string().refine(val => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0 && num <= 1000000;
  }, "Estimated cost must be a positive number up to $1M"),
  actualCost: z.string().refine(val => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0 && num <= 1000000;
  }, "Actual cost must be a positive number up to $1M"),
  progressPercent: z.number().int().min(0).max(100, "Progress must be between 0 and 100"),
  status: z.enum(["scheduled", "active", "complete", "at-risk"]),
  dependencies: z.string().optional(),
}).refine(data => new Date(data.endDate) > new Date(data.startDate), {
  message: "End date must be after start date",
  path: ["endDate"],
});

export function EditTaskDialog({ task, open, onOpenChange, projectId }: EditTaskDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { updateTask } = useUnifiedProjectData(projectId);

  const form = useForm<z.infer<typeof editTaskSchema>>({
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
      status: task.status,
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
        status: task.status,
      });
    }
  }, [task, form]);

  const mutation = useMutation({
    mutationFn: async (taskData: z.infer<typeof editTaskSchema>) => {
      try {
        const response = await apiRequest("PATCH", `/api/tasks/${task.id}`, {
          ...taskData,
          startDate: taskData.startDate.toISOString(),
          endDate: taskData.endDate.toISOString(),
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
        title: "Task Updated",
        description: "Task updated successfully",
      });
      onOpenChange(false);
      form.reset();
    },
    onError: (error) => {

      toast({
        title: "Error",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: z.infer<typeof editTaskSchema>) => {
    mutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Edit Task</DialogTitle>
          <DialogDescription>
            Update the task details below. All changes will be reflected across the dashboard.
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
                {mutation.isPending ? "Updating..." : "Update Task"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}