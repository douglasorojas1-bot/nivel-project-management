import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { TrendingUp, TrendingDown, Minus, ArrowUp, ArrowDown } from 'lucide-react';
import { formatCurrency } from '@/lib/earned-value';
import InfoTooltip from '@/components/info-tooltip';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: 'up' | 'down' | 'neutral';
  trendValue?: string;
  progress?: number;
  color?: 'green' | 'red' | 'orange' | 'blue';
  icon?: React.ReactNode;
  onClick?: () => void;
  tooltip?: string;
}

export function ExecutiveMetricCard({ 
  title, 
  value, 
  subtitle, 
  trend, 
  trendValue,
  progress,
  color = 'blue',
  icon,
  onClick,
  tooltip
}: MetricCardProps) {
  // Semantic color styles using design tokens
  const colorStyles = {
    green: {
      bg: 'bg-success-subtle',
      text: 'text-success',
      icon: 'icon-success',
      progress: 'bg-success'
    },
    red: {
      bg: 'bg-error-subtle', 
      text: 'text-error',
      icon: 'icon-error',
      progress: 'bg-error'
    },
    orange: {
      bg: 'bg-warning-subtle',
      text: 'text-warning', 
      icon: 'icon-warning',
      progress: 'bg-warning'
    },
    blue: {
      bg: 'bg-info-subtle',
      text: 'text-info',
      icon: 'icon-info', 
      progress: 'bg-info'
    }
  };

  const style = colorStyles[color];

  const TrendIcon = trend === 'up' ? ArrowUp : trend === 'down' ? ArrowDown : Minus;

  return (
    <Card 
      className={`bg-card border border-border rounded-lg shadow-soft hover:shadow-medium transition-all duration-200 ${onClick ? 'cursor-pointer hover:scale-105' : 'cursor-default'}`}
      onClick={onClick}
      title={tooltip}
    >
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground">{title}</p>
            {tooltip && (
              <InfoTooltip
                content={
                  <div>
                    {tooltip}
                    <div className="mt-1 text-[10px] opacity-70">Source: Automated analytics (PMI EVM + ES)</div>
                  </div>
                }
                side="top"
              />
            )}
          </div>
          {icon && (
            <div className={`h-8 w-8 ${style.bg} rounded-full flex items-center justify-center`}>
              {icon}
            </div>
          )}
        </div>
        
        <div className="space-y-1">
          <p className="text-2xl font-bold text-primary">{value}</p>
          
          {trend && trendValue && (
            <div className={`flex items-center gap-1 text-sm ${style.text}`}>
              <TrendIcon className="icon-xs" />
              <span>{trendValue}</span>
            </div>
          )}
          
          {subtitle && (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
          
          {progress !== undefined && (
            <Progress value={progress} className="mt-2 h-2" />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface ExecutiveMetricsGridProps {
  metrics: {
    scheduleEfficiency: {
      value: number;
      label: string;
      trend?: 'up' | 'down' | 'neutral';
    };
    costEfficiency: {
      value: number; 
      label: string;
      trend?: 'up' | 'down' | 'neutral';
    };
    projectedDelay: number;
    budgetVariance: number;
    riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
    performanceScore: number;
  };
  onMetricClick?: (metric: string) => void;
}

export function ExecutiveMetricsGrid({ metrics, onMetricClick }: ExecutiveMetricsGridProps) {
  const getRiskColor = (level: string) => {
    switch(level) {
      case 'Low': return 'green';
      case 'Medium': return 'orange';
      case 'High': return 'red';
      case 'Critical': return 'red';
      default: return 'blue';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <ExecutiveMetricCard
        title="Schedule Efficiency"
        value={metrics.scheduleEfficiency.label}
        subtitle={metrics.scheduleEfficiency.value < 1 ? 'Behind Schedule' : 'Ahead of Schedule'}
        trend={metrics.scheduleEfficiency.trend}
        trendValue={metrics.scheduleEfficiency.trend === 'up' ? 'Improving' : 'Behind schedule'}
        color={metrics.scheduleEfficiency.value >= 0.95 ? 'green' : metrics.scheduleEfficiency.value >= 0.8 ? 'orange' : 'red'}
        onClick={() => onMetricClick?.('schedule')}
        tooltip={`Schedule Performance Index (SPI): ${metrics.scheduleEfficiency.value.toFixed(2)} — SPI = EV ÷ PV. Work completed vs planned timeline. Click for recovery plan.`}
      />

      <ExecutiveMetricCard
        title="Cost Efficiency"
        value={metrics.costEfficiency.label}
        subtitle={metrics.costEfficiency.value < 1 ? 'Over Budget' : 'Under Budget'}
        trend={metrics.costEfficiency.trend}
        trendValue={metrics.costEfficiency.trend === 'up' ? 'Under budget' : 'Over budget'}
        color={metrics.costEfficiency.value >= 0.95 ? 'green' : metrics.costEfficiency.value >= 0.8 ? 'orange' : 'red'}
        onClick={() => onMetricClick?.('cost')}
        tooltip={`Cost Performance Index (CPI): ${metrics.costEfficiency.value.toFixed(2)} — CPI = EV ÷ AC. Budget efficiency and spend control. Click for variance analysis.`}
      />

      <ExecutiveMetricCard
        title="Timeline Impact"
        value={metrics.projectedDelay > 0 ? `+${metrics.projectedDelay} days` : 'On time'}
        subtitle={metrics.projectedDelay > 0 ? `${Math.round(metrics.projectedDelay/30)} months delay` : 'No delay projected'}
        color={metrics.projectedDelay <= 0 ? 'green' : metrics.projectedDelay <= 30 ? 'orange' : 'red'}
        onClick={() => onMetricClick?.('timeline')}
        tooltip="Schedule impact: Projected completion delay based on current performance. Click for recovery plan."
      />

      <ExecutiveMetricCard
        title="Risk Assessment"
        value={metrics.riskLevel}
        subtitle={`Score: ${metrics.performanceScore}%`}
        progress={metrics.performanceScore}
        color={getRiskColor(metrics.riskLevel)}
        onClick={() => onMetricClick?.('risk')}
        tooltip="Overall project risk level - Click for mitigation strategies"
      />
    </div>
  );
}