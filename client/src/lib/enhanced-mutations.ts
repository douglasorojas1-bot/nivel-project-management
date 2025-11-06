import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from './queryClient';
import { validateApiResponse } from './project-validation';
import { Task, Project } from '@shared/schema';
import { TaskUpdateSchema } from '@/types/metrics';
import { QUERY_KEYS } from './constants';
import { z } from 'zod';

/**
 * Enhanced mutation hooks with proper validation, optimistic updates, and error handling
 */

/**
 * NOTE: useUpdateTaskProgress has been moved to server-data.ts to avoid conflicts
 * All task mutation hooks should be imported from server-data.ts
 */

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

      if (!taskData.projectId || taskData.projectId <= 0) {
        throw new Error('Project ID is required to create a task');
      }

      const response = await apiRequest(
        'POST',
        `/api/projects/${taskData.projectId}/tasks`,
        taskData,
      );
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
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(data.projectId) });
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

      if (response.status === 204) {
        return { taskId };
      }

      const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
      const bodyText = await response.text();
      const trimmedBody = bodyText.trim();
      const isJson = contentType.includes('application/json');
      const parsedBody = (() => {
        if (!isJson || !trimmedBody) {
          return null;
        }

        try {
          const parsed = JSON.parse(trimmedBody);
          return typeof parsed === 'object' && parsed !== null
            ? (parsed as Record<string, unknown>)
            : null;
        } catch {
          return null;
        }
      })();

      if (!response.ok) {
        let message = `Failed to delete task (status ${response.status})`;

        if (parsedBody) {
          const parsedMessage =
            typeof parsedBody.message === 'string'
              ? parsedBody.message
              : typeof parsedBody.error === 'string'
                ? parsedBody.error
                : null;
          if (parsedMessage) {
            message = parsedMessage;
          }
        } else if (trimmedBody) {
          message = trimmedBody;
        }

        throw new Error(message);
      }

      if (!isJson || !trimmedBody) {
        return { taskId };
      }

      if (!parsedBody) {
        return { taskId };
      }

      return { ...parsedBody, taskId };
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
        const anyData: any = data as any;
        if (anyData?.tasks) {
          const task = (anyData.tasks as Task[]).find((t: Task) => t.id === taskId);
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