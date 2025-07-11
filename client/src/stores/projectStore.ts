import { create } from 'zustand';
import { Task, Project, ProgressUpdate } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { syncVerifier } from '@/lib/sync-verification';

interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
  overallProgress: number;
  budgetUsage: number;
  sv: number;
  cv: number;
  spi: number;
  cpi: number;
}

interface ProjectState {
  // Core data
  project: Project | null;
  tasks: Task[];
  progressUpdates: ProgressUpdate[];
  
  // Calculated data
  cpmTasks: any[];
  earnedValueMetrics: EarnedValueMetrics;
  
  // Actions
  setProject: (project: Project) => void;
  setTasks: (tasks: Task[]) => void;
  setProgressUpdates: (updates: ProgressUpdate[]) => void;
  updateTask: (taskId: number, updates: Partial<Task>) => void;
  updateTaskProgress: (taskId: number, progress: number) => void;
  updateTaskCost: (taskId: number, actualCost: number) => void;
  
  // Recalculation triggers
  recalculateMetrics: () => void;
}

function calculateEarnedValueMetrics(project: Project | null, tasks: Task[]): EarnedValueMetrics {
  if (!project || tasks.length === 0) {
    return {
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      scheduleVariance: 0,
      costVariance: 0,
      schedulePerformanceIndex: 0,
      costPerformanceIndex: 0,
      overallProgress: 0,
      budgetUsage: 0,
      sv: 0,
      cv: 0,
      spi: 0,
      cpi: 0,
    };
  }

  const today = new Date();
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const totalDuration = projectEnd.getTime() - projectStart.getTime();
  const elapsedDuration = today.getTime() - projectStart.getTime();
  const timeProgress = Math.min(1, Math.max(0, elapsedDuration / totalDuration));

  // Calculate PV (Planned Value) - time-based
  const plannedValue = tasks.reduce((sum, task) => {
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    const taskDuration = taskEnd.getTime() - taskStart.getTime();
    const taskElapsed = Math.max(0, Math.min(today.getTime() - taskStart.getTime(), taskDuration));
    const taskTimeProgress = taskDuration > 0 ? taskElapsed / taskDuration : 0;
    return sum + (parseFloat(task.estimatedCost || '0') * taskTimeProgress);
  }, 0);

  // Calculate EV (Earned Value) - work-based
  const earnedValue = tasks.reduce((sum, task) => {
    const taskValue = parseFloat(task.estimatedCost || '0');
    const taskProgress = task.progressPercent / 100;
    return sum + (taskValue * taskProgress);
  }, 0);

  // Calculate AC (Actual Cost)
  const actualCost = tasks.reduce((sum, task) => {
    return sum + parseFloat(task.actualCost || '0');
  }, 0);

  // Calculate variances and indices
  const scheduleVariance = earnedValue - plannedValue;
  const costVariance = earnedValue - actualCost;
  const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 1.0;
  const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 1.0;

  // Calculate overall progress (weighted by task cost)
  const totalTaskCost = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0);
  const overallProgress = totalTaskCost > 0
    ? tasks.reduce((sum, task) => {
        const taskCost = parseFloat(task.estimatedCost || '0');
        const weight = taskCost / totalTaskCost;
        return sum + (task.progressPercent * weight);
      }, 0)
    : 0;

  // Calculate budget usage
  const budgetUsage = project.budget ? (actualCost / project.budget) * 100 : 0;

  return {
    plannedValue,
    earnedValue,
    actualCost,
    scheduleVariance,
    costVariance,
    schedulePerformanceIndex,
    costPerformanceIndex,
    overallProgress,
    budgetUsage,
    sv: scheduleVariance,
    cv: costVariance,
    spi: schedulePerformanceIndex,
    cpi: costPerformanceIndex,
  };
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  // Initial state
  project: null,
  tasks: [],
  progressUpdates: [],
  cpmTasks: [],
  earnedValueMetrics: calculateEarnedValueMetrics(null, []),

  // Actions
  setProject: (project) => {
    syncVerifier.logServerSync('setProject', { projectId: project.id, name: project.name });
    set({ project });
    get().recalculateMetrics();
  },

  setTasks: (tasks) => {
    syncVerifier.logServerSync('setTasks', { taskCount: tasks.length });
    const cpmTasks = calculateCPM(tasks);
    set({ tasks, cpmTasks });
    get().recalculateMetrics();
  },

  setProgressUpdates: (progressUpdates) => {
    set({ progressUpdates });
  },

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
    syncVerifier.logOptimisticUpdate('updateTaskProgress', { taskId, progress });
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
    const { project, tasks } = get();
    const earnedValueMetrics = calculateEarnedValueMetrics(project, tasks);
    set({ earnedValueMetrics });
  },
}));