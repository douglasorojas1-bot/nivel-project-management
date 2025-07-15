import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './queryClient';
import { Task, Project, ProgressUpdate } from '../../shared/schema';
import { 
  calculateCompleteEarnedValueMetrics, 
  EarnedValueMetrics 
} from './earned-value';
import { calculateCPM, CPMTask } from './cpm-calculations';
import type { ScheduleMetrics } from '@/types/metrics';
import { TaskUpdateSchema } from '@/types/metrics';
import { QUERY_KEYS } from './constants';
import { validateApiResponse } from './project-validation';
import { z } from 'zod';
import { useDebouncedCalculation } from './performance-utils';

// ============================================================================
// SERVER DATA HOOKS - Primary source of truth for all server data
// ============================================================================

export interface DashboardData {
  project: Project;
  tasks: Task[];
  progressUpdates: ProgressUpdate[];
  earnedValueMetrics: EarnedValueMetrics;
  scheduleMetrics: ScheduleMetrics;
  reportsData: {
    monthlyMetrics: Array<{ month: string; planned: number; actual: number }>;
    budgetAnalysis: { totalBudget: number; spent: number; remaining: number };
  };
  cpmTasks?: CPMTask[]; // Optional CPM tasks data
}

// ============================================================================
// QUERY HOOKS
// ============================================================================

/**
 * Hook to fetch and calculate project dashboard data
 * @param projectId - The ID of the project to fetch
 * @returns {UseQueryResult<DashboardData>} Project dashboard data with calculated metrics
 */
export const useProjectData = (projectId: number) => {
  return useQuery({
    queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId),
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/projects/${projectId}/dashboard`);
      const data = await response.json();
      
      // Validate API response structure
      if (!validateApiResponse(data)) {
        throw new Error('Invalid API response structure');
      }
      
      // Cache data to localStorage for offline mode with expiration
      try {
        const cacheData = {
          data,
          timestamp: Date.now(),
          expiresAt: Date.now() + (60 * 60 * 1000) // 1 hour expiration
        };
        localStorage.setItem(`project_${projectId}_dashboard`, JSON.stringify(cacheData));
      } catch (error) {
        console.warn('Failed to cache project data:', error);
      }
      
      return data as DashboardData;
    },
    // Add offline mode support with placeholderData and expiration check
    placeholderData: () => {
      try {
        const cachedItem = localStorage.getItem(`project_${projectId}_dashboard`);
        if (cachedItem) {
          const cache = JSON.parse(cachedItem);
          
          // Check if cache is expired
          if (cache.expiresAt && Date.now() > cache.expiresAt) {
            localStorage.removeItem(`project_${projectId}_dashboard`);
            return undefined;
          }
          
          // Return cached data if valid
          return cache.data as DashboardData;
        }
      } catch (error) {
        console.warn('Failed to load cached project data:', error);
        // Clean up corrupted cache
        localStorage.removeItem(`project_${projectId}_dashboard`);
      }
      return undefined;
    },
    staleTime: 5 * 60 * 1000, // Consider data fresh for 5 minutes
    refetchInterval: false, // Disable automatic refetching since staleTime is 5 minutes
    refetchOnWindowFocus: true,
    refetchOnReconnect: true, // Refetch when network connection is restored
    retry: 3,
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
    select: (data): DashboardData => {
      // Validate data before calculations
      if (!data?.tasks || !Array.isArray(data.tasks)) {
        console.warn('Invalid task data received:', data);
        return {
          ...data,
          earnedValueMetrics: {
            plannedValue: 0,
            earnedValue: 0,
            actualCost: 0,
            scheduleVariance: 0,
            costVariance: 0,
            schedulePerformanceIndex: 1.0,
            costPerformanceIndex: 1.0
          },
          scheduleMetrics: {
            criticalPathLength: 0,
            totalFloat: 0,
            resourceEfficiency: 0,
            scheduleCompression: 0,
            parallelActivities: 0,
            riskScore: 0,
            criticalTasks: [],
            scheduleEfficiency: 0,
            activeTaskCount: 0
          },
          cpmTasks: []
        };
      }
      
      return {
        ...data,
        // Calculate derived data on the client
        earnedValueMetrics: calculateCompleteEarnedValueMetrics(data.tasks),
        scheduleMetrics: calculateScheduleMetrics(data.tasks),
        cpmTasks: calculateCPM(data.tasks)
      };
    }
  });
};

/**
 * Hook to fetch all projects
 * @returns {UseQueryResult<Project[]>} Array of all projects
 */
export const useAllProjects = () => {
  return useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/projects');
      const data = await response.json();
      return data as Project[];
    },
    staleTime: 2 * 60 * 1000, // Projects don't change often
  });
};

export const useTasksByProject = (projectId: number) => {
  return useQuery({
    queryKey: ['projects', projectId, 'tasks'],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/projects/${projectId}/tasks`);
      const data = await response.json();
      return data as Task[];
    },
    staleTime: 30 * 1000,
  });
};

// ============================================================================
// MUTATION HOOKS
// ============================================================================

/**
 * Hook to update a task with runtime validation and optimistic updates
 * @returns {UseMutationResult} Mutation function to update task properties
 */
export const useUpdateTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, updates }: { taskId: number; updates: Partial<Task> }) => {
      // Runtime validation with Zod
      try {
        const validatedUpdates = TaskUpdateSchema.parse(updates);
        
        // Validate dates if provided using UTC conversion
        if (validatedUpdates.startDate && validatedUpdates.endDate) {
          const { validateDateRange } = await import('./date-utils');
          if (!validateDateRange(validatedUpdates.startDate, validatedUpdates.endDate)) {
            throw new Error('Task end date must be after or equal to start date');
          }
        }
        
        const response = await apiRequest('PATCH', `/api/tasks/${taskId}`, validatedUpdates);
        const data = await response.json();
        
        // Validate response data
        if (!data || typeof data !== 'object' || typeof data.id !== 'number') {
          throw new Error('Invalid response from server');
        }
        
        return data as Task;
      } catch (error) {
        if (error instanceof z.ZodError) {
          throw new Error(`Validation error: ${error.errors.map(e => e.message).join(', ')}`);
        }
        throw error;
      }
    },
    onMutate: async ({ taskId, updates }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ 
        predicate: (query) => 
          query.queryKey.includes('projects') && 
          (query.queryKey.includes('dashboard') || query.queryKey.includes('tasks'))
      });
      
      // Snapshot the previous values
      const previousProjectData = queryClient.getQueriesData({
        predicate: (query) => 
          query.queryKey.includes('projects') && 
          query.queryKey.includes('dashboard')
      });
      
      // Optimistically update to the new value
      queryClient.setQueriesData({
        predicate: (query) => 
          query.queryKey.includes('projects') && 
          query.queryKey.includes('dashboard')
      }, (old: any) => {
        if (!old?.tasks) return old;
        return {
          ...old,
          tasks: old.tasks.map((task: Task) =>
            task.id === taskId ? { ...task, ...updates } : task
          )
        };
      });
      
      return { previousProjectData };
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousProjectData) {
        context.previousProjectData.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
      console.error('Task update failed:', error);
    },
    onSettled: (data, error, { taskId }) => {
      // Always refetch after error or success
      if (data?.projectId) {
        queryClient.invalidateQueries({ queryKey: ['projects', data.projectId, 'dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['projects', data.projectId, 'tasks'] });
      }
      queryClient.invalidateQueries({ queryKey: ['tasks', taskId] });
    }
  });
};

export const useUpdateTaskProgress = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, progress }: { taskId: number; progress: number }) => {
      // Validate progress is within valid range
      if (progress < 0 || progress > 100) {
        throw new Error(`Progress must be between 0 and 100. Received: ${progress}`);
      }
      
      const response = await apiRequest('PATCH', `/api/tasks/${taskId}`, { 
        progressPercent: Math.round(progress) // Ensure integer value
      });
      const data = await response.json();
      return data as Task;
    },
    // Optimistic update
    onMutate: async ({ taskId, progress }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['projects'] });
      
      // Get the previous data
      const previousData = queryClient.getQueryData(['projects']);
      
      // Optimistically update all queries that might contain this task
      queryClient.setQueriesData(
        { queryKey: ['projects'], exact: false },
        (old: any) => {
          if (!old) return old;
          
          // Update task progress in the cached data
          if (old.tasks && Array.isArray(old.tasks)) {
            return {
              ...old,
              tasks: old.tasks.map((task: Task) =>
                task.id === taskId ? { ...task, progressPercent: progress } : task
              )
            };
          }
          return old;
        }
      );
      
      // Return context with previous data for rollback
      return { previousData, taskId, progress };
    },
    onError: (error: Error, variables, context) => {
      console.error('Failed to update task progress:', error.message);
      // Rollback on error using setQueriesData for safety
      if (context?.previousData) {
        queryClient.setQueriesData(
          { queryKey: ['projects'], exact: false },
          context.previousData
        );
      }
    },
    onSettled: (data) => {
      const projectId = data?.projectId;
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'tasks'] });
      } else {
        // Fallback: invalidate all project queries if projectId not in response
        console.warn('Task progress response missing projectId - performing broad cache invalidation');
        queryClient.invalidateQueries({ queryKey: ['projects'] });
      }
    }
  });
};

export const useUpdateTaskCost = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, actualCost }: { taskId: number; actualCost: number }) => {
      // Validate cost is non-negative
      if (actualCost < 0) {
        throw new Error(`Cost must be non-negative. Received: ${actualCost}`);
      }
      
      const response = await apiRequest('PATCH', `/api/tasks/${taskId}`, { 
        actualCost: actualCost.toString() 
      });
      const data = await response.json();
      return data as Task;
    },
    // Optimistic update
    onMutate: async ({ taskId, actualCost }) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['projects'] });
      
      // Get all queries that might contain this task
      const previousQueries: Record<string, unknown> = {};
      
      // Optimistically update all queries that might contain this task
      queryClient.setQueriesData(
        { queryKey: ['projects'], exact: false },
        (old: any) => {
          if (!old) return old;
          
          // Store previous data for rollback
          const queryKey = JSON.stringify(['projects']);
          if (!previousQueries[queryKey]) {
            previousQueries[queryKey] = old;
          }
          
          // Update task cost in the cached data
          if (old.tasks && Array.isArray(old.tasks)) {
            return {
              ...old,
              tasks: old.tasks.map((task: Task) =>
                task.id === taskId ? { ...task, actualCost: actualCost.toString() } : task
              )
            };
          }
          return old;
        }
      );
      
      // Return context with previous data for rollback
      return { previousQueries, taskId, actualCost };
    },
    onError: (error: Error, variables, context) => {
      console.error('Failed to update task cost:', error.message);
      // Rollback on error using setQueriesData for safety
      if (context?.previousQueries) {
        Object.entries(context.previousQueries).forEach(([key, data]) => {
          queryClient.setQueriesData(
            { queryKey: JSON.parse(key), exact: true },
            data
          );
        });
      }
    },
    onSettled: (data) => {
      const projectId = data?.projectId;
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'tasks'] });
      } else {
        // Fallback: invalidate all project queries if projectId not in response
        console.warn('Task cost response missing projectId - performing broad cache invalidation');
        queryClient.invalidateQueries({ queryKey: ['projects'] });
      }
    }
  });
};

export const useCreateTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (task: Omit<Task, 'id'>) => {
      // Validate dates
      const start = new Date(task.startDate);
      const end = new Date(task.endDate);
      if (start > end) {
        throw new Error('Task end date must be after or equal to start date');
      }
      
      const response = await apiRequest('POST', '/api/tasks', task);
      const data = await response.json();
      return data as Task;
    },
    onSuccess: (data) => {
      const projectId = data?.projectId;
      if (projectId) {
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'tasks'] });
      } else {
        // Fallback: invalidate all project queries if projectId not in response
        queryClient.invalidateQueries({ queryKey: ['projects'] });
      }
    }
  });
};

export const useDeleteTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (taskId: number) => {
      await apiRequest('DELETE', `/api/tasks/${taskId}`);
      return taskId;
    },
    onSuccess: (taskId, variables) => {
      // We need to invalidate based on the project, but we don't have it
      // So we'll invalidate all dashboard queries
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    }
  });
};

export const useCreateProgressUpdate = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (update: Omit<ProgressUpdate, 'id'>) => {
      const response = await apiRequest('POST', '/api/progress-updates', update);
      const data = await response.json();
      return data as ProgressUpdate;
    },
    onSuccess: (data) => {
      // Invalidate task and project queries
      queryClient.invalidateQueries({ queryKey: ['tasks', data.taskId] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    }
  });
};

// ============================================================================
// CALCULATION HELPERS
// ============================================================================

const calculateScheduleMetrics = (tasks: Task[]): ScheduleMetrics => {
  // Handle empty tasks array
  if (!tasks.length) {
    return {
      criticalPathLength: 0,
      totalFloat: 0,
      resourceEfficiency: 0,
      scheduleCompression: 0,
      parallelActivities: 0,
      riskScore: 0,
      criticalTasks: [],
      scheduleEfficiency: 0,
      activeTaskCount: 0
    };
  }

  const cpmTasks = calculateCPM(tasks);
  const criticalTasks = tasks.filter(task => {
    const cpmTask = cpmTasks.find(cpm => cpm.id === task.id);
    return cpmTask?.float === 0;
  });
  
  const totalFloat = tasks.reduce((sum, task) => {
    const cpmTask = cpmTasks.find(cpm => cpm.id === task.id);
    return sum + (cpmTask?.float || 0);
  }, 0);
  
  const activeTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
  const resourceEfficiency = (activeTasks.length / tasks.length) * 100;
  
  return {
    criticalPathLength: criticalTasks.length,
    totalFloat,
    resourceEfficiency,
    scheduleCompression: totalFloat * 0.3,
    parallelActivities: activeTasks.length,
    riskScore: criticalTasks.length > 0 ? (criticalTasks.length / tasks.length) * 100 : 0,
    criticalTasks: criticalTasks.map(t => ({ id: t.id, name: t.name, float: 0 })),
    scheduleEfficiency: criticalTasks.length > 0 ? (criticalTasks.length / tasks.length) * 100 : 100,
    activeTaskCount: activeTasks.length
  };
};

// ============================================================================
// FILTERED DATA HOOKS
// ============================================================================

export const useFilteredTasks = (tasks: Task[], taskFilter: string, tradeFilter: string | null) => {
  return tasks.filter(task => {
    if (taskFilter !== 'all' && task.status !== taskFilter) return false;
    if (tradeFilter && !task.name.toLowerCase().includes(tradeFilter.toLowerCase())) return false;
    return true;
  });
};