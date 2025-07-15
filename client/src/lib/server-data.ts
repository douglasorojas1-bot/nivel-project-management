import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Task, Project, ProgressUpdate, insertTaskSchema, insertProjectSchema } from '../../shared/schema';
import { useApiContext } from './api-context';
import { QUERY_KEYS, API_ENDPOINTS } from './constants';
import { validateApiResponse, validateTask } from './project-validation';
import { z } from 'zod';

/**
 * Server data hooks using React Query for caching and synchronization
 */

// Offline support helpers
const getOfflineData = (key: string) => {
  try {
    const cached = localStorage.getItem(key);
    if (cached) {
      const { data, timestamp } = JSON.parse(cached);
      // Return cached data if less than 1 hour old
      if (Date.now() - timestamp < 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (error) {
    console.warn('Failed to get offline data:', error);
  }
  return null;
};

const setOfflineData = (key: string, data: any) => {
  try {
    localStorage.setItem(key, JSON.stringify({
      data,
      timestamp: Date.now()
    }));
  } catch (error) {
    console.warn('Failed to set offline data:', error);
  }
};

export function useProjectData(projectId: number) {
  const { apiRequest } = useApiContext();
  
  return useQuery({
    queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId),
    queryFn: async () => {
      const response = await apiRequest('GET', `${API_ENDPOINTS.PROJECTS}/${projectId}/dashboard`);
      const data = await response.json();
      
      // Validate response data before returning
      if (!validateApiResponse(data)) {
        throw new Error('Invalid API response structure');
      }
      
      // Cache for offline use
      setOfflineData(`project-${projectId}-dashboard`, data);
      
      return data;
    },
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
    refetchOnReconnect: true, // Network recovery
    placeholderData: () => getOfflineData(`project-${projectId}-dashboard`), // Offline support
  });
}

export function useAllProjects() {
  const { apiRequest } = useApiContext();
  
  return useQuery({
    queryKey: QUERY_KEYS.ALL_PROJECTS,
    queryFn: async () => {
      const response = await apiRequest('GET', API_ENDPOINTS.PROJECTS);
      const data = await response.json();
      
      // Validate response data before returning
      if (!Array.isArray(data)) {
        throw new Error('Invalid projects response: expected array');
      }
      
      // Cache for offline use
      setOfflineData('all-projects', data);
      
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
    refetchOnReconnect: true, // Network recovery
    placeholderData: () => getOfflineData('all-projects'), // Offline support
  });
}

export function useTasksByProject(projectId: number) {
  const { apiRequest } = useApiContext();
  
  return useQuery({
    queryKey: QUERY_KEYS.TASKS_BY_PROJECT(projectId),
    queryFn: async () => {
      const response = await apiRequest('GET', `${API_ENDPOINTS.TASKS}?projectId=${projectId}`);
      const data = await response.json();
      
      // Validate response data before returning
      if (!Array.isArray(data)) {
        throw new Error('Invalid tasks response: expected array');
      }
      
      // Cache for offline use
      setOfflineData(`tasks-project-${projectId}`, data);
      
      return data;
    },
    enabled: !!projectId,
    staleTime: 2 * 60 * 1000, // 2 minutes
    cacheTime: 5 * 60 * 1000, // 5 minutes
    refetchOnReconnect: true, // Network recovery
    placeholderData: () => getOfflineData(`tasks-project-${projectId}`), // Offline support
  });
}

export function useUpdateTask() {
  const { apiRequest } = useApiContext();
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
          estimatedCost: z.number().min(0),
          actualCost: z.number().min(0),
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
          description: z.string().optional(),
          dependencies: z.string().optional(),
        });
        
        return taskSchema.parse(responseData);
      } catch (error) {
        throw new Error('Invalid task data received from server: ' + error.message);
      }
    },
    // Optimistic updates for instant UI feedback
    onMutate: async ({ taskId, data, projectId }) => {
      if (!projectId) return;
      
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
    },
  });
}

export function useUpdateTaskProgress() {
  const { apiRequest } = useApiContext();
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
      
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/progress`, { progressPercent });
      const responseData = await response.json();
      
      // Enhanced type safety with Zod parsing
      try {
        const taskSchema = z.object({
          id: z.number(),
          progressPercent: z.number().min(0).max(100),
          projectId: z.number(),
          name: z.string(),
          estimatedCost: z.number(),
          actualCost: z.number(),
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
        });
        
        return taskSchema.parse(responseData);
      } catch (error) {
        throw new Error('Invalid task data received from server: ' + error.message);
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
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, actualCost, estimatedCost, projectId }: { taskId: number; actualCost?: number; estimatedCost?: number; projectId?: number }) => {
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
      
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/cost`, { actualCost, estimatedCost });
      const responseData = await response.json();
      
      // Enhanced type safety with Zod parsing
      try {
        const taskSchema = z.object({
          id: z.number(),
          actualCost: z.number().min(0),
          estimatedCost: z.number().min(0),
          projectId: z.number(),
          name: z.string(),
          progressPercent: z.number(),
          status: z.enum(['scheduled', 'active', 'at-risk', 'complete']),
          startDate: z.string(),
          endDate: z.string(),
        });
        
        return taskSchema.parse(responseData);
      } catch (error) {
        throw new Error('Invalid task data received from server: ' + error.message);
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
    },
  });
}

export function useCreateTask() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<Task>) => {
      // Validate required fields
      if (!data.name || !data.projectId) {
        throw new Error('Task name and project ID are required');
      }
      
      const response = await apiRequest('POST', API_ENDPOINTS.TASKS, data);
      const responseData = await response.json();
      
      // Validate response data before returning
      if (!validateTask(responseData)) {
        throw new Error('Invalid task data received from server');
      }
      
      return responseData;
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
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, projectId }: { taskId: number; projectId: number }) => {
      const response = await apiRequest('DELETE', `${API_ENDPOINTS.TASKS}/${taskId}`);
      const responseData = await response.json();
      
      return { ...responseData, projectId }; // Include projectId for cache invalidation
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

export function useCreateProgressUpdate() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<ProgressUpdate>) => {
      // Validate required fields
      if (!data.taskId || data.progressPercent === undefined) {
        throw new Error('Task ID and progress percent are required');
      }
      
      const response = await apiRequest('POST', API_ENDPOINTS.PROGRESS, data);
      const responseData = await response.json();
      
      // Validate response data before returning
      if (!responseData.taskId) {
        throw new Error('Invalid progress update data received from server');
      }
      
      return responseData;
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries using proper query key functions
      if (data.taskId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROGRESS_UPDATES(data.taskId) });
        // Also invalidate project data to update dashboard metrics
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD });
      }
    },
  });
}