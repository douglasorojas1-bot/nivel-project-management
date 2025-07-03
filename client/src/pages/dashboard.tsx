import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { ProjectHeader } from "@/components/project-header";
import { HealthCards } from "@/components/health-cards";
import { EarnedValueDashboard } from "@/components/earned-value-dashboard";
import { GanttChart } from "@/components/gantt-chart";
import { ProjectSidebar } from "@/components/project-sidebar";
import { AddTaskDialog } from "@/components/add-task-dialog";
import { ProgressUpdateDialog } from "@/components/progress-update-dialog";
import { ExpenseLogDialog } from "@/components/expense-log-dialog";
import { AiChat } from "@/components/ai-chat";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { calculateEarnedValue } from "@/lib/earned-value";

export default function Dashboard() {
  const [showAddTaskDialog, setShowAddTaskDialog] = useState(false);
  const [showProgressDialog, setShowProgressDialog] = useState(false);
  const [showExpenseDialog, setShowExpenseDialog] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);
  const projectId = 1; // For MVP, we'll use a fixed project ID

  const { data, isLoading, error } = useQuery({
    queryKey: [`/api/projects/${projectId}/dashboard`],
  });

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
    const activeTask = tasks.find(t => t.status === 'active') || tasks[0];
    setSelectedTask(activeTask);
    setShowProgressDialog(true);
  };

  const handleGenerateReport = () => {
    toast({
      title: "Report Generated",
      description: "Detailed project report has been created",
    });
  };

  const handleJumpToGantt = (taskId: number) => {
    // Scroll to Gantt chart and highlight specific task
    const ganttElement = document.getElementById('gantt-chart');
    if (ganttElement) {
      ganttElement.scrollIntoView({ behavior: 'smooth' });
      // Add visual highlight for the specific task
      const taskElement = ganttElement.querySelector(`[data-task-id="${taskId}"]`);
      if (taskElement) {
        taskElement.classList.add('bg-yellow-200', 'ring-2', 'ring-yellow-400');
        setTimeout(() => {
          taskElement.classList.remove('bg-yellow-200', 'ring-2', 'ring-yellow-400');
        }, 3000);
      }
    }
    toast({
      title: "Gantt Chart Focused",
      description: "Scrolled to timeline view for the selected task",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Header Navigation */}
        <header className="bg-white shadow-sm border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <h1 className="text-2xl font-bold text-blue-600">ProjectSync</h1>
                <nav className="hidden md:ml-8 md:flex md:space-x-8">
                  <a href="#" className="text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium">
                    Dashboard
                  </a>
                  <a href="#" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                    Projects
                  </a>
                  <a href="#" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                    Reports
                  </a>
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

  const project = data?.project;
  const tasks = data?.tasks || [];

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
    <div className="min-h-screen bg-gray-50">
      {/* Header Navigation */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectSync</h1>
              </Link>
              <nav className="hidden md:ml-8 md:flex md:space-x-8">
                <a href="#" className="text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium">
                  Dashboard
                </a>
                <Link href="/projects" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                  Projects
                </Link>
                <Link href="/reports" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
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
        <ProjectHeader 
          project={project} 
          onAddTask={() => setShowAddTaskDialog(true)}
          onExportReport={handleExportReport}
        />

        <HealthCards tasks={tasks} projectEndDate={project.endDate} onJumpToGantt={handleJumpToGantt} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <EarnedValueDashboard tasks={tasks} />
            <div id="gantt-chart">
              <GanttChart tasks={tasks} />
            </div>
          </div>

          <div className="space-y-6">
            <ProjectSidebar 
              project={project} 
              tasks={tasks}
              onAddTask={() => setShowAddTaskDialog(true)}
              onLogExpense={handleLogExpense}
              onUpdateProgress={handleUpdateProgress}
              onGenerateReport={handleGenerateReport}
            />
          </div>
        </div>

        <div className="mt-8">
          <AiChat 
            projectData={{
              project,
              tasks,
              earnedValueMetrics: calculateEarnedValue(tasks)
            }}
          />
        </div>
      </main>

      <AddTaskDialog 
        projectId={project.id}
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