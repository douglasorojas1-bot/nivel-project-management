//
// Reports Page
//
import { useState, useEffect, useMemo, Suspense, useCallback, lazy, type SetStateAction } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel 
} from '@/components/ui/dropdown-menu';
import {
  Download, Activity, Bot, Printer, Database, ChevronDown, CheckCircle2, BarChart3, Grid3x3
} from 'lucide-react';

import Navigation from '@/components/navigation';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { ConsolidatedCharts } from '@/components/consolidated-charts';
import { FEATURE_FLAGS, DEFAULT_VALUES } from '@/lib/constants';
import { HealthCardExplanationDialog } from '@/components/health-card-explanation-dialog';
import { getUnifiedRiskLevel } from '@/lib/risk';

import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';
import { exportService, type ExportOptions, type ReportData } from '@/lib/export-service';
import { useToast } from '@/hooks/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  EXPORT_PRELOAD_DELAY_MS,
  CHART_CAPTURE_MAX_WAIT_MS,
  CHART_CAPTURE_RETRY_INTERVAL_MS,
  EXPORT_HTML_WIDTH_GANTT,
  EXPORT_HTML_WIDTH_TASK_GRID
} from './reports-constants';
import type {
  ExportChartSelection,
  ChartImageMap,
  ProjectSummary,
  BaselineSnapshot
} from './reports-types';
import {
  InsightSeverity,
  getSeverityAccent,
  mergeSeverity,
  severityFromDelay,
  severityFromIndex,
  severityFromVariance
} from '@/lib/performance-insights';
import ReportExportDialog from './reports/ReportExportDialog';
import {
  getStoredProjectId,
  safeParseNumber,
  saveProjectId,
} from '@/lib/project-validation';

type KPICardType = 'status' | 'progress' | 'budget' | 'schedule';

const defaultChartSelection: ExportChartSelection = {
  kpiMetrics: true,
  cashFlowForecast: true,
  performanceIntelligence: true,
  ganttChart: false,
};

const ReportsAIHubLazy = lazy(async () => {
  const module = await import('@/components/reports-ai-hub');
  return { default: module.ReportsAIHub };
});

function formatFinancialNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const hasFraction = Math.abs(value - Math.trunc(value)) > 0.0005;
  return value.toLocaleString(undefined, {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  });
}

interface PerformanceInsight {
  severity: InsightSeverity;
  label: string;
  detail: string;
}

function assessSchedulePerformance(
  spi: number,
  scheduleVariance: number,
  plannedValue: number,
  totalBudget: number
): PerformanceInsight {
  const safeSPI = Number.isFinite(spi) && spi > 0 ? spi : 1;
  const baseline = plannedValue > 0 ? plannedValue : Math.max(totalBudget * 0.1, 1);
  const variancePct = baseline > 0 ? (scheduleVariance / baseline) * 100 : 0;
  const absVariance = Math.abs(scheduleVariance);

  const severity = mergeSeverity(severityFromIndex(safeSPI), severityFromVariance(variancePct));

  const label =
    severity === 'positive'
      ? 'Ahead of plan'
      : severity === 'stable'
      ? 'On schedule'
      : severity === 'warning'
      ? 'Schedule slipping'
      : 'Severely delayed';
  const direction = variancePct >= 0 ? 'ahead of plan' : 'behind plan';
  const detail = `SPI ${safeSPI.toFixed(2)} • ${Math.abs(variancePct).toFixed(1)}% ${direction}${
    absVariance > 0 ? ` ($${formatFinancialNumber(absVariance)})` : ''
  }`;
  return { severity, label, detail };
}

function assessCostPerformance(
  cpi: number,
  costVariance: number,
  totalBudget: number,
  budgetUtilization?: number
): PerformanceInsight {
  const safeCPI = Number.isFinite(cpi) && cpi > 0 ? cpi : 1;
  const baseline = totalBudget > 0 ? totalBudget : 1;
  const variancePct = baseline > 0 ? (costVariance / baseline) * 100 : 0;
  const absVariance = Math.abs(costVariance);

  const severity = mergeSeverity(severityFromIndex(safeCPI), severityFromVariance(variancePct));

  const label =
    severity === 'positive'
      ? 'Cost efficiency locked in'
      : severity === 'stable'
      ? 'On budget'
      : severity === 'warning'
      ? 'Overrun risk'
      : 'Critical overrun';
  const direction = costVariance >= 0 ? 'under budget' : 'over budget';
  const utilizationText =
    typeof budgetUtilization === 'number' && Number.isFinite(budgetUtilization)
      ? ` • ${budgetUtilization.toFixed(1)}% budget used`
      : '';
  const detail = `CPI ${safeCPI.toFixed(2)} • ${Math.abs(variancePct).toFixed(1)}% ${direction}${
    absVariance > 0 ? ` ($${formatFinancialNumber(absVariance)})` : ''
  }${utilizationText}`;
  return { severity, label, detail };
}

function assessProgressPerformance(
  progressPercent: number,
  timelinePercent: number
): PerformanceInsight {
  const baseline = Number.isFinite(timelinePercent) ? timelinePercent : progressPercent;
  const delta = progressPercent - baseline;

  let severity: InsightSeverity;
  if (progressPercent >= 100 && baseline >= 100) severity = 'positive';
  else if (delta >= 5) severity = 'positive';
  else if (delta >= -3) severity = 'stable';
  else if (delta >= -10) severity = 'warning';
  else severity = 'critical';

  const label =
    severity === 'positive'
      ? 'Ahead on deliverables'
      : severity === 'stable'
      ? 'Tracking to plan'
      : severity === 'warning'
      ? 'Lagging behind'
      : 'Critical execution gap';

  const detail = `${progressPercent}% complete vs ${Math.round(baseline)}% time elapsed (${
    delta >= 0 ? '+' : ''
  }${delta.toFixed(1)} pts)`;

  return { severity, label, detail };
}

function resolveInitialProject(): number {
  const fallback = DEFAULT_VALUES.PROJECT_ID;
  const stored = getStoredProjectId(fallback);

  if (typeof window === 'undefined') {
    return stored;
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('project');
    if (q) {
      const parsed = Number.parseInt(q, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch (error) {
    console.warn('Failed to resolve project from query string:', error);
  }

  return stored;
}

function useProjectSelection(initialProject: number) {
  const [selectedProject, setSelectedProject] = useState<number>(initialProject);

  // Keep URL query param in sync when user switches project in the dropdown
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const current = params.get('project');
    if (String(selectedProject) !== current) {
      params.set('project', String(selectedProject));
      const url = `${window.location.pathname}?${params.toString()}`;
      window.history.replaceState({}, '', url);
    }
  }, [selectedProject]);

  return { selectedProject, setSelectedProject } as const;
}

function useExportState(initialSelection: ExportChartSelection) {
  const [isExporting, setExporting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedChartsState, setSelectedChartsState] = useState<ExportChartSelection>(() => ({
    ...initialSelection,
    kpiMetrics: true,
  }));
  const [selectedKPICard, setSelectedKPICard] = useState<KPICardType | null>(null);
  const [kpiDialogOpen, setKpiDialogOpen] = useState(false);

  const openKpiDialog = useCallback((card: KPICardType) => {
    setSelectedKPICard(card);
    setKpiDialogOpen(true);
  }, []);

  const setSelectedCharts = useCallback(
    (updater: SetStateAction<ExportChartSelection>) => {
      setSelectedChartsState((previous) => {
        const nextValue =
          typeof updater === 'function'
            ? (updater as (prevState: ExportChartSelection) => ExportChartSelection)(previous)
            : updater;
        return { ...nextValue, kpiMetrics: true };
      });
    },
    []
  );

  return {
    isExporting,
    setExporting,
    dialogOpen,
    setDialogOpen,
    selectedCharts: selectedChartsState,
    setSelectedCharts,
    selectedKPICard,
    openKpiDialog,
    kpiDialogOpen,
    setKpiDialogOpen,
  } as const;
}

const reportLogger = {
  debug: (message: string, payload?: Record<string, unknown>) => {
    if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
      // eslint-disable-next-line no-console
      console.debug(`[Reports] ${message}`, payload);
    }
  },
  warn: (message: string, payload?: Record<string, unknown>) => {
    if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
      // eslint-disable-next-line no-console
      console.warn(`[Reports] ${message}`, payload);
    }
  }
};

async function waitForChartReady(elementId: string): Promise<HTMLElement> {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const el = typeof document !== 'undefined' ? document.getElementById(elementId) : null;
      if (el && el.offsetWidth > 0 && el.offsetHeight > 0) {
        resolve(el);
        return;
      }
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (now - start >= CHART_CAPTURE_MAX_WAIT_MS) {
        reject(new Error(`Chart ${elementId} did not become ready in time`));
        return;
      }
      setTimeout(attempt, CHART_CAPTURE_RETRY_INTERVAL_MS);
    };
    attempt();
  });
}

function activatePerformanceTab(tabValue: 'overview' | 'forecasting'): boolean {
  if (typeof document === 'undefined') return false;
  const trigger = document.querySelector<HTMLElement>(`[role="tab"][value="${tabValue}"]`);
  if (!trigger) {
    reportLogger.warn('Export tab trigger not found', { tabValue });
    return false;
  }
  trigger.click();
  return true;
}

function scrollElementIntoView(element: HTMLElement) {
  try {
    element.scrollIntoView({ block: 'center' });
  } catch (error) {
    reportLogger.warn('Failed to scroll element during export', { elementId: element.id, error: (error as Error)?.message });
  }
}

async function prepareChartImage(elementId: string): Promise<HTMLElement | null> {
  try {
    const element = await waitForChartReady(elementId);
    scrollElementIntoView(element);
    return element;
  } catch (error) {
    reportLogger.warn('Chart did not become ready in time', { elementId, error: (error as Error)?.message });
    return null;
  }
}

export default function Reports() {
  const { selectedProject, setSelectedProject } = useProjectSelection(resolveInitialProject());
  const exportState = useExportState(defaultChartSelection);
  const { isExporting, setExporting, dialogOpen, setDialogOpen, selectedCharts, setSelectedCharts, selectedKPICard, openKpiDialog, kpiDialogOpen, setKpiDialogOpen } = exportState;

  const { toast } = useToast();

  useEffect(() => {
    if (Number.isFinite(selectedProject)) {
      saveProjectId(selectedProject);
    }
  }, [selectedProject, saveProjectId]);

  // Unified data (project, tasks, earned value)
  const {
    project,
    tasks,
    earnedValueMetrics,
    timelineProgress,
    percentComplete,
    budgetUtilization,
    isLoading: projectLoading,
    error: projectError,
  } = useUnifiedProjectData(selectedProject);
  const { data: projects, isLoading: projectsLoading, error: projectsError } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 60_000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
  });

  // Baselines
  const { data: baselines, isLoading: baselinesLoading, error: baselinesError, refetch: refetchBaselines } = useQuery({
    queryKey: ['/api/baselines', selectedProject],
    queryFn: async () => {
      const response = await fetch(`/api/baselines/${selectedProject}`, {
        credentials: 'include',
      });
      if (!response.ok) {
        reportLogger.warn('Baselines fetch failed', { status: response.status, statusText: response.statusText });
        throw new Error(`Failed to load baselines (${response.status})`);
      }

      const payload = await response.text();
      if (!payload) {
        return [];
      }

      try {
        const parsed = JSON.parse(payload);
        if (!Array.isArray(parsed)) {
          reportLogger.warn('Baselines payload was not an array', { typeofPayload: typeof parsed });
          return [];
        }
        return parsed;
      } catch (error) {
        reportLogger.warn('Baselines response was not valid JSON', { error: (error as Error)?.message });
        return [];
      }
    },
    staleTime: 60_000,
    refetchInterval: false,
    enabled: !!selectedProject,
  });

  const projectList = useMemo<ProjectSummary[]>(() => (Array.isArray(projects) ? (projects as ProjectSummary[]) : []), [projects]);
  const baselineSnapshots = useMemo<BaselineSnapshot[]>(() => (Array.isArray(baselines) ? (baselines as BaselineSnapshot[]) : []), [baselines]);

  const isLoading = projectLoading || projectsLoading || baselinesLoading;
  const hasError = projectError || projectsError || baselinesError;

  useEffect(() => {
    reportLogger.debug('Page init', { selectedProject, hasError, isLoading });
  }, [selectedProject, hasError, isLoading]);

  // Preload chart captures early for faster export
  useEffect(() => {
    const ids = [
      'cash-flow-forecast-chart',
      'performance-intelligence-trends-chart',
      'performance-intelligence-forecasting-chart',
      'performance-intelligence-forecasting-trajectory-chart',
    ];
    const timer = setTimeout(() => {
      if (typeof document === 'undefined') return;
      try {
        exportService.preloadChartsForExport(ids, { executiveQuality: true });
      } catch (error) {
        reportLogger.warn('Chart preload failed', { error: (error as Error)?.message });
      }
    }, EXPORT_PRELOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // Initialize selected project from query string (?project=ID) once projects are loaded
  useEffect(() => {
    if (typeof window === 'undefined' || projectList.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('project');
    if (!q) return;

    const parsed = safeParseNumber(q);
    if (typeof parsed !== 'number' || !Number.isFinite(parsed)) {
      return;
    }

    const normalizedId = Math.trunc(parsed);
    const exists = projectList.some((p) => p.id === normalizedId);
    if (exists && normalizedId !== selectedProject) {
      setSelectedProject(normalizedId);
    }
  }, [projectList, selectedProject, setSelectedProject]);

  useEffect(() => {
    if (projectList.length === 0) return;
    const projectExists = projectList.some((project) => project.id === selectedProject);
    if (!projectExists) {
      setSelectedProject(projectList[0].id);
    }
  }, [projectList, selectedProject, setSelectedProject]);

  const handleKPICardClick = (cardType: KPICardType) => {
    openKpiDialog(cardType);
  };

  const handleAiAnalyze = useCallback(() => {
    reportLogger.debug('AI analysis triggered', { projectId: project?.id });
    toast({ title: 'AI Analysis', description: 'Analysis request sent to the insights engine.' });
  }, [project?.id, toast]);

  // KPI calculations with defensive checks for loading/error states
  const spiParsed = safeParseNumber(
    earnedValueMetrics?.schedulePerformanceIndex ?? (earnedValueMetrics as any)?.spi ?? null
  );
  const cpiParsed = safeParseNumber(
    earnedValueMetrics?.costPerformanceIndex ?? (earnedValueMetrics as any)?.cpi ?? null
  );
  const scheduleVarianceParsed = safeParseNumber(
    earnedValueMetrics?.scheduleVariance ?? (earnedValueMetrics as any)?.sv ?? null
  );
  const costVarianceParsed = safeParseNumber(
    earnedValueMetrics?.costVariance ?? (earnedValueMetrics as any)?.cv ?? null
  );
  const spi = typeof spiParsed === 'number' && Number.isFinite(spiParsed) ? spiParsed : 1;
  const cpi = typeof cpiParsed === 'number' && Number.isFinite(cpiParsed) ? cpiParsed : 1;
  const scheduleVariance = typeof scheduleVarianceParsed === 'number' && Number.isFinite(scheduleVarianceParsed)
    ? scheduleVarianceParsed
    : 0;
  const costVariance = typeof costVarianceParsed === 'number' && Number.isFinite(costVarianceParsed)
    ? costVarianceParsed
    : 0;
  const legacyBudget = project && Object.prototype.hasOwnProperty.call(project as Record<string, unknown>, 'budget')
    ? (project as Record<string, unknown>).budget
    : undefined;
  const totalBudgetValue = safeParseNumber(project?.totalBudget ?? legacyBudget);
  const totalBudget = typeof totalBudgetValue === 'number' && Number.isFinite(totalBudgetValue) ? totalBudgetValue : 0;
  const earnedValueRaw = safeParseNumber(
    earnedValueMetrics?.earnedValue ?? (earnedValueMetrics as any)?.ev ?? null
  );
  const earnedValue = typeof earnedValueRaw === 'number' && Number.isFinite(earnedValueRaw) ? earnedValueRaw : 0;
  const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
  const plannedValueRaw = safeParseNumber(
    earnedValueMetrics?.plannedValue ?? (earnedValueMetrics as any)?.pv ?? null
  );
  const plannedValue = typeof plannedValueRaw === 'number' && Number.isFinite(plannedValueRaw) ? plannedValueRaw : 0;
  const progressBaseline = Number.isFinite(timelineProgress)
    ? (timelineProgress as number)
    : typeof percentComplete === 'number'
    ? percentComplete
    : earnedValuePercentage;

  const scheduleInsight = useMemo(
    () => assessSchedulePerformance(spi, scheduleVariance, plannedValue, totalBudget),
    [spi, scheduleVariance, plannedValue, totalBudget]
  );
  const costInsight = useMemo(
    () => assessCostPerformance(cpi, costVariance, totalBudget, budgetUtilization),
    [cpi, costVariance, totalBudget, budgetUtilization]
  );
  const progressInsight = useMemo(
    () => assessProgressPerformance(earnedValuePercentage, progressBaseline),
    [earnedValuePercentage, progressBaseline]
  );
  const scheduleAccent = useMemo(() => getSeverityAccent(scheduleInsight.severity), [scheduleInsight]);
  const costAccent = useMemo(() => getSeverityAccent(costInsight.severity), [costInsight]);
  const progressAccent = useMemo(() => getSeverityAccent(progressInsight.severity), [progressInsight]);

  // Unified risk assessment across app
  const riskAssessment = useMemo(() => getUnifiedRiskLevel(spi, cpi), [spi, cpi]);
  const riskSeverity: InsightSeverity =
    riskAssessment.level === 'CRITICAL'
      ? 'critical'
      : riskAssessment.level === 'HIGH'
      ? 'warning'
      : riskAssessment.level === 'MEDIUM'
      ? 'stable'
      : 'positive';
  const riskAccent = useMemo(() => getSeverityAccent(riskSeverity), [riskSeverity]);

  async function handleExport(format: 'csv' | 'pdf', reportType: 'executive' | 'detailed' | 'comprehensive' | 'financial' | 'timeline') {
    const previousActiveTab = typeof document !== 'undefined'
      ? (document.querySelector('[role="tab"][data-state="active"]') as HTMLElement | null)
      : null;
    const previousScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    let viewRestored = false;
    const restoreView = () => {
      if (viewRestored) return;
      viewRestored = true;
      if (previousActiveTab && previousActiveTab.dataset.state !== 'active') {
        previousActiveTab.click();
      }
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: previousScrollY });
      }
    };

    try {
      setExporting(true);
      if (!project) {
        reportLogger.warn('Export attempted without project context');
        toast({ title: 'Export Unavailable', description: 'Project data is not ready yet.', variant: 'destructive' });
        return;
      }
      const exportOptions: ExportOptions = {
        format,
        reportType,
        includeCharts: format === 'pdf',
      };
      const chartsToInclude: string[] = [];
      if (selectedCharts.kpiMetrics) chartsToInclude.push('kpiMetrics');
      if (selectedCharts.cashFlowForecast) chartsToInclude.push('cashFlowForecast');
      if (selectedCharts.performanceIntelligence) chartsToInclude.push('performanceIntelligence');
      if (selectedCharts.ganttChart) chartsToInclude.push('ganttChart');
      const baseReportData: ReportData = {
        project,
        tasks: tasks || [],
        earnedValueMetrics,
        reportDate: new Date().toISOString(),
        reportType,
        chartsToInclude,
        chartImages: {},
      };

      const chartImages: ChartImageMap = {};
      if (format === 'pdf' && exportOptions.includeCharts) {
        // 1) Cash flow
        if (selectedCharts.cashFlowForecast) {
          const element = await prepareChartImage('cash-flow-forecast-chart');
          if (element) {
            const img = await exportService.captureChartAsImageCached('cash-flow-forecast-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
            if (img) {
              chartImages['cashFlowForecast'] = img;
            } else {
              reportLogger.warn('Cash flow chart capture returned empty result');
            }
          }
        }
        // 2) Performance Trends (switch tab to ensure render)
        if (selectedCharts.performanceIntelligence) {
          activatePerformanceTab('overview');

          const trendsElement = await prepareChartImage('performance-intelligence-trends-chart');
          if (trendsElement) {
            const trendsImg = await exportService.captureChartAsImageCached('performance-intelligence-trends-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
            if (trendsImg) {
              chartImages['performanceTrends'] = trendsImg;
            } else {
              reportLogger.warn('Performance trends chart capture returned empty result');
            }
          }

          // 3) Forecasting
          activatePerformanceTab('forecasting');

          let forecastingCaptured = false;
          const forecastingElement = await prepareChartImage('performance-intelligence-forecasting-chart');
          if (forecastingElement) {
            const forecastingImg = await exportService.captureChartAsImageCached('performance-intelligence-forecasting-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
            if (forecastingImg) {
              chartImages['performanceForecasting'] = forecastingImg;
              forecastingCaptured = true;
            } else {
              reportLogger.warn('Forecasting chart capture returned empty result');
            }
          } else {
            reportLogger.warn('Forecasting chart preparation failed, attempting trajectory fallback');
          }

          if (!forecastingCaptured) {
            const fallbackElement = await prepareChartImage('performance-intelligence-forecasting-trajectory-chart');
            if (fallbackElement) {
              const trajectoryImg = await exportService.captureChartAsImageCached('performance-intelligence-forecasting-trajectory-chart', { backgroundColor: '#ffffff', scale: 3, executiveQuality: true, useCache: true });
              if (trajectoryImg) {
                chartImages['performanceForecasting'] = trajectoryImg;
              } else {
                reportLogger.warn('Forecasting trajectory capture returned empty result');
              }
            }
          }
        }
        // 4) Optional: Gantt via schedule page capture
        if (selectedCharts.ganttChart) {
          const ganttImg = await exportService.captureGanttFromSchedulePage(String(selectedProject));
          if (ganttImg) chartImages['ganttChart'] = ganttImg;
        }
      }

      baseReportData.chartImages = chartImages;

      if (format === 'pdf') {
        try {
          const html = await exportService.generatePDFContent(baseReportData as any);
          const filename = `${project.name}_${reportType}_report.pdf`;
          const serverPdfSuccess = await exportService.requestServerPdf(html, filename);
          if (serverPdfSuccess) {
            toast({ title: 'Export Successful', description: 'Server PDF generated' });
            setDialogOpen(false);
            reportLogger.debug('Report PDF export completed (server)', { reportType, chartsIncluded: chartsToInclude });
            return;
          }
        } catch (serverPdfErr) {
          reportLogger.warn('Server PDF not available, falling back', { error: (serverPdfErr as Error)?.message });
        }
      }

      // Client-side fallback (CSV/JSON or PDF fallback)
      await exportService.exportReport(baseReportData as any, exportOptions);

      toast({ title: 'Export Successful', description: `Report exported as ${format.toUpperCase()}` });
      setDialogOpen(false);
      reportLogger.debug('Report export completed (client)', { format, reportType, chartsIncluded: chartsToInclude });
    } catch (e) {
      reportLogger.warn('Report export failed', { error: (e as Error)?.message });
      toast({ title: 'Export Failed', description: 'Unable to generate report. Please try again.', variant: 'destructive' });
    } finally {
      restoreView();
      setExporting(false);
    }
  }

  async function handleGanttExport() {
    try {
      setExporting(true);
      reportLogger.debug('Starting Gantt export', { tasksCount: tasks?.length, projectName: project?.name });

      if (!tasks || !project) {
        reportLogger.warn('Gantt export failed: missing data', { hasTasks: !!tasks, hasProject: !!project });
        toast({ title: 'Export Failed', description: 'No task data available. Please try again.', variant: 'destructive' });
        return;
      }

      const vectorFilename = `${project.name.replace(/\s+/g,'_')}_Gantt_Chart.pdf`;
      const vectorSuccess = await exportService.exportVectorGantt(project, tasks, vectorFilename);
      if (vectorSuccess) {
        toast({ title: 'Export Successful', description: 'Gantt chart exported as PDF' });
        reportLogger.debug('Gantt export completed (vector)', { projectId: project.id });
        return;
      }

      const screenshot = await exportService.captureGanttFromSchedulePage(String(selectedProject));
      if (screenshot) {
        await exportService.saveImageAsPdf(screenshot, {
          filename: vectorFilename,
          orientation: 'landscape',
          title: `Schedule Gantt - ${project.name}`,
          subtitle: 'Captured from live project schedule'
        });
        toast({ title: 'Export Successful', description: 'Gantt chart exported as PDF' });
        reportLogger.debug('Gantt export completed (schedule screenshot)', { projectId: project.id });
        return;
      }

      const ganttHtml = exportService.generateGanttChartHTML(tasks, project);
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

      const serverFilename = `${project.name.replace(/\s+/g,'_')}_Gantt_Chart.pdf`;
      const serverPdfSuccess = await exportService.requestServerPdf(html, serverFilename);
      if (serverPdfSuccess) {
        toast({ title: 'Export Successful', description: 'Gantt chart exported as PDF' });
        reportLogger.debug('Gantt export completed (server)', { projectId: project.id });
        return;
      }

      // Fallback: Client-side PDF generation using html2canvas + jsPDF
      try {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        tempDiv.style.position = 'absolute';
        tempDiv.style.left = '-9999px';
        tempDiv.style.width = `${EXPORT_HTML_WIDTH_GANTT}px`;
        document.body.appendChild(tempDiv);

        try {
          const html2canvas = (window as any).html2canvas || (await import('html2canvas')).default;
          if (!html2canvas) {
            throw new Error('html2canvas not available');
          }

          const canvas = await html2canvas(tempDiv, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            width: EXPORT_HTML_WIDTH_GANTT,
            height: tempDiv.scrollHeight
          });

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
          pdf.save(serverFilename);
          toast({ title: 'Export Successful', description: 'Gantt chart exported as PDF' });
          reportLogger.debug('Gantt export completed (client fallback)', { projectId: project.id });
        } finally {
          if (tempDiv.parentNode) {
            tempDiv.parentNode.removeChild(tempDiv);
          }
        }
      } catch (clientError) {
        reportLogger.warn('Client-side Gantt PDF generation failed', { error: (clientError as Error)?.message });
        toast({ title: 'Export Failed', description: 'Unable to generate PDF. Please try again.', variant: 'destructive' });
      }
    } catch (e) {
      reportLogger.warn('Unexpected Gantt export failure', { error: (e as Error)?.message });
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

      const vectorFilename = `${project.name.replace(/\s+/g,'_')}_Task_Grid.pdf`;
      const vectorSuccess = await exportService.exportVectorTaskGrid(project, tasks, vectorFilename);
      if (vectorSuccess) {
        toast({ title: 'Export Successful', description: 'Task grid exported as PDF' });
        reportLogger.debug('Task grid export completed (vector)', { projectId: project.id });
        return;
      }

      const screenshot = await exportService.captureTaskGridFromSchedulePage(String(selectedProject));
      if (screenshot) {
        await exportService.saveImageAsPdf(screenshot, {
          filename: vectorFilename,
          orientation: 'landscape',
          title: `Task Grid - ${project.name}`,
          subtitle: 'Captured from live project schedule'
        });
        toast({ title: 'Export Successful', description: 'Task grid exported as PDF' });
        reportLogger.debug('Task grid export completed (schedule screenshot)', { projectId: project.id });
        return;
      }

      const taskGridHtml = exportService.generateTaskGridHTML(tasks, project);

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

      const filename = `${project.name.replace(/\s+/g,'_')}_Task_Grid.pdf`;
      const serverPdfSuccess = await exportService.requestServerPdf(html, filename);
      if (serverPdfSuccess) {
        toast({ title: 'Export Successful', description: 'Task grid exported as PDF' });
        reportLogger.debug('Task grid export completed (server)', { projectId: project.id });
        return;
      }

      // Fallback: Client-side PDF generation using html2canvas + jsPDF
      try {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        tempDiv.style.position = 'absolute';
        tempDiv.style.left = '-9999px';
        tempDiv.style.width = `${EXPORT_HTML_WIDTH_TASK_GRID}px`;
        document.body.appendChild(tempDiv);

        try {
          const html2canvas = (window as any).html2canvas || (await import('html2canvas')).default;
          if (!html2canvas) {
            throw new Error('html2canvas not available');
          }

          const canvas = await html2canvas(tempDiv, {
            backgroundColor: '#ffffff',
            scale: 2,
            useCORS: true,
            width: EXPORT_HTML_WIDTH_TASK_GRID,
            height: tempDiv.scrollHeight
          });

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
          pdf.save(filename);
          toast({ title: 'Export Successful', description: 'Task grid exported as PDF' });
          reportLogger.debug('Task grid export completed (client fallback)', { projectId: project.id });
        } finally {
          if (tempDiv.parentNode) {
            tempDiv.parentNode.removeChild(tempDiv);
          }
        }
      } catch (clientError) {
        reportLogger.warn('Client-side Task Grid PDF generation failed', { error: (clientError as Error)?.message });
        toast({ title: 'Export Failed', description: 'Unable to generate PDF. Please try again.', variant: 'destructive' });
      }
    } catch (e) {
      reportLogger.warn('Unexpected Task Grid export failure', { error: (e as Error)?.message });
      toast({ title: 'Export Failed', description: 'Unable to export Task Grid. Please try again.', variant: 'destructive' });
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

  // Format values for display (after loading check)
  const formattedEarnedValue = formatFinancialNumber(earnedValue);
  const formattedTotalBudget = formatFinancialNumber(totalBudget);

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">Nivel</h1>
              </Link>
              <Navigation />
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
                    {projectList.map((p) => (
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
              <Button aria-label="Export report" variant="ghost" size="sm" className="rounded-full px-6 py-2 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 border" disabled={isExporting}>
                <Download className="w-3 h-3 mr-1" /> Export <ChevronDown className="ml-2 h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Export Report Options</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setDialogOpen(true)}>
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
        <Suspense fallback={<SkeletonLoader />}>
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
            <div className="p-4"><ReportsAIHubLazy onAnalyze={handleAiAnalyze} projectName={project?.name || 'Unknown Project'} /></div>
          </div>
        </Suspense>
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
                className={`bg-white border border-gray-200 border-l-4 ${scheduleAccent.border} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('schedule')}
                title="Click for detailed schedule analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Schedule Performance</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${scheduleAccent.pill}`}>SPI {spi.toFixed(2)}</span>
                </div>
                <div className={`text-lg font-bold mb-1 ${scheduleAccent.title}`}>{scheduleInsight.label}</div>
                <div className="text-xs text-gray-500">{scheduleInsight.detail}</div>
              </div>
              <div 
                className={`bg-white border border-gray-200 border-l-4 ${costAccent.border} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('budget')}
                title="Click for detailed budget analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${costAccent.pill}`}>CPI {cpi.toFixed(2)}</span>
                </div>
                <div className={`text-lg font-bold mb-1 ${costAccent.title}`}>{costInsight.label}</div>
                <div className="text-xs text-gray-500">{costInsight.detail}</div>
              </div>
              <div 
                className={`bg-white border border-gray-200 border-l-4 ${progressAccent.border} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('progress')}
                title="Click for detailed progress analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Project Progress</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${progressAccent.pill}`}>
                    Time {Math.round(progressBaseline)}%
                  </span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{earnedValuePercentage}% complete</div>
                <div className={`text-xs font-medium ${progressAccent.title}`}>{progressInsight.label}</div>
                <div className="text-xs text-gray-500 mt-1">EV: ${formattedEarnedValue} of ${formattedTotalBudget}</div>
                <div className="text-xs text-gray-500">{progressInsight.detail}</div>
              </div>
              <div 
                className={`bg-white border border-gray-200 border-l-4 ${riskAccent.border} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('status')}
                title="Click for detailed status analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Risk Level</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${riskAccent.pill}`}>{riskAssessment.level}</span>
                </div>
                <div className={`text-lg font-bold mb-1 ${riskAccent.title}`}>{riskAssessment.level}</div>
                <div className={`text-xs font-medium ${riskAccent.title}`}>{riskAssessment.description}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {riskAssessment.indicators.length > 0 ? riskAssessment.indicators.join(' • ') : 'No active risk indicators'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Intelligence Dashboard */}
        <div id="performance-intelligence-chart">
          <ConsolidatedCharts baselines={baselineSnapshots} currentProject={{
            ...project,
            totalBudget: parseFloat(project?.totalBudget || '0'),
            startDate: project?.startDate instanceof Date ? project.startDate.toISOString() : (project?.startDate as any) || '',
            endDate: project?.endDate instanceof Date ? project.endDate.toISOString() : (project?.endDate as any) || ''
          } as any} earnedValueMetrics={earnedValueMetrics} tasks={tasks} onRefresh={refetchBaselines} onOpenWhatIf={() => {}} onCardClick={handleKPICardClick} />
        </div>

        {/* Export Dialog */}
        <ReportExportDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          isExporting={isExporting}
          selectedCharts={selectedCharts}
          setSelectedCharts={setSelectedCharts}
          onConfirm={() => handleExport('pdf', 'executive')}
        />

        <HealthCardExplanationDialog projectId={selectedProject} cardType={selectedKPICard} open={kpiDialogOpen} onOpenChange={setKpiDialogOpen} />
      </main>
    </div>
  );
}
