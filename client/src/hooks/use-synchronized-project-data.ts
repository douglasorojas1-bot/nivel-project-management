import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useProjectStore } from '@/stores/projectStore';
import { Project, Task } from '@shared/schema';
import { ConflictPrevention } from '@/lib/sync-conflict-prevention';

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
  
  const lastLocalUpdateRef = useRef<Date>(new Date());

  // Fetch data from server
  const query = useQuery<DashboardData>({
    queryKey: [`/api/projects/${projectId}/dashboard`],
    refetchInterval: 30000, // Refetch every 30 seconds for server sync
  });

  // Sync server data to Zustand store with conflict prevention
  useEffect(() => {
    if (query.data) {
      // Use debounce to prevent rapid updates
      ConflictPrevention.debounceUpdate('server-sync', () => {
        const serverUpdateTime = new Date();
        
        // Check if we should accept server update
        if (ConflictPrevention.shouldAcceptServerUpdate(lastLocalUpdateRef.current, serverUpdateTime)) {
          // Validate sync before updating
          const isValid = ConflictPrevention.validateSync(
            query.data,
            { project, tasks }
          );
          
          if (isValid) {
            setProject(query.data.project);
            setTasks(query.data.tasks);
            
            console.log('✅ Server sync completed', {
              project: query.data.project.name,
              taskCount: query.data.tasks.length,
              timestamp: serverUpdateTime.toISOString()
            });
          } else {
            console.warn('⚠️ Sync validation failed, skipping update');
          }
        }
      });
    }
  }, [query.data, setProject, setTasks, project, tasks]);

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