import React, { useState } from "react";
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
import { useUpdateTaskProgress, useUpdateTaskCost, useCreateProgressUpdate } from "@/lib/server-data";
import { Task } from "@shared/schema";
import { Calendar, Percent, DollarSign, FileText, TrendingUp, CheckSquare } from "lucide-react";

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
  
  // Modern Server Cache Architecture mutations
  const updateTaskProgressMutation = useUpdateTaskProgress();
  const updateTaskCostMutation = useUpdateTaskCost();
  const createProgressUpdateMutation = useCreateProgressUpdate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedTaskId) {
      toast({
        title: "Validation Error",
        description: "Please select a task",
        variant: "destructive",
      });
      return;
    }
    
    if (!formData.progressPercent) {
      toast({
        title: "Validation Error",
        description: "Please enter progress percentage",
        variant: "destructive",
      });
      return;
    }

    // Update task progress
    if (selectedTask) {
      const taskId = selectedTask.id;
      const progress = parseInt(formData.progressPercent);
      
      // Update progress
      updateTaskProgressMutation.mutate({ taskId, progress }, {
        onSuccess: () => {
          // Update cost if provided
          if (formData.actualCost) {
            const actualCost = parseFloat(formData.actualCost);
            updateTaskCostMutation.mutate({ taskId, actualCost });
          }
          
          // Create progress update record if notes provided
          if (formData.notes) {
            createProgressUpdateMutation.mutate({
              taskId,
              updateType: 'progress',
              notes: formData.notes,
              metadata: JSON.stringify({
                progressPercent: progress,
                actualCost: formData.actualCost || null
              })
            });
          }
          
          toast({
            title: "Success",
            description: "Progress updated successfully",
          });
          
          // Reset form
          setFormData({
            progressPercent: '',
            actualCost: '',
            notes: '',
          });
          setSelectedTaskId('');
          onOpenChange(false);
        },
        onError: (error) => {
          toast({
            title: "Error",
            description: "Failed to update progress",
            variant: "destructive",
          });
        }
      });
    }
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
        <div className="bg-gradient-to-r from-orange-50 to-yellow-50 dark:from-orange-900/20 dark:to-yellow-900/20 rounded-lg p-6 mb-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
                <Calendar className="w-5 h-5 text-white" />
              </div>
              <div>
                <span>Update Progress</span>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className="bg-orange-100 text-orange-800 text-xs">Progress Tracking</Badge>
                  <span className="text-sm text-muted-foreground">
                    {selectedTask ? selectedTask.name : 'Select a task'}
                  </span>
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
                <CheckSquare className="w-4 h-4" />
                Task Selection
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="taskSelection" className="text-sm font-medium">Select Task *</Label>
                <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a task to update progress" />
                  </SelectTrigger>
                  <SelectContent>
                    {tasks.map((task) => (
                      <SelectItem key={task.id} value={task.id.toString()}>
                        <div className="flex items-center justify-between w-full">
                          <span>{task.name}</span>
                          <Badge variant="secondary" className="ml-2 text-xs">
                            {task.progressPercent || 0}%
                          </Badge>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Progress Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Progress Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="progressPercent" className="text-sm font-medium flex items-center gap-2">
                  <Percent className="w-4 h-4" />
                  Progress Percentage *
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
                    required
                    className="pr-8"
                  />
                  <span className="absolute right-2 top-1/2 transform -translate-y-1/2 text-muted-foreground">%</span>
                </div>
                {formData.progressPercent && (
                  <div className="text-sm text-muted-foreground">
                    Progress: {formData.progressPercent}% complete
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="actualCost" className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  Actual Cost to Date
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
                    className="pl-8"
                  />
                  <DollarSign className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                </div>
                {formData.actualCost && (
                  <div className="text-sm text-muted-foreground">
                    Cost: {formatCurrency(formData.actualCost)}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Notes Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Notes & Comments
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes" className="text-sm font-medium flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Progress Notes
                </Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('notes', e.target.value)}
                  placeholder="Add any notes about the progress..."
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
                  disabled={updateTaskProgressMutation.isPending}
                  className="px-6"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateTaskProgressMutation.isPending}
                  className="px-6 bg-orange-600 hover:bg-orange-700"
                >
                  {updateTaskProgressMutation.isPending ? "Updating..." : "Update Progress"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </DialogContent>
    </Dialog>
  );
}