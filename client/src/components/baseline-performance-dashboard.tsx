import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { 
  TrendingUp, TrendingDown, AlertTriangle, Target, Calendar, DollarSign, 
  Activity, Zap, BarChart3, LineChart, PieChart, Clock, CheckCircle2,
  AlertCircle, XCircle, Sparkles, ArrowUp, ArrowDown, Minus, Loader2, Calculator,
  ChevronDown, ChevronUp, Flag
} from 'lucide-react';
import { LineChart as RechartsLineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart, BarChart, Bar, PieChart as RechartsPieChart, Cell } from 'recharts';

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

interface BaselinePerformanceDashboardProps {
  baselines: Baseline[];
  currentProject: CurrentProject;
  onRefresh: () => void;
  onOpenWhatIf: (scheduleVariance: number, costVariance: number) => void;
}

export function BaselinePerformanceDashboard({ 
  baselines, 
  currentProject, 
  onRefresh, 
  onOpenWhatIf 
}: BaselinePerformanceDashboardProps) {
  const [selectedBaseline, setSelectedBaseline] = useState<string>('');
  const [activeTab, setActiveTab] = useState('overview');
  const [aiInsights, setAiInsights] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCreatingBaseline, setIsCreatingBaseline] = useState(false);
  const [showExplanationDialog, setShowExplanationDialog] = useState(false);
  const [isAccordionExpanded, setIsAccordionExpanded] = useState(false);
  
  // REFINEMENT #4: Role-based collapsible sections
  // Removed userRole state - no longer needed after toggle removal
  const [isBaselineComparisonExpanded, setIsBaselineComparisonExpanded] = useState(false);
  const [isPredictiveAnalyticsExpanded, setIsPredictiveAnalyticsExpanded] = useState(false);
  
  // Drill-in detail expansion states for forecast cards
  const [isTimelineDetailExpanded, setIsTimelineDetailExpanded] = useState(false);
  const [isBudgetDetailExpanded, setIsBudgetDetailExpanded] = useState(false);
  const [isRiskDetailExpanded, setIsRiskDetailExpanded] = useState(false);
interface ExplanationData {
  metric: string;
  value: number;
  description: string;
  calculation: string;
  title?: string;
  score?: string;
  explanation?: string;
  details?: string[];
}

  const [explanationData, setExplanationData] = useState<ExplanationData | null>(null);
  const { toast } = useToast();

  // Set initial baseline
  useEffect(() => {
    console.log('🔄 Baseline selection effect:', {
      baselinesLength: baselines.length,
      selectedBaseline,
      firstBaseline: baselines[0]?.id,
      allBaselines: baselines.map(b => ({ id: b.id, name: b.name, spi: b.spi, cpi: b.cpi }))
    });
    
    if (baselines.length > 0) {
      const targetBaseline = baselines.find(b => b.isActive) || baselines[0];
      if (!selectedBaseline || !baselines.find(b => b.id === selectedBaseline)) {
        console.log('🎯 Setting baseline to:', targetBaseline.id);
        setSelectedBaseline(targetBaseline.id);
      }
    }
  }, [baselines]);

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
      console.log('🚀 Creating baseline for project:', currentProject.name);
      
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
        console.log('✅ Baseline created successfully:', result.baseline);
        // Refresh the baselines list and set as selected
        await onRefresh();
        setSelectedBaseline(result.baseline.id);
      } else {
        throw new Error(result.error || 'Failed to create baseline');
      }
    } catch (error) {
      console.error('❌ Baseline creation failed:', error);
      toast({
        title: "Creation Failed",
        description: error instanceof Error ? error.message : "Failed to create baseline",
        variant: "destructive",
      });
    } finally {
      setIsCreatingBaseline(false);
    }
  };

  // Helper functions for baseline analytics (must be defined before useMemo)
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

  const calculateScheduleCompression = (baseline: Baseline) => {
    const spi = baseline.spi || 1.0;
    
    if (spi >= 1.0) return { compressionDays: 0, method: 'On Schedule' };
    
    // PMI Standard: Time to complete remaining work at current performance rate
    // Formula: (Work Remaining) / Current SPI = Time needed to complete
    const remainingWork = 1.0 - (baseline.progressPercent / 100);
    const currentPerformanceRate = spi;
    
    // Calculate schedule compression opportunities using industry methods
    const timeAtCurrentRate = remainingWork / currentPerformanceRate;
    const plannedTimeRemaining = remainingWork; // Assuming linear planned completion
    const additionalTimeNeeded = timeAtCurrentRate - plannedTimeRemaining;
    
    // Convert to days (approximate - varies by project duration)
    const compressionDays = Math.round(additionalTimeNeeded * 100); // Rough estimate for display
    
    return {
      compressionDays: Math.max(0, compressionDays),
      method: 'Fast-tracking & Resource Optimization'
    };
  };

  const calculateVarianceImpact = (baseline: Baseline) => {
    // Schedule variance is already in dollars, cost variance is in dollars
    const scheduleImpact = Math.abs(baseline.scheduleVariance || 0);
    const costImpact = Math.abs(baseline.costVariance || 0);
    return {
      total: scheduleImpact + costImpact,
      schedule: scheduleImpact,
      cost: costImpact
    };
  };

  // Open explanation dialog for performance cards
  const openExplanationDialog = (cardType: string, baseline: Baseline) => {
    let explanationContent = {};
    
    switch (cardType) {
      case 'performance':
        explanationContent = {
          title: 'Performance Score Calculation',
          score: Math.round(((baseline.spi + baseline.cpi) / 2) * 100),
          calculation: `(SPI + CPI) ÷ 2 × 100 = (${baseline.spi.toFixed(3)} + ${baseline.cpi.toFixed(3)}) ÷ 2 × 100`,
          explanation: 'Combines schedule and cost performance indices. Values above 100% indicate better-than-planned performance, while below 100% shows performance issues.',
          details: [
            `Schedule Performance Index (SPI): ${baseline.spi.toFixed(3)}`,
            `Cost Performance Index (CPI): ${baseline.cpi.toFixed(3)}`,
            `Average Performance: ${((baseline.spi + baseline.cpi) / 2).toFixed(3)}`
          ]
        };
        break;
      case 'delay':
        const projectedCompletion = calculateProjectedCompletion(baseline, currentProject);
        explanationContent = {
          title: 'Projected Delay Calculation',
          score: projectedCompletion.delayDays,
          calculation: `Original Duration ÷ SPI - Original Duration = ${Math.round((new Date(currentProject.endDate).getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24))} ÷ ${baseline.spi.toFixed(3)} - ${Math.round((new Date(currentProject.endDate).getTime() - new Date(currentProject.startDate).getTime()) / (1000 * 60 * 60 * 24))}`,
          explanation: 'Based on current Schedule Performance Index (SPI), projects the additional time needed to complete all work. Uses industry-standard earned value methodology.',
          details: [
            `Current SPI: ${baseline.spi.toFixed(3)}`,
            `Original End Date: ${new Date(currentProject.endDate).toLocaleDateString()}`,
            `Projected End Date: ${projectedCompletion.projectedEnd.toLocaleDateString()}`,
            `Additional Days Needed: ${projectedCompletion.delayDays}`
          ]
        };
        break;
      case 'variance':
        const varianceImpact = calculateVarianceImpact(baseline);
        explanationContent = {
          title: 'Variance Impact Calculation',
          score: `$${Math.round(varianceImpact.total / 1000)}k`,
          calculation: `|Schedule Variance| + |Cost Variance| = $${Math.round(varianceImpact.schedule / 1000)}k + $${Math.round(varianceImpact.cost / 1000)}k`,
          explanation: 'Total financial impact of schedule and cost variances. Schedule variance represents work that should have been completed vs. actual progress.',
          details: [
            `Schedule Variance: $${Math.round(varianceImpact.schedule / 1000)}k`,
            `Cost Variance: $${Math.round(varianceImpact.cost / 1000)}k`,
            `Combined Impact: $${Math.round(varianceImpact.total / 1000)}k`,
            `Schedule variance = Earned Value - Planned Value`,
            `Cost variance = Earned Value - Actual Cost`
          ]
        };
        break;
      case 'recovery':
        const compression = calculateScheduleCompression(baseline);
        const remainingWork = 1.0 - (baseline.progressPercent / 100);
        const currentSPI = baseline.spi.toFixed(3);
        explanationContent = {
          title: 'Schedule Compression Analysis',
          score: `${compression.compressionDays} days`,
          calculation: `Time at Current Rate = (Remaining Work ÷ Current SPI) = ${(remainingWork * 100).toFixed(1)}% ÷ ${currentSPI}`,
          explanation: 'PMI-standard schedule compression analysis using fast-tracking and resource optimization techniques. Based on current Schedule Performance Index (SPI) and remaining work.',
          details: [
            `Remaining Work: ${(remainingWork * 100).toFixed(1)}%`,
            `Current SPI: ${currentSPI} (${currentSPI < "1.0" ? "Behind Schedule" : "On Schedule"})`,
            `Compression Method: ${compression.method}`,
            `Industry Technique: Fast-tracking parallel activities and resource optimization`,
            `Schedule Recovery Needed: ${compression.compressionDays} days`
          ]
        };
        break;
    }
    
    setExplanationData(explanationContent as ExplanationData);
    setShowExplanationDialog(true);
  };

  // Advanced baseline analytics (must be defined before functions that use it)
  const analytics = useMemo(() => {
    if (!baselines.length) return null;

    const selected = baselines.find(b => b.id === selectedBaseline) || baselines[0];
    
    if (process.env.NODE_ENV === 'development') {
      console.log('📊 Baseline Analytics Debug:', {
        selectedBaseline,
        selectedId: selected?.id,
        selectedSPI: selected?.spi,
        selectedCPI: selected?.cpi,
        selectedData: selected,
        allBaselines: baselines
      });
    }
    
    // Performance trend analysis
    const sortedBaselines = [...baselines].sort((a, b) => 
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );

    const trendData = sortedBaselines.map((baseline, index) => ({
      name: `Baseline ${index + 1}`,
      date: new Date(baseline.createdAt).toLocaleDateString(),
      spi: baseline.spi || 1.0,
      cpi: baseline.cpi || 1.0,
      progress: baseline.progressPercent || 0,
      scheduleVariance: baseline.scheduleVariance || 0,
      costVariance: (baseline.costVariance || 0) / 1000 // Convert to thousands
    }));

    // Predictive analytics
    const latestSPI = selected.spi || 1.0;
    const latestCPI = selected.cpi || 1.0;
    const projectedCompletion = calculateProjectedCompletion(selected, currentProject);
    const riskLevel = calculateRiskLevel(selected);
    const scheduleCompression = calculateScheduleCompression(selected);

    return {
      selected,
      trendData,
      projectedCompletion,
      riskLevel,
      scheduleCompression,
      performanceScore: (latestSPI + latestCPI) / 2 * 100,
      varianceImpact: calculateVarianceImpact(selected)
    };
  }, [baselines, selectedBaseline, currentProject]);

  const generateAIInsights = async () => {
    if (!analytics?.selected) return;
    
    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/ai/analyze-variance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baselineId: analytics.selected.id,
          project: currentProject,
          currentBaseline: analytics.selected,
          analytics: {
            trendData: analytics.trendData,
            projectedCompletion: analytics.projectedCompletion,
            riskLevel: analytics.riskLevel,
            performanceScore: analytics.performanceScore,
            scheduleCompression: analytics.scheduleCompression
          }
        })
      });
      
      const data = await response.json();
      setAiInsights(data.summary);
    } catch (error) {
      console.error('AI insights error:', error);
      setAiInsights('Unable to generate insights at this time.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!analytics) {
    console.log('❌ No analytics available:', {
      baselines: baselines || [],
      selectedBaseline,
      analyticsIsNull: !analytics,
      baselinesLength: baselines?.length || 0
    });
    return (
      <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <CardContent className="p-8 text-center">
          <Target className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Performance Data</h3>
          <p className="text-gray-600 mb-6">Create baselines to enable advanced performance analytics</p>
          <Button 
            onClick={createBaseline} 
            disabled={isCreatingBaseline}
            className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
            title="Create baseline snapshot to track future performance"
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

  const { selected, trendData, projectedCompletion, riskLevel, performanceScore, varianceImpact } = analytics;

  return (
    <div className="space-y-6">
      {/* Executive Summary Header - White Card with Light Gray Border */}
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
                riskLevel.level === 'Critical' ? 'bg-red-100 text-red-800' :
                riskLevel.level === 'High' ? 'bg-orange-100 text-orange-800' :
                'bg-green-100 text-green-800'
              }`}>
                {riskLevel.level} RISK
              </Badge>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* REFINEMENT #1: Removed redundant KPI cards - they're now pinned at top level in Executive Metrics Grid */}

      {/* Main Dashboard Tabs - Collapsible Sections */}
      {isAccordionExpanded && (
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3 bg-gray-100 rounded-lg p-1 mb-6">
          <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Overview</TabsTrigger>
          <TabsTrigger value="trends" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Trends</TabsTrigger>
          <TabsTrigger value="forecasting" className="data-[state=active]:bg-white data-[state=active]:text-gray-900 data-[state=active]:shadow-sm text-gray-600">Forecasting</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Collapsible Baseline Comparison - White Card */}
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader 
              className="cursor-pointer p-4"
              onClick={() => setIsBaselineComparisonExpanded(!isBaselineComparisonExpanded)}
            >
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-gray-900">
                  <Calendar className="h-5 w-5 text-blue-600" />
                  Baseline Comparison
                  {isBaselineComparisonExpanded ? <ChevronUp className="h-4 w-4 ml-2 text-gray-600" /> : <ChevronDown className="h-4 w-4 ml-2 text-gray-600" />}
                </CardTitle>
                {!isBaselineComparisonExpanded && (
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-gray-500">Click to expand comparison details</span>
                  </div>
                )}
              </div>
            </CardHeader>
            {isBaselineComparisonExpanded && (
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
                    className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
                    title="Create new baseline snapshot from current project state"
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
                {/* Schedule Performance - White Card with Blue Accent */}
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

                {/* Cost Performance - White Card with Teal Accent */}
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

                {/* Progress Performance - White Card with Violet Accent */}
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

              {/* REFINEMENT #3: Removed scattered AI button - centralized in AI Hub */}
              </CardContent>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="trends" className="space-y-6">
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader className="p-4">
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <LineChart className="h-5 w-5 text-blue-600" />
                Performance Trends
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {/* REFINEMENT #2: Auto-hide empty charts when <2 data points */}
              {trendData && trendData.length >= 2 ? (
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <RechartsLineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line 
                        type="monotone" 
                        dataKey="spi" 
                        stroke="#2563eb" 
                        strokeWidth={3}
                        name="Schedule Performance"
                      />
                      <Line 
                        type="monotone" 
                        dataKey="cpi" 
                        stroke="#16a34a" 
                        strokeWidth={3}
                        name="Cost Performance"
                      />
                    </RechartsLineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="text-center py-12">
                  <LineChart className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 text-lg font-medium">Trend data coming as soon as we hit two milestones</p>
                  <p className="text-gray-400 text-sm mt-2">Create additional baselines to see performance trends over time</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="forecasting" className="space-y-6">
          {/* Collapsible Predictive Analytics - White Card */}
          <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
            <CardHeader 
              className="cursor-pointer p-4"
              onClick={() => setIsPredictiveAnalyticsExpanded(!isPredictiveAnalyticsExpanded)}
            >
              <CardTitle className="flex items-center gap-2 text-gray-900">
                <Target className="h-5 w-5 text-blue-600" />
                Predictive Analytics
                {isPredictiveAnalyticsExpanded ? <ChevronUp className="h-4 w-4 ml-2 text-gray-600" /> : <ChevronDown className="h-4 w-4 ml-2 text-gray-600" />}
              </CardTitle>
              {!isPredictiveAnalyticsExpanded && (
                <p className="text-sm text-gray-500 mt-1">
                  AI-enhanced forecasting based on current performance trends and historical data
                </p>
              )}
            </CardHeader>
            {isPredictiveAnalyticsExpanded && (
              <CardContent className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Timeline Forecasting - White Card with Blue Accent */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-blue-600" />
                      Timeline Forecast
                    </h4>
                    
                    {/* Headline Impact - Toned Down Callout */}
                    <div className="mb-4 p-3 bg-white border-l-4 border-l-blue-500 border-b border-gray-100">
                      <div className="flex items-start gap-2">
                        <Flag className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                        <p className="text-gray-900 font-medium text-sm">
                          This delay pushes completion into {projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}—plan for handover in {projectedCompletion.projectedEnd.toLocaleDateString('en-US', { month: 'long' })}.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-blue-700 text-sm">Schedule Impact:</span>
                        <span className="font-bold text-red-600">+{projectedCompletion.delayDays} days</span>
                      </div>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsTimelineDetailExpanded(!isTimelineDetailExpanded)}
                        className="w-full justify-between text-blue-700 hover:bg-blue-100"
                      >
                        Learn more
                        <ChevronDown className={`h-4 w-4 transition-transform ${isTimelineDetailExpanded ? 'rotate-180' : ''}`} />
                      </Button>
                      
                      {isTimelineDetailExpanded && (
                        <div className="space-y-2 pt-2 border-t border-blue-200">
                          <div className="flex justify-between items-center">
                            <span className="text-blue-700 text-sm">Original End:</span>
                            <span className="font-medium">{projectedCompletion.originalEnd.toLocaleDateString()}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-blue-700 text-sm">Projected End:</span>
                            <span className="font-medium text-orange-600">{projectedCompletion.projectedEnd.toLocaleDateString()}</span>
                          </div>
                          <div className="mt-3 p-2 bg-blue-50 rounded text-xs text-blue-800">
                            Based on current SPI of {selected.spi.toFixed(2)} and performance trends
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Budget Forecasting - White Card with Teal Accent */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-teal-600" />
                      Budget Forecast
                    </h4>
                    
                    {/* Headline Impact - Toned Down Callout */}
                    <div className="mb-4 p-3 bg-white border-l-4 border-l-teal-500 border-b border-gray-100">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-orange-600 mt-0.5 flex-shrink-0" />
                        <p className="text-gray-900 font-medium text-sm">
                          You'll need an extra ${Math.round((selected.totalBudget / selected.cpi) - selected.totalBudget).toLocaleString()}k—consider a scope review or contingency draw.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-green-700 text-sm">Budget Impact:</span>
                        <span className="font-bold text-red-600">+${Math.round((selected.totalBudget / selected.cpi) - selected.totalBudget).toLocaleString()}</span>
                      </div>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsBudgetDetailExpanded(!isBudgetDetailExpanded)}
                        className="w-full justify-between text-green-700 hover:bg-green-100"
                      >
                        Learn more
                        <ChevronDown className={`h-4 w-4 transition-transform ${isBudgetDetailExpanded ? 'rotate-180' : ''}`} />
                      </Button>
                      
                      {isBudgetDetailExpanded && (
                        <div className="space-y-2 pt-2 border-t border-green-200">
                          <div className="flex justify-between items-center">
                            <span className="text-green-700 text-sm">Original Budget:</span>
                            <span className="font-medium">${selected.totalBudget.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-green-700 text-sm">Projected Final:</span>
                            <span className="font-medium text-red-600">${Math.round(selected.totalBudget / selected.cpi).toLocaleString()}</span>
                          </div>
                          <div className="mt-3 p-2 bg-green-50 rounded text-xs text-green-800">
                            Based on current CPI of {selected.cpi.toFixed(2)} and cost trends
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Risk Forecasting - White Card with Red Accent */}
                <Card className="bg-white border border-gray-200 border-l-4 border-l-red-500 rounded-lg shadow-sm">
                  <CardContent className="p-4">
                    <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-600" />
                      Risk Forecast
                    </h4>
                    
                    {/* Headline Impact - Toned Down Callout */}
                    <div className="mb-4 p-3 bg-white border-l-4 border-l-red-500 border-b border-gray-100">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 flex-shrink-0" />
                        <p className="text-gray-900 font-medium text-sm">
                          At {Math.round(performanceScore)}% success probability, flag this project for leadership escalation.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 text-sm">Success Probability:</span>
                        <span className="font-bold text-orange-600">{Math.round(performanceScore)}%</span>
                      </div>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsRiskDetailExpanded(!isRiskDetailExpanded)}
                        className="w-full justify-between text-gray-700 hover:bg-gray-50"
                      >
                        Learn more
                        <ChevronDown className={`h-5 w-5 transition-transform ${isRiskDetailExpanded ? 'rotate-180' : ''}`} />
                      </Button>
                      
                      {isRiskDetailExpanded && (
                        <div className="space-y-2 pt-2 border-t border-red-200">
                          <div className="flex justify-between items-center">
                            <span className="text-red-700 text-sm">Risk Level:</span>
                            <Badge className={`${riskLevel.bgColor} ${riskLevel.color}`}>
                              {riskLevel.level}
                            </Badge>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-red-700 text-sm">Recovery Time:</span>
                            <span className="font-medium">{analytics.scheduleCompression.compressionDays} days</span>
                          </div>
                          <div className="mt-3 p-2 bg-red-50 rounded text-xs text-red-800">
                            Predictive analysis based on current performance indicators
                          </div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Forecasting Chart - White Card */}
              <Card className="mt-6 bg-white border border-gray-200 rounded-lg shadow-sm">
                <CardHeader className="p-4">
                  <CardTitle className="flex items-center gap-2 text-gray-900">
                    <LineChart className="h-5 w-5 text-blue-600" />
                    Performance Trajectory
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  {/* REFINEMENT #2: Auto-hide empty charts when <2 data points */}
                  {trendData && trendData.length >= 2 ? (
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip 
                            formatter={(value: number, name: string) => [
                              typeof value === 'number' ? value.toFixed(3) : value,
                              name
                            ]}
                          />
                          <Legend />
                          <Area
                            type="monotone"
                            dataKey="spi"
                            stackId="1"
                            stroke="#2563eb"
                            fill="#3b82f6"
                            fillOpacity={0.3}
                            name="Schedule Performance"
                          />
                          <Area
                            type="monotone"
                            dataKey="cpi"
                            stackId="2"
                            stroke="#16a34a"
                            fill="#22c55e"
                            fillOpacity={0.3}
                            name="Cost Performance"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <LineChart className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500 text-lg font-medium">Trend data coming as soon as we hit two milestones</p>
                      <p className="text-gray-400 text-sm mt-2">Create additional baselines to see trajectory analysis over time</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </CardContent>
            )}
          </Card>
        </TabsContent>

{/* Removed AI Insights tab content per user request */}
      </Tabs>
      )}

      {/* Explanation Dialog */}
      <Dialog open={showExplanationDialog} onOpenChange={setShowExplanationDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5 text-primary" />
              {explanationData?.title}
            </DialogTitle>
          </DialogHeader>
          {explanationData && (
            <div className="space-y-4">
              {/* Current Value */}
              <Card className="bg-primary/10">
                <CardContent className="p-4">
                  <div className="text-center">
                    <p className="text-sm text-primary mb-1">Current Value</p>
                    <p className="text-3xl font-bold text-primary">{explanationData.score}</p>
                  </div>
                </CardContent>
              </Card>

              {/* Calculation */}
              <div className="space-y-2">
                <h4 className="font-semibold text-foreground">Calculation Formula:</h4>
                <div className="bg-muted p-3 rounded font-mono text-sm">
                  {explanationData.calculation}
                </div>
              </div>

              {/* Explanation */}
              <div className="space-y-2">
                <h4 className="font-semibold text-foreground">What This Means:</h4>
                <p className="text-foreground">{explanationData.explanation}</p>
              </div>

              {/* Detailed Breakdown */}
              <div className="space-y-2">
                <h4 className="font-semibold text-foreground">Detailed Breakdown:</h4>
                <ul className="space-y-1">
                  {explanationData.details?.map((detail: string, index: number) => (
                    <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                      <span className="text-primary mt-1">•</span>
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}