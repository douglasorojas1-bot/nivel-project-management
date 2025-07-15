import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Task, Project, ProgressUpdate } from '../../shared/schema';
import { useApiContext } from './api-context';
import { QUERY_KEYS, API_ENDPOINTS } from './constants';
import { validateApiResponse, validateTask } from './project-validation';

/**
 * Server data hooks using React Query for caching and synchronization
 */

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
      
      return data;
    },
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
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
      
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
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
      
      return data;
    },
    enabled: !!projectId,
    staleTime: 2 * 60 * 1000, // 2 minutes
    cacheTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useUpdateTask() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, data }: { taskId: number; data: Partial<Task> }) => {
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}`, data);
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

export function useUpdateTaskProgress() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, progressPercent }: { taskId: number; progressPercent: number }) => {
      // Validate input
      if (progressPercent < 0 || progressPercent > 100) {
        throw new Error('Progress percent must be between 0 and 100');
      }
      
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/progress`, { progressPercent });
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

export function useUpdateTaskCost() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, actualCost, estimatedCost }: { taskId: number; actualCost?: number; estimatedCost?: number }) => {
      // Validate input
      if (actualCost !== undefined && actualCost < 0) {
        throw new Error('Actual cost cannot be negative');
      }
      if (estimatedCost !== undefined && estimatedCost < 0) {
        throw new Error('Estimated cost cannot be negative');
      }
      
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/cost`, { actualCost, estimatedCost });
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