/**
 * ADAPTIVE STATUS INDICATOR
 * 
 * Intelligent status display that adapts its behavior based on project performance
 * and dynamic thresholds from the unified data system.
 */

import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, Clock, TrendingUp } from 'lucide-react';
import { Task } from '@shared/schema';
import { calculateDynamicTaskStatus, getDynamicColorScheme } from '@/lib/dynamic-behavior-engine';

interface AdaptiveStatusIndicatorProps {
  task: Task;
  adaptiveThresholds: any;
  projectContext: any;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function AdaptiveStatusIndicator({ 
  task, 
  adaptiveThresholds, 
  projectContext, 
  showIcon = true,
  size = 'md' 
}: AdaptiveStatusIndicatorProps) {
  // Calculate dynamic status using intelligent thresholds
  const dynamicStatus = calculateDynamicTaskStatus(task, adaptiveThresholds);
  const colorScheme = getDynamicColorScheme(projectContext);
  
  // Get status configuration
  const getStatusConfig = () => {
    switch (dynamicStatus) {
      case 'critical':
        return {
          label: 'Critical',
          variant: 'destructive' as const,
          icon: AlertTriangle,
          color: colorScheme.error,
          bgColor: 'bg-red-50 dark:bg-red-950/20',
          pulse: true,
        };
      case 'at-risk':
        return {
          label: 'At Risk',
          variant: 'secondary' as const,
          icon: AlertTriangle,
          color: colorScheme.warning,
          bgColor: 'bg-yellow-50 dark:bg-yellow-950/20',
          pulse: false,
        };
      case 'ahead':
        return {
          label: 'Ahead',
          variant: 'default' as const,
          icon: TrendingUp,
          color: colorScheme.success,
          bgColor: 'bg-green-50 dark:bg-green-950/20',
          pulse: false,
        };
      default:
        return {
          label: 'On Track',
          variant: 'outline' as const,
          icon: CheckCircle2,
          color: colorScheme.primary,
          bgColor: 'bg-blue-50 dark:bg-blue-950/20',
          pulse: false,
        };
    }
  };

  const statusConfig = getStatusConfig();
  const Icon = statusConfig.icon;
  
  // Size configurations
  const sizeConfig = {
    sm: {
      iconSize: 'h-3 w-3',
      textSize: 'text-xs',
      padding: 'px-2 py-1',
    },
    md: {
      iconSize: 'h-4 w-4',
      textSize: 'text-sm',
      padding: 'px-3 py-1',
    },
    lg: {
      iconSize: 'h-5 w-5',
      textSize: 'text-base',
      padding: 'px-4 py-2',
    },
  };

  const { iconSize, textSize, padding } = sizeConfig[size];

  return (
    <Badge 
      variant={statusConfig.variant}
      className={`
        ${padding} ${textSize} 
        ${statusConfig.bgColor}
        ${statusConfig.pulse ? 'animate-pulse' : ''}
        border transition-all duration-200
        hover:scale-105
      `}
      style={{ 
        borderColor: statusConfig.color,
        color: statusConfig.color 
      }}
    >
      {showIcon && (
        <Icon 
          className={`${iconSize} mr-1`} 
          style={{ color: statusConfig.color }}
        />
      )}
      {statusConfig.label}
    </Badge>
  );
}

/**
 * Compact version for use in tables and lists
 */
export function AdaptiveStatusDot({ 
  task, 
  adaptiveThresholds, 
  projectContext 
}: Omit<AdaptiveStatusIndicatorProps, 'showIcon' | 'size'>) {
  const dynamicStatus = calculateDynamicTaskStatus(task, adaptiveThresholds);
  const colorScheme = getDynamicColorScheme(projectContext);
  
  const getStatusColor = () => {
    switch (dynamicStatus) {
      case 'critical': return colorScheme.error;
      case 'at-risk': return colorScheme.warning;
      case 'ahead': return colorScheme.success;
      default: return colorScheme.primary;
    }
  };

  return (
    <div 
      className={`
        w-3 h-3 rounded-full border-2 border-white shadow-sm
        ${dynamicStatus === 'critical' ? 'animate-pulse' : ''}
      `}
      style={{ backgroundColor: getStatusColor() }}
      title={`${task.name}: ${dynamicStatus}`}
    />
  );
}