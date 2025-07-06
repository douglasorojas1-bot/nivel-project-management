import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Task } from "@shared/schema";

interface ExpenseLogDialogProps {
  tasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ExpenseLogDialog({ tasks, open, onOpenChange }: ExpenseLogDialogProps) {
  const [formData, setFormData] = useState({
    taskId: '',
    amount: '',
    description: '',
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const logExpenseMutation = useMutation({
    mutationFn: async (expenseData: any) => {
      const selectedTask = tasks.find(t => t.id === parseInt(expenseData.taskId));
      if (!selectedTask) throw new Error('Task not found');

      const newActualCost = (parseFloat(selectedTask.actualCost || "0") + parseFloat(expenseData.amount)).toString();
      
      const response = await apiRequest(
        'PATCH',
        `/api/tasks/${expenseData.taskId}`,
        { actualCost: newActualCost }
      );
      return response.json();
    },
    onSuccess: (data) => {
      // Invalidate all project-related queries to ensure complete synchronization
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${data.projectId}/dashboard`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${data.projectId}/tasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${data.id}`] });
      
      // Force refetch for immediate updates
      queryClient.refetchQueries({ queryKey: [`/api/projects/${data.projectId}/dashboard`] });
      
      toast({
        title: "Success",
        description: "Expense logged successfully",
      });
      setFormData({
        taskId: '',
        amount: '',
        description: '',
      });
      onOpenChange(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to log expense",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.taskId || !formData.amount) {
      toast({
        title: "Validation Error",
        description: "Please select a task and enter an amount",
        variant: "destructive",
      });
      return;
    }

    logExpenseMutation.mutate(formData);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Log Expense</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="taskId">Task *</Label>
            <Select value={formData.taskId} onValueChange={(value) => handleInputChange('taskId', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a task" />
              </SelectTrigger>
              <SelectContent>
                {tasks.map((task) => (
                  <SelectItem key={task.id} value={task.id.toString()}>
                    {task.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">Amount *</Label>
            <Input
              id="amount"
              type="number"
              min="0"
              step="0.01"
              value={formData.amount}
              onChange={(e) => handleInputChange('amount', e.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              placeholder="What was this expense for?"
              rows={3}
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              disabled={logExpenseMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={logExpenseMutation.isPending}
            >
              {logExpenseMutation.isPending ? "Logging..." : "Log Expense"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}