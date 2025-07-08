import { useState } from "react";
import { Link } from "wouter";
import { ProjectHeader } from "@/components/project-header";
import { HealthCards } from "@/components/health-cards";
import { EarnedValueDashboard } from "@/components/earned-value-dashboard";
import { Navigation } from "@/components/navigation";

import { ProjectSidebar } from "@/components/project-sidebar";
import { AddTaskDialog } from "@/components/add-task-dialog";
import { ProgressUpdateDialog } from "@/components/progress-update-dialog";
import { ExpenseLogDialog } from "@/components/expense-log-dialog";


import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Plus, Receipt, Calendar, FileText } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useProjectData } from "@/hooks/use-project-data";
import { formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { TaskListEfficient } from "@/components/task-list-efficient";


export default function Dashboard() {
  const [showAddTaskDialog, setShowAddTaskDialog] = useState(false);
  const [showProgressDialog, setShowProgressDialog] = useState(false);
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [taskFilter, setTaskFilter] = useState<string>("all"); // New state for filtering
  const projectId = 1; // For MVP, we'll use a fixed project ID



  // Use centralized data hook for complete synchronization
  const {
    project,
    tasks,
    isLoading,
    error,
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    overallProgress,
    budgetUtilization,
    timelineProgress,
    totalBudget,
    totalActualCost
  } = useProjectData(projectId);

  const { toast } = useToast();

  const handleExportReport = () => {
    toast({
      title: "Report Generated",
      description: "Project report has been generated and downloaded",
    });
  };

  const handleLogExpense = () => {
    setShowExpenseDialog(true);
  };

  const handleUpdateProgress = () => {
    if (tasks.length === 0) {
      toast({
        title: "No Tasks",
        description: "Please add tasks first before updating progress",
        variant: "destructive",
      });
      return;
    }
    // For now, select the first active task
    const activeTask = tasks.find((t: any) => t.status === 'active') || tasks[0];
    setSelectedTask(activeTask);
    setShowProgressDialog(true);
  };

  const handleGenerateReport = () => {
    toast({
      title: "Report Generated",
      description: "Detailed project report has been created",
    });
  };

  // Handle risk alert clicks - filter tasks and scroll to task list
  const handleRiskAlertClick = (filterType: string) => {
    setTaskFilter(filterType);
    // Scroll to task list section
    const taskListElement = document.querySelector('.task-list-section');
    if (taskListElement) {
      taskListElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    toast({
      title: "Tasks Filtered",
      description: `Showing ${filterType === 'at-risk' ? 'at-risk' : 'scheduled'} tasks only.`,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen">
        {/* Header Navigation */}
        <header className="bg-white shadow-soft border-b border-gray-200 backdrop-blur-sm bg-white/95">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <h1 className="text-2xl font-bold text-blue-600">ProjectRojas</h1>
                <nav className="hidden md:ml-8 md:flex md:space-x-8">
                  <span className="text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium">
                    Dashboard
                  </span>
                  <Link href="/projects" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                    Projects
                  </Link>
                  <Link href="/schedule/1" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                    Schedule
                  </Link>
                  <Link href="/reports/1" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                    Reports
                  </Link>
                </nav>
              </div>
              <div className="flex items-center space-x-4">
                <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                  <span className="text-white text-sm font-medium">JD</span>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="space-y-8">
            <Skeleton className="h-20 w-full" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-96 w-full" />
              </div>
              <div className="space-y-6">
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-48 w-full" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Dashboard</h2>
          <p className="text-gray-600">Failed to load project data. Please try again.</p>
        </div>
      </div>
    );
  }



  if (!project) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Project Not Found</h2>
          <p className="text-gray-600">Unable to load project data.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      {/* Header Navigation */}
      <header className="bg-white shadow-soft border-b border-gray-200 backdrop-blur-sm bg-white/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <nav className="hidden md:ml-8 md:flex md:space-x-8">
                <a href="#" className="text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium">
                  Dashboard
                </a>
                <Link href="/projects" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                  Projects
                </Link>
                <Link href="/schedule/1" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                  Schedule
                </Link>
                <Link href="/reports/1" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                  Reports
                </Link>
              </nav>
            </div>
            <div className="flex items-center space-x-4">
              <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                <span className="text-white text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="dashboard-container max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <ProjectHeader 
          project={project} 
          onAddTask={() => setShowAddTaskDialog(true)}
          onExportReport={handleExportReport}
        />

        {/* Health Cards - Status indicators at top */}
        <HealthCards tasks={tasks} projectEndDate={project.endDate} />

        {/* Main Dashboard Grid: 2fr 1fr (Left Column Wider, Right Column Narrower) */}
        <div className="dashboard-grid">
          {/* LEFT COLUMN (Wider - 2fr) */}
          <div className="dashboard-left-column">
            {/* 1. Earned Value Analysis */}
            <EarnedValueDashboard tasks={tasks} />

            {/* 2. Task Progress Overview (Clickable to Schedule) */}
            <Card 
              className="dashboard-card cursor-pointer hover:shadow-lg transition-all duration-200 hover:-translate-y-1" 
              onClick={() => window.location.href = `/schedule/${project?.id || 1}`}
            >
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Task Progress Overview</span>
                  <span className="text-sm text-blue-600 font-medium">Click to view full schedule →</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {tasks.map((task) => {
                    const projectStart = new Date(project.startDate);
                    const projectEnd = new Date(project.endDate);
                    const taskStart = new Date(task.startDate);
                    const taskEnd = new Date(task.endDate);
                    
                    // Calculate position and width as percentages of total project timeline
                    const projectDuration = projectEnd.getTime() - projectStart.getTime();
                    const taskStartOffset = taskStart.getTime() - projectStart.getTime();
                    const taskDuration = taskEnd.getTime() - taskStart.getTime();
                    
                    const startPosition = (taskStartOffset / projectDuration) * 100;
                    const taskWidth = (taskDuration / projectDuration) * 100;
                    
                    return (
                      <div key={task.id} className="py-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-gray-900">{task.name}</span>
                          <div className="flex items-center space-x-2">
                            <span className="text-sm text-gray-600">{task.progressPercent}%</span>
                            <Badge className={`${
                              task.status === 'complete' ? 'bg-green-100 text-green-800' :
                              task.status === 'active' ? 'bg-blue-100 text-blue-800' :
                              task.status === 'at-risk' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {task.status}
                            </Badge>
                          </div>
                        </div>
                        {/* Timeline container - represents full project timeline */}
                        <div className="relative w-full bg-gray-100 rounded-full h-3">
                          {/* Task bar positioned according to actual timeline */}
                          <div 
                            className="absolute top-0 bg-gray-200 rounded-full h-3 border border-gray-300"
                            style={{ 
                              left: `${startPosition}%`, 
                              width: `${taskWidth}%`,
                              minWidth: '2px'
                            }}
                          >
                            {/* Progress fill within the task bar */}
                            <div 
                              className={`h-full rounded-full transition-all duration-300 ${
                                task.status === 'complete' ? 'bg-green-500' :
                                task.status === 'active' ? 'bg-blue-500' :
                                task.status === 'at-risk' ? 'bg-yellow-500' :
                                'bg-gray-400'
                              }`}
                              style={{ width: `${task.progressPercent}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* 3. Tasks (Moved from right column) */}
            <div className="task-list-section">
              <TaskListEfficient 
                tasks={tasks} 
                initialFilter={taskFilter}
                onFilterChange={setTaskFilter}
              />
            </div>
          </div>

          {/* RIGHT COLUMN (Narrower - 1fr) */}
          <div className="dashboard-right-column">
            {/* 1. Risk Alerts */}
            <Card className="dashboard-card">
              <CardHeader>
                <CardTitle>Risk Alerts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {(() => {
                  const alerts = [];
                  const atRiskTasks = tasks.filter(task => task.status === 'at-risk');
                  if (atRiskTasks.length > 0) {
                    alerts.push({
                      type: 'error',
                      icon: 'TriangleAlert',
                      title: 'Schedule Delay',
                      message: `${atRiskTasks.length} task(s) behind schedule`,
                    });
                  }
                  const upcomingTasks = tasks.filter(task => task.status === 'scheduled');
                  if (upcomingTasks.length > 0) {
                    alerts.push({
                      type: 'info',
                      icon: 'Info',
                      title: 'Upcoming Tasks',
                      message: `${upcomingTasks.length} task(s) scheduled to start`,
                    });
                  }
                  
                  return alerts.length === 0 ? (
                    <div className="text-sm text-gray-500 text-center py-4">
                      No active alerts
                    </div>
                  ) : (
                    alerts.map((alert, index) => {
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
                        <button 
                          key={index} 
                          onClick={() => handleRiskAlertClick(alert.type === 'error' ? 'at-risk' : 'scheduled')}
                          className={`w-full flex items-start p-3 border rounded-lg ${bgColor} cursor-pointer hover:shadow-md transition-all duration-200 text-left`}
                        >
                          <AlertCircle className={`mt-1 mr-3 h-4 w-4 ${iconColor}`} />
                          <div>
                            <div className={`text-sm font-medium ${textColor}`}>{alert.title}</div>
                            <div className="text-xs text-gray-600 mt-1">{alert.message}</div>
                            <div className="text-xs text-blue-600 mt-1 font-medium">Click to view tasks →</div>
                          </div>
                        </button>
                      );
                    })
                  );
                })()}
              </CardContent>
            </Card>

            {/* 2. Project Summary (Moved from bottom left) */}
            <Card className="dashboard-card">
              <CardHeader>
                <CardTitle className="text-lg">Project Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-3">
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Total Budget</dt>
                    <dd className="text-xl font-semibold text-gray-900">
                      {formatCurrency(parseFloat(project.totalBudget))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Spent to Date</dt>
                    <dd className="text-xl font-semibold text-gray-900">
                      {formatCurrency(tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || "0"), 0))}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Days Remaining</dt>
                    <dd className="text-xl font-semibold text-gray-900">
                      {getDaysRemaining(project.endDate)} days
                    </dd>
                  </div>
                  <div className="pt-3 border-t">
                    <dt className="text-sm font-medium text-gray-500">Overall Progress</dt>
                    <dd className="mt-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900">
                          {Math.round(tasks.reduce((sum, task) => sum + task.progressPercent, 0) / tasks.length)}%
                        </span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${Math.round(tasks.reduce((sum, task) => sum + task.progressPercent, 0) / tasks.length)}%` }}
                        ></div>
                      </div>
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {/* 3. Quick Actions */}
            <Card className="dashboard-card">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" className="w-full justify-start" onClick={() => setShowAddTaskDialog(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add New Task
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={handleLogExpense}>
                  <Receipt className="mr-2 h-4 w-4" />
                  Log Expense
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={handleUpdateProgress}>
                  <Calendar className="mr-2 h-4 w-4" />
                  Update Progress
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={handleGenerateReport}>
                  <FileText className="mr-2 h-4 w-4" />
                  Generate Report
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>


      </main>

      <AddTaskDialog 
        projectId={project?.id || 1}
        open={showAddTaskDialog}
        onOpenChange={setShowAddTaskDialog}
      />

      {selectedTask && (
        <ProgressUpdateDialog 
          task={selectedTask}
          open={showProgressDialog}
          onOpenChange={(open) => {
            setShowProgressDialog(open);
            if (!open) setSelectedTask(null);
          }}
        />
      )}

      <ExpenseLogDialog 
        tasks={tasks}
        open={showExpenseDialog}
        onOpenChange={setShowExpenseDialog}
      />
      

    </div>
  );
}