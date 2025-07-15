import { useQueryClient } from "@tanstack/react-query";
import { dashboardState } from "@/lib/dashboard-state";

/**
 * Comprehensive synchronization utility for ensuring ALL components 
 * across the entire system update when tasks or projects change.
 * 
 * This ensures complete real-time synchronization across:
 * - Dashboard (all EVM metrics, health cards, task lists, gantt charts)
 * - Projects page (all project listings)
 * - Schedule tab (all timeline views, gantt charts)
 * - Reports page (all financial metrics, cash flow charts)
 * - AI analysis (all data for Claude validation)
 * - All metric calculations and visualizations
 * - Single Source of Truth state management systems
 */

/**
 * Invalidates ALL possible query keys that could be affected by task/project changes
 */
export function invalidateAllProjectQueries(queryClient: any, projectId: number, taskId?: number) {
  // Core project and task queries
  queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/dashboard`] });
  queryClient.invalidateQueries({ queryKey: [`/api/projects`] });
  queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
  
  // Task-specific queries
  if (taskId) {
    queryClient.invalidateQueries({ queryKey: [`/api/tasks/${taskId}`] });
  }
  
  // Dashboard-specific queries (all tabs and components)
  queryClient.invalidateQueries({ queryKey: [`dashboard-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`project-data-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`earned-value-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`health-metrics-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`schedule-analysis-${projectId}`] });
  
  // Schedule and timeline queries
  queryClient.invalidateQueries({ queryKey: [`schedule-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`gantt-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`timeline-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`critical-path-${projectId}`] });
  
  // Reports and financial queries
  queryClient.invalidateQueries({ queryKey: [`reports-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`cash-flow-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`budget-analysis-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`financial-metrics-${projectId}`] });
  
  // AI analysis queries
  queryClient.invalidateQueries({ queryKey: [`ai-analysis-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`ai-validation-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`sync-validation-${projectId}`] });
  
  // Network diagram and engineering queries
  queryClient.invalidateQueries({ queryKey: [`network-diagram-${projectId}`] });
  queryClient.invalidateQueries({ queryKey: [`engineering-analysis-${projectId}`] });
  
  // Wildcard invalidation for any project-related queries
  queryClient.invalidateQueries({ 
    predicate: (query: any) => {
      const key = query.queryKey?.[0];
      return typeof key === 'string' && (
        key.includes(`projects/${projectId}`) ||
        key.includes(`project-${projectId}`) ||
        key.includes(`dashboard`) ||
        key.includes(`schedule`) ||
        key.includes(`reports`) ||
        key.includes(`gantt`) ||
        key.includes(`timeline`) ||
        key.includes(`evm`) ||
        key.includes(`earned-value`) ||
        key.includes(`health`) ||
        key.includes(`cash-flow`) ||
        key.includes(`budget`) ||
        key.includes(`ai-`) ||
        key.includes(`sync-`) ||
        key.includes(`network-`) ||
        key.includes(`engineering-`)
      );
    }
  });
}

/**
 * Forces immediate refetch of critical queries for instant UI updates
 */
export function forceRefetchCriticalQueries(queryClient: any, projectId: number) {
  // Core dashboard data - highest priority
  queryClient.refetchQueries({ queryKey: [`/api/projects/${projectId}/dashboard`] });
  queryClient.refetchQueries({ queryKey: [`/api/projects`] });
  queryClient.refetchQueries({ queryKey: [`/api/projects/${projectId}/tasks`] });
  
  // Force refetch of any dashboard-related queries
  queryClient.refetchQueries({ 
    predicate: (query: any) => {
      const key = query.queryKey?.[0];
      return typeof key === 'string' && (
        key.includes(`projects/${projectId}`) ||
        key.includes(`dashboard`) ||
        key.includes(`project-data`)
      );
    }
  });
}

/**
 * Complete synchronization function that should be called after any 
 * task or project modification to ensure EVERYTHING updates
 */
export function synchronizeAllComponents(queryClient: any, projectId: number, taskId?: number) {
  console.log('🔄 COMPLETE SYNCHRONIZATION: Starting full system sync...', {
    projectId,
    taskId,
    timestamp: new Date().toISOString()
  });
  
  // Step 1: Update Single Source of Truth state management
  dashboardState.forceRefresh();
  
  // Step 2: Invalidate ALL possible queries
  invalidateAllProjectQueries(queryClient, projectId, taskId);
  
  // Step 3: Force immediate refetch of critical queries
  forceRefetchCriticalQueries(queryClient, projectId);
  
  // Step 4: Invalidate any remaining queries that might have been missed
  queryClient.invalidateQueries();
  
  console.log('✅ COMPLETE SYNCHRONIZATION: Full system sync completed with Single Source of Truth');
}

/**
 * Hook for easy access to synchronization functions
 */
export function useSynchronization() {
  const queryClient = useQueryClient();
  
  return {
    synchronizeAll: (projectId: number, taskId?: number) => 
      synchronizeAllComponents(queryClient, projectId, taskId),
    invalidateAll: (projectId: number, taskId?: number) => 
      invalidateAllProjectQueries(queryClient, projectId, taskId),
    forceRefetch: (projectId: number) => 
      forceRefetchCriticalQueries(queryClient, projectId)
  };
}