import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Shield, 
  TrendingUp, 
  AlertTriangle, 
  XCircle, 
  ChevronRight,
  Activity,
  DollarSign,
  Clock,
  Users,
  Cloud,
  CheckCircle
} from 'lucide-react';
import { Task } from '@shared/schema';
import { RiskCalculator, getRiskStyle } from '@/lib/risk-config';
import { calculateDynamicTaskStatus } from '@/lib/dynamic-behavior-engine';

interface RiskManagementCenterProps {
  tasks: Task[];
  riskCounts: { Critical: number; High: number; Medium: number };
  onOpenDrawer: () => void;
  adaptiveThresholds?: any;
  projectContext?: any;
}

interface RiskMetrics {
  totalRisks: number;
  criticalRisks: number;
  highRisks: number;
  mediumRisks: number;
  lowRisks: number;
  riskTrend: 'increasing' | 'stable' | 'decreasing';
  categoryBreakdown: {
    schedule: number;
    budget: number;
    quality: number;
    resource: number;
    external: number;
  };
}

export function RiskManagementCenter({ 
  tasks, 
  riskCounts, 
  onOpenDrawer,
  adaptiveThresholds,
  projectContext
}: RiskManagementCenterProps) {
  const [expandedView, setExpandedView] = useState(false);

  const calculateExpectedProgress = (task: Task): number => {
    const start = new Date(task.startDate);
    const end = new Date(task.endDate);
    const now = new Date();
    
    if (now < start) return 0;
    if (now > end) return 100;
    
    const totalDuration = end.getTime() - start.getTime();
    const elapsed = now.getTime() - start.getTime();
    return Math.round((elapsed / totalDuration) * 100);
  };

  // Calculate comprehensive risk metrics - unified with dashboard calculation
  const riskMetrics = useMemo((): RiskMetrics => {
    // Use adaptive thresholds if available, otherwise fallback to default calculation
    const atRiskTasks = tasks
      .map(task => {
        // Use dynamic status calculation if adaptive thresholds available
        if (adaptiveThresholds && projectContext) {
          const dynamicStatus = calculateDynamicTaskStatus(task, adaptiveThresholds);
          return { 
            task, 
            riskLevel: dynamicStatus === 'critical' ? 'critical' : 
                      dynamicStatus === 'at-risk' ? 'high' : 'low',
            dynamicStatus,
            category: 'schedule' as keyof RiskMetrics['categoryBreakdown']
          };
        }
        
        // Fallback to original calculation
        const startDate = new Date(task.startDate);
        const endDate = new Date(task.endDate);
        const now = new Date();
        
        // Calculate expected progress based on elapsed time
        const totalDuration = endDate.getTime() - startDate.getTime();
        const elapsedDuration = Math.max(0, now.getTime() - startDate.getTime());
        const timeElapsed = Math.min(1, elapsedDuration / totalDuration);
        
        // Handle future tasks
        const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
        const actualProgress = task.progressPercent || 0;
        const progressGap = expectedProgress - actualProgress;
        
        // Calculate budget risk
        const budgetAllocated = parseFloat(task.estimatedCost || '0');
        const budgetUsed = parseFloat(task.actualCost || '0');
        const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;
        
        // Task is at risk if above medium threshold
        const scheduleRisk = RiskCalculator.calculateScheduleRisk(progressGap);
        const budgetRisk = RiskCalculator.calculateBudgetRisk(budgetOverrunPercent);
        const isAtRisk = scheduleRisk !== 'low' || budgetRisk !== 'low';
        
        if (!isAtRisk) return null;
        
        // Determine risk level using centralized calculator
        const { level } = RiskCalculator.calculateCompositeRisk(progressGap, budgetOverrunPercent);
        const riskLevel = level.charAt(0).toUpperCase() + level.slice(1); // Capitalize for consistency
        

        
        // Categorize risk type
        let category: keyof RiskMetrics['categoryBreakdown'] = 'schedule';
        if (budgetOverrunPercent > progressGap) {
          category = 'budget';
        } else if (task.name.toLowerCase().includes('quality') || task.name.toLowerCase().includes('inspection')) {
          category = 'quality';
        } else if (task.name.toLowerCase().includes('resource') || task.name.toLowerCase().includes('staff')) {
          category = 'resource';
        } else if (task.name.toLowerCase().includes('weather') || task.name.toLowerCase().includes('permit')) {
          category = 'external';
        }
        
        return { 
          ...task,
          progressGap: Math.round(progressGap),
          expectedProgress: Math.round(expectedProgress),
          budgetOverrunPercent: Math.round(budgetOverrunPercent),
          riskLevel,
          category
        };
      })
      .filter((task): task is NonNullable<typeof task> => task !== null);
    
    const criticalCount = atRiskTasks.filter(t => t.riskLevel === 'Critical').length;
    const highCount = atRiskTasks.filter(t => t.riskLevel === 'High').length;
    const mediumCount = atRiskTasks.filter(t => t.riskLevel === 'Medium').length;
    const lowCount = 0;
    

    
    // Simple trend detection (would be more sophisticated with historical data)
    const trend = criticalCount > 0 ? 'increasing' : highCount > 2 ? 'stable' : 'decreasing';
    
    // Category breakdown
    const categoryBreakdownInit: RiskMetrics['categoryBreakdown'] = { schedule: 0, budget: 0, quality: 0, resource: 0, external: 0 };
    const categoryBreakdown = atRiskTasks.reduce((acc, t) => {
      const key = (t as any).category as keyof RiskMetrics['categoryBreakdown'];
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, categoryBreakdownInit);
    
    return {
      totalRisks: atRiskTasks.length,
      criticalRisks: criticalCount,
      highRisks: highCount,
      mediumRisks: mediumCount,
      lowRisks: lowCount,
      riskTrend: trend,
      categoryBreakdown
    };
  }, [tasks]);

  const getRiskTrendIcon = () => {
    switch (riskMetrics.riskTrend) {
      case 'increasing':
        return <TrendingUp className="h-4 w-4 text-red-500" />;
      case 'decreasing':
        return <TrendingUp className="h-4 w-4 text-green-500 rotate-180" />;
      default:
        return <Activity className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getRiskCategoryIcon = (category: keyof RiskMetrics['categoryBreakdown']) => {
    switch (category) {
      case 'schedule':
        return <Clock className="h-4 w-4" />;
      case 'budget':
        return <DollarSign className="h-4 w-4" />;
      case 'quality':
        return <Shield className="h-4 w-4" />;
      case 'resource':
        return <Users className="h-4 w-4" />;
      case 'external':
        return <Cloud className="h-4 w-4" />;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Card className="card-depth overflow-hidden border-slate-200 dark:border-slate-700 shadow-sm" data-risk-center>
      <CardHeader className="bg-gradient-to-br from-slate-50/50 to-slate-100/50 dark:from-slate-800/30 dark:to-slate-900/30 border-b border-slate-200/50 dark:border-slate-700/50">
        <CardTitle className="text-lg text-hierarchy-primary flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl shadow-sm flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="font-semibold">Risk Management</div>
              <div className="text-xs text-muted-foreground font-normal">Project Health Monitor</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {getRiskTrendIcon()}
            <span className="text-xs text-muted-foreground capitalize">{riskMetrics.riskTrend}</span>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5 space-y-5">
        {/* Risk Summary - Professional Grid Layout */}
        <div className="space-y-4">
          {(riskCounts.Critical > 0 || riskCounts.High > 0 || riskCounts.Medium > 0) ? (
            <div className="flex flex-col gap-3">
              {riskCounts.Critical > 0 && (
                <div className="block w-full">
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-shrink-0">
                        <div className="w-8 h-8 bg-red-500 rounded-md flex items-center justify-center">
                          <span className="text-white text-sm font-black">!</span>
                        </div>
                        <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-600 rounded-full animate-pulse" />
                      </div>
                      <span className="text-xs font-semibold text-red-800 dark:text-red-200 whitespace-nowrap">Critical Risks: {riskCounts.Critical}</span>
                    </div>
                  </div>
                </div>
              )}
              {riskCounts.High > 0 && (
                <div className="block w-full">
                  <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 bg-amber-500 rounded-md flex items-center justify-center">
                        <AlertTriangle className="w-3 h-3 text-white" />
                      </div>
                      <span className="text-xs font-semibold text-amber-800 dark:text-amber-200">High Risks: {riskCounts.High}</span>
                    </div>
                  </div>
                </div>
              )}
              {riskCounts.Medium > 0 && (
                <div className="block w-full">
                  <div className="p-2.5 rounded-lg bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-200 dark:border-yellow-800 shadow-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-yellow-500 rounded-md flex items-center justify-center">
                        <Clock className="w-2.5 h-2.5 text-white" />
                      </div>
                      <span className="text-xs font-semibold text-yellow-800 dark:text-yellow-200">Medium Risks: {riskCounts.Medium}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center p-6 rounded-xl bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-900/20 border border-green-200/30 dark:border-green-800/30">
              <div className="flex items-center gap-3 text-green-700 dark:text-green-300">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">All systems operational</span>
              </div>
            </div>
          )}
        </div>



        {/* Risk Categories - Improved Visual Hierarchy */}
        {riskMetrics.totalRisks > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-hierarchy-primary">Risk Categories</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(riskMetrics.categoryBreakdown).map(([category, count]) => (
                count > 0 && (
                  <div
                    key={category}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-card border border-border shadow-sm"
                  >
                    <div className="text-slate-500 dark:text-slate-400">
                      {getRiskCategoryIcon(category as keyof RiskMetrics['categoryBreakdown'])}
                    </div>
                    <span className="text-sm font-medium text-hierarchy-primary capitalize">{category}</span>
                    <Badge variant="secondary" className="text-xs">{count}</Badge>
                  </div>
                )
              ))}
            </div>
          </div>
        )}

        {/* Professional Call to Action */}
        <div className="pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
          {riskMetrics.totalRisks === 0 ? (
            <Button
              onClick={onOpenDrawer}
              variant="outline"
              className="w-full justify-between hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <span>Risk Assessment Complete</span>
              </div>
              <ChevronRight className="h-4 w-4 opacity-50" />
            </Button>
          ) : (
            <Button
              onClick={onOpenDrawer}
              variant={riskMetrics.criticalRisks > 0 ? "destructive" : "default"}
              className="w-full justify-between"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" />
                <span>Review {riskMetrics.totalRisks} Risk{riskMetrics.totalRisks > 1 ? 's' : ''}</span>
              </div>
              <ChevronRight className="h-4 w-4 opacity-75" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}