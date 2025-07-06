import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TriangleAlert, Info, Plus, Receipt, Calendar, FileText } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { TaskListEfficient } from "./task-list-efficient";

interface ProjectSidebarProps {
  project: Project;
  tasks: Task[];
  onAddTask: () => void;
  onLogExpense: () => void;
  onUpdateProgress: () => void;
  onGenerateReport: () => void;
}

export function ProjectSidebar({ project, tasks, onAddTask, onLogExpense, onUpdateProgress, onGenerateReport }: ProjectSidebarProps) {
  const totalSpent = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || "0"), 0);
  const totalBudget = parseFloat(project.totalBudget);
  const remainingBudget = totalBudget - totalSpent;
  const daysRemaining = getDaysRemaining(project.endDate);



  // Generate risk alerts
  const alerts = [];
  
  // Check for schedule delays
  const atRiskTasks = tasks.filter(task => task.status === 'at-risk');
  if (atRiskTasks.length > 0) {
    alerts.push({
      type: 'error',
      icon: TriangleAlert,
      title: 'Schedule Delay',
      message: `${atRiskTasks.length} task(s) behind schedule`,
    });
  }

  // Check for upcoming tasks
  const upcomingTasks = tasks.filter(task => task.status === 'scheduled');
  if (upcomingTasks.length > 0) {
    alerts.push({
      type: 'info',
      icon: Info,
      title: 'Upcoming Tasks',
      message: `${upcomingTasks.length} task(s) scheduled to start`,
    });
  }

  return (
    <div className="space-y-6">
      {/* Risk Alerts */}
      <Card>
        <CardHeader>
          <CardTitle>Risk Alerts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {alerts.length === 0 ? (
            <div className="text-sm text-gray-500 text-center py-4">
              No active alerts
            </div>
          ) : (
            alerts.map((alert, index) => {
              const Icon = alert.icon;
              const bgColor = alert.type === 'error' ? 'bg-red-50 border-red-200' : 
                             alert.type === 'warning' ? 'bg-yellow-50 border-yellow-200' : 
                             'bg-blue-50 border-blue-200';
              const iconColor = alert.type === 'error' ? 'text-red-500' : 
                               alert.type === 'warning' ? 'text-yellow-500' : 
                               'text-blue-500';
              const textColor = alert.type === 'error' ? 'text-red-700' : 
                               alert.type === 'warning' ? 'text-yellow-700' : 
                               'text-blue-700';

              return (
                <div key={index} className={`flex items-start p-3 border rounded-lg ${bgColor}`}>
                  <Icon className={`mt-1 mr-3 h-4 w-4 ${iconColor}`} />
                  <div>
                    <div className={`text-sm font-medium ${textColor}`}>{alert.title}</div>
                    <div className="text-xs text-gray-600 mt-1">{alert.message}</div>
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Efficient Task List */}
      <TaskListEfficient tasks={tasks} />

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" className="w-full justify-start" onClick={onAddTask}>
            <Plus className="mr-2 h-4 w-4" />
            Add New Task
          </Button>
          <Button variant="outline" className="w-full justify-start" onClick={onLogExpense}>
            <Receipt className="mr-2 h-4 w-4" />
            Log Expense
          </Button>
          <Button variant="outline" className="w-full justify-start" onClick={onUpdateProgress}>
            <Calendar className="mr-2 h-4 w-4" />
            Update Progress
          </Button>
          <Button variant="outline" className="w-full justify-start" onClick={onGenerateReport}>
            <FileText className="mr-2 h-4 w-4" />
            Generate Report
          </Button>
        </CardContent>
      </Card>

      {/* Project Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Project Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="space-y-4">
            <div>
              <dt className="text-sm font-medium text-gray-500">Total Budget</dt>
              <dd className="text-lg font-semibold text-gray-900">
                {formatCurrency(totalBudget)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Spent to Date</dt>
              <dd className="text-lg font-semibold text-gray-900">
                {formatCurrency(totalSpent)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Remaining Budget</dt>
              <dd className={`text-lg font-semibold ${remainingBudget >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(remainingBudget)}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Days Remaining</dt>
              <dd className="text-lg font-semibold text-gray-900">
                {daysRemaining} days
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

    </div>
  );
}
