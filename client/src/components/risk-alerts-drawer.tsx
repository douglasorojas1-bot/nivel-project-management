import { Task } from "@shared/schema";
import { 
  Drawer, 
  DrawerContent, 
  DrawerDescription, 
  DrawerHeader, 
  DrawerTitle 
} from "@/components/ui/drawer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, Calendar, DollarSign, XCircle } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";

interface RiskAlertsDrawerProps {
  tasks: Task[];
  projectEndDate: Date | string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RiskAlertsDrawer({ tasks, projectEndDate, open, onOpenChange }: RiskAlertsDrawerProps) {
  const now = new Date();
  const projectEnd = new Date(projectEndDate);
  
  // Calculate different types of risks
  const scheduleDelays = tasks.filter(task => {
    const taskEnd = new Date(task.endDate);
    const progress = task.progressPercent || 0;
    const timeElapsed = (now.getTime() - new Date(task.startDate).getTime()) / 
                       (taskEnd.getTime() - new Date(task.startDate).getTime());
    return timeElapsed > 0 && progress < (timeElapsed * 100) && task.status !== 'complete';
  });

  const upcomingTasks = tasks.filter(task => {
    const taskStart = new Date(task.startDate);
    const daysDiff = Math.ceil((taskStart.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return daysDiff >= 0 && daysDiff <= 7 && task.status === 'scheduled';
  });

  const budgetOverruns = tasks.filter(task => {
    const actual = parseFloat(task.actualCost || '0');
    const estimated = parseFloat(task.estimatedCost || '0');
    return actual > estimated && task.status !== 'complete';
  });

  const criticalTasks = tasks.filter(task => task.status === 'at-risk' || task.status === 'critical');

  const totalRisks = scheduleDelays.length + upcomingTasks.length + budgetOverruns.length + criticalTasks.length;

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[80vh] max-w-lg ml-auto">
        <DrawerHeader>
          <DrawerTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-yellow-500" />
            Risk Alerts
          </DrawerTitle>
          <DrawerDescription>
            {totalRisks > 0 
              ? `${totalRisks} risk${totalRisks > 1 ? 's' : ''} requiring your attention`
              : 'No current risks detected'
            }
          </DrawerDescription>
        </DrawerHeader>
        
        <div className="px-6 pb-6 space-y-4 overflow-y-auto">
          {/* Schedule Delays */}
          {scheduleDelays.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="h-4 w-4 text-red-500" />
                  Schedule Delays ({scheduleDelays.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {scheduleDelays.map(task => (
                  <div key={task.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{task.name}</div>
                      <div className="text-xs text-gray-600">
                        Progress: {task.progressPercent}% | Due: {formatDate(task.endDate)}
                      </div>
                    </div>
                    <Badge variant="destructive" className="text-xs">
                      Behind
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Upcoming Tasks */}
          {upcomingTasks.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-500" />
                  Upcoming Tasks ({upcomingTasks.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {upcomingTasks.map(task => (
                  <div key={task.id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{task.name}</div>
                      <div className="text-xs text-gray-600">
                        Starts: {formatDate(task.startDate)} | Budget: {formatCurrency(task.estimatedCost || 0)}
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {Math.ceil((new Date(task.startDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))} days
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Budget Overruns */}
          {budgetOverruns.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-orange-500" />
                  Budget Overruns ({budgetOverruns.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {budgetOverruns.map(task => (
                  <div key={task.id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{task.name}</div>
                      <div className="text-xs text-gray-600">
                        Actual: {formatCurrency(task.actualCost || 0)} | Budget: {formatCurrency(task.estimatedCost || 0)}
                      </div>
                    </div>
                    <Badge variant="outline" className="text-xs text-orange-600">
                      {((((parseFloat(task.actualCost || '0')) - (parseFloat(task.estimatedCost || '0'))) / (parseFloat(task.estimatedCost || '1'))) * 100).toFixed(0)}% over
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Critical Tasks */}
          {criticalTasks.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-500" />
                  Critical Tasks ({criticalTasks.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {criticalTasks.map(task => (
                  <div key={task.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-sm">{task.name}</div>
                      <div className="text-xs text-gray-600">
                        Status: {task.status} | Progress: {task.progressPercent}%
                      </div>
                    </div>
                    <Badge variant="destructive" className="text-xs">
                      {task.status}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* No Risks Message */}
          {totalRisks === 0 && (
            <Card>
              <CardContent className="text-center py-8">
                <div className="text-green-600 mb-2">
                  <AlertTriangle className="h-8 w-8 mx-auto opacity-50" />
                </div>
                <div className="text-sm text-gray-600">
                  No current risks detected. All tasks are on track.
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}