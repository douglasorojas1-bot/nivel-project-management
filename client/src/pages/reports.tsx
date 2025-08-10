//
// Reports Page
//
import { useState, useEffect, Suspense } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel 
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { 
  Download, TrendingUp, Activity, Bot, Printer, Database, ChevronDown, CheckCircle2 
} from 'lucide-react';

import Navigation from '@/components/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { CashFlowSkeleton } from '@/components/ui/component-skeletons';
import { CashFlowForecast } from '@/components/cash-flow-forecast';
import { ConsolidatedCharts } from '@/components/consolidated-charts';
import { ReportsAIHub } from '@/components/reports-ai-hub';
import { HealthCardExplanationDialog } from '@/components/health-card-explanation-dialog';

import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';
import { exportService, type ExportOptions } from '@/lib/export-service';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  const [showPerformanceDashboard, setShowPerformanceDashboard] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [selectedCharts, setSelectedCharts] = useState({
    kpiMetrics: true,
    cashFlowForecast: true,
    performanceIntelligence: true,
    ganttChart: false
  });
  const [selectedKPICard, setSelectedKPICard] = useState<'status' | 'progress' | 'budget' | 'schedule' | null>(null);
  const [showKPIDialog, setShowKPIDialog] = useState(false);

  const { toast } = useToast();

  // Unified data (project, tasks, earned value)
  const { project, tasks, earnedValueMetrics, isLoading: projectLoading, error: projectError } = useUnifiedProjectData(selectedProject);
  const { data: projects, isLoading: projectsLoading, error: projectsError } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 5_000,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });

  // Baselines
  const { data: baselines, isLoading: baselinesLoading, error: baselinesError, refetch: refetchBaselines } = useQuery({
    queryKey: ['/api/baselines', selectedProject],
    queryFn: () => fetch(`/api/baselines/${selectedProject}`).then(r => r.json()),
    staleTime: 5_000,
    refetchInterval: 12_000,
    enabled: !!selectedProject,
  });

  const isLoading = projectLoading || projectsLoading || baselinesLoading;
  const hasError = projectError || projectsError || baselinesError;

  useEffect(() => {
    console.log('📊 Reports Page init', { selectedProject, hasError, isLoading });
  }, [selectedProject, hasError, isLoading]);

  const handleKPICardClick = (cardType: 'status' | 'progress' | 'budget' | 'schedule') => {
    setSelectedKPICard(cardType);
    setShowKPIDialog(true);
  };

  async function handleExport(format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'comprehensive' | 'financial' | 'timeline') {
    try {
      setExporting(true);
      const exportOptions: ExportOptions = { format, reportType };
      const chartsToInclude: string[] = [];
      if (selectedCharts.kpiMetrics) chartsToInclude.push('kpiMetrics');
      if (selectedCharts.cashFlowForecast) chartsToInclude.push('cashFlowForecast');
      if (selectedCharts.performanceIntelligence) chartsToInclude.push('performanceIntelligence');
      if (selectedCharts.ganttChart) chartsToInclude.push('ganttChart');

      const chartImages: Record<string, string> = {};
      if (format === 'pdf') {
        // Try to capture cash flow if visible
        const original = showPerformanceDashboard;
        if (!showPerformanceDashboard) {
          await new Promise(r => setTimeout(r, 300));
          const img = await exportService.captureChartAsImage('cash-flow-forecast-chart');
          if (img) chartImages['cashFlowForecast'] = img;
        } else {
          setShowPerformanceDashboard(false);
          await new Promise(r => setTimeout(r, 600));
          const img = await exportService.captureChartAsImage('cash-flow-forecast-chart');
          if (img) chartImages['cashFlowForecast'] = img;
          setShowPerformanceDashboard(original);
          await new Promise(r => setTimeout(r, 200));
        }
      }

      await exportService.exportReport({
        project: project!,
        tasks: tasks || [],
        earnedValueMetrics,
        reportDate: new Date().toISOString(),
        reportType,
        chartsToInclude,
        showPerformanceDashboard,
        chartImages
      }, exportOptions);

      toast({ title: 'Export Successful', description: `Report exported as ${format.toUpperCase()}` });
      setShowExportDialog(false);
    } catch (e) {
      console.error(e);
      toast({ title: 'Export Failed', description: 'Unable to generate report. Please try again.', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  }

  if (hasError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="w-96 text-center">
          <CardHeader>
            <CardTitle className="text-destructive">Error Loading Reports</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">There was an error loading the reports data. Please refresh.</p>
            <Button onClick={() => window.location.reload()}>Refresh</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || !project) return <SkeletonLoader />;

  // KPI calculations (defensive)
  const spi = earnedValueMetrics?.schedulePerformanceIndex ?? 1;
  const cpi = earnedValueMetrics?.costPerformanceIndex ?? 1;
  const scheduleVariance = earnedValueMetrics?.scheduleVariance ?? 0;
  const costVariance = earnedValueMetrics?.costVariance ?? 0;
  const totalBudget = parseFloat(project?.totalBudget || '0') || 0;
  const earnedValue = earnedValueMetrics?.earnedValue ?? 0;
  const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;

  const riskLevel = (() => {
    if (spi < 0.8 || cpi < 0.8) return { level: 'CRITICAL', indicators: [] as string[] };
    if (spi < 0.95 || cpi < 0.95) return { level: 'HIGH', indicators: [] as string[] };
    return { level: 'LOW', indicators: [] as string[] };
  })();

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
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Project Analytics & Reports</h1>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link href="/dashboard/1" className="hover:text-foreground transition-colors">Dashboard</Link>
                <span>/</span>
                <span className="text-foreground font-medium">Reports</span>
              </div>
              <div className="h-4 w-px bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select value={selectedProject.toString()} onValueChange={(value) => setSelectedProject(parseInt(value))}>
                  <SelectTrigger className="w-[280px] h-9">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">Active Projects</div>
                    {((projects as any) || [])?.map((p: any) => (
                      <SelectItem key={p.id} value={p.id.toString()} className="py-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                          <span>{p.name}</span>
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
              <Button variant="ghost" size="sm" className="rounded-full px-6 py-2 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 border" disabled={exporting}>
                <Download className="w-3 h-3 mr-1" /> Export <ChevronDown className="ml-2 h-3 w-3" />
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

        {/* AI Hub */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg"><Bot className="h-5 w-5 text-green-600" /></div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">AI Analysis Hub</h3>
                  <p className="text-sm text-gray-600">Intelligent insights and automated reporting</p>
                </div>
              </div>
              <span className="text-xs bg-green-100 px-3 py-1 rounded-full text-green-700 font-medium">AI Powered</span>
            </div>
          </div>
          <div className="p-4"><ReportsAIHub onAnalyze={() => {}} projectName={project?.name || 'Unknown Project'} /></div>
        </div>

        {/* Executive KPI Dashboard */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Executive Performance Dashboard</h3>
              <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">Real-time Metrics</span>
            </div>
            <div className="w-full h-px bg-gray-200 mb-4" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Schedule Performance</span>
                  <span className="text-xs bg-blue-100 px-2 py-1 rounded-full text-blue-700 font-medium">SPI: {spi.toFixed(2)}</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{spi >= 0.95 ? 'On Track' : spi >= 0.8 ? 'At Risk' : 'Critical Delay'}</div>
                <div className="text-xs text-gray-500">{scheduleVariance > 0 ? `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} ahead` : scheduleVariance < 0 ? `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} behind` : 'on schedule'}</div>
              </div>
              <div className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                  <span className="text-xs bg-teal-100 px-2 py-1 rounded-full text-teal-700 font-medium">CPI: {cpi.toFixed(2)}</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{cpi >= 0.95 ? 'On Budget' : cpi >= 0.8 ? 'Over Budget' : 'Critical Overrun'}</div>
                <div className="text-xs text-gray-500">{costVariance > 0 ? `$${Math.round(Math.abs(costVariance)).toLocaleString()} under budget` : costVariance < 0 ? `$${Math.round(Math.abs(costVariance)).toLocaleString()} over budget` : 'on budget'}</div>
              </div>
              <div className="bg-white border border-gray-200 border-l-4 border-l-violet-500 p-4 rounded-lg shadow-sm min-h-[6rem]">
                <div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-gray-600">Project Progress</span></div>
                <div className="text-lg font-bold text-gray-900 mb-1">{earnedValuePercentage}% Complete</div>
                <div className="text-xs text-gray-500">EV: ${earnedValue ? Math.round(earnedValue).toLocaleString() : '0'} of {project?.totalBudget ? parseInt(project.totalBudget).toLocaleString() : '0'}</div>
              </div>
              <div className={`bg-white border border-gray-200 border-l-4 ${riskLevel.level === 'CRITICAL' ? 'border-l-red-500' : riskLevel.level === 'HIGH' ? 'border-l-orange-500' : 'border-l-green-500'} p-4 rounded-lg shadow-sm min-h-[6rem]`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Risk Level</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${riskLevel.level === 'CRITICAL' ? 'bg-red-100 text-red-700' : riskLevel.level === 'HIGH' ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>{riskLevel.level}</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{riskLevel.level}</div>
                <div className="text-xs text-gray-500">{riskLevel.indicators.join(' • ')}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Chart View Toggle */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-gray-100 rounded-lg"><Activity className="h-5 w-5 text-gray-600" /></div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Chart View</h3>
                  <p className="text-sm text-gray-600">Switch between different analytical views</p>
                </div>
              </div>
              <Button variant="outline" className="rounded-full px-6 py-2 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 border" onClick={() => setShowPerformanceDashboard(!showPerformanceDashboard)}>
                {showPerformanceDashboard ? <TrendingUp className="w-4 h-4 mr-2" /> : <Activity className="w-4 h-4 mr-2" />}
                {showPerformanceDashboard ? 'Cash Flow View' : 'Performance View'}
              </Button>
            </div>
          </div>
        </div>

        {/* Cash Flow or Performance Intelligence */}
        {!showPerformanceDashboard ? (
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg"><TrendingUp className="h-5 w-5 text-blue-600" /></div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Cash Flow Forecast</h3>
                    <p className="text-sm text-gray-600">Executive cash flow analysis with real-time budget tracking</p>
                  </div>
                </div>
                <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">Live Data</span>
              </div>
            </div>
            <div className="p-4">
              <Suspense fallback={<CashFlowSkeleton />}>
                <div id="cash-flow-forecast-chart">
                  <CashFlowForecast tasks={tasks || []} projectStartDate={project?.startDate || new Date()} projectEndDate={project?.endDate || new Date()} projectBudget={parseFloat(project?.totalBudget || '0')} />
                </div>
              </Suspense>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-100 rounded-lg"><Activity className="h-5 w-5 text-purple-600" /></div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Performance Intelligence Dashboard</h3>
                    <p className="text-sm text-gray-600">Advanced analytics with trends and forecasting insights</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs bg-purple-100 px-3 py-1 rounded-full text-purple-700 font-medium">Automated analytics</span>
                </div>
              </div>
            </div>
            <div className="p-4">
              <div id="performance-intelligence-chart">
                <ConsolidatedCharts baselines={baselines || []} currentProject={{
                  ...project,
                  totalBudget: parseFloat(project?.totalBudget || '0'),
                  startDate: project?.startDate instanceof Date ? project.startDate.toISOString() : (project?.startDate as any) || '',
                  endDate: project?.endDate instanceof Date ? project.endDate.toISOString() : (project?.endDate as any) || ''
                } as any} earnedValueMetrics={earnedValueMetrics} tasks={tasks as any} onRefresh={refetchBaselines} onOpenWhatIf={() => {}} onCardClick={handleKPICardClick} />
              </div>
            </div>
          </div>
        )}

        {/* Export Dialog */}
        <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><Printer className="h-5 w-5 text-blue-600" /> Export Report</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-3">
                <Label className="text-sm font-medium">Select Charts to Include:</Label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Checkbox id="kpi-metrics" checked={selectedCharts.kpiMetrics} onCheckedChange={(c) => setSelectedCharts(p => ({ ...p, kpiMetrics: c as boolean }))} />
                    <Label htmlFor="kpi-metrics" className="text-sm">KPI Metrics (Always included)</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="cash-flow" checked={selectedCharts.cashFlowForecast} onCheckedChange={(c) => setSelectedCharts(p => ({ ...p, cashFlowForecast: c as boolean }))} />
                    <Label htmlFor="cash-flow" className="text-sm">Cash Flow Forecast</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="pi" checked={selectedCharts.performanceIntelligence} onCheckedChange={(c) => setSelectedCharts(p => ({ ...p, performanceIntelligence: c as boolean }))} />
                    <Label htmlFor="pi" className="text-sm">Performance Intelligence (Trends + Forecasting)</Label>
                  </div>
                </div>
              </div>
            </div>
            <DialogFooter className="pt-4">
              <Button variant="outline" onClick={() => setShowExportDialog(false)}>Cancel</Button>
              <Button onClick={() => handleExport('pdf', 'executive')} disabled={exporting}>{exporting ? 'Exporting…' : 'Export PDF'}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <HealthCardExplanationDialog projectId={selectedProject} cardType={selectedKPICard} open={showKPIDialog} onOpenChange={setShowKPIDialog} />
      </main>
    </div>
  );
}
import { useState, useEffect, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Download, TrendingUp, Activity, AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';

function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  const [showPerformanceDashboard, setShowPerformanceDashboard] = useState(false);

  // Basic project query
  const { data: projects } = useQuery({
    queryKey: ['/api/projects'],
    enabled: true
  });

  const { data: project } = useQuery({
    queryKey: ['/api/projects', selectedProject],
    enabled: !!selectedProject
  });

  const { data: tasks } = useQuery({
    queryKey: ['/api/tasks', selectedProject],
    enabled: !!selectedProject
  });

  // Sample metrics for display
  const spi = 0.95;
  const cpi = 1.02;
  const scheduleVariance = -5000;
  const costVariance = 2000;
  const earnedValue = 450000;
  const earnedValuePercentage = 65;

  // Calculate risk level
  const getRiskLevel = () => {
    if (spi < 0.8 || cpi < 0.8) return { level: 'CRITICAL', color: 'red', indicators: ['High risk'] };
    if (spi < 0.95 || cpi < 0.95) return { level: 'HIGH', color: 'orange', indicators: ['Moderate risk'] };
    return { level: 'LOW', color: 'green', indicators: ['Low risk'] };
  };

  const riskLevel = getRiskLevel();

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
            </div>
            <div className="flex items-center space-x-4">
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
          
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export Report
            </Button>
            <Button 
              variant={showPerformanceDashboard ? "default" : "outline"} 
              size="sm" 
              className="flex items-center gap-2"
              onClick={() => setShowPerformanceDashboard(!showPerformanceDashboard)}
            >
              <Activity className="h-4 w-4" />
              {showPerformanceDashboard ? 'Show Standard View' : 'Performance Intelligence'}
            </Button>
          </div>
        </div>

        {/* Performance Dashboard */}
        {showPerformanceDashboard && (
          <div className="mb-8">
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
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
                  <div className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Schedule Performance</span>
                      <span className="text-xs bg-blue-100 px-2 py-1 rounded-full text-blue-700 font-medium">
                        SPI: {spi.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {spi >= 0.95 ? 'On Track' : spi >= 0.8 ? 'At Risk' : 'Critical Delay'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {scheduleVariance > 0 ? 
                        `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} ahead` : 
                        scheduleVariance < 0 ? 
                        `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} behind` : 
                        'on schedule'
                      }
                    </div>
                  </div>

                  {/* Cost Performance - Teal Accent */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                      <span className="text-xs bg-teal-100 px-2 py-1 rounded-full text-teal-700 font-medium">
                        CPI: {cpi.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {cpi >= 0.95 ? 'On Budget' : cpi >= 0.8 ? 'Over Budget' : 'Critical Overrun'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {costVariance > 0 ? 
                        `$${Math.round(Math.abs(costVariance)).toLocaleString()} under budget` : 
                        costVariance < 0 ? 
                        `$${Math.round(Math.abs(costVariance)).toLocaleString()} over budget` : 
                        'on budget'
                      }
                    </div>
                  </div>

                  {/* Project Progress - Purple Accent */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-violet-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Project Progress</span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {earnedValuePercentage}% Complete
                    </div>
                    <div className="text-xs text-gray-500">
                      EV: {earnedValue ? Math.round(earnedValue).toLocaleString() : '0'} of {project?.totalBudget ? parseInt(project.totalBudget).toLocaleString() : '0'}
                    </div>
                  </div>

                  {/* Risk Level - Conditional Color */}
                  <div className={`bg-white border border-gray-200 border-l-4 ${
                    riskLevel.level === 'CRITICAL' ? 'border-l-red-500' :
                    riskLevel.level === 'HIGH' ? 'border-l-orange-500' :
                    'border-l-green-500'
                  } p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105`}>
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
            </div>
          </div>
        )}

        {/* Main Report Sections */}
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
              <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-gray-500">Cash Flow Forecast Chart would be displayed here</p>
              </div>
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
              <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-gray-500">Performance Intelligence Chart would be displayed here</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Reports;