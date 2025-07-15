/**
 * Cache management utilities for API responses
 */

interface CacheEntry {
  data: any;
  timestamp: number;
  ttl: number;
}

const CACHE_PREFIX = 'api_cache_';

/**
 * High Priority Fix: Date rehydration function to restore Date objects from JSON strings
 */
const rehydrateDates = (obj: any): any => {
  if (obj === null || typeof obj !== 'object') return obj;
  
  if (Array.isArray(obj)) {
    return obj.map(item => rehydrateDates(item));
  }
  
  const result: any = {};
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const value = obj[key];
      
      // Check if key suggests a date field and value is a string that looks like a date
      if ((key.includes('Date') || key.includes('date') || key === 'createdAt' || key === 'updatedAt') && 
          typeof value === 'string' && 
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
        result[key] = new Date(value);
      } else if (typeof value === 'object') {
        result[key] = rehydrateDates(value);
      } else {
        result[key] = value;
      }
    }
  }
  
  return result;
};

/**
 * Gets cached data for a URL
 * @param url - URL to get cached data for
 * @returns {any | null} Cached data or null if not found/expired
 */
export const getCachedData = (url: string): any | null => {
  try {
    const key = `${CACHE_PREFIX}${url}`;
    const cached = localStorage.getItem(key);
    
    if (!cached) return null;
    
    const entry: CacheEntry = JSON.parse(cached);
    const now = Date.now();
    
    // Check if cache entry is expired
    if (now - entry.timestamp > entry.ttl) {
      localStorage.removeItem(key);
      return null;
    }
    
    // High Priority Fix: Rehydrate dates from JSON strings back to Date objects
    return rehydrateDates(entry.data);
  } catch (error) {
    console.warn('Failed to get cached data:', error);
    return null;
  }
};

/**
 * Sets cached data for a URL
 * @param url - URL to cache data for
 * @param data - Data to cache
 * @param ttl - Time to live in milliseconds
 */
export const setCachedData = (url: string, data: any, ttl: number): void => {
  try {
    const key = `${CACHE_PREFIX}${url}`;
    const entry: CacheEntry = {
      data,
      timestamp: Date.now(),
      ttl
    };
    
    localStorage.setItem(key, JSON.stringify(entry));
  } catch (error) {
    console.warn('Failed to set cached data:', error);
  }
};

/**
 * Clears expired cache entries
 */
export const clearExpiredCache = (): void => {
  try {
    const now = Date.now();
    const keysToRemove: string[] = [];
    
    // Iterate through localStorage to find cache entries
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) {
        const cached = localStorage.getItem(key);
        if (cached) {
          try {
            const entry: CacheEntry = JSON.parse(cached);
            if (now - entry.timestamp > entry.ttl) {
              keysToRemove.push(key);
            }
          } catch (error) {
            // Invalid cache entry, mark for removal
            keysToRemove.push(key);
          }
        }
      }
    }
    
    // Remove expired entries
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Failed to clear expired cache:', error);
  }
};

/**
 * Clears all cached data
 */
export const clearAllCache = (): void => {
  try {
    const keysToRemove: string[] = [];
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    
    keysToRemove.forEach(key => localStorage.removeItem(key));
  } catch (error) {
    console.warn('Failed to clear all cache:', error);
  }
};

/**
 * Gets cache statistics
 * @returns {object} Cache statistics
 */
export const getCacheStats = (): { entries: number; totalSize: number } => {
  let entries = 0;
  let totalSize = 0;
  
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(CACHE_PREFIX)) {
        entries++;
        const value = localStorage.getItem(key);
        if (value) {
          totalSize += value.length;
        }
      }
    }
  } catch (error) {
    console.warn('Failed to get cache stats:', error);
  }
  
  return { entries, totalSize };
};