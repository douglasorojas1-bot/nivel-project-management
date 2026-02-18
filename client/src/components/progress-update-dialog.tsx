import React, { useState } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useUpdateTaskProgress, useCreateProgressUpdate } from "@/lib/server-data";
import { Task } from "@shared/schema";
import { Percent, DollarSign, FileText, TrendingUp, AlertCircle, Info } from "lucide-react";

interface ProgressUpdateDialogProps {
  tasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProgressUpdateDialog({ tasks, open, onOpenChange }: ProgressUpdateDialogProps) {
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [formData, setFormData] = useState({
    progressPercent: '',
    actualCost: '',
    notes: '',
  });
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});

  const selectedTask = tasks.find(t => t.id === parseInt(selectedTaskId));

  // Update form data when task selection changes
  React.useEffect(() => {
    if (selectedTask) {
      setFormData({
        progressPercent: (selectedTask.progressPercent || 0).toString(),
        actualCost: selectedTask.actualCost || "0",
        notes: '',
      });
    }
  }, [selectedTask]);

  const { toast } = useToast();
  
  const updateTaskProgressMutation = useUpdateTaskProgress();
  const createProgressUpdateMutation = useCreateProgressUpdate();

  const validateForm = () => {
    const errors: {[key: string]: string} = {};
    
    if (!selectedTaskId) {
      errors.task = 'Please select an activity';
    }
    
    if (!formData.progressPercent) {
      errors.progressPercent = 'Progress percentage is required';
    } else {
      const progress = parseFloat(formData.progressPercent);
      if (progress < 0 || progress > 100) {
        errors.progressPercent = 'Progress must be between 0 and 100';
      }
    }

    const parsedActual = parseFloat(formData.actualCost);
    if (!formData.actualCost || !Number.isFinite(parsedActual) || parsedActual < 0) {
      errors.actualCost = 'Actual cost update is required';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors before updating progress",
        variant: "destructive",
      });
      return;
    }

    if (selectedTask) {
      const taskId = selectedTask.id;
      const progress = parseInt(formData.progressPercent);
      const nextActualCost = parseFloat(formData.actualCost);
      const previousActualCost = parseFloat(selectedTask.actualCost || "0");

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
          description: "You cannot change progress without affecting Actual Cost.",
          variant: "destructive",
        });
        return;
      }
      
      updateTaskProgressMutation.mutate({ taskId, progressPercent: progress, actualCost: nextActualCost, projectId: selectedTask.projectId }, {
        onSuccess: () => {
          createProgressUpdateMutation.mutate({
            taskId,
            projectId: selectedTask.projectId,
            progressPercent: progress,
            actualCost: nextActualCost,
            notes: formData.notes || undefined
          });
          
          toast({
            title: "Progress Updated",
            description: "Activity progress has been updated successfully",
            variant: "success",
          });
          
          setFormData({
            progressPercent: '',
            actualCost: '',
            notes: '',
          });
          setSelectedTaskId('');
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
        }
      });
    }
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

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        <div className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-6 pr-16 border-b-2 border-orange-500">
          <DrawerHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                  <TrendingUp className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                  <DrawerTitle className="text-xl font-semibold">Update Progress</DrawerTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Update activity progress and actual cost information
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
              <div className="h-1 w-8 bg-orange-500 rounded"></div>
              <h3 className="text-sm font-semibold text-foreground">Activity Selection</h3>
            </div>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="taskSelection" className="text-sm font-medium flex items-center gap-2">
                    Select Activity
                    <span className="text-red-500">*</span>
                    <Info className="h-3 w-3 text-muted-foreground" />
                  </Label>
                  <Select value={selectedTaskId} onValueChange={(value) => {
                    setSelectedTaskId(value);
                    if (validationErrors.task) {
                      setValidationErrors(prev => ({ ...prev, task: '' }));
                    }
                  }}>
                    <SelectTrigger className={`mt-1 h-10 rounded-full ${validationErrors.task ? 'border-red-500' : ''}`}>
                      <SelectValue placeholder="Choose an activity to update progress" />
                    </SelectTrigger>
                    <SelectContent>
                      {tasks.map((task) => (
                        <SelectItem key={task.id} value={task.id.toString()}>
                          <div className="flex items-center justify-between w-full gap-4">
                            <span className="flex-1 truncate">{task.name}</span>
                            <Badge variant="secondary" className="text-xs flex-shrink-0">
                              {task.progressPercent || 0}%
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {validationErrors.task && (
                    <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                      <AlertCircle className="h-3 w-3" />
                      {validationErrors.task}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground mt-1">
                    Select the activity you want to update
                  </div>
                </div>
              </div>
            </div>

            {/* Progress Information Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-orange-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Progress Information</h3>
              </div>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="progressPercent" className="text-sm font-medium flex items-center gap-2">
                    <Percent className="w-4 h-4" />
                    Progress Percentage
                    <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="progressPercent"
                      type="number"
                      min="0"
                      max="100"
                      value={formData.progressPercent}
                      onChange={(e) => handleInputChange('progressPercent', e.target.value)}
                      placeholder="0-100"
                      className={`mt-1 pr-8 rounded-full ${validationErrors.progressPercent ? 'border-red-500' : ''}`}
                    />
                    <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-sm">%</span>
                  </div>
                  {validationErrors.progressPercent && (
                    <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                      <AlertCircle className="h-3 w-3" />
                      {validationErrors.progressPercent}
                    </div>
                  )}
                  {formData.progressPercent && !validationErrors.progressPercent && (
                    <div className="text-sm text-muted-foreground mt-1">
                      Activity will be {formData.progressPercent}% complete
                    </div>
                  )}
                </div>

                <div>
                  <Label htmlFor="actualCost" className="text-sm font-medium flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    Actual Cost to Date
                    <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id="actualCost"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.actualCost}
                      onChange={(e) => handleInputChange('actualCost', e.target.value)}
                      placeholder="0.00"
                      className="mt-1 pl-8 rounded-full"
                    />
                    <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  </div>
                  {formData.actualCost && (
                    <div className="text-sm text-muted-foreground mt-1">
                      Cost: {formatCurrency(formData.actualCost)}
                    </div>
                  )}
                  {validationErrors.actualCost && (
                    <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                      <AlertCircle className="h-3 w-3" />
                      {validationErrors.actualCost}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Notes Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-orange-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Notes & Comments</h3>
              </div>
              
              <div className="space-y-3">
                <div>
                  <Label htmlFor="notes" className="text-sm font-medium flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Progress Notes
                    <span className="text-muted-foreground">(Optional)</span>
                  </Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => handleInputChange('notes', e.target.value)}
                    placeholder="Add any notes about the progress update, milestones reached, or issues encountered..."
                    rows={3}
                    className="resize-none mt-1"
                  />
                  <div className="text-xs text-muted-foreground mt-1">
                    This will be recorded in the activity's progress history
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
                setFormData({ progressPercent: '', actualCost: '', notes: '' });
                setSelectedTaskId('');
                setValidationErrors({});
                onOpenChange(false);
              }}
              disabled={updateTaskProgressMutation.isPending}
              className="px-6 rounded-full"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={updateTaskProgressMutation.isPending}
              className="px-6 rounded-full bg-orange-600 hover:bg-orange-700 dark:bg-orange-600 dark:hover:bg-orange-700"
            >
              {updateTaskProgressMutation.isPending ? "Updating..." : "Update Progress"}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
