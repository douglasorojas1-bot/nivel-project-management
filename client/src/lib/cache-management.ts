/**
 * Advanced cache management utilities for offline support
 */

import { useEffect } from 'react';

// Cache configuration
export const CACHE_CONFIG = {
  EXPIRY_TIME: 60 * 60 * 1000, // 1 hour
  MAX_SIZE: 4 * 1024 * 1024, // 4MB
  CLEANUP_INTERVAL: 15 * 60 * 1000, // 15 minutes
};

// Cache management hook for periodic cleanup
export function useCacheManager() {
  useEffect(() => {
    const interval = setInterval(() => {
      cleanupExpiredCache();
    }, CACHE_CONFIG.CLEANUP_INTERVAL);

    return () => clearInterval(interval);
  }, []);
}

// Offline mutation queue for disconnected scenarios
interface QueuedMutation {
  id: string;
  method: string;
  url: string;
  data: any;
  timestamp: number;
}

const MUTATION_QUEUE_KEY = 'offline-mutation-queue';

export function queueOfflineMutation(method: string, url: string, data: any) {
  if (navigator.onLine) return false; // Don't queue if online

  const mutation: QueuedMutation = {
    id: Date.now().toString(),
    method,
    url,
    data,
    timestamp: Date.now(),
  };

  try {
    const existingQueue = localStorage.getItem(MUTATION_QUEUE_KEY);
    const queue: QueuedMutation[] = existingQueue ? JSON.parse(existingQueue) : [];
    queue.push(mutation);
    localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(queue));
    return true;
  } catch (error) {
    console.warn('Failed to queue offline mutation:', error);
    return false;
  }
}

export function processOfflineQueue(apiRequest: Function) {
  try {
    const queueData = localStorage.getItem(MUTATION_QUEUE_KEY);
    if (!queueData) return;

    const queue: QueuedMutation[] = JSON.parse(queueData);
    const processedIds: string[] = [];

    Promise.all(
      queue.map(async (mutation) => {
        try {
          await apiRequest(mutation.method, mutation.url, mutation.data);
          processedIds.push(mutation.id);
        } catch (error) {
          console.warn('Failed to process queued mutation:', error);
        }
      })
    ).then(() => {
      // Remove processed mutations from queue
      const remainingQueue = queue.filter(m => !processedIds.includes(m.id));
      if (remainingQueue.length === 0) {
        localStorage.removeItem(MUTATION_QUEUE_KEY);
      } else {
        localStorage.setItem(MUTATION_QUEUE_KEY, JSON.stringify(remainingQueue));
      }
    });
  } catch (error) {
    console.warn('Failed to process offline queue:', error);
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