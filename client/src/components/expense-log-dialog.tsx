import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { synchronizeAllComponents } from "@/lib/synchronization";
import { dashboardState } from "@/lib/dashboard-state";
import { useProjectStore } from "@/stores/projectStore";
import { testSingleSourceOfTruth } from "@/lib/synchronization-test";
import { Task } from "@shared/schema";
import { Receipt, DollarSign, FileText, TrendingUp } from "lucide-react";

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
  const { updateTaskCost } = useProjectStore();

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
      // TEST BEFORE UPDATE
      console.log("🧪 TESTING BEFORE EXPENSE LOG");
      testSingleSourceOfTruth();
      
      // SINGLE SOURCE OF TRUTH: Update centralized state management
      const newActualCost = parseFloat(data.actualCost || "0");
      
      // Update Zustand store (optimistic update)
      updateTaskCost(data.id, newActualCost);
      
      // Update dashboard state
      dashboardState.updateTask(data.id, { actualCost: data.actualCost });
      dashboardState.forceRefresh();
      
      // TEST AFTER UPDATE
      console.log("🧪 TESTING AFTER EXPENSE LOG");
      testSingleSourceOfTruth();
      
      // COMPLETE SYNCHRONIZATION: Ensure ALL components across the entire system update
      synchronizeAllComponents(queryClient, data.projectId, data.id);
      
      toast({
        title: "Success",
        description: "Expense logged successfully - Single Source of Truth updated",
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

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(parseFloat(amount) || 0);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        {/* Header Section */}
        <div className="bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 rounded-lg p-6 mb-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                <Receipt className="w-5 h-5 text-white" />
              </div>
              <div>
                <span>Log Expense</span>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className="bg-green-100 text-green-800 text-xs">Cost Tracking</Badge>
                  <span className="text-sm text-muted-foreground">Financial Management</span>
                </div>
              </div>
            </DialogTitle>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Task Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Task Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="taskId" className="text-sm font-medium">Select Task *</Label>
                <Select value={formData.taskId} onValueChange={(value) => handleInputChange('taskId', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a task to log expense against" />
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
            </CardContent>
          </Card>

          {/* Expense Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="w-4 h-4" />
                Expense Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="amount" className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  Amount *
                </Label>
                <div className="relative">
                  <Input
                    id="amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => handleInputChange('amount', e.target.value)}
                    placeholder="0.00"
                    required
                    className="pl-8"
                  />
                  <DollarSign className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                </div>
                {formData.amount && (
                  <div className="text-sm text-muted-foreground">
                    Amount: {formatCurrency(formData.amount)}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-medium flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Description
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="What was this expense for?"
                  rows={3}
                  className="resize-none"
                />
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex justify-end space-x-3">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                  disabled={logExpenseMutation.isPending}
                  className="px-6"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={logExpenseMutation.isPending}
                  className="px-6 bg-green-600 hover:bg-green-700"
                >
                  {logExpenseMutation.isPending ? "Logging..." : "Log Expense"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </DialogContent>
    </Dialog>
  );
}