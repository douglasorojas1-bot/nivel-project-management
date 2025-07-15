import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarIcon, Clock, DollarSign, TrendingUp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { synchronizeAllComponents } from "@/lib/synchronization";
import { dashboardState } from "@/lib/dashboard-state";
import { useProjectStore } from "@/stores/projectStore";
import { InsertTask } from "@shared/schema";

interface AddTaskDialogProps {
  projectId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddTaskDialog({ projectId, open, onOpenChange }: AddTaskDialogProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startDate: '',
    endDate: '',
    estimatedCost: '',
    status: 'scheduled',
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { setTasks } = useProjectStore();

  const createTaskMutation = useMutation({
    mutationFn: async (taskData: Omit<InsertTask, 'projectId'>) => {
      const response = await apiRequest(
        'POST',
        `/api/projects/${projectId}/tasks`,
        taskData
      );
      return response.json();
    },
    onSuccess: (data) => {
      // SINGLE SOURCE OF TRUTH: Update centralized state management
      // Note: We'll need to refetch tasks to get the complete updated list
      // This triggers a refresh of the centralized state
      dashboardState.forceRefresh();
      
      // COMPLETE SYNCHRONIZATION: Ensure ALL components across the entire system update
      synchronizeAllComponents(queryClient, projectId, data.id);
      
      toast({
        title: "Success",
        description: "Task created successfully - Single Source of Truth updated",
      });
      setFormData({
        name: '',
        description: '',
        startDate: '',
        endDate: '',
        estimatedCost: '',
        status: 'scheduled',
      });
      onOpenChange(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create task",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.startDate || !formData.endDate || !formData.estimatedCost) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    createTaskMutation.mutate({
      name: formData.name,
      description: formData.description || null,
      startDate: formData.startDate,
      endDate: formData.endDate,
      estimatedCost: parseFloat(formData.estimatedCost),
      actualCost: 0,
      progressPercent: 0,
      status: formData.status,
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Add New Task</DialogTitle>
          <DialogDescription>
            Create a new task with detailed information. All fields will be displayed in the task cards.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Task Header */}
          <div>
            <Label htmlFor="name" className="text-base font-semibold">Task Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Enter task name"
              className="text-base"
              required
            />
          </div>

          <div>
            <Label htmlFor="description" className="text-sm font-medium">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="Enter task description"
              className="resize-none h-16 text-sm"
            />
          </div>

          {/* Compact 4-column info grid matching task cards */}
          <div className="grid grid-cols-4 gap-3">
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-gray-500 mb-2">
                <CalendarIcon className="h-3 w-3" />
                <Label htmlFor="startDate" className="text-xs font-medium m-0">Start Date *</Label>
              </div>
              <Input
                id="startDate"
                type="date"
                value={formData.startDate}
                onChange={(e) => handleInputChange('startDate', e.target.value)}
                className="h-8 text-xs font-semibold"
                required
              />
            </div>
            
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-gray-500 mb-2">
                <Clock className="h-3 w-3" />
                <Label htmlFor="endDate" className="text-xs font-medium m-0">End Date *</Label>
              </div>
              <Input
                id="endDate"
                type="date"
                value={formData.endDate}
                onChange={(e) => handleInputChange('endDate', e.target.value)}
                className="h-8 text-xs font-semibold"
                required
              />
            </div>
            
            <div className="bg-blue-50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-blue-600 mb-2">
                <DollarSign className="h-3 w-3" />
                <Label htmlFor="estimatedCost" className="text-xs font-medium m-0">Budget *</Label>
              </div>
              <Input
                id="estimatedCost"
                type="number"
                min="0"
                step="0.01"
                value={formData.estimatedCost}
                onChange={(e) => handleInputChange('estimatedCost', e.target.value)}
                placeholder="0"
                className="h-8 text-xs font-semibold border-blue-200 focus:border-blue-400"
                required
              />
            </div>
            
            <div className="bg-orange-50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-orange-600 mb-2">
                <TrendingUp className="h-3 w-3" />
                <Label className="text-xs font-medium m-0">Actual Cost</Label>
              </div>
              <div className="h-8 px-2 text-xs font-semibold text-orange-900 bg-orange-100 rounded border flex items-center">
                $0 (starts at 0)
              </div>
            </div>
          </div>

          {/* Progress and Status Section */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-50 rounded-lg p-3">
              <Label className="text-sm font-medium text-gray-700 mb-2 block">Progress</Label>
              <div className="h-8 px-2 text-sm font-semibold text-gray-900 bg-gray-100 rounded border flex items-center">
                0% (starts at 0%)
              </div>
            </div>
            
            <div>
              <Label htmlFor="status" className="text-sm font-medium">Status</Label>
              <Select value={formData.status} onValueChange={(value) => handleInputChange('status', value)}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="at-risk">At Risk</SelectItem>
                  <SelectItem value="complete">Complete</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              disabled={createTaskMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={createTaskMutation.isPending}
            >
              {createTaskMutation.isPending ? "Creating..." : "Create Task"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
