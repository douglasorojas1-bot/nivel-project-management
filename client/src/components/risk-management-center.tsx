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

interface RiskManagementCenterProps {
  tasks: Task[];
  riskCounts: { Critical: number; High: number; Medium: number };
  onOpenDrawer: () => void;
}

interface RiskMetrics {
  totalRisks: number;
  criticalRisks: number;
  highRisks: number;
  mediumRisks: number;
  lowRisks: number;
  riskExposure: number;
  riskTrend: 'increasing' | 'stable' | 'decreasing';
  categoryBreakdown: {
    schedule: number;
    budget: number;
    quality: number;
    resource: number;
    external: number;
  };
}

export function RiskManagementCenter({ tasks, riskCounts, onOpenDrawer }: RiskManagementCenterProps) {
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
    // Use same calculation as dashboard for consistency
    const atRiskTasks = tasks
      .map(task => {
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
        
        // Task is at risk if behind schedule or over budget
        const isAtRisk = progressGap > 15 || budgetOverrunPercent > 20;
        
        if (!isAtRisk) return null;
        
        // Determine risk level - same logic as dashboard
        let riskLevel = 'Medium';
        if (progressGap > 30 || budgetOverrunPercent > 50) {
          riskLevel = 'Critical';
        } else if (progressGap > 20 || budgetOverrunPercent > 30) {
          riskLevel = 'High';
        }
        
        // Calculate risk exposure
        let riskExposure = 0;
        if (riskLevel === 'Critical') {
          riskExposure = budgetAllocated * 0.5; // 50% of budget at risk
        } else if (riskLevel === 'High') {
          riskExposure = budgetAllocated * 0.3; // 30% of budget at risk
        } else {
          riskExposure = budgetAllocated * 0.1; // 10% of budget at risk
        }
        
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
          riskExposure,
          category
        };
      })
      .filter((task): task is NonNullable<typeof task> => task !== null);
    
    const criticalCount = atRiskTasks.filter(t => t.riskLevel === 'Critical').length;
    const highCount = atRiskTasks.filter(t => t.riskLevel === 'High').length;
    const mediumCount = atRiskTasks.filter(t => t.riskLevel === 'Medium').length;
    const lowCount = 0;
    
    const totalExposure = atRiskTasks.reduce((sum, t) => sum + t.riskExposure, 0);
    
    // Simple trend detection (would be more sophisticated with historical data)
    const trend = criticalCount > 0 ? 'increasing' : highCount > 2 ? 'stable' : 'decreasing';
    
    // Category breakdown
    const categoryBreakdown = atRiskTasks.reduce((acc, t) => {
      acc[t.category]++;
      return acc;
    }, { schedule: 0, budget: 0, quality: 0, resource: 0, external: 0 } as RiskMetrics['categoryBreakdown']);
    
    return {
      totalRisks: atRiskTasks.length,
      criticalRisks: criticalCount,
      highRisks: highCount,
      mediumRisks: mediumCount,
      lowRisks: lowCount,
      riskExposure: totalExposure,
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {riskCounts.Critical > 0 && (
                <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-br from-red-50 via-red-100/80 to-red-200/40 dark:from-red-950/40 dark:via-red-900/30 dark:to-red-800/20 border-2 border-red-200/50 dark:border-red-700/50 shadow-lg hover:shadow-xl transition-all duration-300">
                  {/* Subtle background pattern */}
                  <div className="absolute inset-0 bg-gradient-to-br from-transparent via-red-100/20 to-red-200/30 dark:from-transparent dark:via-red-900/10 dark:to-red-800/20" />
                  
                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative flex items-center justify-center">
                        {/* Main icon with enhanced design */}
                        <div className="w-12 h-12 bg-gradient-to-br from-red-500 via-red-600 to-red-700 rounded-2xl shadow-xl flex items-center justify-center ring-4 ring-red-100 dark:ring-red-900/30">
                          <AlertTriangle className="w-6 h-6 text-white drop-shadow-md" />
                        </div>
                        {/* Enhanced pulse indicator */}
                        <div className="absolute -top-2 -right-2">
                          <div className="w-5 h-5 bg-red-500 rounded-full flex items-center justify-center animate-pulse shadow-lg ring-2 ring-white dark:ring-red-900">
                            <div className="w-2 h-2 bg-white rounded-full" />
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex flex-col">
                        <div className="text-lg font-bold text-red-800 dark:text-red-100 mb-1">Critical Risks</div>
                        <div className="text-sm text-red-700 dark:text-red-200 font-medium">
                          Immediate attention required
                        </div>
                      </div>
                    </div>
                    
                    {/* Enhanced count display */}
                    <div className="flex items-center justify-center w-16 h-16 bg-white dark:bg-red-950/50 rounded-2xl shadow-inner border-2 border-red-100 dark:border-red-800/50">
                      <div className="text-3xl font-black text-red-600 dark:text-red-400 drop-shadow-lg">
                        {riskCounts.Critical}
                      </div>
                    </div>
                  </div>
                </div>
              )}
              {riskCounts.High > 0 && (
                <div className="relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-amber-50 via-amber-100/60 to-amber-200/30 dark:from-amber-950/30 dark:via-amber-900/20 dark:to-amber-800/15 border border-amber-200/50 dark:border-amber-700/40 shadow-md hover:shadow-lg transition-all duration-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-amber-500 via-amber-600 to-amber-700 rounded-xl shadow-md flex items-center justify-center ring-2 ring-amber-100 dark:ring-amber-900/20">
                        <AlertTriangle className="w-4.5 h-4.5 text-white drop-shadow-sm" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-amber-800 dark:text-amber-100">High Risks</div>
                        <div className="text-xs text-amber-700 dark:text-amber-300 font-medium">Requires monitoring</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-center w-12 h-12 bg-white dark:bg-amber-950/40 rounded-xl shadow-inner border border-amber-100 dark:border-amber-800/40">
                      <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{riskCounts.High}</div>
                    </div>
                  </div>
                </div>
              )}
              {riskCounts.Medium > 0 && (
                <div className="relative overflow-hidden p-3 rounded-xl bg-gradient-to-br from-yellow-50 via-yellow-100/60 to-yellow-200/30 dark:from-yellow-950/30 dark:via-yellow-900/20 dark:to-yellow-800/15 border border-yellow-200/50 dark:border-yellow-700/40 shadow-md hover:shadow-lg transition-all duration-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-gradient-to-br from-yellow-500 via-yellow-600 to-yellow-700 rounded-lg shadow-md flex items-center justify-center ring-2 ring-yellow-100 dark:ring-yellow-900/20">
                        <Clock className="w-4 h-4 text-white drop-shadow-sm" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-yellow-800 dark:text-yellow-100">Medium Risks</div>
                        <div className="text-xs text-yellow-700 dark:text-yellow-300 font-medium">Track progress</div>
                      </div>
                    </div>
                    <div className="flex items-center justify-center w-10 h-10 bg-white dark:bg-yellow-950/40 rounded-lg shadow-inner border border-yellow-100 dark:border-yellow-800/40">
                      <div className="text-xl font-black text-yellow-600 dark:text-yellow-400">{riskCounts.Medium}</div>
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

        {/* Risk Exposure - Refined Design */}
        {riskMetrics.riskExposure > 0 && (
          <div className="space-y-3 p-4 rounded-xl bg-slate-50/50 dark:bg-slate-800/30 border border-slate-200/50 dark:border-slate-700/50">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-medium text-muted-foreground">Financial Risk Exposure</span>
              </div>
              <span className="text-sm font-bold text-red-600 dark:text-red-400">
                {formatCurrency(riskMetrics.riskExposure)}
              </span>
            </div>
            <Progress 
              value={(riskMetrics.riskExposure / 875000) * 100} 
              className="h-2.5 bg-slate-200 dark:bg-slate-700"
            />
            <div className="text-xs text-muted-foreground">
              {Math.round((riskMetrics.riskExposure / 875000) * 100)}% of total budget at risk
            </div>
          </div>
        )}

        {/* Risk Categories - Improved Visual Hierarchy */}
        {riskMetrics.totalRisks > 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-hierarchy-primary">Risk Categories</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(riskMetrics.categoryBreakdown).map(([category, count]) => (
                count > 0 && (
                  <div
                    key={category}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm"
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