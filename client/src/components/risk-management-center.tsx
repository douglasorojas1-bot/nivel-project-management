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

export function RiskManagementCenter({ tasks, onOpenDrawer }: RiskManagementCenterProps) {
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

  // Calculate comprehensive risk metrics
  const riskMetrics = useMemo((): RiskMetrics => {
    const atRiskTasks = tasks.filter(task => task.status === 'at-risk');
    
    // Calculate risk levels based on variance from expected progress
    const risksWithLevels = atRiskTasks.map(task => {
      const expectedProgress = calculateExpectedProgress(task);
      const progressGap = expectedProgress - (task.progressPercent || 0);
      const actualCost = parseFloat(task.actualCost || '0');
      const estimatedCost = parseFloat(task.estimatedCost || '0');
      const costOverrun = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost) * 100 : 0;
      
      let riskLevel: 'Critical' | 'High' | 'Medium' | 'Low' = 'Low';
      let riskExposure = 0;
      
      if (progressGap > 30 || costOverrun > 50) {
        riskLevel = 'Critical';
        riskExposure = estimatedCost * 0.5; // 50% of budget at risk
      } else if (progressGap > 15 || costOverrun > 20) {
        riskLevel = 'High';
        riskExposure = estimatedCost * 0.3; // 30% of budget at risk
      } else if (progressGap > 5 || costOverrun > 5) {
        riskLevel = 'Medium';
        riskExposure = estimatedCost * 0.1; // 10% of budget at risk
      }
      
      // Categorize risk type
      let category: keyof RiskMetrics['categoryBreakdown'] = 'schedule';
      if (costOverrun > progressGap) {
        category = 'budget';
      } else if (task.name.toLowerCase().includes('quality') || task.name.toLowerCase().includes('inspection')) {
        category = 'quality';
      } else if (task.name.toLowerCase().includes('resource') || task.name.toLowerCase().includes('staff')) {
        category = 'resource';
      } else if (task.name.toLowerCase().includes('weather') || task.name.toLowerCase().includes('permit')) {
        category = 'external';
      }
      
      return { riskLevel, riskExposure, category };
    });
    
    const criticalCount = risksWithLevels.filter(r => r.riskLevel === 'Critical').length;
    const highCount = risksWithLevels.filter(r => r.riskLevel === 'High').length;
    const mediumCount = risksWithLevels.filter(r => r.riskLevel === 'Medium').length;
    const lowCount = risksWithLevels.filter(r => r.riskLevel === 'Low').length;
    
    const totalExposure = risksWithLevels.reduce((sum, r) => sum + r.riskExposure, 0);
    
    // Simple trend detection (would be more sophisticated with historical data)
    const trend = criticalCount > 0 ? 'increasing' : highCount > 2 ? 'stable' : 'decreasing';
    
    // Category breakdown
    const categoryBreakdown = risksWithLevels.reduce((acc, r) => {
      acc[r.category]++;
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
            {riskMetrics.criticalRisks > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/30 border-2 border-red-600">
                <div className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />
                <span className="text-sm font-semibold text-red-700 dark:text-red-400">
                  CRITICAL: {riskMetrics.criticalRisks}
                </span>
              </div>
            )}
            {riskMetrics.highRisks > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-orange-100 dark:bg-orange-900/30 border-2 border-orange-500">
                <div className="w-2 h-2 bg-orange-500 rounded-full" />
                <span className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                  HIGH: {riskMetrics.highRisks}
                </span>
              </div>
            )}
            {riskMetrics.mediumRisks > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 border-2 border-yellow-500">
                <div className="w-2 h-2 bg-yellow-500 rounded-full" />
                <span className="text-sm font-semibold text-yellow-700 dark:text-yellow-400">
                  MEDIUM: {riskMetrics.mediumRisks}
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