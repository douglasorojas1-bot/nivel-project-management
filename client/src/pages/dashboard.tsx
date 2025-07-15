import { useState, Suspense, useEffect } from "react";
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
import { AiChatInterface } from "@/components/ai-chat-interface";
import { PerformanceAlertSystem } from "@/components/performance-alert-system";
import { 
  TaskListSkeleton, 
  EarnedValueSkeleton, 
  HealthCardsSkeleton, 
  GanttChartSkeleton, 
  ProjectSummarySkeleton 
} from "@/components/ui/component-skeletons";
import { useToast } from "@/hooks/use-toast";
import { TaskListEfficient } from "@/components/task-list-efficient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bot, Play, Loader2, BarChart3, Zap, TestTube } from "lucide-react";

// NEW: Modern Server Cache Architecture
import { useUIState } from "@/lib/ui-state";
import { useProjectData } from "@/lib/server-data";

export default function Dashboard() {
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  
  // Get projectId from localStorage or default to 1
  const [projectId, setProjectId] = useState(() => {
    const stored = localStorage.getItem('selectedProjectId');
    return stored ? parseInt(stored, 10) : 1;
  });
  
  // Update localStorage when projectId changes
  useEffect(() => {
    localStorage.setItem('selectedProjectId', projectId.toString());
  }, [projectId]);

  // NEW: Modern Server Cache Architecture
  const { data: projectData, isLoading, error } = useProjectData(projectId);
  
  const {
    ui: uiState,
    setTaskFilter,
    setTradeFilter,
    setSelectedTask,
    setDialogOpen,
    setCompactView,
    setDarkMode
  } = useUIState();

  // Extract data from React Query response
  const currentProject = projectData?.project || null;
  const tasks = projectData?.tasks || [];
  const earnedValueMetrics = projectData?.earnedValueMetrics;
  const scheduleMetrics = projectData?.scheduleMetrics;
  const reportsData = projectData?.reportsData;
  
  // Dialog state shortcuts using SOT system
  const showAddTaskDialog = uiState.showAddTaskDialog;
  const showProgressDialog = uiState.showProgressDialog;
  const showExpenseDialog = uiState.showExpenseDialog;
  const showAIDialog = uiState.showAIDialog;
  const showAIChat = uiState.showAIChat;
  
  const setShowAddTaskDialog = (open: boolean) => setDialogOpen('showAddTaskDialog', open);
  const setShowProgressDialog = (open: boolean) => setDialogOpen('showProgressDialog', open);
  const setShowExpenseDialog = (open: boolean) => setDialogOpen('showExpenseDialog', open);
  const setShowAIDialog = (open: boolean) => setDialogOpen('showAIDialog', open);
  const setShowAIChat = (open: boolean) => setDialogOpen('showAIChat', open);

  // UI state from React Query
  const selectedTaskId = uiState.selectedTaskId;
  const taskFilter = uiState.taskFilter;
  const tradeFilter = uiState.tradeFilter;
  
  // Derived state from React Query
  const project = currentProject;
  const selectedTask = tasks.find(t => t.id === selectedTaskId);

  // Toast notifications
  const { toast } = useToast();

  // Data Preparation Function - ensures all required fields are present and correctly named
  const prepareDataForAnalysis = (project: any, tasks: any[]) => {
    // Ensure the main project object has all required properties
    const cleanProject = {
      ...project,
      budget: project.totalBudget || project.budget || 0, // Ensure budget is accessible
      totalBudget: project.totalBudget || project.budget || 0, // Keep both properties
      name: project.name || "Untitled Project",
      startDate: project.startDate,
      endDate: project.endDate,
      location: project.location || "Unknown Location",
      description: project.description || "No description",
    };

    // Ensure every task has the required properties with correct names
    const cleanTasks = tasks.map(task => ({
      ...task,
      // CRITICAL: Ensure progress property is correctly named and is a number
      progressPercent: task.progressPercent || task.progress || 0,
      progress: task.progressPercent || task.progress || 0, // Keep both for compatibility
      estimatedCost: parseFloat(task.estimatedCost || "0"),
      actualCost: parseFloat(task.actualCost || "0"),
      startDate: task.startDate,
      endDate: task.endDate,
      name: task.name || "Untitled Task",
      description: task.description || "No description",
      status: task.status || "scheduled",
      dependencies: task.dependencies || "",
      baselineStartDate: task.baselineStartDate,
      baselineEndDate: task.baselineEndDate,
    }));

    // Return the complete, validated payload
    return { 
      project: cleanProject, 
      tasks: cleanTasks,
      currentPage: 'dashboard'
    };
  };

  // AI Validation Function
  const runAIValidation = async () => {
    if (!projectData) return;
    
    setAiLoading(true);
    setShowAIDialog(true);
    setAiAnalysis("");
    
    // PREPARE THE DATA BEFORE SENDING - This ensures complete, validated data
    const payload = prepareDataForAnalysis(currentProject, tasks);
    
    console.log('🔍 AI Validation - Prepared Data:', {
      projectName: payload.project.name,
      projectBudget: payload.project.totalBudget,
      taskCount: payload.tasks.length,
      sampleTaskProgress: payload.tasks.map(t => ({ name: t.name, progress: t.progressPercent })).slice(0, 3)
    });
    
    try {
      const response = await fetch('/api/ai/validate-dashboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      
      if (!response.ok) {
        throw new Error('AI validation failed');
      }
      
      const data = await response.json();
      setAiAnalysis(data.analysis);
    } catch (error) {
      console.error('AI validation error:', error);
      setAiAnalysis("AI validation failed. Please try again.");
    } finally {
      setAiLoading(false);
    }
  }

  const runCompleteApplicationAnalysis = async () => {
    if (!project || !tasks) return;
    
    setAiLoading(true);
    setShowAIDialog(true);
    setAiAnalysis("");
    
    console.log('🔍 Complete Application Analysis - Starting comprehensive analysis...');
    
    try {
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: projectId,
          currentPage: 'dashboard'
        }),
      });
      
      if (!response.ok) {
        throw new Error('Complete application analysis failed');
      }
      
      const data = await response.json();
      setAiAnalysis(data.analysis);
    } catch (error) {
      console.error('Complete application analysis error:', error);
      setAiAnalysis("Complete application analysis failed. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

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

  // Handle trade filter clicks - filter tasks by trade and scroll to task list
  const handleTradeFilterClick = (trade: string) => {
    setTradeFilter(trade);
    // Scroll to task list section
    const taskListElement = document.querySelector('.task-list-section');
    if (taskListElement) {
      taskListElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    toast({
      title: "Tasks Filtered",
      description: `Showing ${trade} trade tasks only.`,
    });
  };

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (error) {
    console.error('Dashboard error:', error);
    return <div className="text-red-500">Error loading project data: {error.message}</div>;
  }

  if (!project) {
    return <div className="text-gray-500">No project found</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation - Enhanced with proper dark mode */}
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="dashboard" projectId={projectId} />
            </div>
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => {
                  const result = testSingleSourceOfTruth();
                  toast({
                    title: "Single Source of Truth Test",
                    description: `Dashboard: ${result.dashboardState.taskCount} tasks, Store: ${result.storeState.taskCount} tasks, Synchronized: ${result.synchronized ? 'Yes' : 'No'}`,
                    duration: 5000,
                  });
                }}
                className="bg-green-600 hover:bg-green-700 text-white shadow-lg px-4 py-2"
                title="Test Single Source of Truth Integration"
              >
                <TestTube className="h-4 w-4 mr-2" />
                Test SOT
              </Button>
              <Button
                onClick={runAIValidation}
                className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg px-4 py-2"
                disabled={aiLoading}
              >
                {aiLoading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Bot className="h-4 w-4 mr-2" />
                )}
                AI Analysis
              </Button>
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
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
            <HealthCards 
              tasks={tasks} 
              projectEndDate={project.endDate}
              totalProjectBudget={parseFloat(project.totalBudget || '0')}
            />

            {/* Earned Value Analysis */}
            <EarnedValueDashboard tasks={tasks} />

            {/* Task Progress Overview */}
            <div className="task-list-section">
              <TaskListEfficient 
                tasks={tasks} 
                onEditTask={() => {}} 
                initialFilter={taskFilter}
                onFilterChange={setTaskFilter}
                tradeFilter={tradeFilter}
                onTradeFilterChange={setTradeFilter}
              />
            </div>
            
            {/* Single Source of Truth Test Results */}
            <div className="bg-card rounded-lg shadow-soft border p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-foreground">
                  Single Source of Truth Test
                </h3>
                <Button
                  onClick={() => {
                    const result = testSingleSourceOfTruth();
                    toast({
                      title: "Single Source of Truth Test Results",
                      description: `Dashboard: ${result.dashboardState.taskCount} tasks, Store: ${result.storeState.taskCount} tasks, Synchronized: ${result.synchronized ? 'Yes' : 'No'}. Check console for detailed results.`,
                      duration: 5000,
                    });
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white"
                  size="sm"
                >
                  <TestTube className="h-4 w-4 mr-2" />
                  Test Integration
                </Button>
              </div>
              <div className="text-sm text-muted-foreground">
                Click the "Test Integration" button or check the browser console when using quick action dialogs 
                to verify that both Dashboard State and Zustand Store are properly synchronized.
              </div>
            </div>
          </div>

          {/* Right Column - Sidebar (1fr) */}
          <div>
            <ProjectSidebar 
              project={project}
              tasks={tasks}
              onAddTask={() => setShowAddTaskDialog(true)}
              onLogExpense={handleLogExpense}
              onUpdateProgress={handleUpdateProgress}
              onGenerateReport={handleGenerateReport}
              onFilterByTrade={handleTradeFilterClick}
            />
          </div>
        </div>
      </main>

      {/* Dialogs */}
      <AddTaskDialog 
        projectId={projectId}
        open={showAddTaskDialog}
        onOpenChange={setShowAddTaskDialog}
      />

      <ProgressUpdateDialog 
        tasks={tasks}
        open={showProgressDialog}
        onOpenChange={(open) => {
          setShowProgressDialog(open);
          if (!open) setSelectedTask(null);
        }}
      />

      <ExpenseLogDialog 
        tasks={tasks}
        open={showExpenseDialog}
        onOpenChange={setShowExpenseDialog}
      />

      {/* AI Analysis Dialog */}
      <Dialog open={showAIDialog} onOpenChange={setShowAIDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Bot className="h-5 w-5 mr-2 text-purple-600" />
              AI Project Analysis
            </DialogTitle>
            <div className="flex gap-3 mt-3">
              <Button
                onClick={runAIValidation}
                disabled={aiLoading}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
              >
                <BarChart3 className="w-4 h-4" />
                Dashboard Analysis
              </Button>
              <Button
                onClick={runCompleteApplicationAnalysis}
                disabled={aiLoading}
                size="sm"
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Zap className="w-4 h-4" />
                Complete App Analysis
              </Button>
              <Button
                onClick={() => setShowAIChat(true)}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-blue-200 hover:border-blue-300"
              >
                <Bot className="w-4 h-4" />
                Chat with AI
              </Button>
            </div>
          </DialogHeader>
          <div className="p-6">
            {aiLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
                <span className="ml-3 text-lg">Claude AI is analyzing your project...</span>
              </div>
            ) : (
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-sm bg-gray-50 dark:bg-gray-800 p-4 rounded-lg text-gray-900 dark:text-gray-100 font-medium leading-relaxed">
                  {aiAnalysis || "Click an analysis button to start comprehensive project validation"}
                </pre>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Chat Interface */}
      <AiChatInterface
        projectData={{ project, tasks, earnedValueMetrics }}
        open={showAIChat}
        onOpenChange={setShowAIChat}
      />


    </div>
  );
}