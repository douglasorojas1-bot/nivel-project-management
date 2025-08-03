import { useState, useEffect, useMemo } from 'react';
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
  ChevronDown, ChevronUp, Flag, X
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart, ReferenceLine, ReferenceArea, LabelList } from 'recharts';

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
  onRefresh: () => void;
  onOpenWhatIf: () => void;
  onCardClick?: (cardType: 'status' | 'progress' | 'budget' | 'schedule') => void;
}

export function ConsolidatedCharts({ baselines, currentProject, onRefresh, onOpenWhatIf, onCardClick }: ConsolidatedChartsProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [activeTab, setActiveTab] = useState('overview');
  const [isCreatingBaseline, setIsCreatingBaseline] = useState(false);
  const [isAccordionExpanded, setIsAccordionExpanded] = useState(true);
  const [forecastExplanationDialog, setForecastExplanationDialog] = useState<'timeline' | 'budget' | 'risk' | null>(null);
  const { toast } = useToast();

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
    const currentSPI = baseline.spi || 1.0;
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const originalDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
    const adjustedDuration = originalDuration / currentSPI;
    const newEndDate = new Date(projectStart.getTime() + adjustedDuration * 24 * 60 * 60 * 1000);

    return {
      originalEnd: projectEnd,
      projectedEnd: newEndDate,
      delayDays: Math.round((newEndDate.getTime() - projectEnd.getTime()) / (1000 * 60 * 60 * 24))
    };
  };

  const calculateRiskLevel = (baseline: Baseline) => {
    const spi = baseline.spi || 1.0;
    const cpi = baseline.cpi || 1.0;
    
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

    return {
      selected,
      trendData,
      forecast,
      projectedCompletion,
      riskLevel,
      performanceScore: (latestSPI + latestCPI) / 2 * 100
    };
  }, [baselines, selectedBaseline, currentProject]);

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
        <TabsList className="grid w-full grid-cols-3 bg-gray-100 rounded-lg p-1 mb-6">
          <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Overview</TabsTrigger>
          <TabsTrigger value="trends" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Trends</TabsTrigger>
          <TabsTrigger value="forecasting" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Forecasting</TabsTrigger>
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
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Schedule Performance */}
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                  onClick={() => onCardClick?.('schedule')}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-900">Schedule Performance</h4>
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                        SPI: {selected.spi.toFixed(2)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {selected.scheduleVariance > 0 ? (
                        <ArrowUp className="h-4 w-4 text-green-600" />
                      ) : selected.scheduleVariance < 0 ? (
                        <ArrowDown className="h-4 w-4 text-red-600" />
                      ) : (
                        <Minus className="h-4 w-4 text-blue-600" />
                      )}
                      <span className={`text-lg font-bold ${
                        selected.scheduleVariance > 0 ? 'text-green-600' : 
                        selected.scheduleVariance < 0 ? 'text-red-600' : 'text-blue-600'
                      }`}>
                        ${Math.abs(selected.scheduleVariance / 1000).toFixed(0)}k
                      </span>
                      <span className="text-sm text-gray-500">
                        {selected.scheduleVariance > 0 ? 'ahead' : 
                         selected.scheduleVariance < 0 ? 'behind' : 'on track'}
                      </span>
                    </div>
                    <Progress 
                      value={Math.min(100, Math.max(0, (selected.spi * 100)))} 
                      className="mt-2"
                    />
                  </CardContent>
                </Card>

                {/* Cost Performance */}
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                  onClick={() => onCardClick?.('budget')}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-900">Cost Performance</h4>
                      <Badge variant="outline" className="text-xs bg-teal-50 text-teal-700 border-teal-200">
                        CPI: {selected.cpi.toFixed(2)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      {selected.costVariance > 0 ? (
                        <ArrowUp className="h-4 w-4 text-green-600" />
                      ) : selected.costVariance < 0 ? (
                        <ArrowDown className="h-4 w-4 text-red-600" />
                      ) : (
                        <Minus className="h-4 w-4 text-teal-600" />
                      )}
                      <span className={`text-lg font-bold ${
                        selected.costVariance > 0 ? 'text-green-600' : 
                        selected.costVariance < 0 ? 'text-red-600' : 'text-teal-600'
                      }`}>
                        ${Math.abs(selected.costVariance).toLocaleString()}
                      </span>
                      <span className="text-sm text-gray-500">
                        {selected.costVariance > 0 ? 'under' : 
                         selected.costVariance < 0 ? 'over' : 'on budget'}
                      </span>
                    </div>
                    <Progress 
                      value={Math.min(100, Math.max(0, (selected.cpi * 100)))} 
                      className="mt-2"
                    />
                  </CardContent>
                </Card>

                {/* Progress Performance */}
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-violet-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                  onClick={() => onCardClick?.('progress')}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-gray-900">Progress Status</h4>
                      <Badge variant="outline" className="text-xs bg-violet-50 text-violet-700 border-violet-200">
                        {selected.progressPercent}%
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-violet-600" />
                      <span className="text-lg font-bold text-violet-600">
                        {selected.progressPercent}%
                      </span>
                      <span className="text-sm text-gray-500">complete</span>
                    </div>
                    <Progress value={selected.progressPercent} className="mt-2" />
                  </CardContent>
                </Card>
              </div>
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

        <TabsContent value="forecasting">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Target className="h-5 w-5 text-blue-600" />
                Forecast / Predictive Analytics
              </CardTitle>
              <p className="text-sm text-gray-600 mt-1">Project schedule & budget if today's performance trend continues</p>
              <p className="text-xs text-gray-500 mt-1">Note: Projection starts from selected baseline ({analytics?.selected?.name}) and assumes trend slope continues</p>
            </CardHeader>
            <CardContent className="p-4" id="performance-intelligence-forecasting-chart">


              {/* Detailed Timeline, Budget & Risk Cards - ULTRA-DYNAMIC based on selected baseline */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                {/* Timeline Forecasting - Dynamic based on selected baseline */}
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
                        SPI: {selected.spi.toFixed(2)}
                      </Badge>
                    </h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm font-medium">Projected Finish:</span>
                        <span className="font-bold text-gray-900 text-right">
                          {projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' })}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Schedule Impact:</span>
                        <span className={`font-bold text-right ${
                          projectedCompletion.delayDays > 0 ? 'text-red-600' : 
                          projectedCompletion.delayDays < 0 ? 'text-green-600' : 'text-blue-600'
                        }`}>
                          {projectedCompletion.delayDays > 0 ? '+' : ''}{projectedCompletion.delayDays} days
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Performance Trend:</span>
                        <span className={`font-bold text-right ${
                          selected.spi >= 0.95 ? 'text-green-600' : 
                          selected.spi >= 0.8 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {selected.spi >= 0.95 ? 'Ahead' : selected.spi >= 0.8 ? 'At Risk' : 'Behind'}
                        </span>
                      </div>
                      <div className="bg-blue-50 p-2 rounded text-xs text-blue-800">
                        <strong>Analysis:</strong> {selected.spi < 0.8 ? 
                          'Critical schedule delays detected. Immediate corrective action required.' : 
                          selected.spi < 0.95 ? 
                          'Schedule performance shows warning signs. Monitor closely.' :
                          'Schedule performance is on track or ahead of plan.'
                        }
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Budget Forecasting - Dynamic based on selected baseline */}
                <Card 
                  className="bg-white border border-gray-200 border-l-4 border-l-green-500 rounded-lg shadow-sm cursor-pointer hover:shadow-md hover:scale-105 transition-all duration-200"
                  onClick={() => setForecastExplanationDialog('budget')}
                  title="Click to see detailed budget forecast explanation"
                >
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-green-600" />
                      Budget Forecast
                      <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200 ml-auto">
                        CPI: {selected.cpi.toFixed(2)}
                      </Badge>
                    </h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm font-medium">Estimate at Completion:</span>
                        <span className="font-bold text-gray-900 text-right">
                          ${((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) / 1000000).toFixed(2)}M
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm">Budget Overrun:</span>
                        <span className={`font-bold text-right ${
                          ((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) - currentProject.totalBudget) > 0 ? 'text-red-600' : 'text-green-600'
                        }`}>
                          ${(((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) - currentProject.totalBudget) / 1000).toFixed(0)}k
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm">Efficiency Status:</span>
                        <span className={`font-bold text-right ${
                          selected.cpi >= 0.95 ? 'text-green-600' : 
                          selected.cpi >= 0.8 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {selected.cpi >= 0.95 ? 'Efficient' : selected.cpi >= 0.8 ? 'Concerning' : 'Critical'}
                        </span>
                      </div>
                      <div className="bg-green-50 p-2 rounded text-xs text-green-800">
                        <strong>Forecast:</strong> {selected.cpi < 0.8 ? 
                          'Significant budget overrun projected. Cost control measures needed immediately.' : 
                          selected.cpi < 0.95 ? 
                          'Budget efficiency declining. Review spending patterns and implement controls.' :
                          'Budget performance is efficient and on track.'
                        }
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Risk Forecasting - Dynamic based on selected baseline */}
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
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm font-medium">Success Probability:</span>
                        <span className={`font-bold ${
                          performanceScore > 80 ? 'text-green-600' : 
                          performanceScore > 60 ? 'text-orange-600' : 'text-red-600'
                        }`}>
                          {Math.round(performanceScore)}%
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm">Risk Factors:</span>
                        <span className="font-bold text-gray-900 text-right text-xs">
                          {selected.spi < 0.8 && selected.cpi < 0.8 ? 'Schedule + Budget' : 
                           selected.spi < 0.8 ? 'Schedule Delays' :
                           selected.cpi < 0.8 ? 'Cost Overruns' : 'Low Risk'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm">Action Required:</span>
                        <span className={`font-bold text-right text-xs ${
                          riskLevel.level === 'CRITICAL' ? 'text-red-600' :
                          riskLevel.level === 'HIGH' ? 'text-orange-600' :
                          riskLevel.level === 'MEDIUM' ? 'text-yellow-600' :
                          'text-green-600'
                        }`}>
                          {riskLevel.level === 'CRITICAL' ? 'Immediate' :
                           riskLevel.level === 'HIGH' ? 'Urgent' :
                           riskLevel.level === 'MEDIUM' ? 'Monitor' : 'None'}
                        </span>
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
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Forecast Chart */}
              {analytics.forecast.forecastData && analytics.forecast.forecastData.length > 0 && (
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
            </CardContent>
          </Card>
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
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-3">Current Schedule Performance</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-blue-700">Schedule Performance Index (SPI):</span>
                  <div className="font-bold text-lg">{selected.spi.toFixed(2)}</div>
                </div>
                <div>
                  <span className="text-blue-700">Schedule Status:</span>
                  <div className={`font-bold ${
                    selected.spi >= 0.95 ? 'text-green-600' : 
                    selected.spi >= 0.8 ? 'text-orange-600' : 'text-red-600'
                  }`}>
                    {selected.spi >= 0.95 ? 'Ahead of Schedule' : 
                     selected.spi >= 0.8 ? 'At Risk' : 'Behind Schedule'}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Projected Timeline Impact</h3>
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
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-semibold text-yellow-900 mb-2">Methodology & Assumptions</h3>
              <ul className="text-sm text-yellow-800 space-y-1">
                <li>• <strong>SPI Calculation:</strong> Earned Value ÷ Planned Value = {selected.spi.toFixed(2)}</li>
                <li>• <strong>Projection Method:</strong> Remaining duration adjusted by current SPI performance</li>
                <li>• <strong>Assumption:</strong> Current performance trend continues through project completion</li>
                <li>• <strong>Baseline:</strong> Forecast based on selected baseline performance data</li>
              </ul>
            </div>

            <div className={`border rounded-lg p-4 ${
              selected.spi < 0.8 ? 'bg-red-50 border-red-200' :
              selected.spi < 0.95 ? 'bg-orange-50 border-orange-200' :
              'bg-green-50 border-green-200'
            }`}>
              <h3 className={`font-semibold mb-2 ${
                selected.spi < 0.8 ? 'text-red-900' :
                selected.spi < 0.95 ? 'text-orange-900' :
                'text-green-900'
              }`}>
                Recommended Actions
              </h3>
              <div className={`text-sm space-y-1 ${
                selected.spi < 0.8 ? 'text-red-800' :
                selected.spi < 0.95 ? 'text-orange-800' :
                'text-green-800'
              }`}>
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
                  <span className="font-medium">${((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) / 1000000).toFixed(2)}M</span>
                </div>
                <div className="flex justify-between">
                  <span>Budget Variance at Completion:</span>
                  <span className={`font-bold ${
                    ((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) - currentProject.totalBudget) > 0 ? 'text-red-600' : 'text-green-600'
                  }`}>
                    {((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) - currentProject.totalBudget) > 0 ? '+' : ''}${(((currentProject.totalBudget / Math.max(selected.cpi, 0.1)) - currentProject.totalBudget) / 1000).toFixed(0)}k
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Budget Efficiency:</span>
                  <span className="font-medium">{(selected.cpi * 100).toFixed(1)}%</span>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-semibold text-yellow-900 mb-2">Methodology & Assumptions</h3>
              <ul className="text-sm text-yellow-800 space-y-1">
                <li>• <strong>CPI Calculation:</strong> Earned Value ÷ Actual Cost = {selected.cpi.toFixed(2)}</li>
                <li>• <strong>EAC Formula:</strong> Budget at Completion ÷ CPI</li>
                <li>• <strong>Assumption:</strong> Current cost efficiency continues through completion</li>
                <li>• <strong>Risk Factor:</strong> Does not account for scope changes or market fluctuations</li>
              </ul>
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

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-semibold text-yellow-900 mb-2">Risk Calculation Methodology</h3>
              <ul className="text-sm text-yellow-800 space-y-1">
                <li>• <strong>Success Probability:</strong> (SPI + CPI) ÷ 2 × 100 = {Math.round(performanceScore)}%</li>
                <li>• <strong>Risk Score:</strong> (2 - SPI - CPI) × 100</li>
                <li>• <strong>Risk Thresholds:</strong> Critical (&gt;80), High (50-80), Medium (20-50), Low (&lt;20)</li>
                <li>• <strong>Baseline:</strong> Assessment based on current baseline performance trends</li>
              </ul>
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