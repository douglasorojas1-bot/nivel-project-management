import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, AlertCircle, RefreshCw, Bug } from 'lucide-react';

export function SyncStatusIndicator() {
  const [timeSinceSync, setTimeSinceSync] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    console.log('🔍 Sync Status Indicator mounted');
    
    const updateTimer = () => {
      setTimeSinceSync(prev => prev + 1);
    };

    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleTestSync = () => {
    console.log('🧪 Sync Test Button Clicked');
    setTimeSinceSync(0); // Reset timer for testing
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex items-center gap-2 bg-white dark:bg-gray-900 backdrop-blur-sm p-4 rounded-lg border-2 border-blue-200 dark:border-blue-800 shadow-2xl">
      {timeSinceSync < 2 ? (
        <>
          <RefreshCw className="h-5 w-5 text-blue-500 animate-spin" />
          <Badge variant="outline" className="bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800">
            Syncing...
          </Badge>
        </>
      ) : (
        <>
          <CheckCircle2 className="h-5 w-5 text-green-500" />
          <Badge variant="outline" className="bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 border-green-200 dark:border-green-800">
            Synced ({timeSinceSync}s ago)
          </Badge>
        </>
      )}
      
      {/* Test button - only in development */}
      {import.meta.env.DEV && (
        <Button 
          size="sm" 
          variant="outline" 
          onClick={handleTestSync}
          className="ml-2 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40"
        >
          <Bug className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}