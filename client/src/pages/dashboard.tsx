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
import { TaskDetailDrawer } from "@/components/task-detail-drawer";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { AiChatInterface } from "@/components/ai-chat-interface";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { PortfolioTeaser } from "@/components/portfolio-teaser";
import { PerformanceAlertSystem } from "@/components/performance-alert-system";
import { OfflineModeBanner } from "@/components/offline-mode-banner";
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
import { Bot, Play, Loader2, BarChart3, Zap, Plus, FileText, AlertCircle, RefreshCw, AlertTriangle, Edit, TrendingUp, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { ScenarioBuilder } from "@/components/scenario-builder";
import type { Task } from "@shared/schema";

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
  const isOnline = true; // Simplified - offline mode disabled for now
  const isUsingPlaceholder = false; // Simplified - cache mode disabled for now
  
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
    return tasks.find((t: any) => t.id === selectedTaskId);
  }, [tasks, selectedTaskId]);

  // Toast notifications
  const { toast } = useToast();

  // State for Risk Management Center
  const [showScenarioBuilder, setShowScenarioBuilder] = useState(false);
  const [scenarioTask, setScenarioTask] = useState<Task | null>(null);
  const [showTaskDetailDrawer, setShowTaskDetailDrawer] = useState(false);
  const [detailTask, setDetailTask] = useState<Task | null>(null);

  // Calculate at-risk tasks
  const atRiskTasks = useMemo(() => {
    if (!tasks || tasks.length === 0) return [];
    
    const now = new Date();
    
    return tasks
      .map((task: Task) => {
        if (task.status === 'complete') return null;
        
        const taskEnd = new Date(task.endDate);
        const taskStart = new Date(task.startDate);
        
        // Handle edge cases for time calculation
        const taskDuration = taskEnd.getTime() - taskStart.getTime();
        const elapsedTime = now.getTime() - taskStart.getTime();
        
        // Prevent division by zero and handle same-day tasks
        let timeElapsed = 0;
        if (taskDuration > 0) {
          timeElapsed = elapsedTime / taskDuration;
        } else if (taskDuration === 0 && now >= taskStart) {
          // Same day task - consider it 100% elapsed if we're past the start time
          timeElapsed = 1;
        }
        
        // Handle future tasks (negative elapsed time)
        const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
        const actualProgress = task.progressPercent || 0;
        const progressGap = expectedProgress - actualProgress;
        
        // Calculate budget risk
        const budgetAllocated = parseFloat(task.estimatedCost || '0');
        const budgetUsed = parseFloat(task.actualCost || '0');
        const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;
        
        // Task is at risk if behind schedule or over budget
        const isAtRisk = progressGap > 15 || budgetOverrunPercent > 20;
        
        if (!isAtRisk) return null;
        
        // Determine risk level
        let riskLevel = 'Medium';
        if (progressGap > 30 || budgetOverrunPercent > 50) {
          riskLevel = 'Critical';
        } else if (progressGap > 20 || budgetOverrunPercent > 30) {
          riskLevel = 'High';
        }
        
        return {
          ...task,
          progressGap: Math.round(progressGap),
          expectedProgress: Math.round(expectedProgress),
          budgetOverrunPercent: Math.round(budgetOverrunPercent),
          riskLevel
        };
      })
      .filter((task): task is NonNullable<typeof task> => task !== null) // Type-safe filter
      .sort((a, b) => {
        // Sort by risk level (Critical first)
        const riskOrder = { Critical: 0, High: 1, Medium: 2 };
        return riskOrder[a.riskLevel as keyof typeof riskOrder] - riskOrder[b.riskLevel as keyof typeof riskOrder];
      });
  }, [tasks]);

  // Count risks by level
  const riskCounts = useMemo(() => {
    const counts = { Critical: 0, High: 0, Medium: 0 };
    atRiskTasks.forEach((task) => {
      if (task.riskLevel && task.riskLevel in counts) {
        counts[task.riskLevel as keyof typeof counts]++;
      }
    });
    return counts;
  }, [atRiskTasks]);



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
        budget: safeParseNumber(project.totalBudget || project.budget),
        totalBudget: safeParseNumber(project.totalBudget || project.budget),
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
        progressPercent: safeParseNumber(task.progressPercent || task.progress),
        progress: safeParseNumber(task.progressPercent || task.progress),
        // CRITICAL: Handle both string and number inputs for costs
        estimatedCost: safeParseNumber(task.estimatedCost),
        actualCost: safeParseNumber(task.actualCost),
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

  // AI Analysis Functions for New Reusable Dialog
  // Removed unused aiLoading state - AIAnalysisDialog has internal loading state

  const runDashboardAnalysis = async (): Promise<string> => {
    if (!currentProject || !tasks) {
      throw new Error('Project data not available');
    }

    const prepared = prepareDataForAnalysis(currentProject, tasks);
    
    const response = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        ...prepared,
        pageType: 'dashboard'
      })
    });

    if (!response.ok) {
      throw new Error('Dashboard analysis failed');
    }

    const data = await response.json();
    return data.analysis || 'Analysis completed successfully';
  };

  const runCompleteAppAnalysis = async (): Promise<string> => {
    if (!currentProject || !tasks) {
      throw new Error('Project data not available');
    }

    const prepared = prepareDataForAnalysis(currentProject, tasks);
    
    const response = await fetch('/api/ai/validate-complete-application', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        ...prepared,
        currentPage: 'dashboard'
      })
    });

    if (!response.ok) {
      throw new Error('Complete application analysis failed');
    }

    const data = await response.json();
    return data.analysis || 'Complete analysis completed successfully';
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
  const handleRiskAlertClick = (filterType: "scheduled" | "active" | "at-risk" | "all" | "completed") => {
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
                  onClick={() => setShowAIDialog(true)}
                  className="bg-blue-900 hover:bg-blue-800 text-white shadow-lg px-4 py-2"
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
              <Button
                onClick={() => setShowAIDialog(true)}
                className="bg-blue-900 hover:bg-blue-800 text-white shadow-lg px-4 py-2"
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
        <OfflineModeBanner />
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

            {/* Risk Management Center */}
            {atRiskTasks.length > 0 && (
              <div className="flex justify-start">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button 
                      variant="destructive" 
                      className="flex items-center gap-2 shadow-lg hover:shadow-xl transition-shadow"
                    >
                      <AlertTriangle className="h-5 w-5" />
                      Risk Management Center
                      <div className="flex items-center gap-2 ml-2">
                        {riskCounts.Critical > 0 && (
                          <Badge variant="destructive" className="bg-red-700">
                            Critical: {riskCounts.Critical}
                          </Badge>
                        )}
                        {riskCounts.High > 0 && (
                          <Badge variant="destructive" className="bg-orange-600">
                            High: {riskCounts.High}
                          </Badge>
                        )}
                        {riskCounts.Medium > 0 && (
                          <Badge variant="secondary" className="bg-yellow-600 text-white">
                            Medium: {riskCounts.Medium}
                          </Badge>
                        )}
                      </div>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[400px] p-0 bg-white dark:bg-gray-900" align="start">
                    <div className="p-4 space-y-4">
                      <h3 className="font-bold text-red-600 text-lg">
                        Schedule Delays ({atRiskTasks.length} tasks behind)
                      </h3>
                      
                      <div className="space-y-3 max-h-[500px] overflow-y-auto">
                        {atRiskTasks.slice(0, 5).map((task: any) => (
                          <Card key={task.id} className="p-4 bg-gray-50 dark:bg-gray-800 border-gray-200 dark:border-gray-700">
                            <div className="space-y-3">
                              <div className="flex justify-between items-start">
                                <div className="flex-1">
                                  <p className="font-medium text-gray-900 dark:text-gray-100">{task.name}</p>
                                  <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">{task.description}</p>
                                </div>
                                <Badge 
                                  variant={task.riskLevel === 'Critical' ? 'destructive' : task.riskLevel === 'High' ? 'secondary' : 'outline'}
                                  className={
                                    task.riskLevel === 'Critical' ? 'bg-red-600 text-white' : 
                                    task.riskLevel === 'High' ? 'bg-orange-600 text-white' : 
                                    'bg-yellow-600 text-white'
                                  }
                                >
                                  {task.riskLevel} - {task.progressGap}%
                                </Badge>
                              </div>
                              
                              <div className="space-y-1">
                                <div className="flex justify-between text-sm">
                                  <span className="text-gray-600 dark:text-gray-400">Expected Progress:</span>
                                  <span className="font-medium">{task.expectedProgress}%</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-gray-600 dark:text-gray-400">Actual Progress:</span>
                                  <span className="font-medium text-blue-600">{task.progressPercent || 0}%</span>
                                </div>
                                {task.budgetOverrunPercent > 0 && (
                                  <div className="flex justify-between text-sm">
                                    <span className="text-gray-600 dark:text-gray-400">Budget Overrun:</span>
                                    <span className="font-medium text-red-600">+{task.budgetOverrunPercent}%</span>
                                  </div>
                                )}
                              </div>
                              
                              <div className="space-y-2">
                                <div className="text-sm text-gray-600 dark:text-gray-400">
                                  Progress Gap: <span className="font-medium text-red-600">{task.progressGap}%</span> • 
                                  Due: <span className="font-medium">{new Date(task.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                                </div>
                                
                                {/* Progress Bar */}
                                <div className="relative w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                  {/* Expected progress (terracotta/orange background) */}
                                  <div 
                                    className="absolute top-0 left-0 h-full bg-orange-300 dark:bg-orange-700 opacity-50"
                                    style={{ width: `${task.expectedProgress}%` }}
                                  />
                                  {/* Actual progress (blue) */}
                                  <div 
                                    className="absolute top-0 left-0 h-full bg-blue-500 dark:bg-blue-600"
                                    style={{ width: `${task.progressPercent || 0}%` }}
                                  />
                                  {/* Gap indicator (red) */}
                                  {task.progressGap > 0 && (
                                    <div 
                                      className="absolute top-0 h-full bg-red-500 dark:bg-red-600"
                                      style={{ 
                                        left: `${task.progressPercent || 0}%`,
                                        width: `${task.progressGap}%`
                                      }}
                                    />
                                  )}
                                </div>
                              </div>
                              
                              <div className="flex gap-2 mt-3">
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="flex-1 border-gray-300 hover:border-blue-300"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDetailTask(task);
                                    setShowTaskDetailDrawer(true);
                                  }}
                                >
                                  <Edit className="h-3 w-3 mr-1" />
                                  Edit Task
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="flex-1 border-gray-300 hover:border-blue-300"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedTask(task);
                                    setShowProgressDialog(true);
                                  }}
                                >
                                  <TrendingUp className="h-3 w-3 mr-1" />
                                  Update
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="flex-1 border-purple-300 hover:border-purple-400 text-purple-700 hover:text-purple-800"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setScenarioTask(task);
                                    setShowScenarioBuilder(true);
                                  }}
                                >
                                  <Sparkles className="h-3 w-3 mr-1" />
                                  What-if
                                </Button>
                              </div>
                            </div>
                          </Card>
                        ))}
                      </div>
                      
                      {atRiskTasks.length > 5 && (
                        <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                          <Button 
                            variant="link" 
                            className="w-full text-blue-600 hover:text-blue-700"
                            onClick={() => setTaskFilter('at-risk')}
                          >
                            See All {atRiskTasks.length} At-Risk Tasks →
                          </Button>
                        </div>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            )}

            {/* Task Progress Overview */}
            <div className="task-list-section">
              <TaskListEfficient 
                tasks={tasks} 
                onEditTask={(task) => {
                  setDetailTask(task);
                  setShowTaskDetailDrawer(true);
                }} 
                initialFilter={taskFilter}
                onFilterChange={setTaskFilter}
                tradeFilter={tradeFilter || undefined}
                onTradeFilterChange={setTradeFilter}
              />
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

      {/* AI Analysis Dialog - Executive Navy Theme */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="AI Dashboard Analysis"
        analysisButtonText="Dashboard Analysis"
        runAIValidation={runDashboardAnalysis}
        runCompleteApplicationAnalysis={runCompleteAppAnalysis}
        showChatButton={true}
        onChatClick={() => setShowAIChat(true)}
      >
        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-700">
            <strong>Executive Analysis:</strong> Get comprehensive insights on project health, 
            earned value metrics, schedule performance, and risk assessment.
          </p>
        </div>
      </AIAnalysisDialog>

      {/* AI Chat Interface */}
      <AiChatInterface
        projectData={{ project, tasks, earnedValueMetrics }}
        open={showAIChat}
        onOpenChange={setShowAIChat}
      />

      {/* Task Detail Drawer */}
      <TaskDetailDrawer
        task={detailTask}
        open={showTaskDetailDrawer}
        onOpenChange={(open) => {
          setShowTaskDetailDrawer(open);
          // Clear task reference when dialog closes to prevent memory leaks
          if (!open) setDetailTask(null);
        }}
      />

      {/* Scenario Builder Modal */}
      {showScenarioBuilder && scenarioTask && (
        <Dialog 
          open={showScenarioBuilder} 
          onOpenChange={(open) => {
            setShowScenarioBuilder(open);
            // Clear task reference when dialog closes to prevent memory leaks
            if (!open) setScenarioTask(null);
          }}
        >
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-purple-600" />
                What-If Analysis: {scenarioTask.name}
              </DialogTitle>
            </DialogHeader>
            <ScenarioBuilder 
              task={scenarioTask}
              earnedValueMetrics={earnedValueMetrics}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}