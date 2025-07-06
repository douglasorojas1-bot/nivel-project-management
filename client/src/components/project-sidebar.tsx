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




    </div>
  );
}
