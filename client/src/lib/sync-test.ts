// Synchronization test utility to verify React Query and Zustand work together

import { syncVerifier } from './sync-verification';

export function runSyncTest() {
  console.log('🧪 Running Synchronization Test...');
  
  // Check for conflicts
  const conflicts = syncVerifier.checkForConflicts();
  const syncTimes = syncVerifier.getLastSyncTimes();
  const history = syncVerifier.getSyncHistory(10);
  
  console.log('📊 Sync Test Results:');
  console.log('- Conflicts Detected:', conflicts.hasConflicts);
  if (conflicts.hasConflicts) {
    console.log('- Conflict Details:', conflicts.details);
  }
  
  console.log('- Last Server Sync:', syncTimes.lastServerSync);
  console.log('- Last Local Update:', syncTimes.lastLocalUpdate);
  console.log('- Time Since Server Sync:', syncTimes.timeSinceLastServerSync, 'ms');
  console.log('- Time Since Local Update:', syncTimes.timeSinceLastLocalUpdate, 'ms');
  
  console.log('\n📝 Recent Sync History:');
  history.forEach((entry, index) => {
    console.log(`${index + 1}. [${entry.source}] ${entry.action} at ${entry.timestamp.toISOString()}`);
    if (entry.data) {
      console.log('   Data:', entry.data);
    }
  });
  
  // Analyze patterns
  const serverUpdates = history.filter(h => h.source === 'server').length;
  const localUpdates = history.filter(h => h.source === 'local').length;
  const optimisticUpdates = history.filter(h => h.source === 'optimistic').length;
  
  console.log('\n📈 Sync Pattern Analysis:');
  console.log('- Server Updates:', serverUpdates);
  console.log('- Local Updates:', localUpdates);
  console.log('- Optimistic Updates:', optimisticUpdates);
  
  if (serverUpdates > 0 && localUpdates === 0 && optimisticUpdates === 0) {
    console.log('✅ Pattern: Clean server sync (no local changes)');
  } else if (optimisticUpdates > 0 && serverUpdates > 0) {
    console.log('✅ Pattern: Optimistic updates with server sync (proper flow)');
  } else if (localUpdates > serverUpdates * 2) {
    console.log('⚠️ Pattern: High local update rate - possible sync issues');
  }
  
  return {
    hasConflicts: conflicts.hasConflicts,
    syncHealth: conflicts.hasConflicts ? 'poor' : 'good',
    pattern: optimisticUpdates > 0 ? 'optimistic' : 'server-only'
  };
}

// Export for use in components
export { runSyncTest as testSync };