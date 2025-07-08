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
      {alerts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Risk Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {alerts.map((alert, index) => (
                <div key={index} className={`p-3 rounded-lg border ${
                  alert.type === 'error' ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'
                }`}>
                  <div className="flex items-start gap-2">
                    <alert.icon className={`h-4 w-4 mt-0.5 ${
                      alert.type === 'error' ? 'text-red-500' : 'text-blue-500'
                    }`} />
                    <div className="flex-1">
                      <p className="font-medium text-sm">{alert.title}</p>
                      <p className="text-xs text-gray-600">{alert.message}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Project Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Project Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Total Budget</span>
              <span className="font-medium">{formatCurrency(totalBudget)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Spent</span>
              <span className="font-medium">{formatCurrency(totalSpent)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Remaining</span>
              <span className="font-medium">{formatCurrency(remainingBudget)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Days Left</span>
              <span className="font-medium">{daysRemaining} days</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Button onClick={onAddTask} className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Add New Task
            </Button>
            <Button onClick={onLogExpense} variant="outline" className="w-full">
              <Receipt className="mr-2 h-4 w-4" />
              Log Expense
            </Button>
            <Button onClick={onUpdateProgress} variant="outline" className="w-full">
              <Calendar className="mr-2 h-4 w-4" />
              Update Progress
            </Button>
            <Button onClick={onGenerateReport} variant="outline" className="w-full">
              <FileText className="mr-2 h-4 w-4" />
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
