import { useState } from "react";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TriangleAlert, Info, Plus, Receipt, Calendar, FileText } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { TaskListEfficient } from "./task-list-efficient";
import { RiskAlertsDrawer } from "./risk-alerts-drawer";

interface ProjectSidebarProps {
  project: Project;
  tasks: Task[];
  onAddTask: () => void;
  onLogExpense: () => void;
  onUpdateProgress: () => void;
  onGenerateReport: () => void;
}

export function ProjectSidebar({ project, tasks, onAddTask, onLogExpense, onUpdateProgress, onGenerateReport }: ProjectSidebarProps) {
  const [isRiskDrawerOpen, setIsRiskDrawerOpen] = useState(false);
  
  const totalSpent = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || "0"), 0);
  const totalBudget = parseFloat(project.totalBudget);
  const remainingBudget = totalBudget - totalSpent;
  const daysRemaining = getDaysRemaining(project.endDate);
  
  // Log sidebar calculations for verification
  console.log('📋 Project Sidebar - Budget Sync:', {
    projectBudget: totalBudget,
    totalSpent: totalSpent,
    remainingBudget: remainingBudget,
    budgetUtilization: ((totalSpent / totalBudget) * 100).toFixed(1) + '%'
  });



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
      <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
        <CardHeader>
          <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Risk Alerts</CardTitle>
        </CardHeader>
        <CardContent>
          <Button 
            onClick={() => setIsRiskDrawerOpen(true)}
            className="w-full justify-start"
            variant={alerts.length > 0 ? "destructive" : "outline"}
          >
            <TriangleAlert className="h-4 w-4 mr-2" />
            {alerts.length > 0 
              ? `${alerts.length} risk${alerts.length > 1 ? 's' : ''} detected`
              : 'No risks detected'
            }
          </Button>
        </CardContent>
      </Card>

      {/* Project Summary */}
      <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
        <CardHeader>
          <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Project Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600 dark:text-gray-400">Total Budget</span>
              <span className="font-medium text-gray-900 dark:text-gray-100">{formatCurrency(totalBudget)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600 dark:text-gray-400">Spent</span>
              <span className="font-medium text-gray-900 dark:text-gray-100">{formatCurrency(totalSpent)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600 dark:text-gray-400">Remaining</span>
              <span className="font-medium text-green-600 dark:text-green-400">{formatCurrency(remainingBudget)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600 dark:text-gray-400">Days Left</span>
              <span className="font-medium text-gray-900 dark:text-gray-100">{daysRemaining} days</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700">
        <CardHeader>
          <CardTitle className="text-lg text-gray-900 dark:text-gray-100">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Button onClick={onAddTask} className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Add New Task
            </Button>
            <Button onClick={onLogExpense} variant="outline" className="w-full border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700">
              <Receipt className="mr-2 h-4 w-4" />
              Log Expense
            </Button>
            <Button onClick={onUpdateProgress} variant="outline" className="w-full border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700">
              <Calendar className="mr-2 h-4 w-4" />
              Update Progress
            </Button>
            <Button onClick={onGenerateReport} variant="outline" className="w-full border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700">
              <FileText className="mr-2 h-4 w-4" />
              Generate Report
            </Button>
          </div>
        </CardContent>
      </Card>
      
      {/* Risk Alerts Drawer */}
      <RiskAlertsDrawer 
        tasks={tasks}
        projectEndDate={project.endDate}
        open={isRiskDrawerOpen}
        onOpenChange={setIsRiskDrawerOpen}
      />
    </div>
  );
}
