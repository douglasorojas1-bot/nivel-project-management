import { useState, Suspense, useEffect } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { CashFlowSkeleton } from "@/components/ui/component-skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText, Calendar, TrendingUp, ChevronLeft, CheckCircle2, Bot, Loader2, BarChart3, Zap } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { CashFlowForecast } from "@/components/cash-flow-forecast";
import { Navigation } from "@/components/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// NEW: Modern Server Cache Architecture
import { useProjectData, useAllProjects } from "@/lib/server-data";
import { useUIState } from "@/lib/ui-state";

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  
  // NEW: Modern Server Cache Architecture
  const { data: projectData, isLoading: projectLoading } = useProjectData(selectedProject);
  const { data: projects, isLoading: projectsLoading } = useAllProjects();
  
  const {
    ui: uiState,
    setDialogOpen
  } = useUIState();

  // Extract data from React Query response
  const currentProject = projectData?.project || null;
  const tasks = projectData?.tasks || [];
  const earnedValueMetrics = projectData?.earnedValueMetrics;
  const scheduleMetrics = projectData?.scheduleMetrics;
  const reportsData = projectData?.reportsData;
  
  const isLoading = projectLoading || projectsLoading;

  // No need for manual initialization - React Query handles it

  // Debug log for projects data
  useEffect(() => {
    console.log('📋 Reports projects data state:', {
      projects: projects || [],
      projectCount: projects?.length || 0,
      selectedProject,
      currentProject: currentProject?.name || 'None',
      isLoading,
      timestamp: new Date()
    });
  }, [projects, selectedProject, currentProject, isLoading]);

  // Derived state from React Query
  const project = currentProject;
  const showAIDialog = uiState.showAIDialog;
  
  // Log reports page data synchronization
  console.log('📊 Reports Page - Data Sync Check:', {
    projectBudget: parseFloat(project?.totalBudget || '0'),
    tasksCount: tasks.length,
    earnedValueMetrics: earnedValueMetrics
  });

  const generateReport = (format: 'pdf' | 'excel') => {
    // This would integrate with a report generation service
  };

  // AI Analysis Functions
  const runAIValidation = async () => {
    setAiLoading(true);
    setDialogOpen('showAIDialog', true);
    setAiAnalysis("");
    
    try {
      // Use the already available project data
      if (!project || !tasks) {
        throw new Error('Project data not available');
      }
      
      const response = await fetch('/api/ai/validate-dashboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: selectedProject,
          currentPage: 'reports',
          project: project,
          tasks: tasks,
          earnedValueMetrics: earnedValueMetrics
        }),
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
  };

  const runCompleteApplicationAnalysis = async () => {
    setAiLoading(true);
    setDialogOpen('showAIDialog', true);
    setAiAnalysis("");
    
    console.log('🔍 Complete Application Analysis - Starting from Reports page...');
    
    try {
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: selectedProject,
          currentPage: 'reports'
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

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (!project) {
    return <div className="text-muted-foreground">No project found</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="reports" projectId={selectedProject} />
            </div>
            <div className="flex items-center space-x-4">
              <Button
                onClick={runCompleteApplicationAnalysis}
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
        {/* Top Bar with Project Selector */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link href="/dashboard/1" className="hover:text-foreground transition-colors">
                Dashboard
              </Link>
              <span>/</span>
              <span className="text-foreground font-medium">Reports</span>
            </div>
            <div className="h-4 w-px bg-border"></div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Project:</span>
              <Select value={selectedProject.toString()} onValueChange={(value) => setSelectedProject(parseInt(value))}>
                <SelectTrigger className="w-[280px] h-9 form-input-dark">
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">
                    Active Projects
                  </div>
                  {projects?.map((proj: any) => (
                    <SelectItem key={proj.id} value={proj.id.toString()} className="py-2">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                        <span>{proj.name}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" className="btn-secondary-dark" onClick={() => generateReport('pdf')}>
              <Download className="mr-2 h-4 w-4" />
              Export PDF
            </Button>
            <Button variant="outline" className="btn-secondary-dark" onClick={() => generateReport('excel')}>
              <FileText className="mr-2 h-4 w-4" />
              Export Excel
            </Button>
          </div>
        </div>

        {/* Page Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Project Reports</h1>
          <p className="text-muted-foreground">
            Comprehensive reporting and analytics for {project?.name || 'selected project'}
          </p>
        </div>



        {/* Project Overview */}
        {project ? (
          <Card className="mb-8 shadow-medium border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-card-foreground">
                <FileText className="h-5 w-5" />
                Project Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Project:</span> {project.name}
                </div>
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Duration:</span> {formatDate(project.startDate)} - {formatDate(project.endDate)}
                </div>
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Location:</span> {project.location}
                </div>
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Total Budget:</span> {formatCurrency(parseFloat(project.totalBudget || '0'))}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Cash Flow Forecast */}
        {project && tasks ? (
          <div className="mt-8">
            <CashFlowForecast 
              tasks={tasks}
              projectStartDate={project.startDate}
              projectEndDate={project.endDate}
              projectBudget={parseFloat(project.totalBudget)}
            />
          </div>
        ) : null}
      </main>

      {/* AI Analysis Dialog */}
      <Dialog open={showAIDialog} onOpenChange={(open) => setDialogOpen('showAIDialog', open)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Bot className="h-5 w-5 mr-2 text-purple-600" />
              AI Reports Analysis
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
                Reports Analysis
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
            </div>
          </DialogHeader>
          <div className="p-6">
            {aiLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
                <span className="ml-3 text-lg">Claude AI is analyzing your reports...</span>
              </div>
            ) : (
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-sm bg-gray-50 p-4 rounded-lg text-gray-900 dark:text-gray-100 font-medium">
                  {aiAnalysis || "Click an analysis button to start comprehensive reports validation"}
                </pre>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}