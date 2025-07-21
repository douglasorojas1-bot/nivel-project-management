import { create } from 'zustand';
import { Task, Project, ProgressUpdate } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { calculateCompleteEarnedValueMetrics, EarnedValueMetrics } from '@/lib/earned-value';

// Interface removed - now imported from centralized earned-value.ts

interface AuditLog {
  id: string;
  date: string;
  timestamp: string;
  userInitials: string;
  userName: string;
  userRole: string;
  action: string;
  change: string;
  targetType: 'task' | 'project' | 'user' | 'system';
  targetId: string;
  targetName: string;
  ipAddress?: string;
  userAgent?: string;
  isAnomaly?: boolean;
  anomalyReason?: string;
}

interface ProjectState {
  // Core data
  project: Project | null;
  tasks: Task[];
  progressUpdates: ProgressUpdate[];
  auditLogs: AuditLog[];
  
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
  
  // Audit trail actions
  addAuditLog: (log: Omit<AuditLog, 'id' | 'timestamp'>) => void;
  getAuditLogs: (targetId?: string, targetType?: string) => AuditLog[];
  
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
  auditLogs: [],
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
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) return state;
      
      const updatedTasks = state.tasks.map(task =>
        task.id === taskId ? { ...task, progressPercent: progress } : task
      );
      const cpmTasks = calculateCPM(updatedTasks);
      
      // Add audit log for progress update
      get().addAuditLog({
        date: new Date().toLocaleDateString(),
        userInitials: 'JD',
        userName: 'John Doe',
        userRole: 'Manager',
        action: 'update',
        change: `Updated progress from ${task.progressPercent}% to ${progress}%`,
        targetType: 'task',
        targetId: taskId.toString(),
        targetName: task.name
      });
      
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
  
  // Audit trail methods
  addAuditLog: (log) => {
    const newLog: AuditLog = {
      ...log,
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date().toISOString()
    };
    
    set((state) => ({
      auditLogs: [...state.auditLogs, newLog]
    }));
  },
  
  getAuditLogs: (targetId, targetType) => {
    const { auditLogs } = get();
    
    if (!targetId && !targetType) {
      return auditLogs;
    }
    
    return auditLogs.filter(log => {
      if (targetId && targetType) {
        return log.targetId === targetId && log.targetType === targetType;
      }
      if (targetId) {
        return log.targetId === targetId;
      }
      if (targetType) {
        return log.targetType === targetType;
      }
      return false;
    });
  },
}));