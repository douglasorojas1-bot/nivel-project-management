import { useState, useEffect, useMemo } from 'react';
import type { Task } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { useToast } from "@/hooks/use-toast";
import { 
  AlertTriangle, Target, Calendar, DollarSign, 
  Activity, LineChart, CheckCircle2,
  ArrowUp, ArrowDown, Minus, Loader2,
  ChevronDown, ChevronUp, Flag, X, BarChart3
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart, ReferenceLine, ReferenceArea, LabelList, BarChart as RechartsBarChart, Bar } from 'recharts';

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
  roleView?: 'executive' | 'pm';
  onRoleViewChange?: (view: 'executive' | 'pm') => void;
}

export function ConsolidatedCharts({ baselines, currentProject, earnedValueMetrics, tasks = [], onRefresh, onOpenWhatIf, onCardClick, roleView: controlledRoleView, onRoleViewChange }: ConsolidatedChartsProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [activeTab, setActiveTab] = useState('overview');
  const [isCreatingBaseline, setIsCreatingBaseline] = useState(false);

  // Reports-only contextual banners to avoid misleading zeros
  const now = new Date();
  const projectStart = new Date(currentProject?.startDate || now);
  const hasStarted = now >= projectStart;
  const ev = earnedValueMetrics?.earnedValue || 0;
  const ac = earnedValueMetrics?.actualCost || 0;
  const overallProgress = (() => {
    const BAC = currentProject?.totalBudget || 0;
    if (BAC > 0 && ev >= 0) return (ev / BAC) * 100;
    return (currentProject?.progressPercent || 0);
  })();
  const noDataYet = hasStarted && ev === 0 && ac === 0 && Math.round(overallProgress) === 0;
  const insufficientBaselines = (baselines?.length || 0) < 2;
  const [isAccordionExpanded, setIsAccordionExpanded] = useState<boolean>(() => {
    try {
      const savedRole = typeof window !== 'undefined' ? window.localStorage.getItem('reportsRoleView') : null;
      // Default: Executive view collapsed, PM view expanded
      return savedRole === 'pm';
    } catch {
      return false;
    }
  });
  const [forecastExplanationDialog, setForecastExplanationDialog] = useState<'timeline' | 'budget' | 'risk' | null>(null);
  const { toast } = useToast();
  const [roleView, setRoleView] = useState<'executive' | 'pm'>('executive');
  // Keep local state in sync if a controlled roleView is provided by parent
  useEffect(() => {
    if (controlledRoleView && controlledRoleView !== roleView) {
      setRoleView(controlledRoleView);
    }
  }, [controlledRoleView]);
  const updateRoleView = (view: 'executive' | 'pm') => {
    setRoleView(view);
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem('reportsRoleView', view);
    } catch {}
    if (onRoleViewChange) onRoleViewChange(view);
  };
  useEffect(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.localStorage.getItem('reportsRoleView') : null;
      if (saved === 'executive' || saved === 'pm') setRoleView(saved);
    } catch {}
  }, []);
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem('reportsRoleView', roleView);
    } catch {}
  }, [roleView]);

  // Auto-collapse/expand sections by role
  useEffect(() => {
    setIsAccordionExpanded(roleView === 'pm');
  }, [roleView]);

  // Critical-path overdue amplification
  const cpmTasks = useMemo(() => (tasks && tasks.length > 0 ? calculateCPM(tasks as Task[]) : []), [tasks]);
  const hasOverdueCritical = useMemo(() => {
    if (!cpmTasks || cpmTasks.length === 0) return false;
    const nowTs = Date.now();
    return cpmTasks.some(t => t.isCritical && new Date(t.endDate).getTime() < nowTs && t.status !== 'complete' && (t.progressPercent ?? 0) < 100);
  }, [cpmTasks]);

  // Helper function to format currency to whole dollars
  const formatCurrencyWhole = (amount: number) => {
    return Math.round(amount).toLocaleString();
  };

  // Set initial baseline
  useEffect(() => {
    if (baselines.length > 0) {
      const targetBaseline = baselines.find(b => b.isActive) || baselines[0];
      if (!selectedBaseline || !baselines.find(b => b.id === selectedBaseline)) {
        setSelectedBaseline(targetBaseline.id);
      }
    }
  }, [baselines, selectedBaseline]);

  // Helper functions for baseline analytics
  const calculateProjectedCompletion = (baseline: Baseline, project: CurrentProject) => {
    // PMI Earned Schedule approximation with linear PV(t) fallback
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const now = new Date();
    const PD = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24); // planned duration (days)
    const AT = Math.max(0, Math.min(PD, (now.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));

    // EV fraction of BAC
    const BAC = project.totalBudget || 0;
    const EV = earnedValueMetrics?.earnedValue ?? (baseline.progressPercent ? (baseline.progressPercent / 100) * BAC : 0);
    const evFrac = BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0;

    // ES approximation (linear PV assumption): ES = PD × EV/BAC
    const ES = PD * evFrac;
    const SPI_t = AT > 0 ? ES / AT : 0; // 0 indicates insufficient time data

    const TEAC = SPI_t > 0 ? PD / SPI_t : PD; // time estimate at completion in days (fallback to PD)
    const projectedEnd = new Date(projectStart.getTime() + TEAC * 24 * 60 * 60 * 1000);
    const delayDays = Math.round(TEAC - PD);

    return {
      originalEnd: projectEnd,
      projectedEnd,
      delayDays,
      spi: earnedValueMetrics?.schedulePerformanceIndex || baseline.spi || 1.0,
      originalDuration: Math.round(PD),
      projectedDuration: Math.round(TEAC)
    };
  };

  const calculateRiskLevel = (baseline: Baseline) => {
    // Use real-time metrics if available, otherwise fall back to baseline metrics
    const spi = earnedValueMetrics?.schedulePerformanceIndex || baseline.spi || 1.0;
    const cpi = earnedValueMetrics?.costPerformanceIndex || baseline.cpi || 1.0;
    
    // PMI/AACE International Risk Assessment Standards
    const combinedIndex = (spi + cpi) / 2;
    
    // AACE recommended thresholds for construction projects
    if (combinedIndex < 0.80) return { 
      level: 'CRITICAL', 
      color: 'text-red-600', 
      bgColor: 'bg-red-100',
      description: 'Immediate intervention required per AACE guidelines'
    };
    if (combinedIndex < 0.90) return { 
      level: 'HIGH', 
      color: 'text-orange-600', 
      bgColor: 'bg-orange-100',
      description: 'Attention required, implement corrective measures'
    };
    if (combinedIndex < 0.95) return { 
      level: 'MEDIUM', 
      color: 'text-yellow-600', 
      bgColor: 'bg-yellow-100',
      description: 'Monitor closely, minor adjustments needed'
    };
    return { 
      level: 'LOW', 
      color: 'text-green-600', 
      bgColor: 'bg-green-100',
      description: 'Excellent performance, maintain current practices'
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
        await onRefresh();
        setSelectedBaseline(result.baseline.id);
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
            {label} • SPI {spiEntry?.value.toFixed(2)} (-0.08/mo, +{Math.abs(impacts.timelineImpact)} d slip)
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

    const selected = baselines.find(b => b.id === selectedBaseline) || baselines[0];

    // Performance trend analysis
    const sortedBaselines = [...baselines].sort((a, b) => 
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    // HISTORICAL DATA - Pure baseline snapshots (rear-view mirror)
    let trendData = sortedBaselines.map((baseline, index) => {
      const baselineDate = new Date(baseline.createdAt);
      const formattedDate = baselineDate.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      });

      return {
        name: formattedDate, // Use formatted date as display name
        rawDate: baseline.createdAt,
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

      const lastBaseline = trendData[trendData.length - 1];
      const currentSPI = lastBaseline.spi;
      const currentCPI = lastBaseline.cpi;

      // Calculate project finish projections
      const projectStart = new Date(currentProject.startDate);
      const originalEnd = new Date(currentProject.endDate);
      const originalDuration = (originalEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);

      // Project finish with current SPI
      const adjustedDuration = originalDuration / Math.max(currentSPI, 0.1); // Prevent division by zero
      const projectedEnd = new Date(projectStart.getTime() + adjustedDuration * 24 * 60 * 60 * 1000);

      // Timeline and budget impacts
      const delayDays = Math.round((projectedEnd.getTime() - originalEnd.getTime()) / (1000 * 60 * 60 * 24));
      const budgetImpact = Math.round((currentProject.totalBudget / Math.max(currentCPI, 0.1)) - currentProject.totalBudget);

      // Calculate trend slope if we have multiple baselines
      let spiTrend = currentSPI;
      let cpiTrend = currentCPI;

      if (trendData.length >= 2) {
        const firstBaseline = trendData[0];
        const spiSlope = (currentSPI - firstBaseline.spi) / (trendData.length - 1);
        const cpiSlope = (currentCPI - firstBaseline.cpi) / (trendData.length - 1);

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
          budgetImpact: budgetImpact / 1000, // Convert to K
          budgetImpactPercent: Math.round((budgetImpact / currentProject.totalBudget) * 100),
          successProbability: Math.round((currentSPI + currentCPI) * 50), // Simple heuristic
          riskLevel: (function() {
            const successProbability = Math.round((currentSPI + currentCPI) * 50);
            return successProbability < 20 ? 'CRITICAL' : 
                   successProbability <= 39 ? 'HIGH' :
                   successProbability <= 69 ? 'MEDIUM' : 'LOW';
          })()
        }
      };
    };

    const forecast = generateForecastData();
    const forecastData = forecast.forecastData;
    const impactData = forecast.impacts;

    // Predictive analytics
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
  }, [baselinesKey, selectedBaseline, currentProject]);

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

      {/* Executive Summary Header */}
      <Card className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
        <CardHeader className="cursor-pointer p-4" onClick={() => setIsAccordionExpanded(!isAccordionExpanded)}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Activity className="h-6 w-6 text-blue-600" />
              <div>
                <CardTitle className="text-2xl text-gray-900 flex items-center gap-2">
                  Performance Intelligence Dashboard
                  {isAccordionExpanded ? <ChevronUp className="h-5 w-5 ml-2 text-gray-600" /> : <ChevronDown className="h-5 w-5 ml-2 text-gray-600" />}
                </CardTitle>
                <p className="mt-1 text-gray-600 text-sm">
                  On Track <span className="text-gray-400 text-xs">(SPI {selected.spi.toFixed(2)})</span> • Over Budget <span className="text-gray-400 text-xs">(CPI {selected.cpi.toFixed(2)})</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge className={`px-3 py-1 rounded-full text-sm font-medium ${
                riskLevel.level === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                riskLevel.level === 'HIGH' ? 'bg-orange-100 text-orange-800' :
                'bg-green-100 text-green-800'
              }`}>
                {riskLevel.level} RISK
              </Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Main Dashboard Tabs */}
      {isAccordionExpanded && (
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 bg-gray-100 rounded-lg p-1 mb-6">
          <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Overview</TabsTrigger>
          <TabsTrigger value="trends" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Trends</TabsTrigger>
          <TabsTrigger value="forecasting" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Forecasting</TabsTrigger>
          <TabsTrigger value="cost-projections" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Cost Projections</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-gray-900">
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
                    
                    {(() => {
                      const projection = calculateProjectedCompletion(selected, currentProject);
                      return (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Original End Date:</span>
                            <span className="font-medium">{projection.originalEnd.toLocaleDateString()}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Projected End Date:</span>
                            <span className={`font-medium ${projection.delayDays > 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {projection.projectedEnd.toLocaleDateString()}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Schedule Impact:</span>
                            <span className={`font-bold ${projection.delayDays > 0 ? 'text-red-600' : projection.delayDays < 0 ? 'text-green-600' : 'text-blue-600'}`}>
                              {projection.delayDays > 0 ? `+${projection.delayDays} days delay` : 
                               projection.delayDays < 0 ? `${Math.abs(projection.delayDays)} days ahead` : 'On schedule'}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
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
                      {baselines.length >= 2 ? (
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Baseline Count:</span>
                            <span className="font-medium">{baselines.length} snapshots</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Trend Period:</span>
                            <span className="font-medium">
                              {Math.ceil((new Date(baselines[baselines.length - 1]?.createdAt || new Date()).getTime() - new Date(baselines[0]?.createdAt || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">Performance Direction:</span>
                            <span className={`font-medium ${
                              (selected.spi + selected.cpi) > ((baselines[0]?.spi || 1) + (baselines[0]?.cpi || 1)) ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {(selected.spi + selected.cpi) > ((baselines[0]?.spi || 1) + (baselines[0]?.cpi || 1)) ? 'Improving' : 'Declining'}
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
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                      <div className="text-sm text-gray-600">Project Phase</div>
                      <div className="text-lg font-bold text-blue-600">
                        {selected.progressPercent < 25 ? 'Initiation' :
                         selected.progressPercent < 50 ? 'Planning' :
                         selected.progressPercent < 75 ? 'Execution' :
                         selected.progressPercent < 95 ? 'Monitoring' : 'Closure'}
                      </div>
                      <div className="text-xs text-gray-500">
                        Based on {selected.progressPercent}% completion
                      </div>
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
                  </div>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <LineChart className="h-5 w-5 text-blue-600" />
                Performance Trends (Historical)
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">How SPI & CPI have moved between saved baselines—purely historical data</p>
            </CardHeader>
            <CardContent className="p-4">
              <div className="h-80" id="performance-intelligence-trends-chart">
              {trendData && trendData.length >= 2 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={trendData} margin={{ top: 25, right: 35, left: 25, bottom: 25 }}>
                      {/* Performance Zones - Light Background */}
                      <ReferenceArea y1={0.9} y2={1.0} fill="#22c55e" fillOpacity={0.10} />
                      <ReferenceArea y1={0.8} y2={0.9} fill="#eab308" fillOpacity={0.10} />
                      <ReferenceArea y1={0} y2={0.8} fill="#ef4444" fillOpacity={0.10} />

                      {/* Reference Line at 1.0 - "On-Plan" */}
                      <ReferenceLine y={1.0} stroke="#6b7280" strokeDasharray="2 2" strokeWidth={1}>
                        <text x="95%" y={1.0} textAnchor="end" fontSize={10} fill="#6b7280" dy="-5">
                          On-Plan
                        </text>
                      </ReferenceLine>

                      {/* Ultra-light Grid Lines */}
                      <CartesianGrid strokeDasharray="1 1" stroke="#f3f4f6" strokeOpacity={0.8} />

                      {/* X-Axis with auto-rotating labels to prevent crowding */}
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

                      {/* Y-Axis with Performance Index Label */}
                      <YAxis 
                        domain={[0, 1.0]}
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

                      {/* Zone Band Legend Key below Y-axis - enhanced contrast for projectors */}
                      <text x="5%" y="95%" fontSize={10} fill="#374151">
                        ≥0.90 = Good | 0.80-0.89 = Caution | &lt;0.80 = Risk
                      </text>

                      {/* Historical Tooltip */}
                      <Tooltip content={<HistoricalTooltip />} />

                      {/* Legend top-right inside plot area - larger for presentations */}
                      <Legend 
                        verticalAlign="top" 
                        align="right"
                        iconType="line"
                        wrapperStyle={{ fontSize: '0.875rem', fontWeight: '500', paddingBottom: '5px' }}
                      />

                      {/* Solid Blue SPI Line */}
                      <Line 
                        type="monotone" 
                        dataKey="spi" 
                        stroke="#2563eb" 
                        strokeWidth={2}
                        name="SPI"
                        dot={{ fill: '#2563eb', r: 3 }}
                        activeDot={{ r: 5, stroke: '#2563eb', strokeWidth: 2 }}
                      >
                        {/* End-Point Data Labels */}
                        <LabelList 
                          dataKey="spi" 
                          position="top" 
                          formatter={(value: number) => value.toFixed(2)}
                          fontSize={15}
                          fill="#2563eb"
                          fontWeight="bold"
                          offset={5}
                        />
                      </Line>

                      {/* Solid Green CPI Line */}
                      <Line 
                        type="monotone" 
                        dataKey="cpi" 
                        stroke="#16a34a" 
                        strokeWidth={2}
                        name="CPI"
                        dot={{ fill: '#16a34a', r: 3 }}
                        activeDot={{ r: 5, stroke: '#16a34a', strokeWidth: 2 }}
                      >
                        {/* End-Point Data Labels */}
                        <LabelList 
                          dataKey="cpi" 
                          position="bottom" 
                          formatter={(value: number) => value.toFixed(2)}
                          fontSize={15}
                          fill="#16a34a"
                          fontWeight="bold"
                          offset={5}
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
        </TabsContent>

        {/** EAC/VAC trend for Budget (PM view use) */}
        {(() => {
          return null; // placeholder to anchor insertion point
        })()}

        <TabsContent value="forecasting">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Target className="h-5 w-5 text-blue-600" />
                Forecast / Predictive Analytics
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">Project schedule & budget if today's performance trend continues</p>
              <p className="text-xs text-gray-500 mt-1">Note: Projection starts from selected baseline ({analytics?.selected?.name}) and assumes trend slope continues</p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-gray-600">View:</span>
                <div className="inline-flex rounded-full border border-gray-200 overflow-hidden">
                  <button
                    type="button"
                    className={`px-3 py-1 text-xs ${roleView === 'executive' ? 'bg-gray-900 text-white' : 'bg-white text-gray-700'}`}
                    onClick={() => updateRoleView('executive')}
                  >
                    Executive
                  </button>
                  <button
                    type="button"
                    className={`px-3 py-1 text-xs ${roleView === 'pm' ? 'bg-gray-900 text-white' : 'bg-white text-gray-700'}`}
                    onClick={() => updateRoleView('pm')}
                  >
                    PM
                  </button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4" id="performance-intelligence-forecasting-chart">

              {/* Removed Risk guardrails banner to reduce redundancy per request */}


              {/* Alerts for low SPI/CPI */}
              {(() => {
                const SPI = earnedValueMetrics?.schedulePerformanceIndex ?? selected.spi;
                const CPI = earnedValueMetrics?.costPerformanceIndex ?? selected.cpi;
                if (SPI < 0.9 || CPI < 0.9) {
                  return (
                    <div className={`mb-4 rounded-md p-3 text-sm ${
                      SPI < 0.8 || CPI < 0.8 || hasOverdueCritical
                        ? 'border-red-200 bg-red-50 text-red-800'
                        : 'border-yellow-200 bg-yellow-50 text-yellow-800'
                    }`}>
                      {hasOverdueCritical ? 'Critical path tasks are overdue — severity amplified. ' : ''}
                      Warning: {SPI < 0.9 ? `Schedule efficiency (SPI) ${SPI.toFixed(2)} below 0.90` : ''}{SPI < 0.9 && CPI < 0.9 ? ' • ' : ''}{CPI < 0.9 ? `Cost efficiency (CPI) ${CPI.toFixed(2)} below 0.90` : ''}. Review recovery actions.
                    </div>
                  )
                }
                return null;
              })()}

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
                        {projectedCompletion.delayDays > 0 ? `+${projectedCompletion.delayDays} days` : 
                         projectedCompletion.delayDays < 0 ? `${projectedCompletion.delayDays} days` : 'On Time'}
                      </Badge>
                    </h4>
                    {/* Executive one-line so-what */}
                    {roleView === 'executive' && (
                      <div className="text-sm text-gray-700">
                        {(() => {
                          const pe = projectedCompletion.projectedEnd;
                          const month = pe.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                          const q = Math.floor(pe.getMonth() / 3) + 1;
                          const d = projectedCompletion.delayDays;
                          const action = d > 60 ? 'Action: expedite critical path; consider rebaseline if >60 days.' : 'Action: expedite critical path.';
                          return `Projected finish ${month} (Q${q}) — delay ${d > 0 ? '+' : ''}${d} days. ${action}`;
                        })()}
                      </div>
                    )}
                    {roleView === 'pm' && (
                    <div className="space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="text-blue-700 text-sm font-medium">Projected Finish:</span>
                        <div className="text-right">
                          <div className="font-bold text-gray-900">
                            {projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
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
                            projectedCompletion.delayDays > 0 ? 'text-red-600' : 
                            projectedCompletion.delayDays < 0 ? 'text-green-600' : 'text-blue-600'
                          }`}>
                            {projectedCompletion.delayDays > 0 ? '+' : ''}{projectedCompletion.delayDays} days
                          </div>
                          <div className="text-xs text-gray-500 font-normal">
                            vs {projectedCompletion.originalEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })} baseline
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Schedule Efficiency (SPIᵗ):</span>
                        <div className={`font-bold text-right ${
                          (() => {
                            const spi = earnedValueMetrics?.schedulePerformanceIndex || selected.spi;
                            return spi >= 0.95 ? 'text-green-600' : spi >= 0.8 ? 'text-orange-600' : 'text-red-600';
                          })()
                        }`}>
                          {(() => {
                            const PD = projectedCompletion.originalDuration || 0;
                            const now = new Date();
                            const AT = Math.max(0, Math.min(PD, (now.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                            const BAC = currentProject.totalBudget || 0;
                            const EV = earnedValueMetrics?.earnedValue || 0;
                            const ES = PD * (BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0);
                            const SPI_t = AT > 0 ? ES / AT : 0;
                            return SPI_t > 0 ? `${(SPI_t * 100).toFixed(0)}%` : 'N/A';
                          })()}
                        </div>
                      </div>
                      {roleView === 'pm' && (
                      <div className="bg-blue-50 p-2 rounded text-xs text-blue-800">
                        <strong>Forecast:</strong> {selected.spi < 0.8 ? 
                          'Critical schedule delays projected. Immediate corrective action required.' : 
                          selected.spi < 0.95 ? 
                          'Schedule performance shows warning signs. Monitor closely.' :
                          'Schedule performance is on track or ahead of plan.'
                        }
                        <div className="mt-1 text-xs text-blue-700 opacity-80">
                          Source: Automated analytics (PMI EVM + Earned Schedule)
                      </div>
                    </div>
                      )}
                      <div className="text-xs text-gray-700 border-t pt-2 mt-2">
                        {(() => {
                          const pe = projectedCompletion.projectedEnd;
                          const month = pe.toLocaleDateString('en-US', { month: 'long' });
                          const year = pe.getFullYear();
                          const quarter = Math.floor(pe.getMonth() / 3) + 1;
                          const delay = projectedCompletion.delayDays;
                          const pushText = delay > 0 ? `This delay pushes completion into Q${quarter} ${year}—plan for handover in ${month}.` : `Completion projected in Q${quarter} ${year}.`;
                          return pushText;
                        })()}
                      </div>
                    </div>
                    )}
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
                  className="bg-white border border-gray-200 border-l-4 border-l-green-500 rounded-lg shadow-sm"
                >
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-green-600" />
                      Budget Forecast
                      <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 ml-auto">
                        {(() => {
                          if (earnedValueMetrics) {
                            const { eac } = computeAdaptiveEAC(
                              earnedValueMetrics.actualCost || 0,
                              earnedValueMetrics.earnedValue || 0,
                              currentProject.totalBudget,
                              earnedValueMetrics.costPerformanceIndex || 1.0,
                              earnedValueMetrics.schedulePerformanceIndex
                            );
                            const vac = currentProject.totalBudget - eac;
                            return vac > 0 ? `$${Math.round(vac/1000)}k under` : `$${Math.round(Math.abs(vac)/1000)}k over`;
                          } else {
                            const eac = currentProject.totalBudget / Math.max(selected.cpi, 0.1);
                            const vac = currentProject.totalBudget - eac;
                            return vac > 0 ? `$${Math.round(vac/1000)}k under` : `$${Math.round(Math.abs(vac)/1000)}k over`;
                          }
                        })()
                        }
                      </Badge>
                    </h4>
                  {/* Show EAC calculation for both Executive and PM views */}
                  <div className="space-y-3">
                  {roleView === 'executive' && (
                    <div className="text-sm text-gray-700">
                      {(() => {
                        const AC = earnedValueMetrics?.actualCost || 0;
                        const EV = earnedValueMetrics?.earnedValue || 0;
                        const BAC = currentProject.totalBudget || 0;
                        const CPI = earnedValueMetrics?.costPerformanceIndex ?? selected.cpi;
                        const { eac } = computeAdaptiveEAC(AC, EV, BAC, CPI, earnedValueMetrics?.schedulePerformanceIndex);
                        const vac = BAC - eac;
                        const dir = vac >= 0 ? 'under' : 'over';
                        const amt = Math.abs(vac);
                        return `Forecast ${dir} $${Math.round(amt).toLocaleString()} vs BAC — consider scope review or contingency draw.`;
                      })()}
                    </div>
                  )}
                    
                    {/* EAC calculation - visible for both Executive and PM views */}
                    <div className="flex justify-between items-start">
                      <span className="text-green-700 text-sm font-medium">Estimate at Completion:</span>
                      <div className="text-right">
                        <div className="font-bold text-gray-900">
                          ${(() => {
                            if (earnedValueMetrics) {
                              // PMI Standard EAC = AC + ((BAC - EV) / CPI)
                              const actualCost = earnedValueMetrics.actualCost || 0;
                              const earnedValue = earnedValueMetrics.earnedValue || 0;
                              const budgetAtCompletion = currentProject.totalBudget;
                              const cpi = earnedValueMetrics.costPerformanceIndex || 1.0;
                              // Compute SPI(t)
                              const PD = projectedCompletion.originalDuration || 0;
                              const now = new Date();
                              const AT = Math.max(0, Math.min(PD, (now.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                              const ES = PD * ((budgetAtCompletion || 0) > 0 ? Math.max(0, Math.min(1, (earnedValue) / (budgetAtCompletion || 1))) : 0);
                              const spiT = AT > 0 ? ES / AT : 1;
                              const useTimeCost = Math.abs((earnedValueMetrics?.schedulePerformanceIndex || 1) - 1) > 0.1;
                              const eacCPI = actualCost + ((budgetAtCompletion - earnedValue) / Math.max(cpi, 0.1));
                              const eacTS = (cpi > 0 && spiT > 0) ? actualCost + ((budgetAtCompletion - earnedValue) / (cpi * spiT)) : eacCPI;
                              const eac = useTimeCost ? eacTS : eacCPI;
                              return formatCurrencyWhole(eac);
                            } else {
                              // Fallback: Use baseline simplified calculation
                              const eac = currentProject.totalBudget / Math.max(selected.cpi, 0.1);
                              return formatCurrencyWhole(eac);
                            }
                          })()
                          }
                        </div>
                        {/* EAC calculation formula - always visible inside the card */}
                        <div className="text-xs text-gray-700 font-mono mt-2 bg-gray-50 border border-gray-200 rounded px-2 py-1">
                          {(() => {
                            const AC = earnedValueMetrics?.actualCost || 0;
                            const EV = earnedValueMetrics?.earnedValue || 0;
                        const BAC = currentProject.totalBudget || 0;
                            const CPI = earnedValueMetrics?.costPerformanceIndex || 1.0;
                        const PD = projectedCompletion.originalDuration || 0;
                        const now = new Date();
                        const AT = Math.max(0, Math.min(PD, (now.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                            const ES = PD * (BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0);
                            const SPI_t = AT > 0 ? ES / AT : 0;
                            const { eac, useTimeCost } = computeAdaptiveEAC(AC, EV, BAC, CPI, earnedValueMetrics?.schedulePerformanceIndex, SPI_t);
                            const num = (n: number) => Math.round(n).toLocaleString();
                            if (useTimeCost && SPI_t > 0) {
                              return `AC + (BAC − EV) / (CPI × SPIᵗ) = ${num(AC)} + ( ${num(BAC)} − ${num(EV)} ) / ( ${CPI.toFixed(2)} × ${SPI_t.toFixed(2)} ) = ${num(eac)}`;
                            }
                            return `AC + (BAC − EV) / CPI = ${num(AC)} + ( ${num(BAC)} − ${num(EV)} ) / ${CPI.toFixed(2)} = ${num(eac)}`;
                          })()}
                        </div>
                        <div className="text-xs text-gray-500 font-normal">
                          Total project cost forecast
                        </div>
                      </div>
                    </div>
                  </div>
                    {roleView === 'pm' && (
                      <div>
                        <div className="flex justify-between items-start">
                        <span className="text-green-700 text-sm">Budget Variance at Completion:</span>
                        <div className="text-right">
                          <div className={`font-bold ${
                            (() => {
                          if (earnedValueMetrics) {
                                const { eac } = computeAdaptiveEAC(
                                  earnedValueMetrics.actualCost || 0,
                                  earnedValueMetrics.earnedValue || 0,
                                  currentProject.totalBudget,
                                  earnedValueMetrics.costPerformanceIndex || 1.0,
                                  earnedValueMetrics.schedulePerformanceIndex
                                );
                                const vac = currentProject.totalBudget - eac;
                                return vac > 0 ? 'text-green-600' : 'text-red-600';
                              } else {
                                const eac = currentProject.totalBudget / Math.max(selected.cpi, 0.1);
                                const vac = currentProject.totalBudget - eac;
                                return vac > 0 ? 'text-green-600' : 'text-red-600';
                              }
                            })()
                          }`}>
                            ${(() => {
                          if (earnedValueMetrics) {
                                const { eac } = computeAdaptiveEAC(
                                  earnedValueMetrics.actualCost || 0,
                                  earnedValueMetrics.earnedValue || 0,
                                  currentProject.totalBudget,
                                  earnedValueMetrics.costPerformanceIndex || 1.0,
                                  earnedValueMetrics.schedulePerformanceIndex
                                );
                                const vac = currentProject.totalBudget - eac;
                                return `${vac > 0 ? '+' : ''}${(vac / 1000).toFixed(0)}k`;
                              } else {
                                const eac = currentProject.totalBudget / Math.max(selected.cpi, 0.1);
                                const vac = currentProject.totalBudget - eac;
                                return `${vac > 0 ? '+' : ''}${(vac / 1000).toFixed(0)}k`;
                              }
                            })()}
                          </div>
                          <div className="text-xs text-gray-500 font-normal">
                            vs ${(currentProject.totalBudget / 1000000).toFixed(2)}M budget
                          </div>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between items-center">
                          <span className="text-green-700 text-sm">Cost Efficiency:</span>
                          <span className={`font-bold text-right ${
                            (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.95 ? 'text-green-600' : 
                            (earnedValueMetrics?.costPerformanceIndex || selected.cpi) >= 0.8 ? 'text-orange-600' : 'text-red-600'
                          }`}>
                            {Math.round(((earnedValueMetrics?.costPerformanceIndex || selected.cpi) * 100))}%
                          </span>
                        </div>
                        {roleView === 'pm' && (
                          <div className="bg-green-50 p-2 rounded text-xs text-green-800">
                            <strong>Forecast:</strong> {(() => {
                              const SPI = earnedValueMetrics?.schedulePerformanceIndex || selected.spi;
                              const CPI = earnedValueMetrics?.costPerformanceIndex || selected.cpi;
                              const AC = earnedValueMetrics?.actualCost || 0;
                              const EV = earnedValueMetrics?.earnedValue || 0;
                              const BAC = currentProject.totalBudget || 0;
                              const eacCPI = CPI > 0 ? AC + (BAC - EV) / CPI : AC + (BAC - EV);
                              // Compute SPI(t)
                              const PD = projectedCompletion.originalDuration || 0;
                              const now = new Date();
                              const AT = Math.max(0, Math.min(PD, (now.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                              const ES = PD * ((BAC || 0) > 0 ? Math.max(0, Math.min(1, (EV) / (BAC || 1))) : 0);
                              const SPI_t = AT > 0 ? ES / AT : 1;
                              const eacTS = (CPI > 0 && SPI_t > 0) ? AC + (BAC - EV) / (CPI * SPI_t) : eacCPI;
                              const useTimeCost = Math.abs((earnedValueMetrics?.schedulePerformanceIndex || selected.spi) - 1) > 0.1;
                              const eac = useTimeCost ? eacTS : eacCPI;
                              const vac = BAC - eac;
                              if (vac < 0) return 'Significant overrun projected. Tighten controls and re-baseline if needed.';
                              if (vac < BAC * 0.05) return 'Near budget limit. Monitor CPI drivers and defer non-critical spend.';
                              return 'On track relative to BAC under current CPI.';
                            })()}
                          </div>
                        )}
                        <div className="text-xs text-gray-700 border-t pt-2 mt-2">
                        {(() => {
                          const AC = earnedValueMetrics?.actualCost || 0;
                          const EV = earnedValueMetrics?.earnedValue || 0;
                          const BAC = currentProject.totalBudget || 0;
                          const CPI = earnedValueMetrics?.costPerformanceIndex || selected.cpi;
                          const { eac } = computeAdaptiveEAC(AC, EV, BAC, CPI, earnedValueMetrics?.schedulePerformanceIndex);
                          const vac = BAC - eac;
                          const over = vac < 0;
                          const amt = Math.abs(vac);
                          return over 
                            ? `You’ll need an extra $${Math.round(amt/1000)}k—consider a scope review or contingency draw.`
                            : `Tracking under by $${Math.round(vac/1000)}k—maintain controls; evaluate opportunities.`;
                          })()}
                        </div>
                      </div>
                    </div>
                  )}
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
                    </h4>
                    {/* Executive one-line so-what */}
                    {roleView === 'executive' && (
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
                    {roleView === 'pm' && (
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
                          <div className="font-bold text-gray-900 text-xs">
                            {(() => {
                              const spi = earnedValueMetrics?.schedulePerformanceIndex || selected.spi;
                              const cpi = earnedValueMetrics?.costPerformanceIndex || selected.cpi;
                              return spi < 0.8 && cpi < 0.8 ? 'Schedule + Budget' : 
                                     spi < 0.8 ? 'Schedule Delays' :
                                     cpi < 0.8 ? 'Cost Overruns' : 'Performance Issues';
                            })()
                            }
                          </div>
                          <div className="text-xs text-gray-500 font-normal">
                            Primary risk areas identified
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm">Action Required:</span>
                        <div className={`font-bold text-right text-xs ${
                          riskLevel.level === 'CRITICAL' ? 'text-red-600' :
                          riskLevel.level === 'HIGH' ? 'text-orange-600' :
                          riskLevel.level === 'MEDIUM' ? 'text-yellow-600' :
                          'text-green-600'
                        }`}>
                          {riskLevel.level === 'CRITICAL' ? 'Immediate' :
                           riskLevel.level === 'HIGH' ? 'Urgent' :
                           riskLevel.level === 'MEDIUM' ? 'Monitor' : 'None'}
                        </div>
                      </div>
                      <div className={`p-2 rounded text-xs ${
                        riskLevel.level === 'CRITICAL' ? 'bg-red-50 text-red-800' :
                        riskLevel.level === 'HIGH' ? 'bg-orange-50 text-orange-800' :
                        riskLevel.level === 'MEDIUM' ? 'bg-yellow-50 text-yellow-800' :
                        'bg-green-50 text-green-800'
                      }`}>
                        <strong>Recommendation:</strong> {riskLevel.level === 'CRITICAL' ? 
                          'Implement recovery plan immediately. Consider resource reallocation and scope adjustments.' : 
                          riskLevel.level === 'HIGH' ? 
                          'Develop mitigation strategies. Increase monitoring frequency and stakeholder communication.' :
                          riskLevel.level === 'MEDIUM' ?
                          'Continue monitoring performance indicators. Prepare contingency plans.' :
                          'Project performance is healthy. Maintain current practices.'
                        }
                        <div className="mt-1 text-xs text-red-700 opacity-80">
                          Source: Automated analytics (PMI EVM + Earned Schedule)
                      </div>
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

              {/* Forecast Chart (PM view only) */}
              {roleView === 'pm' && analytics.forecast.forecastData && analytics.forecast.forecastData.length > 0 && (
                <div className="h-80" id="performance-intelligence-forecasting-trajectory-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={analytics.forecast.forecastData} margin={{ top: 25, right: 35, left: 25, bottom: 25 }}>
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

                      {/* Y-Axis: Projected Performance Index */}
                      <YAxis 
                        domain={[0, 1.0]}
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
                      <Tooltip content={(props) => <ForecastTooltip {...props} impacts={analytics.forecast.impacts} />} />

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

              {/* Move EAC/VAC charts into dedicated tab */}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Cost Projections tab with improved EAC/VAC charts (PM view only) */}
        <TabsContent value="cost-projections">
          {roleView === 'pm' ? (
            <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
              <CardHeader className="p-4">
                <CardTitle className="flex items-center gap-2 text-gray-900">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  Cost Projections (EAC & VAC)
                </CardTitle>
                  <p className="text-sm text-gray-600 mt-1">Historical EAC (time-adjusted CPI×SPI) against BAC and projected variance by baseline</p>
              </CardHeader>
              <CardContent className="p-4">
                {baselines.length >= 2 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* EAC trend (by baseline) */}
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsLineChart data={analytics.trendData.map(d => ({ name: d.name, eac: (currentProject.totalBudget / Math.max((d.cpi || 1) * Math.max(d.spi || 1, 0.1), 0.1)), bac: currentProject.totalBudget }))} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={11} angle={-25} textAnchor="end" height={40} />
                          <YAxis domain={[0, 'dataMax']} tickFormatter={(v) => `$${(v/1000000).toFixed(1)}M`} fontSize={11} allowDecimals={false} />
                          <Tooltip formatter={(v, n) => [typeof v === 'number' ? `$${Math.round(v).toLocaleString()}` : v, n === 'eac' ? 'EAC' : 'BAC']} labelFormatter={(l) => `Baseline ${l}`} />
                          <Legend />
                          {/* BAC reference line */}
                          <ReferenceLine y={currentProject.totalBudget} stroke="#6b7280" strokeDasharray="4 2" label={{ value: 'BAC', position: 'right', fill: '#6b7280', fontSize: 11 }} />
                          <Line type="monotone" dataKey="bac" stroke="#6b7280" strokeDasharray="4 2" name="BAC" dot={false} />
                          <Line type="monotone" dataKey="eac" stroke="#10b981" strokeWidth={2} name="EAC" dot={{ r: 2 }}>
                            <LabelList dataKey="eac" position="top" formatter={(v: number) => `$${Math.round(v/1000)}k`} fontSize={10} />
                          </Line>
                        </RechartsLineChart>
                      </ResponsiveContainer>
                    </div>

                    {/* VAC vs BAC bar */}
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsBarChart data={analytics.trendData.map(d => { const eac = currentProject.totalBudget / Math.max((d.cpi || 1) * Math.max(d.spi || 1, 0.1), 0.1); const vac = currentProject.totalBudget - eac; return { name: d.name, vacPos: vac > 0 ? vac : 0, vacNeg: vac < 0 ? vac : 0 }; })} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" fontSize={11} angle={-25} textAnchor="end" height={40} />
                          <YAxis domain={['dataMin', 'dataMax']} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} fontSize={11} allowDecimals={false} />
                          <Tooltip formatter={(v, n) => [typeof v === 'number' ? `$${Math.round(v).toLocaleString()}` : v, n === 'vacPos' ? 'VAC (Under)' : 'VAC (Over)']} labelFormatter={(l) => `Baseline ${l}`} />
                          <Legend />
                          {/* Zero baseline for VAC */}
                          <ReferenceLine y={0} stroke="#9ca3af" />
                          <Bar dataKey="vacPos" name="VAC (Under)" fill="#10b981">
                            <LabelList dataKey="vacPos" position="top" formatter={(v: number) => v ? `+$${Math.round(v/1000)}k` : ''} fontSize={10} />
                          </Bar>
                          <Bar dataKey="vacNeg" name="VAC (Over)" fill="#ef4444">
                            <LabelList dataKey="vacNeg" position="bottom" formatter={(v: number) => v ? `$${Math.round(v/1000)}k` : ''} fontSize={10} />
                          </Bar>
                        </RechartsBarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-gray-600">Create at least 2 baselines to view EAC/VAC charts.</div>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="text-sm text-gray-600">Switch to PM view to see detailed cost projections.</div>
          )}
        </TabsContent>
      </Tabs>
      )}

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
                  <div className="text-sm text-gray-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <strong>PMI Earned Schedule:</strong> ES = PD × (EV ÷ BAC); AT = elapsed days; SPI(t) = ES ÷ AT; TEAC = PD ÷ SPI(t)
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                      Earned Schedule Inputs
                    </h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>Project Start:</strong> {new Date(currentProject.startDate).toLocaleDateString()}</div>
                        <div><strong>Original End:</strong> {projectedCompletion.originalEnd.toLocaleDateString()}</div>
                        <div><strong>Planned Duration (PD):</strong> {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24))} days</div>
                      </div>
                      <div className="space-y-1">
                        <div>{(() => {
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
                        })()}</div>
                        <div><strong>Current Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: TEAC Calculation */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                      Time Estimate At Completion (TEAC)
                    </h4>
                    <div className="text-sm space-y-3">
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
                      <div className="bg-blue-50 p-2 rounded font-mono text-sm text-blue-700">
                        Projected Duration = {projectedCompletion.projectedDuration} days
                      </div>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 font-mono text-sm font-bold text-blue-900">
                        Projected End = {new Date(currentProject.startDate).toLocaleDateString()} + {Math.round((projectedCompletion.originalEnd.getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24) / (earnedValueMetrics.schedulePerformanceIndex || 1.0))} days = {projectedCompletion.projectedEnd.toLocaleDateString()}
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
                {selected.spi < 0.8 ? (
                  <>
                    <p>• <strong>Immediate Action Required:</strong> Schedule recovery plan needed</p>
                    <p>• Consider resource reallocation or scope adjustments</p>
                    <p>• Implement fast-tracking or crashing techniques</p>
                    <p>• Increase monitoring frequency to daily/weekly</p>
                  </>
                ) : selected.spi < 0.95 ? (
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
                  <span className="font-medium">${(() => {
                    if (earnedValueMetrics) {
                      // PMI Standard EAC = AC + ((BAC - EV) / CPI)
                      const actualCost = earnedValueMetrics.actualCost || 0;
                      const earnedValue = earnedValueMetrics.earnedValue || 0;
                      const budgetAtCompletion = currentProject.totalBudget;
                      const cpi = earnedValueMetrics.costPerformanceIndex || 1.0;
                      const eac = actualCost + ((budgetAtCompletion - earnedValue) / Math.max(cpi, 0.1));
                      return (eac / 1000000).toFixed(2);
                    } else {
                      // Fallback: Use baseline simplified calculation
                      return ((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) / 1000000).toFixed(2);
                    }
                  })()}M</span>
                </div>
                <div className="flex justify-between">
                  <span>Budget Variance at Completion:</span>
                  <span className={`font-bold ${
                    (() => {
                      if (earnedValueMetrics) {
                        const actualCost = earnedValueMetrics.actualCost || 0;
                        const earnedValue = earnedValueMetrics.earnedValue || 0;
                        const budgetAtCompletion = currentProject.totalBudget;
                        const cpi = earnedValueMetrics.costPerformanceIndex || 1.0;
                        const eac = actualCost + ((budgetAtCompletion - earnedValue) / Math.max(cpi, 0.1));
                        const vac = budgetAtCompletion - eac;
                        return vac > 0 ? 'text-green-600' : 'text-red-600';
                      } else {
                        const eac = currentProject.totalBudget / Math.max(selected.cpi, 0.1);
                        const vac = currentProject.totalBudget - eac;
                        return vac > 0 ? 'text-green-600' : 'text-red-600';
                      }
                    })()
                  }`}>
                    {(() => {
                      if (earnedValueMetrics) {
                        const actualCost = earnedValueMetrics.actualCost || 0;
                        const earnedValue = earnedValueMetrics.earnedValue || 0;
                        const budgetAtCompletion = currentProject.totalBudget;
                        const cpi = earnedValueMetrics.costPerformanceIndex || 1.0;
                        const eac = actualCost + ((budgetAtCompletion - earnedValue) / Math.max(cpi, 0.1));
                        const vac = budgetAtCompletion - eac;
                        return `${vac > 0 ? '+' : ''}${(vac / 1000).toFixed(0)}k`;
                      } else {
                        const eac = currentProject.totalBudget / Math.max(selected.cpi, 0.1);
                        const vac = currentProject.totalBudget - eac;
                        return `${vac > 0 ? '+' : ''}${(vac / 1000).toFixed(0)}k`;
                      }
                    })()}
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
                      <div className="font-medium text-gray-700">Formula: EAC = AC + ((BAC - EV) ÷ CPI)</div>
                      <div className="bg-green-50 p-2 rounded font-mono text-sm text-green-700">
                        EAC = ${formatCurrencyWhole(earnedValueMetrics.actualCost || 0)} + (($
                        {formatCurrencyWhole(currentProject.totalBudget || 0)} - ${formatCurrencyWhole(earnedValueMetrics.earnedValue || 0)}) ÷ {earnedValueMetrics.costPerformanceIndex?.toFixed(3) || '1.000'})
                      </div>
                      <div className="bg-green-50 p-2 rounded font-mono text-sm text-green-700">
                        EAC = ${formatCurrencyWhole(earnedValueMetrics.actualCost || 0)} + (${formatCurrencyWhole((currentProject.totalBudget - earnedValueMetrics.earnedValue) || 0)} ÷ {earnedValueMetrics.costPerformanceIndex?.toFixed(3) || '1.000'})
                      </div>
                      <div className="bg-green-50 p-2 rounded font-mono text-sm text-green-700">
                        EAC = ${formatCurrencyWhole(earnedValueMetrics.actualCost || 0)} + ${formatCurrencyWhole(((currentProject.totalBudget - earnedValueMetrics.earnedValue) / earnedValueMetrics.costPerformanceIndex) || 0)}
                      </div>
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 font-mono text-sm font-bold text-green-900">
                        EAC = ${formatCurrencyWhole((earnedValueMetrics.actualCost + ((currentProject.totalBudget - earnedValueMetrics.earnedValue) / earnedValueMetrics.costPerformanceIndex)) || 0)} = ${((earnedValueMetrics.actualCost + ((currentProject.totalBudget - earnedValueMetrics.earnedValue) / earnedValueMetrics.costPerformanceIndex)) / 1000000)?.toFixed(2) || '0'}M
                      </div>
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
                      <div className="bg-green-50 p-2 rounded font-mono text-sm text-green-700">
                        VAC = ${formatCurrencyWhole(currentProject.totalBudget || 0)} - ${formatCurrencyWhole((earnedValueMetrics.actualCost + ((currentProject.totalBudget - earnedValueMetrics.earnedValue) / earnedValueMetrics.costPerformanceIndex)) || 0)}
                      </div>
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3 font-mono text-sm font-bold text-green-900">
                        VAC = ${formatCurrencyWhole((currentProject.totalBudget - (earnedValueMetrics.actualCost + ((currentProject.totalBudget - earnedValueMetrics.earnedValue) / earnedValueMetrics.costPerformanceIndex))) || 0)} = ${((currentProject.totalBudget - (earnedValueMetrics.actualCost + ((currentProject.totalBudget - earnedValueMetrics.earnedValue) / earnedValueMetrics.costPerformanceIndex))) / 1000)?.toFixed(0) || '0'}k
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
                selected.cpi < 0.8 ? 'text-red-900' :
                selected.cpi < 0.95 ? 'text-orange-900' :
                'text-green-900'
              }`}>
                Recommended Actions
              </h3>
              <div className={`text-sm space-y-1 ${
                selected.cpi < 0.8 ? 'text-red-800' :
                selected.cpi < 0.95 ? 'text-orange-800' :
                'text-green-800'
              }`}>
                {selected.cpi < 0.8 ? (
                  <>
                    <p>• <strong>Critical Cost Control:</strong> Immediate intervention required</p>
                    <p>• Review all expenditures and identify cost reduction opportunities</p>
                    <p>• Consider value engineering or scope optimization</p>
                    <p>• Implement strict change control processes</p>
                    <p>• Daily cost monitoring and weekly budget reviews</p>
                  </>
                ) : selected.cpi < 0.95 ? (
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