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
import { 
  AlertTriangle, Target, Calendar, DollarSign, 
  Activity, LineChart, CheckCircle2,
  ArrowUp, ArrowDown, Minus, Loader2,
  Flag, X, BarChart3
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import InfoTooltip from '@/components/info-tooltip';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart, ReferenceLine, ReferenceArea, LabelList, BarChart as RechartsBarChart, Bar } from 'recharts';
import { getUnifiedRiskLevel } from '@/lib/risk';
import { computeSPI_t, computeTEAC } from '@/lib/forecasting';

interface Baseline {
  id: string;
  name: string;
  createdAt: string;
  scheduleVariance: number;
  costVariance: number;
  spi: number;
  cpi: number;
  progressPercent: number;
  totalBudget: number;
  isActive: boolean;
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

export function ConsolidatedCharts({ baselines, currentProject, earnedValueMetrics, tasks = [], onRefresh, onOpenWhatIf, onCardClick }: ConsolidatedChartsProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [activeTab, setActiveTab] = useState('cash-flow');
  const [isCreatingBaseline, setIsCreatingBaseline] = useState(false);
  // Forecast tab: EAC method selection
  const [eacMethod, setEacMethod] = useState<'cpi' | 'optimistic' | 'timecost' | 'replan'>('cpi');
  const [replanETC, setReplanETC] = useState<string>('');
  // Forecast tab: Schedule method selection (timeline)
  const [timelineMethod, setTimelineMethod] = useState<'es' | 'spi'>('es');

  // Reports-only contextual banners to avoid misleading zeros
  const now = new Date();
  const projectStart = new Date(currentProject?.startDate || now);
  const hasStarted = now >= projectStart;
  const ev = earnedValueMetrics?.earnedValue || 0;
  const ac = earnedValueMetrics?.actualCost || 0;
  const overallProgress = useMemo(() => {
    const BAC = currentProject?.totalBudget || 0;
    if (BAC > 0 && ev >= 0) return (ev / BAC) * 100;
    return currentProject?.progressPercent || 0;
  }, [currentProject?.totalBudget, currentProject?.progressPercent, ev]);
  const noDataYet = hasStarted && ev === 0 && ac === 0 && Math.round(overallProgress) === 0;
  const insufficientBaselines = (baselines?.length || 0) < 2;
  const [forecastExplanationDialog, setForecastExplanationDialog] = useState<'timeline' | 'budget' | 'risk' | null>(null);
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
  // Compact currency for charts ($6.06M, $484k)
  const formatCurrencyCompact = (value: number): string => {
    if (value === null || value === undefined || !isFinite(value)) return '$0';
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}$${Math.round(abs / 1000)}k`;
    return `${sign}$${Math.round(abs)}`;
  };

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

  // Helper functions for baseline analytics
  const calculateProjectedCompletion = (baseline: Baseline, project: CurrentProject) => {
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const BAC = project.totalBudget || 0;
    const EV = earnedValueMetrics?.earnedValue ?? (baseline.progressPercent ? (baseline.progressPercent / 100) * BAC : 0);
    if (timelineMethod === 'es') {
      const { PD, TEAC_days, projectedEnd, delayDays } = computeTEAC({ projectStart, projectEnd, BAC, EV });
      return {
        originalEnd: projectEnd,
        projectedEnd,
        delayDays,
        spi: earnedValueMetrics?.schedulePerformanceIndex || baseline.spi || 1.0,
        originalDuration: Math.round(PD),
        projectedDuration: Math.round(TEAC_days)
      };
    } else {
      const PD = Math.max(1, (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
      const currentSPI = earnedValueMetrics?.schedulePerformanceIndex || baseline.spi || 1.0;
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
    const spi = earnedValueMetrics?.schedulePerformanceIndex || baseline.spi || 1.0;
    const cpi = earnedValueMetrics?.costPerformanceIndex || baseline.cpi || 1.0;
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
    const CPI = cpiInput || 1.0;
    const eacCPI = AC + ((BAC - EV) / Math.max(CPI, 0.1));
    const useTimeCost = typeof schedulePI === 'number' && Math.abs((schedulePI || 1) - 1) > 0.1 && typeof spiTime === 'number' && (spiTime || 0) > 0;
    const eacTS = (CPI > 0 && (spiTime || 0) > 0) ? AC + ((BAC - EV) / (CPI * (spiTime as number))) : eacCPI;
    const eac = useTimeCost ? eacTS : eacCPI;
    return { eac, useTimeCost };
  };

  // Create new baseline function
  const createBaseline = async () => {
    if (!currentProject) {
      toast({
        title: "Error",
        description: "No project data available to create baseline",
        variant: "destructive",
      });
      return;
    }

    setIsCreatingBaseline(true);
    try {
      const baselineName = `Baseline ${new Date().toLocaleDateString()}`;

      const response = await fetch('/api/baselines/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: currentProject.id,
          name: baselineName,
          project: currentProject
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        toast({
          title: "Baseline Created",
          description: `Successfully created "${baselineName}"`,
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
        throw new Error(result.error || 'Failed to create baseline');
      }
    } catch (error) {
      toast({
        title: "Creation Failed",
        description: error instanceof Error ? error.message : "Failed to create baseline",
        variant: "destructive",
      });
    } finally {
      setIsCreatingBaseline(false);
    }
  };

  // Historical Performance Tooltip - Exact format: "Jul 31 SPI 0.38 (↓ 0.12 from Jul 01)"
  const HistoricalTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const currentIndex = trendData.findIndex(d => d.name === label);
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

    let trendData = (trendSource || []).map((baseline: any) => {
      const baselineDate = new Date(baseline.createdAt);
      const formattedDate = baselineDate.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      });

      return {
        name: formattedDate, // Use formatted date as display name
        rawDate: baseline.createdAt || baseline.date,
        spi: baseline.spi || 1.0,
        cpi: baseline.cpi || 1.0,
        progress: baseline.progressPercent || 0,
        scheduleVariance: baseline.scheduleVariance || 0,
        costVariance: (baseline.costVariance || 0) / 1000,
        isHistorical: true
      };
    });

    // Real baseline data only - no mock fallbacks

    // FORECAST DATA - Predictive projections (windshield)
    const generateForecastData = () => {
      if (trendData.length === 0 || !currentProject) return { forecastData: [], impacts: null };

      const lastBaseline = trendData.length > 0 ? trendData[trendData.length - 1] : null;
      if (!lastBaseline) return { forecastData: [], impacts: null };
      const currentSPI = lastBaseline.spi || 1;
      const currentCPI = lastBaseline.cpi || 1;

      // Schedule projection via selected method
      const projectStart = new Date(currentProject.startDate);
      const originalEnd = new Date(currentProject.endDate);
      const BAC = currentProject.totalBudget || 0;
      const liveEV = (earnedValueMetrics?.earnedValue ?? null) as number | null;
      const inferredEV = ((lastBaseline.progress || 0) / 100) * BAC;
      const EV = (typeof liveEV === 'number' ? liveEV : inferredEV);
      let projectedEnd: Date;
      let delayDays: number;
      const originalDuration = (originalEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
      if (timelineMethod === 'es') {
        const { TEAC_days, projectedEnd: pe, delayDays: dd } = computeTEAC({ projectStart, projectEnd: originalEnd, BAC, EV });
        projectedEnd = pe;
        delayDays = dd;
      } else {
        const PD = Math.max(1, (originalEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
        const currentSPISel = (earnedValueMetrics?.schedulePerformanceIndex ?? currentSPI) || 1.0;
        const adjustedDuration = PD / Math.max(currentSPISel, 0.1);
        projectedEnd = new Date(projectStart.getTime() + adjustedDuration * 24 * 60 * 60 * 1000);
        delayDays = Math.round(adjustedDuration - PD);
      }

      // Budget impact based on selected EAC method (unified with Budget card)
      const AC_live = (earnedValueMetrics?.actualCost ?? null) as number | null;
      // Fallback AC from CV if needed: CV = EV - AC => AC = EV - CV
      const CVk = (lastBaseline.costVariance || 0); // in thousands per trendData mapping
      const AC_inferred = EV - (CVk * 1000);
      const AC = typeof AC_live === 'number' ? AC_live : AC_inferred;
      const CPI = (earnedValueMetrics?.costPerformanceIndex ?? currentCPI) || 1.0;
      const { SPI_t } = computeSPI_t({ projectStart, projectEnd: originalEnd, BAC, EV });

      // Match card logic for EAC selection
      const eacSelected = (
        eacMethod === 'cpi' ? Math.max(0, AC + ((BAC - EV) / Math.max(CPI, 0.1))) :
        eacMethod === 'optimistic' ? Math.max(0, AC + (BAC - EV)) :
        eacMethod === 'timecost' ? Math.max(0, AC + ((BAC - EV) / Math.max((CPI || 0) * (SPI_t || 0.1), 0.1))) :
        // Re-plan (AC + ETC). If ETC is blank, treat as 0 to align with card behavior.
        Math.max(0, AC + (parseFloat(replanETC || '0') || 0))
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
    const latestSPI = selected.spi || 1.0;
    const latestCPI = selected.cpi || 1.0;
    const projectedCompletion = calculateProjectedCompletion(selected, currentProject);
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

    const spiBand = getBand(trendData.map(d => d.spi));
    const cpiBand = getBand(trendData.map(d => d.cpi));

    return {
      selected,
      trendData,
      forecast,
      projectedCompletion,
      riskLevel,
      performanceScore: (latestSPI + latestCPI) / 2 * 100,
      confidenceBands: { spi: spiBand, cpi: cpiBand }
    };
  }, [baselinesKey, selectedBaseline, currentProject, earnedValueMetrics, timelineMethod, eacMethod, replanETC, serverTrends]);

  // Unified budget forecast numbers used across cards/badges
  const budgetForecast = useMemo(() => {
    const AC = earnedValueMetrics?.actualCost || 0;
    const EV = earnedValueMetrics?.earnedValue || 0;
    const BAC = currentProject?.totalBudget || 0;
    const CPI = (earnedValueMetrics?.costPerformanceIndex ?? analytics?.selected?.cpi ?? 1);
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
    // Re-plan is AC + new ETC; compute on demand using entered value where applicable
    const eacOptions = {
      cpi: eacCPI,
      optimistic: eacOptimistic,
      timecost: eacTimeCost,
      replanDefault: eacOptimistic, // baseline if no ETC provided
    } as const;
    // Keep legacy single eac for existing callers (default CPI)
    const eac = eacCPI;
    const vac = BAC - eac;
    const costEfficiency = (earnedValueMetrics?.costPerformanceIndex ?? analytics?.selected?.cpi ?? 1);
    // TCPI helpers (note: protect against divide-by-zero)
    const tcpiToBAC = (BAC - EV) / Math.max(BAC - AC, 1);
    const tcpiToEAC = (targetEAC: number) => (BAC - EV) / Math.max(targetEAC - AC, 1);
    return { eac, vac, costEfficiency, eacOptions, AC, EV, BAC, tcpiToBAC, tcpiToEAC };
  }, [earnedValueMetrics, currentProject, analytics?.selected]);

  if (!analytics) {
    return (
      <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <CardContent className="p-8 text-center">
          <Target className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Performance Data</h3>
          <p className="text-gray-600 mb-6">Create baselines to enable advanced performance analytics</p>
          <Button 
            onClick={createBaseline} 
            disabled={isCreatingBaseline}
            className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
            style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
          >
            {isCreatingBaseline ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              'Create Baseline'
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { selected, trendData, projectedCompletion, riskLevel, performanceScore } = analytics;
  const timelineSummary = useMemo(() => {
    if (!projectedCompletion) return null;
    const delayDays = projectedCompletion.delayDays;
    const originalEndLabel = projectedCompletion.originalEnd.toLocaleDateString();
    const projectedEndLabel = projectedCompletion.projectedEnd.toLocaleDateString();
    const projectedFinishShort = projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
    const scheduleLabel = delayDays > 0
      ? `+${delayDays} days delay`
      : delayDays < 0
        ? `${Math.abs(delayDays)} days ahead`
        : 'On schedule';
    const completionBadge = delayDays > 0 ? `+${delayDays} days` : delayDays < 0 ? `${delayDays} days` : 'On Time';
    const finishingMonth = projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'long' });
    const finishingYear = projectedCompletion.projectedEnd.getFullYear();
    const finishingQuarter = Math.floor(projectedCompletion.projectedEnd.getMonth() / 3) + 1;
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
    };
  }, [projectedCompletion]);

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
    const directionImproving = (selected.spi + selected.cpi) > ((first?.spi || 1) + (first?.cpi || 1));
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
    let phase = 'Execution';
    if (snap < start) {
      phase = evPct < 5 ? 'Initiation' : 'Planning';
    } else if (snap > end) {
      phase = 'Closure';
    } else if (evPct >= 95) {
      phase = 'Closure';
    } else if (evPct >= 75) {
      phase = 'Monitoring';
    }
    const descriptor = snap < start ? 'Pre‑start' : snap > end ? 'Post‑end' : 'In delivery';
    return { phase, descriptor, evPct };
  }, [selected?.createdAt, selected?.progressPercent, currentProject.startDate, currentProject.endDate]);

  const currentPhaseInfo = useMemo(() => {
    const start = new Date(currentProject.startDate);
    const end = new Date(currentProject.endDate);
    const now = new Date();
    const pct = Math.max(0, Math.min(100, Math.round(overallProgress)));
    let phase = 'Execution';
    if (now < start) {
      phase = pct < 5 ? 'Initiation' : 'Planning';
    } else if (now > end) {
      phase = 'Closure';
    } else if (pct >= 95) {
      phase = 'Closure';
    } else if (pct >= 75) {
      phase = 'Monitoring';
    }
    const phaseColor = phase === 'Initiation' ? 'text-slate-700' : phase === 'Planning' ? 'text-blue-700' : phase === 'Execution' ? 'text-purple-700' : phase === 'Monitoring' ? 'text-amber-700' : 'text-emerald-700';
    const bgColor = phase === 'Initiation' ? 'bg-slate-50' : phase === 'Planning' ? 'bg-blue-50' : phase === 'Execution' ? 'bg-purple-50' : phase === 'Monitoring' ? 'bg-amber-50' : 'bg-emerald-50';
    const descriptor = now < start ? 'Pre‑start' : now > end ? 'Post‑end' : 'In delivery';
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
      eacMethod === 'timecost' ? budgetForecast.eacOptions.timecost :
      AC + (parseFloat(replanETC || '0') || 0)
    );
    const vacSel = BAC - selectedEac;
    const badgeLabel = vacSel >= 0 ? `${Math.round(vacSel / 1000)}k under` : `${Math.round(Math.abs(vacSel) / 1000)}k over`;
    const methodLabel = (
      eacMethod === 'cpi' ? 'Default (CPI)' :
      eacMethod === 'optimistic' ? 'Optimistic (on budget)' :
      eacMethod === 'timecost' ? 'Time–Cost (CPI×SPIᵗ)' :
      'Re‑plan (AC + ETC)'
    );
    return {
      AC,
      EV,
      BAC,
      selectedEac,
      vacSel,
      badgeLabel,
      methodLabel,
      tcpiToBAC: budgetForecast.tcpiToBAC,
      tcpiToSelected: budgetForecast.tcpiToEAC(selectedEac),
    };
  }, [budgetForecast, eacMethod, replanETC]);

  const scheduleEfficiency = useMemo(() => {
    if (timelineMethod === 'es') {
      const projectStart = new Date(currentProject.startDate);
      const projectEnd = new Date(currentProject.endDate);
      const BAC = currentProject.totalBudget || 0;
      const EV = earnedValueMetrics?.earnedValue || 0;
      const { SPI_t } = computeSPI_t({ projectStart, projectEnd, BAC, EV });
      const percent = SPI_t > 0 ? `${(SPI_t * 100).toFixed(0)}%` : 'N/A';
      const color = SPI_t >= 0.95 ? 'text-green-600' : SPI_t >= 0.8 ? 'text-orange-600' : 'text-red-600';
      return { percent, color };
    }
    const spi = earnedValueMetrics?.schedulePerformanceIndex ?? selected?.spi ?? 0;
    const percent = `${(spi * 100).toFixed(0)}%`;
    const color = spi >= 0.95 ? 'text-green-600' : spi >= 0.8 ? 'text-orange-600' : 'text-red-600';
    return { percent, color };
  }, [timelineMethod, currentProject.startDate, currentProject.endDate, currentProject.totalBudget, earnedValueMetrics?.earnedValue, earnedValueMetrics?.schedulePerformanceIndex, selected?.spi]);

  const runwayLabel = useMemo(() => {
    const BAC = currentProject.totalBudget || 0;
    const AC = earnedValueMetrics?.actualCost || 0;
    const remaining = Math.max(0, BAC - AC);
    const start = new Date(currentProject.startDate);
    const monthsElapsed = Math.max(1, (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    const burn = monthsElapsed > 0 ? AC / monthsElapsed : 0;
    if (remaining <= 0) return 'Exceeded — tighten controls';
    if (burn <= 0) return 'N/A';
    return `${(remaining / burn).toFixed(1)} months`;
  }, [currentProject.startDate, currentProject.totalBudget, earnedValueMetrics?.actualCost]);

  const liveSPI = (earnedValueMetrics?.schedulePerformanceIndex ?? selected.spi) as number;
  const liveCPI = (earnedValueMetrics?.costPerformanceIndex ?? selected.cpi) as number;

  const scheduleGuidance = useMemo(() => {
    const delay = timelineSummary?.delayDays || 0;
    if (delay > 30) return 'Avoid delays beyond 30 days';
    if (liveSPI < 0.9) return 'Prevent schedule slippage (SPI < 0.90)';
    return 'Maintain on‑plan schedule';
  }, [timelineSummary?.delayDays, liveSPI]);

  const budgetForecastMessage = useMemo(() => {
    const overrun = budgetSummary.vacSel < 0;
    const absolute = Math.abs(budgetSummary.vacSel);
    const severity = (absolute / Math.max(1, currentProject.totalBudget || 1)) > 0.05;
    const narrative = overrun
      ? (severity ? 'Significant overrun likely — tighten controls and re-baseline if needed.' : 'Overrun likely — increase cost controls and review scope.')
      : 'Underrun likely — maintain efficiencies and consider reinvestment.';
    const shortfall = overrun ? `You'll need an extra ${Math.round(absolute / 1000)}k—consider a scope review or contingency draw.` : null;
    return { overrun, narrative, shortfall };
  }, [budgetSummary.vacSel, currentProject.totalBudget]);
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
        <p className="text-sm text-gray-600 mt-1">How SPI &amp; CPI have moved between saved baselines—purely historical data</p>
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
        <div className="h-80" id={containerId}>
          {trendData && trendData.length >= 2 ? (
            <ResponsiveContainer width="100%" height="100%">
              <RechartsLineChart data={trendData.length > 600 ? downsampleLTTB(trendData, 'rawDate' as any, 'spi' as any, 600) : trendData} margin={{ top: 25, right: 35, left: 25, bottom: 25 }}>
                <ReferenceArea y1={0.9} y2={1.0} fill="#22c55e" fillOpacity={0.10} />
                <ReferenceArea y1={0.8} y2={0.9} fill="#eab308" fillOpacity={0.10} />
                <ReferenceArea y1={0} y2={0.8} fill="#ef4444" fillOpacity={0.10} />

                <ReferenceLine y={1.0} stroke="#6b7280" strokeDasharray="2 2" strokeWidth={1}>
                  <text x="95%" y={1.0} textAnchor="end" fontSize={10} fill="#6b7280" dy="-5">
                    On-Plan
                  </text>
                </ReferenceLine>

                <CartesianGrid strokeDasharray="1 1" stroke="#f3f4f6" strokeOpacity={0.8} />

                <XAxis
                  dataKey="name"
                  fontSize={10}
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
                  fontSize={10}
                  tickLine={{ stroke: '#f3f4f6' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  label={{
                    value: 'Performance Index (SPI/CPI)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: '11px', fill: '#374151' }
                  }}
                />

                <text x="5%" y="95%" fontSize={10} fill="#374151">
                  ≥0.90 = Good | 0.80-0.89 = Caution | &lt;0.80 = Risk
                </text>

                <Tooltip content={<HistoricalTooltip />} />

                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="line"
                  wrapperStyle={{ fontSize: '0.875rem', fontWeight: '500', paddingBottom: '5px' }}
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
              <p className="text-gray-500 text-lg font-medium">Trend data coming as soon as we hit two milestones</p>
              <p className="text-gray-400 text-sm mt-2">Create additional baselines to see performance trends over time</p>
            </div>
          )}
        </div>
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
        {insufficientBaselines && (
          <div className="border border-amber-200 bg-amber-50 text-amber-800 text-sm rounded px-3 py-2">
            Forecasts require ≥2 baselines; create another baseline snapshot to enable forecasting.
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
                <div id="cash-flow-forecast-chart">
                  <CashFlowForecast 
                    tasks={tasks || []} 
                    projectStartDate={currentProject?.startDate || new Date()} 
                    projectEndDate={currentProject?.endDate || new Date()} 
                    projectBudget={parseFloat(currentProject?.totalBudget || '0')} 
                    aggregatedMonthly={serverCashFlow as any}
                    earnedValueMetrics={earnedValueMetrics as any}
                  />
                </div>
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
                  Baseline Comparison
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="flex items-center gap-4 mb-6">
                  <Select value={selectedBaseline} onValueChange={setSelectedBaseline}>
                    <SelectTrigger className="w-[250px] bg-white border border-gray-300">
                      <SelectValue placeholder="Select baseline" />
                    </SelectTrigger>
                    <SelectContent>
                      {baselines.map(baseline => (
                        <SelectItem key={baseline.id} value={baseline.id}>
                          {baseline.name} - {new Date(baseline.createdAt).toLocaleDateString()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button 
                    onClick={createBaseline}
                    disabled={isCreatingBaseline}
                    className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
                    style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
                  >
                    {isCreatingBaseline ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      'New Baseline'
                    )}
                  </Button>
                </div>
              {/* Baseline Analysis Summary */}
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
                            <span className="text-gray-600">Baseline Count:</span>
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
                          Create more baselines to see performance trends
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Baseline Comparison Summary */}
              <Card className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Target className="h-5 w-5 text-blue-600" />
                    <h4 className="font-semibold text-gray-900">Baseline Snapshot Details</h4>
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
                        Baseline Phase
                        <InfoTooltip
                          content={<div className="text-xs">Determined from snapshot date vs. project dates and EV% at that snapshot.</div>}
                        />
                      </div>
                      {baselineSnapshotPhase && (
                        <>
                          <div className="text-lg font-bold text-blue-600">{baselineSnapshotPhase.phase}</div>
                          <div className="text-xs text-gray-500">Snapshot {baselineSnapshotPhase.evPct}% • {baselineSnapshotPhase.descriptor}</div>
                        </>
                      )}
                    </div>

                    <div className="text-center p-3 bg-green-50 rounded">
                      <div className="text-sm text-gray-600">Baseline Status</div>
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
                        <div className="text-sm text-gray-600">No baseline selected</div>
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
                        eacMethod === 'timecost' ? 'Time–Cost (AC + (BAC − EV) ÷ (CPI × SPIᵗ))' :
                        'Re‑plan (AC + ETC)'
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
                    eacMethod === 'cpi' ? 'CPI' : eacMethod === 'optimistic' ? 'Optimistic' : eacMethod === 'timecost' ? 'Time–Cost' : 'Re‑plan'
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
                        <SelectItem value="replan">Re‑plan (AC + ETC)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">Note: Projection starts from selected baseline ({analytics?.selected?.name}) and assumes trend slope continues</p>
            </CardHeader>
            <CardContent className="p-4" id="performance-intelligence-forecasting-chart">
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
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-blue-600" />
                      Timeline Forecast
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 ml-auto">
                        {timelineSummary ? timelineSummary.completionBadge : 'On Time'}
                      </Badge>
                      {/* Method selector is placed above the cards; keep header clean */}
                    </h4>
                        {/* Outside summary content */}
                        <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="text-blue-700 text-sm font-medium">Projected Finish:</span>
                        <div className="text-right">
                          <div className="font-bold text-gray-900">
                            {timelineSummary?.projectedFinishShort || (projectedCompletion?.projectedEnd ? projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }) : 'N/A')}
                          </div>
                          <div className="text-xs text-gray-500 font-normal">
                            Total project duration forecast
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-start">
                       <span className="text-blue-700 text-sm">Schedule Variance at Completion (days):</span>
                        <div className="text-right">
                          <div className={`font-bold ${
                            (projectedCompletion?.delayDays ?? 0) > 0 ? 'text-red-600' : 
                            (projectedCompletion?.delayDays ?? 0) < 0 ? 'text-green-600' : 'text-blue-600'
                          }`}>
                            {(projectedCompletion?.delayDays ?? 0) > 0 ? '+' : ''}{projectedCompletion?.delayDays ?? 0} days
                          </div>
                          <div className="text-xs text-gray-500 font-normal">
                            vs {projectedCompletion?.originalEnd ? projectedCompletion.originalEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' }) : 'N/A'} baseline
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">
                          {timelineMethod === 'es' ? 'Schedule Efficiency (SPIᵗ):' : 'Schedule Efficiency (SPI):'}
                        </span>
                        <div className={`font-bold text-right ${scheduleEfficiency.color}`}>
                          {scheduleEfficiency.percent}
                        </div>
                      </div>
                          <div className="bg-blue-50 p-2 rounded text-xs text-blue-800">
                            <strong>Forecast:</strong> {liveSPI < 0.8 ? 
                              'Urgent — significant schedule delay expected. Take action now.' : 
                              liveSPI < 0.95 ? 
                              'Warning — schedule is slipping. Monitor closely.' :
                              'On track — schedule looks good.'
                            }
                            <div className="mt-1 text-xs text-blue-700 opacity-80">
                              {timelineMethod === 'es'
                                ? 'Method: Earned Schedule (SPIᵗ) — infers time from EV vs. planned curve.'
                                : 'Method: SPI-based — projects finish using current SPI over remaining duration.'}
                            </div>
                          </div>
                      {/* Click card to view the full method explanation and breakdown */}

                      <div className="text-xs text-blue-700 mt-1">
                        {scheduleGuidance}
                      </div>
                      <div className="text-xs text-gray-700 border-t pt-2 mt-2">
                        {timelineSummary?.insight}
                      </div>
                        </div>
                  </CardContent>
                </Card>
                ) : (
                  <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
                    <CardContent className="p-4">
                      <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-blue-600" />
                        Timeline Forecast
                        <Badge variant="outline" className="text-xs ml-auto">Requires baselines</Badge>
                      </h4>
                      <p className="text-sm text-gray-600">
                        Create at least 2 baselines to unlock timeline forecasting.
                      </p>
                    </CardContent>
                  </Card>
                )}

                {/* Budget Forecasting - Dynamic based on selected baseline */}
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-green-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setForecastExplanationDialog('budget')}
                >
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-green-600" />
                      Budget Forecast
                      <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 ml-auto">
                        {budgetSummary.badgeLabel}
                      </Badge>
                    </h4>
                    {/* Budget Performance Overview */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Estimate at Completion (EAC):</span>
                        <div className="text-right">
                          <div className="font-bold text-lg">${Math.round(budgetSummary.selectedEac).toLocaleString()}</div>
                          <div className={`text-xs ${budgetSummary.vacSel >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {budgetSummary.vacSel >= 0 ? `${Math.round(budgetSummary.vacSel / 1000)}k under` : `${Math.round(Math.abs(budgetSummary.vacSel) / 1000)}k over`}
                          </div>
                        </div>
                      </div>

                      <div className="p-2 bg-green-50 border border-green-200 rounded">
                        <div className="text-[11px] text-green-800">
                          <div className="font-semibold mb-1">Method: {budgetSummary.methodLabel}</div>
                          {eacMethod === 'cpi' && (
                            <>
                              <div className="mb-1">Why: Most-used PMI method; projects current cost efficiency forward.</div>
                              <div>Factors: AC (spent), EV (earned), BAC (budget), CPI (cost efficiency). Formula: AC + (BAC − EV) ÷ CPI.</div>
                            </>
                          )}
                          {eacMethod === 'optimistic' && (
                            <>
                              <div className="mb-1">Why: Stakeholder optimistic plan; assumes remaining work follows the original budget.</div>
                              <div>Factors: AC, EV, BAC. Formula: AC + (BAC − EV).</div>
                            </>
                          )}
                          {eacMethod === 'timecost' && (
                            <>
                              <div className="mb-1">Why: When schedule delays influence cost burn; couples cost and schedule efficiency.</div>
                              <div>Factors: AC, EV, BAC, CPI, SPIᵗ. Formula: AC + (BAC − EV) ÷ (CPI × SPIᵗ).</div>
                            </>
                          )}
                          {eacMethod === 'replan' && (
                            <>
                              <div className="mb-1">Why: Rebaseline remaining work with a fresh Estimate to Complete (ETC).</div>
                              <div>Factors: AC, ETC. Formula: AC + ETC.</div>
                            </>
                          )}
                        </div>
                      </div>

                      {eacMethod === 'replan' && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-600">ETC (remaining):</span>
                          <input
                            value={replanETC}
                            onChange={(e) => setReplanETC(e.target.value)}
                            placeholder="e.g., 250000"
                            className="h-7 w-36 text-xs border rounded px-2"
                            inputMode="numeric"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-gray-50 border border-gray-200 rounded p-2">
                          <div className="text-gray-600">TCPI to hit BAC</div>
                          <div className="font-bold text-gray-900">{budgetSummary.tcpiToBAC.toFixed(2)}</div>
                          <div className="text-[10px] text-gray-500">(BAC − EV) ÷ (BAC − AC)</div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded p-2">
                          <div className="text-gray-600">TCPI to hit EAC</div>
                          <div className="font-bold text-gray-900">{budgetSummary.tcpiToSelected.toFixed(2)}</div>
                          <div className="text-[10px] text-gray-500">(BAC − EV) ÷ (EAC − AC)</div>
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 border-t pt-2">
                        {budgetSummary.vacSel >= 0 ? (
                          <>
                            Under budget by <strong>${Math.round(budgetSummary.vacSel).toLocaleString()}</strong>. Maintain CPI ≥ 1.00 to protect contingency.
                          </>
                        ) : (
                          <>
                            Over budget by <strong>${Math.round(Math.abs(budgetSummary.vacSel)).toLocaleString()}</strong>. Raise CPI to {budgetSummary.tcpiToSelected.toFixed(2)} to recover.
                          </>
                        )}
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Cost Performance Index:</span>
                        <div className="text-right">
                          <div className="font-bold text-lg">
                            {(earnedValueMetrics?.costPerformanceIndex || selected.cpi).toFixed(2)}
                          </div>
                          <div className={`text-xs ${
                            (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.95 ? 'text-green-600' : 
                            (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.8 ? 'text-orange-600' : 'text-red-600'
                          }`}>
                            {(earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.95 ? 'Good' : 
                             (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.8 ? 'Warning' : 'Critical'}
                          </div>
                        </div>
                      </div>

                      {/* Key outcome numbers shown outside the dialog */}
                      {(() => {
                        const AC = budgetForecast.AC; const EV = budgetForecast.EV; const BAC = budgetForecast.BAC;
                        const eacSel = (eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi : eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic : eacMethod === 'timecost' ? budgetForecast.eacOptions.timecost : AC + (parseFloat(replanETC || '0') || 0));
                        const vacSel = BAC - eacSel;
                        return (
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-gray-600">Budget Variance at Completion:</span>
                            <div className="text-right">
                              <div className={`font-bold ${vacSel >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {`${vacSel >= 0 ? '' : '-'}$${Math.round(Math.abs(vacSel)/1000)}k`}
                              </div>
                              <div className="text-xs text-gray-500">vs ${formatCurrencyWhole(currentProject.totalBudget)} budget</div>
                            </div>
                          </div>
                        );
                      })()}

                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Cost Efficiency:</span>
                        <span className={`font-bold ${budgetForecast.costEfficiency >= 0.95 ? 'text-green-600' : budgetForecast.costEfficiency >= 0.8 ? 'text-orange-600' : 'text-red-600'}`}>
                          {Math.round(budgetForecast.costEfficiency * 100)}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">Runway:</span>
                        <span className="font-medium">{runwayLabel}</span>
                      </div>

                      <div className={`mt-2 p-2 rounded text-xs ${budgetForecastMessage.overrun ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
                        <strong>Forecast:</strong> {budgetForecastMessage.narrative}
                      </div>
                      {budgetForecastMessage.shortfall && (
                        <div className="text-xs text-gray-600 mt-2">
                          {budgetForecastMessage.shortfall}
                        </div>
                      )}

                      <div className="text-xs text-blue-600 mt-2">
                        Click for detailed analysis →
                      </div>
                    </div>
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
                                eacMethod === 'timecost' ? budgetForecast.eacOptions.timecost :
                                AC + (parseFloat(replanETC || '0') || 0)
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
                        <Badge variant="outline" className="text-xs ml-auto">Requires baselines</Badge>
                      </h4>
                      <p className="text-sm text-gray-600">
                        Create at least 2 baselines to unlock risk forecasting.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Forecast Chart */}
              {analytics?.forecast?.forecastData && analytics.forecast.forecastData.length > 0 && (
                <div className="h-80" id="performance-intelligence-forecasting-trajectory-chart">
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
                      {analytics.confidenceBands?.spi && (
                        <ReferenceArea y1={analytics.confidenceBands.spi.lower} y2={analytics.confidenceBands.spi.upper} fill="#2563eb" fillOpacity={0.06} />
                      )}
                      {analytics.confidenceBands?.cpi && (
                        <ReferenceArea y1={analytics.confidenceBands.cpi.lower} y2={analytics.confidenceBands.cpi.upper} fill="#16a34a" fillOpacity={0.06} />
                      )}

                      {/* Reference Line at 1.0 - "On-Plan" */}
                      <ReferenceLine y={1.0} stroke="#6b7280" strokeDasharray="2 2" strokeWidth={1}>
                        <text x="95%" y={1.0} textAnchor="end" fontSize={10} fill="#6b7280" dy="-5">
                          On-Plan
                        </text>
                      </ReferenceLine>

                      {/* Ultra-light Grid Lines */}
                      <CartesianGrid strokeDasharray="1 1" stroke="#f3f4f6" strokeOpacity={0.8} />

                      {/* X-Axis: baseline date → projected finish date */}
                      <XAxis 
                        dataKey="name" 
                        fontSize={10}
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
                              analytics.confidenceBands?.spi?.upper || 0,
                              analytics.confidenceBands?.cpi?.upper || 0
                            );
                            const maxVal = Math.max(1.0, dataMax, bandMax) + 0.05;
                            return Math.min(1.5, Number(maxVal.toFixed(2)));
                          } catch {
                            return 1.0;
                          }
                        })()]}
                        fontSize={10}
                        tickLine={{ stroke: '#f3f4f6' }}
                        axisLine={{ stroke: '#e5e7eb' }}
                        label={{ 
                          value: 'Performance Index (SPI/CPI)', 
                          angle: -90, 
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: '11px', fill: '#374151' }
                        }}
                      />

                      {/* Forecast Tooltip */}
                      <Tooltip content={(props) => <ForecastTooltip {...props} impacts={analytics.forecast?.impacts} />} />

                      {/* Legend top-right inside plot area - larger for presentations */}
                      <Legend 
                        verticalAlign="top" 
                        align="right"
                        iconType="line"
                        wrapperStyle={{ fontSize: '0.875rem', fontWeight: '500', paddingBottom: '5px' }}
                      />

                      {/* Visual divider line marking "history ends, projection begins" */}
                      <ReferenceLine 
                        x={analytics.forecast.forecastData[0]?.name} 
                        stroke="#94a3b8" 
                        strokeDasharray="3 3" 
                        strokeWidth={1}
                      />

                      {/* Zone Band Legend Key below Y-axis - enhanced contrast for projectors */}
                      <text x="5%" y="95%" fontSize={10} fill="#374151">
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
                        {/* Data Labels at projected end */}
                        <LabelList 
                          dataKey="spi" 
                          position="top" 
                          formatter={(value: number, entry: any) => 
                            entry?.payload?.isForecast && entry?.payload?.progress === 100 ? value.toFixed(2) : ''
                          }
                          fontSize={15}
                          fill="#2563eb"
                          fontWeight="bold"
                          offset={5}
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
                        {/* Data Labels at projected end */}
                        <LabelList 
                          dataKey="cpi" 
                          position="bottom" 
                          formatter={(value: number, entry: any) => 
                            entry?.payload?.isForecast && entry?.payload?.progress === 100 ? value.toFixed(2) : ''
                          }
                          fontSize={15}
                          fill="#16a34a"
                          fontWeight="bold"
                          offset={5}
                        />
                      </Line>
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Plain-English explainer placed below the chart */}
              {(() => {
                if (!analytics?.projectedCompletion) return null;
                // Recompute budget impact from the selected EAC method for the summary line
                const AC = budgetForecast.AC;
                const EV = budgetForecast.EV;
                const BAC = budgetForecast.BAC;
                const spiT = computeSPI_t({ projectStart: new Date(currentProject.startDate), projectEnd: new Date(currentProject.endDate), BAC, EV }).SPI_t || 1;
                const eacSelected = (
                  eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi :
                  eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic :
                  eacMethod === 'timecost' ? Math.max(0, AC + ((BAC - EV) / Math.max((earnedValueMetrics?.costPerformanceIndex || 1) * (spiT || 0.1), 0.1))) :
                  AC + (parseFloat(replanETC || '0') || 0)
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
                    <div className="relative h-96">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsLineChart data={analytics.trendData.map(d => {
                          // Calculate AC and EV from baseline snapshot data (since baseline doesn't store historical AC/EV)
                          const BAC = currentProject.totalBudget || 0;
                          const EV = (d.progress / 100) * BAC; // EV = Progress% × BAC
                          const CPI = d.cpi || 1.0;
                          // Estimate AC from Cost Variance: CV = EV - AC, so AC = EV - CV
                          const CV = (d.costVariance || 0) * 1000; // Convert back from thousands
                          const AC = EV - CV; // AC = EV - CV
                          const eac = Math.max(0, AC + ((BAC - EV) / Math.max(CPI, 0.1))); // PMI Standard EAC
                          return { name: d.name, eac, bac: BAC };
                        })} margin={{ top: 16, right: 24, left: 12, bottom: 56 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={11} angle={-25} textAnchor="end" height={40} />
                          <YAxis 
                            domain={[0, 'dataMax + 50000']} 
                            tickFormatter={(v) => `$${(v/1000000).toFixed(1)}M`} 
                            fontSize={11} 
                            allowDecimals={false}
                            label={{ value: 'Cost ($, millions)', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fontSize: '11px', fill: '#374151' } }}
                          />
                          <Tooltip formatter={(value: any, name: any) => {
                            const label = typeof name === 'string'
                              ? (name.toUpperCase().includes('EAC') ? 'Projected Cost (EAC)'
                                : name.toUpperCase().includes('BAC') ? 'Budget (BAC)'
                                : name)
                              : String(name);
                            return [typeof value === 'number' ? formatCurrencyCompact(value as number) : String(value), label];
                          }} labelFormatter={(l) => `Snapshot ${l}`} />
                          {/* BAC reference line */}
                          <ReferenceLine y={currentProject.totalBudget} stroke="#6b7280" strokeDasharray="4 2" label={{ value: 'Budget (BAC)', position: 'right', fill: '#6b7280', fontSize: 11 }} />
                          {/* Current EAC reference line (live) */}
                          <ReferenceLine y={budgetForecast.eac} stroke="#0ea5e9" strokeDasharray="2 2" label={{ value: 'Projected Cost (EAC)', position: 'right', fill: '#0ea5e9', fontSize: 11 }} />
                          <Line type="monotone" dataKey="bac" stroke="#6b7280" strokeDasharray="4 2" dot={false} />
                          <Line type="monotone" dataKey="eac" stroke="#10b981" strokeWidth={2} dot={false} />
                        </RechartsLineChart>
                      </ResponsiveContainer>
                      {/* Custom legend overlay inside chart container (bottom-center, non-interactive) */}
                      <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-10">
                        <div className="bg-white/85 backdrop-blur-sm border border-gray-200 rounded px-2.5 py-1 shadow-sm text-[11px] text-gray-700 flex items-center gap-4">
                          <div className="flex items-center gap-2">
                            <span className="inline-block w-6 h-0.5 bg-gray-500 rounded" />
                            <span>Budget (BAC)</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="inline-block w-6 h-0.5 bg-emerald-500 rounded" />
                            <span>Projected Cost (EAC)</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Over / Under Budget */}
                    <div className="relative h-96 mt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsBarChart data={(analytics?.trendData || []).map(d => {
                          // Calculate AC and EV from baseline snapshot data (since baseline doesn't store historical AC/EV)
                          const BAC = currentProject.totalBudget || 0;
                          const EV = (d.progress / 100) * BAC; // EV = Progress% × BAC
                          const CPI = d.cpi || 1.0;
                          // Estimate AC from Cost Variance: CV = EV - AC, so AC = EV - CV
                          const CV = (d.costVariance || 0) * 1000; // Convert back from thousands
                          const AC = EV - CV; // AC = EV - CV
                          const eac = Math.max(0, AC + ((BAC - EV) / Math.max(CPI, 0.1))); // PMI Standard EAC
                          const vac = currentProject.totalBudget - eac;
                          return { name: d.name, vacPos: vac > 0 ? vac : 0, vacNeg: vac < 0 ? vac : 0 };
                        })} margin={{ top: 16, right: 24, left: 12, bottom: 56 }} barCategoryGap="25%" barGap={2}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={11} angle={-25} textAnchor="end" height={40} />
                          <YAxis 
                            domain={['dataMin - 50000', 'dataMax + 50000']} 
                            tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} 
                            fontSize={11} 
                            allowDecimals={false}
                            label={{ value: 'Variance ($, thousands)', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fontSize: '11px', fill: '#374151' } }}
                          />
                          <Tooltip formatter={(value: any, name: any) => {
                            const label = typeof name === 'string'
                              ? (name.toLowerCase().includes('under') ? 'Under Budget (VAC)'
                                : name.toLowerCase().includes('over') ? 'Over Budget (VAC)'
                                : name)
                              : String(name);
                            return [typeof value === 'number' ? formatCurrencyCompact(value as number) : String(value), label];
                          }} labelFormatter={(l) => `Snapshot ${l}`} />
                          {/* Zero baseline for over/under */}
                          <ReferenceLine y={0} stroke="#9ca3af" />
                          <Bar dataKey="vacPos" name="Under Budget (VAC)" fill="#10b981" />
                          <Bar dataKey="vacNeg" name="Over Budget (VAC)" fill="#ef4444" />
                        </RechartsBarChart>
                      </ResponsiveContainer>
                      {/* Custom legend overlay inside chart container (bottom-center, non-interactive) */}
                      <div className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 z-10">
                        <div className="bg-white/85 backdrop-blur-sm border border-gray-200 rounded px-2.5 py-1 shadow-sm text-[11px] text-gray-700 flex items-center gap-4">
                          <div className="flex items-center gap-1.5">
                            <span className="inline-block w-2.5 h-2.5 bg-emerald-500 rounded-[2px]" />
                            <span>Under Budget</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-block w-2.5 h-2.5 bg-red-500 rounded-[2px]" />
                            <span>Over Budget</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Consolidated notes for Cost Projections (single instance) */}
                    <div className="mt-1 mb-1 text-[11px] text-gray-600 text-center">
                      BAC = Budget at Completion • EAC = Estimate at Completion • VAC = Variance at Completion (Budget − EAC) • Budget Method: {eacMethod === 'cpi' ? 'CPI' : eacMethod === 'optimistic' ? 'Optimistic' : eacMethod === 'timecost' ? 'Time–Cost' : 'Re‑plan'}
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-gray-600">Create at least 2 baselines to view EAC/VAC charts.</div>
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
            {/* Method Used (schedule) */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-2">Method Used: {timelineMethod === 'es' ? 'Earned Schedule (SPIᵗ)' : 'SPI-based'}</h3>
              {timelineMethod === 'es' ? (
                <div className="text-sm text-blue-800 space-y-1">
                  <div>Why: Converts earned value to earned time via the planned S‑curve.</div>
                  <div>Factors: PD (planned duration), AT (actual time), ES (earned schedule), SPIᵗ = ES ÷ AT, TEAC = PD ÷ SPIᵗ.</div>
                </div>
              ) : (
                <div className="text-sm text-blue-800 space-y-1">
                  <div>Why: Practical fallback when ES isn’t available.</div>
                  <div>Factors: PD and SPI; Adjusted Duration = PD ÷ SPI.</div>
                </div>
              )}
            </div>

            {/* Schedule Recommendation */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-2 text-blue-900">Recommended Actions</h3>
              <div className="text-sm text-blue-800">
                {(() => {
                  const eff = timelineMethod === 'es'
                    ? (computeSPI_t({ projectStart: new Date(currentProject.startDate), projectEnd: new Date(currentProject.endDate), BAC: currentProject.totalBudget || 0, EV: earnedValueMetrics?.earnedValue || 0 }).SPI_t || 1)
                    : (earnedValueMetrics?.schedulePerformanceIndex || selected.spi || 1);
                  if (eff < 0.8) return 'Immediate action: schedule recovery plan and critical path acceleration.';
                  if (eff < 0.95) return 'Monitor closely: address bottlenecks and protect the critical path.';
                  return 'Maintain pace: schedule performance is healthy.';
                })()}
              </div>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Timeline Forecast Analysis</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span>Original End Date:</span>
                  <span className="font-medium">{projectedCompletion.originalEnd.toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Projected End Date:</span>
                  <span className={`font-medium ${
                    projectedCompletion.delayDays > 0 ? 'text-red-600' : 
                    projectedCompletion.delayDays < 0 ? 'text-green-600' : 'text-blue-600'
                  }`}>
                    {projectedCompletion.projectedEnd.toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Schedule Impact:</span>
                  <span className={`font-bold ${
                    projectedCompletion.delayDays > 0 ? 'text-red-600' : 
                    projectedCompletion.delayDays < 0 ? 'text-green-600' : 'text-blue-600'
                  }`}>
                    {projectedCompletion.delayDays > 0 ? '+' : ''}{projectedCompletion.delayDays} days
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Schedule Efficiency:</span>
                  <span className={`font-medium ${
                    selected.spi >= 0.95 ? 'text-green-600' : 
                    selected.spi >= 0.8 ? 'text-orange-600' : 'text-red-600'
                  }`}>
                    {(selected.spi * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Detailed Calculation Breakdown
              </h3>
              {earnedValueMetrics ? (
                <div className="space-y-4">
                  {timelineMethod === 'es' ? (
                    <div className="text-sm text-gray-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <strong>PMI Earned Schedule:</strong> ES = PD × (EV ÷ BAC); AT = elapsed days; SPI(t) = ES ÷ AT; TEAC = PD ÷ SPI(t)
                    </div>
                  ) : (
                    <div className="text-sm text-gray-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
                      <strong>SPI-based Projection:</strong> Adjusted Duration = PD ÷ SPI; Projected End = Start + Adjusted Duration; Delay = Adjusted − PD
                    </div>
                  )}

                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                      {timelineMethod === 'es' ? 'Earned Schedule Inputs' : 'SPI-based Inputs'}
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>Project Start:</strong> {new Date(currentProject.startDate).toLocaleDateString()}</div>
                        <div><strong>Original End:</strong> {projectedCompletion.originalEnd.toLocaleDateString()}</div>
                        <div><strong>Planned Duration (PD):</strong> {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24))} days</div>
                      </div>
                      <div className="space-y-1">
                        {timelineMethod === 'es' ? (
                          (() => {
                            const now = new Date();
                            const PD = Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24));
                            const AT = Math.max(0, Math.min(PD, (now.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                            const BAC = currentProject.totalBudget || 0;
                            const EV = earnedValueMetrics.earnedValue || 0;
                            const ES = PD * (BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0);
                            const SPIt = AT > 0 ? ES / AT : 0;
                            return (
                              <>
                                <div><strong>Actual Time (AT):</strong> {Math.round(AT)} days</div>
                                <div><strong>Earned Schedule (ES):</strong> {Math.round(ES)} days</div>
                                <div><strong>SPI(t):</strong> {SPIt > 0 ? SPIt.toFixed(3) : 'N/A'}</div>
                              </>
                            );
                          })()
                        ) : (
                          <>
                            <div><strong>SPI:</strong> {(earnedValueMetrics.schedulePerformanceIndex || selected.spi).toFixed(3)}</div>
                            <div><strong>Adjusted Duration:</strong> {Math.round(projectedCompletion.projectedDuration)} days</div>
                            <div><strong>Delay:</strong> {projectedCompletion.delayDays > 0 ? `+${projectedCompletion.delayDays}` : projectedCompletion.delayDays} days</div>
                          </>
                        )}
                        <div><strong>Current Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: TEAC Calculation (method-aware) */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                      Time Estimate At Completion (TEAC)
                    </h4>
                    <div className="text-sm space-y-3">
                      {timelineMethod === 'es' ? (
                        <>
                          <div className="font-medium text-gray-700">Formula: TEAC = PD ÷ SPI(t)</div>
                          <div className="bg-blue-50 p-2 rounded font-mono text-sm text-blue-700">
                            {(() => {
                              const PD = Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24));
                              const now = new Date();
                              const AT = Math.max(0, Math.min(PD, (now.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                              const BAC = currentProject.totalBudget || 0;
                              const EV = earnedValueMetrics.earnedValue || 0;
                              const ES = PD * (BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0);
                              const SPIt = AT > 0 ? ES / AT : 0;
                              return `TEAC = ${PD} ÷ ${SPIt > 0 ? SPIt.toFixed(3) : 'N/A'}`;
                            })()}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="font-medium text-gray-700">Formula: Adjusted Duration = PD ÷ SPI</div>
                          <div className="bg-blue-50 p-2 rounded font-mono text-sm text-blue-700">
                            {(() => {
                              const PD = Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24));
                              const SPI = earnedValueMetrics.schedulePerformanceIndex || 1.0;
                              return `Adjusted = ${PD} ÷ ${SPI.toFixed(3)}`;
                            })()}
                          </div>
                        </>
                      )}
                      <div className="bg-blue-50 p-2 rounded font-mono text-sm text-blue-700">
                        Projected Duration = {projectedCompletion.projectedDuration} days
                      </div>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 font-mono text-sm font-bold text-blue-900">
                        Projected End = {new Date(currentProject.startDate).toLocaleDateString()} + {projectedCompletion.projectedDuration} days = {projectedCompletion.projectedEnd.toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Impact Calculation */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                      Schedule Impact Analysis
                    </h4>
                    <div className="text-sm space-y-3">
                      <div className="font-medium text-gray-700">Formulas:</div>
                      <div className="bg-blue-50 p-2 rounded font-mono text-sm text-blue-700">Delay (days) = TEAC − PD</div>
                      <div className="bg-blue-50 p-2 rounded font-mono text-sm text-blue-700">Projected End = Start Date + TEAC</div>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 font-mono text-sm font-bold text-blue-900">
                        Impact = {projectedCompletion.delayDays > 0 ? '+' : ''}{projectedCompletion.delayDays} days
                      </div>
                    </div>
                  </div>

                  
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-blue-50 border border-blue-200 rounded p-3">
                    <h4 className="font-medium text-blue-900 mb-2">Using Baseline Data (Limited Accuracy)</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Baseline Date:</strong> {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : 'unknown date'}</div>
                      <div><strong>Projection Formula:</strong> Original Duration ÷ SPI</div>
                      <div className="bg-blue-50 p-2 rounded font-mono text-xs text-blue-700">
                        Projected Duration = {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24))} days ÷ {selected.spi?.toFixed(3) || '1.000'} = {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24) / (selected.spi || 1.0))} days
                      </div>
                      <div className="text-blue-700 italic">⚠️ This uses historical snapshot data, not real-time values</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold mb-2 text-blue-900">
                Recommended Actions
              </h3>
              <div className="text-sm space-y-1 text-blue-800">
                {liveSPI < 0.8 ? (
                  <>
                    <p>• <strong>Immediate Action Required:</strong> Schedule recovery plan needed</p>
                    <p>• Consider resource reallocation or scope adjustments</p>
                    <p>• Implement fast-tracking or crashing techniques</p>
                    <p>• Increase monitoring frequency to daily/weekly</p>
                  </>
                ) : liveSPI < 0.95 ? (
                  <>
                    <p>• <strong>Monitor Closely:</strong> Warning signs detected</p>
                    <p>• Review critical path activities for bottlenecks</p>
                    <p>• Consider preventive measures to avoid further delays</p>
                    <p>• Prepare contingency plans</p>
                  </>
                ) : (
                  <>
                    <p>• <strong>Maintain Current Pace:</strong> Schedule performance is healthy</p>
                    <p>• Continue current project management practices</p>
                    <p>• Monitor for any changes in performance trends</p>
                    <p>• Document successful practices for future projects</p>
                  </>
                )}
              </div>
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
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="font-semibold text-green-900 mb-3">Current Cost Performance</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-green-700">Cost Performance Index (CPI):</span>
                  <div className="font-bold text-lg">{selected.cpi.toFixed(2)}</div>
                </div>
                <div>
                  <span className="text-green-700">Cost Efficiency:</span>
                  <div className={`font-bold ${
                    selected.cpi >= 0.95 ? 'text-green-600' : 
                    selected.cpi >= 0.8 ? 'text-orange-600' : 'text-red-600'
                  }`}>
                    {selected.cpi >= 0.95 ? 'Efficient' : 
                     selected.cpi >= 0.8 ? 'Concerning' : 'Critical'}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Budget Forecast Analysis</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span>Original Budget:</span>
                  <span className="font-medium">${(currentProject.totalBudget / 1000000).toFixed(2)}M</span>
                </div>
                <div className="flex justify-between">
                  <span>Estimate at Completion (EAC):</span>
                  <span className="font-medium">${(budgetForecast.eac / 1_000_000).toFixed(2)}M</span>
                </div>
                <div className="flex justify-between">
                  <span>Budget Variance at Completion:</span>
                  <span className={`font-bold ${budgetForecast.vac >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {`${budgetForecast.vac >= 0 ? '+' : ''}${(budgetForecast.vac / 1000).toFixed(0)}k`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Budget Efficiency:</span>
                  <span className="font-medium">{(selected.cpi * 100).toFixed(1)}%</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-green-600" />
                Detailed Calculation Breakdown
              </h3>
              {earnedValueMetrics ? (
                <div className="space-y-4">
                  <div className="text-sm text-gray-700 bg-green-50 border border-green-200 rounded-lg p-3">
                    <strong>PMI Standard EAC Formula:</strong> AC + ((BAC - EV) ÷ CPI)
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                      Current Project Values
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>AC (Actual Cost):</strong> ${formatCurrencyWhole(earnedValueMetrics.actualCost || 0)}</div>
                        <div><strong>EV (Earned Value):</strong> ${formatCurrencyWhole(earnedValueMetrics.earnedValue || 0)}</div>
                        <div><strong>BAC (Budget):</strong> ${formatCurrencyWhole(currentProject.totalBudget || 0)}</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>CPI:</strong> {earnedValueMetrics.costPerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>Remaining Work:</strong> ${formatCurrencyWhole((currentProject.totalBudget - earnedValueMetrics.earnedValue) || 0)}</div>
                        <div><strong>Cost Efficiency:</strong> {(earnedValueMetrics.costPerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Calculation */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                      EAC Calculation
                    </h4>
                    <div className="text-sm space-y-3">
                      {(() => {
                        const AC = budgetForecast.AC; const EV = budgetForecast.EV; const BAC = budgetForecast.BAC; const CPI = (earnedValueMetrics.costPerformanceIndex || 1);
                        const { SPI_t } = computeSPI_t({ projectStart: new Date(currentProject.startDate), projectEnd: new Date(currentProject.endDate), BAC, EV });
                        const ETC = parseFloat(replanETC || '0') || 0;
                        const eacSel = (
                          eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi :
                          eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic :
                          eacMethod === 'timecost' ? budgetForecast.eacOptions.timecost :
                          Math.max(0, AC + ETC)
                        );
                        const lines = eacMethod === 'cpi' ? [
                          `EAC = AC + ((BAC − EV) ÷ CPI)`,
                          `EAC = ${formatCurrencyWhole(AC)} + ((${formatCurrencyWhole(BAC)} − ${formatCurrencyWhole(EV)}) ÷ ${CPI.toFixed(3)})`,
                        ] : eacMethod === 'optimistic' ? [
                          `EAC = AC + (BAC − EV)`,
                          `EAC = ${formatCurrencyWhole(AC)} + (${formatCurrencyWhole(BAC)} − ${formatCurrencyWhole(EV)})`,
                        ] : eacMethod === 'timecost' ? [
                          `EAC = AC + ((BAC − EV) ÷ (CPI × SPIᵗ))`,
                          `EAC = ${formatCurrencyWhole(AC)} + ((${formatCurrencyWhole(BAC)} − ${formatCurrencyWhole(EV)}) ÷ (${CPI.toFixed(3)} × ${SPI_t.toFixed(3)}))`,
                        ] : [
                          `EAC = AC + ETC`,
                          `EAC = ${formatCurrencyWhole(AC)} + ${formatCurrencyWhole(ETC)}`,
                        ];
                        return (
                          <>
                            <div className="font-medium text-gray-700">Formula: {lines[0]}</div>
                            <div className="bg-green-50 p-2 rounded font-mono text-sm text-green-700">{lines[1]}</div>
                            <div className="bg-green-50 border border-green-200 rounded-lg p-3 font-mono text-sm font-bold text-green-900">
                              EAC ≈ ${formatCurrencyWhole(eacSel)} = {(eacSel / 1_000_000).toFixed(2)}M
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Step 3: VAC Calculation */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                      Budget Variance at Completion
                    </h4>
                    <div className="text-sm space-y-3">
                      <div className="font-medium text-gray-700">Formula: VAC = BAC - EAC</div>
                      {(() => { const AC = budgetForecast.AC; const EV = budgetForecast.EV; const BAC = budgetForecast.BAC; const eacSel = (eacMethod === 'cpi' ? budgetForecast.eacOptions.cpi : eacMethod === 'optimistic' ? budgetForecast.eacOptions.optimistic : eacMethod === 'timecost' ? budgetForecast.eacOptions.timecost : AC + (parseFloat(replanETC || '0') || 0)); const vac = BAC - eacSel; return (
                        <>
                          <div className="bg-green-50 p-2 rounded font-mono text-sm text-green-700">VAC = ${formatCurrencyWhole(BAC)} - ${formatCurrencyWhole(eacSel)}</div>
                          <div className="bg-green-50 border border-green-200 rounded-lg p-3 font-mono text-sm font-bold text-green-900">VAC = ${formatCurrencyWhole(vac)} = {((vac) / 1000).toFixed(0)}k</div>
                        </>
                      ); })()}
                    </div>
                  </div>

                  
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">!</span>
                      Using Baseline Data (Limited Accuracy)
                    </h4>
                    <div className="text-sm space-y-3">
                      <div><strong>Baseline Date:</strong> {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : 'unknown date'}</div>
                      <div><strong>Simplified Formula:</strong> Projected Duration = Original Duration ÷ SPI</div>
                      <div className="bg-orange-50 p-2 rounded font-mono text-sm text-orange-700">
                        Projected Duration = {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24))} days ÷ {selected.spi?.toFixed(3) || '1.000'} = {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24) / (selected.spi || 1.0))} days
                      </div>
                      <div className="text-orange-700 italic bg-orange-50 border border-orange-200 rounded-lg p-3">⚠️ This uses historical snapshot data, not real-time values</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className={`border rounded-lg p-4 ${
              selected.cpi < 0.8 ? 'bg-red-50 border-red-200' :
              selected.cpi < 0.95 ? 'bg-orange-50 border-orange-200' :
              'bg-green-50 border-green-200'
            }`}>
              <h3 className={`font-semibold mb-2 ${
                liveCPI < 0.8 ? 'text-red-900' :
                liveCPI < 0.95 ? 'text-orange-900' :
                'text-green-900'
              }`}>
                Recommended Actions
              </h3>
              <div className={`text-sm space-y-1 ${
                liveCPI < 0.8 ? 'text-red-800' :
                liveCPI < 0.95 ? 'text-orange-800' :
                'text-green-800'
              }`}>
                {liveCPI < 0.8 ? (
                  <>
                    <p>• <strong>Critical Cost Control:</strong> Immediate intervention required</p>
                    <p>• Review all expenditures and identify cost reduction opportunities</p>
                    <p>• Consider value engineering or scope optimization</p>
                    <p>• Implement strict change control processes</p>
                    <p>• Daily cost monitoring and weekly budget reviews</p>
                  </>
                ) : liveCPI < 0.95 ? (
                  <>
                    <p>• <strong>Enhanced Monitoring:</strong> Cost efficiency declining</p>
                    <p>• Review spending patterns and identify trends</p>
                    <p>• Implement preventive cost control measures</p>
                    <p>• Negotiate better rates with vendors/contractors</p>
                    <p>• Weekly budget variance analysis</p>
                  </>
                ) : (
                  <>
                    <p>• <strong>Maintain Efficiency:</strong> Cost performance is healthy</p>
                    <p>• Continue current cost management practices</p>
                    <p>• Monitor for any changes in cost trends</p>
                    <p>• Document successful cost control methods</p>
                    <p>• Regular budget performance reviews</p>
                  </>
                )}
              </div>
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
            <div className={`border rounded-lg p-4 ${
              riskLevel.level === 'CRITICAL' ? 'bg-red-50 border-red-200' :
              riskLevel.level === 'HIGH' ? 'bg-orange-50 border-orange-200' :
              riskLevel.level === 'MEDIUM' ? 'bg-yellow-50 border-yellow-200' :
              'bg-green-50 border-green-200'
            }`}>
              <h3 className={`font-semibold mb-3 ${
                riskLevel.level === 'CRITICAL' ? 'text-red-900' :
                riskLevel.level === 'HIGH' ? 'text-orange-900' :
                riskLevel.level === 'MEDIUM' ? 'text-yellow-900' :
                'text-green-900'
              }`}>
                Overall Risk Assessment: {riskLevel.level}
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className={`${
                    riskLevel.level === 'CRITICAL' ? 'text-red-700' :
                    riskLevel.level === 'HIGH' ? 'text-orange-700' :
                    riskLevel.level === 'MEDIUM' ? 'text-yellow-700' :
                    'text-green-700'
                  }`}>
                    Success Probability:
                  </span>
                  <div className="font-bold text-lg">{Math.round(performanceScore)}%</div>
                </div>
                <div>
                  <span className={`${
                    riskLevel.level === 'CRITICAL' ? 'text-red-700' :
                    riskLevel.level === 'HIGH' ? 'text-orange-700' :
                    riskLevel.level === 'MEDIUM' ? 'text-yellow-700' :
                    'text-green-700'
                  }`}>
                    Risk Level:
                  </span>
                  <div className={`font-bold ${
                    riskLevel.level === 'CRITICAL' ? 'text-red-600' :
                    riskLevel.level === 'HIGH' ? 'text-orange-600' :
                    riskLevel.level === 'MEDIUM' ? 'text-yellow-600' :
                    'text-green-600'
                  }`}>
                    {riskLevel.level}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Risk Factor Analysis</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span>Schedule Risk (SPI):</span>
                  <span className={`font-medium ${
                    selected.spi >= 0.8 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {selected.spi.toFixed(2)} - {selected.spi >= 0.8 ? 'Low Risk' : 'High Risk'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Cost Risk (CPI):</span>
                  <span className={`font-medium ${
                    selected.cpi >= 0.8 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {selected.cpi.toFixed(2)} - {selected.cpi >= 0.8 ? 'Low Risk' : 'High Risk'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Primary Risk Factors:</span>
                  <span className="font-medium text-right">
                    {selected.spi < 0.8 && selected.cpi < 0.8 ? 'Schedule + Budget' : 
                     selected.spi < 0.8 ? 'Schedule Delays' :
                     selected.cpi < 0.8 ? 'Cost Overruns' : 'None Major'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Urgency Level:</span>
                  <span className={`font-bold ${
                    riskLevel.level === 'CRITICAL' ? 'text-red-600' :
                    riskLevel.level === 'HIGH' ? 'text-orange-600' :
                    riskLevel.level === 'MEDIUM' ? 'text-yellow-600' :
                    'text-green-600'
                  }`}>
                    {riskLevel.level === 'CRITICAL' ? 'Immediate Action' :
                     riskLevel.level === 'HIGH' ? 'Urgent' :
                     riskLevel.level === 'MEDIUM' ? 'Monitor Closely' : 'Routine Monitoring'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-orange-600" />
                Detailed Risk Calculation Breakdown
              </h3>
              {earnedValueMetrics ? (
                <div className="space-y-4">
                  <div className="text-sm text-gray-700 bg-orange-50 border border-orange-200 rounded-lg p-3">
                    <strong>Risk Assessment Basis:</strong> PMI EVM metrics with explicit SPI/CPI bands, overdue tasks, and critical-path impact
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                      Current Performance Values
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="space-y-1">
                        <div><strong>SPI (Schedule):</strong> {earnedValueMetrics.schedulePerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>CPI (Cost):</strong> {earnedValueMetrics.costPerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>Schedule Efficiency:</strong> {(earnedValueMetrics.schedulePerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>Cost Efficiency:</strong> {(earnedValueMetrics.costPerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                        <div><strong>Combined Index:</strong> {((earnedValueMetrics.schedulePerformanceIndex + earnedValueMetrics.costPerformanceIndex) / 2)?.toFixed(3) || '1.000'}</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Performance Indicators (PMI) */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                      Key Performance Indicators
                    </h4>
                    <div className="text-sm space-y-3">
                      <div className="font-medium text-gray-700">PMI Indicators:</div>
                      <div className="bg-orange-50 p-2 rounded font-mono text-sm text-orange-700">SPI = EV ÷ PV → {earnedValueMetrics.schedulePerformanceIndex?.toFixed(3) || 'N/A'}</div>
                      <div className="bg-orange-50 p-2 rounded font-mono text-sm text-orange-700">CPI = EV ÷ AC → {earnedValueMetrics.costPerformanceIndex?.toFixed(3) || 'N/A'}</div>
                      <div className="bg-orange-50 p-2 rounded font-mono text-sm text-orange-700">Bands: SPI/CPI ≥ 0.95 (Healthy), 0.80–0.94 (At Risk), &lt; 0.80 (Critical)</div>
                      <div className="bg-orange-50 p-2 rounded font-mono text-sm text-orange-700">Signals: Overdue tasks and critical-path float amplify severity</div>
                    </div>
                  </div>

                  {/* Step 3: Risk Level Assessment */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                      Risk Level Assessment
                    </h4>
                    <div className="text-sm space-y-3">
                      <div className="font-medium text-gray-700">AACE International Risk Thresholds:</div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="bg-red-50 border border-red-200 p-3 rounded-lg">
                          <strong>CRITICAL:</strong> Combined Index &lt; 0.80<br/>
                          <span className="text-red-600">Immediate intervention required</span>
                        </div>
                        <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                          <strong>HIGH:</strong> 0.80 - 0.90<br/>
                          <span className="text-orange-600">Attention required</span>
                        </div>
                        <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                          <strong>MEDIUM:</strong> 0.90 - 0.95<br/>
                          <span className="text-yellow-600">Monitor closely</span>
                        </div>
                        <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                          <strong>LOW:</strong> &gt; 0.95<br/>
                          <span className="text-green-600">Excellent performance</span>
                        </div>
                      </div>
                      <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 font-mono text-sm font-bold text-orange-900">
                        Current Combined Index: {((earnedValueMetrics.schedulePerformanceIndex + earnedValueMetrics.costPerformanceIndex) / 2)?.toFixed(3) || '1.000'} = {riskLevel.level} RISK
                      </div>
                    </div>
                  </div>

                  
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center text-xs font-bold">!</span>
                      Using Baseline Data (Limited Accuracy)
                    </h4>
                    <div className="text-sm space-y-3">
                      <div><strong>Baseline Date:</strong> {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : 'unknown date'}</div>
                      <div><strong>Indicators:</strong> SPI {selected.spi?.toFixed(2) || 'N/A'}, CPI {selected.cpi?.toFixed(2) || 'N/A'}; overdue and critical-path considered</div>
                      <div className="text-orange-700 italic bg-orange-50 border border-orange-200 rounded-lg p-3">⚠️ This uses historical snapshot data, not real-time values</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className={`border rounded-lg p-4 ${
              riskLevel.level === 'CRITICAL' ? 'bg-red-50 border-red-200' :
              riskLevel.level === 'HIGH' ? 'bg-orange-50 border-orange-200' :
              riskLevel.level === 'MEDIUM' ? 'bg-yellow-50 border-yellow-200' :
              'bg-green-50 border-green-200'
            }`}>
              <h3 className={`font-semibold mb-2 ${
                riskLevel.level === 'CRITICAL' ? 'text-red-900' :
                riskLevel.level === 'HIGH' ? 'text-orange-900' :
                riskLevel.level === 'MEDIUM' ? 'text-yellow-900' :
                'text-green-900'
              }`}>
                Strategic Recommendations
              </h3>
              <div className={`text-sm space-y-1 ${
                riskLevel.level === 'CRITICAL' ? 'text-red-800' :
                riskLevel.level === 'HIGH' ? 'text-orange-800' :
                riskLevel.level === 'MEDIUM' ? 'text-yellow-800' :
                'text-green-800'
              }`}>
                {riskLevel.level === 'CRITICAL' ? (
                  <>
                    <p>• <strong>Implement Recovery Plan:</strong> Immediate executive intervention required</p>
                    <p>• Consider resource reallocation and scope adjustments</p>
                    <p>• Escalate to senior stakeholders and project sponsors</p>
                    <p>• Daily monitoring and weekly steering committee reviews</p>
                    <p>• Prepare contingency plans and alternative approaches</p>
                  </>
                ) : riskLevel.level === 'HIGH' ? (
                  <>
                    <p>• <strong>Develop Mitigation Strategies:</strong> Proactive risk management needed</p>
                    <p>• Increase monitoring frequency and stakeholder communication</p>
                    <p>• Review critical path and identify acceleration opportunities</p>
                    <p>• Implement cost control measures and budget reviews</p>
                    <p>• Prepare corrective action plans</p>
                  </>
                ) : riskLevel.level === 'MEDIUM' ? (
                  <>
                    <p>• <strong>Continue Monitoring:</strong> Watch for performance deterioration</p>
                    <p>• Maintain regular performance reviews and status updates</p>
                    <p>• Prepare contingency plans for potential issues</p>
                    <p>• Review processes for efficiency improvements</p>
                    <p>• Document lessons learned for risk prevention</p>
                  </>
                ) : (
                  <>
                    <p>• <strong>Maintain Current Practices:</strong> Project performance is healthy</p>
                    <p>• Continue current risk management and monitoring</p>
                    <p>• Focus on maintaining performance levels</p>
                    <p>• Document successful practices for future projects</p>
                    <p>• Regular performance reviews and stakeholder updates</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
