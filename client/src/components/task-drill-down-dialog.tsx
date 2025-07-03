import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Task } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Clock, DollarSign, AlertTriangle, CheckCircle } from "lucide-react";

interface TaskDrillDownDialogProps {
  tasks: Task[];
  problemType: 'schedule' | 'budget' | 'progress' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onJumpToGantt?: (taskId: number) => void;
}

export function TaskDrillDownDialog({ 
  tasks, 
  problemType, 
  open, 
  onOpenChange,
  onJumpToGantt 
}: TaskDrillDownDialogProps) {
  const getProblemTasks = () => {
    if (!problemType) return [];
    
    switch (problemType) {
      case 'schedule':
        // Tasks that are behind schedule (low progress for time elapsed)
        return tasks.filter(task => {
          const startDate = new Date(task.startDate);
          const endDate = new Date(task.endDate);
          const now = new Date();
          const totalDuration = endDate.getTime() - startDate.getTime();
          const elapsed = now.getTime() - startDate.getTime();
          const expectedProgress = Math.max(0, Math.min(100, (elapsed / totalDuration) * 100));
          const actualProgress = task.progressPercent ?? 0;
          return actualProgress < expectedProgress - 10; // 10% tolerance
        });
      
      case 'budget':
        // Tasks that are over budget or at risk
        return tasks.filter(task => {
          const estimated = parseFloat(task.estimatedCost);
          const actual = parseFloat(task.actualCost || '0');
          return actual > estimated * 0.9; // 90% of budget used
        });
      
      case 'progress':
        // Tasks with low progress
        return tasks.filter(task => (task.progressPercent ?? 0) < 50);
      
      default:
        return [];
    }
  };

  const problemTasks = getProblemTasks();

  const getDialogTitle = () => {
    switch (problemType) {
      case 'schedule':
        return `Schedule Delayed Tasks (${problemTasks.length})`;
      case 'budget':
        return `Budget Risk Tasks (${problemTasks.length})`;
      case 'progress':
        return `Low Progress Tasks (${problemTasks.length})`;
      default:
        return 'Task Analysis';
    }
  };

  const getTaskRiskLevel = (task: Task) => {
    if (!problemType) return 'low';
    
    switch (problemType) {
      case 'schedule':
        const startDate = new Date(task.startDate);
        const endDate = new Date(task.endDate);
        const now = new Date();
        const totalDuration = endDate.getTime() - startDate.getTime();
        const elapsed = now.getTime() - startDate.getTime();
        const expectedProgress = Math.max(0, Math.min(100, (elapsed / totalDuration) * 100));
        const actualProgress = task.progressPercent ?? 0;
        const delay = expectedProgress - actualProgress;
        return delay > 30 ? 'high' : delay > 15 ? 'medium' : 'low';
      
      case 'budget':
        const estimated = parseFloat(task.estimatedCost);
        const actual = parseFloat(task.actualCost || '0');
        const usage = actual / estimated;
        return usage > 1.1 ? 'high' : usage > 0.95 ? 'medium' : 'low';
      
      case 'progress':
        const progress = task.progressPercent ?? 0;
        return progress < 25 ? 'high' : progress < 50 ? 'medium' : 'low';
      
      default:
        return 'low';
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'high':
        return 'bg-red-100 border-red-200 text-red-800';
      case 'medium':
        return 'bg-yellow-100 border-yellow-200 text-yellow-800';
      default:
        return 'bg-gray-100 border-gray-200 text-gray-800';
    }
  };

  const getRiskIcon = (level: string) => {
    switch (level) {
      case 'high':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'medium':
        return <Clock className="h-4 w-4 text-yellow-500" />;
      default:
        return <CheckCircle className="h-4 w-4 text-green-500" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            {getDialogTitle()}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {problemTasks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <CheckCircle className="h-12 w-12 mx-auto mb-4 text-green-500" />
              <p>No tasks with significant issues found!</p>
            </div>
          ) : (
            problemTasks.map((task) => {
              const riskLevel = getTaskRiskLevel(task);
              
              return (
                <div
                  key={task.id}
                  className={`p-4 rounded-lg border-2 ${getRiskColor(riskLevel)}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        {getRiskIcon(riskLevel)}
                        <h3 className="font-semibold text-lg">{task.name}</h3>
                        <Badge variant={task.status === 'complete' ? 'default' : 'secondary'}>
                          {task.status}
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                        <div>
                          <div className="text-sm text-gray-600">Progress</div>
                          <div className="font-semibold">{task.progressPercent ?? 0}%</div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Budget</div>
                          <div className="font-semibold">
                            {formatCurrency(parseFloat(task.actualCost || '0'))} / {formatCurrency(parseFloat(task.estimatedCost))}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Start Date</div>
                          <div className="font-semibold">{formatDate(task.startDate)}</div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">End Date</div>
                          <div className="font-semibold">{formatDate(task.endDate)}</div>
                        </div>
                      </div>
                      
                      <Progress value={task.progressPercent ?? 0} className="mb-3" />
                      
                      {task.description && (
                        <p className="text-sm text-gray-700 mb-3">{task.description}</p>
                      )}
                      
                      <div className="flex gap-2">
                        {onJumpToGantt && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onJumpToGantt(task.id)}
                            className="flex items-center gap-1"
                          >
                            <Clock className="h-3 w-3" />
                            View in Gantt
                          </Button>
                        )}
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex items-center gap-1"
                        >
                          <DollarSign className="h-3 w-3" />
                          Update Progress
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        
        {problemTasks.length > 0 && (
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <h4 className="font-semibold mb-2">Recommended Actions:</h4>
            <ul className="text-sm space-y-1">
              {problemType === 'schedule' && (
                <>
                  <li>• Review task dependencies and resource allocation</li>
                  <li>• Consider adding more resources to critical path tasks</li>
                  <li>• Update progress and reassess timeline</li>
                </>
              )}
              {problemType === 'budget' && (
                <>
                  <li>• Review actual costs against estimates</li>
                  <li>• Identify cost-saving opportunities</li>
                  <li>• Consider budget reallocation from other tasks</li>
                </>
              )}
              {problemType === 'progress' && (
                <>
                  <li>• Schedule progress review meetings</li>
                  <li>• Remove blockers and bottlenecks</li>
                  <li>• Provide additional resources if needed</li>
                </>
              )}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}