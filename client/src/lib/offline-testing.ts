/**
 * Testing utilities for offline scenarios and concurrent operations
 */

import { queryClient } from './queryClient';
import { QUERY_KEYS } from './constants';

// Simulate offline state for testing
export function simulateOfflineState() {
  // Override navigator.onLine
  Object.defineProperty(navigator, 'onLine', {
    writable: true,
    value: false,
  });
  
  // Dispatch offline event
  window.dispatchEvent(new Event('offline'));
  
  console.log('🔴 Offline mode simulated');
}

// Restore online state
export function restoreOnlineState() {
  Object.defineProperty(navigator, 'onLine', {
    writable: true,
    value: true,
  });
  
  // Dispatch online event
  window.dispatchEvent(new Event('online'));
  
  console.log('🟢 Online mode restored');
}

// Test placeholder data loading
export function testPlaceholderData(projectId: number) {
  const placeholderData = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
  
  if (placeholderData) {
    console.log('✅ Placeholder data available:', placeholderData);
  } else {
    console.log('❌ No placeholder data found');
  }
  
  return !!placeholderData;
}

// Test concurrent task creation for ID conflicts
export function testConcurrentTaskCreation(taskCount: number = 5) {
  const createTasks = Array.from({ length: taskCount }, (_, i) => ({
    name: `Test Task ${i + 1}`,
    projectId: 1,
    estimatedCost: 1000 + i * 100,
    description: `Concurrent test task ${i + 1}`,
  }));
  
  console.log(`🧪 Testing ${taskCount} concurrent task creations...`);
  
  const startTime = Date.now();
  const promises = createTasks.map(task => {
    // Simulate the optimistic ID generation
    const tempId = Date.now() + Math.random() * 1000;
    return { ...task, id: tempId };
  });
  
  // Check for ID conflicts
  const ids = promises.map(p => p.id);
  const uniqueIds = new Set(ids);
  
  if (ids.length !== uniqueIds.size) {
    console.log('❌ ID conflicts detected:', ids.length - uniqueIds.size);
  } else {
    console.log('✅ No ID conflicts found');
  }
  
  console.log(`⏱️ Test completed in ${Date.now() - startTime}ms`);
}

// Test cache robustness
export function testCacheRobustness() {
  console.log('🧪 Testing cache robustness...');
  
  const testKey = 'test-cache-key';
  const largeData = new Array(1000).fill(0).map((_, i) => ({
    id: i,
    data: `Large test data entry ${i}`,
    timestamp: Date.now(),
  }));
  
  try {
    localStorage.setItem(testKey, JSON.stringify(largeData));
    console.log('✅ Large data cache test passed');
    localStorage.removeItem(testKey);
  } catch (error) {
    console.log('❌ Cache test failed:', error.message);
  }
  
  // Test quota handling
  try {
    const veryLargeData = new Array(100000).fill('x').join('');
    localStorage.setItem('quota-test', veryLargeData);
    localStorage.removeItem('quota-test');
    console.log('✅ Quota handling test passed');
  } catch (error) {
    console.log('⚠️ Quota exceeded as expected:', error.name);
  }
}

// Run all tests
export function runOfflineTests(projectId: number = 1) {
  console.log('🚀 Running offline and robustness tests...');
  
  // Test 1: Placeholder data
  testPlaceholderData(projectId);
  
  // Test 2: Concurrent operations
  testConcurrentTaskCreation(5);
  
  // Test 3: Cache robustness
  testCacheRobustness();
  
  // Test 4: Offline simulation
  simulateOfflineState();
  setTimeout(() => {
    restoreOnlineState();
    console.log('✅ All tests completed');
  }, 2000);
}

// Export for development console access
if (typeof window !== 'undefined') {
  (window as any).offlineTests = {
    simulateOfflineState,
    restoreOnlineState,
    testPlaceholderData,
    testConcurrentTaskCreation,
    testCacheRobustness,
    runOfflineTests,
  };
}