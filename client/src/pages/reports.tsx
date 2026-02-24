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
  Download, Activity, Bot, Printer, Database, ChevronDown, CheckCircle2, AlertTriangle, RefreshCw
} from 'lucide-react';

import Navigation from '@/components/navigation';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { FEATURE_FLAGS, STORAGE_KEYS } from '@/lib/constants';
import { HealthCardExplanationDialog } from '@/components/health-card-explanation-dialog';
import { getUnifiedRiskLevel } from '@/lib/risk';
import { ErrorBoundary } from '@/components/error-boundary';

import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';
import { exportService, type ExportOptions, type ReportData } from '@/lib/export-service';
import { useToast } from '@/hooks/use-toast';
import { useUser } from '@/contexts/user-context';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type {
  ExportChartSelection,
  ProjectSummary,
  BaselineSnapshot
} from './reports-types';
import {
  InsightSeverity,
  getSeverityAccent,
  severityFromDelay
} from '@/lib/performance-insights';
import ReportExportDialog from './reports/ReportExportDialog';
import {
  getStoredProjectId,
  saveProjectId,
  safeParseNumber,
} from '@/lib/project-validation';
type KPICardType = 'status' | 'progress' | 'budget' | 'schedule';

const defaultChartSelection: ExportChartSelection = {
  kpiMetrics: true,
  cashFlowForecast: false,
  performanceIntelligence: false,
  ganttChart: false,
};

const ReportsAIHubLazy = lazy(async () => {
  const module = await import('@/components/reports-ai-hub');
  return { default: module.ReportsAIHub };
});

const ConsolidatedChartsLazy = lazy(async () => {
  const module = await import('@/components/consolidated-charts');
  return { default: module.ConsolidatedCharts };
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
  pending?: boolean;
  badgeNote?: string;
}

function assessSchedulePerformance(
  spi: number,
  scheduleVariance: number,
  plannedValue: number,
  totalBudget: number,
  hasSPI: boolean,
  plannedValueRaw: number | null
): PerformanceInsight {
  if (!hasSPI) {
    return {
      severity: "stable",
      label: "Data pending",
      detail: "Awaiting schedule index",
      pending: true,
    };
  }
  const safeSPI = Number.isFinite(spi) ? spi : 0;
  const hasPV = typeof plannedValueRaw === "number" && Number.isFinite(plannedValueRaw) && plannedValueRaw > 0;
  const baseline = hasPV ? plannedValue : 0;
  const variancePct = hasPV && baseline > 0 ? (scheduleVariance / baseline) * 100 : 0;
  const absVariance = Math.abs(scheduleVariance);
  const isAhead = safeSPI >= 1.02 || scheduleVariance > 0;
  const isBehind = safeSPI <= 0.98 || scheduleVariance < 0;
  const severity: InsightSeverity = isAhead ? "positive" : isBehind ? "warning" : "stable";
  const label = isAhead ? "Ahead of schedule" : isBehind ? "Behind schedule" : "On schedule";
  const direction = variancePct >= 0 ? 'ahead of plan' : 'behind plan';
  const detail = hasPV
    ? `SPI ${safeSPI.toFixed(2)} • ${Math.abs(variancePct).toFixed(1)}% ${direction}${
        absVariance > 0 ? ` ($${formatFinancialNumber(absVariance)})` : ''
      }`
    : `SPI ${safeSPI.toFixed(2)} • Awaiting baseline (PV)`;
  return { severity, label, detail, pending: !hasPV };
}

function assessCostPerformance(
  cpi: number,
  costVariance: number,
  totalBudget: number,
  budgetUtilization?: number,
  hasCPI?: boolean
): PerformanceInsight {
  if (!hasCPI) {
    return {
      severity: "stable",
      label: "Data pending",
      detail: "Awaiting cost index",
      pending: true,
    };
  }
  const safeCPI = Number.isFinite(cpi) ? cpi : 0;
  const baseline = totalBudget > 0 ? totalBudget : 1;
  const variancePct = baseline > 0 ? (costVariance / baseline) * 100 : 0;
  const absVariance = Math.abs(costVariance);
  const isEfficient = safeCPI >= 1.02 || costVariance >= 0;
  const isOverrun = safeCPI <= 0.98 || costVariance < 0;
  const severity: InsightSeverity = isEfficient ? "positive" : isOverrun ? "warning" : "stable";
  const label = isEfficient ? "Cost efficiency holding" : isOverrun ? "Potential overrun" : "Spending on target";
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
  planTodayPercent: number | null
): PerformanceInsight {
  if (planTodayPercent === null || !Number.isFinite(planTodayPercent)) {
    return {
      severity: 'stable',
      label: 'Data pending',
      detail: 'Awaiting plan baseline (PV/BAC)',
      pending: true,
      badgeNote: 'PV/BAC',
    };
  }

  const baseline = planTodayPercent;
  const delta = progressPercent - baseline;
  const isAhead = delta > 5;
  const isBehind = delta < -5;
  const severity: InsightSeverity = isAhead ? "positive" : isBehind ? "warning" : "stable";
  const label = isAhead ? "Ahead of schedule" : isBehind ? "Behind schedule" : "On plan";

  const detail = `${progressPercent}% complete vs ${Math.round(baseline)}% plan today (PV/BAC) (${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pts)`;

  return { severity, label, detail, badgeNote: 'PV/BAC' };
}

function resolveInitialProject(): number | null {
  const stored = getStoredProjectId(Number.NaN);

  if (typeof window === 'undefined') {
    return Number.isFinite(stored) && stored > 0 ? stored : null;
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

  return Number.isFinite(stored) && stored > 0 ? stored : null;
}

function useProjectSelection(initialProject: number | null) {
  const [selectedProject, setSelectedProject] = useState<number | null>(initialProject);

  // Keep URL query param in sync when user switches project in the dropdown
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const current = params.get('project');
    if (selectedProject === null) {
      if (current) {
        params.delete('project');
        const query = params.toString();
        const url = `${window.location.pathname}${query ? `?${query}` : ''}`;
        window.history.replaceState({}, '', url);
      }
      return;
    }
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

function ReportsSectionErrorFallback({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <Card className="border-amber-200 bg-amber-50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-amber-800">
          <AlertTriangle className="h-5 w-5" />
          This report section failed to load
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-amber-900">
        <p>{error.message || "An unexpected rendering error occurred."}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={reset} className="border-amber-300">
            <RefreshCw className="mr-2 h-4 w-4" />
            Retry section
          </Button>
          <Button variant="outline" onClick={() => window.location.reload()} className="border-amber-300">
            Reload page
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Reports() {
  const { selectedProject, setSelectedProject } = useProjectSelection(resolveInitialProject());
  const exportState = useExportState(defaultChartSelection);
  const { isExporting, setExporting, dialogOpen, setDialogOpen, selectedCharts, setSelectedCharts, selectedKPICard, openKpiDialog, kpiDialogOpen, setKpiDialogOpen } = exportState;
  const { user } = useUser();

  const { toast } = useToast();
  const userInitials = useMemo(() => {
    const first = (user as any)?.firstName?.[0];
    const last = (user as any)?.lastName?.[0];
    if (first || last) return `${first ?? ''}${last ?? ''}`.toUpperCase();
    const fallback = (user?.name ?? 'U')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
    return fallback || 'U';
  }, [user]);

  useEffect(() => {
    if (typeof selectedProject === 'number' && Number.isFinite(selectedProject) && selectedProject > 0) {
      saveProjectId(selectedProject);
    } else if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
    }
  }, [selectedProject, saveProjectId]);

  // Unified data (project, tasks, earned value)
  const {
    project,
    tasks,
    earnedValueMetrics,
    percentComplete,
    budgetUtilization,
    currentApprovedBudget,
    changeOrderInsights,
    isLoading: projectLoading,
    error: projectError,
  } = useUnifiedProjectData(selectedProject);
  const { data: projects, isLoading: projectsLoading, error: projectsError } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 60_000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: true,
  });

  // Baselines
  const { data: baselines, refetch: refetchBaselines } = useQuery({
    queryKey: ['/api/baselines', selectedProject ?? 'none'],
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
    enabled: typeof selectedProject === 'number' && selectedProject > 0,
  });

  const projectList = useMemo<ProjectSummary[]>(() => (Array.isArray(projects) ? (projects as ProjectSummary[]) : []), [projects]);
  const baselineSnapshots = useMemo<BaselineSnapshot[]>(() => (Array.isArray(baselines) ? (baselines as BaselineSnapshot[]) : []), [baselines]);

  const isLoading = projectLoading || projectsLoading;
  const hasError = projectError || projectsError;

  useEffect(() => {
    reportLogger.debug('Page init', { selectedProject, hasError, isLoading });
  }, [selectedProject, hasError, isLoading]);

  // Initialize selected project from query string (?project=ID) once projects are loaded
  useEffect(() => {
    if (typeof window === 'undefined' || projectList.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const q = params.get('project');
    if (!q) return;
    const parsed = parseInt(q, 10);
    if (!Number.isNaN(parsed)) {
      const exists = projectList.some((p) => p.id === parsed);
      if (exists && parsed !== selectedProject) {
        setSelectedProject(parsed);
      }
    }
  }, [projectList, selectedProject, setSelectedProject]);

  useEffect(() => {
    if (projectList.length === 0) {
      setSelectedProject(null);
      return;
    }
    const projectExists = projectList.some((project) => project.id === selectedProject);
    if (!projectExists) {
      setSelectedProject(projectList[0].id);
    }
  }, [projectList, selectedProject, setSelectedProject]);

  const handleKPICardClick = (cardType: KPICardType) => {
    openKpiDialog(cardType);
  };

  const handleAiAnalyze = useCallback(() => {
    reportLogger.debug('Insights analysis triggered', { projectId: project?.id });
    toast({ title: 'Insights Analysis', description: 'Analysis request sent to the insights engine.' });
  }, [project?.id, toast]);

  // KPI calculations with defensive checks for loading/error states
  const spiParsed = safeParseNumber(
    earnedValueMetrics?.schedulePerformanceIndex ?? (earnedValueMetrics as any)?.spi ?? null
  );
  const cpiParsed = safeParseNumber(
    earnedValueMetrics?.costPerformanceIndex ?? (earnedValueMetrics as any)?.cpi ?? null
  );
  const actualCostParsed = safeParseNumber(
    earnedValueMetrics?.actualCost ?? (earnedValueMetrics as any)?.ac ?? null
  );
  const scheduleVarianceParsed = safeParseNumber(
    earnedValueMetrics?.scheduleVariance ?? (earnedValueMetrics as any)?.sv ?? null
  );
  const costVarianceParsed = safeParseNumber(
    earnedValueMetrics?.costVariance ?? (earnedValueMetrics as any)?.cv ?? null
  );
  const spiValid = typeof spiParsed === 'number' && Number.isFinite(spiParsed);
  const cpiValid = typeof cpiParsed === 'number' && Number.isFinite(cpiParsed);
  const hasActualCost = typeof actualCostParsed === 'number' && Number.isFinite(actualCostParsed) && actualCostParsed > 0;
  const spi = spiValid ? (spiParsed as number) : 0;
  const cpi = cpiValid ? (cpiParsed as number) : 0;
  const hasSPI = spiValid;
  const hasCPI = cpiValid && hasActualCost;
  const scheduleVariance = typeof scheduleVarianceParsed === 'number' && Number.isFinite(scheduleVarianceParsed)
    ? scheduleVarianceParsed
    : 0;
  const costVariance = typeof costVarianceParsed === 'number' && Number.isFinite(costVarianceParsed)
    ? costVarianceParsed
    : 0;
  // Use CO-adjusted budget (Current Approved Budget) for all BAC-related calculations
  // This includes approved change orders to accurately reflect the authorized budget
  const totalBudget = currentApprovedBudget > 0 ? currentApprovedBudget : 0;
  const earnedValueRaw = safeParseNumber(
    earnedValueMetrics?.earnedValue ?? (earnedValueMetrics as any)?.ev ?? null
  );
  const earnedValue = typeof earnedValueRaw === 'number' && Number.isFinite(earnedValueRaw) ? earnedValueRaw : 0;
  const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
  const plannedValueRaw = safeParseNumber(
    earnedValueMetrics?.plannedValue ?? (earnedValueMetrics as any)?.pv ?? null
  );
  const plannedValue = typeof plannedValueRaw === 'number' && Number.isFinite(plannedValueRaw) ? plannedValueRaw : 0;
  // Plan-today baseline: PV / BAC * 100 (no fallback if missing)
  const planTodayPercent = totalBudget > 0 && plannedValue > 0
    ? Math.round((plannedValue / totalBudget) * 100)
    : null;

  const scheduleInsight = useMemo(
    () => assessSchedulePerformance(spi, scheduleVariance, plannedValue, totalBudget, hasSPI, plannedValueRaw),
    [spi, scheduleVariance, plannedValue, totalBudget, hasSPI, plannedValueRaw]
  );
  const costInsight = useMemo(
    () => assessCostPerformance(cpi, costVariance, totalBudget, budgetUtilization, hasCPI),
    [cpi, costVariance, totalBudget, budgetUtilization, hasCPI]
  );
  const progressInsight = useMemo(
    () => assessProgressPerformance(earnedValuePercentage, planTodayPercent),
    [earnedValuePercentage, planTodayPercent]
  );
  const scheduleAccent = useMemo(() => getSeverityAccent(scheduleInsight.severity), [scheduleInsight]);
  const costAccent = useMemo(() => getSeverityAccent(costInsight.severity), [costInsight]);
  const progressAccent = useMemo(() => getSeverityAccent(progressInsight.severity), [progressInsight]);

  // Unified risk assessment across app
  const riskPending = !hasSPI || !hasCPI;
  const riskAssessment = useMemo(
    () => (riskPending ? null : getUnifiedRiskLevel(spi, cpi)),
    [riskPending, spi, cpi]
  );
  const riskSeverity: InsightSeverity =
    riskPending
      ? 'stable'
      : riskAssessment!.level === 'CRITICAL'
      ? 'critical'
      : riskAssessment!.level === 'HIGH'
      ? 'warning'
      : riskAssessment!.level === 'MEDIUM'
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

      if (format === 'pdf') {
        const pdfFilename = `${project.name.replace(/\s+/g, '_')}_${reportType}_report.pdf`;
        const routeSuccess = await exportService.requestServerPdfViaExportRoute({
          projectId: selectedProject ?? project.id,
          reportType,
          charts: chartsToInclude,
          filename: pdfFilename,
        });

        if (routeSuccess) {
          toast({ title: 'Export Successful', description: 'Server PDF generated' });
          setDialogOpen(false);
          reportLogger.debug('Report PDF export completed (export route)', { reportType, chartsIncluded: chartsToInclude });
          return;
        }

        reportLogger.warn('Export route PDF generation fell back to client capture', { reportType });
      }

      const baseReportData: ReportData = {
        project,
        tasks: tasks || [],
        earnedValueMetrics,
        currentApprovedBudget, // CO-adjusted budget for accurate BAC in exports
        reportDate: new Date().toISOString(),
        reportType,
        chartsToInclude,
        chartImages: {},
      };

      baseReportData.chartImages = {};

      if (format === 'pdf') {
        try {
          const html = await exportService.generatePDFContent(baseReportData as any);
          const pdfFilename = `${project.name}_${reportType}_report.pdf`;
          const serverPdfSuccess = await exportService.requestServerPdf(html, pdfFilename);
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

  if (hasError) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="pt-24 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
          <Card className="w-96 text-center">
            <CardHeader>
              <CardTitle className="text-destructive">Error Loading Reports</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">There was an error loading the reports data. Please refresh.</p>
              <Button onClick={() => window.location.reload()}>Refresh</Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (projectList.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 pt-24 pb-8">
          <Card className="border-dashed">
            <CardContent className="pt-6">
              <div className="space-y-4 text-center">
                <h2 className="text-xl font-semibold text-foreground">No Projects Yet</h2>
                <p className="text-muted-foreground">
                  Create your first project to unlock analytics and report exports.
                </p>
                <Button asChild>
                  <Link href="/projects">Create Your First Project</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (isLoading || !project) return <SkeletonLoader />;

  // Format values for display (after loading check)
  const formattedEarnedValue = formatFinancialNumber(earnedValue);
  const formattedTotalBudget = formatFinancialNumber(totalBudget);
  const consolidatedProject = {
    ...project,
    // Use CO-adjusted budget (Current Approved Budget) for charts
    totalBudget: currentApprovedBudget,
    startDate:
      project?.startDate instanceof Date
        ? project.startDate.toISOString()
        : (project?.startDate as any) || "",
    endDate:
      project?.endDate instanceof Date
        ? project.endDate.toISOString()
        : (project?.endDate as any) || "",
  };
  const handleOpenWhatIf = () => {};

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
                <span className="text-primary-foreground text-sm font-medium">{userInitials}</span>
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
                <Link href={`/dashboard/${selectedProject ?? project.id}`} className="hover:text-foreground transition-colors">Dashboard</Link>
                <span>/</span>
                <span className="text-foreground font-medium">Reports</span>
              </div>
              <div className="h-4 w-px bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select value={(selectedProject ?? project.id).toString()} onValueChange={(value) => setSelectedProject(parseInt(value))}>
                  <SelectTrigger className="w-auto max-w-[320px] h-9 rounded-full truncate">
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
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Insights Hub (hidden via feature flag) */}
        {FEATURE_FLAGS.AI_UI && (
          <ErrorBoundary fallback={ReportsSectionErrorFallback}>
            <Suspense fallback={<SkeletonLoader />}>
              <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
                <div className="p-4 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg"><Bot className="h-5 w-5 text-green-600" /></div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">Insights Hub</h3>
                        <p className="text-sm text-gray-600">Rules-based insights and automated reporting</p>
                      </div>
                    </div>
                    <span className="text-xs bg-green-100 px-3 py-1 rounded-full text-green-700 font-medium">Rules-based</span>
                  </div>
                </div>
                <div className="p-4"><ReportsAIHubLazy onAnalyze={handleAiAnalyze} projectName={project?.name || 'Unknown Project'} /></div>
              </div>
            </Suspense>
          </ErrorBoundary>
        )}

        {/* Executive KPI Dashboard */}
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
          <div className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Performance Dashboard</h3>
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
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${scheduleInsight.pending ? 'bg-gray-100 text-gray-500' : scheduleAccent.pill}`}>
                    {scheduleInsight.pending ? 'Data pending' : `SPI ${spi.toFixed(2)}`}
                  </span>
                </div>
                <div className={`text-lg font-bold mb-1 ${scheduleInsight.pending ? 'text-gray-500' : scheduleAccent.title}`}>{scheduleInsight.label}</div>
                <div className="text-xs text-gray-500">{scheduleInsight.detail}</div>
              </div>
              <div 
                className={`bg-white border border-gray-200 border-l-4 ${costAccent.border} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('budget')}
                title="Click for detailed budget analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${costInsight.pending ? 'bg-gray-100 text-gray-500' : costAccent.pill}`}>
                    {costInsight.pending ? 'Data pending' : `CPI ${cpi.toFixed(2)}`}
                  </span>
                </div>
                <div className={`text-lg font-bold mb-1 ${costInsight.pending ? 'text-gray-500' : costAccent.title}`}>{costInsight.label}</div>
                <div className="text-xs text-gray-500">{costInsight.detail}</div>
              </div>
              <div 
                className={`bg-white border border-gray-200 border-l-4 ${progressAccent.border} p-4 rounded-lg shadow-sm min-h-[6rem] cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200`}
                onClick={() => handleKPICardClick('progress')}
                title="Click for detailed progress analysis"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-gray-600">Project Progress</span>
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${progressInsight.pending ? 'bg-gray-100 text-gray-500' : progressAccent.pill}`}>
                    {planTodayPercent !== null ? `Plan today ${planTodayPercent}% (PV/BAC)` : 'Data pending'}
                  </span>
                </div>
                <div className="text-lg font-bold text-gray-900 mb-1">{earnedValuePercentage}% complete</div>
                <div className="text-[11px] text-gray-500">
                  Plan baseline (PV/BAC): where the plan says we should be today.
                </div>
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
                  <span className={`text-xs px-2 py-1 rounded-full font-medium ${riskPending ? 'bg-gray-100 text-gray-500' : riskAccent.pill}`}>
                    {riskPending ? 'Data pending' : riskAssessment!.level}
                  </span>
                </div>
                <div className={`text-lg font-bold mb-1 ${riskPending ? 'text-gray-500' : riskAccent.title}`}>
                  {riskPending ? 'Data pending' : riskAssessment!.level}
                </div>
                <div className={`text-xs font-medium ${riskPending ? 'text-gray-500' : riskAccent.title}`}>
                  {riskPending ? 'Awaiting SPI and CPI for unified risk score.' : riskAssessment!.description}
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  {riskPending
                    ? `Missing ${!hasSPI && !hasCPI ? 'SPI and CPI' : !hasSPI ? 'SPI' : 'CPI'}`
                    : riskAssessment!.indicators.length > 0
                      ? riskAssessment!.indicators.join(' • ')
                      : 'No active risk indicators'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Intelligence Dashboard */}
        <div id="performance-intelligence-chart">
          <ErrorBoundary fallback={ReportsSectionErrorFallback}>
            <Suspense fallback={<SkeletonLoader />}>
              <ConsolidatedChartsLazy
                baselines={baselineSnapshots}
                currentProject={consolidatedProject as any}
                earnedValueMetrics={earnedValueMetrics}
                tasks={tasks}
                onRefresh={refetchBaselines}
                onOpenWhatIf={handleOpenWhatIf}
                onCardClick={handleKPICardClick}
              />
            </Suspense>
          </ErrorBoundary>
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

        <HealthCardExplanationDialog projectId={selectedProject ?? project.id} cardType={selectedKPICard} open={kpiDialogOpen} onOpenChange={setKpiDialogOpen} />
      </main>
    </div>
  );
}
