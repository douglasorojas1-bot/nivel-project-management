/**
 * Advanced cache management utilities for offline support
 */

import { useEffect } from 'react';

// Cache configuration
export const CACHE_CONFIG = {
  EXPIRY_TIME: 60 * 60 * 1000, // 1 hour
  MAX_SIZE: 4 * 1024 * 1024, // 4MB
  CLEANUP_INTERVAL: 15 * 60 * 1000, // 15 minutes
  // Low Priority Fix: Configurable queue size via environment variable
  MAX_QUEUE_SIZE: parseInt(import.meta.env.VITE_MAX_QUEUE_SIZE || "50", 10),
};

// Cache management hook for periodic cleanup - Fixed potential multiple intervals
export function useCacheManager() {
  useEffect(() => {
    // Cleanup any existing intervals first to prevent memory leaks
    const existingIntervalsKey = 'cache-manager-intervals';
    const existingIntervals = JSON.parse(sessionStorage.getItem(existingIntervalsKey) || '[]');
    existingIntervals.forEach((intervalId: number) => clearInterval(intervalId));

    const interval = setInterval(() => {
      cleanupExpiredCache();
    }, CACHE_CONFIG.CLEANUP_INTERVAL);

    // Store interval ID for cleanup tracking
    sessionStorage.setItem(existingIntervalsKey, JSON.stringify([interval]));

    // Run initial cleanup
    cleanupExpiredCache();

    return () => {
      clearInterval(interval);
      sessionStorage.removeItem(existingIntervalsKey);
    };
  }, []);
}

// Offline mutation queue for disconnected scenarios
interface QueuedMutation {
  id: string;
  userId: string | null; // Fix #5: Track which user queued the mutation
  method: string;
  url: string;
  data: any;
  timestamp: number;
}

const MUTATION_QUEUE_KEY = 'offline-mutation-queue';

/** Get the current user ID from localStorage for queue ownership tagging. */
function getCurrentUserId(): string | null {
  try {
    const raw = localStorage.getItem('nivel_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed?.id?.toString() ?? null;
    }
  } catch { /* ignore parse errors */ }
  return null;
}

export function queueOfflineMutation(method: string, url: string, data: any) {
  if (navigator.onLine) return false; // Don't queue if online

  // Medium Priority Fix: Force crypto.randomUUID if available
  const generateId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    // Enhanced fallback for high-concurrency scenarios
    return Date.now().toString() + '-' + Math.random().toString(36).substr(2, 12) + '-' + performance.now().toString(36);
  };

  const mutation: QueuedMutation = {
    id: generateId(),
    userId: getCurrentUserId(), // Fix #5: Tag with current user
    method,
    url,
    data,
    timestamp: Date.now(),
  };

  try {
    const existingQueue = localStorage.getItem(MUTATION_QUEUE_KEY);
    let queue: QueuedMutation[] = existingQueue ? JSON.parse(existingQueue) : [];
    
    // Queue Size Limit: Implement FIFO removal when queue is full
    if (queue.length >= CACHE_CONFIG.MAX_QUEUE_SIZE) {
      queue = queue.slice(-CACHE_CONFIG.MAX_QUEUE_SIZE + 1); // Keep last 49, add 1 new
      console.warn(`Queue size limit reached (${CACHE_CONFIG.MAX_QUEUE_SIZE}), removing oldest mutations`);
      
      // Low Priority Fix: Queue warning on overflow
      window.dispatchEvent(new CustomEvent('cache-error', {
        detail: { 
          type: 'default',
          message: `Queue full (${CACHE_CONFIG.MAX_QUEUE_SIZE} items), removing oldest changes`
        }
      }));
    }
    
    queue.push(mutation);
    localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(queue));
    
    // Dispatch event for successful offline queuing with proper variant
    window.dispatchEvent(new CustomEvent('offline-queue', {
      detail: { 
        type: 'default', 
        message: `Changes saved locally (${queue.length} queued)`,
        queuedMutations: queue.length 
      }
    }));
    
    return true;
  } catch (error) {
    console.warn('Failed to queue offline mutation:', error);
    
    // Dispatch cache error event with proper variant
    window.dispatchEvent(new CustomEvent('cache-error', {
      detail: { 
        type: 'destructive',
        message: `Failed to queue offline mutation: ${(error as Error)?.message}` 
      }
    }));
    
    return false;
  }
}

export function processOfflineQueue(apiRequest: Function) {
  try {
    const queueData = localStorage.getItem(MUTATION_QUEUE_KEY);
    if (!queueData) return;

    let queue: QueuedMutation[] = JSON.parse(queueData);
    const processedIds: string[] = [];
    const failedAttempts = new Map<string, number>();

    // Queue Enhancements: Expire old queued items (>1hr) and add retry limit
    const oneHourAgo = Date.now() - (60 * 60 * 1000);
    queue = queue.filter(mutation => mutation.timestamp > oneHourAgo);

    // Fix #5: Only replay mutations that belong to the currently logged-in
    // user. Mutations queued by a different user are left in the queue
    // (they'll be cleared on that user's next login, or expire after 1hr).
    const currentUserId = getCurrentUserId();
    const ownedQueue = queue.filter(m => !m.userId || m.userId === currentUserId);
    const foreignQueue = queue.filter(m => m.userId && m.userId !== currentUserId);


    if (ownedQueue.length === 0) {
      // Nothing for this user — persist only foreign + expired-filtered queue
      if (foreignQueue.length === 0) {
        localStorage.removeItem(MUTATION_QUEUE_KEY);
      } else {
        localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(foreignQueue));
      }
      return;
    }

    Promise.all(
      ownedQueue.map(async (mutation, index) => {
        try {
          const retryCount = failedAttempts.get(mutation.id) || 0;
          if (retryCount >= 3) {
            console.warn(`Max retries exceeded for queued mutation ${mutation.id}`);
            processedIds.push(mutation.id); // Remove from queue
            return;
          }

          // Medium Priority Fix: Add retry backoff (1s * attempt)
          if (retryCount > 0) {
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount));
          }

          // Low Priority Fix: Add delay between queue processes for batch processing
          if (index > 0) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }

          await apiRequest(mutation.method, mutation.url, mutation.data);
          processedIds.push(mutation.id);
        } catch (error) {
          const retryCount = failedAttempts.get(mutation.id) || 0;
          failedAttempts.set(mutation.id, retryCount + 1);
          console.warn(`Failed to process queued mutation (attempt ${retryCount + 1}/3):`, error);
        }
      })
    ).then(() => {
      // Remove processed mutations; preserve foreign-user mutations in queue
      const remainingOwned = ownedQueue.filter(m => !processedIds.includes(m.id));
      const remainingQueue = [...foreignQueue, ...remainingOwned];
      if (remainingQueue.length === 0) {
        localStorage.removeItem(MUTATION_QUEUE_KEY);
      } else {
        localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(remainingQueue));
      }
      
      // Dispatch event for successful queue processing
      if (processedIds.length > 0) {
        window.dispatchEvent(new CustomEvent('online-restore', {
          detail: { processedMutations: processedIds.length }
        }));
      }
    });
  } catch (error) {
    console.warn('Failed to process offline queue:', error);
    
    // Dispatch cache error event
    window.dispatchEvent(new CustomEvent('cache-error', {
      detail: { message: `Failed to process offline queue: ${(error as Error)?.message}` }
    }));
  }
}

// Enhanced cache cleanup with size management
function cleanupExpiredCache() {
  const now = Date.now();
  const keysToRemove: string[] = [];
  let totalSize = 0;

  // First pass: identify expired entries
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && isCacheKey(key)) {
      try {
        const cached = localStorage.getItem(key);
        if (cached) {
          const { timestamp } = JSON.parse(cached);
          if (now - timestamp > CACHE_CONFIG.EXPIRY_TIME) {
            keysToRemove.push(key);
          } else {
            totalSize += new Blob([cached]).size;
          }
        }
      } catch (error) {
        keysToRemove.push(key);
      }
    }
  }

  // Second pass: if still over size limit, remove oldest entries
  if (totalSize > CACHE_CONFIG.MAX_SIZE) {
    const cacheEntries: Array<{ key: string; timestamp: number; size: number }> = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && isCacheKey(key) && !keysToRemove.includes(key)) {
        try {
          const cached = localStorage.getItem(key);
          if (cached) {
            const { timestamp } = JSON.parse(cached);
            cacheEntries.push({
              key,
              timestamp,
              size: new Blob([cached]).size
            });
          }
        } catch (error) {
          keysToRemove.push(key);
        }
      }
    }

    // Sort by timestamp (oldest first) and remove until under size limit
    cacheEntries.sort((a, b) => a.timestamp - b.timestamp);
    let currentSize = totalSize;
    
    for (const entry of cacheEntries) {
      if (currentSize <= CACHE_CONFIG.MAX_SIZE) break;
      keysToRemove.push(entry.key);
      currentSize -= entry.size;
    }
  }

  // Remove identified keys
  keysToRemove.forEach(key => localStorage.removeItem(key));
  
  if (keysToRemove.length > 0) {
    console.log(`Cache cleanup: removed ${keysToRemove.length} entries`);
  }
}

function isCacheKey(key: string): boolean {
  return key.startsWith('project-') || 
         key.startsWith('tasks-') || 
         key.startsWith('all-projects') ||
         key === MUTATION_QUEUE_KEY;
}