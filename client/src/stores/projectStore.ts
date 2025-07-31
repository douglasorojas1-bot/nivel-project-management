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
  recalculateTaskStatus: (taskId: number) => void;
  batchUpdateTasks: (updates: Array<{ id: number; data: Partial<Task> }>) => void;
  
  // Audit trail actions
  addAuditLog: (log: Omit<AuditLog, 'id' | 'timestamp'>) => void;
  getAuditLogs: (targetId?: string, targetType?: 'task' | 'project' | 'user' | 'system') => AuditLog[];
  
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
          change: 'Created new baseline snapshot for Brooklyn Heights Renovation',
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
      const cpmTasks = calculateCPM(updatedTasks);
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
      get().addAuditLog({
        date: new Date().toLocaleDateString(),
        userInitials: 'JD',
        userName: 'John Doe',
        userRole: 'Manager',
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
    get().recalculateTaskStatus(taskId);
    get().recalculateMetrics();
  },
  
  recalculateTaskStatus: (taskId) => {
    const { tasks, project } = get();
    const task = tasks.find(t => t.id === taskId);
    if (!task || !project) return;
    
    // Calculate task-level metrics
    const progressPercent = task.progressPercent || 0;
    const estimatedCost = parseFloat(task.estimatedCost || '0');
    const actualCost = parseFloat(task.actualCost || '0');
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
    const currentDate = new Date();
    
    // Schedule variance calculation
    const totalDuration = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    const expectedProgress = currentDate > endDate ? 100 : 
                           currentDate < startDate ? 0 :
                           ((currentDate.getTime() - startDate.getTime()) / (endDate.getTime() - startDate.getTime())) * 100;
    const scheduleVariance = progressPercent - expectedProgress;
    
    // Cost variance calculation  
    const expectedCost = (progressPercent / 100) * estimatedCost;
    const costVariance = expectedCost - actualCost;
    const costVariancePercent = estimatedCost > 0 ? (costVariance / estimatedCost) * 100 : 0;
    
    // Task-level CPI and SPI
    const taskSPI = expectedProgress > 0 ? progressPercent / expectedProgress : 1.0;
    const taskCPI = actualCost > 0 ? expectedCost / actualCost : 1.0;
    
    // Status classification with adaptive thresholds
    let status: 'complete' | 'at-risk' | 'active' | 'scheduled';
    let rowColor: 'row-green' | 'row-red' | 'row-blue' | 'row-gray';
    
    if (progressPercent >= 100) {
      status = 'complete';
      rowColor = 'row-green';
    } else if (progressPercent === 0 && currentDate < startDate) {
      status = 'scheduled';  
      rowColor = 'row-gray';
    } else if (scheduleVariance < -10 || costVariancePercent < -15 || taskSPI < 0.8 || taskCPI < 0.8) {
      status = 'at-risk';
      rowColor = 'row-red'; 
    } else {
      status = 'active';
      rowColor = 'row-blue';
    }
    
    // Update task with new calculated values
    set((state) => ({
      tasks: state.tasks.map((t) =>
        t.id === taskId ? { 
          ...t, 
          status,
          rowColor,
          scheduleVariance,
          costVariance: costVariance,
          taskSPI,
          taskCPI
        } : t
      ),
    }));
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
  
  getAuditLogs: (targetId?: string, targetType?: 'task' | 'project' | 'user' | 'system') => {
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