import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Task, Project, ProgressUpdate } from '../../shared/schema';
import { useApiContext } from './api-context';
import { QUERY_KEYS, API_ENDPOINTS } from './constants';

/**
 * Server data hooks using React Query for caching and synchronization
 */

export function useProjectData(projectId: number) {
  const { apiRequest } = useApiContext();
  
  return useQuery({
    queryKey: [QUERY_KEYS.PROJECT_DATA, projectId],
    queryFn: async () => {
      const response = await apiRequest('GET', `${API_ENDPOINTS.PROJECTS}/${projectId}`);
      return await response.json();
    },
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useAllProjects() {
  const { apiRequest } = useApiContext();
  
  return useQuery({
    queryKey: [QUERY_KEYS.ALL_PROJECTS],
    queryFn: async () => {
      const response = await apiRequest('GET', API_ENDPOINTS.PROJECTS);
      return await response.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    cacheTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useTasksByProject(projectId: number) {
  const { apiRequest } = useApiContext();
  
  return useQuery({
    queryKey: [QUERY_KEYS.TASKS_BY_PROJECT, projectId],
    queryFn: async () => {
      const response = await apiRequest('GET', `${API_ENDPOINTS.TASKS}?projectId=${projectId}`);
      return await response.json();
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
      return await response.json();
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROJECT_DATA] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS_BY_PROJECT] });
    },
  });
}

export function useUpdateTaskProgress() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, progressPercent }: { taskId: number; progressPercent: number }) => {
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/progress`, { progressPercent });
      return await response.json();
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROJECT_DATA] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS_BY_PROJECT] });
    },
  });
}

export function useUpdateTaskCost() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, actualCost, estimatedCost }: { taskId: number; actualCost?: number; estimatedCost?: number }) => {
      const response = await apiRequest('PATCH', `${API_ENDPOINTS.TASKS}/${taskId}/cost`, { actualCost, estimatedCost });
      return await response.json();
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROJECT_DATA] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS_BY_PROJECT] });
    },
  });
}

export function useCreateTask() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<Task>) => {
      const response = await apiRequest('POST', API_ENDPOINTS.TASKS, data);
      return await response.json();
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROJECT_DATA] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS_BY_PROJECT] });
    },
  });
}

export function useDeleteTask() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (taskId: number) => {
      const response = await apiRequest('DELETE', `${API_ENDPOINTS.TASKS}/${taskId}`);
      return await response.json();
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROJECT_DATA] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.TASKS_BY_PROJECT] });
    },
  });
}

export function useCreateProgressUpdate() {
  const { apiRequest } = useApiContext();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<ProgressUpdate>) => {
      const response = await apiRequest('POST', API_ENDPOINTS.PROGRESS, data);
      return await response.json();
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROJECT_DATA] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PROGRESS_UPDATES] });
    },
  });
}