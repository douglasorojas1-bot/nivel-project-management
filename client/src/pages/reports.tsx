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
  Download, Activity, Bot, Printer, Database, ChevronDown, CheckCircle2, BarChart3, Grid3x3
} from 'lucide-react';

import Navigation from '@/components/navigation';
import { ThemeToggle } from '@/components/theme-toggle';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { ConsolidatedCharts } from '@/components/consolidated-charts';
import { ReportsAIHub } from '@/components/reports-ai-hub';
import { FEATURE_FLAGS } from '@/lib/constants';
import { HealthCardExplanationDialog } from '@/components/health-card-explanation-dialog';
import { getUnifiedRiskLevel } from '@/lib/risk';

import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';
import { exportService, type ExportOptions } from '@/lib/export-service';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('project');
      const parsed = q ? parseInt(q, 10) : NaN;
      return isNaN(parsed) ? 1 : parsed;
    } catch {
      return 1;
    }
  });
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
    staleTime: 60_000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
  });

  // Baselines
  const { data: baselines, isLoading: baselinesLoading, error: baselinesError, refetch: refetchBaselines } = useQuery({
    queryKey: ['/api/baselines', selectedProject],
    queryFn: () => fetch(`/api/baselines/${selectedProject}`).then(r => r.json()),
    staleTime: 60_000,
    refetchInterval: false,
    enabled: !!selectedProject,
  });

  const isLoading = projectLoading || projectsLoading || baselinesLoading;
  const hasError = projectError || projectsError || baselinesError;

  useEffect(() => {
    console.log('📊 Reports Page init', { selectedProject, hasError, isLoading });
  }, [selectedProject, hasError, isLoading]);

  // Preload chart captures early for faster export
  useEffect(() => {
    const ids = [
      'cash-flow-forecast-chart',
      'performance-intelligence-trends-chart',
      'performance-intelligence-forecasting-chart',
      'performance-intelligence-forecasting-trajectory-chart',
    ];
    const t = setTimeout(() => {
      try { exportService.preloadChartsForExport(ids, { executiveQuality: true }); } catch {}
    }, 1200);
    return () => clearTimeout(t);
  }, []);

  // Initialize selected project from query string (?project=ID) once projects are loaded
  useEffect(() => {
    if (!projects || (projects as any).length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('project');
    if (!q) return;
    const parsed = parseInt(q, 10);
    if (!isNaN(parsed)) {
      const exists = (projects as any).some((p: any) => p.id === parsed);
      if (exists && parsed !== selectedProject) {
        setSelectedProject(parsed);
      }
    }
  }, [projects]);

  // Keep URL query param in sync when user switches project in the dropdown
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const current = params.get('project');
    if (String(selectedProject) !== current) {
      params.set('project', String(selectedProject));
      const url = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', url);
    }
  }, [selectedProject]);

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
        // 1) Cash flow
        if (selectedCharts.cashFlowForecast) {
          // Ensure layout is ready and element is visible
          await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
          document.getElementById('cash-flow-forecast-chart')?.scrollIntoView({ block: 'center' });
          await new Promise(r => setTimeout(r, 700));
          const img = await exportService.captureChartAsImageCached('cash-flow-forecast-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
          if (img) chartImages['cashFlowForecast'] = img;
        }
        // 2) Performance Trends (switch tab to ensure render)
        if (selectedCharts.performanceIntelligence) {
          const trendsTab = document.querySelector('[value="trends"]') as HTMLElement | null;
          if (trendsTab) { trendsTab.click(); await new Promise(r => setTimeout(r, 900)); }
          document.getElementById('performance-intelligence-trends-chart')?.scrollIntoView({ block: 'center' });
          const trendsImg = await exportService.captureChartAsImageCached('performance-intelligence-trends-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
          if (trendsImg) chartImages['performanceTrends'] = trendsImg;

          // 3) Forecasting
          const forecastingTab = document.querySelector('[value="forecasting"]') as HTMLElement | null;
          if (forecastingTab) { forecastingTab.click(); await new Promise(r => setTimeout(r, 900)); }
          document.getElementById('performance-intelligence-forecasting-chart')?.scrollIntoView({ block: 'center' });
          const forecastingImg = await exportService.captureChartAsImageCached('performance-intelligence-forecasting-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
          if (forecastingImg) {
            chartImages['performanceForecasting'] = forecastingImg;
          } else {
            document.getElementById('performance-intelligence-forecasting-trajectory-chart')?.scrollIntoView({ block: 'center' });
            const trajectoryImg = await exportService.captureChartAsImageCached('performance-intelligence-forecasting-trajectory-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
            if (trajectoryImg) chartImages['performanceForecasting'] = trajectoryImg;
          }
        }
        // 4) Optional: Gantt via schedule page capture
        if (selectedCharts.ganttChart) {
          const ganttImg = await exportService.captureGanttFromSchedulePage(String(selectedProject));
          if (ganttImg) chartImages['ganttChart'] = ganttImg;
        }
      }

      const reportData = {
        project: project!,
        tasks: tasks || [],
        earnedValueMetrics,
        reportDate: new Date().toISOString(),
        reportType,
        chartsToInclude,
        chartImages
      } as const;

      if (format === 'pdf') {
        // Try server-side queued PDF first (Puppeteer), then fall back
        try {
          const html = await exportService.generatePDFContent(reportData as any);
          const enqueueRes = await fetch('/api/exports/pdf/jobs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html, filename: `${project!.name}_${reportType}_report.pdf` })
          });
          if (enqueueRes.ok) {
            const { jobId } = await enqueueRes.json();
            // Poll status for up to ~20s
            const started = Date.now();
            let ready = false;
            while (!ready && Date.now() - started < 20000) {
              await new Promise(r => setTimeout(r, 800));
              const stRes = await fetch(`/api/exports/pdf/jobs/${jobId}`);
              if (!stRes.ok) break;
              const st = await stRes.json();
              if (st.status === 'done') { ready = true; break; }
              if (st.status === 'error') { throw new Error(st.error || 'Server PDF failed'); }
            }
            if (ready) {
              const dl = await fetch(`/api/exports/pdf/jobs/${jobId}/download`);
              if (dl.ok) {
                const blob = await dl.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${project!.name}_${reportType}_report.pdf`;
                document.body.appendChild(a);
                a.click();
                URL.revokeObjectURL(url);
                document.body.removeChild(a);
                toast({ title: 'Export Successful', description: 'Server PDF generated' });
                setShowExportDialog(false);
                setExporting(false);
                return;
              }
            }
          }
        } catch (serverPdfErr) {
          console.warn('Server PDF not available, falling back:', serverPdfErr);
        }
      }

      // Client-side fallback (CSV/JSON or PDF fallback)
      await exportService.exportReport(reportData as any, exportOptions);

      toast({ title: 'Export Successful', description: `Report exported as ${format.toUpperCase()}` });
      setShowExportDialog(false);
    } catch (e) {
      console.error(e);
      toast({ title: 'Export Failed', description: 'Unable to generate report. Please try again.', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  }

  async function handleGanttExport() {
    try {
      setExporting(true);
      console.log('🎯 Starting Gantt export...', { tasksCount: tasks?.length, projectName: project?.name });

      if (!tasks || !project) {
        console.error('❌ Export failed: Missing data', { tasks: !!tasks, project: !!project });
        toast({ title: 'Export Failed', description: 'No task data available. Please try again.', variant: 'destructive' });
        return;
      }

      // Create a simple Gantt chart HTML representation
      const ganttHtml = generateGanttChartHTML(tasks, project);

      const html = `<!DOCTYPE html><html><head><meta charset='utf-8'><title>Schedule Gantt - ${project.name}</title><style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        h2 { margin: 0 0 20px 0; color: #1f2937; }
        .gantt-container { border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden; }
        .task-row { display: flex; border-bottom: 1px solid #f3f4f6; padding: 8px 12px; align-items: center; }
        .task-name { flex: 1; font-weight: 500; color: #374151; }
        .task-dates { width: 200px; font-size: 12px; color: #6b7280; }
        .task-bar { height: 20px; background: #3b82f6; border-radius: 3px; margin-left: 10px; }
        .timeline-header { background: #f9fafb; padding: 10px 12px; border-bottom: 1px solid #e5e7eb; font-weight: 600; color: #374151; }
        .critical { background: #ef4444 !important; }
      </style></head><body>
        <h2>Schedule Gantt - ${project.name}</h2>
        ${ganttHtml}
      </body></html>`;

      try {
        // Try server-side PDF generation first
        console.log('🌐 Making server PDF request...');
        const res = await fetch('/api/exports/pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ html }) });
        console.log('📡 Server response:', res.status, res.statusText);

        if (res.ok) {
          console.log('✅ Server PDF successful');
          const blob = await res.blob();
          console.log('📦 Blob size:', blob.size, 'bytes');
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${project.name.replace(/\s+/g,'_')}_Gantt_Chart.pdf`;
          document.body.appendChild(a);
          a.click();
          URL.revokeObjectURL(url);
          document.body.removeChild(a);
          toast({ title: 'Export Successful', description: 'Gantt chart exported as PDF' });
          return;
        } else {
          console.log('❌ Server PDF failed:', res.status, await res.text());
        }
      } catch (serverError) {
        console.log('❌ Server PDF error, falling back to client-side:', serverError);
      }

      // Fallback: Client-side PDF generation using html2canvas + jsPDF
      try {
        // Create a temporary div to render the HTML
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        tempDiv.style.position = 'absolute';
        tempDiv.style.left = '-9999px';
        tempDiv.style.width = '800px';
        document.body.appendChild(tempDiv);

        // Use html2canvas to capture the content
        const html2canvas = (window as any).html2canvas;
        if (html2canvas) {
          const canvas = await html2canvas(tempDiv, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            width: 800,
            height: tempDiv.scrollHeight
          });

          // Convert to PDF using jsPDF (if available) or download as image
          const { jsPDF } = await import('jspdf');
          const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
          });

          const imgData = canvas.toDataURL('image/png');
          const imgWidth = 297; // A4 width in mm
          const imgHeight = (canvas.height * imgWidth) / canvas.width;

          pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
          pdf.save(`${project.name.replace(/\s+/g,'_')}_Gantt_Chart.pdf`);

          // Cleanup
          document.body.removeChild(tempDiv);
          toast({ title: 'Export Successful', description: 'Gantt chart exported as PDF' });
        } else {
          throw new Error('html2canvas not available');
        }
      } catch (clientError) {
        console.error('Client-side PDF generation failed:', clientError);
        toast({ title: 'Export Failed', description: 'Unable to generate PDF. Please try again.', variant: 'destructive' });
      }
    } catch (e) {
      console.error(e);
      toast({ title: 'Export Failed', description: 'Unable to export Gantt chart. Please try again.', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  }

  async function handleTaskGridExport() {
    try {
      setExporting(true);

      if (!tasks || !project) {
        toast({ title: 'Export Failed', description: 'No task data available. Please try again.', variant: 'destructive' });
        return;
      }

      // Create a simple task grid HTML table
      const taskGridHtml = generateTaskGridHTML(tasks, project);

      const html = `<!DOCTYPE html><html><head><meta charset='utf-8'><title>Task Grid - ${project.name}</title><style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
        h2 { margin: 0 0 20px 0; color: #1f2937; }
        table { width: 100%; border-collapse: collapse; border: 1px solid #e5e7eb; border-radius: 6px; overflow: hidden; }
        th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #f3f4f6; }
        th { background: #f9fafb; font-weight: 600; color: #374151; }
        tr:nth-child(even) { background: #f9fafb; }
        .status-complete { color: #059669; font-weight: 500; }
        .status-active { color: #3b82f6; font-weight: 500; }
        .status-at-risk { color: #f59e0b; font-weight: 500; }
        .status-overdue { color: #ef4444; font-weight: 500; }
      </style></head><body>
        <h2>Task Grid - ${project.name}</h2>
        ${taskGridHtml}
      </body></html>`;

      try {
        // Try server-side PDF generation first
        const res = await fetch('/api/exports/pdf', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ html }) });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${project.name.replace(/\s+/g,'_')}_Task_Grid.pdf`;
          document.body.appendChild(a);
          a.click();
          URL.revokeObjectURL(url);
          document.body.removeChild(a);
          toast({ title: 'Export Successful', description: 'Task grid exported as PDF' });
          return;
        } else {
          console.log('Server PDF failed, trying client-side generation');
        }
      } catch (serverError) {
        console.log('Server PDF error, falling back to client-side:', serverError);
      }

      // Fallback: Client-side PDF generation using html2canvas + jsPDF
      try {
        // Create a temporary div to render the HTML
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        tempDiv.style.position = 'absolute';
        tempDiv.style.left = '-9999px';
        tempDiv.style.width = '1000px';
        document.body.appendChild(tempDiv);

        // Use html2canvas to capture the content
        const html2canvas = (window as any).html2canvas;
        if (html2canvas) {
          const canvas = await html2canvas(tempDiv, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            width: 1000,
            height: tempDiv.scrollHeight
          });

          // Convert to PDF using jsPDF
          const { jsPDF } = await import('jspdf');
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
          });

          const imgData = canvas.toDataURL('image/png');
          const imgWidth = 210; // A4 width in mm
          const imgHeight = (canvas.height * imgWidth) / canvas.width;

          pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
          pdf.save(`${project.name.replace(/\s+/g,'_')}_Task_Grid.pdf`);

          // Cleanup
          document.body.removeChild(tempDiv);
          toast({ title: 'Export Successful', description: 'Task grid exported as PDF' });
        } else {
          throw new Error('html2canvas not available');
        }
      } catch (clientError) {
        console.error('Client-side PDF generation failed:', clientError);
        toast({ title: 'Export Failed', description: 'Unable to generate PDF. Please try again.', variant: 'destructive' });
      }
    } catch (e) {
      console.error(e);
      toast({ title: 'Export Failed', description: 'Unable to export Task Grid. Please try again.', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  }

  // Helper function to generate simple Gantt chart HTML
  function generateGanttChartHTML(tasks: any[], project: any): string {
    // Sort tasks by start date
    const sortedTasks = [...tasks].sort((a, b) => new Date(a.startDate || 0).getTime() - new Date(b.startDate || 0).getTime());

    // Calculate project timeline
    const projectStart = new Date(project.startDate || Math.min(...tasks.map(t => new Date(t.startDate || Date.now()).getTime())));
    const projectEnd = new Date(project.endDate || Math.max(...tasks.map(t => new Date(t.endDate || Date.now()).getTime())));
    const totalDays = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));

    const taskRows = sortedTasks.map(task => {
      const startDate = new Date(task.startDate || Date.now());
      const endDate = new Date(task.endDate || Date.now());
      const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const offsetDays = Math.ceil((startDate.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
      const widthPercent = Math.max(2, (duration / totalDays) * 100);
      const leftPercent = Math.max(0, (offsetDays / totalDays) * 100);

      const isCritical = task.status === 'at-risk';
      const barClass = isCritical ? 'critical' : '';

      return `
        <div class="task-row">
          <div class="task-name">${task.name || 'Unnamed Task'}</div>
          <div class="task-dates">${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}</div>
          <div style="flex: 1; position: relative; height: 24px;">
            <div class="task-bar ${barClass}" style="width: ${widthPercent}%; left: ${leftPercent}%; position: absolute;"></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="gantt-container">
        <div class="timeline-header">Project Timeline: ${projectStart.toLocaleDateString()} - ${projectEnd.toLocaleDateString()}</div>
        ${taskRows}
      </div>
    `;
  }

  // Helper function to generate task grid HTML table
  function generateTaskGridHTML(tasks: any[], project: any): string {
    const taskRows = tasks.map(task => {
      const startDate = task.startDate ? new Date(task.startDate).toLocaleDateString() : 'Not set';
      const endDate = task.endDate ? new Date(task.endDate).toLocaleDateString() : 'Not set';
      const status = task.status || 'scheduled';
      const statusClass = `status-${status.replace(/\s+/g, '-').toLowerCase()}`;
      const progress = task.progressPercent !== undefined ? `${task.progressPercent}%` : '0%';
      const duration = 'Auto-calculated';

      return `
        <tr>
          <td>${task.name || 'Unnamed Task'}</td>
          <td class="${statusClass}">${status}</td>
          <td>${startDate}</td>
          <td>${endDate}</td>
          <td>${duration}</td>
          <td>${progress}</td>
          <td>${task.description ? task.description.substring(0, 50) + '...' : 'No description'}</td>
        </tr>
      `;
    }).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>Task Name</th>
            <th>Status</th>
            <th>Start Date</th>
            <th>End Date</th>
            <th>Duration</th>
            <th>Progress</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          ${taskRows}
        </tbody>
      </table>
    `;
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

  // Unified risk assessment across app
  const riskLevel = (() => {
    const r = getUnifiedRiskLevel(spi, cpi);
    return { level: r.level, indicators: r.indicators };
  })();

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">Pendulum</h1>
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
                <Link href={`/dashboard/${selectedProject}`} className="hover:text-foreground transition-colors">Dashboard</Link>
                <span>/</span>
                <span className="text-foreground font-medium">Reports</span>
              </div>
              <div className="h-4 w-px bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select value={selectedProject.toString()} onValueChange={(value) => setSelectedProject(parseInt(value))}>
                  <SelectTrigger className="w-[280px] h-9 rounded-full">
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
              <Button aria-label="Export report" variant="ghost" size="sm" className="rounded-full px-6 py-2 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 border" disabled={exporting}>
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
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => handleGanttExport()}>
                <BarChart3 className="mr-2 h-4 w-4 text-purple-600" />
                <div>
                  <div className="font-medium">Gantt Chart PDF</div>
                  <div className="text-xs text-muted-foreground">Schedule timeline visualization</div>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleTaskGridExport()}>
                <Grid3x3 className="mr-2 h-4 w-4 text-orange-600" />
                <div>
                  <div className="font-medium">Task Grid PDF</div>
                  <div className="text-xs text-muted-foreground">Task list with details</div>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* AI Hub (hidden via feature flag) */}
        {FEATURE_FLAGS.AI_UI && (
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
        )}

        {/* Executive KPI Dashboard */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Executive Performance Dashboard</h3>
              <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">Real-time Metrics</span>
            </div>
            <div className="w-full h-px bg-gray-200 mb-4" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                onClick={() => handleKPICardClick('schedule')}
                title="Click for detailed schedule analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Schedule Performance</span>
                  <span className="text-xs bg-blue-100 px-2 py-1 rounded-full text-blue-700 font-medium">SPI: {spi.toFixed(2)}</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{spi >= 0.95 ? 'On Schedule' : spi >= 0.8 ? 'Behind Schedule' : 'Delay'}</div>
                <div className="text-xs text-gray-500">{scheduleVariance > 0 ? `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} ahead` : scheduleVariance < 0 ? `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} behind` : 'on schedule'}</div>
              </div>
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                onClick={() => handleKPICardClick('budget')}
                title="Click for detailed budget analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                  <span className="text-xs bg-teal-100 px-2 py-1 rounded-full text-teal-700 font-medium">CPI: {cpi.toFixed(2)}</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{cpi >= 0.95 ? 'On Budget' : 'Over Budget'}</div>
                <div className="text-xs text-gray-500">{costVariance > 0 ? `$${Math.round(Math.abs(costVariance)).toLocaleString()} under budget` : costVariance < 0 ? `$${Math.round(Math.abs(costVariance)).toLocaleString()} over budget` : 'on budget'}</div>
              </div>
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-violet-500 p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                onClick={() => handleKPICardClick('progress')}
                title="Click for detailed progress analysis"
              >
                <div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-gray-600">Project Progress</span></div>
                <div className="text-lg font-bold text-gray-900 mb-1">{earnedValuePercentage}% Complete</div>
                <div className="text-xs text-gray-500">EV: ${earnedValue ? Math.round(earnedValue).toLocaleString() : '0'} of {project?.totalBudget ? parseInt(project.totalBudget).toLocaleString() : '0'}</div>
              </div>
              <div 
                className={`bg-white border border-gray-200 border-l-4 ${riskLevel.level === 'CRITICAL' ? 'border-l-red-500' : riskLevel.level === 'HIGH' || riskLevel.level === 'MEDIUM' ? 'border-l-orange-500' : 'border-l-green-500'} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('status')}
                title="Click for detailed status analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Risk Level</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${riskLevel.level === 'CRITICAL' ? 'bg-red-100 text-red-700' : riskLevel.level === 'HIGH' || riskLevel.level === 'MEDIUM' ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>{riskLevel.level}</span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{riskLevel.level}</div>
                <div className="text-xs text-gray-500">{riskLevel.indicators.join(' • ')}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Intelligence Dashboard */}
        <div id="performance-intelligence-chart">
          <ConsolidatedCharts baselines={baselines || []} currentProject={{
            ...project,
            totalBudget: parseFloat(project?.totalBudget || '0'),
            startDate: project?.startDate instanceof Date ? project.startDate.toISOString() : (project?.startDate as any) || '',
            endDate: project?.endDate instanceof Date ? project.endDate.toISOString() : (project?.endDate as any) || ''
          } as any} earnedValueMetrics={earnedValueMetrics} tasks={tasks as any} onRefresh={refetchBaselines} onOpenWhatIf={() => {}} onCardClick={handleKPICardClick} />
        </div>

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
