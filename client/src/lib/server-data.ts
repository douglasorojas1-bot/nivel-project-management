import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Task, Project, ProgressUpdate, BudgetLog, insertTaskSchema, insertProjectSchema } from '@shared/schema';
import { useOptionalApiContext } from './api-context';
import { QUERY_KEYS, API_ENDPOINTS } from './constants';
import { validateApiResponse, validateTask } from './project-validation';
import { z } from 'zod';
import { useCacheManager, CACHE_CONFIG } from './cache-management';
import { apiRequest as defaultApiRequest } from './queryClient';
import type { LogEntry } from '@/components/audit-trail';

/**
 * Server data hooks using React Query for caching and synchronization
 */

// Initialize offline cache cleanup on module load
if (typeof window !== 'undefined') {
  // Clean up expired cache entries on app initialization
  setTimeout(() => {
    try {
      cleanupExpiredCache();
    } catch (error) {
      console.warn('Failed to cleanup expired cache on initialization:', error);
    }
  }, 1000);
}

// Debounced cache updates to prevent excessive localStorage writes
let cacheUpdateTimeouts: Map<string, NodeJS.Timeout> = new Map();

const debouncedSetOfflineData = (key: string, data: any) => {
  // Clear existing timeout for this key
  if (cacheUpdateTimeouts.has(key)) {
    clearTimeout(cacheUpdateTimeouts.get(key)!);
  }
  
  // Set new timeout
  const timeoutId = setTimeout(() => {
    setOfflineData(key, data);
    cacheUpdateTimeouts.delete(key); // Clean up timeout reference
  }, 500); // 500ms debounce
  
  cacheUpdateTimeouts.set(key, timeoutId);
};

// Cleanup function to clear all pending timeouts
const clearAllCacheTimeouts = () => {
  cacheUpdateTimeouts.forEach((timeoutId) => {
    clearTimeout(timeoutId);
  });
  cacheUpdateTimeouts.clear();
};

const useResolvedApiRequest = () => {
  const context = useOptionalApiContext();
  return context?.apiRequest ?? defaultApiRequest;
};

// Enhanced apiRequest with timeout handling
const withTimeout = async (promise: Promise<Response>, timeoutMs: number = 30000): Promise<Response> => {
  const timeoutPromise = new Promise<Response>((_, reject) => {
    setTimeout(() => reject(new Error('Request timeout')), timeoutMs);
  });
  
  return Promise.race([promise, timeoutPromise]);
};

// Offline support helpers with cache management
const getOfflineData = (key: string) => {
  try {
    const cached = localStorage.getItem(key);
    if (cached) {
      const { data, timestamp } = JSON.parse(cached);
      // Return cached data if less than 1 hour old
      if (Date.now() - timestamp < CACHE_CONFIG.EXPIRY_TIME) {
        // High Priority Fix: Rehydrate Dates from JSON strings
        return rehydrateDates(data);
      }
      // Remove expired cache entry
      localStorage.removeItem(key);
    }
  } catch (error) {
    console.warn('Failed to get offline data:', error);
  }
  return null;
}

// Helper function to rehydrate Date objects from JSON strings
const rehydrateDates = (data: any): any => {
  if (!data) return data;
  
  if (Array.isArray(data)) {
    return data.map(item => rehydrateDates(item));
  }
  
  if (typeof data === 'object') {
    const rehydrated = { ...data };
    
    // Rehydrate common date fields
    ['startDate', 'endDate', 'createdAt', 'updatedAt', 'timestamp'].forEach(field => {
      if (rehydrated[field] && typeof rehydrated[field] === 'string') {
        try {
          const date = new Date(rehydrated[field]);
          if (!isNaN(date.getTime())) {
            rehydrated[field] = date;
          }
        } catch (error) {
          console.warn(`Failed to rehydrate date field ${field}:`, error);
        }
      }
    });
    
    return rehydrated;
  }
  
  return data;
};

const setOfflineData = (key: string, data: any) => {
  try {
    // Enhanced error handling for all cache operations
    if (data === undefined || data === null) {
      console.warn('Attempted to cache undefined/null data for key:', key);
      return;
    }
    
    // Handle non-serializable data (like Dates)
    const sanitizedData = JSON.parse(JSON.stringify(data));
    
    const cacheEntry = JSON.stringify({
      data: sanitizedData,
      timestamp: Date.now()
    });
    
    // Check if adding this would exceed size limit
    const currentSize = new Blob([JSON.stringify(localStorage)]).size;
    const entrySize = new Blob([cacheEntry]).size;
    
    if (currentSize + entrySize > CACHE_CONFIG.MAX_SIZE) {
      // Clean up old cache entries
      cleanupExpiredCache();
    }
    
    localStorage.setItem(key, cacheEntry);
  } catch (error: any) {
    console.warn('Failed to set offline data:', error);
    
    // Enhanced error handling with user notification
    if (error?.name === 'QuotaExceededError') {
      cleanupExpiredCache();
      try {
        const cacheEntry = JSON.stringify({
          data: JSON.parse(JSON.stringify(data)),
          timestamp: Date.now()
        });
        localStorage.setItem(key, cacheEntry);
      } catch (retryError: any) {
        console.warn('Failed to set offline data after cleanup:', retryError);
        
        // Notify user of storage issues
        if (typeof window !== 'undefined' && window.dispatchEvent) {
          window.dispatchEvent(new CustomEvent('cache-error', {
            detail: { message: 'Storage quota exceeded. Some offline features may not work.' }
          }));
        }
      }
    } else if (error?.name === 'TypeError' && error?.message?.includes('circular')) {
      console.warn('Circular reference detected in cache data:', key);
      // Notify user of data issues
      if (typeof window !== 'undefined' && window.dispatchEvent) {
        window.dispatchEvent(new CustomEvent('cache-warning', {
          detail: { message: 'Some data could not be cached due to circular references.' }
        }));
      }
    }
  }
};

const cleanupExpiredCache = () => {
  const now = Date.now();
  const keysToRemove: string[] = [];
  
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith('project-') || key.startsWith('tasks-') || key.startsWith('all-projects'))) {
      try {
        const cached = localStorage.getItem(key);
        if (cached) {
          const { timestamp } = JSON.parse(cached);
          if (now - timestamp > CACHE_CONFIG.EXPIRY_TIME) {
            keysToRemove.push(key);
          }
        }
      } catch (error) {
        // If we can't parse it, remove it
        keysToRemove.push(key);
      }
    }
  }
  
  keysToRemove.forEach(key => localStorage.removeItem(key));
  if (keysToRemove.length > 0) {
    console.log(`Cleaned up ${keysToRemove.length} expired cache entries`);
  }
};

export function useProjectData(projectId: number) {
  const apiRequest = useResolvedApiRequest();
  // Initialize cache management
  useCacheManager();
  
  return useQuery({
    queryKey: [`/api/projects/${projectId}/dashboard`],
    queryFn: async () => {
      const response = await apiRequest('GET', `${API_ENDPOINTS.PROJECTS}/${projectId}/dashboard`);
      const data = await response.json();
      
      // Validate response data before returning
      if (!validateApiResponse(data)) {
        throw new Error('Invalid API response structure');
      }
      
      // Cache for offline use with debouncing
      debouncedSetOfflineData(`project-${projectId}-dashboard-v2`, data);
      
      return data;
    },
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (was cacheTime in v4)
    refetchOnReconnect: true, // Network recovery
    placeholderData: () => getOfflineData(`project-${projectId}-dashboard-v2`), // Offline support
  });
}

export function useAllProjects() {
  const apiRequest = useResolvedApiRequest();
  
  return useQuery({
    queryKey: ['/api/projects'],
    queryFn: async () => {
      const response = await apiRequest('GET', API_ENDPOINTS.PROJECTS);
      const data = await response.json();
      
      // Validate response data before returning
      if (!Array.isArray(data)) {
        throw new Error('Invalid projects response: expected array');
      }
      
      // Cache for offline use with debouncing
      debouncedSetOfflineData('all-projects-v2', data);
      
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes (was cacheTime in v4)
    refetchOnReconnect: true, // Network recovery
    placeholderData: () => getOfflineData('all-projects-v2'), // Offline support
  });
}

export function useTasksByProject(projectId: number) {
  const apiRequest = useResolvedApiRequest();
  
  return useQuery({
    queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId),
    queryFn: async () => {
      const response = await apiRequest('GET', `${API_ENDPOINTS.TASKS}?projectId=${projectId}`);
      const data = await response.json();
      
      // Enhanced type safety with full Zod array validation
      const tasksArraySchema = z.array(z.object({
        id: z.number(),
        name: z.string(),
        projectId: z.number(),
        progressPercent: z.number().min(0).max(100),
        estimatedCost: z.number().min(0),
        actualCost: z.number().min(0),
        status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
        startDate: z.string(),
        endDate: z.string(),
        description: z.string().optional(),
        dependencies: z.string().optional(),
        contractor: z.string().optional(),
        subcontractor: z.string().optional(),
        phase: z.string().optional(),
      }).passthrough());
      
      try {
        const validatedTasks = tasksArraySchema.parse(data);
        
        // Cache for offline use with debouncing
        debouncedSetOfflineData(`tasks-project-${projectId}-v2`, validatedTasks);
        
        return validatedTasks;
      } catch (error: any) {
        throw new Error('Invalid tasks response format: ' + error?.message);
      }
    },
    enabled: !!projectId,
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes (was cacheTime in v4)
    refetchOnReconnect: true, // Network recovery
    placeholderData: () => getOfflineData(`tasks-project-${projectId}-v2`), // Offline support
  });
}

export function useUpdateTask() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, data, projectId }: { taskId: number; data: Partial<Task>; projectId?: number }) => {
      if (!projectId) {
        throw new Error('Project ID is required for task updates');
      }
      
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}`, data);
      const responseData = await response.json();
      
      // Enhanced type safety with Zod parsing
      try {
        const taskSchema = z.object({
          id: z.number(),
          name: z.string(),
          projectId: z.number(),
          progressPercent: z.number().min(0).max(100),
          estimatedCost: z.string(), // Fix: Server returns strings for decimal fields
          actualCost: z.string(), // Fix: Server returns strings for decimal fields
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
          description: z.string().optional(),
          dependencies: z.string().optional().nullable(),
          contractor: z.string().optional().nullable(),
          subcontractor: z.string().optional().nullable(),
          phase: z.string().optional(),
        }).passthrough();
        
        return taskSchema.parse(responseData);
      } catch (error: any) {
        throw new Error('Invalid task data received from server: ' + error?.message);
      }
    },
    // Optimistic updates for instant UI feedback
    onMutate: async ({ taskId, data, projectId }) => {
      // Fallback Safety: Never fallback to projectId=1, throw error instead
      if (!projectId) {
        // Dispatch error event for user feedback
        window.dispatchEvent(new CustomEvent('cache-error', {
          detail: { 
            type: 'destructive',
            message: 'Project ID is required for task updates. Please refresh the page.' 
          }
        }));
        throw new Error('Project ID is required for task updates');
      }
      
      // Cancel outgoing refetches so they don't overwrite our optimistic update
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId) });
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
      
      // Snapshot the previous values
      const previousTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId));
      const previousDashboard = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Optimistically update the task in the cache
      queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId), (oldData: Task[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(task => 
          task.id === taskId 
            ? { ...task, ...data } 
            : task
        );
      });
      
      // Return a rollback function
      return { previousTasks, previousDashboard, projectId };
    },
    // Rollback on error
    onError: (error, variables, context) => {
      if (context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(context.projectId), context.previousTasks);
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousDashboard);
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries using proper query key functions
      if (data.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(data.projectId) });
      }
      if (variables?.taskId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BUDGET_LOGS(variables.taskId) });
      }
      // Invalidate audit logs
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
}

export function useUpdateTaskProgress() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, progressPercent, projectId }: { taskId: number; progressPercent: number; projectId?: number }) => {
      // Validate input
      if (progressPercent < 0 || progressPercent > 100) {
        throw new Error('Progress percent must be between 0 and 100');
      }
      
      if (!projectId) {
        throw new Error('Project ID is required for progress updates');
      }
      
      const response = await apiRequest('PATCH', API_ENDPOINTS.TASK_PROGRESS(taskId), { progressPercent });
      const responseData = await response.json();
      
      // Enhanced type safety with Zod parsing
      try {
        const taskSchema = z.object({
          id: z.number(),
          progressPercent: z.number().min(0).max(100),
          projectId: z.number(),
          name: z.string(),
          estimatedCost: z.union([z.string(), z.number()]),
          actualCost: z.union([z.string(), z.number()]),
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
        }).passthrough();
        
        return taskSchema.parse(responseData);
      } catch (error: any) {
        throw new Error('Invalid task data received from server: ' + error?.message);
      }
    },
    // Optimistic updates for instant progress feedback
    onMutate: async ({ taskId, progressPercent, projectId }) => {
      if (!projectId) return;
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId) });
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
      
      // Snapshot the previous values
      const previousTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId));
      const previousDashboard = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Optimistically update the progress in the cache
      queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId), (oldData: Task[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(task => 
          task.id === taskId 
            ? { ...task, progressPercent } 
            : task
        );
      });
      
      return { previousTasks, previousDashboard, projectId };
    },
    // Rollback on error
    onError: (error, variables, context) => {
      if (context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(context.projectId), context.previousTasks);
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousDashboard);
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries using proper query key functions
      if (data.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(data.projectId) });
      }
    },
  });
}

export function useUpdateTaskCost() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, actualCost, estimatedCost, description, projectId }: { taskId: number; actualCost?: number; estimatedCost?: number; description?: string; projectId?: number }) => {
      // Validate input
      if (actualCost !== undefined && actualCost < 0) {
        throw new Error('Actual cost cannot be negative');
      }
      if (estimatedCost !== undefined && estimatedCost < 0) {
        throw new Error('Estimated cost cannot be negative');
      }
      
      if (!projectId) {
        throw new Error('Project ID is required for cost updates');
      }
      
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/cost`, { actualCost, estimatedCost, description });
      const responseData = await response.json();
      
      // Enhanced type safety with Zod parsing
      try {
        const taskSchema = z.object({
          id: z.number(),
          actualCost: z.union([z.string(), z.number()]),
          estimatedCost: z.union([z.string(), z.number()]),
          projectId: z.number(),
          name: z.string(),
          progressPercent: z.number(),
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
        }).passthrough();
        
        return taskSchema.parse(responseData);
      } catch (error: any) {
        throw new Error('Invalid task data received from server: ' + error?.message);
      }
    },
    // Optimistic updates for instant cost feedback
    onMutate: async ({ taskId, actualCost, estimatedCost, projectId }) => {
      if (!projectId) return;
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId) });
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
      
      // Snapshot the previous values
      const previousTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId));
      const previousDashboard = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Optimistically update the cost in the cache
      queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId), (oldData: Task[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(task => 
          task.id === taskId 
            ? { 
                ...task, 
                ...(actualCost !== undefined && { actualCost }),
                ...(estimatedCost !== undefined && { estimatedCost })
              } 
            : task
        );
      });
      
      return { previousTasks, previousDashboard, projectId };
    },
    // Rollback on error
    onError: (error, variables, context) => {
      if (context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(context.projectId), context.previousTasks);
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousDashboard);
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries using proper query key functions
      if (data.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(data.projectId) });
      }
      if (variables?.taskId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BUDGET_LOGS(variables.taskId) });
      }
      // Invalidate audit logs
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
}

export function useCreateTask() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<Task>) => {
      // Enhanced validation with hardened fallback for projectId
      if (!data.name) {
        throw new Error('Task name is required');
      }
      
      if (!data.projectId) {
        // Try to get projectId from localStorage with validation
        const fallbackProjectId = localStorage.getItem('currentProjectId');
        if (fallbackProjectId) {
          const parsedId = parseInt(fallbackProjectId, 10);
          if (isNaN(parsedId) || parsedId <= 0) {
            // User-friendly error instead of throwing
            if (typeof window !== 'undefined' && window.dispatchEvent) {
              window.dispatchEvent(new CustomEvent('show-toast', {
                detail: { message: 'Please select a valid project first', type: 'error' }
              }));
            }
            throw new Error('Invalid project ID in localStorage - please select a valid project');
          }
          data.projectId = parsedId;
        } else {
          // User-friendly error instead of throwing
          if (typeof window !== 'undefined' && window.dispatchEvent) {
            window.dispatchEvent(new CustomEvent('show-toast', {
              detail: { message: 'Please select a project first', type: 'error' }
            }));
          }
          throw new Error('Project ID is required for task creation');
        }
      }
      
      const response = await apiRequest('POST', `/api/projects/${data.projectId}/tasks`, data);
      
      const responseData = await response.json();
      
      // Enhanced type safety with Zod parsing
      try {
        const taskSchema = z.object({
          id: z.number(),
          name: z.string(),
          projectId: z.number(),
          progressPercent: z.number().min(0).max(100),
          estimatedCost: z.string(), // Fix: Server returns strings for decimal fields
          actualCost: z.string(), // Fix: Server returns strings for decimal fields
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
          description: z.string().optional(),
          dependencies: z.string().optional().nullable(),
          contractor: z.string().optional().nullable(),
          subcontractor: z.string().optional().nullable(),
          phase: z.string().optional(),
        }).passthrough();
        
        return taskSchema.parse(responseData);
      } catch (error: any) {
        throw new Error('Invalid task data received from server: ' + error?.message);
      }
    },
    // Optimistic updates with enhanced ID collision prevention
    onMutate: async (data) => {
      const projectId = data.projectId || (() => {
        const fallbackProjectId = localStorage.getItem('currentProjectId');
        if (fallbackProjectId) {
          const parsedId = parseInt(fallbackProjectId, 10);
          return isNaN(parsedId) ? 1 : parsedId;
        }
        return 1;
      })();
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId) });
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
      
      // Snapshot the previous values
      const previousTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId));
      const previousDashboard = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Generate unique temporary ID to prevent conflicts - use crypto.randomUUID() for better uniqueness
      const tempId = crypto.randomUUID?.() ? crypto.randomUUID() : Date.now() + Math.random() * 10000;
      
      // Optimistically add the new task to the cache
      const optimisticTask = {
        id: tempId,
        name: data.name || 'New Task',
        projectId,
        progressPercent: 0,
        estimatedCost: parseFloat(data.estimatedCost?.toString() || '0'),
        actualCost: 0,
        status: 'scheduled' as const,
        startDate: data.startDate || new Date().toISOString(),
        endDate: data.endDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        description: data.description || '',
        dependencies: data.dependencies || '',
      };
      
      queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId), (oldData: Task[] | undefined) => {
        if (!oldData) return [optimisticTask];
        return [...oldData, optimisticTask];
      });
      
      return { previousTasks, previousDashboard, projectId };
    },
    // Rollback on error
    onError: (error, variables, context) => {
      if (context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(context.projectId), context.previousTasks);
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousDashboard);
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries using proper query key functions
      if (data.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(data.projectId) });
      }
    },
  });
}

export function useDeleteTask() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, projectId }: { taskId: number; projectId?: number }) => {
      // Enhanced validation with fallback for projectId
      if (!projectId) {
        const fallbackProjectId = localStorage.getItem('currentProjectId');
        if (fallbackProjectId) {
          projectId = parseInt(fallbackProjectId, 10);
        } else {
          throw new Error('Project ID is required for task deletion');
        }
      }
      
      const response = await apiRequest('DELETE', `${API_ENDPOINTS.TASKS}/${taskId}`);

      if (response.status === 204) {
        return { projectId, taskId };
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        return { projectId, taskId };
      }

      const bodyText = await response.text();
      if (!bodyText) {
        return { projectId, taskId };
      }

      try {
        const parsed = JSON.parse(bodyText) as Record<string, unknown>;
        return { ...parsed, projectId, taskId };
      } catch {
        return { projectId, taskId };
      }
    },
    // Optimistic updates for instant task deletion
    onMutate: async ({ taskId, projectId }) => {
      const actualProjectId = projectId || parseInt(localStorage.getItem('currentProjectId') || '1', 10);
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(actualProjectId) });
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(actualProjectId) });
      
      // Snapshot the previous values
      const previousTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(actualProjectId));
      const previousDashboard = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(actualProjectId));
      
      // Optimistically remove the task from the cache
      queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(actualProjectId), (oldData: Task[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.filter(task => task.id !== taskId);
      });
      
      return { previousTasks, previousDashboard, projectId: actualProjectId };
    },
    // Rollback on error
    onError: (error, variables, context) => {
      if (context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(context.projectId), context.previousTasks);
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousDashboard);
      }
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries using proper query key functions
      if (data.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(data.projectId) });
      }
    },
  });
}

type CreateProgressUpdateInput = {
  taskId: number;
  progressPercent: number;
  notes?: string;
  actualCost?: number | string;
  projectId?: number;
};

export function useCreateProgressUpdate() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, projectId, ...payload }: CreateProgressUpdateInput) => {
      if (!taskId || taskId <= 0 || payload.progressPercent === undefined) {
        throw new Error('Task ID and progress percent are required');
      }

      // Normalize payload before sending to API
      const requestBody: Record<string, any> = {
        progressPercent: payload.progressPercent,
      };

      if (payload.notes) {
        requestBody.notes = payload.notes;
      }

      if (payload.actualCost !== undefined && payload.actualCost !== null && payload.actualCost !== '') {
        const parsedCost = typeof payload.actualCost === 'string'
          ? parseFloat(payload.actualCost)
          : payload.actualCost;
        if (Number.isFinite(parsedCost)) {
          requestBody.actualCost = parsedCost;
        }
      }

      const response = await apiRequest('POST', API_ENDPOINTS.TASK_PROGRESS(taskId), requestBody);
      const responseData = await response.json();
      
      // Enhanced type safety with Zod validation instead of simple validation
      try {
        const progressUpdateSchema = z.object({
          id: z.number(),
          taskId: z.number(),
          progressPercent: z.number().min(0).max(100),
          notes: z.string().nullable().optional(),
          updatedAt: z.string(),
        }).passthrough();
        
        return progressUpdateSchema.parse(responseData);
      } catch (error: any) {
        throw new Error('Invalid progress update data received from server: ' + error?.message);
      }
    },
    // Optimistic updates for instant progress feedback
    onMutate: async (data) => {
      // Prefer explicit projectId when provided
      let effectiveProjectId = data.projectId;
      
      if (!effectiveProjectId) {
        const currentProjectId = localStorage.getItem('currentProjectId');
        if (currentProjectId && !isNaN(parseInt(currentProjectId, 10))) {
          effectiveProjectId = parseInt(currentProjectId, 10);
        } else {
          // Fallback: search cached tasks to infer projectId
          const allProjectsData = queryClient.getQueryData(QUERY_KEYS.ALL_PROJECTS) as Project[] | undefined;
          let foundProjectId: number | undefined;
          
          if (allProjectsData) {
            for (const project of allProjectsData) {
              const existingTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(project.id)) as Task[] | undefined;
              const task = existingTasks?.find(t => t.id === data.taskId);
              if (task) {
                foundProjectId = project.id;
                break;
              }
            }
          }
          
          effectiveProjectId = foundProjectId || undefined;
        }
      }

      const projectId = effectiveProjectId || 1;
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId) });
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
      
      // Snapshot the previous values
      const previousTasks = queryClient.getQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId));
      const previousDashboard = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Optimistically update the task progress in cache
      queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(projectId), (oldData: Task[] | undefined) => {
        if (!oldData) return oldData;
        return oldData.map(task =>
          task.id === data.taskId
            ? { ...task, progressPercent: data.progressPercent || task.progressPercent }
            : task
        );
      });
      
      return { previousTasks, previousDashboard, projectId };
    },
    // Rollback on error
    onError: (error, variables, context) => {
      if (context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.TASKS_BY_PROJECT(context.projectId), context.previousTasks);
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousDashboard);
      }
    },
    onSuccess: (data, variables, context) => {
      if (data.taskId) {
        queryClient.setQueryData(
          QUERY_KEYS.PROGRESS_UPDATES(data.taskId),
          (oldUpdates: ProgressUpdate[] | undefined) => {
            const normalizedUpdate: ProgressUpdate = {
              ...data,
              notes: data.notes ?? null,
              actualCost: String(data.actualCost || "0"),
              updatedAt: data.updatedAt ? new Date(data.updatedAt) : new Date(),
            };
            if (!oldUpdates) {
              return [normalizedUpdate];
            }
            const alreadyExists = oldUpdates.some((update) => update.id === normalizedUpdate.id);
            return alreadyExists ? oldUpdates : [normalizedUpdate, ...oldUpdates];
          }
        );
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROGRESS_UPDATES(data.taskId) });
      }
      if (context?.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(context.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(context.projectId) });
      }
      // Invalidate audit logs
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
}
export function useBudgetLogs(taskId: number) {
  const apiRequest = useResolvedApiRequest();

  return useQuery({
    queryKey: QUERY_KEYS.BUDGET_LOGS(taskId),
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/tasks/${taskId}/budget-logs`);
      const data = await response.json();
      return data as BudgetLog[];
    },
    enabled: !!taskId && taskId > 0,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: (data) => {
      return taskId > 0 ? 2000 : false;
    },
  });
}

export function useUpdateTaskBudget() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ taskId, newAmount, reason, projectId }: { taskId: number; newAmount: string; reason: string; projectId?: number }) => {
      if (!projectId) {
        throw new Error('Project ID is required for budget updates');
      }

      const response = await apiRequest('POST', `/api/tasks/${taskId}/budget-update`, { newAmount, reason });
      const responseData = await response.json();
      return responseData;
    },
    onSuccess: (data, variables) => {
      if (variables.taskId) {
        queryClient.setQueryData(
          QUERY_KEYS.BUDGET_LOGS(variables.taskId),
          (oldLogs: BudgetLog[] | undefined) => {
            const newLog = (data as { log?: BudgetLog })?.log;
            if (!newLog) {
              return oldLogs;
            }
            if (!oldLogs) {
              return [newLog];
            }
            const alreadyExists = oldLogs.some((log) => log.id === newLog.id);
            return alreadyExists ? oldLogs : [newLog, ...oldLogs];
          }
        );
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.BUDGET_LOGS(variables.taskId) });
      }
      if (variables.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(variables.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(variables.projectId) });
      }
      // Invalidate audit logs
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    }
  });
}

export function useProgressUpdates(taskId: number) {
  const apiRequest = useResolvedApiRequest();

  return useQuery({
    queryKey: QUERY_KEYS.PROGRESS_UPDATES(taskId),
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/tasks/${taskId}/progress-updates`);
      const data = await response.json();
      return data as ProgressUpdate[];
    },
    enabled: !!taskId && taskId > 0,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: (data) => {
      return taskId > 0 ? 2000 : false;
    },
  });
}

export function useAuditLogs(entityType?: string, entityId?: string) {
  const apiRequest = useResolvedApiRequest();
  const isValidId = entityId && entityId !== '0' && entityId !== 'undefined';

  return useQuery({
    queryKey: ['audit-logs', entityType, entityId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (entityType) params.append('entityType', entityType);
      if (entityId) params.append('entityId', entityId);
      
      const response = await apiRequest('GET', `/api/audit-logs?${params.toString()}`);
      const data = await response.json();
      return data as LogEntry[];
    },
    enabled: !!isValidId,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: (data) => {
      return isValidId ? 2000 : false;
    },
  });
}
