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

interface ProgressUpdateDialogProps {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProgressUpdateDialog({ task, open, onOpenChange }: ProgressUpdateDialogProps) {
  const [formData, setFormData] = useState({
    progressPercent: (task.progressPercent || 0).toString(),
    actualCost: task.actualCost || "0",
    notes: '',
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateProgressMutation = useMutation({
    mutationFn: async (updateData: any) => {
      const response = await apiRequest(
        'POST',
        `/api/tasks/${task.id}/progress`,
        updateData
      );
      return response.json();
    },
    onSuccess: () => {
      // Invalidate all project-related queries to ensure complete synchronization
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${task.projectId}/dashboard`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${task.projectId}/tasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}`] });
      
      // Force refetch for immediate updates
      queryClient.refetchQueries({ queryKey: [`/api/projects/${task.projectId}/dashboard`] });
      
      toast({
        title: "Success",
        description: "Progress updated successfully",
      });
      setFormData({
        progressPercent: '',
        actualCost: '',
        notes: '',
      });
      onOpenChange(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to update progress",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.progressPercent) {
      toast({
        title: "Validation Error",
        description: "Please enter progress percentage",
        variant: "destructive",
      });
      return;
    }

    updateProgressMutation.mutate({
      progressPercent: parseInt(formData.progressPercent),
      actualCost: formData.actualCost || null,
      notes: formData.notes || null,
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Update Progress: {task.name}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="progressPercent">Progress Percentage *</Label>
            <Input
              id="progressPercent"
              type="number"
              min="0"
              max="100"
              value={formData.progressPercent}
              onChange={(e) => handleInputChange('progressPercent', e.target.value)}
              placeholder="0-100"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="actualCost">Actual Cost to Date</Label>
            <Input
              id="actualCost"
              type="number"
              min="0"
              step="0.01"
              value={formData.actualCost}
              onChange={(e) => handleInputChange('actualCost', e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => handleInputChange('notes', e.target.value)}
              placeholder="Add any notes about the progress..."
              rows={3}
            />
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              disabled={updateProgressMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={updateProgressMutation.isPending}
            >
              {updateProgressMutation.isPending ? "Updating..." : "Update Progress"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}