import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './queryClient';
import { validateApiResponse } from './project-validation';
import { Task, Project } from '../../shared/schema';
import { TaskUpdateSchema } from '@/types/metrics';
import { QUERY_KEYS } from './constants';
import { z } from 'zod';

/**
 * Enhanced mutation hooks with proper validation, optimistic updates, and error handling
 */

/**
 * Hook to update task progress with comprehensive validation and optimistic updates
 */
export const useUpdateTaskProgress = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ taskId, progressPercent }: { taskId: number; progressPercent: number }) => {
      // Validate progress percent
      if (progressPercent < 0 || progressPercent > 100) {
        throw new Error('Progress percent must be between 0 and 100');
      }
      
      const response = await apiRequest('PATCH', `/api/tasks/${taskId}`, { progressPercent });
      const data = await response.json();
      
      // Validate response data
      if (!validateApiResponse({ tasks: [data] })) {
        throw new Error('Invalid response from server');
      }
      
      return data as Task;
    },
    onMutate: async ({ taskId, progressPercent }) => {
      // Find project ID from existing queries to use consistent query keys
      const queries = queryClient.getQueriesData({
        predicate: (query) => 
          query.queryKey.includes('projects') && 
          query.queryKey.includes('dashboard')
      });
      
      let projectId: number | null = null;
      
      // Find project ID from existing queries
      for (const [_, data] of queries) {
        if (data?.tasks) {
          const task = data.tasks.find((t: Task) => t.id === taskId);
          if (task) {
            projectId = task.projectId;
            break;
          }
        }
      }
      
      if (!projectId) return { previousData: null };
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ 
        queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId)
      });
      
      // Snapshot previous data
      const previousData = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Optimistically update
      queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId), (old: any) => {
        if (!old?.tasks) return old;
        return {
          ...old,
          tasks: old.tasks.map((task: Task) =>
            task.id === taskId ? { ...task, progressPercent } : task
          )
        };
      });
      
      return { previousData, projectId };
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousData && context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousData);
      }
      console.error('Task progress update failed:', error);
    },
    onSettled: (data, error, { taskId }) => {
      // Always refetch after error or success
      if (data?.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_TASKS(data.projectId) });
      }
    }
  });
};

/**
 * Hook to create a new task with validation
 */
export const useCreateTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (taskData: Partial<Task>) => {
      // Validate dates if provided using UTC conversion
      if (taskData.startDate && taskData.endDate) {
        const { validateDateRange } = await import('./date-utils');
        if (!validateDateRange(taskData.startDate, taskData.endDate)) {
          throw new Error('Task end date must be after or equal to start date');
        }
      }
      
      const response = await apiRequest('POST', '/api/tasks', taskData);
      const data = await response.json();
      
      // Validate response data
      if (!validateApiResponse({ tasks: [data] })) {
        throw new Error('Invalid response from server');
      }
      
      return data as Task;
    },
    onSuccess: (data) => {
      // Invalidate project dashboard to refresh task list
      if (data.projectId) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_TASKS(data.projectId) });
      }
    }
  });
};

/**
 * Hook to delete a task with optimistic updates
 */
export const useDeleteTask = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (taskId: number) => {
      const response = await apiRequest('DELETE', `/api/tasks/${taskId}`);
      return response.json();
    },
    onMutate: async (taskId) => {
      // Find project ID from existing queries
      const queries = queryClient.getQueriesData({
        predicate: (query) => 
          query.queryKey.includes('projects') && 
          query.queryKey.includes('dashboard')
      });
      
      let projectId: number | null = null;
      
      for (const [_, data] of queries) {
        if (data?.tasks) {
          const task = data.tasks.find((t: Task) => t.id === taskId);
          if (task) {
            projectId = task.projectId;
            break;
          }
        }
      }
      
      if (!projectId) return { previousData: null };
      
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ 
        queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId)
      });
      
      // Snapshot previous data
      const previousData = queryClient.getQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId));
      
      // Optimistically remove task
      queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(projectId), (old: any) => {
        if (!old?.tasks) return old;
        return {
          ...old,
          tasks: old.tasks.filter((task: Task) => task.id !== taskId)
        };
      });
      
      return { previousData, projectId };
    },
    onError: (error, variables, context) => {
      // Rollback on error
      if (context?.previousData && context?.projectId) {
        queryClient.setQueryData(QUERY_KEYS.PROJECT_DASHBOARD(context.projectId), context.previousData);
      }
      console.error('Task deletion failed:', error);
    },
    onSettled: (data, error, taskId) => {
      // Refetch to ensure consistency
      const queries = queryClient.getQueriesData({
        predicate: (query) => 
          query.queryKey.includes('projects') && 
          query.queryKey.includes('dashboard')
      });
      
      for (const [queryKey, _] of queries) {
        queryClient.invalidateQueries({ queryKey });
      }
    }
  });
};