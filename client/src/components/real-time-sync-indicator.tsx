/**
 * REAL-TIME SYNC INDICATOR
 * 
 * Intelligent synchronization status display that adapts based on project performance
 * and provides real-time feedback on data freshness and system health.
 */

import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, Clock, AlertTriangle, CheckCircle2, Wifi } from 'lucide-react';

interface RealTimeSyncIndicatorProps {
  lastUpdated: Date;
  refreshStrategy: any;
  onRefresh: () => void;
  isLoading?: boolean;
  projectContext?: any;
}

export function RealTimeSyncIndicator({ 
  lastUpdated, 
  refreshStrategy, 
  onRefresh, 
  isLoading = false,
  projectContext 
}: RealTimeSyncIndicatorProps) {
  const [timeAgo, setTimeAgo] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<'fresh' | 'stale' | 'critical'>('fresh');

  useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const diffMs = now.getTime() - lastUpdated.getTime();
      const diffSeconds = Math.floor(diffMs / 1000);
      
      // Dynamic time display
      if (diffSeconds < 30) {
        setTimeAgo('Just updated');
        setSyncStatus('fresh');
      } else if (diffSeconds < 60) {
        setTimeAgo(`${diffSeconds}s ago`);
        setSyncStatus('fresh');
      } else if (diffSeconds < 300) { // 5 minutes
        const minutes = Math.floor(diffSeconds / 60);
        setTimeAgo(`${minutes}m ago`);
        setSyncStatus(projectContext?.riskLevel === 'critical' ? 'stale' : 'fresh');
      } else {
        const minutes = Math.floor(diffSeconds / 60);
        setTimeAgo(`${minutes}m ago`);
        setSyncStatus('critical');
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 5000); // Update every 5 seconds for real-time feel

    return () => clearInterval(interval);
  }, [lastUpdated, projectContext]);

  // Use semantic design token classes for consistent styling
  const getSyncConfig = () => {
    if (isLoading) {
      return {
        icon: RefreshCw,
        label: 'Syncing...',
        statusClass: 'status-info',
        iconClass: 'icon-info',
        animate: 'animate-spin',
      };
    }

    switch (syncStatus) {
      case 'critical':
        return {
          icon: AlertTriangle,
          label: 'Needs sync',
          statusClass: 'status-error',
          iconClass: 'icon-error',
          animate: 'animate-pulse',
        };
      case 'stale':
        return {
          icon: Clock,
          label: timeAgo,
          statusClass: 'status-warning',
          iconClass: 'icon-warning',
          animate: '',
        };
      default:
        return {
          icon: CheckCircle2,
          label: timeAgo,
          statusClass: 'status-success',
          iconClass: 'icon-success',
          animate: '',
        };
    }
  };

  const config = getSyncConfig();
  const Icon = config.icon;

  // Show refresh recommendation for critical projects
  const shouldShowRefresh = projectContext?.riskLevel === 'critical' && syncStatus !== 'fresh';

  return (
    <div className="flex items-center gap-2">
      <Badge 
        variant="outline" 
        className={`
          px-3 py-1 text-xs font-medium
          ${config.statusClass}
          transition-all duration-200
        `}
      >
        <Icon className={`icon-xs mr-1 ${config.iconClass} ${config.animate}`} />
        {config.label}
      </Badge>
      
      {shouldShowRefresh && (
        <Button
          size="sm"
          variant="outline"
          onClick={onRefresh}
          className="h-6 px-2 text-xs"
          disabled={isLoading}
        >
          <RefreshCw className="icon-xs mr-1" />
          Sync Now
        </Button>
      )}
    </div>
  );
}

/**
 * Network Connection Status Indicator
 */
export function NetworkStatusIndicator() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <Badge variant="error" className="animate-pulse">
      <Wifi className="icon-xs mr-1" />
      Offline
    </Badge>
  );
}