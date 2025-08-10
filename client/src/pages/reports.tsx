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
  });

  // Combined loading state for better UX
  const isLoading = projectLoading || projectsLoading || baselinesLoading;
  const hasError = projectError || projectsError || baselinesError;

  // Debug logging
  console.log('📋 Reports projects data state:', {
    projects: projects || [],
    projectsCount: (projects as any)?.length || 0,
    isLoading: projectsLoading,
    error: projectsError,
    timestamp: new Date().toISOString()
  });

  // Legacy generateReport function replaced by ReportExportToolbar component

  // Export handler function
  const handleExport = async (format: 'pdf' | 'csv' | 'excel', reportType: 'summary' | 'detailed' | 'executive') => {
    try {
      setExporting(true);
      console.log('🚀 Export started:', { format, reportType, timestamp: new Date().toISOString() });
      const exportOptions: ExportOptions = { format, reportType };

      if (format === 'pdf') {
        setShowExportDialog(false);

        let charts: Array<{ id: string; imageData: string; title: string; }> = [];

        if (selectedCharts.kpiMetrics && earnedValueMetrics) {
          console.log('📊 Capturing KPI metrics...');
          // Mock KPI data since they're cards, not charts
          const kpiImage = `data:image/svg+xml;base64,${btoa(`
            <svg xmlns="http://www.w3.org/2000/svg" width="800" height="400">
              <rect width="100%" height="100%" fill="#f8fafc"/>
              <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-size="24" font-family="Arial">
                Executive KPI Dashboard
              </text>
            </svg>
          `)}`;
          charts.push({
            id: 'kpi-metrics',
            imageData: kpiImage,
            title: 'Executive KPI Dashboard'
          });
        }

        if (selectedCharts.cashFlowForecast) {
          console.log('💰 Capturing cash flow chart...');
          const cashFlowImage = await exportService.captureChartAsImage('cash-flow-forecast-chart');
          charts.push({
            id: 'cash-flow-forecast',
            imageData: cashFlowImage,
            title: 'Cash Flow Forecast'
          });
        }

        if (selectedCharts.performanceIntelligence && baselines && baselines.length > 0) {
          console.log('📈 Capturing performance intelligence charts...');
          
          // Get chart images from ConsolidatedCharts component
          try {
            const trendsImage = await exportService.captureChartAsImage('performance-intelligence-trends-chart');
            charts.push({
              id: 'performance-trends',
              imageData: trendsImage,
              title: 'Performance Intelligence - Trends Analysis'
            });
          } catch (error) {
            console.warn('Failed to capture trends chart:', error);
          }

          try {
            const forecastingImage = await exportService.captureChartAsImage('performance-intelligence-forecasting-chart');
            charts.push({
              id: 'performance-forecasting',
              imageData: forecastingImage,
              title: 'Performance Intelligence - Forecasting Analysis'
            });

            // Also try to capture the trajectory chart if it exists
            const trajectoryImage = await exportService.captureChartAsImage('performance-intelligence-forecasting-trajectory-chart');
            charts.push({
              id: 'performance-trajectory',
              imageData: trajectoryImage,
              title: 'Performance Intelligence - Trajectory Analysis'
            });
          } catch (error) {
            console.warn('Failed to capture forecasting charts:', error);
          }
        }

        if (selectedCharts.ganttChart) {
          console.log('📅 Capturing Gantt chart...');
          try {
            const ganttImage = await exportService.captureChartAsImage('gantt-chart');
            charts.push({
              id: 'gantt-chart',
              imageData: ganttImage,
              title: 'Project Timeline - Gantt Chart'
            });
          } catch (error) {
            console.warn('Gantt chart not available for capture:', error);
          }
        }

        console.log('📄 Generating PDF report with charts:', charts.map(c => c.title));

        const result = await exportService.exportReportPDF({
          projectName: project?.name || 'Unknown Project',
          reportType,
          data: {
            project: project || {},
            tasks: tasks || [],
            earnedValueMetrics: earnedValueMetrics || {},
            baselines: baselines || []
          },
          charts,
          selectedCharts
        });

        if (result.success) {
          toast({
            title: "Export Successful",
            description: `PDF report has been exported successfully.`,
          });
        } else {
          throw new Error(result.error || 'Export failed');
        }
      } else {
        const result = await exportService.exportReport(
          project || {},
          tasks || [],
          earnedValueMetrics || {},
          baselines || [],
          exportOptions
        );

        if (result.success) {
          toast({
            title: "Export Successful",
            description: `${format.toUpperCase()} report has been exported successfully.`,
          });
        } else {
          throw new Error(result.error || 'Export failed');
        }
      }

      console.log('✅ Export completed successfully:', { format, reportType });

    } catch (error) {
      console.error('❌ Export failed:', error);
      toast({
        title: "Export Failed",
        description: `Failed to export ${format.toUpperCase()} report: ${error}`,
        variant: "destructive"
      });
    } finally {
      setExporting(false);
    }
  };

  console.log('📊 Reports Page - Data Sync Check:', {
    selectedProject,
    hasProject: !!project,
    hasTasks: !!(tasks && tasks.length > 0),
    hasEarnedValue: !!earnedValueMetrics,
    hasBaselines: !!(baselines && baselines.length > 0),
    isLoading,
    hasError: !!hasError,
    timestamp: new Date().toISOString()
  });

  if (hasError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-full max-w-lg mx-auto">
          <CardHeader>
            <CardTitle className="text-destructive">Error Loading Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              There was an error loading the report data. Please try refreshing the page.
            </p>
            <Button onClick={() => window.location.reload()}>
              Refresh Page
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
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
          <div className="space-y-6">
            <SkeletonLoader className="h-12 w-3/4" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <SkeletonLoader className="h-24" />
              <SkeletonLoader className="h-24" />
              <SkeletonLoader className="h-24" />
              <SkeletonLoader className="h-24" />
            </div>
            <SkeletonLoader className="h-96" />
          </div>
        </main>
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

        {/* Cash Flow Forecast */}
        {!showPerformanceDashboard ? (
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
                <div className="flex items-center gap-3">
                  <span className="text-xs bg-purple-100 px-3 py-1 rounded-full text-purple-700 font-medium">
                    Automated analytics
                  </span>
                </div>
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
                  tasks={tasks as any}
                  onRefresh={refetchBaselines}
                  onOpenWhatIf={() => console.log('Opening What-If Analysis')}
                  onCardClick={() => {}}
                />
              </div>
            </div>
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
                      onCheckedChange={(checked) => {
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
                  setShowExportDialog(false);
                }}
                className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
              >
                Cancel
              </Button>
              <Button 
                onClick={() => {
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