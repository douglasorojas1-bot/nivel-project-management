/**
 * Testing utilities for offline scenarios and queue management
 */

import { queueOfflineMutation, processOfflineQueue } from './cache-management';

interface OfflineTestResult {
  success: boolean;
  message: string;
  queuedMutations: number;
  processedMutations: number;
}

/**
 * Simulate offline mode for testing
 */
export function simulateOfflineMode(): OfflineTestResult {
  const originalOnLine = navigator.onLine;
  
  // Override navigator.onLine
  Object.defineProperty(navigator, 'onLine', {
    writable: true,
    value: false,
  });

  try {
    // Test queuing mutations while offline
    const testMutations = [
      { method: 'PATCH', url: '/api/tasks/1', data: { progressPercent: 85 } },
      { method: 'POST', url: '/api/tasks', data: { name: 'Test Task', projectId: 1 } },
      { method: 'PATCH', url: '/api/tasks/2', data: { actualCost: 5000 } },
    ];

    let queuedCount = 0;
    testMutations.forEach(({ method, url, data }) => {
      if (queueOfflineMutation(method, url, data)) {
        queuedCount++;
      }
    });

    return {
      success: true,
      message: `Offline mode simulated successfully. Queued ${queuedCount} mutations.`,
      queuedMutations: queuedCount,
      processedMutations: 0,
    };
  } catch (error: any) {
    return {
      success: false,
      message: `Offline simulation failed: ${error?.message}`,
      queuedMutations: 0,
      processedMutations: 0,
    };
  } finally {
    // Restore original navigator.onLine
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: originalOnLine,
    });
  }
}

/**
 * Simulate coming back online and processing queued mutations
 */
export function simulateOnlineRestore(apiRequest: Function): Promise<OfflineTestResult> {
  return new Promise((resolve) => {
    const originalOnLine = navigator.onLine;
    
    // Set to online mode
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true,
    });

    try {
      // Get queue size before processing
      const queueData = localStorage.getItem('offline-mutation-queue');
      const queuedMutations = queueData ? JSON.parse(queueData).length : 0;

      // Process the queue
      processOfflineQueue(apiRequest);

      // Check queue size after processing (with delay to allow async processing)
      setTimeout(() => {
        const remainingQueueData = localStorage.getItem('offline-mutation-queue');
        const remainingMutations = remainingQueueData ? JSON.parse(remainingQueueData).length : 0;
        const processedMutations = queuedMutations - remainingMutations;

        resolve({
          success: true,
          message: `Online mode restored. Processed ${processedMutations} queued mutations.`,
          queuedMutations,
          processedMutations,
        });
      }, 1000);
    } catch (error: any) {
      resolve({
        success: false,
        message: `Online restoration failed: ${error.message}`,
        queuedMutations: 0,
        processedMutations: 0,
      });
    } finally {
      // Restore original navigator.onLine
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: originalOnLine,
      });
    }
  });
}

/**
 * Clear offline mutation queue for testing
 */
export function clearOfflineQueue(): void {
  localStorage.removeItem('offline-mutation-queue');
}

/**
 * Get current queue status
 */
export function getQueueStatus(): {
  queueSize: number;
  oldestMutation: Date | null;
  newestMutation: Date | null;
} {
  try {
    const queueData = localStorage.getItem('offline-mutation-queue');
    if (!queueData) {
      return { queueSize: 0, oldestMutation: null, newestMutation: null };
    }

    const queue = JSON.parse(queueData);
    if (queue.length === 0) {
      return { queueSize: 0, oldestMutation: null, newestMutation: null };
    }

    const timestamps = queue.map((m: any) => m.timestamp);
    const oldestMutation = new Date(Math.min(...timestamps));
    const newestMutation = new Date(Math.max(...timestamps));

    return {
      queueSize: queue.length,
      oldestMutation,
      newestMutation,
    };
  } catch (error) {
    console.warn('Failed to get queue status:', error);
    return { queueSize: 0, oldestMutation: null, newestMutation: null };
  }
}

/**
 * Development testing helper
 */
export function runOfflineTests(apiRequest: Function): void {
  console.log('🧪 Running offline tests...');
  
  // Clear queue first
  clearOfflineQueue();
  
  // Test 1: Simulate offline mode
  console.log('Test 1: Simulating offline mode...');
  const offlineResult = simulateOfflineMode();
  console.log('Offline test result:', offlineResult);
  
  // Test 2: Check queue status
  const queueStatus = getQueueStatus();
  console.log('Queue status:', queueStatus);
  
  // Test 3: Simulate online restore
  console.log('Test 3: Simulating online restore...');
  simulateOnlineRestore(apiRequest).then((onlineResult) => {
    console.log('Online restore result:', onlineResult);
    
    // Final queue status
    const finalQueueStatus = getQueueStatus();
    console.log('Final queue status:', finalQueueStatus);
    
    console.log('✅ Offline tests completed');
  });
}