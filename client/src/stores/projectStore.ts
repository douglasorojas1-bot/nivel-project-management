import { create } from 'zustand';
import { Task, Project, ProgressUpdate } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { calculateCompleteEarnedValueMetrics, EarnedValueMetrics } from '@/lib/earned-value';

// Interface removed - now imported from centralized earned-value.ts

interface ProjectState {
  // Core data
  project: Project | null;
  tasks: Task[];
  progressUpdates: ProgressUpdate[];
  
  // Calculated data with enhanced type safety
  cpmTasks: Task[]; // Enhanced from any[] to Task[]
  earnedValueMetrics: EarnedValueMetrics;
  
  // Actions
  setProject: (project: Project) => void;
  setTasks: (tasks: Task[]) => void;
  // Removed unused setProgressUpdates method
  updateTask: (taskId: number, updates: Partial<Task>) => void;
  updateTaskProgress: (taskId: number, progress: number) => void;
  updateTaskCost: (taskId: number, actualCost: number) => void;
  
  // Recalculation triggers
  recalculateMetrics: () => void;
}

// REMOVED: Duplicate EVM calculation function
// Now using centralized calculateCompleteEarnedValueMetrics from @/lib/earned-value

export const useProjectStore = create<ProjectState>((set, get) => ({
  // Initial state
  project: null,
  tasks: [],
  progressUpdates: [],
  cpmTasks: [],
  earnedValueMetrics: calculateCompleteEarnedValueMetrics([]),

  // Actions
  setProject: (project) => {
    set({ project });
    get().recalculateMetrics();
  },

  setTasks: (tasks) => {
    const cpmTasks = calculateCPM(tasks);
    set({ tasks, cpmTasks });
    get().recalculateMetrics();
  },

  // Removed unused setProgressUpdates to reduce store complexity

  updateTask: (taskId, updates) => {
    set((state) => {
      const updatedTasks = state.tasks.map(task =>
        task.id === taskId ? { ...task, ...updates } : task
      );
      const cpmTasks = calculateCPM(updatedTasks);
      return { tasks: updatedTasks, cpmTasks };
    });
    get().recalculateMetrics();
  },

  updateTaskProgress: (taskId, progress) => {
    set((state) => {
      const updatedTasks = state.tasks.map(task =>
        task.id === taskId ? { ...task, progressPercent: progress } : task
      );
      const cpmTasks = calculateCPM(updatedTasks);
      return { tasks: updatedTasks, cpmTasks };
    });
    get().recalculateMetrics();
  },

  updateTaskCost: (taskId, actualCost) => {
    set((state) => {
      const updatedTasks = state.tasks.map(task =>
        task.id === taskId ? { ...task, actualCost: actualCost.toString() } : task
      );
      const cpmTasks = calculateCPM(updatedTasks);
      return { tasks: updatedTasks, cpmTasks };
    });
    get().recalculateMetrics();
  },

  recalculateMetrics: () => {
    const { tasks } = get();
    // Use centralized calculation function - single source of truth
    const earnedValueMetrics = calculateCompleteEarnedValueMetrics(tasks);
    set({ earnedValueMetrics });
  },
}));