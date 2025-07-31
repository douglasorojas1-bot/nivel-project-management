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

  const getSyncConfig = () => {
    if (isLoading) {
      return {
        icon: RefreshCw,
        label: 'Syncing...',
        bgColor: 'bg-blue-50 dark:bg-blue-950/20',
        textColor: 'text-blue-600 dark:text-blue-400',
        borderColor: 'border-blue-200 dark:border-blue-800',
        animate: 'animate-spin',
      };
    }

    switch (syncStatus) {
      case 'critical':
        return {
          icon: AlertTriangle,
          label: 'Needs sync',
          bgColor: 'bg-red-50 dark:bg-red-950/20',
          textColor: 'text-red-600 dark:text-red-400',
          borderColor: 'border-red-200 dark:border-red-800',
          animate: 'animate-pulse',
        };
      case 'stale':
        return {
          icon: Clock,
          label: timeAgo,
          bgColor: 'bg-yellow-50 dark:bg-yellow-950/20',
          textColor: 'text-yellow-600 dark:text-yellow-400',
          borderColor: 'border-yellow-200 dark:border-yellow-800',
          animate: '',
        };
      default:
        return {
          icon: CheckCircle2,
          label: timeAgo,
          bgColor: 'bg-green-50 dark:bg-green-950/20',
          textColor: 'text-green-600 dark:text-green-400',
          borderColor: 'border-green-200 dark:border-green-800',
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
          px-3 py-1 text-xs font-medium border
          ${config.bgColor} ${config.textColor} ${config.borderColor}
          transition-all duration-200
        `}
      >
        <Icon className={`h-3 w-3 mr-1 ${config.animate}`} />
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
          <RefreshCw className="h-3 w-3 mr-1" />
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
    <Badge variant="destructive" className="animate-pulse">
      <Wifi className="h-3 w-3 mr-1" />
      Offline
    </Badge>
  );
}