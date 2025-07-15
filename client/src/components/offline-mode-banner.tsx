import React from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { WifiOff, Wifi } from 'lucide-react';
import { useOnlineStatus } from '@/lib/online-status';

export function OfflineModeBanner() {
  const isOnline = useOnlineStatus();
  
  if (isOnline) {
    return null;
  }
  
  return (
    <Alert className="mb-4 border-orange-200 bg-orange-50 dark:border-orange-800 dark:bg-orange-950">
      <WifiOff className="h-4 w-4" />
      <AlertDescription className="text-orange-800 dark:text-orange-200">
        You're currently offline. Some features may be limited. Data shown is from cache.
      </AlertDescription>
    </Alert>
  );
}

export function OnlineStatusIndicator() {
  const isOnline = useOnlineStatus();
  
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground">
      {isOnline ? (
        <>
          <Wifi className="h-3 w-3 text-green-500" />
          <span>Online</span>
        </>
      ) : (
        <>
          <WifiOff className="h-3 w-3 text-orange-500" />
          <span>Offline</span>
        </>
      )}
    </div>
  );
}

export { useOnlineStatus };

/**
 * Hook to check if using placeholder data
 * @returns {boolean} Whether using placeholder data
 */
export const useIsUsingPlaceholder = () => {
  const isOnline = useOnlineStatus();
  return !isOnline;
};