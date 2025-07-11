// Sync verification system to ensure React Query and Zustand work together without conflicts

export class SyncVerification {
  private static instance: SyncVerification;
  private lastServerSync: Date = new Date();
  private lastLocalUpdate: Date = new Date();
  private syncLog: Array<{
    timestamp: Date;
    source: 'server' | 'local' | 'optimistic';
    action: string;
    data?: any;
  }> = [];

  static getInstance(): SyncVerification {
    if (!SyncVerification.instance) {
      SyncVerification.instance = new SyncVerification();
    }
    return SyncVerification.instance;
  }

  logServerSync(action: string, data?: any) {
    this.lastServerSync = new Date();
    this.syncLog.push({
      timestamp: new Date(),
      source: 'server',
      action,
      data
    });
    console.log(`🔄 Server Sync: ${action}`, data);
  }

  logLocalUpdate(action: string, data?: any) {
    this.lastLocalUpdate = new Date();
    this.syncLog.push({
      timestamp: new Date(),
      source: 'local',
      action,
      data
    });
    console.log(`📝 Local Update: ${action}`, data);
  }

  logOptimisticUpdate(action: string, data?: any) {
    this.syncLog.push({
      timestamp: new Date(),
      source: 'optimistic',
      action,
      data
    });
    console.log(`⚡ Optimistic Update: ${action}`, data);
  }

  checkForConflicts(): { hasConflicts: boolean; details: string[] } {
    const recentLogs = this.syncLog.slice(-10);
    const conflicts: string[] = [];

    // Check for rapid alternating updates that might indicate conflicts
    for (let i = 1; i < recentLogs.length; i++) {
      const prev = recentLogs[i - 1];
      const curr = recentLogs[i];
      
      // If server and local updates happen within 100ms, might be a conflict
      const timeDiff = curr.timestamp.getTime() - prev.timestamp.getTime();
      if (timeDiff < 100 && prev.source !== curr.source && prev.action === curr.action) {
        conflicts.push(`Potential conflict: ${prev.action} from ${prev.source} and ${curr.source} within ${timeDiff}ms`);
      }
    }

    return {
      hasConflicts: conflicts.length > 0,
      details: conflicts
    };
  }

  getLastSyncTimes() {
    return {
      lastServerSync: this.lastServerSync,
      lastLocalUpdate: this.lastLocalUpdate,
      timeSinceLastServerSync: Date.now() - this.lastServerSync.getTime(),
      timeSinceLastLocalUpdate: Date.now() - this.lastLocalUpdate.getTime()
    };
  }

  getSyncHistory(limit: number = 20) {
    return this.syncLog.slice(-limit);
  }

  clearHistory() {
    this.syncLog = [];
  }
}

export const syncVerifier = SyncVerification.getInstance();