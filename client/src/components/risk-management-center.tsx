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
  Cloud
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
    <Card className="card-depth overflow-hidden" data-risk-center>
      <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20">
        <CardTitle className="text-lg text-hierarchy-primary flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-red-500 rounded-lg flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            Risk Management Center
          </div>
          <div className="flex items-center gap-2">
            {getRiskTrendIcon()}
            <span className="text-sm text-muted-foreground">{riskMetrics.riskTrend}</span>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 space-y-4">
        {/* Risk Summary */}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {riskCounts.Critical > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/30 border-2 border-red-600">
                <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
                <span className="text-sm font-semibold text-red-700 dark:text-red-400">
                  CRITICAL: {riskCounts.Critical}
                </span>
              </div>
            )}
            {riskCounts.High > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-orange-100 dark:bg-orange-900/30 border-2 border-orange-500">
                <div className="w-2 h-2 bg-orange-500 rounded-full" />
                <span className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                  HIGH: {riskCounts.High}
                </span>
              </div>
            )}
            {riskCounts.Medium > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 border-2 border-yellow-500">
                <div className="w-2 h-2 bg-yellow-500 rounded-full" />
                <span className="text-sm font-semibold text-yellow-700 dark:text-yellow-400">
                  MEDIUM: {riskCounts.Medium}
                </span>
              </div>
            )}
          </div>
          <div className="flex justify-end">
            <Button
              onClick={onOpenDrawer}
              variant="ghost"
              size="sm"
              className="text-sm"
            >
              View All
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>

        {/* Risk Exposure */}
        {riskMetrics.riskExposure > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Risk Exposure</span>
              <span className="text-sm font-semibold text-red-600">
                {formatCurrency(riskMetrics.riskExposure)}
              </span>
            </div>
            <Progress 
              value={(riskMetrics.riskExposure / 875000) * 100} 
              className="h-2"
            />
          </div>
        )}

        {/* Risk Categories */}
        {riskMetrics.totalRisks > 0 && (
          <div className="grid grid-cols-5 gap-2">
            {Object.entries(riskMetrics.categoryBreakdown).map(([category, count]) => (
              count > 0 && (
                <div
                  key={category}
                  className="flex flex-col items-center p-2 rounded-lg bg-gray-50 dark:bg-gray-800"
                >
                  {getRiskCategoryIcon(category as keyof RiskMetrics['categoryBreakdown'])}
                  <span className="text-xs mt-1">{count}</span>
                </div>
              )
            ))}
          </div>
        )}

        {/* Call to Action */}
        {riskMetrics.totalRisks === 0 ? (
          <Button
            onClick={onOpenDrawer}
            variant="outline"
            className="w-full"
          >
            <Shield className="h-4 w-4 mr-2" />
            No Active Risks - View Risk History
          </Button>
        ) : (
          <Button
            onClick={onOpenDrawer}
            variant={riskMetrics.criticalRisks > 0 ? "destructive" : "default"}
            className="w-full"
          >
            <AlertTriangle className="h-4 w-4 mr-2" />
            Manage {riskMetrics.totalRisks} Active Risk{riskMetrics.totalRisks > 1 ? 's' : ''}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}