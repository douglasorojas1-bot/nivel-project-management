import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CalendarIcon, Clock, DollarSign, TrendingUp, Plus, X, Info, AlertCircle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useCreateTask } from "@/lib/server-data";
import { InsertTask } from "@shared/schema";

const PHASE_OPTIONS = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"];

interface AddTaskDialogProps {
  projectId: number;
  projectName?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddTaskDialog({ projectId, projectName, open, onOpenChange }: AddTaskDialogProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startDate: '',
    endDate: '',
    estimatedCost: '',
    status: 'scheduled',
    contractor: '',
    subcontractor: '',
    phase: 'Other',
  });

  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});
  const { toast } = useToast();
  const createTaskMutation = useCreateTask();

  // Form validation
  const validateForm = () => {
    const errors: {[key: string]: string} = {};
    
    if (!formData.name.trim()) {
      errors.name = 'Task name is required';
    }
    
    if (!formData.startDate) {
      errors.startDate = 'Start date is required';
    }
    
    if (!formData.endDate) {
      errors.endDate = 'End date is required';
    }
    
    if (formData.startDate && formData.endDate && new Date(formData.startDate) >= new Date(formData.endDate)) {
      errors.endDate = 'End date must be after start date';
    }
    
    if (!formData.estimatedCost || parseFloat(formData.estimatedCost) <= 0) {
      errors.estimatedCost = 'Budget must be greater than 0';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors before creating the task",
        variant: "destructive",
      });
      return;
    }
    
    createTaskMutation.mutate({
      projectId,
      name: formData.name.trim(),
      description: formData.description.trim() || undefined,
      startDate: new Date(formData.startDate),
      endDate: new Date(formData.endDate),
      estimatedCost: formData.estimatedCost,
      actualCost: "0",
      progressPercent: 0,
      status: formData.status as InsertTask['status'],
      phase: formData.phase as InsertTask['phase'],
      contractor: formData.contractor || undefined,
      subcontractor: formData.subcontractor || undefined,
      dependencies: undefined
    }, {
      onSuccess: () => {
        toast({
          title: "Task Created",
          description: "Your new task has been added successfully",
        });
        setFormData({
          name: '',
          description: '',
          startDate: '',
          endDate: '',
          estimatedCost: '',
          status: 'scheduled',
          contractor: '',
          subcontractor: '',
          phase: 'Other',
        });
        setValidationErrors({});
        onOpenChange(false);
      },
      onError: (error) => {
        toast({
          title: "Failed to Create Task",
          description: "Please check your inputs and try again",
          variant: "destructive",
        });
      },
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear validation error when user starts typing
    if (validationErrors[field]) {
      setValidationErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Calculate task duration
  const getTaskDuration = () => {
    if (formData.startDate && formData.endDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    }
    return 0;
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        <div className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-6 pr-16" style={{borderBottom: '2px solid #3b82f6'}}>
          <DrawerHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Plus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <DrawerTitle className="text-xl font-semibold">Create New Task</DrawerTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Add a new task to your project with detailed planning information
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
            <form onSubmit={handleSubmit} className="space-y-6 pt-6">
              {/* Basic Information Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-blue-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
                </div>
            
            <div className="space-y-3">
              <div>
                <Label htmlFor="name" className="text-sm font-medium flex items-center gap-2">
                  Task Name 
                  <span className="text-red-500">*</span>
                  <Info className="h-3 w-3 text-muted-foreground" />
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="e.g., Install electrical wiring, Complete foundation work"
                  className={`mt-1 rounded-full ${validationErrors.name ? 'border-red-500 focus:border-red-500' : ''}`}
                />
                {validationErrors.name && (
                  <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {validationErrors.name}
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="description" className="text-sm font-medium">
                  Description <span className="text-muted-foreground">(Optional)</span>
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Provide additional details about this task, requirements, or special notes..."
                  className="resize-none h-20 text-sm mt-1"
                />
                <div className="text-xs text-muted-foreground mt-1">
                  This will appear in task cards and help team members understand the scope
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Contractor <span className="text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    value={formData.contractor}
                    onChange={(e) => handleInputChange('contractor', e.target.value)}
                    placeholder="e.g., North River Builders"
                    className="rounded-full"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-sm font-medium">
                    Subcontractor <span className="text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    value={formData.subcontractor}
                    onChange={(e) => handleInputChange('subcontractor', e.target.value)}
                    placeholder="e.g., Brooklyn MEP Co"
                    className="rounded-full"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Trade / Phase</Label>
                <Select value={formData.phase} onValueChange={(value) => handleInputChange('phase', value)}>
                  <SelectTrigger className="h-10 rounded-full">
                    <SelectValue placeholder="Select a trade" />
                  </SelectTrigger>
                  <SelectContent>
                    {PHASE_OPTIONS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground">
                  Used for SPI/CPI accountability by trade.
                </div>
              </div>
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
              <div className="space-y-2">
                <Label htmlFor="startDate" className="text-sm font-medium flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  Start Date 
                  <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => handleInputChange('startDate', e.target.value)}
                  className={`rounded-full ${validationErrors.startDate ? 'border-red-500' : ''}`}
                />
                {validationErrors.startDate && (
                  <div className="flex items-center gap-1 text-sm text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {validationErrors.startDate}
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="endDate" className="text-sm font-medium flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  End Date 
                  <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => handleInputChange('endDate', e.target.value)}
                  className={`rounded-full ${validationErrors.endDate ? 'border-red-500' : ''}`}
                />
                {validationErrors.endDate && (
                  <div className="flex items-center gap-1 text-sm text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {validationErrors.endDate}
                  </div>
                )}
              </div>
            </div>
            
            {/* Duration Display */}
            {formData.startDate && formData.endDate && !validationErrors.endDate && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                  <Clock className="h-4 w-4" />
                  <span className="text-sm font-medium">
                    Duration: {getTaskDuration()} day{getTaskDuration() !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            )}
            
            {/* Budget Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="estimatedCost" className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                  Estimated Budget 
                  <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-sm">$</span>
                  <Input
                    id="estimatedCost"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.estimatedCost}
                    onChange={(e) => handleInputChange('estimatedCost', e.target.value)}
                    placeholder="0.00"
                    className={`pl-8 rounded-full ${validationErrors.estimatedCost ? 'border-red-500' : ''}`}
                  />
                </div>
                {validationErrors.estimatedCost && (
                  <div className="flex items-center gap-1 text-sm text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {validationErrors.estimatedCost}
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label className="text-sm font-medium flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  Actual Cost
                </Label>
                <div className="h-10 px-3 text-sm text-muted-foreground bg-muted/50 rounded-md border flex items-center">
                  Starts at $0.00
                </div>
                <div className="text-xs text-muted-foreground">
                  Track actual spending as the task progresses
                </div>
              </div>
            </div>
          </div>

          {/* Status & Progress Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-1 w-8 bg-purple-500 rounded"></div>
              <h3 className="text-sm font-semibold text-foreground">Status & Progress</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="status" className="text-sm font-medium">Initial Status</Label>
                <Select value={formData.status} onValueChange={(value) => handleInputChange('status', value)}>
                  <SelectTrigger className="h-10 rounded-full">
                    <SelectValue placeholder="Select initial status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="scheduled">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                        Scheduled
                      </div>
                    </SelectItem>
                    <SelectItem value="active">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                        Active
                      </div>
                    </SelectItem>
                    <SelectItem value="at-risk">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                        At Risk
                      </div>
                    </SelectItem>
                    <SelectItem value="complete">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        Complete
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground">
                  You can update this later as work progresses
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-sm font-medium">Progress</Label>
                <div className="h-10 px-3 text-sm text-muted-foreground bg-muted/50 rounded-md border flex items-center justify-between">
                  <span>Starts at 0%</span>
                  <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                </div>
                <div className="text-xs text-muted-foreground">
                  Update progress percentage as the task is completed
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
                setFormData({
                  name: '',
                  description: '',
                  startDate: '',
                  endDate: '',
                  estimatedCost: '',
                  status: 'scheduled',
                  contractor: '',
                  subcontractor: '',
                  phase: 'Other',
                });
                setValidationErrors({});
                onOpenChange(false);
              }}
              disabled={createTaskMutation.isPending}
              className="px-6 rounded-full"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createTaskMutation.isPending}
              className="px-6 rounded-full"
              style={{backgroundColor: '#1e3a8a', color: 'white'}}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#1e40af'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#1e3a8a'}
            >
              {createTaskMutation.isPending ? "Creating..." : "Create Task"}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
