import { useState } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useUpdateTaskCost } from "@/lib/server-data";
import { Task } from "@shared/schema";
import { Receipt, DollarSign, FileText, AlertCircle, Info } from "lucide-react";
import { useProjectStore } from "@/stores/projectStore";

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
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  const { toast } = useToast();
  const updateTaskCostMutation = useUpdateTaskCost();
  const { addAuditLog } = useProjectStore();

  const selectedTask = tasks.find(t => t.id === parseInt(formData.taskId));

  const validateForm = () => {
    const errors: {[key: string]: string} = {};
    
    if (!formData.taskId) {
      errors.taskId = 'Please select an activity';
    }
    
    if (!formData.amount) {
      errors.amount = 'Expense amount is required';
    } else {
      const amount = parseFloat(formData.amount);
      if (amount <= 0) {
        errors.amount = 'Amount must be greater than 0';
      }
    }
    
    if (!formData.description || formData.description.trim() === '') {
      errors.description = 'Expense description is required';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors before logging the expense",
        variant: "destructive",
      });
      return;
    }

    const selectedTask = tasks.find(t => t.id === parseInt(formData.taskId));
    if (!selectedTask) {
      toast({
        title: "Error",
        description: "Activity not found",
        variant: "destructive",
      });
      return;
    }

    const newActualCost = parseFloat(selectedTask.actualCost || "0") + parseFloat(formData.amount);
    
    updateTaskCostMutation.mutate({
      taskId: selectedTask.id,
      actualCost: newActualCost,
      description: formData.description,
      projectId: selectedTask.projectId,
    }, {
      onSuccess: () => {
        // Add audit log
        addAuditLog({
          date: new Date().toLocaleDateString(),
          userInitials: 'PM',
          userName: 'Project Manager',
          userRole: 'Manager',
          action: 'expense_logged',
          change: `Logged expense of $${parseFloat(formData.amount).toLocaleString()} - ${formData.description || 'No description'}`,
          targetType: 'task',
          targetId: selectedTask.id.toString(),
          targetName: selectedTask.name,
          isAnomaly: false
        });

        toast({
          title: "Expense Logged",
          description: `Successfully logged $${parseFloat(formData.amount).toLocaleString()} to ${selectedTask.name}`,
          variant: "success",
        });
        
        setFormData({
          taskId: '',
          amount: '',
          description: '',
        });
        setValidationErrors({});
        onOpenChange(false);
      },
      onError: (error) => {
        const message = error instanceof Error ? error.message : "Please try again";
        toast({
          title: "Update Failed",
          description: `Update Failed: ${message}`,
          variant: "destructive",
        });
      },
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (validationErrors[field]) {
      setValidationErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(parseFloat(amount) || 0);
  };

  const getNewTotal = () => {
    if (selectedTask && formData.amount) {
      const currentCost = parseFloat(selectedTask.actualCost || "0");
      const expenseAmount = parseFloat(formData.amount);
      return currentCost + expenseAmount;
    }
    return 0;
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        <div className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-6 pr-16 border-b-2 border-green-500">
          <DrawerHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <Receipt className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <DrawerTitle className="text-xl font-semibold">Log Expense</DrawerTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Record actual costs and expenses for project activities
                  </p>
                </div>
              </div>
              {selectedTask && (
                <Badge variant="outline" className="text-xs">
                  {selectedTask.name}
                </Badge>
              )}
            </div>
          </DrawerHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-20">
          <form onSubmit={handleSubmit} className="space-y-6 pt-6">
            {/* Task Selection Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-green-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Activity Selection</h3>
              </div>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="taskSelection" className="text-sm font-medium flex items-center gap-2">
                    Select Activity
                    <span className="text-red-500">*</span>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </Label>
                  <Select value={formData.taskId} onValueChange={(value) => handleInputChange('taskId', value)}>
                    <SelectTrigger className={`mt-1 h-10 rounded-full ${validationErrors.taskId ? 'border-red-500' : ''}`}>
                      <SelectValue placeholder="Choose an activity to log expense" />
                    </SelectTrigger>
                    <SelectContent>
                      {tasks.map((task) => (
                        <SelectItem key={task.id} value={task.id.toString()}>
                          <div className="flex items-center justify-between w-full gap-4">
                            <span className="flex-1 truncate">{task.name}</span>
                            <Badge variant="secondary" className="text-xs flex-shrink-0">
                              {formatCurrency(task.actualCost || "0")}
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {validationErrors.taskId && (
                    <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                      <AlertCircle className="h-3 w-3" />
                      {validationErrors.taskId}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Select the activity for which you want to log an expense
                  </div>
                </div>
              </div>
            </div>

            {/* Expense Information Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-green-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Expense Information</h3>
              </div>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="amount" className="text-sm font-medium flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    Expense Amount
                    <span className="text-red-500">*</span>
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
                      className={`mt-1 pl-8 rounded-full ${validationErrors.amount ? 'border-red-500' : ''}`}
                    />
                    <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  </div>
                  {validationErrors.amount && (
                    <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                      <AlertCircle className="h-3 w-3" />
                      {validationErrors.amount}
                    </div>
                  )}
                  {formData.amount && !validationErrors.amount && (
                    <div className="text-sm text-muted-foreground mt-1">
                      Expense: {formatCurrency(formData.amount)}
                    </div>
                  )}
                </div>

                {selectedTask && formData.amount && (
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Current Cost:</span>
                      <span className="font-medium">{formatCurrency(selectedTask.actualCost || "0")}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm mt-1">
                      <span className="text-muted-foreground">New Expense:</span>
                      <span className="font-medium text-green-600">+ {formatCurrency(formData.amount)}</span>
                    </div>
                    <div className="h-px bg-blue-200 dark:bg-blue-800 my-2"></div>
                    <div className="flex items-center justify-between text-sm font-semibold">
                      <span>New Total:</span>
                      <span className="text-blue-600 dark:text-blue-400">{formatCurrency(getNewTotal().toString())}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Description Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-green-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Expense Details</h3>
              </div>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="description" className="text-sm font-medium flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Description
                    <span className="text-red-500">*</span>
                  </Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Add details about this expense (e.g., materials, labor, equipment rental)..."
                    rows={3}
                    className={`resize-none mt-1 ${validationErrors.description ? 'border-red-500' : ''}`}
                  />
                  {validationErrors.description && (
                    <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                      <AlertCircle className="h-3 w-3" />
                      {validationErrors.description}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Provide context for this expense to help with budget tracking
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Sticky Footer with Actions */}
        <div className="sticky bottom-0 bg-background border-t pt-4 pb-6 px-6 mt-auto">
          <div className="flex justify-end space-x-3">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => {
                setFormData({ taskId: '', amount: '', description: '' });
                setValidationErrors({});
                onOpenChange(false);
              }}
              disabled={updateTaskCostMutation.isPending}
              className="px-6 rounded-full"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={updateTaskCostMutation.isPending}
              className="px-6 rounded-full bg-green-600 hover:bg-green-700 dark:bg-green-600 dark:hover:bg-green-700"
            >
              {updateTaskCostMutation.isPending ? "Logging..." : "Log Expense"}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
