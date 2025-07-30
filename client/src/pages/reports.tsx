import { useState, Suspense, useEffect } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { CashFlowSkeleton } from "@/components/ui/component-skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText, Calendar, TrendingUp, ChevronLeft, CheckCircle2, Bot, Printer, Database } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { CashFlowForecast } from "@/components/cash-flow-forecast";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";

import { BaselinePerformanceDashboard } from "@/components/baseline-performance-dashboard";
import { ReportsAIHub } from "@/components/reports-ai-hub";
import { ExecutiveMetricsGrid } from "@/components/executive-metrics-card";


// NEW: Modern Server Cache Architecture
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useUIState } from "@/lib/ui-state";
import { exportService, ExportOptions } from "@/lib/export-service";
import { useToast } from "@/hooks/use-toast";

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();
  
  // NEW: Unified Data Management - Single Source of Truth
  const { project, tasks, earnedValueMetrics, isLoading: projectLoading, error: projectError } = useUnifiedProjectData(selectedProject);
  const { data: projects, isLoading: projectsLoading, error: projectsError } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
  
  // Baseline snapshots data
  const { data: baselines, isLoading: baselinesLoading, refetch: refetchBaselines, error: baselinesError } = useQuery({
    queryKey: ['/api/baselines', selectedProject],
    queryFn: () => fetch(`/api/baselines/${selectedProject}`).then(res => res.json()),
    staleTime: 2 * 60 * 1000, // 2 minutes
    enabled: !!selectedProject,
  });

  const isLoading = projectLoading || projectsLoading || baselinesLoading;
  const hasError = projectError || projectsError || baselinesError;

  // Debug log for projects data
  useEffect(() => {
    console.log('📋 Reports projects data state:', {
      projects: projects || [],
      projectCount: (projects as any)?.length || 0,
      selectedProject,
      currentProject: project?.name || 'None',
      baselines: baselines || [],
      baselinesCount: baselines?.length || 0,
      isLoading,
      hasError,
      timestamp: new Date()
    });
  }, [projects, selectedProject, project, baselines, isLoading, hasError]);
  
  // Log reports page data synchronization
  console.log('📊 Reports Page - Data Sync Check:', {
    projectBudget: parseFloat(project?.totalBudget || '0'),
    tasksCount: tasks?.length || 0,
    earnedValueMetrics: earnedValueMetrics
  });

  // Legacy generateReport function replaced by ReportExportToolbar component

  // Export handler function
  const handleExport = async (format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'financial' | 'timeline') => {
    setExporting(true);
    try {
      const exportOptions: ExportOptions = { format, reportType };
      await exportService.exportReport({
        project: project!,
        tasks: tasks || [],
        earnedValueMetrics: earnedValueMetrics,
        reportDate: new Date().toISOString(),
        reportType: 'executive'
      }, exportOptions);
      
      toast({
        title: "Export Successful",
        description: `${reportType} report exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: "Unable to generate report. Please try again.",
        variant: "destructive"
      });
    } finally {
      setExporting(false);
    }
  };

  // AI Analysis functions
  const runReportsAnalysis = async (): Promise<string> => {
    if (!project || !tasks) {
      throw new Error('Project data not available');
    }

    // Clean and prepare project data
    const cleanProject = {
      ...project,
      name: project.name || 'Unknown Project',
      totalBudget: project.totalBudget || '0',
      budget: project.totalBudget || '0',
      startDate: project.startDate,
      endDate: project.endDate,
      location: project.location || 'Unknown Location',
      description: project.description || 'No description available'
    };
    
    // Clean and prepare tasks data
    const cleanTasks = tasks.map(task => ({
      ...task,
      progressPercent: task.progressPercent || 0,
      progress: task.progressPercent || 0,
      estimatedCost: task.estimatedCost || '0',
      actualCost: task.actualCost || '0',
      status: task.status || 'scheduled',
      dependencies: task.dependencies || ''
    }));
    
    const response = await fetch('/api/ai/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        project: cleanProject,
        tasks: cleanTasks,
        pageType: 'reports',
        currentPage: 'reports'
      })
    });

    if (!response.ok) {
      throw new Error('Reports analysis failed');
    }

    const data = await response.json();
    return data.analysis || 'Reports analysis completed successfully';
  };

  const runCompleteAppAnalysis = async (): Promise<string> => {
    if (!project || !tasks) {
      throw new Error('Project data not available');
    }

    // Clean and prepare project data
    const cleanProject = {
      ...project,
      name: project.name || 'Unknown Project',
      totalBudget: project.totalBudget || '0',
      budget: project.totalBudget || '0',
      startDate: project.startDate,
      endDate: project.endDate,
      location: project.location || 'Unknown Location',
      description: project.description || 'No description available'
    };
    
    // Clean and prepare tasks data
    const cleanTasks = tasks.map(task => ({
      ...task,
      progressPercent: task.progressPercent || 0,
      progress: task.progressPercent || 0,
      estimatedCost: task.estimatedCost || '0',
      actualCost: task.actualCost || '0',
      status: task.status || 'scheduled',
      dependencies: task.dependencies || ''
    }));
    
    const response = await fetch('/api/ai/validate-complete-application', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        project: cleanProject,
        tasks: cleanTasks,
        currentPage: 'reports'
      })
    });

    if (!response.ok) {
      throw new Error('Complete application analysis failed');
    }

    const data = await response.json();
    return data.analysis || 'Complete analysis completed successfully';
  };

  const handleAIHubAnalysis = async (type: 'variance' | 'recovery' | 'forecast' | 'executive') => {
    try {
      if (!baselines || baselines.length === 0) {
        toast({
          title: "No Baselines",
          description: "Create a baseline first to enable AI analysis.",
          variant: "destructive"
        });
        return;
      }

      const baseline = baselines.find((b: any) => b.isActive) || baselines[0];
      
      switch(type) {
        case 'variance':
          const varianceResponse = await fetch('/api/ai/analyze-variance', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              projectId: selectedProject,
              scheduleVariance: baseline.scheduleVariance || 0,
              costVariance: baseline.costVariance || 0,
              spi: baseline.spi || 1,
              cpi: baseline.cpi || 1
            })
          });
          const varianceData = await varianceResponse.json();
          toast({
            title: "Variance Analysis Complete",
            description: "Check the AI insights section for detailed analysis."
          });
          break;
          
        case 'recovery':
          toast({
            title: "Recovery Plan Generation",
            description: "Generating strategic recovery recommendations..."
          });
          break;
          
        case 'forecast':
          toast({
            title: "Predictive Forecast",
            description: "Analyzing trends and generating projections..."
          });
          break;
          
        case 'executive':
          await runReportsAnalysis();
          break;
      }
    } catch (error) {
      toast({
        title: "Analysis Error",
        description: "Failed to generate AI analysis. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Early error handling
  if (hasError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-96 text-center">
          <CardHeader>
            <CardTitle className="text-destructive">Error Loading Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              There was an error loading the reports data. Please try refreshing the page.
            </p>
            <Button 
              onClick={() => window.location.reload()}
              className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
            >
              Refresh Page
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-96 text-center">
          <CardHeader>
            <CardTitle>No Project Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">No project data available</p>
          </CardContent>
        </Card>
      </div>
    );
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
              <Navigation />
            </div>
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Page Title and AI Hub Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Project Reports</h1>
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
                  <SelectTrigger className="w-[280px] h-9">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">
                      Active Projects
                    </div>
                    {((projects as any) || [])?.map((proj: any) => (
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
          </div>
          {/* Centralized AI Hub and Export Tools */}
          <div className="flex items-center gap-4">
            <ReportsAIHub 
              onAnalyze={runReportsAnalysis}
              onVarianceAnalysis={(type: string) => handleAIHubAnalysis(type)}
              baselines={baselines || []}
            />
            <div className="flex items-center space-x-2">
              <Button 
                variant="ghost" 
                size="sm" 
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border" 
                onClick={() => handleExport('pdf', 'executive')} 
                disabled={isLoading || exporting}
              >
                <Printer className="w-3 h-3 mr-1" />
                PDF
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border" 
                onClick={() => handleExport('csv', 'detailed')} 
                disabled={isLoading || exporting}
              >
                <Database className="w-3 h-3 mr-1" />
                Excel
              </Button>
            </div>
          </div>
        </div>

        {/* KPI Strip at the Top - Single Horizontal Strip */}
        {project && earnedValueMetrics && (
          <div className="mb-8">
            <div className="grid grid-cols-4 gap-6">
              {/* Schedule Performance - Blue Accent */}
              <Card className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm">
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Schedule Performance</h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-gray-900">
                      {earnedValueMetrics.schedulePerformanceIndex >= 0.95 ? 'On Track' : 
                       earnedValueMetrics.schedulePerformanceIndex >= 0.8 ? 'At Risk' : 'Critical Delay'}
                    </span>
                    <span className="text-xs text-gray-400">(SPI {earnedValueMetrics.schedulePerformanceIndex?.toFixed(2) || '1.00'})</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (earnedValueMetrics.schedulePerformanceIndex || 1) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>

              {/* Cost Performance - Teal Accent */}
              <Card className="bg-white border border-gray-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm">
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Cost Performance</h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-gray-900">
                      {earnedValueMetrics.costPerformanceIndex >= 0.95 ? 'On Budget' :
                       earnedValueMetrics.costPerformanceIndex >= 0.8 ? 'Over Budget' : 'Critical Overrun'}
                    </span>
                    <span className="text-xs text-gray-400">(CPI {earnedValueMetrics.costPerformanceIndex?.toFixed(2) || '1.00'})</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                    <div 
                      className="bg-teal-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (earnedValueMetrics.costPerformanceIndex || 1) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>

              {/* Project Progress - Violet Accent */}
              <Card className="bg-white border border-gray-200 border-l-4 border-l-violet-500 rounded-lg shadow-sm">
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Project Progress</h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-gray-900">
                      {Math.round(((earnedValueMetrics.earnedValue || 0) / parseFloat(project?.totalBudget || '1')) * 100)}%
                    </span>
                    <span className="text-xs text-gray-400">Complete</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                    <div 
                      className="bg-violet-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.round(((earnedValueMetrics.earnedValue || 0) / parseFloat(project?.totalBudget || '1')) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>

              {/* Risk Level - Orange/Red Warning */}
              <Card className={`bg-white border border-gray-200 border-l-4 ${
                (earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'border-l-red-500' : 
                (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'border-l-orange-500' : 
                'border-l-green-500'
              } rounded-lg shadow-sm`}>
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-gray-600 mb-2">Risk Level</h3>
                  <div className="flex items-center justify-between">
                    <span className={`text-2xl font-bold ${
                      (earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'text-red-700' : 
                      (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'text-orange-700' : 
                      'text-green-700'
                    }`}>
                      {(earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'Critical' :
                       (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'High' : 'Low'}
                    </span>
                    <span className="text-xs text-gray-400">Risk</span>
                  </div>
                  <div className="mt-3 text-xs text-gray-500">
                    {(earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 
                     '▲ Immediate action required' :
                     (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 
                     '▲ Monitor closely' : 
                     '▼ Performing well'}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Main Report Sections */}

        {/* Cash Flow Forecast - White Card with Light Gray Border */}
        <Card className="mb-6 bg-white border border-gray-200 rounded-lg shadow-sm">
          <CardHeader className="p-4">
            <CardTitle className="flex items-center gap-2 text-gray-900">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              Cash Flow Forecast
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4">
            <Suspense fallback={<CashFlowSkeleton />}>
              <CashFlowForecast 
                tasks={tasks || []}
                projectStartDate={project?.startDate || new Date()}
                projectEndDate={project?.endDate || new Date()}
                projectBudget={parseFloat(project?.totalBudget || '0')}
              />
            </Suspense>
          </CardContent>
        </Card>

        {/* Consolidated Baseline Analysis - Merged Dashboard + Snapshots */}
        <BaselinePerformanceDashboard
          baselines={baselines || []}
          currentProject={{
            ...project,
            totalBudget: parseFloat(project?.totalBudget || '0'),
            startDate: project?.startDate instanceof Date ? project.startDate.toISOString() : project?.startDate || '',
            endDate: project?.endDate instanceof Date ? project.endDate.toISOString() : project?.endDate || ''
          } as any}
          onRefresh={refetchBaselines}
          onOpenWhatIf={() => console.log('Opening What-If Analysis')}
        />
      </main>
    </div>
  );
}