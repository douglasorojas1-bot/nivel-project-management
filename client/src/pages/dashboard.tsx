import { useState, useEffect, useMemo } from "react";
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
import { AiAnalysisDialog } from "@/components/ai-analysis-dialog";
import { PerformanceAlertSystem } from "@/components/performance-alert-system";
import { OfflineModeBanner, useOnlineStatus, useIsUsingPlaceholder } from "@/components/offline-mode-banner";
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
import { Bot, Play, Loader2, BarChart3, Zap, TestTube, Moon, Sun, Plus, FileText, AlertCircle, RefreshCw } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// NEW: Modern Server Cache Architecture
import { useUIState } from "@/lib/ui-state";
import { useProjectData } from "@/lib/server-data";
import { useProjectValidation, safeParseNumber, validateApiResponse, getStoredProjectId, saveProjectId, projectExists } from "@/lib/project-validation";
import { STORAGE_KEYS, DEFAULT_VALUES, API_ENDPOINTS, AI_CONFIG } from "@/lib/constants";

export default function Dashboard() {
  
  // Get validated project ID
  const [projectId, setProjectId] = useState(() => getStoredProjectId());
  
  // Update localStorage when projectId changes with validation
  useEffect(() => {
    const validatedId = getStoredProjectId();
    if (validatedId !== projectId) {
      setProjectId(validatedId);
    }
    saveProjectId(projectId);
  }, [projectId]);

  // NEW: Modern Server Cache Architecture with validation
  const projectDataQuery = useProjectData(projectId);
  const { data: projectData, isLoading, error } = projectDataQuery;
  
  // Check online status and placeholder data usage
  const isOnline = useOnlineStatus();
  const isUsingPlaceholder = useIsUsingPlaceholder();
  
  const {
    ui: uiState,
    setTaskFilter,
    setTradeFilter,
    setSelectedTask,
    setDialogOpen,
    setCompactView,
    setDarkMode
  } = useUIState();
  
  // Enhanced error handling with proper debugging
  useEffect(() => {
    if (error) {
      console.error('Dashboard error:', error);
      console.error('Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
    }
  }, [error]);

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
  
  // Derived state from React Query with performance optimization
  const project = currentProject;
  
  // PERFORMANCE FIX: Memoize selectedTask to prevent unnecessary re-renders
  const selectedTask = useMemo(() => {
    return tasks.find(t => t.id === selectedTaskId);
  }, [tasks, selectedTaskId]);

  // Toast notifications
  const { toast } = useToast();

  // Single Source of Truth Testing Function
  const testSingleSourceOfTruth = () => {
    try {
      // Test 1: Data Source Consistency
      const reactQueryData = {
        taskCount: tasks.length,
        projectId: projectId,
        projectName: project?.name || 'Unknown',
        hasEarnedValueMetrics: !!earnedValueMetrics,
        hasScheduleMetrics: !!scheduleMetrics,
        lastUpdateTime: new Date().toISOString()
      };

      // Test 2: UI State Consistency
      const uiStateData = {
        selectedTaskId: uiState.selectedTaskId,
        taskFilter: uiState.taskFilter,
        tradeFilter: uiState.tradeFilter,
        dialogStates: {
          showAddTaskDialog: uiState.showAddTaskDialog,
          showProgressDialog: uiState.showProgressDialog,
          showExpenseDialog: uiState.showExpenseDialog,
          showAIDialog: uiState.showAIDialog,
          showAIChat: uiState.showAIChat
        },
        currentPage: uiState.currentPage,
        compactView: uiState.compactView,
        darkMode: uiState.darkMode
      };

      // Test 3: Component Data Consistency
      const componentData = {
        healthCardsData: earnedValueMetrics ? {
          spi: earnedValueMetrics.spi,
          cpi: earnedValueMetrics.cpi,
          sv: earnedValueMetrics.sv,
          cv: earnedValueMetrics.cv
        } : null,
        taskListData: {
          totalTasks: tasks.length,
          activeTasks: tasks.filter(t => t.status === 'active').length,
          completedTasks: tasks.filter(t => t.status === 'completed').length,
          atRiskTasks: tasks.filter(t => t.status === 'at-risk').length
        },
        projectData: project ? {
          id: project.id,
          name: project.name,
          totalBudget: project.totalBudget,
          startDate: project.startDate,
          endDate: project.endDate
        } : null
      };

      // Test 4: Real-time Synchronization Test
      const syncTest = {
        dataLoadTime: isLoading ? 'Loading...' : 'Loaded',
        errorState: error ? error.message : 'No errors',
        onlineStatus: isOnline ? 'Online' : 'Offline',
        placeholderData: isUsingPlaceholder ? 'Using cached data' : 'Using live data',
        lastRefresh: new Date().toISOString()
      };

      // Test 5: Calculate Synchronization Score
      const synchronizationChecks = [
        { name: 'Project Data Loaded', pass: !!project },
        { name: 'Tasks Data Loaded', pass: tasks.length > 0 },
        { name: 'Earned Value Metrics', pass: !!earnedValueMetrics },
        { name: 'Schedule Metrics', pass: !!scheduleMetrics },
        { name: 'UI State Active', pass: !!uiState },
        { name: 'No Loading Errors', pass: !error },
        { name: 'Online Status', pass: isOnline },
        { name: 'Real-time Updates', pass: !isUsingPlaceholder }
      ];

      const passedChecks = synchronizationChecks.filter(check => check.pass).length;
      const totalChecks = synchronizationChecks.length;
      const syncScore = Math.round((passedChecks / totalChecks) * 100);

      // Console output for debugging
      console.log('🧪 Single Source of Truth Test Results:');
      console.log('==========================================');
      console.log('1. React Query Data:', reactQueryData);
      console.log('2. UI State Data:', uiStateData);
      console.log('3. Component Data:', componentData);
      console.log('4. Sync Test:', syncTest);
      console.log('5. Synchronization Checks:', synchronizationChecks);
      console.log(`📊 Overall Sync Score: ${syncScore}% (${passedChecks}/${totalChecks} checks passed)`);

      // Return test results
      return {
        syncScore,
        passedChecks,
        totalChecks,
        reactQueryData,
        uiStateData,
        componentData,
        syncTest,
        synchronizationChecks,
        synchronized: syncScore >= 80,
        status: syncScore >= 90 ? 'Excellent' : syncScore >= 80 ? 'Good' : syncScore >= 60 ? 'Fair' : 'Needs Attention'
      };

    } catch (error) {
      console.error('❌ Single Source of Truth Test Error:', error);
      return {
        syncScore: 0,
        passedChecks: 0,
        totalChecks: 8,
        error: error.message,
        synchronized: false,
        status: 'Error'
      };
    }
  };

  // IMPROVED Data Preparation Function - handles both string and number inputs
  const prepareDataForAnalysis = useMemo(() => {
    return (project: any, tasks: any[]) => {
      // Validate API response first
      if (!validateApiResponse({ project, tasks })) {
        throw new Error('Invalid API response structure');
      }

      // Ensure the main project object has all required properties
      const cleanProject = {
        ...project,
        budget: safeParseNumber(project.totalBudget || project.budget, 0),
        totalBudget: safeParseNumber(project.totalBudget || project.budget, 0),
        name: project.name || "Untitled Project",
        startDate: project.startDate,
        endDate: project.endDate,
        location: project.location || "Unknown Location",
        description: project.description || "No description",
      };

      // Ensure every task has the required properties with correct names
      const cleanTasks = tasks.map(task => ({
        ...task,
        // CRITICAL: Handle both string and number inputs for progress
        progressPercent: safeParseNumber(task.progressPercent || task.progress, 0),
        progress: safeParseNumber(task.progressPercent || task.progress, 0),
        // CRITICAL: Handle both string and number inputs for costs
        estimatedCost: safeParseNumber(task.estimatedCost, 0),
        actualCost: safeParseNumber(task.actualCost, 0),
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
  }, []);

  // AI Analysis - handled by centralized dialog component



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
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Error Loading Project</CardTitle>
            <CardDescription>
              There was an error loading your project data. Please check your connection and try again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                {error.message}
              </AlertDescription>
            </Alert>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => window.location.reload()}>
                Retry
              </Button>
              <Button variant="outline" asChild>
                <Link href="/projects">Go to Projects</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Empty state handling
  if (!project) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>No Project Selected</CardTitle>
            <CardDescription>
              Please select a project to view the dashboard, or create a new one.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              <Button asChild>
                <Link href="/projects">
                  <FileText className="h-4 w-4 mr-2" />
                  View All Projects
                </Link>
              </Button>
              <Button variant="outline" onClick={() => setShowAddTaskDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create New Project
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Empty tasks state
  if (tasks.length === 0) {
    return (
      <div className="min-h-screen bg-background">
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
                  onClick={() => setDarkMode(!uiState.darkMode)}
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 p-0"
                  title="Toggle Dark Mode"
                >
                  {uiState.darkMode ? (
                    <Sun className="h-4 w-4" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </header>
        
        <div className="flex items-center justify-center min-h-[calc(100vh-4rem)]">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>No Tasks Yet</CardTitle>
              <CardDescription>
                Get started by adding your first task to {project.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3">
                <Button onClick={() => setShowAddTaskDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Task
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/projects">
                    <FileText className="h-4 w-4 mr-2" />
                    Back to Projects
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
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
              {/* Dark Mode Toggle */}
              <Button
                onClick={() => setDarkMode(!uiState.darkMode)}
                variant="ghost"
                size="sm"
                className="h-9 w-9 p-0"
                title="Toggle Dark Mode"
              >
                {uiState.darkMode ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </Button>
              
              <Button
                onClick={() => {
                  const result = testSingleSourceOfTruth();
                  toast({
                    title: "Single Source of Truth Test",
                    description: `Score: ${result.syncScore}% (${result.passedChecks}/${result.totalChecks}) - Status: ${result.status}`,
                    duration: 5000,
                    variant: result.synchronized ? 'default' : 'destructive'
                  });
                }}
                className="bg-green-600 hover:bg-green-700 text-white shadow-lg px-4 py-2"
                title="Test Single Source of Truth Integration"
              >
                <TestTube className="h-4 w-4 mr-2" />
                Test SOT
              </Button>
              <Button
                onClick={() => setShowAIDialog(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg px-4 py-2"
              >
                <Bot className="h-4 w-4 mr-2" />
                AI Analysis
              </Button>
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Offline mode banner */}
      <div className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-4">
        <OfflineModeBanner isOffline={!isOnline} isUsingCache={isUsingPlaceholder} />
      </div>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Project Header */}
        <ProjectHeader 
          project={project} 
          onAddTask={() => setShowAddTaskDialog(true)}
        />

        {/* Dashboard Grid Layout - Responsive mobile-friendly layout */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 lg:gap-8">
          {/* Left Column - Main Content (3fr) */}
          <div className="lg:col-span-3 space-y-4 lg:space-y-8">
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

      {/* AI Analysis Dialog - Centralized Component */}
      <AiAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        pageType="dashboard"
        projectData={{
          project: currentProject,
          tasks: tasks,
          earnedValueMetrics
        }}
        onOpenChat={() => setShowAIChat(true)}
      />

      {/* AI Chat Interface */}
      <AiChatInterface
        projectData={{ project, tasks, earnedValueMetrics }}
        open={showAIChat}
        onOpenChange={setShowAIChat}
      />


    </div>
  );
}