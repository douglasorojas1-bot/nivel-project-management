import { useEffect, useState } from 'react';
import { syncVerifier } from '@/lib/sync-verification';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckCircle2, AlertCircle, RefreshCw, Bug } from 'lucide-react';
import { testSync } from '@/lib/sync-test';

export function SyncStatusIndicator() {
  const [syncStatus, setSyncStatus] = useState<{
    hasConflicts: boolean;
    lastServerSync: Date;
    lastLocalUpdate: Date;
  }>({
    hasConflicts: false,
    lastServerSync: new Date(),
    lastLocalUpdate: new Date(),
  });

  useEffect(() => {
    const checkSync = () => {
      const conflicts = syncVerifier.checkForConflicts();
      const times = syncVerifier.getLastSyncTimes();
      
      setSyncStatus({
        hasConflicts: conflicts.hasConflicts,
        lastServerSync: times.lastServerSync,
        lastLocalUpdate: times.lastLocalUpdate,
      });

      if (conflicts.hasConflicts) {
        console.warn('⚠️ Sync Conflicts Detected:', conflicts.details);
      }
    };

    // Check sync status every second
    const interval = setInterval(checkSync, 1000);
    return () => clearInterval(interval);
  }, []);

  const timeSinceServerSync = Math.floor(
    (Date.now() - syncStatus.lastServerSync.getTime()) / 1000
  );

  const handleTestSync = () => {
    const result = testSync();
    console.log('🧪 Sync Test Result:', result);
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-background/90 backdrop-blur-sm p-3 rounded-lg border shadow-lg">
      {syncStatus.hasConflicts ? (
        <>
          <AlertCircle className="h-4 w-4 text-warning" />
          <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
            Sync Conflict Detected
          </Badge>
        </>
      ) : timeSinceServerSync < 2 ? (
        <>
          <RefreshCw className="h-4 w-4 text-primary animate-spin" />
          <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
            Syncing...
          </Badge>
        </>
      ) : (
        <>
          <CheckCircle2 className="h-4 w-4 text-success" />
          <Badge variant="outline" className="bg-success/10 text-success border-success/20">
            Synced ({timeSinceServerSync}s ago)
          </Badge>
        </>
      )}
      
      {/* Test button for development */}
      {process.env.NODE_ENV === 'development' && (
        <Button 
          size="sm" 
          variant="ghost" 
          onClick={handleTestSync}
          className="ml-2"
        >
          <Bug className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}