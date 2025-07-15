import { useState, useEffect } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { WifiOff, Wifi } from 'lucide-react';

interface OfflineModeBannerProps {
  isOffline: boolean;
  isUsingCache: boolean;
}

export function OfflineModeBanner({ isOffline, isUsingCache }: OfflineModeBannerProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Show banner when offline or using cached data
    if (isOffline || isUsingCache) {
      setIsVisible(true);
    } else {
      // Fade out after reconnection
      const timer = setTimeout(() => setIsVisible(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOffline, isUsingCache]);

  if (!isVisible) return null;

  return (
    <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800">
      <div className="flex items-center gap-2">
        {isOffline ? (
          <WifiOff className="h-4 w-4 text-amber-600" />
        ) : (
          <Wifi className="h-4 w-4 text-green-600" />
        )}
        <AlertDescription className="text-amber-800 dark:text-amber-200">
          {isOffline ? (
            <>
              <strong>Offline Mode:</strong> You're currently offline. Showing cached data from your last session.
            </>
          ) : isUsingCache ? (
            <>
              <strong>Using Cached Data:</strong> Showing previously cached data while refreshing...
            </>
          ) : (
            <>
              <strong>Back Online:</strong> Connection restored. Data is now up to date.
            </>
          )}
        </AlertDescription>
      </div>
    </Alert>
  );
}

// Hook to detect online/offline status
export function useOnlineStatus() {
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

  return isOnline;
}

// Hook to detect when using placeholder data
export function useIsUsingPlaceholder(queryResult: any) {
  return queryResult?.isPending && queryResult?.data && queryResult?.isPlaceholderData;
}