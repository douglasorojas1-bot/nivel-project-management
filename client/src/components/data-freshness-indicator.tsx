import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, Clock, AlertTriangle } from 'lucide-react';

interface DataFreshnessIndicatorProps {
  lastUpdated?: Date;
  onRefresh?: () => void;
  isLoading?: boolean;
  staleThreshold?: number; // minutes
}

export function DataFreshnessIndicator({ 
  lastUpdated, 
  onRefresh, 
  isLoading = false,
  staleThreshold = 5 
}: DataFreshnessIndicatorProps) {
  const [minutesAgo, setMinutesAgo] = useState(0);
  const [isStale, setIsStale] = useState(false);

  useEffect(() => {
    if (!lastUpdated) return;

    const updateTimer = () => {
      const now = new Date();
      const diffMs = now.getTime() - lastUpdated.getTime();
      const diffMinutes = Math.floor(diffMs / 60000);
      
      setMinutesAgo(diffMinutes);
      setIsStale(diffMinutes > staleThreshold);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [lastUpdated, staleThreshold]);

  const getTimeDisplay = () => {
    if (minutesAgo === 0) return 'Just now';
    if (minutesAgo === 1) return '1 minute ago';
    if (minutesAgo < 60) return `${minutesAgo} minutes ago`;
    const hours = Math.floor(minutesAgo / 60);
    if (hours === 1) return '1 hour ago';
    return `${hours} hours ago`;
  };

  const getStatusColor = () => {
    if (isLoading) return 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800';
    if (isStale) return 'bg-orange-50 dark:bg-orange-900/20 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800';
    return 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800';
  };

  return (
    <div className="flex items-center gap-2">
      <Badge variant="outline" className={getStatusColor()}>
        {isLoading ? (
          <>
            <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
            Refreshing...
          </>
        ) : (
          <>
            {isStale ? (
              <AlertTriangle className="h-3 w-3 mr-1" />
            ) : (
              <Clock className="h-3 w-3 mr-1" />
            )}
            {getTimeDisplay()}
          </>
        )}
      </Badge>
      
      {onRefresh && (
        <Button
          size="sm"
          variant="ghost"
          onClick={onRefresh}
          disabled={isLoading}
          className="h-6 w-6 p-0"
        >
          <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      )}
    </div>
  );
}