import { useState, Suspense } from "react";
import { Link } from "wouter";
import { ProjectHeader } from "@/components/project-header";
import { HealthCards } from "@/components/health-cards";
import { EarnedValueDashboard } from "@/components/earned-value-dashboard";
import { Navigation } from "@/components/navigation";
import { ProjectSidebar } from "@/components/project-sidebar";
import { AddTaskDialog } from "@/components/add-task-dialog";
import { ProgressUpdateDialog } from "@/components/progress-update-dialog";
import { ExpenseLogDialog } from "@/components/expense-log-dialog";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { 
  TaskListSkeleton, 
  EarnedValueSkeleton, 
  HealthCardsSkeleton, 
  GanttChartSkeleton, 
  ProjectSummarySkeleton 
} from "@/components/ui/component-skeletons";
import { useToast } from "@/hooks/use-toast";
import { useProjectData } from "@/hooks/use-project-data";
import { TaskListEfficient } from "@/components/task-list-efficient";

export default function Dashboard() {
  const [showAddTaskDialog, setShowAddTaskDialog] = useState(false);
  const [showProgressDialog, setShowProgressDialog] = useState(false);
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const [taskFilter, setTaskFilter] = useState<string>("all");
  const projectId = 1;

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
    return <SkeletonLoader />;
  }

  if (error) {
    return <div className="text-red-500">Error loading project data</div>;
  }

  if (!project) {
    return <div className="text-gray-500">No project found</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Navigation */}
      <header className="bg-white shadow-soft border-b border-gray-200 backdrop-blur-sm bg-white/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="dashboard" projectId={projectId} />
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
        {/* Project Header */}
        <ProjectHeader 
          project={project} 
          onAddTask={() => setShowAddTaskDialog(true)}
        />

        {/* Dashboard Grid Layout - Adjusted for better balance */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Left Column - Main Content (3fr) */}
          <div className="lg:col-span-3 space-y-8">
            {/* Health Cards */}
            <Suspense fallback={<HealthCardsSkeleton />}>
              <HealthCards 
                tasks={tasks} 
                projectEndDate={project.endDate}
              />
            </Suspense>

            {/* Earned Value Analysis */}
            <Suspense fallback={<EarnedValueSkeleton />}>
              <EarnedValueDashboard tasks={tasks} />
            </Suspense>

            {/* Task Progress Overview */}
            <div className="task-list-section">
              <Suspense fallback={<TaskListSkeleton />}>
                <TaskListEfficient 
                  tasks={tasks} 
                  onEditTask={() => {}} 
                  initialFilter={taskFilter}
                  onFilterChange={setTaskFilter}
                />
              </Suspense>
            </div>
          </div>

          {/* Right Column - Sidebar (1fr) */}
          <div>
            <Suspense fallback={<ProjectSummarySkeleton />}>
              <ProjectSidebar 
                project={project}
                tasks={tasks}
                onAddTask={() => setShowAddTaskDialog(true)}
                onLogExpense={handleLogExpense}
                onUpdateProgress={handleUpdateProgress}
                onGenerateReport={handleGenerateReport}
              />
            </Suspense>
          </div>
        </div>
      </main>

      {/* Dialogs */}
      <AddTaskDialog 
        projectId={projectId}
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