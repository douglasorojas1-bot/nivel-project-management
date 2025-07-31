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
  ChevronDown, ChevronUp, Flag
} from 'lucide-react';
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
  baselines: Baseline[];
  currentProject: CurrentProject;
  onRefresh: () => void;
  onOpenWhatIf: (scheduleVariance: number, costVariance: number) => void;
}

export function ConsolidatedCharts({ 
  baselines, 
  currentProject, 
  onRefresh, 
  onOpenWhatIf 
}: ConsolidatedChartsProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [activeTab, setActiveTab] = useState('overview');
  const [isCreatingBaseline, setIsCreatingBaseline] = useState(false);
  const [isAccordionExpanded, setIsAccordionExpanded] = useState(true);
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
    const riskScore = (2 - spi - cpi) * 100;
    
    if (riskScore > 80) return { level: 'CRITICAL', color: 'text-red-600', bgColor: 'bg-red-100' };
    if (riskScore > 50) return { level: 'HIGH', color: 'text-orange-600', bgColor: 'bg-orange-100' };
    if (riskScore > 20) return { level: 'MEDIUM', color: 'text-yellow-600', bgColor: 'bg-yellow-100' };
    return { level: 'LOW', color: 'text-green-600', bgColor: 'bg-green-100' };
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

  // Custom tooltip formatter for enhanced context
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-semibold text-gray-900 mb-2">{label}</p>
          {payload.map((entry: any, index: number) => (
            <div key={index} className="mb-1">
              <p className="text-sm" style={{ color: entry.color }}>
                <span className="font-medium">{entry.dataKey.toUpperCase()}: </span>
                <span className="font-bold">{entry.value.toFixed(3)}</span>
              </p>
              {entry.dataKey === 'spi' && (
                <p className="text-xs text-gray-600 ml-2">
                  Schedule: ${data.scheduleVarianceDollars?.toLocaleString()} {data.isScheduleAhead ? 'ahead' : 'behind'}
                </p>
              )}
              {entry.dataKey === 'cpi' && (
                <p className="text-xs text-gray-600 ml-2">
                  Cost: ${data.costVarianceDollars?.toLocaleString()} {data.isCostUnder ? 'under' : 'over'}
                </p>
              )}
            </div>
          ))}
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
        costVariance: (baseline.costVariance || 0) / 1000, // Convert to thousands
        // Enhanced data for tooltips
        scheduleVarianceDollars: Math.abs(baseline.scheduleVariance || 0),
        costVarianceDollars: Math.abs(baseline.costVariance || 0),
        isScheduleAhead: (baseline.scheduleVariance || 0) > 0,
        isCostUnder: (baseline.costVariance || 0) > 0
      };
    });

    // TEMPORARY DEBUG: Add mock data if not enough baselines for testing export
    if (trendData.length < 2) {
      trendData = [
        { 
          name: 'Nov 01', 
          rawDate: '2024-11-01T00:00:00.000Z',
          spi: 0.95, 
          cpi: 1.02, 
          progress: 25, 
          scheduleVariance: -15000, 
          costVariance: 8,
          scheduleVarianceDollars: 15000,
          costVarianceDollars: 8000,
          isScheduleAhead: false,
          isCostUnder: true
        },
        { 
          name: 'Dec 01', 
          rawDate: '2024-12-01T00:00:00.000Z',
          spi: 0.89, 
          cpi: 0.96, 
          progress: 42, 
          scheduleVariance: -28000, 
          costVariance: -12,
          scheduleVarianceDollars: 28000,
          costVarianceDollars: 12000,
          isScheduleAhead: false,
          isCostUnder: false
        },
        { 
          name: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), 
          rawDate: new Date().toISOString(),
          spi: selected.spi || 0.92, 
          cpi: selected.cpi || 0.94, 
          progress: selected.progressPercent || 55, 
          scheduleVariance: selected.scheduleVariance || -35000, 
          costVariance: (selected.costVariance || -18000) / 1000,
          scheduleVarianceDollars: Math.abs(selected.scheduleVariance || 35000),
          costVarianceDollars: Math.abs(selected.costVariance || 18000),
          isScheduleAhead: (selected.scheduleVariance || 0) > 0,
          isCostUnder: (selected.costVariance || 0) > 0
        }
      ];
    }

    // Predictive analytics
    const latestSPI = selected.spi || 1.0;
    const latestCPI = selected.cpi || 1.0;
    const projectedCompletion = calculateProjectedCompletion(selected, currentProject);
    const riskLevel = calculateRiskLevel(selected);

    return {
      selected,
      trendData,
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
                <Card className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm">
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
                <Card className="bg-white border border-gray-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm">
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
                <Card className="bg-white border border-gray-200 border-l-4 border-l-violet-500 rounded-lg shadow-sm">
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
                Performance Trends
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="h-80" id="performance-intelligence-trends-chart">
              {/* TEMPORARY DEBUG: Force show charts for testing export */}
              {trendData && (trendData.length >= 2 || true) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={trendData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                      {/* Performance Zones - Subtle Background */}
                      <ReferenceArea y1={0.9} y2={1.0} fill="#22c55e" fillOpacity={0.1} />
                      <ReferenceArea y1={0.8} y2={0.9} fill="#eab308" fillOpacity={0.1} />
                      <ReferenceArea y1={0} y2={0.8} fill="#ef4444" fillOpacity={0.1} />
                      
                      {/* Reference Line at 1.0 - "On-Plan" */}
                      <ReferenceLine y={1.0} stroke="#6b7280" strokeDasharray="4 4" strokeWidth={1}>
                        <text x="95%" y={1.0} textAnchor="end" fontSize={11} fill="#6b7280" dy="-5">
                          On-Plan
                        </text>
                      </ReferenceLine>
                      
                      {/* Lighter Grid Lines */}
                      <CartesianGrid strokeDasharray="2 2" stroke="#e5e7eb" strokeOpacity={0.5} />
                      
                      {/* Enhanced X-Axis with dates */}
                      <XAxis 
                        dataKey="name" 
                        fontSize={11}
                        tickLine={false}
                        axisLine={{ stroke: '#e5e7eb' }}
                      />
                      
                      {/* Y-Axis with Performance Index Label */}
                      <YAxis 
                        domain={[0, 1.0]}
                        fontSize={11}
                        tickLine={false}
                        axisLine={{ stroke: '#e5e7eb' }}
                        label={{ 
                          value: 'Performance Index (SPI/CPI)', 
                          angle: -90, 
                          position: 'insideLeft',
                          style: { textAnchor: 'middle', fontSize: '12px', fill: '#374151' }
                        }}
                      />
                      
                      {/* Custom Enhanced Tooltip */}
                      <Tooltip content={<CustomTooltip />} />
                      
                      {/* Legend positioned in plot area */}
                      <Legend 
                        verticalAlign="top" 
                        align="right"
                        iconType="line"
                        wrapperStyle={{ fontSize: '11px', paddingBottom: '10px' }}
                      />
                      
                      {/* Schedule Performance Line */}
                      <Line 
                        type="monotone" 
                        dataKey="spi" 
                        stroke="#2563eb" 
                        strokeWidth={3}
                        name="Schedule Performance (SPI)"
                        dot={{ fill: '#2563eb', r: 4 }}
                        activeDot={{ r: 6, stroke: '#2563eb', strokeWidth: 2 }}
                      >
                        {/* End-Point Data Labels */}
                        <LabelList 
                          dataKey="spi" 
                          position="top" 
                          formatter={(value: number) => value.toFixed(2)}
                          fontSize={10}
                          fill="#2563eb"
                          offset={8}
                        />
                      </Line>
                      
                      {/* Cost Performance Line */}
                      <Line 
                        type="monotone" 
                        dataKey="cpi" 
                        stroke="#16a34a" 
                        strokeWidth={3}
                        name="Cost Performance (CPI)"
                        dot={{ fill: '#16a34a', r: 4 }}
                        activeDot={{ r: 6, stroke: '#16a34a', strokeWidth: 2 }}
                      >
                        {/* End-Point Data Labels */}
                        <LabelList 
                          dataKey="cpi" 
                          position="bottom" 
                          formatter={(value: number) => value.toFixed(2)}
                          fontSize={10}
                          fill="#16a34a"
                          offset={8}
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
                Predictive Analytics
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4" id="performance-intelligence-forecasting-chart">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Timeline Forecasting */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-blue-600" />
                      Timeline Forecast
                    </h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Schedule Impact:</span>
                        <span className="font-bold text-red-600">+{projectedCompletion.delayDays} days</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Original End:</span>
                        <span className="font-medium">{projectedCompletion.originalEnd.toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Projected End:</span>
                        <span className="font-medium text-orange-600">{projectedCompletion.projectedEnd.toLocaleDateString()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Budget Forecasting */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-teal-600" />
                      Budget Forecast
                    </h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm">Budget Impact:</span>
                        <span className="font-bold text-red-600">+${Math.round((selected.totalBudget / selected.cpi) - selected.totalBudget).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm">Original Budget:</span>
                        <span className="font-medium">${selected.totalBudget.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm">Projected Final:</span>
                        <span className="font-medium text-red-600">${Math.round(selected.totalBudget / selected.cpi).toLocaleString()}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Risk Forecasting */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-red-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                      Risk Forecast
                    </h4>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm">Success Probability:</span>
                        <span className="font-bold text-orange-600">{Math.round(performanceScore)}%</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm">Risk Level:</span>
                        <Badge className={`${riskLevel.bgColor} ${riskLevel.color}`}>
                          {riskLevel.level}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Budget & Schedule Impact Trajectory */}
              <Card className="mt-6 bg-white border border-gray-200 rounded-lg shadow-sm">
                <CardHeader className="p-4">
                  <CardTitle className="flex items-center gap-2 text-gray-900">
                    <DollarSign className="h-5 w-5 text-green-600" />
                    Budget & Schedule Impact Trajectory
                  </CardTitle>
                  <p className="text-sm text-gray-600 mt-1">Cumulative financial and timeline impact over time</p>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="h-80" id="performance-intelligence-forecasting-trajectory-chart">
                  {/* TEMPORARY DEBUG: Force show charts for testing export */}
                  {trendData && (trendData.length >= 2 || true) ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                          {/* Impact Zones */}
                          <ReferenceArea y1={0} y2={0} fill="#22c55e" fillOpacity={0.1} />
                          <ReferenceArea y1={-20} y2={0} fill="#eab308" fillOpacity={0.1} />
                          <ReferenceArea y1={-100} y2={-20} fill="#ef4444" fillOpacity={0.1} />
                          
                          {/* Reference Line at 0 - "On Budget/Schedule" */}
                          <ReferenceLine y={0} stroke="#6b7280" strokeDasharray="4 4" strokeWidth={1}>
                            <text x="95%" y={0} textAnchor="end" fontSize={11} fill="#6b7280" dy="-5">
                              On Budget/Schedule
                            </text>
                          </ReferenceLine>
                          
                          {/* Lighter Grid Lines */}
                          <CartesianGrid strokeDasharray="2 2" stroke="#e5e7eb" strokeOpacity={0.5} />
                          
                          {/* Enhanced X-Axis with dates */}
                          <XAxis 
                            dataKey="name" 
                            fontSize={11}
                            tickLine={false}
                            axisLine={{ stroke: '#e5e7eb' }}
                          />
                          
                          {/* Y-Axis with Variance Label */}
                          <YAxis 
                            fontSize={11}
                            tickLine={false}
                            axisLine={{ stroke: '#e5e7eb' }}
                            label={{ 
                              value: 'Variance Impact ($K)', 
                              angle: -90, 
                              position: 'insideLeft',
                              style: { textAnchor: 'middle', fontSize: '12px', fill: '#374151' }
                            }}
                            tickFormatter={(value) => `$${value}K`}
                          />
                          
                          {/* Custom Enhanced Tooltip for Impact */}
                          <Tooltip 
                            content={({ active, payload, label }: any) => {
                              if (active && payload && payload.length) {
                                const data = payload[0].payload;
                                return (
                                  <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
                                    <p className="font-semibold text-gray-900 mb-2">{label}</p>
                                    {payload.map((entry: any, index: number) => (
                                      <div key={index} className="mb-1">
                                        <p className="text-sm" style={{ color: entry.color }}>
                                          <span className="font-medium">{entry.name}: </span>
                                          <span className="font-bold">${entry.value}K</span>
                                        </p>
                                      </div>
                                    ))}
                                    <p className="text-xs text-gray-600 mt-2 border-t pt-2">
                                      Progress: {data.progress}% complete
                                    </p>
                                  </div>
                                );
                              }
                              return null;
                            }} 
                          />
                          
                          {/* Legend positioned in plot area */}
                          <Legend 
                            verticalAlign="top" 
                            align="right"
                            iconType="rect"
                            wrapperStyle={{ fontSize: '11px', paddingBottom: '10px' }}
                          />
                          
                          {/* Schedule Variance Impact Area */}
                          <Area
                            type="monotone"
                            dataKey="scheduleVariance"
                            stackId="1"
                            stroke="#2563eb"
                            fill="#3b82f6"
                            fillOpacity={0.25}
                            name="Schedule Impact ($K)"
                            strokeWidth={2}
                          >
                            {/* End-Point Data Labels */}
                            <LabelList 
                              dataKey="scheduleVariance" 
                              position="top" 
                              formatter={(value: number) => `$${value.toFixed(0)}K`}
                              fontSize={10}
                              fill="#2563eb"
                              offset={8}
                            />
                          </Area>
                          
                          {/* Cost Variance Impact Area */}
                          <Area
                            type="monotone"
                            dataKey="costVariance"
                            stackId="2"
                            stroke="#16a34a"
                            fill="#22c55e"
                            fillOpacity={0.25}
                            name="Cost Impact ($K)"
                            strokeWidth={2}
                          >
                            {/* End-Point Data Labels */}
                            <LabelList 
                              dataKey="costVariance" 
                              position="bottom" 
                              formatter={(value: number) => `$${value.toFixed(0)}K`}
                              fontSize={10}
                              fill="#16a34a"
                              offset={8}
                            />
                          </Area>
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="text-center py-12">
                        <LineChart className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500 text-lg font-medium">Trend data coming as soon as we hit two milestones</p>
                        <p className="text-gray-400 text-sm mt-2">Create additional baselines to see trajectory analysis over time</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      )}
    </div>
  );
}