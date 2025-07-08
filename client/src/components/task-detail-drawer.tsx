import { useState } from "react";
import { Task } from "@shared/schema";
import { 
  Drawer, 
  DrawerContent, 
  DrawerHeader, 
  DrawerTitle,
  DrawerDescription
} from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { 
  Calendar, 
  Clock, 
  DollarSign, 
  Target, 
  Edit, 
  Save,
  MessageSquare,
  TrendingUp,
  AlertCircle,
  CheckCircle2
} from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TaskDetailDrawerProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TaskDetailDrawer({ task, open, onOpenChange }: TaskDetailDrawerProps) {
  const [localProgress, setLocalProgress] = useState(task?.progressPercent || 0);
  const [comment, setComment] = useState("");
  const [isEditingProgress, setIsEditingProgress] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Update local progress when task changes
  useState(() => {
    if (task) {
      setLocalProgress(task.progressPercent || 0);
    }
  }, [task]);

  const progressMutation = useMutation({
    mutationFn: async (data: { taskId: number; progressPercent: number; comment?: string }) => {
      const response = await apiRequest("PATCH", `/api/tasks/${data.taskId}`, {
        progressPercent: data.progressPercent,
        ...(data.comment && { comment: data.comment })
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", task?.projectId, "dashboard"] });
      toast({
        title: "Progress Updated",
        description: "Task progress has been successfully updated",
      });
      setIsEditingProgress(false);
      setComment("");
    },
    onError: (error) => {
      toast({
        title: "Update Failed",
        description: "Failed to update task progress. Please try again.",
        variant: "destructive",
      });
    }
  });

  const handleProgressUpdate = () => {
    if (task) {
      progressMutation.mutate({
        taskId: task.id,
        progressPercent: localProgress,
        comment: comment.trim() || undefined
      });
    }
  };

  const handleProgressSliderChange = (value: number[]) => {
    setLocalProgress(value[0]);
  };

  if (!task) return null;

  const budgetUsed = parseFloat(task.actualCost || '0');
  const budgetAllocated = parseFloat(task.estimatedCost || '0');
  const budgetRemaining = budgetAllocated - budgetUsed;
  const budgetUtilization = budgetAllocated > 0 ? (budgetUsed / budgetAllocated) * 100 : 0;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-500';
      case 'active': return 'bg-blue-500';
      case 'at-risk': return 'bg-yellow-500';
      case 'critical': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'complete': return <CheckCircle2 className="h-4 w-4 text-white" />;
      case 'active': return <Clock className="h-4 w-4 text-white" />;
      case 'at-risk': return <AlertCircle className="h-4 w-4 text-white" />;
      case 'critical': return <AlertCircle className="h-4 w-4 text-white" />;
      default: return <Calendar className="h-4 w-4 text-white" />;
    }
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[90vh] max-w-2xl ml-auto">
        <DrawerHeader className="border-b">
          <DrawerTitle className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${getStatusColor(task.status)}`}>
              {getStatusIcon(task.status)}
            </div>
            <div>
              <div className="text-lg font-semibold">{task.name}</div>
              <div className="text-sm text-gray-600 font-normal">
                Task Details & Progress Management
              </div>
            </div>
          </DrawerTitle>
          <div className="flex items-center gap-4 pt-2">
            <Badge variant={task.status === 'complete' ? 'default' : 'secondary'} className="capitalize">
              {task.status}
            </Badge>
            <div className="flex items-center gap-1 text-sm text-gray-600">
              <Target className="h-3 w-3" />
              <span>{task.progressPercent}% Complete</span>
            </div>
          </div>
        </DrawerHeader>
        
        <div className="px-6 pb-6 space-y-6 overflow-y-auto">
          {/* Task Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Task Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-gray-600 mb-1">Description</div>
                  <div className="text-sm">{task.description}</div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Start Date</div>
                    <div className="text-sm font-medium">{formatDate(task.startDate)}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">End Date</div>
                    <div className="text-sm font-medium">{formatDate(task.endDate)}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Progress Management */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Progress Management
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>Current Progress</span>
                    <span>{localProgress}%</span>
                  </div>
                  <Progress value={localProgress} className="h-3" />
                </div>

                {isEditingProgress ? (
                  <div className="space-y-4">
                    <div>
                      <div className="text-sm text-gray-600 mb-2">Adjust Progress</div>
                      <Slider
                        value={[localProgress]}
                        onValueChange={handleProgressSliderChange}
                        max={100}
                        step={5}
                        className="w-full"
                      />
                      <div className="text-xs text-gray-500 mt-1">
                        Drag to adjust: {localProgress}%
                      </div>
                    </div>
                    
                    <div>
                      <div className="text-sm text-gray-600 mb-2">Progress Comment (Optional)</div>
                      <Textarea
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Add a comment about this progress update..."
                        className="min-h-[80px]"
                      />
                    </div>
                    
                    <div className="flex gap-2">
                      <Button 
                        onClick={handleProgressUpdate}
                        disabled={progressMutation.isPending}
                        className="flex-1"
                      >
                        <Save className="h-4 w-4 mr-2" />
                        {progressMutation.isPending ? "Saving..." : "Save Progress"}
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setIsEditingProgress(false);
                          setLocalProgress(task.progressPercent || 0);
                          setComment("");
                        }}
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button 
                    onClick={() => setIsEditingProgress(true)}
                    variant="outline" 
                    className="w-full"
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Update Progress
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Budget & Costs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Budget & Costs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Allocated Budget</div>
                    <div className="text-lg font-semibold">{formatCurrency(budgetAllocated)}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Spent to Date</div>
                    <div className="text-lg font-semibold">{formatCurrency(budgetUsed)}</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Remaining Budget</div>
                    <div className={`text-lg font-semibold ${budgetRemaining < 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {formatCurrency(budgetRemaining)}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-600 mb-1">Budget Utilization</div>
                    <div className="text-lg font-semibold">{budgetUtilization.toFixed(1)}%</div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm text-gray-600 mb-2">
                    <span>Budget Usage</span>
                    <span>{budgetUtilization.toFixed(1)}%</span>
                  </div>
                  <Progress 
                    value={Math.min(100, budgetUtilization)} 
                    className="h-2"
                  />
                  {budgetUtilization > 100 && (
                    <div className="text-xs text-red-600 mt-1">
                      Over budget by {formatCurrency(budgetUsed - budgetAllocated)}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Quick Actions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" className="justify-start">
                  <Edit className="h-4 w-4 mr-2" />
                  Edit Task
                </Button>
                <Button variant="outline" className="justify-start">
                  <DollarSign className="h-4 w-4 mr-2" />
                  Log Expense
                </Button>
                <Button variant="outline" className="justify-start">
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Add Comment
                </Button>
                <Button variant="outline" className="justify-start">
                  <Calendar className="h-4 w-4 mr-2" />
                  Reschedule
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </DrawerContent>
    </Drawer>
  );
}