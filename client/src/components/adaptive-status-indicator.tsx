/**
 * ADAPTIVE STATUS INDICATOR
 * 
 * Intelligent status display that adapts its behavior based on project performance
 * and dynamic thresholds from the unified data system.
 * 
 * Now uses semantic design tokens from the design system instead of inline styles.
 */

import { Badge } from '@/components/ui/badge';
import { AlertTriangle, CheckCircle2, TrendingUp } from 'lucide-react';
import { Task } from '@shared/schema';
import { calculateDynamicTaskStatus } from '@/lib/dynamic-behavior-engine';
import { cn } from '@/lib/utils';

interface AdaptiveStatusIndicatorProps {
  task: Task;
  adaptiveThresholds: any;
  projectContext: any;
  showIcon?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

// Status configuration using semantic design tokens
const statusConfigs = {
  critical: {
    label: 'Critical',
    variant: 'error' as const,
    icon: AlertTriangle,
    statusClass: 'status-error',
    iconClass: 'icon-error',
    pulse: true,
  },
  'at-risk': {
    label: 'At Risk',
    variant: 'warning' as const,
    icon: AlertTriangle,
    statusClass: 'status-warning',
    iconClass: 'icon-warning',
    pulse: false,
  },
  ahead: {
    label: 'Ahead',
    variant: 'success' as const,
    icon: TrendingUp,
    statusClass: 'status-success',
    iconClass: 'icon-success',
    pulse: false,
  },
  'on-track': {
    label: 'On Track',
    variant: 'info' as const,
    icon: CheckCircle2,
    statusClass: 'status-info',
    iconClass: 'icon-info',
    pulse: false,
  },
} as const;

// Size configurations using design system utilities
const sizeConfigs = {
  sm: {
    iconSize: 'icon-xs',
    textSize: 'text-xs',
    padding: 'px-2 py-1',
  },
  md: {
    iconSize: 'icon-sm',
    textSize: 'text-sm',
    padding: 'px-3 py-1',
  },
  lg: {
    iconSize: 'icon-md',
    textSize: 'text-base',
    padding: 'px-4 py-2',
  },
} as const;

export function AdaptiveStatusIndicator({ 
  task, 
  adaptiveThresholds, 
  showIcon = true,
  size = 'md' 
}: AdaptiveStatusIndicatorProps) {
  // Calculate dynamic status using intelligent thresholds
  const dynamicStatus = calculateDynamicTaskStatus(task, adaptiveThresholds);
  
  // Get status configuration based on dynamic status
  const statusKey = dynamicStatus === 'critical' || dynamicStatus === 'at-risk' || dynamicStatus === 'ahead' 
    ? dynamicStatus 
    : 'on-track';
  const statusConfig = statusConfigs[statusKey];
  const Icon = statusConfig.icon;
  const { iconSize, textSize, padding } = sizeConfigs[size];

  return (
    <Badge 
      variant={statusConfig.variant}
      className={cn(
        padding,
        textSize,
        statusConfig.statusClass,
        statusConfig.pulse && 'animate-pulse',
        'border transition-all duration-200 hover:scale-105'
      )}
    >
      {showIcon && (
        <Icon className={cn(iconSize, statusConfig.iconClass, 'mr-1')} />
      )}
      {statusConfig.label}
    </Badge>
  );
}

/**
 * Compact version for use in tables and lists
 * Uses semantic status-dot classes from the design system
 */
export function AdaptiveStatusDot({ 
  task, 
  adaptiveThresholds, 
}: Omit<AdaptiveStatusIndicatorProps, 'showIcon' | 'size' | 'projectContext'>) {
  const dynamicStatus = calculateDynamicTaskStatus(task, adaptiveThresholds);
  
  // Map dynamic status to semantic dot classes
  const getStatusDotClass = () => {
    switch (dynamicStatus) {
      case 'critical': return 'status-dot-error';
      case 'at-risk': return 'status-dot-warning';
      case 'ahead': return 'status-dot-success';
      default: return 'status-dot-info';
    }
  };

  return (
    <div 
      className={cn(
        'status-dot border-2 border-white shadow-sm',
        getStatusDotClass(),
        dynamicStatus === 'critical' && 'status-dot-pulse'
      )}
      title={`${task.name}: ${dynamicStatus}`}
    />
  );
}