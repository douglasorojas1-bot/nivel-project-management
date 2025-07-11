import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useProjectStore } from '@/stores/projectStore';
import { Project, Task } from '@shared/schema';

interface DashboardData {
  project: Project;
  tasks: Task[];
  earnedValueMetrics: any;
}

export function useSynchronizedProjectData(projectId: number) {
  const {
    project,
    tasks,
    earnedValueMetrics,
    setProject,
    setTasks,
    setProgressUpdates,
  } = useProjectStore();

  // Fetch data from server
  const query = useQuery<DashboardData>({
    queryKey: [`/api/projects/${projectId}/dashboard`],
    refetchInterval: 30000, // Refetch every 30 seconds for server sync
  });

  // Sync server data to Zustand store
  useEffect(() => {
    if (query.data) {
      setProject(query.data.project);
      setTasks(query.data.tasks);
      
      // Log sync for debugging
      console.log('🔄 Syncing server data to Zustand store', {
        project: query.data.project.name,
        taskCount: query.data.tasks.length,
        timestamp: new Date().toISOString()
      });
    }
  }, [query.data, setProject, setTasks]);

  // Return Zustand data (which will be more up-to-date for local changes)
  return {
    project,
    tasks,
    earnedValueMetrics,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}