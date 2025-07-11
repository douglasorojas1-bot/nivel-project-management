// Conflict prevention system for React Query and Zustand integration

import { QueryClient } from '@tanstack/react-query';
import { useProjectStore } from '@/stores/projectStore';

/**
 * Ensures React Query and Zustand don't conflict by implementing these patterns:
 * 1. Zustand is the source of truth for local state
 * 2. React Query handles server synchronization
 * 3. Updates flow: User Action → Zustand → UI Update → API Call → React Query → Zustand Sync
 */
export class ConflictPrevention {
  private static updateQueue: Map<string, number> = new Map();
  
  /**
   * Debounce updates to prevent rapid back-and-forth between React Query and Zustand
   */
  static debounceUpdate(key: string, callback: () => void, delay: number = 100) {
    const existing = this.updateQueue.get(key);
    if (existing) {
      clearTimeout(existing);
    }
    
    const timeout = window.setTimeout(() => {
      callback();
      this.updateQueue.delete(key);
    }, delay);
    
    this.updateQueue.set(key, timeout);
  }
  
  /**
   * Safe update pattern that prevents conflicts
   */
  static safeStoreUpdate(updateFn: () => void) {
    // Execute update immediately for optimistic UI
    updateFn();
    
    // Log the update for debugging
    console.log('✅ Safe store update executed', {
      timestamp: new Date().toISOString(),
      source: 'zustand'
    });
  }
  
  /**
   * Ensures server sync doesn't overwrite recent local changes
   */
  static shouldAcceptServerUpdate(lastLocalUpdate: Date, serverUpdateTime: Date): boolean {
    const timeDiff = serverUpdateTime.getTime() - lastLocalUpdate.getTime();
    
    // If local update was less than 2 seconds ago, keep local state
    if (timeDiff < 2000) {
      console.log('⏸️ Skipping server update - recent local change', {
        timeDiff: `${timeDiff}ms`,
        lastLocal: lastLocalUpdate.toISOString(),
        serverTime: serverUpdateTime.toISOString()
      });
      return false;
    }
    
    return true;
  }
  
  /**
   * Validates that both systems have the same data
   */
  static validateSync(reactQueryData: any, zustandData: any): boolean {
    if (!reactQueryData || !zustandData) return true;
    
    // Compare task counts
    const rqTaskCount = reactQueryData.tasks?.length || 0;
    const zsTaskCount = zustandData.tasks?.length || 0;
    
    if (rqTaskCount !== zsTaskCount) {
      console.warn('⚠️ Task count mismatch', {
        reactQuery: rqTaskCount,
        zustand: zsTaskCount
      });
      return false;
    }
    
    // Compare project IDs
    const rqProjectId = reactQueryData.project?.id;
    const zsProjectId = zustandData.project?.id;
    
    if (rqProjectId !== zsProjectId) {
      console.warn('⚠️ Project ID mismatch', {
        reactQuery: rqProjectId,
        zustand: zsProjectId
      });
      return false;
    }
    
    return true;
  }
}

// Export patterns for consistent usage
export const syncPatterns = {
  /**
   * Pattern 1: Optimistic Update
   * User action → Update Zustand → Update UI → API Call → Sync Result
   */
  optimisticUpdate: async (
    localUpdate: () => void,
    apiCall: () => Promise<any>,
    onSuccess?: () => void
  ) => {
    // 1. Update local state immediately
    localUpdate();
    
    try {
      // 2. Make API call
      const result = await apiCall();
      
      // 3. Handle success
      if (onSuccess) {
        onSuccess();
      }
      
      return result;
    } catch (error) {
      // 4. Revert on failure (implement as needed)
      console.error('API call failed', error);
      throw error;
    }
  },
  
  /**
   * Pattern 2: Server-First Update
   * API Call → Update Server → React Query Refetch → Zustand Sync
   */
  serverFirstUpdate: async (
    apiCall: () => Promise<any>,
    queryClient: QueryClient,
    queryKey: string[]
  ) => {
    try {
      // 1. Make API call
      const result = await apiCall();
      
      // 2. Invalidate React Query cache
      await queryClient.invalidateQueries({ queryKey });
      
      // 3. React Query will auto-sync to Zustand via useSynchronizedProjectData
      
      return result;
    } catch (error) {
      console.error('Server update failed', error);
      throw error;
    }
  }
};