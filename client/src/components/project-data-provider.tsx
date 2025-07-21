import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useProjectStore } from '@/stores/projectStore';
import { apiRequest } from '@/lib/queryClient';

interface ProjectDataProviderProps {
  projectId: number;
  children: React.ReactNode;
}

export function ProjectDataProvider({ projectId, children }: ProjectDataProviderProps) {
  const queryClient = useQueryClient();
  const { setProject, setTasks, updateTask, updateTaskProgress, updateTaskCost } = useProjectStore();

  // Fetch initial data and sync to store
  const { data, isLoading, error } = useQuery({
    queryKey: [`/api/projects/${projectId}/dashboard`],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/projects/${projectId}/dashboard`);
      const data = await response.json();
      return data;
    },
  });

  // Sync server data to Zustand store
  useEffect(() => {
    if (data) {
      setProject(data.project);
      setTasks(data.tasks);
      console.log('🔄 Initial sync to Zustand store:', {
        project: data.project.name,
        taskCount: data.tasks.length,
      });
    }
  }, [data, setProject, setTasks]);

  // Set up mutation handlers that update both Zustand and React Query
  useEffect(() => {
    // Override global mutation handlers to sync with Zustand
    const originalRequest = (window as any).apiRequest || apiRequest;
    
    (window as any).apiRequest = async (method: string, url: string, data?: any) => {
      const result = await originalRequest(method, url, data);
      
      // Handle task updates
      if (method === 'PATCH' && url.includes('/tasks/')) {
        const taskId = parseInt(url.split('/').pop() || '0');
        if (taskId && data) {
          // Update Zustand store immediately for instant UI updates
          if ('progressPercent' in data) {
            updateTaskProgress(taskId, data.progressPercent);
          } else if ('actualCost' in data) {
            updateTaskCost(taskId, parseFloat(data.actualCost));
          } else {
            updateTask(taskId, data);
          }
        }
      }
      
      // Handle task creation
      if (method === 'POST' && url.includes('/tasks')) {
        // Refetch to get the new task with server-generated ID
        queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/dashboard`] });
      }
      
      return result;
    };
    
    return () => {
      // Cleanup on unmount
      (window as any).apiRequest = originalRequest;
    };
  }, [projectId, updateTask, updateTaskProgress, updateTaskCost, queryClient]);

  if (isLoading) {
    return <div>Loading project data...</div>;
  }

  if (error) {
    return <div>Error loading project data</div>;
  }

  return <>{children}</>;
}