import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { MetricTrend } from "@/lib/earned-value";

interface TrendIndicatorProps {
  trend: MetricTrend;
  formatValue?: (value: number) => string;
  showValue?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function TrendIndicator({ 
  trend, 
  formatValue = (value) => value.toFixed(3), 
  showValue = true,
  size = 'md'
}: TrendIndicatorProps) {
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };
  
  const iconSizeClasses = {
    sm: 'h-3 w-3',
    md: 'h-4 w-4',
    lg: 'h-5 w-5'
  };

  const getTrendColor = () => {
    switch (trend.trend) {
      case 'up':
        return 'text-green-600';
      case 'down':
        return 'text-red-600';
      default:
        return 'text-muted-foreground';
    }
  };

  const getTrendIcon = () => {
    switch (trend.trend) {
      case 'up':
        return <TrendingUp className={iconSizeClasses[size]} />;
      case 'down':
        return <TrendingDown className={iconSizeClasses[size]} />;
      default:
        return <Minus className={iconSizeClasses[size]} />;
    }
  };

  const formatChangeValue = (change: number) => {
    const sign = change > 0 ? '+' : '';
    return `${sign}${formatValue(change)}`;
  };

  return (
    <div className={`flex items-center gap-1 ${getTrendColor()} ${sizeClasses[size]}`}>
      {getTrendIcon()}
      {showValue && (
        <span className="font-medium">
          {formatChangeValue(trend.change)}
        </span>
      )}
    </div>
  );
}