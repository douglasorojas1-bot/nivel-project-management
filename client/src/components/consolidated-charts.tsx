/**
 * Centralizes 10+ useState slices, worker orchestration, and data transformation for all EVM charts.
 *
 * Note: Kept in a single file to maintain a single source of truth for baseline comparisons and avoid prop-drilling.
 */
import { useState, useEffect, useMemo, Suspense, useCallback } from 'react';
import type { Task } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { useCPMWorker } from '@/hooks/use-workers';
import { downsampleLTTB } from '@/lib/downsample';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { useToast } from "@/hooks/use-toast";
import { CashFlowSkeleton } from '@/components/ui/component-skeletons';
import { CashFlowForecast } from '@/components/cash-flow-forecast';
import { ChartExportWrapper } from '@/components/chart-export-wrapper';
import { 
  AlertTriangle, Target, Calendar, DollarSign, 
  Activity, LineChart, CheckCircle2,
  ArrowUp, ArrowDown, Minus, Loader2,
  Flag, X, BarChart3
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import InfoTooltip from '@/components/info-tooltip';
import { ConfidenceBandsTooltip } from '@/components/confidence-bands-tooltip';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart, ReferenceLine, ReferenceArea, LabelList, BarChart as RechartsBarChart, Bar, Customized } from 'recharts';
import { getUnifiedRiskLevel } from '@/lib/risk';
import { computeSPI_t, computeTEAC, computeESBreakdown, computeTEACWithTasks, formatCurrencyCompact, computeForecastConfidence, computeTrend } from '@/lib/forecasting';
import type { ForecastConfidenceResult, TrendResult } from '@/lib/forecasting';
import {
  InsightSeverity,
  mergeSeverity,
  severityFromDelay,
  severityFromIndex,
  severityFromVariance
} from '@/lib/performance-insights';
import { safeParseNumber } from '@/lib/project-validation';

const toFiniteNumber = (value: unknown, fallback = 0): number => {
  const parsed = safeParseNumber(value);
  return parsed !== null && Number.isFinite(parsed) ? parsed : fallback;
};

const optionalNumber = (value: unknown): number | null => {
  const parsed = safeParseNumber(value);
  return parsed !== null && Number.isFinite(parsed) ? parsed : null;
};

type SvgLegendItem = { label: string; color: string; type?: 'line' | 'bar'; dashArray?: string };
const SvgLegend = ({
  items,
  x = 20,
  y = 12,
  gap = 150,
}: {
  items: SvgLegendItem[];
  x?: number;
  y?: number;
  gap?: number;
}) => (
  <g transform={`translate(${x}, ${y})`}>
    {items.map((item, index) => (
      <g key={`${item.label}-${index}`} transform={`translate(${index * gap}, 0)`}>
        {item.type === 'bar' ? (
          <rect x={0} y={-4} width={18} height={6} rx={2} fill={item.color} />
        ) : (
          <line
            x1={0}
            y1={0}
            x2={26}
            y2={0}
            stroke={item.color}
            strokeWidth={3}
            strokeDasharray={item.dashArray}
          />
        )}
        <text x={32} y={4} fill="#374151" fontSize={11} fontWeight="600">
          {item.label}
        </text>
      </g>
    ))}
  </g>
);

interface Baseline {
  id: string;
  name: string;
  type?: 'auto' | 'milestone' | 'weekly' | 'manual';
  createdAt: string;
  scheduleVariance: number;
  costVariance: number;
  spi: number;
  cpi: number;
  progressPercent: number;
  totalBudget: number;
  isActive: boolean;
  milestonePercent?: number;
}

interface CurrentProject {
  id: number;
  name: string;
  totalBudget: number;
  startDate: string;
  endDate: string;
  description: string;
  location: string;
}

interface ConsolidatedChartsProps {
  baselines: any[];
  currentProject: any;
  earnedValueMetrics?: any;
  tasks?: Task[];
  onRefresh: () => void;
  onOpenWhatIf: () => void;
  onCardClick?: (cardType: 'status' | 'progress' | 'budget' | 'schedule') => void;
}

const formatSnapshotTypeLabel = (baseline?: Baseline | null): string => {
  if (!baseline) return "Snapshot";
  switch (baseline.type) {
    case "auto":
      return "Auto";
    case "milestone":
      return "Milestone";
    case "weekly":
      return "Weekly";
    case "manual":
      return "Manual";
    default:
      return "Snapshot";
  }
};


export function ConsolidatedCharts({ baselines, currentProject, earnedValueMetrics, tasks = [], onRefresh, onOpenWhatIf, onCardClick }: ConsolidatedChartsProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [activeTab, setActiveTab] = useState('cash-flow');
  const [isSavingCheckpoint, setIsSavingCheckpoint] = useState(false);
  // Forecast tab: EAC method selection
  const [eacMethod, setEacMethod] = useState<'cpi' | 'optimistic' | 'timecost'>('cpi');
  // Forecast tab: Schedule method selection (timeline)
  const [timelineMethod, setTimelineMethod] = useState<'es' | 'spi'>('es');

  // Reports-only contextual banners to avoid misleading zeros
  const now = new Date();
  const projectStart = new Date(currentProject?.startDate || now);
  const hasStarted = now >= projectStart;
  const budgetAtCompletion = toFiniteNumber(currentProject?.totalBudget ?? (currentProject as any)?.budget);
  const ev = toFiniteNumber(earnedValueMetrics?.earnedValue ?? earnedValueMetrics?.ev);
  const pv = toFiniteNumber(earnedValueMetrics?.plannedValue ?? earnedValueMetrics?.pv);
  const ac = toFiniteNumber(earnedValueMetrics?.actualCost ?? earnedValueMetrics?.ac);
  const overallProgress = useMemo(() => {
    if (budgetAtCompletion > 0 && ev >= 0) return (ev / budgetAtCompletion) * 100;
    const fallbackProgress = toFiniteNumber((currentProject as any)?.progressPercent);
    return fallbackProgress;
  }, [budgetAtCompletion, currentProject, ev]);
  const noDataYet = hasStarted && ev === 0 && ac === 0 && Math.round(overallProgress) === 0;
  const insufficientSnapshots = (baselines?.length || 0) < 2;

  // Forecast confidence based on project progress and baseline history
  const forecastConfidence = useMemo((): ForecastConfidenceResult => {
    const baselineCount = baselines?.length || 0;
    return computeForecastConfidence(overallProgress, baselineCount);
  }, [overallProgress, baselines?.length]);

  // SPI trend: compare current SPI to previous baseline's SPI
  const spiTrendResult = useMemo((): TrendResult => {
    const currentSPI = earnedValueMetrics?.schedulePerformanceIndex ?? 1;
    const previousBaseline = baselines?.length >= 2 ? baselines[baselines.length - 2] : null;
    const previousSPI = previousBaseline?.spi ?? null;
    return computeTrend(currentSPI, previousSPI);
  }, [earnedValueMetrics?.schedulePerformanceIndex, baselines]);

  // CPI trend: compare current CPI to previous baseline's CPI
  const cpiTrendResult = useMemo((): TrendResult => {
    const currentCPI = earnedValueMetrics?.costPerformanceIndex ?? 1;
    const previousBaseline = baselines?.length >= 2 ? baselines[baselines.length - 2] : null;
    const previousCPI = previousBaseline?.cpi ?? null;
    return computeTrend(currentCPI, previousCPI);
  }, [earnedValueMetrics?.costPerformanceIndex, baselines]);

  const [forecastExplanationDialog, setForecastExplanationDialog] = useState<'timeline' | 'budget' | 'risk' | null>(null);
  const [timelineDetailMethod, setTimelineDetailMethod] = useState<'es' | 'spi'>(timelineMethod);
  const [budgetDetailMethod, setBudgetDetailMethod] = useState<'cpi' | 'optimistic' | 'timecost'>(eacMethod);
  const { toast } = useToast();
  const [roleView, setRoleView] = useState<'executive' | 'pm'>('executive');
  const [serverCashFlow, setServerCashFlow] = useState<any[] | null>(null);
  const [serverTrends, setServerTrends] = useState<any[] | null>(null);

  const fetchServerAnalytics = useCallback(async () => {
    const pid = currentProject?.id;
    if (!pid) return null;

    const [cashFlowResult, trendsResult] = await Promise.allSettled([
      (async () => {
        try {
          const res = await fetch(`/api/projects/${pid}/aggregates/cash-flow-monthly`);
          if (!res.ok) return null;
          const json = await res.json();
          return Array.isArray(json?.data) ? json.data : null;
        } catch {
          return null;
        }
      })(),
      (async () => {
        try {
          const res = await fetch(`/api/projects/${pid}/baselines/trends`);
          if (!res.ok) return null;
          const json = await res.json();
          return Array.isArray(json?.series) ? json.series : null;
        } catch {
          return null;
        }
      })(),
    ]);

    const cashFlow = cashFlowResult.status === 'fulfilled' ? cashFlowResult.value : null;
    const trends = trendsResult.status === 'fulfilled' ? trendsResult.value : null;
    return { cashFlow, trends };
  }, [currentProject?.id]);

  // Keep dashboard sections visible by default (decoupled from role)
  useEffect(() => {
    let cancelled = false;
    if (!currentProject?.id) {
      setServerCashFlow(null);
      setServerTrends(null);
      return;
    }

    setServerCashFlow(null);
    setServerTrends(null);

    (async () => {
      const analytics = await fetchServerAnalytics();
      if (!analytics || cancelled) return;
      if (!cancelled) {
        setServerCashFlow(analytics.cashFlow ?? null);
        setServerTrends(analytics.trends ?? null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentProject?.id, fetchServerAnalytics]);

  // Critical-path overdue amplification
  // Use worker for CPM if task count is large
  const useWorker = (tasks?.length || 0) > 200;
  const { cpmTasks: cpmTasksWorker, loading: cpmLoading } = useCPMWorker(tasks as Task[], useWorker);
  const cpmTasks = useMemo(() => {
    if (useWorker) return cpmTasksWorker;
    return (tasks && tasks.length > 0 ? calculateCPM(tasks as Task[]) : []);
  }, [useWorker, cpmTasksWorker, tasks]);
  const hasOverdueCritical = useMemo(() => {
    if (!cpmTasks || cpmTasks.length === 0) return false;
    const nowTs = Date.now();
    return cpmTasks.some(t => t.isCritical && new Date(t.endDate).getTime() < nowTs && t.status !== 'complete' && (t.progressPercent ?? 0) < 100);
  }, [cpmTasks]);

  // Helper function to format currency to whole dollars
  const formatCurrencyWhole = (amount: number) => {
    return Math.round(amount).toLocaleString();
  };
  // formatCurrencyCompact is imported from @/lib/forecasting

  // Set initial baseline
  useEffect(() => {
    if (baselines.length > 0) {
      const targetBaseline = baselines.find(b => b.isActive) || (baselines.length > 0 ? baselines[0] : null);
      if (!selectedBaseline || !baselines.find(b => b.id === selectedBaseline)) {
        if (targetBaseline) {
          setSelectedBaseline(targetBaseline.id);
        }
      }
    }
  }, [baselines, selectedBaseline]);

  useEffect(() => {
    setTimelineDetailMethod(timelineMethod);
  }, [timelineMethod]);

  useEffect(() => {
    setBudgetDetailMethod(eacMethod);
  }, [eacMethod]);

  // Helper functions for baseline analytics
  const calculateProjectedCompletion = (
    baseline: Baseline,
    project: CurrentProject,
    method: 'es' | 'spi' = timelineMethod
  ) => {
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const BAC = project.totalBudget || 0;
    const EV = earnedValueMetrics?.earnedValue ?? (baseline.progressPercent ? (baseline.progressPercent / 100) * BAC : 0);
    if (method === 'es') {
      const { PD, TEAC_days, projectedEnd, delayDays } = computeTEAC({ projectStart, projectEnd, BAC, EV });
      return {
        originalEnd: projectEnd,
        projectedEnd,
        delayDays,
        spi: earnedValueMetrics?.schedulePerformanceIndex ?? baseline.spi ?? 1.0,
        originalDuration: Math.round(PD),
        projectedDuration: Math.round(TEAC_days)
      };
    } else {
      const PD = Math.max(1, (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
      const currentSPI = earnedValueMetrics?.schedulePerformanceIndex ?? baseline.spi ?? 1.0;
      const adjustedDuration = PD / Math.max(currentSPI, 0.1);
      const projectedEnd = new Date(projectStart.getTime() + adjustedDuration * 24 * 60 * 60 * 1000);
      const delayDays = Math.round(adjustedDuration - PD);
      return {
        originalEnd: projectEnd,
        projectedEnd,
        delayDays,
        spi: currentSPI,
        originalDuration: Math.round(PD),
        projectedDuration: Math.round(adjustedDuration)
      };
    }
  };

  const calculateRiskLevel = (baseline: Baseline) => {
    const spi = toFiniteNumber(
      earnedValueMetrics?.schedulePerformanceIndex ?? baseline.spi,
      baseline.spi ?? 1
    );
    const cpi = toFiniteNumber(
      earnedValueMetrics?.costPerformanceIndex ?? baseline.cpi,
      baseline.cpi ?? 1
    );
    const r = getUnifiedRiskLevel(spi, cpi);
    return {
      level: r.level,
      color: r.color,
      bgColor: r.bgColor,
      description: r.description,
      factors: r.indicators,
      mitigation: r.level === 'CRITICAL' ? 'Executive escalation required' : r.level === 'HIGH' ? 'Implement recovery plan' : r.level === 'MEDIUM' ? 'Continue monitoring' : 'Maintain current approach'
    };
  };

  // Shared EAC helper to ensure consistency across cards/banners
  const computeAdaptiveEAC = (
    actualCost: number,
    earnedValue: number,
    budgetAtCompletion: number,
    cpiInput: number,
    schedulePI?: number,
    spiTime?: number
  ) => {
    const AC = actualCost || 0;
    const EV = earnedValue || 0;
    const BAC = budgetAtCompletion || 0;
    const CPI = Number.isFinite(cpiInput) ? cpiInput : 1.0;
    const eacCPI = AC + ((BAC - EV) / Math.max(CPI, 0.1));
    const normalizedSchedulePI = Number.isFinite(schedulePI) ? (schedulePI as number) : 1;
    const useTimeCost = typeof schedulePI === 'number' && Math.abs(normalizedSchedulePI - 1) > 0.1 && typeof spiTime === 'number' && (spiTime || 0) > 0;
    const eacTS = (CPI > 0 && (spiTime || 0) > 0) ? AC + ((BAC - EV) / (CPI * (spiTime as number))) : eacCPI;
    const eac = useTimeCost ? eacTS : eacCPI;
    return { eac, useTimeCost };
  };

  // Save manual checkpoint function
  const saveCheckpoint = async () => {
    if (!currentProject) {
      toast({
        title: "Error",
        description: "No project data available to save checkpoint",
        variant: "destructive",
      });
      return;
    }

    setIsSavingCheckpoint(true);
    try {
      const checkpointName = `Checkpoint - ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}`;
      const response = await fetch('/api/baselines/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: currentProject.id,
          name: checkpointName,
          project: currentProject,
          type: 'manual' // Manual checkpoint
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast({
          title: "Checkpoint Saved",
          description: `Successfully saved "${result.baseline.name}"`,
        });
        setServerTrends(null);
        await onRefresh();
        setSelectedBaseline(result.baseline.id);
        const analytics = await fetchServerAnalytics();
        if (analytics) {
          setServerCashFlow(analytics.cashFlow ?? null);
          setServerTrends(analytics.trends ?? null);
        }
      } else {
        throw new Error(result.error || 'Failed to save checkpoint');
      }
    } catch (error) {
      toast({
        title: "Save Failed",
        description: error instanceof Error ? error.message : "Failed to save checkpoint",
        variant: "destructive",
      });
    } finally {
      setIsSavingCheckpoint(false);
    }
  };

  // Historical Performance Tooltip - Exact format: "Jul 31 SPI 0.38 (↓ 0.12 from Jul 01)"
  const HistoricalTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const currentIndex = trendData.findIndex(d => d?.name === label);
      const previousData = currentIndex > 0 ? trendData[currentIndex - 1] : null;
      const previousLabel = previousData?.name || '';

      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          {payload.map((entry: any, index: number) => {
            const previousValue = previousData && entry.dataKey in previousData ? (previousData as any)[entry.dataKey] : null;
            const change = previousValue ? entry.value - previousValue : 0;
            const changeSymbol = change > 0 ? '↑' : change < 0 ? '↓' : '→';

            return (
              <p key={index} className="text-sm mb-1" style={{ color: entry.color }}>
                <span className="font-semibold">
                  {label} {entry.dataKey.toUpperCase()} {entry.value.toFixed(2)}
                </span>
                {previousValue && (
                  <span className="text-gray-600">
                    {' '}({changeSymbol} {Math.abs(change).toFixed(2)} from {previousLabel})
                  </span>
                )}
              </p>
            );
          })}
        </div>
      );
    }
    return null;
  };

  // Enhanced Forecast Tooltip with rich context
  const ForecastTooltip = ({ active, payload, label, impacts }: any) => {
    if (active && payload && payload.length && impacts) {
      const spiEntry = payload.find((p: any) => p.dataKey === 'spi');
      const cpiEntry = payload.find((p: any) => p.dataKey === 'cpi');

      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="text-sm font-semibold text-gray-900 mb-2">
            {label} • SPI {spiEntry?.value?.toFixed(2)} ({
              (() => {
                const slope = impacts?.spiSlopePerMonth ?? 0;
                const sign = slope > 0 ? '+' : slope < 0 ? '' : '';
                return `${sign}${Math.abs(slope).toFixed(2)}/mo`;
              })()
            }, +{Math.abs(impacts.timelineImpact)} d slip)
          </p>
          {cpiEntry && (
            <p className="text-sm text-gray-600">
              CPI {cpiEntry.value.toFixed(2)} (+{impacts.budgetImpactPercent}%, +${Math.abs(impacts.budgetImpact).toFixed(0)}k)
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  // Track deep baseline changes to ensure charts update when metrics change
  const baselinesKey = useMemo(() => {
    try {
      return JSON.stringify(
        (baselines || []).map((b: any) => ({ id: b.id, cpi: b.cpi, spi: b.spi, createdAt: b.createdAt, progressPercent: b.progressPercent }))
      );
    } catch {
      return String((baselines || []).length);
    }
  }, [baselines]);

  // Advanced baseline analytics
  const analytics = useMemo(() => {
    if (!baselines.length) return null;

    const selected = baselines.find(b => b.id === selectedBaseline) || (baselines.length > 0 ? baselines[0] : null);

    // Performance trend analysis
    const sortedBaselines = [...baselines].sort((a, b) => 
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    // HISTORICAL DATA - Pure baseline snapshots (rear-view mirror)
    const preferServerTrends = Array.isArray(serverTrends) && serverTrends.length >= sortedBaselines.length;
    const trendSource = preferServerTrends ? serverTrends : sortedBaselines;

    let trendData = (trendSource || [])
      .map((baseline: any) => {
        const rawDateValue =
          baseline?.createdAt ??
          baseline?.rawDate ??
          baseline?.date ??
          baseline?.timestamp ??
          baseline?.time ??
          null;

        let baselineDate: Date | null = null;
        if (rawDateValue instanceof Date) {
          baselineDate = rawDateValue;
        } else if (typeof rawDateValue === 'number' && Number.isFinite(rawDateValue)) {
          baselineDate = new Date(rawDateValue);
        } else if (typeof rawDateValue === 'string' && rawDateValue.trim()) {
          const parsed = new Date(rawDateValue);
          if (!Number.isNaN(parsed.getTime())) {
            baselineDate = parsed;
          }
        }

        if (!baselineDate || Number.isNaN(baselineDate.getTime())) {
          // Skip entries without a usable date to avoid "Invalid Date" labels/buckets.
          return null;
        }

        const formattedDate = baselineDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });

        return {
          name: formattedDate,
          rawDate: baselineDate.toISOString(),
          spi: toFiniteNumber(baseline.spi, 1.0),
          cpi: toFiniteNumber(baseline.cpi, 1.0),
          progress: baseline.progressPercent || 0,
          scheduleVariance: toFiniteNumber(baseline.scheduleVariance || 0),
          costVariance: toFiniteNumber(baseline.costVariance || 0),
          isHistorical: true,
        };
      })
      .filter(Boolean);

    // Real baseline data only - no mock fallbacks

    // FORECAST DATA - Predictive projections (windshield)
    const generateForecastData = () => {
      if (trendData.length === 0 || !currentProject) return { forecastData: [], impacts: null };

      const lastBaseline = trendData.length > 0 ? trendData[trendData.length - 1] : null;
      if (!lastBaseline) return { forecastData: [], impacts: null };
      const currentSPI = toFiniteNumber(lastBaseline.spi, 1);
      const currentCPI = toFiniteNumber(lastBaseline.cpi, 1);

      // Schedule projection via selected method
      const projectStart = new Date(currentProject.startDate);
      const originalEnd = new Date(currentProject.endDate);
      const BAC = budgetAtCompletion;
      const liveEV = optionalNumber(earnedValueMetrics?.earnedValue ?? earnedValueMetrics?.ev);
      const inferredEV = ((lastBaseline.progress || 0) / 100) * BAC;
      const EV = typeof liveEV === 'number' ? liveEV : inferredEV;
      let projectedEnd: Date;
      let delayDays: number;
      const originalDuration = Math.max(
        1,
        (originalEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (timelineMethod === 'es') {
        const { TEAC_days, projectedEnd: pe, delayDays: dd } = computeTEAC({ projectStart, projectEnd: originalEnd, BAC, EV });
        projectedEnd = pe;
        delayDays = dd;
      } else {
        const PD = Math.max(1, (originalEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
        const currentSPISel = toFiniteNumber(earnedValueMetrics?.schedulePerformanceIndex ?? currentSPI, 1.0);
        const adjustedDuration = PD / Math.max(currentSPISel, 0.1);
        projectedEnd = new Date(projectStart.getTime() + adjustedDuration * 24 * 60 * 60 * 1000);
        delayDays = Math.round(adjustedDuration - PD);
      }

      // Budget impact based on selected EAC method (unified with Budget card)
      const AC_live = optionalNumber(earnedValueMetrics?.actualCost ?? earnedValueMetrics?.ac);
      // Fallback AC from CV if needed: CV = EV - AC => AC = EV - CV
      const CVk = (lastBaseline.costVariance || 0); // in thousands per trendData mapping
      const AC_inferred = EV - (CVk * 1000);
      const AC = typeof AC_live === 'number' ? AC_live : AC_inferred;
      const CPI = toFiniteNumber(
        earnedValueMetrics?.costPerformanceIndex ?? earnedValueMetrics?.cpi ?? currentCPI,
        Number.isFinite(currentCPI) ? currentCPI : 1
      );
      const { SPI_t } = computeSPI_t({ projectStart, projectEnd: originalEnd, BAC, EV });

      // Match card logic for EAC selection
      const eacSelected = (
        eacMethod === 'cpi' ? Math.max(0, AC + ((BAC - EV) / Math.max(CPI, 0.1))) :
        eacMethod === 'optimistic' ? Math.max(0, AC + (BAC - EV)) :
        Math.max(0, AC + ((BAC - EV) / Math.max((CPI || 0) * (SPI_t || 0.1), 0.1)))
      );
      const budgetImpactRaw = Math.round(eacSelected - BAC);

      // Calculate trend slope if we have multiple baselines
      let spiTrend = currentSPI;
      let cpiTrend = currentCPI;
      let spiSlopePerMonth = 0;
      let cpiSlopePerMonth = 0;

      if (trendData.length >= 2) {
        const firstBaseline = trendData[0];
        if (!firstBaseline || !lastBaseline) return null;
        // Compute slope per calendar month between first and last baseline dates
        const firstDate = new Date(firstBaseline.rawDate);
        const lastDate = new Date(lastBaseline.rawDate);
        const monthsBetween = (lastDate.getFullYear() - firstDate.getFullYear()) * 12 + (lastDate.getMonth() - firstDate.getMonth()) || 1;
        const spiSlope = (currentSPI - firstBaseline.spi) / monthsBetween;
        const cpiSlope = (currentCPI - firstBaseline.cpi) / monthsBetween;
        spiSlopePerMonth = spiSlope;
        cpiSlopePerMonth = cpiSlope;

        // Project trend continuing (but don't go below 0.1 or above 1.2)
        spiTrend = Math.max(0.1, Math.min(1.2, currentSPI + spiSlope * 2));
        cpiTrend = Math.max(0.1, Math.min(1.2, currentCPI + cpiSlope * 2));
      }

      return {
        forecastData: [
          { ...lastBaseline, isForecast: false }, // Starting point
          {
            name: projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            rawDate: projectedEnd.toISOString(),
            spi: spiTrend, // Continue the trend slope
            cpi: cpiTrend, // Continue the trend slope
            progress: 100,
            isForecast: true
          }
        ],
        impacts: {
          timelineImpact: delayDays,
          timelineImpactPercent: Math.round((delayDays / originalDuration) * 100),
          budgetImpact: budgetImpactRaw / 1000, // Convert to K
          budgetImpactPercent: Math.round((budgetImpactRaw / Math.max(currentProject.totalBudget, 1)) * 100),
          spiSlopePerMonth,
          cpiSlopePerMonth,
          performanceIndicator: Math.round((currentSPI + currentCPI) * 50), // Heuristic indicator
          riskLevel: (function() {
            const indicator = Math.round((currentSPI + currentCPI) * 50);
            return indicator < 20 ? 'CRITICAL' : 
                   indicator <= 39 ? 'HIGH' :
                   indicator <= 69 ? 'MEDIUM' : 'LOW';
          })()
        }
      };
    };

    const forecast = generateForecastData();
    const forecastData = forecast?.forecastData || [];
    const impactData = forecast?.impacts || null;

    // Predictive analytics
    if (!selected) return null;
    const latestSPI = Math.max(
      0,
      toFiniteNumber(earnedValueMetrics?.schedulePerformanceIndex ?? selected.spi, 1)
    );
    const latestCPI = Math.max(
      0,
      toFiniteNumber(earnedValueMetrics?.costPerformanceIndex ?? selected.cpi, 1)
    );
    const projectedCompletion = calculateProjectedCompletion(selected, currentProject, timelineMethod);
    const alternateMethod = timelineMethod === 'es' ? 'spi' : 'es';
    const projectedCompletionAlternate = calculateProjectedCompletion(selected, currentProject, alternateMethod);
    const riskLevel = calculateRiskLevel(selected);

    // Confidence bands based on baseline SPI/CPI history (simple mean ± stddev)
    const getBand = (values: number[]) => {
      const clean = values.filter(v => typeof v === 'number' && isFinite(v));
      if (clean.length < 3) return null; // need history
      const mean = clean.reduce((s, v) => s + v, 0) / clean.length;
      const variance = clean.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / clean.length;
      const std = Math.sqrt(variance);
      return {
        lower: Math.max(0.1, mean - std),
        upper: Math.min(1.5, mean + std)
      };
    };

    const spiBand = getBand(trendData.map(d => d?.spi || 0));
    const cpiBand = getBand(trendData.map(d => d?.cpi || 0));

    return {
      selected,
      trendData,
      forecast,
      projectedCompletion,
      projectedCompletionAlternate,
      alternateMethod,
      riskLevel,
      performanceScore: Math.max(0, Math.min(100, ((latestSPI + latestCPI) / 2) * 100)),
      confidenceBands: { spi: spiBand, cpi: cpiBand }
    };
  }, [baselinesKey, selectedBaseline, currentProject, earnedValueMetrics, timelineMethod, eacMethod, serverTrends]);

  const resolvedProjectBudget = useMemo(
    () => toFiniteNumber(currentProject?.totalBudget ?? (currentProject as any)?.budget, 0),
    [currentProject?.totalBudget, currentProject]
  );

  const deriveSnapshotFinancials = useCallback(
    (snapshot: any) => {
      const BAC = resolvedProjectBudget;
      const EV = ((toFiniteNumber(snapshot?.progress) || 0) / 100) * BAC;
      const CPI = Math.max(0.1, toFiniteNumber(snapshot?.cpi, 1.0) || 1.0);
      const CV = toFiniteNumber(snapshot?.costVariance);
      const AC = EV - CV;
      const eac = Math.max(0, AC + ((BAC - EV) / CPI));
      const vac = BAC - eac;
      return { name: snapshot?.name || '', bac: BAC, eac, vac };
    },
    [resolvedProjectBudget]
  );

  const eacTrendData = useMemo(() => {
    if (!analytics?.trendData) return [];
    return analytics.trendData
      .filter((entry: any): entry is NonNullable<typeof entry> => Boolean(entry))
      .map((entry: any) => deriveSnapshotFinancials(entry));
  }, [analytics?.trendData, deriveSnapshotFinancials]);

  const vacTrendData = useMemo(() => {
    if (!analytics?.trendData) return [];
    return analytics.trendData
      .filter((entry: any): entry is NonNullable<typeof entry> => Boolean(entry))
      .map((entry: any) => {
        const { name, vac } = deriveSnapshotFinancials(entry);
        return {
          name,
          vacPos: vac > 0 ? vac : 0,
          vacNeg: vac < 0 ? vac : 0,
        };
      });
  }, [analytics?.trendData, deriveSnapshotFinancials]);

  // Unified budget forecast numbers used across cards/badges
  const budgetForecast = useMemo(() => {
    const AC = toFiniteNumber(earnedValueMetrics?.actualCost ?? earnedValueMetrics?.ac);
    const EV = toFiniteNumber(earnedValueMetrics?.earnedValue ?? earnedValueMetrics?.ev);
    const BAC = budgetAtCompletion;
    const cpiSource = earnedValueMetrics?.costPerformanceIndex ?? earnedValueMetrics?.cpi ?? analytics?.selected?.cpi;
    const CPI = toFiniteNumber(cpiSource, 1);
    const { SPI_t } = computeSPI_t({
      projectStart: new Date(currentProject.startDate),
      projectEnd: new Date(currentProject.endDate),
      BAC,
      EV,
    });
    // EAC variants
    const eacCPI = Math.max(0, AC + ((BAC - EV) / Math.max(CPI, 0.1)));
    const eacOptimistic = Math.max(0, AC + (BAC - EV));
    const eacTimeCost = Math.max(0, AC + ((BAC - EV) / Math.max((CPI || 0) * (SPI_t || 0.1), 0.1)));
    const eacOptions = {
      cpi: eacCPI,
      optimistic: eacOptimistic,
      timecost: eacTimeCost,
    } as const;
    // Keep legacy single eac for existing callers (default CPI)
    const eac = eacCPI;
    const vac = BAC - eac;
    const costEfficiency = CPI;
    const computeTcpi = (target: number): number | null => {
      const denominator = target - AC;
      if (denominator <= 0) {
        return null;
      }
      const numerator = BAC - EV;
      if (numerator <= 0) {
        return 0;
      }
      const ratio = numerator / denominator;
      return Number.isFinite(ratio) ? ratio : null;
    };
    const tcpiToBAC = computeTcpi(BAC);
    const tcpiToEAC = (targetEAC: number) => computeTcpi(targetEAC);
    return { eac, vac, costEfficiency, eacOptions, AC, EV, BAC, tcpiToBAC, tcpiToEAC };
  }, [earnedValueMetrics, budgetAtCompletion, currentProject, analytics?.selected]);

  if (!analytics) {
    return (
      <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <CardContent className="p-8 text-center">
          <Target className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Project History Tracking</h3>
          <p className="text-gray-600 mb-2">Tracking started - first snapshot will be created automatically.</p>
          <p className="text-gray-500 text-sm mb-6">Performance analytics will appear as data is collected.</p>
          <Button 
            onClick={saveCheckpoint} 
            disabled={isSavingCheckpoint}
            className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
            style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
          >
            {isSavingCheckpoint ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Checkpoint'
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const {
    selected,
    trendData,
    projectedCompletion,
    projectedCompletionAlternate,
    alternateMethod,
    riskLevel,
    performanceScore
  } = analytics;
  const confidenceBands = analytics.confidenceBands;
  const forecastData = analytics.forecast?.forecastData ?? [];
  const lastForecastIndex = forecastData.length - 1;
  const buildTimelineSummary = useCallback((projection: ReturnType<typeof calculateProjectedCompletion> | null | undefined) => {
    if (!projection) return null;
    const delayDays = projection.delayDays;
    const originalEndLabel = projection.originalEnd.toLocaleDateString();
    const projectedEndLabel = projection.projectedEnd.toLocaleDateString();
    const projectedFinishShort = projection.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
    const scheduleLabel = delayDays > 0
      ? `+${delayDays} days delay`
      : delayDays < 0
        ? `${Math.abs(delayDays)} days ahead`
        : 'On schedule';
    const completionBadge = delayDays > 0 ? `+${delayDays} days` : delayDays < 0 ? `${delayDays} days` : 'On Time';
    const finishingMonth = projection.projectedEnd.toLocaleDateString('en-US', { month: 'long' });
    const finishingYear = projection.projectedEnd.getFullYear();
    const finishingQuarter = Math.floor(projection.projectedEnd.getMonth() / 3) + 1;
    const insight = delayDays > 0
      ? `This delay pushes completion into Q${finishingQuarter} ${finishingYear}—plan for handover in ${finishingMonth}.`
      : `Completion projected in Q${finishingQuarter} ${finishingYear}.`;
    return {
      delayDays,
      originalEndLabel,
      projectedEndLabel,
      projectedFinishShort,
      scheduleLabel,
      completionBadge,
      insight,
    } as const;
  }, []);

  const timelineSummary = useMemo(() => buildTimelineSummary(projectedCompletion), [projectedCompletion, buildTimelineSummary]);

  const baselineTrendSummary = useMemo(() => {
    if (!selected) return null;
    const count = baselines.length;
    if (count < 2) {
      return { count, periodDays: 0, directionLabel: null as string | null, directionClass: '' };
    }
    const first = baselines[0];
    const last = baselines[count - 1];
    if (!first || !last) {
      return { count, periodDays: 0, directionLabel: null as string | null, directionClass: '' };
    }
    const periodMs = new Date(last.createdAt).getTime() - new Date(first.createdAt).getTime();
    const periodDays = Math.max(1, Math.ceil(periodMs / (1000 * 60 * 60 * 24)));
    const directionImproving =
      (selected.spi + selected.cpi) >
      (toFiniteNumber(first?.spi, 1) + toFiniteNumber(first?.cpi, 1));
    return {
      count,
      periodDays,
      directionLabel: directionImproving ? 'Improving' : 'Declining',
      directionClass: directionImproving ? 'text-green-600' : 'text-red-600',
    };
  }, [baselines, selected?.spi, selected?.cpi]);

  const baselineSnapshotPhase = useMemo(() => {
    if (!selected) return null;
    const start = new Date(currentProject.startDate);
    const end = new Date(currentProject.endDate);
    const snap = new Date(selected.createdAt);
    const evPct = Math.max(0, Math.min(100, selected.progressPercent || 0));

    let phase: 'Initiation' | 'Planning' | 'Execution' | 'Monitoring' | 'Closure' = 'Execution';
    let descriptor = 'In delivery';

    if (evPct < 5) {
      phase = snap < start ? 'Initiation' : 'Planning';
      descriptor = snap < start ? 'Pre‑start' : 'Not started';
    } else if (evPct < 75) {
      phase = 'Execution';
      descriptor = 'In delivery';
    } else if (evPct < 95) {
      phase = 'Monitoring';
      descriptor = 'In delivery';
    } else {
      phase = 'Closure';
      descriptor = 'Closing';
    }

    if (snap < start) {
      phase = 'Planning';
      descriptor = 'Pre‑start';
    } else if (snap > end) {
      phase = 'Closure';
      descriptor = 'Post‑end';
    }

    return { phase, descriptor, evPct };
  }, [selected?.createdAt, selected?.progressPercent, currentProject.startDate, currentProject.endDate]);

  const snapshotSPI = useMemo(
    () => toFiniteNumber(selected?.spi ?? (selected as any)?.snapshot?.earnedValueMetrics?.spi),
    [selected]
  );
  const snapshotCPI = useMemo(
    () => toFiniteNumber(selected?.cpi ?? (selected as any)?.snapshot?.earnedValueMetrics?.cpi),
    [selected]
  );

  const currentPhaseInfo = useMemo(() => {
    const start = new Date(currentProject.startDate);
    const end = new Date(currentProject.endDate);
    const now = new Date();
    const pct = Math.max(0, Math.min(100, Math.round(overallProgress)));

    let phase: 'Initiation' | 'Planning' | 'Execution' | 'Monitoring' | 'Closure' = 'Execution';
    let descriptor = 'In delivery';

    if (pct < 5) {
      phase = now < start ? 'Initiation' : 'Planning';
      descriptor = now < start ? 'Pre‑start' : 'Not started';
    } else if (pct < 75) {
      phase = 'Execution';
      descriptor = 'In delivery';
    } else if (pct < 95) {
      phase = 'Monitoring';
      descriptor = 'In delivery';
    } else {
      phase = 'Closure';
      descriptor = now > end ? 'Post‑end' : 'Closing';
    }

    if (now < start) {
      phase = 'Planning';
      descriptor = 'Pre‑start';
    } else if (now > end) {
      phase = 'Closure';
      descriptor = 'Post‑end';
    }

    const phaseColor = phase === 'Initiation' ? 'text-slate-700' : phase === 'Planning' ? 'text-blue-700' : phase === 'Execution' ? 'text-purple-700' : phase === 'Monitoring' ? 'text-amber-700' : 'text-emerald-700';
    const bgColor = phase === 'Initiation' ? 'bg-slate-50' : phase === 'Planning' ? 'bg-blue-50' : phase === 'Execution' ? 'bg-purple-50' : phase === 'Monitoring' ? 'bg-amber-50' : 'bg-emerald-50';

    return { phase, pct, phaseColor, bgColor, descriptor };
  }, [currentProject.startDate, currentProject.endDate, overallProgress]);

  const earnedScheduleNotice = useMemo(() => {
    try {
      const projectStart = new Date(currentProject.startDate);
      const projectEnd = new Date(currentProject.endDate);
      const BAC = currentProject.totalBudget || 0;
      const EV = earnedValueMetrics?.earnedValue || 0;
      const now = new Date();
      if (now > projectStart && EV === 0) {
        const { AT } = computeSPI_t({ projectStart, projectEnd, BAC, EV, now });
        if (AT > 0) {
          return 'Earned Schedule note: No earned value reported yet. Schedule forecast uses placeholders until EV > 0. Update progress to enable reliable SPIᵗ.';
        }
      }
    } catch {
      return null;
    }
    return null;
  }, [currentProject.startDate, currentProject.endDate, currentProject.totalBudget, earnedValueMetrics?.earnedValue]);

  const budgetSummary = useMemo(() => {
    const AC = budgetForecast.AC;
    const EV = budgetForecast.EV;
    const BAC = budgetForecast.BAC;
    const selectedEac = (
      eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi :
      eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic :
      budgetForecast.eacOptions.timecost
    );
    const vacSel = BAC - selectedEac;
    const badgeLabel = vacSel >= 0 ? `${Math.round(vacSel / 1000)}k under` : `${Math.round(Math.abs(vacSel) / 1000)}k over`;
    const varianceDisplay = (vacSel >= 0 ? '+' : '-') + '$' + Math.round(Math.abs(vacSel) / 1000) + 'k';
    const methodLabel = (
      eacMethod === 'cpi' ? 'Default (CPI)' :
      eacMethod === 'optimistic' ? 'Optimistic (on budget)' :
      'Time–Cost (CPI×SPIᵗ)'
    );
    const variancePct = BAC > 0 ? (vacSel / BAC) * 100 : 0;
    const cpiForSeverity = toFiniteNumber(earnedValueMetrics?.costPerformanceIndex ?? earnedValueMetrics?.cpi ?? selected?.cpi, 1);
    const severity = mergeSeverity(severityFromVariance(variancePct), severityFromIndex(cpiForSeverity));
    const headline =
      severity === 'positive'
        ? 'Forecast under budget'
        : severity === 'stable'
        ? 'Forecast on budget'
        : severity === 'warning'
        ? 'Forecast over budget'
        : 'Forecast severely over budget';
    const tcpiToSelectedRaw = budgetForecast.tcpiToEAC(selectedEac);
    const tcpiToSelected = Number.isFinite(tcpiToSelectedRaw ?? NaN) ? tcpiToSelectedRaw : null;
    return {
      AC,
      EV,
      BAC,
      selectedEac,
      vacSel,
      badgeLabel,
      varianceDisplay,
      methodLabel,
      tcpiToBAC: Number.isFinite(budgetForecast.tcpiToBAC ?? NaN) ? budgetForecast.tcpiToBAC : null,
      tcpiToSelected,
      severity,
      headline,
      variancePct,
    };
  }, [budgetForecast, eacMethod, earnedValueMetrics?.costPerformanceIndex, earnedValueMetrics?.cpi, selected?.cpi]);

  const computeScheduleEfficiency = useCallback(
    (method: 'es' | 'spi') => {
      if (method === 'es') {
        const projectStart = new Date(currentProject.startDate);
        const projectEnd = new Date(currentProject.endDate);
        const BAC = budgetAtCompletion;
        const EV = ev;
        const { SPI_t } = computeSPI_t({ projectStart, projectEnd, BAC, EV });
        const raw = SPI_t || 0;
        const percent = raw > 0 ? `${(raw * 100).toFixed(0)}%` : 'N/A';
        const color = raw >= 0.95 ? 'text-green-600' : raw >= 0.8 ? 'text-orange-600' : 'text-red-600';
        return { percent, color, raw } as const;
      }
      const raw = toFiniteNumber(earnedValueMetrics?.schedulePerformanceIndex ?? earnedValueMetrics?.spi ?? selected?.spi, 0);
      const percent = `${(raw * 100).toFixed(0)}%`;
      const color = raw >= 0.95 ? 'text-green-600' : raw >= 0.8 ? 'text-orange-600' : 'text-red-600';
      return { percent, color, raw } as const;
    },
    [budgetAtCompletion, currentProject.endDate, currentProject.startDate, ev, earnedValueMetrics?.schedulePerformanceIndex, earnedValueMetrics?.spi, selected?.spi]
  );

  const primaryScheduleEfficiency = useMemo(
    () => computeScheduleEfficiency(timelineMethod),
    [computeScheduleEfficiency, timelineMethod]
  );

  const getScheduleOutlook = useCallback((raw?: number | null, delayDays?: number | null) => {
    const indexSeverity = severityFromIndex(raw);
    const delaySeverity = severityFromDelay(delayDays);
    const severity = mergeSeverity(indexSeverity, delaySeverity);

    if (!raw || !Number.isFinite(raw) || raw <= 0) {
      if (severity === 'critical') {
        return `Critical slip${delayDays ? ` (+${delayDays} days)` : ''} — escalate recovery planning immediately.`;
      }
      if (severity === 'warning') {
        return 'Early warning — confirm baseline dates and protect near-term milestones.';
      }
      return 'Awaiting updated schedule data.';
    }

    switch (severity) {
      case 'critical':
        return `Critical slip${delayDays ? ` (+${delayDays} days)` : ''} — launch a recovery plan now.`;
      case 'warning':
        return 'At risk — tighten daily variance tracking and secure critical-path resources.';
      case 'positive':
        return 'Ahead of plan — protect float and accelerate downstream work where possible.';
      case 'stable':
      default:
        return 'On track — maintain cadence and keep dependencies aligned.';
    }
  }, []);

  const scheduleMethodLabels: Record<'es' | 'spi', string> = useMemo(() => ({
    es: 'Earned Schedule (SPIᵗ)',
    spi: 'SPI-based (PD ÷ SPI)',
  }), []);

  const budgetMethodLabels: Record<'cpi' | 'optimistic' | 'timecost', string> = useMemo(() => ({
    cpi: 'Default (CPI)',
    optimistic: 'Optimistic (on budget)',
    timecost: 'Time–Cost (CPI×SPIᵗ)',
  }), []);

  const selectedScheduleOutlook = useMemo(
    () => getScheduleOutlook(primaryScheduleEfficiency.raw, timelineSummary?.delayDays ?? null),
    [primaryScheduleEfficiency.raw, timelineSummary?.delayDays, getScheduleOutlook]
  );

  const deriveScheduleGuidance = useCallback(
    (summary: ReturnType<typeof buildTimelineSummary> | null, raw?: number | null) => {
      if (!summary) return 'Awaiting baseline comparison.';
      const severity = mergeSeverity(severityFromIndex(raw), severityFromDelay(summary.delayDays));
      switch (severity) {
        case 'critical':
        return 'Escalate recovery planning and align on a new checkpoint with leadership.';
        case 'warning':
          return 'Hold a recovery workshop and focus on critical-path acceleration.';
        case 'positive':
          return 'Bank the float and pull successor work forward where possible.';
        case 'stable':
        default:
          return 'Maintain cadence and keep milestone reviews weekly.';
      }
    },
    []
  );

  const runwayLabel = useMemo(() => {
    const BAC = budgetAtCompletion;
    const AC = ac;
    const remaining = Math.max(0, BAC - AC);
    const start = new Date(currentProject.startDate);
    const monthsElapsed = Math.max(1, (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    const burn = monthsElapsed > 0 ? AC / monthsElapsed : 0;
    if (remaining <= 0) return 'Exceeded — tighten controls';
    if (burn <= 0) return 'N/A';
    return `${(remaining / burn).toFixed(1)} months`;
  }, [ac, budgetAtCompletion, currentProject.startDate]);

  const liveSPI = Math.max(
    0,
    toFiniteNumber(earnedValueMetrics?.schedulePerformanceIndex ?? selected.spi, 1)
  );
  const liveCPI = Math.max(
    0,
    toFiniteNumber(earnedValueMetrics?.costPerformanceIndex ?? selected.cpi, 1)
  );

  const scheduleGuidance = useMemo(
    () => deriveScheduleGuidance(timelineSummary, primaryScheduleEfficiency.raw),
    [deriveScheduleGuidance, timelineSummary, primaryScheduleEfficiency.raw]
  );

  const getProjectionForMethod = useCallback(
    (method: 'es' | 'spi') => {
      if (method === timelineMethod) return projectedCompletion;
      if (method === alternateMethod) return projectedCompletionAlternate;
      return null;
    },
    [timelineMethod, alternateMethod, projectedCompletion, projectedCompletionAlternate]
  );

    const renderTimelineDetail = useCallback((method: 'es' | 'spi') => {
    const projection = getProjectionForMethod(method);
    if (!projection || !selected) {
      return (
        <div className="text-sm text-gray-600 border border-dashed border-gray-300 rounded-md p-4">
          Not enough snapshot history to run the {scheduleMethodLabels[method]} calculation yet.
        </div>
      );
    }

    const summary = buildTimelineSummary(projection);
    const efficiency = computeScheduleEfficiency(method);
    const outlook = getScheduleOutlook(efficiency.raw, summary?.delayDays);
    const guidance = deriveScheduleGuidance(summary, efficiency.raw);
    const methodLabel = scheduleMethodLabels[method];

    const projectStartDate = new Date(currentProject.startDate);
    const projectEndDate = new Date(currentProject.endDate);
    const BAC = budgetAtCompletion;
    const EV = ev;
    const PV = pv;
    const scheduleIndex = toFiniteNumber(earnedValueMetrics?.schedulePerformanceIndex ?? earnedValueMetrics?.spi ?? selected?.spi, 0);

    // Get detailed ES breakdown using actual task data when available
    const esBreakdown = computeESBreakdown(
      { projectStart: projectStartDate, projectEnd: projectEndDate, BAC, EV, PV },
      tasks
    );

    const efficiencyValue = efficiency.raw || 0;
    const recommendationBullets = !efficiencyValue
      ? ['Capture fresh earned value to activate this forecast.', 'Verify latest progress updates from delivery teams.']
      : efficiencyValue < 0.8
        ? ['Escalate critical-path activities immediately.', 'Reallocate resources to unblock high-impact activities.', 'Capture a new checkpoint once the recovery plan is defined.']
        : efficiencyValue < 0.95
          ? ['Protect upcoming milestones with short stand-ups.', 'Address resource or vendor constraints causing drag.', 'Track lagging work packages daily until performance stabilises.']
          : ['Maintain current cadence and governance.', 'Document winning practices for future phases.', 'Monitor scope changes that could disrupt momentum.'];

    // Determine which method description to show
    const methodDescription = method === 'es'
      ? {
          title: 'Earned Schedule (ES) Method',
          description: 'Finds where on the project\'s actual Planned Value (PV) curve the current Earned Value (EV) would have occurred. This time point is the Earned Schedule (ES).',
          note: esBreakdown.ES_method === 'interpolation' 
            ? 'Using actual task-based PV plan data for accurate ES calculation.'
            : 'Using simplified linear interpolation (no task data available).',
        }
      : {
          title: 'Traditional SPI Method',
          description: 'Divides the total Planned Duration by the Schedule Performance Index (SPI) to project the finish date.',
          note: 'Standard EVMS formula: TEAC = PD ÷ SPI',
        };

    return (
      <div className="space-y-6">
        {/* Method Header */}
        <section className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">{methodDescription.title}</h3>
          <p className="text-sm text-muted-foreground">{methodDescription.description}</p>
          <p className="text-xs text-blue-600 italic">{methodDescription.note}</p>
        </section>

        {/* Results Summary */}
        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Projected Finish</p>
            <p className="text-sm font-semibold text-foreground">{projection.projectedEnd.toLocaleDateString()}</p>
            <p className="text-xs text-muted-foreground mt-1">Plan finish: {projection.originalEnd.toLocaleDateString()}</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Schedule Impact</p>
            <p className={`text-sm font-semibold ${
              projection.delayDays > 0 ? 'text-red-600' : projection.delayDays < 0 ? 'text-emerald-600' : 'text-blue-600'
            }`}>
              {projection.delayDays > 0 ? '+' : ''}{projection.delayDays} days
            </p>
            <p className="text-xs text-muted-foreground mt-1">{summary?.insight || 'No additional insight yet.'}</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Schedule Efficiency</p>
            <p className={`text-sm font-semibold ${efficiency.color}`}>{efficiency.percent}</p>
            <p className="text-xs text-muted-foreground mt-1">Live performance index</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Outlook</p>
            <p className="text-sm font-semibold text-foreground">{outlook}</p>
            <p className="text-xs text-muted-foreground mt-1">Guidance: {guidance}</p>
          </div>
        </section>

        {/* Finish Window Explanation (when variance > 7 days) */}
        {Math.abs(projection.delayDays) > 7 && (() => {
          // Window factor based on confidence: LOW=40%, MEDIUM=25%, HIGH=15%
          const windowFactor = forecastConfidence.level === 'LOW' ? 0.4 
            : forecastConfidence.level === 'MEDIUM' ? 0.25 
            : 0.15;
          const windowDays = Math.round(Math.abs(projection.delayDays) * windowFactor);
          const windowExplanation = forecastConfidence.level === 'LOW'
            ? 'Limited data available — wider range reflects higher uncertainty.'
            : forecastConfidence.level === 'MEDIUM'
            ? 'Moderate project history — range reflects trend variability.'
            : 'Strong historical data — narrower range indicates higher confidence.';
          
          return (
            <section className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
              <p className="text-xs text-amber-800 uppercase tracking-wide font-medium">Finish Window Calculation</p>
              <div className="mt-2 space-y-1 text-sm text-amber-900">
                <p>
                  <span className="font-semibold">Window:</span>{' '}
                  {new Date(projection.projectedEnd.getTime() - windowDays * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  {' — '}
                  {new Date(projection.projectedEnd.getTime() + windowDays * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
                <p className="text-xs text-amber-700">
                  <span className="font-medium">How it's calculated:</span> ±{windowDays} days ({Math.round(windowFactor * 100)}% of {Math.abs(projection.delayDays)}-day variance).
                </p>
                <p className="text-xs text-amber-700">{windowExplanation}</p>
              </div>
            </section>
          );
        })()}

        {/* STEP 1: Input Values */}
        <section className="rounded-lg border border-border bg-background">
          <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
            Step 1 · Input Values
          </div>
          <div className="px-4 py-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="space-y-2">
                <div className="p-2 bg-slate-50 rounded-md">
                  <p className="font-semibold text-foreground">Total Budget (BAC)</p>
                  <p className="font-mono text-blue-700 mt-1">{formatCurrencyCompact(BAC)}</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-md">
                  <p className="font-semibold text-foreground">Earned Value (EV)</p>
                  <p className="font-mono text-blue-700 mt-1">{formatCurrencyCompact(EV)}</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-md">
                  <p className="font-semibold text-foreground">Planned Value (PV)</p>
                  <p className="font-mono text-blue-700 mt-1">{formatCurrencyCompact(esBreakdown.PV)}</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="p-2 bg-slate-50 rounded-md">
                  <p className="font-semibold text-foreground">Planned Duration (PD)</p>
                  <p className="font-mono text-blue-700 mt-1">{esBreakdown.PD} days</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-md">
                  <p className="font-semibold text-foreground">Actual Time Elapsed (AT)</p>
                  <p className="font-mono text-blue-700 mt-1">{esBreakdown.AT} days</p>
                </div>
                <div className="p-2 bg-slate-50 rounded-md">
                  <p className="font-semibold text-foreground">% Complete</p>
                  <p className="font-mono text-blue-700 mt-1">{esBreakdown.percentComplete}%</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STEP 2: Traditional SPI Calculation */}
        <section className="rounded-lg border border-border bg-background">
          <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
            Step 2 · Traditional SPI Calculation
          </div>
          <div className="px-4 py-3 space-y-3 text-xs">
            <p className="text-muted-foreground">
              Traditional SPI measures how efficiently work is being completed compared to the plan.
            </p>
            <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
              <span className="text-slate-500">Formula:</span> SPI = EV ÷ PV
            </div>
            <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
              SPI = {formatCurrencyCompact(EV)} ÷ {formatCurrencyCompact(esBreakdown.PV)} = <span className="font-bold">{esBreakdown.SPI.toFixed(3)}</span>
            </div>
            <p className="text-muted-foreground text-[10px]">
              SPI {'>'} 1.0 = ahead of schedule · SPI = 1.0 = on schedule · SPI {'<'} 1.0 = behind schedule
            </p>
          </div>
        </section>

        {/* STEP 3: ES or SPI-based calculation */}
        {method === 'es' ? (
          <section className="rounded-lg border border-border bg-background">
            <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
              Step 3 · Earned Schedule (ES) Calculation
            </div>
            <div className="px-4 py-3 space-y-3 text-xs">
              <p className="text-muted-foreground">
                ES finds when on the planned value curve the current EV would have been scheduled. This gives a time-based measure of schedule performance.
              </p>
              
              {/* Show interpolation details if available */}
              {esBreakdown.ES_method === 'interpolation' && esBreakdown.interpolationPoints ? (
                <>
                  <div className="rounded-md bg-slate-100 px-3 py-2 text-[11px] text-slate-700">
                    <p className="font-medium mb-2">Interpolation on PV Plan:</p>
                    <div className="space-y-1 font-mono">
                      <div className="flex justify-between">
                        <span>Lower point:</span>
                        <span>Day {esBreakdown.interpolationPoints.lower.dayIndex} → PV = {formatCurrencyCompact(esBreakdown.interpolationPoints.lower.pv)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Upper point:</span>
                        <span>Day {esBreakdown.interpolationPoints.upper.dayIndex} → PV = {formatCurrencyCompact(esBreakdown.interpolationPoints.upper.pv)}</span>
                      </div>
                      <div className="flex justify-between text-blue-700">
                        <span>Target EV:</span>
                        <span>{formatCurrencyCompact(EV)}</span>
                      </div>
                      <div className="border-t border-slate-300 pt-1 mt-1">
                        <span>Interpolation fraction: </span>
                        <span className="text-blue-700">{esBreakdown.interpolationPoints.fraction}</span>
                      </div>
                    </div>
                  </div>
                  <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
                    <p className="mb-1">ES = Day {esBreakdown.interpolationPoints.lower.dayIndex} + ({esBreakdown.interpolationPoints.fraction} × ({esBreakdown.interpolationPoints.upper.dayIndex} − {esBreakdown.interpolationPoints.lower.dayIndex}))</p>
                    <p>ES = <span className="font-bold">{esBreakdown.ES} days</span></p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                    <span className="text-slate-500">Method:</span> Linear approximation (no task data): ES = (EV ÷ BAC) × PD
                  </div>
                  <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
                    ES = ({formatCurrencyCompact(EV)} ÷ {formatCurrencyCompact(BAC)}) × {esBreakdown.PD} = <span className="font-bold">{esBreakdown.ES} days</span>
                  </div>
                </>
              )}
              
              <p className="text-muted-foreground">
                Interpretation: Based on the value of work completed, you have earned {esBreakdown.ES} days worth of schedule progress.
              </p>
            </div>
          </section>
        ) : (
          <section className="rounded-lg border border-border bg-background">
            <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
              Step 3 · SPI-Based Duration Adjustment
            </div>
            <div className="px-4 py-3 space-y-3 text-xs">
              <p className="text-muted-foreground">
                Using traditional SPI to adjust the planned duration directly.
              </p>
              <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                <span className="text-slate-500">Formula:</span> Adjusted Duration = PD ÷ SPI
              </div>
              <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
                Adjusted Duration = {esBreakdown.PD} ÷ {scheduleIndex.toFixed(3)} = <span className="font-bold">{Math.round(esBreakdown.PD / Math.max(scheduleIndex, 0.1))} days</span>
              </div>
            </div>
          </section>
        )}

        {/* STEP 4: SPIt Calculation (ES method only) */}
        {method === 'es' && (
          <section className="rounded-lg border border-border bg-background">
            <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
              Step 4 · Time-Based SPI (SPIᵗ) Calculation
            </div>
            <div className="px-4 py-3 space-y-3 text-xs">
              <p className="text-muted-foreground">
                SPIᵗ compares earned schedule time to actual time elapsed. This is a more accurate schedule performance measure.
              </p>
              <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                <span className="text-slate-500">Formula:</span> SPIᵗ = ES ÷ AT
              </div>
              <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
                SPIᵗ = {esBreakdown.ES} days ÷ {esBreakdown.AT} days = <span className="font-bold">{esBreakdown.SPI_t.toFixed(3)}</span>
              </div>
              <p className="text-muted-foreground text-[10px]">
                SPIᵗ {'>'} 1.0 = ahead of schedule · SPIᵗ = 1.0 = on schedule · SPIᵗ {'<'} 1.0 = behind schedule
              </p>
            </div>
          </section>
        )}

        {/* STEP 5: TEAC Calculation */}
        <section className="rounded-lg border border-border bg-background">
          <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
            Step {method === 'es' ? '5' : '4'} · Time Estimate at Completion (TEAC)
          </div>
          <div className="px-4 py-3 space-y-3 text-xs">
            <p className="text-muted-foreground">
              TEAC projects the total duration needed to complete the project based on current performance.
            </p>
            <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
              <span className="text-slate-500">Formula:</span> TEAC = PD ÷ {method === 'es' ? 'SPIᵗ' : 'SPI'}
            </div>
            <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
              TEAC = {esBreakdown.PD} days ÷ {method === 'es' ? esBreakdown.SPI_t.toFixed(3) : scheduleIndex.toFixed(3)} = <span className="font-bold">{method === 'es' ? esBreakdown.TEAC_days : Math.round(esBreakdown.PD / Math.max(scheduleIndex, 0.1))} days</span>
            </div>
          </div>
        </section>

        {/* STEP 6: Projected End Date */}
        <section className="rounded-lg border border-border bg-background">
          <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">
            Step {method === 'es' ? '6' : '5'} · Projected End Date
          </div>
          <div className="px-4 py-3 space-y-3 text-xs">
            <p className="text-muted-foreground">
              The projected end date is calculated by adding TEAC to the project start date.
            </p>
            <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
              <span className="text-slate-500">Formula:</span> Projected End = Project Start + TEAC
            </div>
            <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 font-mono text-[11px] text-blue-800">
              Projected End = {projectStartDate.toLocaleDateString()} + {method === 'es' ? esBreakdown.TEAC_days : Math.round(esBreakdown.PD / Math.max(scheduleIndex, 0.1))} days = <span className="font-bold">{projection.projectedEnd.toLocaleDateString()}</span>
            </div>
            <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
              <span className="text-slate-500">Delay:</span> TEAC − PD = {method === 'es' ? esBreakdown.TEAC_days : Math.round(esBreakdown.PD / Math.max(scheduleIndex, 0.1))} − {esBreakdown.PD} = <span className={projection.delayDays > 0 ? 'text-red-600' : 'text-green-600'}>{projection.delayDays > 0 ? '+' : ''}{projection.delayDays} days</span>
            </div>
          </div>
        </section>

        {/* Action Checklist */}
        <section className="rounded-lg border border-blue-100 bg-blue-50 px-4 py-3">
          <p className="text-sm font-semibold text-blue-900">Action Checklist</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-blue-800">
            {recommendationBullets.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>
    );
  }, [
    buildTimelineSummary,
    computeScheduleEfficiency,
    currentProject,
    deriveScheduleGuidance,
    earnedValueMetrics,
    getProjectionForMethod,
    getScheduleOutlook,
    scheduleMethodLabels,
    selected,
    tasks,
    budgetAtCompletion,
    ev,
    pv,
  ]);

  const renderBudgetDetail = useCallback((method: 'cpi' | 'optimistic' | 'timecost') => {
    const { AC, EV, BAC, eacOptions, tcpiToBAC, tcpiToEAC } = budgetForecast;
    const projectStartDate = new Date(currentProject.startDate);
    const projectEndDate = new Date(currentProject.endDate);
    const { SPI_t } = computeSPI_t({ projectStart: projectStartDate, projectEnd: projectEndDate, BAC, EV });
    const cpiLive = toFiniteNumber(earnedValueMetrics?.costPerformanceIndex ?? earnedValueMetrics?.cpi ?? selected.cpi, 1);
    const methodEac =
      method === 'cpi'
        ? eacOptions.cpi
        : method === 'optimistic'
          ? eacOptions.optimistic
          : eacOptions.timecost;

    const methodVac = BAC - methodEac;
    const varianceDisplay = (methodVac >= 0 ? '+' : '-') + '$' + Math.round(Math.abs(methodVac) / 1000) + 'k';
    const variancePct = BAC > 0 ? (methodVac / BAC) * 100 : 0;
    const scenarioSeverity = severityFromVariance(variancePct);
    const tcpiToTargetRaw = tcpiToEAC(methodEac);
    const tcpiToBudgetRaw = tcpiToBAC;
    const tcpiTargetNumeric = Number.isFinite(tcpiToTargetRaw ?? NaN) ? tcpiToTargetRaw! : null;
    const tcpiBudgetNumeric = Number.isFinite(tcpiToBudgetRaw ?? NaN) ? tcpiToBudgetRaw! : null;
    const tcpiTargetDisplay = tcpiTargetNumeric !== null ? tcpiTargetNumeric.toFixed(2) : 'Not attainable';
    const tcpiBudgetDisplay = tcpiBudgetNumeric !== null ? tcpiBudgetNumeric.toFixed(2) : 'Not attainable';
    const outlook = (() => {
      switch (scenarioSeverity) {
        case 'critical':
          return 'Critical overrun expected — escalate controls immediately.';
        case 'warning':
          return 'Overrun risk detected — reinforce cost controls.';
        case 'positive':
          return 'Underrun likely — maintain efficiency and contingency.';
        case 'stable':
        default:
          return 'Tracking to budget — keep CPI monitoring active.';
      }
    })();
    const guidance =
      scenarioSeverity === 'critical'
        ? tcpiTargetNumeric !== null
          ? `Raise CPI to ${tcpiTargetDisplay} and prepare financing options.`
          : 'Current burn exceeds remaining budget — prepare financing options immediately.'
        : scenarioSeverity === 'warning'
        ? tcpiTargetNumeric !== null
          ? `Target CPI ${tcpiTargetDisplay} and freeze discretionary spend.`
          : 'Stabilize burn rate and align recovery options with finance.'
        : 'Maintain CPI ≥ 1.00 to protect contingency.';
    const methodLabel = budgetMethodLabels[method];

    const methodWhy = method === 'cpi'
      ? 'Most-used PMI method projecting current cost efficiency forward.'
      : method === 'optimistic'
        ? 'Stakeholder-optimistic scenario assuming remaining work matches the original plan.'
        : 'Couples cost and schedule efficiency when burn is schedule-driven.';
    const methodFactors = method === 'cpi'
      ? 'Inputs: AC (spent), EV (earned), BAC (budget), CPI (cost efficiency). Formula: AC + (BAC − EV) ÷ CPI.'
      : method === 'optimistic'
        ? 'Inputs: AC, EV, BAC. Formula: AC + (BAC − EV).'
        : 'Inputs: AC, EV, BAC, CPI, SPIᵗ. Formula: AC + (BAC − EV) ÷ (CPI × SPIᵗ).';

    const formulaLines = method === 'cpi'
      ? [
          'EAC = AC + ((BAC − EV) ÷ CPI)',
          `EAC = $${formatCurrencyWhole(AC)} + (($${formatCurrencyWhole(BAC)} − $${formatCurrencyWhole(EV)}) ÷ ${cpiLive.toFixed(3)})`,
        ]
      : method === 'optimistic'
        ? [
            'EAC = AC + (BAC − EV)',
            `EAC = $${formatCurrencyWhole(AC)} + ($${formatCurrencyWhole(BAC)} − $${formatCurrencyWhole(EV)})`,
          ]
        : [
            'EAC = AC + ((BAC − EV) ÷ (CPI × SPIᵗ))',
            `EAC = $${formatCurrencyWhole(AC)} + (($${formatCurrencyWhole(BAC)} − $${formatCurrencyWhole(EV)}) ÷ (${cpiLive.toFixed(3)} × ${(SPI_t || 0).toFixed(3)}))`,
          ];

    const actionBullets = scenarioSeverity === 'critical'
      ? [
          'Freeze discretionary spend and reset the cost plan with a new checkpoint.',
          'Escalate procurement renegotiations to improve unit rates.',
          `Secure executive approval for funding coverage of $${formatCurrencyWhole(Math.abs(methodVac))}.`,
        ]
      : scenarioSeverity === 'warning'
      ? [
          'Move to weekly variance reviews and challenge major cost drivers.',
          tcpiTargetNumeric !== null
            ? `Target CPI ${tcpiTargetDisplay} by reallocating contingency.`
            : 'Reallocate contingency immediately to arrest overruns.',
          'Engage suppliers for revised pricing and delivery assurances.',
        ]
      : [
          'Maintain current cost controls and monitor burn carefully.',
          'Reinvest savings into high-value scope or contingency reserves.',
          'Document cost efficiencies to replicate on future phases.',
        ];

    if (method === 'timecost') {
      actionBullets.push('Align schedule acceleration efforts with cost recovery to protect margin.');
    }

    const stepOneLeft = [
      { label: 'Actual Cost (AC)', value: `$${formatCurrencyWhole(AC)}` },
      { label: 'Earned Value (EV)', value: `$${formatCurrencyWhole(EV)}` },
      { label: 'Budget at Completion (BAC)', value: `$${formatCurrencyWhole(BAC)}` },
    ];

    const stepOneRight =
      method === 'timecost'
        ? [
            { label: 'Current CPI', value: cpiLive.toFixed(3) },
            { label: 'SPIᵗ', value: (SPI_t || 0).toFixed(3) },
            { label: 'TCPI Target', value: tcpiTargetDisplay },
          ]
        : [
            { label: 'Current CPI', value: cpiLive.toFixed(3) },
            { label: 'EAC (method)', value: `$${formatCurrencyWhole(methodEac)}` },
            { label: 'Variance (method)', value: `$${formatCurrencyWhole(methodVac)}` },
          ];

    const tcpiTarget = tcpiTargetDisplay;
    const tcpiToBudget = tcpiBudgetDisplay;

    return (
      <div className="space-y-8">
        <section className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">{methodLabel}</h3>
          <p className="text-sm text-muted-foreground">{methodWhy}</p>
          <p className="text-xs text-muted-foreground">{methodFactors}</p>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Estimate at Completion</p>
            <p className="text-sm font-semibold text-foreground">${formatCurrencyWhole(methodEac)}</p>
            <p className="text-xs text-muted-foreground mt-1">Method-specific projection</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Variance</p>
            <p className={`text-sm font-semibold ${methodVac >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{varianceDisplay}</p>
            <p className="text-xs text-muted-foreground mt-1">Vs {formatCurrencyWhole(currentProject.totalBudget)} budget</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Cost Efficiency</p>
            <p className={`text-sm font-semibold ${cpiLive >= 0.95 ? 'text-green-600' : cpiLive >= 0.8 ? 'text-orange-600' : 'text-red-600'}`}>{(cpiLive * 100).toFixed(0)}%</p>
            <p className="text-xs text-muted-foreground mt-1">Current CPI</p>
          </div>
          <div className="rounded-lg border border-border/60 bg-background px-4 py-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Runway</p>
            <p className="text-sm font-semibold text-foreground">{runwayLabel}</p>
            <p className="text-xs text-muted-foreground mt-1">Budget remaining at current burn</p>
          </div>
        </section>

        <section className="rounded-md border border-green-100 bg-green-50/70 px-4 py-3 text-sm text-green-900">
          <span className="font-semibold">Outlook: </span>{outlook}
          <div className="text-xs text-green-800 mt-1">{guidance}</div>
        </section>

        {/* EAC Range Explanation */}
        <section className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-xs text-amber-800 uppercase tracking-wide font-medium">EAC Range Scenarios</p>
          <div className="mt-2 space-y-2 text-sm text-amber-900">
            <div className="grid gap-2 sm:grid-cols-3 text-xs">
              <div className="rounded-md bg-white/60 px-3 py-2 border border-amber-100">
                <p className="text-amber-700 font-medium">Best Case (Optimistic)</p>
                <p className="font-mono font-semibold">${formatCurrencyWhole(eacOptions.optimistic)}</p>
                <p className="text-[10px] text-amber-600 mt-1">Assumes remaining work follows the original cost plan</p>
              </div>
              <div className="rounded-md bg-white/60 px-3 py-2 border border-amber-100">
                <p className="text-amber-700 font-medium">Expected (CPI-based)</p>
                <p className="font-mono font-semibold">${formatCurrencyWhole(eacOptions.cpi)}</p>
                <p className="text-[10px] text-amber-600 mt-1">Projects current cost efficiency forward</p>
              </div>
              <div className="rounded-md bg-white/60 px-3 py-2 border border-amber-100">
                <p className="text-amber-700 font-medium">Worst Case (Time-Cost)</p>
                <p className="font-mono font-semibold">${formatCurrencyWhole(eacOptions.timecost)}</p>
                <p className="text-[10px] text-amber-600 mt-1">Factors in schedule slippage impact</p>
              </div>
            </div>
            <p className="text-xs text-amber-700">
              <span className="font-medium">Why show a range?</span> Single-point estimates create false precision. 
              These three scenarios help stakeholders understand the uncertainty band based on different assumptions.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div className="rounded-lg border border-border bg-background">
            <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">Step 1 · Inputs</div>
            <div className="grid gap-3 px-4 py-3 text-xs text-muted-foreground sm:grid-cols-2">
              <div className="space-y-1">
                {stepOneLeft.map(({ label, value }) => (
                  <div key={label}><span className="font-medium text-foreground">{label}:</span> {value}</div>
                ))}
              </div>
              <div className="space-y-1">
                {stepOneRight.map(({ label, value }) => (
                  <div key={label}><span className="font-medium text-foreground">{label}:</span> {value}</div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-background">
            <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">Step 2 · Core Formula</div>
            <div className="space-y-3 px-4 py-3 text-xs text-muted-foreground">
              <div className="font-medium text-foreground">{formulaLines[0]}</div>
              <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">{formulaLines[1]}</div>
              <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                EAC ≈ ${formatCurrencyWhole(methodEac)} ({(methodEac / 1_000_000).toFixed(2)}M)
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-background">
            <div className="border-b border-border/60 px-4 py-3 text-sm font-medium text-foreground">Step 3 · Impact</div>
            <div className="space-y-2 px-4 py-3 text-xs text-muted-foreground">
              <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                VAC = ${formatCurrencyWhole(BAC)} − ${formatCurrencyWhole(methodEac)} = ${formatCurrencyWhole(methodVac)}
              </div>
              <div className="rounded-md bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-700">
                TCPI to BAC = {tcpiToBudget} • TCPI to Target = {tcpiTarget}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-green-100 bg-green-50 px-4 py-3">
          <p className="text-sm font-semibold text-green-900">Action Checklist</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-green-800">
            {actionBullets.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>
    );
  }, [
    budgetForecast,
    budgetMethodLabels,
    currentProject.endDate,
    currentProject.startDate,
    currentProject.totalBudget,
    earnedValueMetrics,
    formatCurrencyWhole,
    runwayLabel,
    selected.cpi,
  ]);

  const budgetForecastMessage = useMemo(() => {
    const { severity, vacSel, tcpiToSelected } = budgetSummary;
    const absolute = Math.abs(vacSel);
    const tcpiText = Number.isFinite(tcpiToSelected ?? NaN) ? tcpiToSelected!.toFixed(2) : null;
    let narrative: string;
    let action: string | null = null;

    switch (severity) {
      case 'positive':
        narrative = 'Underrun likely — maintain efficiencies and consider strategic reinvestment.';
        action = 'Review priority backlog for value-add scope or reinforce contingency.';
        break;
      case 'stable':
        narrative = 'Tracking to budget — keep CPI monitoring weekly and protect contingency.';
        action = 'Continue variance reviews and confirm vendor commitments.';
        break;
      case 'warning':
        narrative = 'Overrun forming — tighten cost controls and align with finance.';
        action = tcpiText
          ? `Target CPI ${tcpiText} to recover; potential shortfall ~$${formatCurrencyWhole(absolute)}.`
          : `Current burn exceeds target recovery — potential shortfall ~$${formatCurrencyWhole(absolute)}.`;
        break;
      case 'critical':
      default:
        narrative = 'Critical overrun — escalate with sponsors and prepare funding options.';
        action = `Immediate funding gap: $${formatCurrencyWhole(absolute)}. Initiate executive review.`;
        break;
    }

    return { severity, narrative, action };
  }, [budgetSummary]);


  // Dynamic Y-axis for Performance Trends (SPI/CPI) with sane bounds
  const trendsYAxisDomain = useMemo<[number, number]>(() => {
    try {
      const values = (trendData || []).flatMap((d: any) => [d?.spi, d?.cpi]).filter((v: any) => typeof v === 'number' && isFinite(v));
      if (!values.length) return [0.8, 1.2];
      const min = Math.min(...values);
      const max = Math.max(...values);
      const lower = Math.max(0.6, min - 0.05);
      const upper = Math.min(1.4, max + 0.05);
      return [Number(lower.toFixed(2)), Number(upper.toFixed(2))];
    } catch {
      return [0.8, 1.2];
    }
  }, [trendData]);
  const PerformanceTrendsCard = ({ containerId }: { containerId: string }) => (
    <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
      <CardHeader className="p-4">
        <CardTitle className="flex items-center gap-2 text-foreground">
          <LineChart className="h-5 w-5 text-blue-600" />
          Performance Trends (Historical)
        </CardTitle>
        <p className="text-sm text-gray-600 mt-1">How SPI &amp; CPI have moved between saved snapshots—purely historical data</p>
      </CardHeader>
      <CardContent className="p-4">
        <div className="mb-3 text-xs bg-gray-50 border border-gray-200 rounded p-3 text-gray-700">
          {trendData && trendData.length > 0 ? (
            <>
              <div>This chart shows how schedule and cost performance changed at each saved snapshot.</div>
              <div className="mt-1">{trendData.length} snapshots • values near 1.00 mean “on plan”; above is better, below means slippage/overspend.</div>
            </>
          ) : (
            <div>Save at least one snapshot to see how performance changed over time.</div>
          )}
        </div>
        <ChartExportWrapper
          chartId={containerId}
          title="Performance Trends (Historical)"
          subtitle={currentProject?.name ? `${currentProject.name} · SPI & CPI history` : 'SPI & CPI history'}
          orientation="landscape"
          className="h-80 rounded-md"
        >
          {trendData && trendData.length >= 2 ? (
            <ResponsiveContainer width="100%" height="100%">
              <RechartsLineChart data={trendData.length > 600 ? downsampleLTTB(trendData.filter(d => d !== null), 'rawDate' as any, 'spi' as any, 600) : trendData.filter(d => d !== null)} margin={{ top: 25, right: 35, left: 25, bottom: 25 }}>
                <ReferenceArea y1={0.9} y2={1.0} fill="#22c55e" fillOpacity={0.10} />
                <ReferenceArea y1={0.8} y2={0.9} fill="#eab308" fillOpacity={0.10} />
                <ReferenceArea y1={0} y2={0.8} fill="#ef4444" fillOpacity={0.10} />

                <ReferenceLine y={1.0} stroke="#6b7280" strokeDasharray="2 2" strokeWidth={1}>
                  <text x="95%" y={1.0} textAnchor="end" fontSize={11} fill="#6b7280" dy="-5">
                    On-Plan
                  </text>
                </ReferenceLine>

                <CartesianGrid strokeDasharray="1 1" stroke="#f3f4f6" strokeOpacity={0.8} />

                <XAxis
                  dataKey="name"
                  fontSize={11}
                  tickLine={{ stroke: '#f3f4f6' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  angle={-45}
                  textAnchor="end"
                  height={60}
                  interval="preserveStartEnd"
                />

                <YAxis
                  domain={trendsYAxisDomain}
                  tickFormatter={(v) => (typeof v === 'number' ? v.toFixed(2) : String(v))}
                  fontSize={11}
                  tickLine={{ stroke: '#f3f4f6' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  label={{
                    value: 'Performance Index (SPI/CPI)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: '12px', fill: '#374151' }
                  }}
                />

                <text x="5%" y="95%" fontSize={11} fill="#374151">
                  ≥0.90 = Good | 0.80-0.89 = Caution | &lt;0.80 = Risk
                </text>

                <Tooltip content={<HistoricalTooltip />} />

                <Customized
                  component={
                    <SvgLegend
                      x={40}
                      y={-6}
                      gap={150}
                      items={[
                        { label: 'SPI', color: '#2563eb', type: 'line' },
                        { label: 'CPI', color: '#16a34a', type: 'line' },
                      ]}
                    />
                  }
                />

                <Line
                  type="monotone"
                  dataKey="spi"
                  stroke="#2563eb"
                  strokeWidth={2}
                  name="SPI"
                  dot={{ fill: '#2563eb', r: 3 }}
                  activeDot={{ r: 5, stroke: '#2563eb', strokeWidth: 2 }}
                >
                  <LabelList
                    dataKey="spi"
                    content={(props: any) => {
                      const { index, value, x, y } = props || {};
                      try {
                        if (typeof index === 'number' && index === (trendData.length - 1)) {
                          return (
                            <text x={x} y={(y || 0) - 6} fill="#2563eb" fontSize={12} fontWeight="bold" textAnchor="middle">
                              {Number(value).toFixed(2)}
                            </text>
                          );
                        }
                      } catch {}
                      return null;
                    }}
                  />
                </Line>

                <Line
                  type="monotone"
                  dataKey="cpi"
                  stroke="#16a34a"
                  strokeWidth={2}
                  name="CPI"
                  dot={{ fill: '#16a34a', r: 3 }}
                  activeDot={{ r: 5, stroke: '#16a34a', strokeWidth: 2 }}
                >
                  <LabelList
                    dataKey="cpi"
                    content={(props: any) => {
                      const { index, value, x, y } = props || {};
                      try {
                        if (typeof index === 'number' && index === (trendData.length - 1)) {
                          return (
                            <text x={x} y={(y || 0) + 14} fill="#16a34a" fontSize={12} fontWeight="bold" textAnchor="middle">
                              {Number(value).toFixed(2)}
                            </text>
                          );
                        }
                      } catch {}
                      return null;
                    }}
                  />
                </Line>
              </RechartsLineChart>
            </ResponsiveContainer>
          ) : (
            <div className="text-center py-12">
              <LineChart className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg font-medium">Building performance history</p>
              <p className="text-gray-400 text-sm mt-2">Trends will appear as project data is collected automatically</p>
            </div>
          )}
        </ChartExportWrapper>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Context banners for Reports */}
      <div className="space-y-2">
        {!hasStarted && (
          <div className="border border-blue-200 bg-blue-50 text-blue-800 text-sm rounded px-3 py-2">
            Project not started yet; metrics are placeholders until work begins.
          </div>
        )}
        {hasStarted && noDataYet && (
          <div className="border border-gray-200 bg-gray-50 text-gray-700 text-sm rounded px-3 py-2">
            Awaiting first progress update and actual cost; charts will update when EV/AC are reported.
          </div>
        )}
        {insufficientSnapshots && (
          <div className="border border-blue-200 bg-blue-50 text-blue-800 text-sm rounded px-3 py-2 flex items-center gap-2">
            <Activity className="h-4 w-4" />
            <span>Building project history... (2+ snapshots needed for full forecasting)</span>
          </div>
        )}
        {forecastConfidence.showWarningBanner && !insufficientSnapshots && (
          <div className="border border-amber-300 bg-amber-50 text-amber-800 text-sm rounded-lg px-4 py-3 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold">Forecast Reliability: {forecastConfidence.level}</span>
                <ConfidenceBandsTooltip 
                  currentLevel={forecastConfidence.level}
                  percentComplete={overallProgress}
                  baselineCount={baselines?.length || 0}
                  side="right"
                />
              </div>
              <p className="text-xs mt-1">{forecastConfidence.reason}</p>
            </div>
          </div>
        )}
      </div>

      {/* Main Dashboard Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 bg-gray-100 rounded-lg p-1 mb-6">
          <TabsTrigger value="cash-flow" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Cash Flow</TabsTrigger>
          <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Performance Overview</TabsTrigger>
          <TabsTrigger value="forecasting" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Forecasting</TabsTrigger>
          <TabsTrigger value="cost-projections" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Cost Projections</TabsTrigger>
        </TabsList>

        <TabsContent value="cash-flow">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-foreground">
                <DollarSign className="h-5 w-5 text-green-600" />
                Cash Flow Forecast
                <InfoTooltip
                  content={
                    <div className="text-xs">
                      Planned curve uses construction S‑curve (20/60/20).<br />
                      EAC projection allocates remaining budget across future months by planned monthly weights.
                    </div>
                  }
                />
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">Executive cash flow analysis with real-time budget tracking</p>
            </CardHeader>
            <CardContent className="p-4">
              <Suspense fallback={<CashFlowSkeleton />}>
                <ChartExportWrapper
                  chartId="cash-flow-forecast-chart"
                  title="Cash Flow Forecast"
                  subtitle={currentProject?.name ? `${currentProject.name} · Executive cash flow analysis` : 'Executive cash flow analysis'}
                  orientation="landscape"
                  className="w-full rounded-md"
                >
                  <CashFlowForecast
                    tasks={tasks || []}
                    projectStartDate={currentProject?.startDate || new Date()}
                    projectEndDate={currentProject?.endDate || new Date()}
                    projectBudget={parseFloat(currentProject?.totalBudget || '0')}
                    aggregatedMonthly={serverCashFlow as any}
                    earnedValueMetrics={earnedValueMetrics as any}
                  />
                </ChartExportWrapper>
              </Suspense>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overview">
          <div className="space-y-6">
            <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
              <CardHeader className="p-4">
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <Calendar className="h-5 w-5 text-blue-600" />
                  Snapshot Comparison
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="flex items-center gap-4 mb-6">
                  <Select value={selectedBaseline} onValueChange={setSelectedBaseline}>
                    <SelectTrigger className="w-full sm:w-[520px] bg-white border border-gray-300">
                      <SelectValue placeholder="Select snapshot" />
                    </SelectTrigger>
                    <SelectContent className="min-w-[520px]">
                      {baselines.map((baseline) => {
                        const formattedDate = new Date(baseline.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        });
                        const isAuto = baseline.type === 'auto';

                        const nameWithDate = isAuto
                          ? baseline.name
                          : `${baseline.name} (${formattedDate})`;

                        return (
                          <SelectItem key={baseline.id} value={baseline.id}>
                            <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
                              <span className="font-medium">{nameWithDate}</span>
                              <Badge
                                variant="secondary"
                                className="text-[10px] font-semibold tracking-wide uppercase"
                              >
                                {formatSnapshotTypeLabel(baseline)}
                              </Badge>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={saveCheckpoint}
                    disabled={isSavingCheckpoint}
                    className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
                    style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
                  >
                    {isSavingCheckpoint ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Checkpoint'
                    )}
                  </Button>
                </div>
                {selected && (
                  <div className="flex items-center gap-2 text-xs text-gray-600 mb-4">
                    <Badge variant="outline" className="text-[10px] font-semibold tracking-wide uppercase">
                      {formatSnapshotTypeLabel(selected)}
                    </Badge>
                    <span>{selected.isActive ? 'Active checkpoint' : 'Historical snapshot'}</span>
                  </div>
                )}
              {/* Snapshot Analysis Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Project Timeline Analysis */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-gray-900">Timeline Analysis</h4>
                      <Calendar className="h-5 w-5 text-blue-600" />
                    </div>
                    
                    {timelineSummary && (
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Original End Date:</span>
                          <span className="font-medium">{timelineSummary.originalEndLabel}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Projected End Date:</span>
                          <span className={`font-medium ${timelineSummary.delayDays > 0 ? 'text-red-600' : timelineSummary.delayDays < 0 ? 'text-green-600' : 'text-blue-600'}`}>
                            {timelineSummary.projectedEndLabel}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Schedule Impact:</span>
                          <span className={`font-bold ${timelineSummary.delayDays > 0 ? 'text-red-600' : timelineSummary.delayDays < 0 ? 'text-green-600' : 'text-blue-600'}`}>
                            {timelineSummary.scheduleLabel}
                          </span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Performance Trend */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-purple-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-gray-900">Performance Trend</h4>
                      <LineChart className="h-5 w-5 text-purple-600" />
                    </div>
                    
                    <div className="space-y-3">
                      {baselineTrendSummary && baselineTrendSummary.count >= 2 ? (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Snapshot Count:</span>
                            <span className="font-medium">{baselineTrendSummary.count} snapshots</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Trend Period:</span>
                            <span className="font-medium">
                              {baselineTrendSummary.periodDays} days
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Performance Direction:</span>
                            <span className={`font-medium ${baselineTrendSummary.directionClass}`}>
                              {baselineTrendSummary.directionLabel}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-gray-500 text-center py-4">
                          Create more snapshots to see performance trends
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Snapshot Comparison Summary */}
              <Card className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Target className="h-5 w-5 text-blue-600" />
                    <h4 className="font-semibold text-gray-900">Snapshot Details</h4>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {selected ? (
                      <>
                    <div className="text-center p-3 bg-gray-50 rounded">
                      <div className="text-sm text-gray-600">Snapshot Date</div>
                      <div className="text-lg font-bold text-gray-900">
                        {new Date(selected.createdAt).toLocaleDateString()}
                      </div>
                      <div className="text-xs text-gray-500">
                        {Math.ceil((new Date().getTime() - new Date(selected.createdAt).getTime()) / (1000 * 60 * 60 * 24))} days ago
                      </div>
                    </div>
                    
                    <div className="text-center p-3 bg-blue-50 rounded">
                      <div className="text-sm text-gray-600 flex items-center justify-center gap-1">
                        Snapshot Phase
                        <InfoTooltip
                          content={<div className="text-xs">Determined from snapshot date vs. project dates and EV% at that snapshot.</div>}
                        />
                      </div>
                      {baselineSnapshotPhase && (
                        <>
                          <div className="text-lg font-bold text-blue-600">{baselineSnapshotPhase.phase}</div>
                          <div className="text-xs text-gray-500">Snapshot {baselineSnapshotPhase.evPct}% • {baselineSnapshotPhase.descriptor}</div>
                          <div className="text-[11px] text-gray-500 mt-1">
                            SPI {Number.isFinite(snapshotSPI) ? snapshotSPI.toFixed(2) : '—'} • CPI {Number.isFinite(snapshotCPI) ? snapshotCPI.toFixed(2) : '—'}
                          </div>
                        </>
                      )}
                    </div>

                    <div className="text-center p-3 bg-green-50 rounded">
                      <div className="text-sm text-gray-600">Snapshot Status</div>
                      <div className="flex justify-center mb-1">
                        <Badge variant="outline" className="text-[10px] font-semibold tracking-wide uppercase">
                          {formatSnapshotTypeLabel(selected)}
                        </Badge>
                      </div>
                      <div className="text-lg font-bold text-green-600">
                        {selected.isActive ? 'Active' : 'Historical'}
                      </div>
                      <div className="text-xs text-gray-500">
                        {selected.isActive ? 'Current reference point' : 'Archived snapshot'}
                      </div>
                    </div>
                      </>
                    ) : (
                      <div className="text-center p-3 bg-gray-50 rounded col-span-4">
                        <div className="text-sm text-gray-600">No snapshot selected</div>
                      </div>
                    )}

                    {currentPhaseInfo && (
                      <div className={`text-center p-3 rounded ${currentPhaseInfo.bgColor}`}>
                        <div className="text-sm text-gray-600 flex items-center justify-center gap-1">
                          Current Phase
                          <InfoTooltip
                            content={<div className="text-xs">Live EV/BAC and current date vs. project dates.</div>}
                          />
                        </div>
                        <div className={`text-lg font-bold ${currentPhaseInfo.phaseColor}`}>{currentPhaseInfo.phase}</div>
                        <div className="text-xs text-gray-500">{currentPhaseInfo.descriptor} • {currentPhaseInfo.pct}% (EV ÷ BAC)</div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </CardContent>
            </Card>
            <PerformanceTrendsCard containerId="performance-intelligence-trends-chart" />
          </div>
        </TabsContent>

        {/** EAC/VAC trend for Budget (PM view use) */}
        {(() => {
          return null; // placeholder to anchor insertion point
        })()}

        <TabsContent value="forecasting">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-foreground">
                <Target className="h-5 w-5 text-blue-600" />
                Forecast / Predictive Analytics
                <InfoTooltip
                  content={
                    <div className="text-xs">
                      Schedule uses {timelineMethod === 'es' ? 'Earned Schedule (SPIᵗ) with TEAC' : 'SPI-based (PD ÷ SPI)'} aligned to the planned curve.<br />
                      Budget impacts use {
                        eacMethod === 'cpi' ? 'CPI (AC + (BAC − EV) ÷ CPI)' :
                        eacMethod === 'optimistic' ? 'Optimistic (AC + (BAC − EV))' :
                        'Time–Cost (AC + (BAC − EV) ÷ (CPI × SPIᵗ))'
                      }.
                    </div>
                  }
                />
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">Project schedule & budget if today's performance trend continues</p>
              {/* KPI badges + method toggles on same row */}
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-[10px] bg-blue-50 text-blue-700 border-blue-200">Schedule: {timelineMethod === 'es' ? 'SPIᵗ (TEAC)' : 'SPI (PD ÷ SPI)'}</Badge>
                  <Badge variant="outline" className="text-[10px] bg-green-50 text-green-700 border-green-200">Budget: {
                    eacMethod === 'cpi' ? 'CPI' : eacMethod === 'optimistic' ? 'Optimistic' : 'Time–Cost'
                  }</Badge>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <span>Schedule</span>
                    <Select value={timelineMethod} onValueChange={(v) => setTimelineMethod(v as any)}>
                      <SelectTrigger className="h-7 w-[160px] text-xs">
                        <SelectValue placeholder="Method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="es">Earned Schedule (SPIᵗ)</SelectItem>
                        <SelectItem value="spi">SPI-based</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <span>Budget</span>
                    <Select value={eacMethod} onValueChange={(v) => setEacMethod(v as any)}>
                      <SelectTrigger className="h-7 w-[170px] text-xs">
                        <SelectValue placeholder="EAC method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cpi">Default (CPI)</SelectItem>
                        <SelectItem value="optimistic">Optimistic (on budget)</SelectItem>
                        <SelectItem value="timecost">Time–Cost (CPI×SPIᵗ)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">Note: Projection starts from the selected snapshot ({analytics?.selected?.name}) and assumes trend slope continues</p>
            </CardHeader>
            <CardContent className="p-4">
              {/* Controls moved to header row with KPI badges */}

              {/* Guardrail: Earned Schedule requires EV > 0 after project start */}
              {earnedScheduleNotice && (
                <div className="mb-4 rounded-md p-3 text-sm border-amber-200 bg-amber-50 text-amber-800">
                  {earnedScheduleNotice}
                </div>
              )}


              {/* Removed verbose warning banner to reduce clutter */}

              {/* Detailed Timeline, Budget & Risk Cards - ULTRA-DYNAMIC based on selected baseline */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                    {/* Timeline Forecasting - Dynamic based on selected baseline */}
                    {baselines.length >= 2 ? (
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                  onClick={() => setForecastExplanationDialog('timeline')}
                  title="Click to see detailed timeline forecast explanation"
                >
                  <CardContent className="p-5 space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Calendar className="h-4 w-4 text-blue-600" />
                          Timeline Forecast
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{scheduleMethodLabels[timelineMethod]}</p>
                      </div>
                      <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs font-medium bg-blue-50 text-blue-700 border-blue-200">
                        {timelineSummary ? timelineSummary.completionBadge : 'On Time'}
                      </Badge>
                        <Badge 
                          variant="outline" 
                          className={`text-[10px] font-medium ${
                            forecastConfidence.level === 'HIGH' 
                              ? 'bg-green-50 text-green-700 border-green-200' 
                              : forecastConfidence.level === 'MEDIUM'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {forecastConfidence.level}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">
                          {projectedCompletion?.delayDays != null && Math.abs(projectedCompletion.delayDays) > 7 ? 'Finish Window' : 'Projected Finish'}
                        </p>
                        {projectedCompletion?.delayDays != null && Math.abs(projectedCompletion.delayDays) > 7 && projectedCompletion?.projectedEnd ? (
                          <>
                            <div className="text-sm font-semibold text-foreground">
                              {new Date(projectedCompletion.projectedEnd.getTime() - Math.round(Math.abs(projectedCompletion.delayDays) * 0.3) * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                              {' — '}
                              {new Date(projectedCompletion.projectedEnd.getTime() + Math.round(Math.abs(projectedCompletion.delayDays) * 0.3) * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </div>
                            <p className="text-[10px] text-muted-foreground">
                              Expected: {projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </p>
                          </>
                        ) : (
                        <p className="text-sm font-semibold text-foreground">
                          {timelineSummary?.projectedFinishShort || (projectedCompletion?.projectedEnd ? projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }) : 'N/A')}
                        </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">Total duration based on live trend</p>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Schedule Variance</p>
                        <p className={`text-sm font-semibold ${
                          (projectedCompletion?.delayDays ?? 0) > 0 ? 'text-red-600' :
                          (projectedCompletion?.delayDays ?? 0) < 0 ? 'text-emerald-600' : 'text-blue-600'
                        }`}>
                          {(projectedCompletion?.delayDays ?? 0) > 0 ? '+' : ''}{projectedCompletion?.delayDays ?? 0} days
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">Vs {projectedCompletion?.originalEnd ? projectedCompletion.originalEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }) : 'the original plan'}</p>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Schedule Efficiency</p>
                        <p className={`text-sm font-semibold ${primaryScheduleEfficiency.color}`}>
                          {primaryScheduleEfficiency.percent}
                          <span className={`ml-1 ${spiTrendResult.color}`}>{spiTrendResult.icon}</span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">{timelineMethod === 'es' ? 'SPIᵗ (Earned Schedule)' : 'SPI (Schedule Index)'}</p>
                      </div>
                    </div>

                    <div className="rounded-md border border-blue-100 bg-blue-50/70 px-4 py-3 text-sm text-blue-900">
                      <span className="font-semibold">Outlook: </span>{selectedScheduleOutlook}
                      <p className="text-xs text-blue-800 mt-1">{timelineSummary?.insight || 'Snapshot insight will appear once sufficient history is captured.'}</p>
                    </div>

                    <div className="flex items-start gap-2 text-xs text-muted-foreground">
                      <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-blue-400"></span>
                      <span>{scheduleGuidance}</span>
                    </div>
                  </CardContent>
                </Card>
                ) : (
                  <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
                    <CardContent className="p-4">
                      <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-blue-600" />
                        Timeline Forecast
                        <Badge variant="outline" className="text-xs ml-auto">Requires snapshots</Badge>
                      </h4>
                      <p className="text-sm text-gray-600">
                        Create at least 2 snapshots to unlock timeline forecasting.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Budget Forecasting - Dynamic based on selected baseline */}
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-green-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setForecastExplanationDialog('budget')}
                >
                  <CardContent className="p-5 space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <DollarSign className="h-4 w-4 text-green-600" />
                          Budget Forecast
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{budgetSummary.methodLabel}</p>
                        <p
                          className={`text-xs font-medium mt-1 ${
                            budgetSummary.severity === 'critical'
                              ? 'text-red-600'
                              : budgetSummary.severity === 'warning'
                              ? 'text-amber-600'
                              : budgetSummary.severity === 'positive'
                              ? 'text-emerald-600'
                              : 'text-blue-600'
                          }`}
                        >
                          {budgetSummary.headline}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs font-medium bg-green-50 text-green-700 border-green-200">
                        {budgetSummary.badgeLabel}
                      </Badge>
                        <Badge 
                          variant="outline" 
                          className={`text-[10px] font-medium ${
                            forecastConfidence.level === 'HIGH' 
                              ? 'bg-green-50 text-green-700 border-green-200' 
                              : forecastConfidence.level === 'MEDIUM'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {forecastConfidence.level}
                        </Badge>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-3">
                      <div className="rounded-md border border-border/60 bg-background px-3 py-3 min-w-0">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">EAC Range</p>
                        <div className="space-y-1.5 text-sm mt-1.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground text-[10px] uppercase tracking-wide">Best Case:</span>
                            <span className="font-mono text-xs break-words">${Math.round(budgetForecast.eacOptions.optimistic).toLocaleString()}</span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-semibold uppercase tracking-wide">Expected:</span>
                            <span className="font-mono text-sm break-words">${Math.round(budgetForecast.eacOptions.cpi).toLocaleString()}</span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-muted-foreground text-[10px] uppercase tracking-wide">Worst Case:</span>
                            <span className="font-mono text-xs break-words">${Math.round(budgetForecast.eacOptions.timecost).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Budget Variance</p>
                        <p className={`text-sm font-semibold ${
                          budgetSummary.vacSel >= 0 ? 'text-emerald-600' : 'text-red-600'
                        }`}>
                          {budgetSummary.varianceDisplay}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">Vs {formatCurrencyWhole(currentProject.totalBudget)} budget</p>
                      </div>
                      <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide">Cost Efficiency</p>
                        <p className={`text-sm font-semibold ${
                          (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.95 ? 'text-green-600' :
                          (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.8 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {((earnedValueMetrics?.costPerformanceIndex || selected.cpi) * 100).toFixed(0)}%
                          <span className={`ml-1 ${cpiTrendResult.color}`}>{cpiTrendResult.icon}</span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">CPI (Cost Performance Index)</p>
                      </div>
                    </div>

                    {(() => {
                      const outlookAccent =
                        budgetForecastMessage.severity === 'critical'
                          ? 'border-red-100 bg-red-50 text-red-900'
                          : budgetForecastMessage.severity === 'warning'
                          ? 'border-amber-100 bg-amber-50 text-amber-900'
                          : 'border-green-100 bg-green-50 text-green-900';
                      const actionColor =
                        budgetForecastMessage.severity === 'critical'
                          ? 'text-red-700'
                          : budgetForecastMessage.severity === 'warning'
                          ? 'text-amber-700'
                          : 'text-green-800';
                      return (
                        <div className={`rounded-md border px-4 py-3 text-sm ${outlookAccent}`}>
                          <span className="font-semibold">Outlook: </span>
                          {budgetForecastMessage.narrative}
                          {budgetForecastMessage.action && (
                            <p className={`text-xs mt-1 ${actionColor}`}>{budgetForecastMessage.action}</p>
                          )}
                        </div>
                      );
                    })()}

                    {(() => {
                      const bulletColor =
                        budgetSummary.severity === 'critical'
                          ? 'bg-red-400'
                          : budgetSummary.severity === 'warning'
                          ? 'bg-amber-400'
                          : 'bg-green-400';
                      const guidanceText =
                        budgetSummary.severity === 'positive'
                          ? 'Lock in savings and update stakeholders on the underrun scenario.'
                          : budgetSummary.severity === 'stable'
                          ? 'Maintain CPI ≥ 1.00 and keep monthly variance reviews.'
                          : budgetSummary.severity === 'warning'
                          ? (Number.isFinite(budgetSummary.tcpiToSelected ?? NaN)
                              ? `Target CPI ${(budgetSummary.tcpiToSelected as number).toFixed(2)} and freeze discretionary spend until variance stabilises.`
                              : 'Refresh cost controls with finance to arrest the emerging overrun.')
                          : `Escalate with finance to secure $${formatCurrencyWhole(Math.abs(budgetSummary.vacSel))} coverage.`;
                      return (
                        <div className="flex items-start gap-2 text-xs text-muted-foreground">
                          <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${bulletColor}`}></span>
                          <span>{guidanceText}</span>
                        </div>
                      );
                    })()}

                  </CardContent>
                </Card>

                {/* Risk Forecasting - Dynamic based on selected baseline */}
                {baselines.length >= 2 ? (
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-red-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                  onClick={() => setForecastExplanationDialog('risk')}
                  title="Click to see detailed risk forecast explanation"
                >
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                      Risk Forecast
                      <Badge variant="outline" className={`text-xs ml-auto ${
                        riskLevel.level === 'CRITICAL' ? 'bg-red-50 text-red-700 border-red-200' :
                        riskLevel.level === 'HIGH' ? 'bg-orange-50 text-orange-700 border-orange-200' :
                        riskLevel.level === 'MEDIUM' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' :
                        'bg-green-50 text-green-700 border-green-200'
                      }`}>
                        {riskLevel.level}
                      </Badge>
                      {/* Method selector is placed above the cards; keep header clean */}
                    </h4>
                    {false && (
                      <div className="text-sm text-gray-700">
                        {(() => {
                          const spi = (earnedValueMetrics?.schedulePerformanceIndex ?? selected.spi) || 0;
                          const cpi = (earnedValueMetrics?.costPerformanceIndex ?? selected.cpi) || 0;
                          const d = projectedCompletion.delayDays;
                          const escalate = spi < 0.85 || d > 60;
                          return `At Risk: SPI ${spi.toFixed(2)}, CPI ${cpi.toFixed(2)} — ${escalate ? 'escalate' : 'monitor'} if SPI < 0.85 or delay > 60 days.`;
                        })()}
                      </div>
                    )}
                    {true && (
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="text-red-700 text-sm font-medium">Success Probability:</span>
                        <div className="text-right">
                          <div className={`font-bold ${
                            performanceScore > 80 ? 'text-green-600' : 
                            performanceScore > 60 ? 'text-orange-600' : 'text-red-600'
                          }`}>
                            {Math.round(performanceScore)}%
                          </div>
                          <div className="text-xs text-gray-500 font-normal">
                            Combined index calculation
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-start">
                        <span className="text-red-700 text-sm">Risk Factors:</span>
                        <div className="text-right">
                          <div className="text-xs text-gray-600">
                            {riskLevel.factors ? riskLevel.factors.join(', ') : 'No factors identified'}
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-start">
                        <span className="text-red-700 text-sm">Priority Guardrail:</span>
                        <div className="text-right">
                          <div className="text-xs text-gray-600">
                            {(() => {
                              const BAC = currentProject.totalBudget || 0;
                              const AC = budgetForecast.AC;
                              const EV = budgetForecast.EV;
                              const eacSel = (
                                eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi :
                                eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic :
                                budgetForecast.eacOptions.timecost
                              );
                              const vacSel = BAC - eacSel;
                              const vacRatio = BAC > 0 ? (vacSel / BAC) : 0;
                              if (vacRatio <= -0.10) return 'Avoid >10% over budget';
                              const delay = projectedCompletion.delayDays || 0;
                              if (delay > 30) return 'Prevent delays beyond 30 days';
                              if (liveCPI < 0.9) return 'Avoid cost efficiency < 0.90';
                              if (liveSPI < 0.9) return 'Avoid schedule efficiency < 0.90';
                              return 'Maintain current performance bands';
                            })()}
                          </div>
                        </div>
                      </div>
                      <div className="text-xs text-blue-600 mt-2">
                        Click for mitigation strategies →
                      </div>
                    </div>
                    )}
                  </CardContent>
                </Card>
                ) : (
                  <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
                    <CardContent className="p-4">
                      <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                        Risk Forecast
                        <Badge variant="outline" className="text-xs ml-auto">Requires snapshots</Badge>
                      </h4>
                      <p className="text-sm text-gray-600">
                        Create at least 2 snapshots to unlock risk forecasting.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Forecast Chart */}
              {analytics?.forecast?.forecastData && analytics.forecast.forecastData.length > 0 && (
                <ChartExportWrapper
                  chartId="performance-intelligence-forecasting-chart"
                  title="Forecast Trajectory"
                  subtitle={currentProject?.name ? `${currentProject.name} · SPI & CPI projections` : 'SPI & CPI projections'}
                  orientation="landscape"
                  className="h-80 rounded-md"
                >
                  <div className="h-full" id="performance-intelligence-forecasting-trajectory-chart">
                    <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={analytics.forecast?.forecastData || []} margin={{ top: 25, right: 35, left: 25, bottom: 25 }}>
                      {/* Performance Zones - Light Background */}
                      <ReferenceArea y1={0.9} y2={1.0} fill="#22c55e" fillOpacity={0.10} />
                      <ReferenceArea y1={0.8} y2={0.9} fill="#eab308" fillOpacity={0.10} />
                      <ReferenceArea y1={0} y2={0.8} fill="#ef4444" fillOpacity={0.10} />

                      {/* Forecast Uncertainty Area - Shaded region for projection only */}
                      <ReferenceArea 
                        x1={analytics.forecast.forecastData[0]?.name} 
                        x2={analytics.forecast.forecastData[analytics.forecast.forecastData.length - 1]?.name}
                        fill="#94a3b8" 
                        fillOpacity={0.05}
                      />

                      {/* Subtle confidence ribbons: SPI/CPI mean ± std from baseline history */}
                      {confidenceBands?.spi && (
                        <ReferenceArea y1={confidenceBands.spi.lower} y2={confidenceBands.spi.upper} fill="#2563eb" fillOpacity={0.06} />
                      )}
                      {confidenceBands?.cpi && (
                        <ReferenceArea y1={confidenceBands.cpi.lower} y2={confidenceBands.cpi.upper} fill="#16a34a" fillOpacity={0.06} />
                      )}

                      {/* Reference Line at 1.0 - "On-Plan" */}
                      <ReferenceLine y={1.0} stroke="#6b7280" strokeDasharray="2 2" strokeWidth={1}>
                        <text x="95%" y={1.0} textAnchor="end" fontSize={11} fill="#6b7280" dy="-5">
                          On-Plan
                        </text>
                      </ReferenceLine>

                      {/* Ultra-light Grid Lines */}
                      <CartesianGrid strokeDasharray="1 1" stroke="#f3f4f6" strokeOpacity={0.8} />

                      {/* X-Axis: baseline date → projected finish date */}
                      <XAxis 
                        dataKey="name" 
                        fontSize={11}
                        tickLine={{ stroke: '#f3f4f6' }}
                        axisLine={{ stroke: '#e5e7eb' }}
                        angle={-45}
                        textAnchor="end"
                        height={60}
                      />

                      {/* Y-Axis: Projected Performance Index (dynamic upper bound to avoid clipping) */}
                      <YAxis 
                        domain={[0, (() => {
                          try {
                            const vals = analytics.forecast.forecastData.map((d: any) => Math.max(d.spi || 0, d.cpi || 0));
                            const dataMax = vals.length ? Math.max(...vals) : 1.0;
                            const bandMax = Math.max(
                              confidenceBands?.spi?.upper || 0,
                              confidenceBands?.cpi?.upper || 0
                            );
                            const maxVal = Math.max(1.0, dataMax, bandMax) + 0.05;
                            return Math.min(1.5, Number(maxVal.toFixed(2)));
                          } catch {
                            return 1.0;
                          }
                        })()]}
                        tickFormatter={(v) => (typeof v === 'number' ? v.toFixed(2) : String(v))}
                        fontSize={11}
                        tickLine={{ stroke: '#f3f4f6' }}
                        axisLine={{ stroke: '#e5e7eb' }}
                        label={{ 
                          value: 'Performance Index (SPI/CPI)', 
                          angle: -90, 
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: '12px', fill: '#374151' }
                        }}
                      />

                      {/* Forecast Tooltip */}
                      <Tooltip content={(props) => <ForecastTooltip {...props} impacts={analytics.forecast?.impacts} />} />

                      <Customized
                        component={
                          <SvgLegend
                            x={20}
                            y={-6}
                            gap={180}
                            items={[
                              { label: 'SPI Projection', color: '#2563eb', type: 'line', dashArray: '4 4' },
                              { label: 'CPI Projection', color: '#16a34a', type: 'line', dashArray: '6 4' },
                            ]}
                          />
                        }
                      />

                      {/* Visual divider line marking "history ends, projection begins" */}
                      <ReferenceLine 
                        x={analytics.forecast.forecastData[0]?.name} 
                        stroke="#94a3b8" 
                        strokeDasharray="3 3" 
                        strokeWidth={1}
                      />

                      {/* Zone Band Legend Key below Y-axis - enhanced contrast for projectors */}
                      <text x="5%" y="95%" fontSize={11} fill="#374151">
                        ≥0.90 = Good | 0.80-0.89 = Caution | &lt;0.80 = Risk
                      </text>

                      {/* SPI Projection Line - Dashed throughout (represents projections) */}
                      <Line 
                        type="monotone" 
                        dataKey="spi" 
                        stroke="#2563eb" 
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        name="SPI Projection"
                        dot={{ fill: '#2563eb', r: 3 }}
                        activeDot={{ r: 5, stroke: '#2563eb', strokeWidth: 2 }}
                      >
                        <LabelList
                          dataKey="spi"
                          content={(props: any) => {
                            const { index, value, x, y } = props || {};
                            if (
                              lastForecastIndex >= 0 &&
                              typeof index === 'number' &&
                              index === lastForecastIndex &&
                              typeof x === 'number' &&
                              typeof y === 'number' &&
                              typeof value === 'number'
                            ) {
                              return (
                                <text x={x + 8} y={y - 10} fill="#2563eb" fontSize={12} fontWeight="600">
                                  {value.toFixed(2)}
                                </text>
                              );
                            }
                            return null;
                          }}
                        />
                      </Line>

                      {/* CPI Projection Line - Dashed throughout (represents projections) */}
                      <Line 
                        type="monotone" 
                        dataKey="cpi" 
                        stroke="#16a34a" 
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        name="CPI Projection"
                        dot={{ fill: '#16a34a', r: 3 }}
                        activeDot={{ r: 5, stroke: '#16a34a', strokeWidth: 2 }}
                      >
                        <LabelList
                          dataKey="cpi"
                          content={(props: any) => {
                            const { index, value, x, y } = props || {};
                            if (
                              lastForecastIndex >= 0 &&
                              typeof index === 'number' &&
                              index === lastForecastIndex &&
                              typeof x === 'number' &&
                              typeof y === 'number' &&
                              typeof value === 'number'
                            ) {
                              return (
                                <text x={x + 8} y={y + 18} fill="#16a34a" fontSize={12} fontWeight="600">
                                  {value.toFixed(2)}
                                </text>
                              );
                            }
                            return null;
                          }}
                        />
                      </Line>
                    </RechartsLineChart>
                    </ResponsiveContainer>
                  </div>
                </ChartExportWrapper>
              )}

              {/* Plain-English explainer placed below the chart */}
              {(() => {
                if (!analytics?.projectedCompletion) return null;
                // Recompute budget impact from the selected EAC method for the summary line
                const AC = budgetForecast.AC;
                const EV = budgetForecast.EV;
                const BAC = budgetForecast.BAC;
                const spiT = toFiniteNumber(
                  computeSPI_t({ projectStart: new Date(currentProject.startDate), projectEnd: new Date(currentProject.endDate), BAC, EV }).SPI_t,
                  1
                );
                const eacSelected = (
                  eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi :
                  eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic :
                  Math.max(0, AC + ((BAC - EV) / Math.max(toFiniteNumber(earnedValueMetrics?.costPerformanceIndex, 1) * Math.max(spiT, 0.1), 0.1)))
                );
                const budgetImpact = Math.round(eacSelected - BAC);
                const budgetImpactPercent = Math.round((budgetImpact / Math.max(BAC, 1)) * 100);
                return (
                  <div className="mt-3 text-xs bg-blue-50 border border-blue-200 rounded p-3 text-blue-800 text-center">
                    <div>
                      Based on recent performance, expected finish ≈
                      {' '}<strong>{analytics.projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</strong>
                      {analytics.projectedCompletion.delayDays > 0 ? (
                        <> (+{analytics.projectedCompletion.delayDays} days)</>
                      ) : analytics.projectedCompletion.delayDays < 0 ? (
                        <> ({Math.abs(analytics.projectedCompletion.delayDays)} days earlier)</>
                      ) : (
                        <> (on time)</>
                      )}
                      {' '}• Budget impact ≈
                      {' '}<strong>{budgetImpact >= 0 ? `+$${Math.abs(budgetImpact/1000).toFixed(0)}k` : `-$${Math.abs(budgetImpact/1000).toFixed(0)}k`}</strong>
                      {' '}({budgetImpactPercent}% vs budget)
                    </div>
                  </div>
                );
              })()}

              {/* Move EAC/VAC charts into dedicated tab */}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Cost Projections tab with improved EAC/VAC charts */}
        <TabsContent value="cost-projections">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
              <CardHeader className="p-4">
                <CardTitle className="flex items-center gap-2 text-foreground">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  Cost Projections (EAC & VAC)
                </CardTitle>
                  <p className="text-sm text-gray-600 mt-1">PMI standard EAC analysis across snapshots (matches Budget Forecast card) - trend analysis of cost projections</p>
              </CardHeader>
              <CardContent className="p-4">
                {baselines.length >= 2 && analytics?.trendData ? (
                  <div className="grid grid-cols-1 gap-3">
                    {/* EAC vs Budget */}
                    <ChartExportWrapper
                      chartId="cost-projections-eac-chart"
                      title="EAC vs Budget"
                      subtitle={currentProject?.name ? `${currentProject.name} · Estimate at Completion trend` : 'Estimate at Completion trend'}
                      orientation="landscape"
                      className="relative h-96 rounded-md"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsLineChart
                          data={eacTrendData}
                          margin={{ top: 70, right: 120, left: 60, bottom: 72 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={11} angle={-25} textAnchor="end" height={40} />
                          <YAxis
                            domain={[0, 'dataMax + 50000']}
                            tickFormatter={(v) => `$${(v / 1_000_000).toFixed(1)}M`}
                            fontSize={11}
                            allowDecimals={false}
                            label={{ value: 'Cost ($, millions)', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fontSize: '11px', fill: '#374151' } }}
                          />
                          <Customized
                            component={
                              <SvgLegend
                                x={60}
                                y={-30}
                                gap={190}
                                items={[
                                  { label: 'Budget (BAC)', color: '#6b7280', type: 'line', dashArray: '4 2' },
                                  { label: 'Projected Cost (EAC)', color: '#10b981', type: 'line' },
                                ]}
                              />
                            }
                          />
                          <Tooltip
                            formatter={(value: any, name: any) => {
                              const label = typeof name === 'string'
                                ? (name.toUpperCase().includes('EAC') ? 'Projected Cost (EAC)'
                                  : name.toUpperCase().includes('BAC') ? 'Budget (BAC)'
                                  : name)
                                : String(name);
                              return [typeof value === 'number' ? formatCurrencyCompact(value as number) : String(value), label];
                            }}
                            labelFormatter={(l) => `Snapshot ${l}`}
                          />
                          <ReferenceLine
                            y={resolvedProjectBudget}
                            stroke="#6b7280"
                            strokeDasharray="4 2"
                            label={{ value: 'Budget (BAC)', position: 'right', fill: '#6b7280', fontSize: 12 }}
                          />
                          <ReferenceLine
                            y={budgetForecast.eac}
                            stroke="#0ea5e9"
                            strokeDasharray="2 2"
                            label={{ value: 'Projected Cost (EAC)', position: 'right', fill: '#0ea5e9', fontSize: 12 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="bac"
                            stroke="#6b7280"
                            strokeDasharray="4 2"
                            dot={{ r: 3, strokeWidth: 1, fill: '#fff' }}
                            name="Budget (BAC)"
                            isAnimationActive={false}
                          >
                            <LabelList
                              dataKey="bac"
                              content={(props: any) => {
                                const { index, value, x, y } = props || {};
                                if (
                                  typeof index === 'number' &&
                                  index === eacTrendData.length - 1 &&
                                  typeof value === 'number' &&
                                  typeof x === 'number' &&
                                  typeof y === 'number'
                                ) {
                                  return (
                                    <text
                                      x={x + 8}
                                      y={y - 10}
                                      fill="#4b5563"
                                      fontSize={12}
                                      fontWeight="600"
                                    >
                                      {formatCurrencyCompact(value)}
                                    </text>
                                  );
                                }
                                return null;
                              }}
                            />
                          </Line>
                          <Line
                            type="monotone"
                            dataKey="eac"
                            stroke="#10b981"
                            strokeWidth={2}
                            dot={{ r: 3, strokeWidth: 1, fill: '#10b981' }}
                            name="Projected Cost (EAC)"
                            isAnimationActive={false}
                          >
                            <LabelList
                              dataKey="eac"
                              content={(props: any) => {
                                const { index, value, x, y } = props || {};
                                if (
                                  typeof index === 'number' &&
                                  index === eacTrendData.length - 1 &&
                                  typeof value === 'number' &&
                                  typeof x === 'number' &&
                                  typeof y === 'number'
                                ) {
                                  return (
                                    <text
                                      x={x + 8}
                                      y={y + 18}
                                      fill="#047857"
                                      fontSize={12}
                                      fontWeight="600"
                                    >
                                      {formatCurrencyCompact(value)}
                                    </text>
                                  );
                                }
                                return null;
                              }}
                            />
                          </Line>
                        </RechartsLineChart>
                      </ResponsiveContainer>
                    </ChartExportWrapper>

                    {/* Over / Under Budget */}
                    <ChartExportWrapper
                      chartId="cost-projections-vac-chart"
                      title="Budget Variance (VAC)"
                      subtitle={currentProject?.name ? `${currentProject.name} · Over/under budget by snapshot` : 'Over/under budget by snapshot'}
                      orientation="landscape"
                      className="relative h-96 mt-2 rounded-md"
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsBarChart
                          data={vacTrendData}
                          margin={{ top: 70, right: 80, left: 60, bottom: 72 }}
                          barCategoryGap="25%"
                          barGap={2}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={11} angle={-25} textAnchor="end" height={40} />
                          <YAxis
                            domain={['dataMin - 50000', 'dataMax + 50000']}
                            tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                            fontSize={11}
                            allowDecimals={false}
                            label={{ value: 'Variance ($, thousands)', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fontSize: '11px', fill: '#374151' } }}
                          />
                          <Customized
                            component={
                              <SvgLegend
                                x={70}
                                y={-30}
                                gap={180}
                                items={[
                                  { label: 'Under Budget (VAC)', color: '#10b981', type: 'bar' },
                                  { label: 'Over Budget (VAC)', color: '#ef4444', type: 'bar' },
                                ]}
                              />
                            }
                          />
                          <Tooltip
                            formatter={(value: any, name: any) => {
                              const label = typeof name === 'string'
                                ? (name.toLowerCase().includes('under') ? 'Under Budget (VAC)'
                                  : name.toLowerCase().includes('over') ? 'Over Budget (VAC)'
                                  : name)
                                : String(name);
                              return [typeof value === 'number' ? formatCurrencyCompact(value as number) : String(value), label];
                            }}
                            labelFormatter={(l) => `Snapshot ${l}`}
                          />
                          <ReferenceLine y={0} stroke="#9ca3af" />
                          <Bar dataKey="vacPos" name="Under Budget (VAC)" fill="#10b981">
                            <LabelList
                              dataKey="vacPos"
                              content={(props: any) => {
                                const { value, x, y } = props || {};
                                if (typeof value === 'number' && value > 0 && typeof x === 'number' && typeof y === 'number') {
                                  return (
                                    <text
                                      x={x + 16}
                                      y={y - 10}
                                      fill="#047857"
                                      fontSize={11}
                                      fontWeight="600"
                                      textAnchor="start"
                                    >
                                      {formatCurrencyCompact(value)}
                                    </text>
                                  );
                                }
                                return null;
                              }}
                            />
                          </Bar>
                          <Bar dataKey="vacNeg" name="Over Budget (VAC)" fill="#ef4444">
                            <LabelList
                              dataKey="vacNeg"
                              content={(props: any) => {
                                const { value, x, y, height } = props || {};
                                if (typeof value === 'number' && value < 0 && typeof x === 'number' && typeof y === 'number') {
                                  const labelY = typeof height === 'number' ? y + height + 18 : y + 18;
                                  return (
                                    <text
                                      x={x + 16}
                                      y={labelY}
                                      fill="#b91c1c"
                                      fontSize={11}
                                      fontWeight="600"
                                      textAnchor="start"
                                    >
                                      {formatCurrencyCompact(value)}
                                    </text>
                                  );
                                }
                                return null;
                              }}
                            />
                          </Bar>
                        </RechartsBarChart>
                      </ResponsiveContainer>
                    </ChartExportWrapper>
                    {/* Consolidated notes for Cost Projections (single instance) */}
                    <div className="mt-1 mb-1 text-[11px] text-gray-600 text-center">
                      BAC = Budget at Completion • EAC = Estimate at Completion • VAC = Variance at Completion (Budget − EAC) • Budget Method: {eacMethod === 'cpi' ? 'CPI' : eacMethod === 'optimistic' ? 'Optimistic' : 'Time–Cost'}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-gray-600">Create at least 2 snapshots to view EAC/VAC charts.</div>
                )}
              </CardContent>
            </Card>
        </TabsContent>
      </Tabs>

      {/* Forecast Explanation Dialogs */}
      <Dialog open={forecastExplanationDialog === 'timeline'} onOpenChange={() => setForecastExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-blue-600" />
              Timeline Forecast - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <Tabs
              value={timelineDetailMethod}
              onValueChange={(value) => setTimelineDetailMethod(value as 'es' | 'spi')}
              className="space-y-4"
            >
              <TabsList className="grid w-full grid-cols-2 bg-blue-50 border border-blue-200 rounded-md">
                <TabsTrigger value="es" className="data-[state=active]:bg-white data-[state=active]:text-blue-700">
                  Earned Schedule (SPIᵗ)
                </TabsTrigger>
                <TabsTrigger value="spi" className="data-[state=active]:bg-white data-[state=active]:text-blue-700">
                  SPI-based
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {renderTimelineDetail(timelineDetailMethod)}

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-2 text-blue-900">General Playbook</h3>
              <p className="text-sm text-blue-800">{scheduleGuidance}</p>
              <p className="text-xs text-blue-700 mt-2">
                Tip: Switch between methods above to see how earned schedule vs. SPI assumptions impact the finish date.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={forecastExplanationDialog === 'budget'} onOpenChange={() => setForecastExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-600" />
              Budget Forecast - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <Tabs
              value={budgetDetailMethod}
              onValueChange={(value) => setBudgetDetailMethod(value as 'cpi' | 'optimistic' | 'timecost')}
              className="space-y-4"
            >
              <TabsList className="grid w-full grid-cols-3 bg-green-50 border border-green-200 rounded-md">
                <TabsTrigger value="cpi" className="data-[state=active]:bg-white data-[state=active]:text-green-700">
                  Default (CPI)
                </TabsTrigger>
                <TabsTrigger value="optimistic" className="data-[state=active]:bg-white data-[state=active]:text-green-700">
                  Optimistic
                </TabsTrigger>
                <TabsTrigger value="timecost" className="data-[state=active]:bg-white data-[state=active]:text-green-700">
                  Time–Cost
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {renderBudgetDetail(budgetDetailMethod)}

            <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-xs text-green-800">
              <strong>Tip:</strong> Compare methods to see how assumptions shift the EAC and required TCPI.
            </div>
          </div>
        </DialogContent>
      </Dialog>


      <Dialog open={forecastExplanationDialog === 'risk'} onOpenChange={() => setForecastExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Risk Forecast - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <section className={`rounded-lg border p-4 ${
              riskLevel.level === 'CRITICAL' ? 'bg-red-50 border-red-200' :
              riskLevel.level === 'HIGH' ? 'bg-orange-50 border-orange-200' :
              riskLevel.level === 'MEDIUM' ? 'bg-yellow-50 border-yellow-200' :
              'bg-green-50 border-green-200'
            }`}>
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h3 className={`text-lg font-semibold ${
                    riskLevel.level === 'CRITICAL' ? 'text-red-900' :
                    riskLevel.level === 'HIGH' ? 'text-orange-900' :
                    riskLevel.level === 'MEDIUM' ? 'text-yellow-900' :
                    'text-green-900'
                  }`}>
                    {riskLevel.level} Risk Outlook
                  </h3>
                  <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                    riskLevel.level === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                    riskLevel.level === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                    riskLevel.level === 'MEDIUM' ? 'bg-yellow-100 text-yellow-700' :
                    'bg-green-100 text-green-700'
                  }`}>
                    {riskLevel.level}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Success probability</p>
                    <p className={`text-sm font-semibold ${
                      performanceScore > 80 ? 'text-green-700' :
                      performanceScore > 60 ? 'text-orange-600' : 'text-red-600'
                    }`}>
                      {Math.round(performanceScore)}%
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Combined SPI/CPI index</p>
                  </div>
                  <div className="rounded-md border border-border/60 bg-background px-3 py-3">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Primary driver</p>
                    <p className="text-sm font-semibold text-foreground">
                      {riskLevel.factors && riskLevel.factors.length > 0 ? riskLevel.factors.join(', ') : 'Stable'}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Most influential indicators</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-background px-4 py-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">Risk Indicator Snapshot</h3>
              <div className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-2">
                <div className="space-y-1">
                  <div><span className="font-medium text-foreground">Schedule Risk (SPI):</span> {selected.spi.toFixed(2)}</div>
                  <div><span className="font-medium text-foreground">Cost Risk (CPI):</span> {selected.cpi.toFixed(2)}</div>
                  <div><span className="font-medium text-foreground">Success Index:</span> {((selected.spi + selected.cpi) / 2).toFixed(2)}</div>
                </div>
                <div className="space-y-1">
                  <div><span className="font-medium text-foreground">Critical Path Exposure:</span> {hasOverdueCritical ? 'High' : 'Controlled'}</div>
                  <div><span className="font-medium text-foreground">Urgency Level:</span> {riskLevel.level === 'CRITICAL' ? 'Immediate Action' : riskLevel.level === 'HIGH' ? 'Urgent' : riskLevel.level === 'MEDIUM' ? 'Monitor Closely' : 'Routine Monitoring'}</div>
                  <div><span className="font-medium text-foreground">Assessment Date:</span> {new Date().toLocaleDateString()}</div>
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-background px-4 py-4">
              <h3 className="text-sm font-semibold text-foreground mb-3">EVM Risk Bands</h3>
              <div className="grid gap-3 sm:grid-cols-2 text-xs text-muted-foreground">
                <div className="rounded-md border border-red-200 bg-red-50 px-3 py-3">
                  <p className="font-semibold text-red-700">SPI / CPI &lt; 0.80</p>
                  <p>Critical risk: immediate intervention required.</p>
                </div>
                <div className="rounded-md border border-orange-200 bg-orange-50 px-3 py-3">
                  <p className="font-semibold text-orange-600">SPI / CPI 0.80 - 0.90</p>
                  <p>High risk: prioritise mitigation and cost control.</p>
                </div>
                <div className="rounded-md border border-yellow-200 bg-yellow-50 px-3 py-3">
                  <p className="font-semibold text-yellow-600">SPI / CPI 0.90 - 0.95</p>
                  <p>Medium risk: maintain tight monitoring cadence.</p>
                </div>
                <div className="rounded-md border border-green-200 bg-green-50 px-3 py-3">
                  <p className="font-semibold text-green-600">SPI / CPI ≥ 0.95</p>
                  <p>Low risk: sustain current performance practices.</p>
                </div>
              </div>
            </section>

            <section className={`rounded-lg border px-4 py-3 ${
              riskLevel.level === 'CRITICAL' ? 'bg-red-50 border-red-200 text-red-800' :
              riskLevel.level === 'HIGH' ? 'bg-orange-50 border-orange-200 text-orange-800' :
              riskLevel.level === 'MEDIUM' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' :
              'bg-green-50 border-green-200 text-green-800'
            }`}>
              <p className="text-sm font-semibold">
                Strategic Recommendations
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {riskLevel.level === 'CRITICAL' ? (
                  <>
                    <li>Trigger executive risk response; fast-track recovery plan approval.</li>
                    <li>Escalate cost and schedule reviews to weekly cadence.</li>
                    <li>Secure contingency funding and capture a fresh checkpoint for high-risk milestones.</li>
                  </>
                ) : riskLevel.level === 'HIGH' ? (
                  <>
                    <li>Increase monitoring frequency; tighten budget and scope controls.</li>
                    <li>Address critical path slippage with targeted acceleration.</li>
                    <li>Engage suppliers/partners on risk mitigation commitments.</li>
                  </>
                ) : riskLevel.level === 'MEDIUM' ? (
                  <>
                    <li>Maintain weekly trend reviews; act on early warning signals.</li>
                    <li>Lock in contingency plans and validate resource coverage.</li>
                    <li>Document lessons learned to prevent escalation.</li>
                  </>
                ) : (
                  <>
                    <li>Keep current governance rhythm; highlight winning practices.</li>
                    <li>Monitor for scope/cost drift and maintain contingency posture.</li>
                    <li>Share positive trends with stakeholders to sustain momentum.</li>
                  </>
                )}
              </ul>
            </section>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
