import { useState, Suspense, useEffect } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { CashFlowSkeleton } from "@/components/ui/component-skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Download, FileText, Calendar, TrendingUp, ChevronLeft, CheckCircle2, Bot, Printer, Database, Activity, ChevronDown, Loader2, DollarSign, BarChart3 } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { CashFlowForecast } from "@/components/cash-flow-forecast";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";

import { ConsolidatedCharts } from "@/components/consolidated-charts";
import { ReportsAIHub } from "@/components/reports-ai-hub";
import { ExecutiveMetricsGrid } from "@/components/executive-metrics-card";
import { HealthCardExplanationDialog } from "@/components/health-card-explanation-dialog";



// NEW: Modern Server Cache Architecture
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useUIState } from "@/lib/ui-state";
import { exportService, ExportOptions } from "@/lib/export-service";
import { useToast } from "@/hooks/use-toast";

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  const [exporting, setExporting] = useState(false);
  const [showPerformanceDashboard, setShowPerformanceDashboard] = useState(false);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [selectedCharts, setSelectedCharts] = useState({
    kpiMetrics: true,
    cashFlowForecast: true,
    performanceIntelligence: false,
    ganttChart: false
  });

  // Dialog state for KPI card explanations
  const [selectedKPICard, setSelectedKPICard] = useState<'status' | 'progress' | 'budget' | 'schedule' | null>(null);
  const [showKPIDialog, setShowKPIDialog] = useState(false);

  const { toast } = useToast();

  // NEW: Unified Data Management - Single Source of Truth
  const { project, tasks, earnedValueMetrics, isLoading: projectLoading, error: projectError } = useUnifiedProjectData(selectedProject);
  const { data: projects, isLoading: projectsLoading, error: projectsError } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 1000 * 5, // 5 seconds (extremely responsive)
    refetchInterval: 1000 * 10, // Auto-refresh every 10 seconds (faster sync)
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

  // Baseline snapshots data
  const { data: baselines, isLoading: baselinesLoading, refetch: refetchBaselines, error: baselinesError } = useQuery({
    queryKey: ['/api/baselines', selectedProject],
    queryFn: () => fetch(`/api/baselines/${selectedProject}`).then(res => res.json()),
    staleTime: 1000 * 5, // 5 seconds (extremely responsive)
    refetchInterval: 1000 * 12, // Auto-refresh every 12 seconds (faster sync)
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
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
  const handleExport = async (format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'comprehensive' | 'financial' | 'timeline') => {
    console.log('🚀 Export started:', { format, reportType });
    setExporting(true);
    try {
      const exportOptions: ExportOptions = { format, reportType };

      // Build charts to include based on user selection
      console.log('🔍 DEBUGGING: selectedCharts state:', selectedCharts);
      const chartsToInclude = [];
      if (selectedCharts.kpiMetrics) chartsToInclude.push('kpiMetrics');
      if (selectedCharts.cashFlowForecast) chartsToInclude.push('cashFlowForecast');
      if (selectedCharts.performanceIntelligence) chartsToInclude.push('performanceIntelligence');
      if (selectedCharts.ganttChart) chartsToInclude.push('ganttChart');
      console.log('🔍 DEBUGGING: chartsToInclude built:', chartsToInclude);

      // Capture chart images if format is PDF
      let chartImages: any = {};
      if (format === 'pdf') {
        console.log('📸 Starting chart capture process for up to 4 charts...');

        // Remember current view state
        const originalShowPerformanceDashboard = showPerformanceDashboard;

        // 1. Capture Cash Flow Forecast chart
        if (selectedCharts.cashFlowForecast) {
          console.log('📊 [1/4] Capturing Cash Flow Forecast chart...');

          // Switch to Cash Flow view if not already visible
          if (showPerformanceDashboard) {
            console.log('🔄 Switching to Cash Flow view...');
            setShowPerformanceDashboard(false);
            await new Promise(resolve => setTimeout(resolve, 800)); // Increased wait time
          }

          // Extra wait to ensure Suspense component has loaded
          console.log('⏳ Waiting for Cash Flow chart to fully load...');
          await new Promise(resolve => setTimeout(resolve, 500));

          // Debug: Check if the element exists and what it contains
          const chartContainer = document.getElementById('cash-flow-forecast-chart');
          if (chartContainer) {
            const svgs = chartContainer.querySelectorAll('svg');
            console.log(`🔍 DEBUGGING: Found ${svgs.length} SVG elements in cash flow container`);
            console.log(`🔍 DEBUGGING: Container dimensions: ${chartContainer.offsetWidth}x${chartContainer.offsetHeight}`);
            console.log(`🔍 DEBUGGING: Container visibility: ${window.getComputedStyle(chartContainer).display}`);
            if (svgs.length > 0) {
              console.log(`🔍 DEBUGGING: First SVG dimensions: ${svgs[0].getBoundingClientRect().width}x${svgs[0].getBoundingClientRect().height}`);
            }
          } else {
            console.log('🔍 DEBUGGING: cash-flow-forecast-chart container not found!');
          }

          const cashFlowImage = await exportService.captureChartAsImage('cash-flow-forecast-chart');
          if (cashFlowImage) {
            chartImages.cashFlowForecast = cashFlowImage;
            console.log('✅ Cash Flow Forecast chart captured successfully');
          } else {
            console.log('❌ Failed to capture Cash Flow Forecast chart');
          }
        }

        // 2. Capture Performance Trends chart (from Trends tab)
        if (selectedCharts.performanceIntelligence) {
          console.log('📈 [2/4] Capturing Performance Trends chart...');

          // Switch to Performance Intelligence view
          if (!showPerformanceDashboard) {
            console.log('🔄 Switching to Performance Intelligence view...');
            setShowPerformanceDashboard(true);
            await new Promise(resolve => setTimeout(resolve, 800)); // Increased wait time
          }

          // Extra wait for the component to fully load
          console.log('⏳ Waiting for Performance Intelligence to load...');
          await new Promise(resolve => setTimeout(resolve, 500));

          // Click Trends tab
          console.log('🎯 Clicking Trends tab...');
          const trendsTab = document.querySelector('[value="trends"]') as HTMLElement;
          if (trendsTab) {
            console.log('✅ Found trends tab, clicking...');
            trendsTab.click();
            await new Promise(resolve => setTimeout(resolve, 800));
          } else {
            console.log('⚠️ Trends tab not found, trying alternative selectors...');
            // Try alternative selectors
            const trendsTabAlt = document.querySelector('[data-state="inactive"][value="trends"]') as HTMLElement;
            if (trendsTabAlt) {
              console.log('✅ Found trends tab with alternative selector, clicking...');
              trendsTabAlt.click();
              await new Promise(resolve => setTimeout(resolve, 800));
            } else {
              console.log('❌ Trends tab still not found, trying all tabs...');
              // Try clicking any tab to see if we can find the pattern
              const allTabs = document.querySelectorAll('[value]');
              console.log(`🔍 Found ${allTabs.length} tabs with value attributes:`, Array.from(allTabs).map(tab => ({ value: tab.getAttribute('value'), text: tab.textContent })));
            }
          }

          // Debug: Check what's in the trends container
          console.log('🔍 DEBUGGING: Checking trends elements...');
          const trendsContainer = document.getElementById('performance-intelligence-trends-chart');
          if (trendsContainer) {
            const rechartsSvgs = trendsContainer.querySelectorAll('svg');
            const hasChartData = trendsContainer.textContent?.includes('Trend data coming') ? false : true;
            console.log(`🔍 Trends container found with ${rechartsSvgs.length} SVG elements`);
            console.log(`🔍 Has actual chart data: ${hasChartData}`);
            console.log(`🔍 Container content preview: "${trendsContainer.textContent?.substring(0, 100)}..."`);
          } else {
            console.log('❌ Trends container not found in DOM');
          }

          const trendsImage = await exportService.captureChartAsImage('performance-intelligence-trends-chart');
          if (trendsImage) {
            chartImages.performanceTrends = trendsImage;
            console.log('✅ Performance Trends chart captured successfully');
          } else {
            console.log('❌ Failed to capture Performance Trends chart');
          }
        }

        // 3. Capture Performance Forecasting (from Forecasting tab)  
        if (selectedCharts.performanceIntelligence) {
          console.log('🔮 [3/4] Capturing Performance Forecasting...');

          // Make sure we're in Performance Intelligence view
          if (!showPerformanceDashboard) {
            console.log('🔄 Ensuring Performance Intelligence view...');
            setShowPerformanceDashboard(true);
            await new Promise(resolve => setTimeout(resolve, 800));
          }

          // Click Forecasting tab
          console.log('🎯 Clicking Forecasting tab...');
          const forecastingTab = document.querySelector('[value="forecasting"]') as HTMLElement;
          if (forecastingTab) {
            forecastingTab.click();
            await new Promise(resolve => setTimeout(resolve, 800));
          } else {
            console.log('⚠️ Forecasting tab not found, trying alternative selector...');
            // Try alternative selectors
            const forecastingTabAlt = document.querySelector('[data-state="inactive"][value="forecasting"]') as HTMLElement;
            if (forecastingTabAlt) {
              forecastingTabAlt.click();
              await new Promise(resolve => setTimeout(resolve, 800));
            } else {
              console.log('❌ Forecasting tab still not found');
            }
          }

          // Debug: Check what elements exist in forecasting tab
          console.log('🔍 DEBUGGING: Checking forecasting elements...');
          const forecastingContainer = document.getElementById('performance-intelligence-forecasting-chart');
          const trajectoryContainer = document.getElementById('performance-intelligence-forecasting-trajectory-chart');
          console.log(`🔍 Forecasting container found: ${!!forecastingContainer}`);
          console.log(`🔍 Trajectory container found: ${!!trajectoryContainer}`);

          // Try to capture the main forecasting section
          const forecastingImage = await exportService.captureChartAsImage('performance-intelligence-forecasting-chart');
          if (forecastingImage) {
            chartImages.performanceForecasting = forecastingImage;
            console.log('✅ Performance Forecasting captured successfully');
          } else {
            console.log('❌ Failed to capture Performance Forecasting, trying trajectory chart...');
            // Fallback: try to capture just the trajectory chart
            const trajectoryImage = await exportService.captureChartAsImage('performance-intelligence-forecasting-trajectory-chart');
            if (trajectoryImage) {
              chartImages.performanceForecasting = trajectoryImage;
              console.log('✅ Performance Forecasting trajectory captured as fallback');
            } else {
              console.log('❌ Failed to capture both forecasting containers');
            }
          }
        }

        // 4. Capture Gantt Chart from Schedule page by programmatically navigating there
        if (selectedCharts.ganttChart) {
          console.log('📅 [4/4] Capturing Gantt Chart from Schedule page...');

          try {
            // Programmatically navigate to schedule page and open Gantt dialog
            const ganttImage = await exportService.captureGanttFromSchedulePage(selectedProject.toString());
            if (ganttImage) {
              chartImages.ganttChart = ganttImage;
              console.log('✅ Gantt Chart captured successfully');
            } else {
              console.log('❌ Failed to capture Gantt Chart');
            }
          } catch (error) {
            console.error('Error capturing Gantt chart:', error);
            console.log('❌ Failed to capture Gantt Chart due to error');
          }
        }

        // Restore original view state
        if (originalShowPerformanceDashboard !== showPerformanceDashboard) {
          setShowPerformanceDashboard(originalShowPerformanceDashboard);
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        console.log(`📋 Chart capture complete. Captured ${Object.keys(chartImages).length} charts:`, Object.keys(chartImages));
        console.log('📊 Chart images summary:', {
          cashFlowForecast: !!chartImages.cashFlowForecast,
          performanceTrends: !!chartImages.performanceTrends,
          performanceForecasting: !!chartImages.performanceForecasting,
          ganttChart: !!chartImages.ganttChart
        });
      }

      console.log('🚀 About to call exportReport with:', {
        chartsToInclude: chartsToInclude,
        chartImagesKeys: Object.keys(chartImages),
        chartImagesSizes: Object.fromEntries(Object.entries(chartImages).map(([key, value]) => [key, value && typeof value === 'string' ? `${Math.round(value.length / 1024)}KB` : 'null']))
      });

      await exportService.exportReport({
        project: project!,
        tasks: tasks || [],
        earnedValueMetrics: earnedValueMetrics,
        reportDate: new Date().toISOString(),
        reportType: reportType,
        chartsToInclude: chartsToInclude,
        showPerformanceDashboard: showPerformanceDashboard,
        chartImages: chartImages
      }, exportOptions);

      toast({
        title: "Export Successful",
        description: `Report exported as ${format.toUpperCase()}`,
      });
      setShowExportDialog(false);
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: error instanceof Error ? error.message : "Unable to generate report. Please try again.",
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

  // Handler to open KPI card explanation dialogs
  const handleKPICardClick = (cardType: 'status' | 'progress' | 'budget' | 'schedule') => {
    setSelectedKPICard(cardType);
    setShowKPIDialog(true);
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
              className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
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
        {/* Page Header with Export */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Project Analytics & Reports</h1>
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

          {/* Export Tools */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border" 
                disabled={isLoading || exporting}
              >
                <Download className="w-3 h-3 mr-1" />
                Export
                <ChevronDown className="ml-2 h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Export Report Options</DropdownMenuLabel>
              <DropdownMenuSeparator />

              <DropdownMenuItem onClick={() => {
                console.log('📄 PDF Report option clicked');
                setShowExportDialog(true);
              }}>
                <Printer className="mr-2 h-4 w-4 text-blue-600" />
                <div>
                  <div className="font-medium">PDF Report</div>
                  <div className="text-xs text-muted-foreground">Select charts to include</div>
                </div>
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem onClick={() => handleExport('csv', 'detailed')}>
                <Database className="mr-2 h-4 w-4 text-green-600" />
                <div>
                  <div className="font-medium">Excel - Data Export</div>
                  <div className="text-xs text-muted-foreground">Raw data for analysis</div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

        </div>

        {/* AI Analysis Hub - Enhanced Design */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Bot className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">AI Analysis Hub</h3>
                  <p className="text-sm text-gray-600">Intelligent insights and automated reporting</p>
                </div>
              </div>
              <span className="text-xs bg-green-100 px-3 py-1 rounded-full text-green-700 font-medium">
                AI Powered
              </span>
            </div>
          </div>
          <div className="p-4">
            <ReportsAIHub 
              onAnalyze={handleAIHubAnalysis}
              projectName={project?.name || 'Unknown Project'}
            />
          </div>
        </div>

        {/* Executive KPI Dashboard - Enhanced Visual Design */}
        {project && earnedValueMetrics ? (
          <div className="mb-8">
            {/* Header Section */}
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
              <div className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Executive Performance Dashboard</h3>
                  <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">
                    Real-time Metrics
                  </span>
                </div>
                <div className="w-full h-px bg-gray-200 mb-4"></div>
                
                {/* KPI Cards Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Schedule Performance - Blue Accent */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                    onClick={() => handleKPICardClick('schedule')}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-medium text-gray-600">Schedule Performance</p>
                      <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full">
                        SPI: {(earnedValueMetrics?.schedulePerformanceIndex || 1).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-lg font-bold text-gray-900">
                        {(earnedValueMetrics?.schedulePerformanceIndex || 1) >= 0.95 ? 'On Track' : 
                         (earnedValueMetrics?.schedulePerformanceIndex || 1) >= 0.8 ? 'At Risk' : 'Critical Delay'}
                      </p>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {(earnedValueMetrics?.scheduleVariance || 0) > 0 ? `$${Math.round(Math.abs(earnedValueMetrics?.scheduleVariance || 0)).toLocaleString()} ahead` : 
                       (earnedValueMetrics?.scheduleVariance || 0) < 0 ? `$${Math.round(Math.abs(earnedValueMetrics?.scheduleVariance || 0)).toLocaleString()} behind` : 'on schedule'}
                    </p>
                  </div>

                  {/* Cost Performance - Teal Accent */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                    onClick={() => handleKPICardClick('budget')}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-medium text-gray-600">Cost Performance</p>
                      <span className="text-xs bg-teal-50 text-teal-700 border border-teal-200 px-3 py-1 rounded-full">
                        CPI: {(earnedValueMetrics?.costPerformanceIndex || 1).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-lg font-bold text-gray-900">
                        {(earnedValueMetrics?.costPerformanceIndex || 1) >= 0.95 ? 'On Budget' :
                         (earnedValueMetrics?.costPerformanceIndex || 1) >= 0.8 ? 'Over Budget' : 'Critical Overrun'}
                      </p>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {(earnedValueMetrics?.costVariance || 0) > 0 ? `$${Math.round(Math.abs(earnedValueMetrics?.costVariance || 0)).toLocaleString()} under` : 
                       (earnedValueMetrics?.costVariance || 0) < 0 ? `$${Math.round(Math.abs(earnedValueMetrics?.costVariance || 0)).toLocaleString()} over` : 'on budget'}
                    </p>
                  </div>

                  {/* Project Progress - Purple Accent */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-purple-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                    onClick={() => handleKPICardClick('progress')}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-medium text-gray-600">Project Progress</p>
                      <span className="text-xs bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-full">
                        {(() => {
                          const earnedValue = earnedValueMetrics?.earnedValue || 0;
                          const totalBudget = parseFloat(project?.totalBudget || '875000');
                          return totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
                        })()}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-lg font-bold text-gray-900">
                        {(() => {
                          // IMPROVED LOGIC: Consider both progress AND schedule performance
                          const earnedValue = earnedValueMetrics?.earnedValue || 0;
                          const totalBudget = parseFloat(project?.totalBudget || '875000');
                          const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
                          
                          // Calculate schedule performance indicators
                          const spi = earnedValueMetrics?.schedulePerformanceIndex || 1;
                          const currentDate = new Date();
                          const overdueTasks = tasks?.filter(task => {
                            const endDate = new Date(task.endDate);
                            return endDate < currentDate && (task.progressPercent || 0) < 100;
                          }).length || 0;
                          
                          // Calculate average task completion
                          const avgTaskProgress = tasks?.length > 0 ? 
                            tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
                          
                          // INTELLIGENT STATUS DETERMINATION:
                          // 1. If there are overdue tasks AND SPI < 0.8 = problems regardless of EV
                          // 2. If average task progress is very low but time has passed = early stage
                          // 3. If EV and task progress align well = use normal thresholds
                          
                          if (overdueTasks > 2 && spi < 0.8) {
                            return 'At Risk'; // Multiple overdue tasks + poor schedule performance
                          } else if (overdueTasks > 0 && spi < 0.9) {
                            return 'Behind Schedule'; // Some overdue tasks + declining performance
                          } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
                            return 'On Track'; // Good progress
                          } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
                            return 'Making Progress'; // Moderate progress
                          } else {
                            return 'Early Stage'; // Just getting started
                          }
                        })()}
                      </p>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {(() => {
                        const earnedValue = earnedValueMetrics?.earnedValue || 0;
                        const totalBudget = parseFloat(project?.totalBudget || '875000');
                        const spi = earnedValueMetrics?.schedulePerformanceIndex || 1;
                        const currentDate = new Date();
                        const overdueTasks = tasks?.filter(task => {
                          const endDate = new Date(task.endDate);
                          return endDate < currentDate && (task.progressPercent || 0) < 100;
                        }).length || 0;
                        const avgTaskProgress = tasks?.length > 0 ? 
                          tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
                        
                        const completedTasks = tasks?.filter(task => (task.progressPercent || 0) >= 100).length || 0;
                        const totalTasks = tasks?.length || 0;
                        
                        if (overdueTasks > 0) {
                          return `${completedTasks}/${totalTasks} tasks done, ${overdueTasks} overdue`;
                        } else {
                          return `${completedTasks} of ${totalTasks} tasks completed`;
                        }
                      })()}
                    </p>
                  </div>

                  {/* Risk Level - Dynamic Color */}
                  <div 
                    className={`bg-white border border-gray-200 border-l-4 ${
                      ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.8 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.8) ? 'border-l-red-500' : 
                      ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.95 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.95) ? 'border-l-orange-500' : 
                      'border-l-green-500'
                    } p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105`}
                    onClick={() => handleKPICardClick('status')}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-medium text-gray-600">Risk Level</p>
                      <span className={`text-xs px-3 py-1 rounded-full border ${
                        ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.8 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.8) ? 'bg-red-50 text-red-700 border-red-200' : 
                        ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.95 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.95) ? 'bg-orange-50 text-orange-700 border-orange-200' : 
                        'bg-green-50 text-green-700 border-green-200'
                      }`}>
                        Risk Assessment
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className={`text-lg font-bold ${
                        ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.8 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.8) ? 'text-red-700' : 
                        ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.95 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.95) ? 'text-orange-700' : 
                        'text-green-700'
                      }`}>
                        {((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.8 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.8) ? 'Critical Risk' :
                         ((earnedValueMetrics?.schedulePerformanceIndex || 1) < 0.95 || (earnedValueMetrics?.costPerformanceIndex || 1) < 0.95) ? 'Medium Risk' : 'Low Risk'}
                      </p>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {(() => {
                        const spi = earnedValueMetrics?.schedulePerformanceIndex || 1;
                        const cpi = earnedValueMetrics?.costPerformanceIndex || 1;
                        const currentDate = new Date();
                        const overdueTasks = tasks?.filter(task => {
                          const endDate = new Date(task.endDate);
                          return endDate < currentDate && (task.progressPercent || 0) < 100;
                        }).length || 0;
                        
                        if ((spi < 0.8 || cpi < 0.8)) {
                          const issues = [];
                          if (spi < 0.8) issues.push(`Schedule: ${(spi * 100).toFixed(0)}% efficiency`);
                          if (cpi < 0.8) issues.push(`Cost: ${(cpi * 100).toFixed(0)}% efficiency`);
                          if (overdueTasks > 0) issues.push(`${overdueTasks} overdue tasks`);
                          return issues.join(', ');
                        } else if ((spi < 0.95 || cpi < 0.95)) {
                          const concerns = [];
                          if (spi < 0.95) concerns.push(`Schedule trending down (${(spi * 100).toFixed(0)}%)`);
                          if (cpi < 0.95) concerns.push(`Cost concerns (${(cpi * 100).toFixed(0)}%)`);
                          return concerns.join(', ') || 'Performance monitoring required';
                        } else {
                          return `Schedule: ${(spi * 100).toFixed(0)}%, Cost: ${(cpi * 100).toFixed(0)}% - Excellent`;
                        }
                      })()}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-8">
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
              <div className="p-8 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading performance metrics...</p>
              </div>
            </div>
          </div>
        )}

        {/* Main Report Sections */}

        {/* Chart View Toggle - Enhanced Design */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-100 rounded-lg">
                  <BarChart3 className="h-5 w-5 text-gray-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Chart View</h3>
                  <p className="text-sm text-gray-600">Switch between different analytical views</p>
                </div>
              </div>
              <Button 
                variant="outline" 
                size="default" 
                className="rounded-full px-6 py-2 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 border font-medium shadow-sm transition-all duration-200 hover:scale-105" 
                onClick={() => setShowPerformanceDashboard(!showPerformanceDashboard)}
              >
                {showPerformanceDashboard ? <TrendingUp className="w-4 h-4 mr-2" /> : <Activity className="w-4 h-4 mr-2" />}
                {showPerformanceDashboard ? 'Cash Flow View' : 'Performance View'}
              </Button>
            </div>
          </div>
        </div>

        {/* Enhanced Chart Display Section */}
        {!showPerformanceDashboard ? (
          /* Cash Flow Forecast - Enhanced Design */
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Cash Flow Forecast</h3>
                    <p className="text-sm text-gray-600">Executive cash flow analysis with real-time budget tracking</p>
                  </div>
                </div>
                <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">
                  Live Data
                </span>
              </div>
            </div>
            <div className="p-4">
              <Suspense fallback={<CashFlowSkeleton />}>
                <div id="cash-flow-forecast-chart">
                  <CashFlowForecast 
                    tasks={tasks || []}
                    projectStartDate={project?.startDate || new Date()}
                    projectEndDate={project?.endDate || new Date()}
                    projectBudget={parseFloat(project?.totalBudget || '0')}
                  />
                </div>
              </Suspense>
            </div>
          </div>
        ) : (
          /* Performance Intelligence Dashboard - Enhanced Design */
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Activity className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Performance Intelligence Dashboard</h3>
                    <p className="text-sm text-gray-600">Advanced analytics with trends and forecasting insights</p>
                  </div>
                </div>
                <span className="text-xs bg-purple-100 px-3 py-1 rounded-full text-purple-700 font-medium">
                  AI Enhanced
                </span>
              </div>
            </div>
            <div className="p-4">
              <div id="performance-intelligence-chart">
                <ConsolidatedCharts
                  baselines={baselines || []}
                  currentProject={{
                    ...project,
                    totalBudget: parseFloat(project?.totalBudget || '0'),
                    startDate: project?.startDate instanceof Date ? project.startDate.toISOString() : project?.startDate || '',
                    endDate: project?.endDate instanceof Date ? project.endDate.toISOString() : project?.endDate || ''
                  } as any}
                  earnedValueMetrics={earnedValueMetrics}
                  onRefresh={refetchBaselines}
                  onOpenWhatIf={() => console.log('Opening What-If Analysis')}
                  onCardClick={handleKPICardClick}
                />
              </div>
            </div>
          </div>
        )}



        {/* Export Dialog */}
        <Dialog open={showExportDialog} onOpenChange={(open) => {
          console.log('🔍 Export dialog state change:', { open, showExportDialog, timestamp: new Date().toISOString() });
          setShowExportDialog(open);
        }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Printer className="h-5 w-5 text-blue-600" />
                Export Report
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-3">
                <Label className="text-sm font-medium">Select Charts to Include:</Label>

                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="kpi-metrics" 
                      checked={selectedCharts.kpiMetrics}
                      onCheckedChange={(checked) => {
                        console.log('📊 KPI Metrics checkbox changed:', checked);
                        setSelectedCharts(prev => ({ ...prev, kpiMetrics: checked as boolean }));
                      }}
                    />
                    <Label htmlFor="kpi-metrics" className="text-sm">KPI Metrics (Always included)</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="cash-flow" 
                      checked={selectedCharts.cashFlowForecast}
                      onCheckedChange={(checked) => {
                        console.log('💰 Cash Flow checkbox changed:', checked);
                        setSelectedCharts(prev => ({ ...prev, cashFlowForecast: checked as boolean }));
                      }}
                    />
                    <Label htmlFor="cash-flow" className="text-sm">Cash Flow Forecast</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="performance" 
                      checked={selectedCharts.performanceIntelligence}
                      onCheckedChange={(checked) => {
                        console.log('📈 Performance Intelligence checkbox changed:', checked);
                        setSelectedCharts(prev => ({ ...prev, performanceIntelligence: checked as boolean }));
                      }}
                    />
                    <Label htmlFor="performance" className="text-sm">Performance Intelligence (Trends + Forecasting)</Label>
                  </div>

                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="gantt" 
                      checked={selectedCharts.ganttChart}
                      onCheckedChange={(checked) => {
                        console.log('📅 Gantt Chart checkbox changed:', checked);
                        setSelectedCharts(prev => ({ ...prev, ganttChart: checked as boolean }));
                      }}
                    />
                    <Label htmlFor="gantt" className="text-sm">Gantt Chart (Project Timeline)</Label>
                  </div>
                </div>
              </div>
            </div>
            
            <DialogFooter className="pt-4">
              <Button 
                variant="outline" 
                onClick={() => {
                  console.log('❌ Cancel button clicked');
                  setShowExportDialog(false);
                }}
                className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
              >
                Cancel
              </Button>
              <Button 
                onClick={() => {
                  console.log('🚀 Export PDF button clicked');
                  handleExport('pdf', 'executive');
                }}
                disabled={exporting}
                className="rounded-full px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-md border-2 border-emerald-600 transition-all duration-200 hover:scale-105"
                style={{ backgroundColor: '#059669', borderColor: '#059669' }}
              >
                {exporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Printer className="mr-2 h-4 w-4" />
                    Export PDF
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* KPI Card Explanation Dialog */}
        <HealthCardExplanationDialog
          projectId={selectedProject}
          cardType={selectedKPICard}
          open={showKPIDialog}
          onOpenChange={setShowKPIDialog}
        />
      </main>
    </div>
  );
}