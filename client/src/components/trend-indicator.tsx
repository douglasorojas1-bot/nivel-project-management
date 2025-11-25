import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { MetricTrend } from "@/lib/earned-value";

interface TrendIndicatorProps {
  trend: MetricTrend;
  formatValue?: (value: number) => string;
  showValue?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * TrendIndicator Component
 * 
 * Uses semantic design tokens for consistent styling:
 * - trend-up: Uses --success token
 * - trend-down: Uses --error token  
 * - trend-neutral: Uses --muted-foreground token
 */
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
    sm: 'icon-sm',
    md: 'icon-md',
    lg: 'icon-lg'
  };

  // Use semantic design token classes instead of hardcoded Tailwind colors
  const getTrendColorClass = () => {
    switch (trend.trend) {
      case 'up':
        return 'trend-up';
      case 'down':
        return 'trend-down';
      default:
        return 'trend-neutral';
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
    <div className={`flex items-center gap-1 ${getTrendColorClass()} ${sizeClasses[size]}`}>
      {getTrendIcon()}
      {showValue && (
        <span className="font-medium">
          {formatChangeValue(trend.change)}
        </span>
      )}
    </div>
  );
}