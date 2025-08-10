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

  // Combine loading states
  const isLoading = projectLoading || projectsLoading || baselinesLoading;
  const error = projectError || projectsError || baselinesError;

  // Handle KPI card click
  const handleKPICardClick = (cardType: 'status' | 'progress' | 'budget' | 'schedule') => {
    console.log('🔍 KPI Card clicked:', cardType);
    setSelectedKPICard(cardType);
    setShowKPIDialog(true);
  };

  // Handle export functionality
  const handleExport = async (format: 'pdf' | 'excel', type: 'executive' | 'detailed') => {
    try {
      setExporting(true);
      console.log('🚀 Starting export process:', { format, type, selectedProject, selectedCharts });
      
      const exportData = {
        project,
        tasks,
        earnedValueMetrics,
        baselines,
        charts: selectedCharts,
        reportDate: new Date(),
        reportType: type
      };
      
      const options: ExportOptions = {
        format: format as 'pdf' | 'csv' | 'json',
        type,
        includeCharts: selectedCharts.kpiMetrics || selectedCharts.cashFlowForecast || selectedCharts.performanceIntelligence || selectedCharts.ganttChart,
        selectedCharts
      };
      
      console.log('📦 Calling export service with data:', { exportData, options });
      const result = await exportService.exportReport(exportData, options);
      
      console.log('✅ Export completed successfully:', result);
      
      toast({
        title: "Export Complete",
        description: `Report exported successfully as ${format.toUpperCase()}`,
      });
      
      setShowExportDialog(false);
    } catch (error) {
      console.error('❌ Export failed:', error);
      toast({
        title: "Export Failed",
        description: "There was an error exporting the report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-2">Error Loading Reports</h1>
          <p className="text-muted-foreground">{error.message || "An unexpected error occurred"}</p>
          <Button 
            onClick={() => window.location.reload()} 
            className="mt-4"
          >
            Refresh Page
          </Button>
        </div>
      </div>
    );
  }

  // Calculate risk level based on earned value metrics
  const totalBudget = parseFloat(project?.totalBudget || '0');
  const earnedValue = earnedValueMetrics?.earnedValue || 0;
  const actualCost = earnedValueMetrics?.actualCost || 0;
  const plannedValue = earnedValueMetrics?.plannedValue || 0;
  
  const spi = plannedValue > 0 ? earnedValue / plannedValue : 1;
  const cpi = actualCost > 0 ? earnedValue / actualCost : 1;
  
  const overdueTasks = tasks?.filter(task => 
    new Date(task.endDate) < new Date() && task.status !== 'completed'
  ).length || 0;

  let riskLevel: { level: 'LOW' | 'HIGH' | 'CRITICAL', indicators: string[] };
  if ((spi < 0.8 || cpi < 0.8)) {
    riskLevel = { level: 'CRITICAL', indicators: [] };
    if (spi < 0.8) riskLevel.indicators.push(`Schedule: ${(spi * 100).toFixed(0)}%`);
    if (cpi < 0.8) riskLevel.indicators.push(`Cost: ${(cpi * 100).toFixed(0)}%`);
    if (overdueTasks > 0) riskLevel.indicators.push(`${overdueTasks} overdue`);
  } else if ((spi < 0.95 || cpi < 0.95)) {
    riskLevel = { level: 'HIGH', indicators: [] };
    if (spi < 0.95) riskLevel.indicators.push(`Schedule trending down (${(spi * 100).toFixed(0)}%)`);
    if (cpi < 0.95) riskLevel.indicators.push(`Cost concerns (${(cpi * 100).toFixed(0)}%)`);
  } else {
    riskLevel = { level: 'LOW', indicators: [`Schedule: ${(spi * 100).toFixed(0)}%`, `Cost: ${(cpi * 100).toFixed(0)}%`] };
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
                console.log('📊 Executive PDF export clicked');
                setShowExportDialog(true);
              }}>
                <FileText className="mr-2 h-4 w-4" />
                <div className="flex flex-col">
                  <span className="font-medium">Executive PDF Report</span>
                  <span className="text-xs text-muted-foreground">Summary with key metrics and charts</span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExport('excel', 'detailed')}>
                <Database className="mr-2 h-4 w-4" />
                <div className="flex flex-col">
                  <span className="font-medium">Detailed Excel Export</span>
                  <span className="text-xs text-muted-foreground">Full data with pivot tables</span>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* KPI Overview Cards */}
        {!isLoading ? (
          <div className="mb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                <div 
                  className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 cursor-pointer hover:shadow-md transition-shadow duration-200"
                  onClick={() => handleKPICardClick('budget')}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-600">Total Budget</span>
                    <DollarSign className="w-4 h-4 text-green-600" />
                  </div>
                  <div className="text-lg font-bold text-gray-900 mb-1">
                    {formatCurrency(totalBudget)}
                  </div>
                  <div className="text-xs text-gray-500">
                    CPI: {cpi.toFixed(2)} • {cpi > 1 ? 'Under Budget' : 'Over Budget'}
                  </div>
                </div>

                <div 
                  className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 cursor-pointer hover:shadow-md transition-shadow duration-200"
                  onClick={() => handleKPICardClick('progress')}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-600">Progress</span>
                    <BarChart3 className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-lg font-bold text-gray-900 mb-1">
                    {earnedValueMetrics?.progressPercentage ? `${earnedValueMetrics.progressPercentage.toFixed(0)}%` : '0%'}
                  </div>
                  <div className="text-xs text-gray-500">
                    SPI: {spi.toFixed(2)} • {spi > 1 ? 'Ahead' : 'Behind'} Schedule
                  </div>
                </div>

                <div 
                  className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 cursor-pointer hover:shadow-md transition-shadow duration-200"
                  onClick={() => handleKPICardClick('schedule')}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-600">Timeline</span>
                    <Calendar className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="text-lg font-bold text-gray-900 mb-1">
                    {project?.endDate ? formatDate(new Date(project.endDate)) : 'TBD'}
                  </div>
                  <div className="text-xs text-gray-500">
                    {overdueTasks > 0 ? `${overdueTasks} overdue tasks` : 'On track'}
                  </div>
                </div>

                <div 
                  className="bg-white border border-gray-200 rounded-lg shadow-sm p-4 cursor-pointer hover:shadow-md transition-shadow duration-200"
                  onClick={() => handleKPICardClick('status')}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-600">Risk Level</span>
                    <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                      riskLevel.level === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                      riskLevel.level === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                      'bg-green-100 text-green-700'
                    }`}>
                      {riskLevel.level}
                    </span>
                  </div>
                  <div className="text-lg font-bold text-gray-900 mb-1">
                    {riskLevel.level}
                  </div>
                  <div className="text-xs text-gray-500">
                    {riskLevel.indicators.join(' • ')}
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

        {/* Chart Display Section */}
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