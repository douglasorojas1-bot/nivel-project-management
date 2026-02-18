import { create } from 'zustand';
import { Task, Project, ProgressUpdate } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { resolveCPMRequiredFinishDate } from '@/lib/cpm-deadline';
import { calculateCompleteEarnedValueMetrics, EarnedValueMetrics } from '@/lib/earned-value';
import { calculateTaskStatus, calculateEnhancedTaskMetrics } from '@/lib/task-status';

// Interface removed - now imported from centralized earned-value.ts

// Item #16: Read the actual logged-in user instead of hardcoding identity.
function getCurrentAuditUser(): { initials: string; name: string; role: string } {
  try {
    const raw = localStorage.getItem('nivel_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      const name: string = parsed?.name || 'Unknown';
      const initials: string =
        parsed?.initials ||
        name
          .split(' ')
          .map((w: string) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'U';
      const role: string = parsed?.role || 'user';
      return { initials, name, role };
    }
  } catch { /* ignore parse errors */ }
  return { initials: 'U', name: 'Unknown', role: 'user' };
}

interface AuditLog {
  id: string;
  date: string;
  timestamp: string;
  userInitials: string;
  userName: string;
  userRole: string;
  action: string;
  change: string;
  targetType: 'task' | 'project' | 'user' | 'system' | 'change-order';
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
  currentDate: Date; // Injected date for consistent status calculations
  
  // Calculated data with enhanced type safety
  cpmTasks: Task[]; // Enhanced from any[] to Task[]
  earnedValueMetrics: EarnedValueMetrics;
  // Store-level EVM is local-only and may diverge from server canonical metrics.
  evmComputationMode: 'client_fallback';
  enhancedTasks: (Task & ReturnType<typeof calculateEnhancedTaskMetrics>)[];
  
  // Actions
  setProject: (project: Project) => void;
  setTasks: (tasks: Task[]) => void;
  setCurrentDate: (date: Date) => void;
  updateTask: (taskId: number, updates: Partial<Task>) => void;
  updateTaskProgress: (taskId: number, progress: number) => void;
  updateTaskCost: (taskId: number, actualCost: number) => void;
  recalculateTaskStatus: (taskId: number) => void;
  batchUpdateTasks: (updates: Array<{ id: number; data: Partial<Task> }>) => void;
  
  // Audit trail actions
  addAuditLog: (log: Omit<AuditLog, 'id' | 'timestamp'>) => void;
  getAuditLogs: (targetId?: string, targetType?: 'task' | 'project' | 'user' | 'system' | 'change-order') => AuditLog[];
  
  // Recalculation triggers
  recalculateMetrics: () => void;
  recalculateAllTaskStatuses: () => void;
}

// REMOVED: Duplicate EVM calculation function
// Now using centralized calculateCompleteEarnedValueMetrics from @/lib/earned-value

export const useProjectStore = create<ProjectState>((set, get) => ({
  // Initial state
  project: null,
  tasks: [],
  progressUpdates: [],
  auditLogs: [],
  currentDate: new Date(),
  cpmTasks: [],
  earnedValueMetrics: calculateCompleteEarnedValueMetrics([]),
  evmComputationMode: 'client_fallback',
  enhancedTasks: [],

  // Actions
  setProject: (project) => {
    set({ project });
    get().recalculateMetrics();
  },

  setTasks: (tasks) => {
    const requiredFinishDate = resolveCPMRequiredFinishDate({
      projectEndDate: get().project?.endDate ?? null,
      tasks,
    });
    const cpmTasks = calculateCPM(tasks, {
      requiredFinishDate,
    }).tasks;
    const { currentDate } = get();
    const enhancedTasks = tasks.map(task => ({
      ...task,
      ...calculateEnhancedTaskMetrics(task, currentDate)
    }));
    set({ tasks, cpmTasks, enhancedTasks });
    get().recalculateMetrics();
    
    // Initialize some demo audit logs if empty
    const { auditLogs } = get();
    if (auditLogs.length === 0) {
      // Add some initial audit logs for demonstration
      const demoLogs = [
        {
          date: new Date(Date.now() - 2 * 60 * 60 * 1000).toLocaleDateString(),
          userInitials: 'JD',
          userName: 'John Doe',
          userRole: 'Director',
          action: 'create',
          change: 'Created new project snapshot for Brooklyn Heights Renovation',
          targetType: 'project' as const,
          targetId: '1',
          targetName: 'Brooklyn Heights Renovation'
        },
        {
          date: new Date(Date.now() - 4 * 60 * 60 * 1000).toLocaleDateString(),
          userInitials: 'JS',
          userName: 'Jane Smith',
          userRole: 'Manager',
          action: 'update',
          change: 'Updated task progress: Foundation work from 45% to 65%',
          targetType: 'task' as const,
          targetId: '2',
          targetName: 'Foundation work'
        },
        {
          date: new Date(Date.now() - 24 * 60 * 60 * 1000).toLocaleDateString(),
          userInitials: 'RB',
          userName: 'Robert Brown',
          userRole: 'Contributor',
          action: 'simulate',
          change: 'Ran what-if analysis: 30-day delay scenario on MEP Installation',
          targetType: 'task' as const,
          targetId: '4',
          targetName: 'MEP Installation',
          isAnomaly: true,
          anomalyReason: 'Multiple simulations run in short succession'
        },
        {
          date: new Date(Date.now() - 48 * 60 * 60 * 1000).toLocaleDateString(),
          userInitials: 'AD',
          userName: 'Admin',
          userRole: 'Admin',
          action: 'create',
          change: 'Granted Manager role to jane.smith@company.com',
          targetType: 'user' as const,
          targetId: 'user_2',
          targetName: 'Jane Smith'
        },
        {
          date: new Date(Date.now() - 72 * 60 * 60 * 1000).toLocaleDateString(),
          userInitials: 'SYS',
          userName: 'System',
          userRole: 'System',
          action: 'update',
          change: 'Automatic backup completed successfully',
          targetType: 'system' as const,
          targetId: 'system',
          targetName: 'System'
        }
      ];
      
      demoLogs.forEach(log => get().addAuditLog(log));
    }
  },

  // Removed unused setProgressUpdates to reduce store complexity

  updateTask: (taskId, updates) => {
    const task = get().tasks.find(t => t.id === taskId);
    if (!task) return;
    
    set((state) => {
      const updatedTasks = state.tasks.map(task =>
        task.id === taskId ? { ...task, ...updates } : task
      );
      const requiredFinishDate = resolveCPMRequiredFinishDate({
        projectEndDate: state.project?.endDate ?? null,
        tasks: updatedTasks,
      });
      const cpmTasks = calculateCPM(updatedTasks, {
        requiredFinishDate,
      }).tasks;
      return { tasks: updatedTasks, cpmTasks };
    });
    get().recalculateTaskStatus(taskId);
    get().recalculateMetrics();
    
    // Add audit log for task update
    const changeDetails = Object.entries(updates)
      .map(([key, value]) => {
        const oldValue = task[key as keyof Task];
        if (oldValue !== value) {
          return `${key}: ${oldValue} → ${value}`;
        }
        return null;
      })
      .filter(Boolean)
      .join(', ');
    
    if (changeDetails) {
      const user = getCurrentAuditUser();
      get().addAuditLog({
        date: new Date().toLocaleDateString(),
        userInitials: user.initials,
        userName: user.name,
        userRole: user.role,
        action: 'update',
        change: `Updated task: ${changeDetails}`,
        targetType: 'task',
        targetId: taskId.toString(),
        targetName: task.name
      });
    }
  },

  updateTaskProgress: (taskId, progress) => {
    set((state) => {
      const task = state.tasks.find(t => t.id === taskId);
      if (!task) return state;
      
      const updatedTasks = state.tasks.map(task =>
        task.id === taskId ? { ...task, progressPercent: progress } : task
      );
      const requiredFinishDate = resolveCPMRequiredFinishDate({
        projectEndDate: state.project?.endDate ?? null,
        tasks: updatedTasks,
      });
      const cpmTasks = calculateCPM(updatedTasks, {
        requiredFinishDate,
      }).tasks;
      
      // Add audit log for progress update
      const user = getCurrentAuditUser();
      get().addAuditLog({
        date: new Date().toLocaleDateString(),
        userInitials: user.initials,
        userName: user.name,
        userRole: user.role,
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
      const requiredFinishDate = resolveCPMRequiredFinishDate({
        projectEndDate: state.project?.endDate ?? null,
        tasks: updatedTasks,
      });
      const cpmTasks = calculateCPM(updatedTasks, {
        requiredFinishDate,
      }).tasks;
      return { tasks: updatedTasks, cpmTasks };
    });
    get().recalculateTaskStatus(taskId);
    get().recalculateMetrics();
  },
  
  recalculateTaskStatus: (taskId) => {
    const state = get();
    const task = state.tasks.find(t => t.id === taskId);
    if (task) {
      const { currentDate } = get();
      const updatedTask = {
        ...task,
        ...calculateEnhancedTaskMetrics(task, currentDate)
      };
      
      // Update enhanced tasks array
      const enhancedTasks = state.enhancedTasks.map(t => 
        t.id === taskId ? updatedTask : t
      );
      set({ enhancedTasks });
      
      // Also update the main tasks array with status
      set((state) => ({
        tasks: state.tasks.map(t => 
          t.id === taskId ? { ...t, status: updatedTask.status, rowColor: updatedTask.rowColor } : t
        )
      }));
      
      // Recalculate overall metrics
      get().recalculateMetrics();
    }
  },
  
  batchUpdateTasks: (updates) => {
    set((state) => {
      const updatedTasks = [...state.tasks];
      updates.forEach(({ id, data }) => {
        const index = updatedTasks.findIndex(t => t.id === id);
        if (index !== -1) {
          updatedTasks[index] = { ...updatedTasks[index], ...data };
        }
      });
      return { tasks: updatedTasks };
    });
    
    // Recalculate status for all updated tasks
    updates.forEach(({ id }) => get().recalculateTaskStatus(id));
    get().recalculateMetrics();
  },

  recalculateMetrics: () => {
    const { tasks, currentDate } = get();
    // Degraded fallback: this local calculation supports optimistic UI updates.
    // Server-provided EVM should be treated as canonical wherever available.
    const earnedValueMetrics = calculateCompleteEarnedValueMetrics(tasks);
    const enhancedTasks = tasks.map(task => ({
      ...task,
      ...calculateEnhancedTaskMetrics(task, currentDate)
    }));
    set({ earnedValueMetrics, evmComputationMode: 'client_fallback', enhancedTasks });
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
  
  getAuditLogs: (targetId?: string, targetType?: 'task' | 'project' | 'user' | 'system' | 'change-order') => {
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

  setCurrentDate: (currentDate) => {
    set({ currentDate });
    get().recalculateAllTaskStatuses();
  },

  recalculateAllTaskStatuses: () => {
    const { tasks, currentDate } = get();
    const enhancedTasks = tasks.map(task => ({
      ...task,
      ...calculateEnhancedTaskMetrics(task, currentDate)
    }));
    set({ enhancedTasks });
  },
}));
