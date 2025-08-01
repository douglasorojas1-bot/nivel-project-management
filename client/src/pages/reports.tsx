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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, FileText, Calendar, TrendingUp, ChevronLeft, CheckCircle2, Bot, Printer, Database, Activity, ChevronDown, Loader2, DollarSign } from "lucide-react";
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
  const handleExport = async (format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'comprehensive' | 'financial' | 'timeline') => {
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
              
              <DropdownMenuItem onClick={() => setShowExportDialog(true)}>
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

        {/* AI Analysis Hub - Prominent Placement */}
        <div className="mb-6">
          <ReportsAIHub 
            onAnalyze={handleAIHubAnalysis}
            projectName={project?.name || 'Unknown Project'}
          />
        </div>

        {/* KPI Strip at the Top - Single Horizontal Strip */}
        {project && earnedValueMetrics && (
          <div className="mb-8">
            <div className="grid grid-cols-4 gap-6">
              {/* Schedule Performance - Blue Accent - Clickable */}
              <Card 
                className="bg-white border border-blue-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                onClick={() => handleKPICardClick('schedule')}
              >
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-black mb-2 flex items-center justify-between">
                    Schedule Performance
                    <span className="text-xs text-blue-500 opacity-70">Click for details</span>
                  </h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-black">
                      {earnedValueMetrics.schedulePerformanceIndex >= 0.95 ? 'On Track' : 
                       earnedValueMetrics.schedulePerformanceIndex >= 0.8 ? 'At Risk' : 'Critical Delay'}
                    </span>
                    <span className="text-xs text-blue-600">(SPI {earnedValueMetrics.schedulePerformanceIndex?.toFixed(2) || '1.00'})</span>
                  </div>
                  <div className="w-full bg-blue-100 rounded-full h-2 mt-3">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (earnedValueMetrics.schedulePerformanceIndex || 1) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>

              {/* Cost Performance - Teal Accent - Clickable */}
              <Card 
                className="bg-white border border-teal-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                onClick={() => handleKPICardClick('budget')}
              >
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-black mb-2 flex items-center justify-between">
                    Cost Performance
                    <span className="text-xs text-teal-500 opacity-70">Click for details</span>
                  </h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-black">
                      {earnedValueMetrics.costPerformanceIndex >= 0.95 ? 'On Budget' :
                       earnedValueMetrics.costPerformanceIndex >= 0.8 ? 'Over Budget' : 'Critical Overrun'}
                    </span>
                    <span className="text-xs text-teal-600">(CPI {earnedValueMetrics.costPerformanceIndex?.toFixed(2) || '1.00'})</span>
                  </div>
                  <div className="w-full bg-teal-100 rounded-full h-2 mt-3">
                    <div 
                      className="bg-teal-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, (earnedValueMetrics.costPerformanceIndex || 1) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>

              {/* Project Progress - Violet Accent - Clickable */}
              <Card 
                className="bg-white border border-violet-200 border-l-4 border-l-violet-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                onClick={() => handleKPICardClick('progress')}
              >
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-black mb-2 flex items-center justify-between">
                    Project Progress
                    <span className="text-xs text-violet-500 opacity-70">Click for details</span>
                  </h3>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-black">
                      {Math.round(((earnedValueMetrics.earnedValue || 0) / parseFloat(project?.totalBudget || '1')) * 100)}%
                    </span>
                    <span className="text-xs text-violet-600">Complete</span>
                  </div>
                  <div className="w-full bg-violet-100 rounded-full h-2 mt-3">
                    <div 
                      className="bg-violet-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${Math.round(((earnedValueMetrics.earnedValue || 0) / parseFloat(project?.totalBudget || '1')) * 100)}%` }}
                    ></div>
                  </div>
                </CardContent>
              </Card>

              {/* Risk Level - Orange/Red Warning - Clickable */}
              <Card 
                className={`bg-white border ${
                  (earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'border-red-200 border-l-red-500' : 
                  (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'border-orange-200 border-l-orange-500' : 
                  'border-green-200 border-l-green-500'
                } border-l-4 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('status')}
              >
                <CardContent className="p-4">
                  <h3 className="text-sm font-medium text-black mb-2 flex items-center justify-between">
                    Risk Level
                    <span className={`text-xs opacity-70 ${
                      (earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'text-red-500' : 
                      (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'text-orange-500' : 
                      'text-green-500'
                    }`}>Click for details</span>
                  </h3>
                  <div className="flex items-center justify-between">
                    <span className={`text-2xl font-bold ${
                      (earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'text-red-700' : 
                      (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'text-orange-700' : 
                      'text-green-700'
                    }`}>
                      {(earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'Critical' :
                       (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'High' : 'Low'}
                    </span>
                    <span className={`text-xs ${
                      (earnedValueMetrics.schedulePerformanceIndex < 0.8 || earnedValueMetrics.costPerformanceIndex < 0.8) ? 'text-red-600' : 
                      (earnedValueMetrics.schedulePerformanceIndex < 0.95 || earnedValueMetrics.costPerformanceIndex < 0.95) ? 'text-orange-600' : 
                      'text-green-600'
                    }`}>Risk</span>
                  </div>
                  <div className="mt-3 text-xs text-black">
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

        {/* Chart View Toggle - Prominent Placement */}
        <div className="flex justify-center mb-6">
          <Button 
            variant="ghost" 
            size="default" 
            className="rounded-full px-8 py-3 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm" 
            onClick={() => setShowPerformanceDashboard(!showPerformanceDashboard)}
          >
            {showPerformanceDashboard ? <TrendingUp className="w-5 h-5 mr-2" /> : <Activity className="w-5 h-5 mr-2" />}
            {showPerformanceDashboard ? 'Switch to Cash Flow Forecast' : 'Switch to Performance Intelligence Dashboard'}
          </Button>
        </div>

        {/* Conditional Chart Display */}
        {!showPerformanceDashboard ? (
          /* Cash Flow Forecast - White Card with Light Gray Border */
          <Card className="mb-6 bg-white border border-blue-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-black">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                Cash Flow Forecast
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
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
            </CardContent>
          </Card>
        ) : (
          /* Consolidated Baseline Analysis - Merged Dashboard + Snapshots */
          <div id="performance-intelligence-chart">
            <ConsolidatedCharts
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
          </div>
        )}



        {/* Export Dialog */}
        <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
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
                      onCheckedChange={(checked) => 
                        setSelectedCharts(prev => ({ ...prev, kpiMetrics: checked as boolean }))
                      }
                    />
                    <Label htmlFor="kpi-metrics" className="text-sm">KPI Metrics (Always included)</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="cash-flow" 
                      checked={selectedCharts.cashFlowForecast}
                      onCheckedChange={(checked) => 
                        setSelectedCharts(prev => ({ ...prev, cashFlowForecast: checked as boolean }))
                      }
                    />
                    <Label htmlFor="cash-flow" className="text-sm">Cash Flow Forecast</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="performance" 
                      checked={selectedCharts.performanceIntelligence}
                      onCheckedChange={(checked) => 
                        setSelectedCharts(prev => ({ ...prev, performanceIntelligence: checked as boolean }))
                      }
                    />
                    <Label htmlFor="performance" className="text-sm">Performance Intelligence (Trends + Forecasting)</Label>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox 
                      id="gantt" 
                      checked={selectedCharts.ganttChart}
                      onCheckedChange={(checked) => 
                        setSelectedCharts(prev => ({ ...prev, ganttChart: checked as boolean }))
                      }
                    />
                    <Label htmlFor="gantt" className="text-sm">Gantt Chart (Project Timeline)</Label>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end space-x-2 pt-4">
                <Button 
                  variant="outline" 
                  onClick={() => setShowExportDialog(false)}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
                >
                  Cancel
                </Button>
                <Button 
                  onClick={() => handleExport('pdf', 'executive')}
                  disabled={exporting}
                  className="bg-blue-600 hover:bg-blue-700"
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
              </div>
            </div>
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