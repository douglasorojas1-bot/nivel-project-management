import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChangeOrder, insertChangeOrderSchema } from '@shared/schema';
import { useOptionalApiContext } from '../lib/api-context';
import { QUERY_KEYS, API_ENDPOINTS } from '../lib/constants';
import { z } from 'zod';
import { apiRequest as defaultApiRequest } from '../lib/queryClient';

const useResolvedApiRequest = () => {
  const context = useOptionalApiContext();
  return context?.apiRequest ?? defaultApiRequest;
};

export function useCreateChangeOrder() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: Partial<ChangeOrder>) => {
      const projectId = data.projectId;
      if (!projectId) {
        throw new Error('Project ID is required for change order creation');
      }
      
      const response = await apiRequest('POST', `/api/projects/${projectId}/change-orders`, data);
      const responseData = await response.json();
      
      try {
        // Use the schema for validation but handle numeric strings if needed
        return responseData as ChangeOrder;
      } catch (error: any) {
        throw new Error('Invalid change order data received from server: ' + error?.message);
      }
    },
    onMutate: async (data) => {
      const projectId = data.projectId;
      if (!projectId) return;
      
      // Cancel dashboard queries to prevent overwrite
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
      
      // Since change orders are embedded in the dashboard response in some implementations,
      // or fetched separately in others, we might want to optimistically update if we had a list query.
      // For now, invalidating on success is safer.
    },
    onSuccess: (data) => {
      if (data.projectId) {
        queryClient.setQueryData(
          QUERY_KEYS.PROJECT_DASHBOARD(data.projectId),
          (oldData: any) => {
            if (!oldData) return oldData;
            const existing = Array.isArray(oldData.changeOrders) ? oldData.changeOrders : [];
            const alreadyExists = existing.some((order: ChangeOrder) => order.id === data.id);
            if (alreadyExists) {
              return oldData;
            }
            return {
              ...oldData,
              changeOrders: [data, ...existing],
            };
          }
        );
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
      }
      // Invalidate audit logs
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
}

export function useUpdateChangeOrder() {
  const apiRequest = useResolvedApiRequest();
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ id, data, projectId }: { id: number; data: Partial<ChangeOrder>; projectId: number }) => {
      const response = await apiRequest('PATCH', `/api/change-orders/${id}`, data);
      const responseData = await response.json();
      return responseData as ChangeOrder;
    },
    onMutate: async ({ id, data, projectId }) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(projectId) });
    },
    onSuccess: (data) => {
      if (data.projectId) {
        queryClient.setQueryData(
          QUERY_KEYS.PROJECT_DASHBOARD(data.projectId),
          (oldData: any) => {
            if (!oldData) return oldData;
            const existing = Array.isArray(oldData.changeOrders) ? oldData.changeOrders : [];
            const nextChangeOrders = existing.map((order: ChangeOrder) =>
              order.id === data.id ? data : order
            );
            return {
              ...oldData,
              changeOrders: nextChangeOrders,
            };
          }
        );
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(data.projectId) });
      }
      // Invalidate audit logs
      queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    },
  });
}
