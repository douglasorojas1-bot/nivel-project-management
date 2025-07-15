/**
 * COMPREHENSIVE SINGLE SOURCE OF TRUTH (SOT)
 * 
 * This is the ONLY place where all dynamic application data is managed.
 * ALL components, pages, and features must use this state - no exceptions.
 * 
 * Covers:
 * - Projects (all projects data)
 * - Tasks (all task data) 
 * - Progress Updates (all progress data)
 * - Earned Value Metrics (all EVM calculations)
 * - Schedule Metrics (all schedule calculations)
 * - Reports Data (all report calculations)
 * - Dashboard State (all dashboard data)
 * - UI State (filters, selections, etc.)
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { Task, Project, ProgressUpdate } from '@shared/schema';
import { calculateCompleteEarnedValueMetrics, EarnedValueMetrics } from '@/lib/earned-value';
import { calculateCPM } from '@/lib/cpm-calculations';

// ============================================================================
// TYPES - All data structures used across the application
// ============================================================================

interface ScheduleMetrics {
  criticalPathLength: number;
  totalFloat: number;
  resourceEfficiency: number;
  scheduleCompression: number;
  parallelActivities: number;
  riskScore: number;
  criticalTasks: Task[];
  scheduleEfficiency: number;
}

interface ReportsData {
  monthlyMetrics: any[];
  cashFlowData: any[];
  budgetAnalysis: any;
  performanceData: any;
  riskAnalysis: any;
}

interface UIState {
  // Dashboard filters and selections
  taskFilter: 'all' | 'active' | 'completed' | 'at-risk' | 'scheduled';
  tradeFilter: string | null;
  selectedTaskId: number | null;
  selectedProjectId: number;
  
  // Dialog states
  showAddTaskDialog: boolean;
  showProgressDialog: boolean;
  showExpenseDialog: boolean;
  showAIDialog: boolean;
  showAIChat: boolean;
  
  // View states
  currentPage: 'dashboard' | 'projects' | 'schedule' | 'reports';
  compactView: boolean;
  darkMode: boolean;
  
  // Loading states
  isLoading: boolean;
  isUpdating: boolean;
  lastUpdateTime: Date;
}

interface GlobalState {
  // ========== CORE DATA ==========
  // Projects data (all projects in system)
  projects: Project[];
  currentProject: Project | null;
  
  // Tasks data (all tasks for current project)
  tasks: Task[];
  
  // Progress updates (all progress updates for current project)
  progressUpdates: ProgressUpdate[];
  
  // ========== CALCULATED DATA ==========
  // Earned Value Metrics (recalculated on every task change)
  earnedValueMetrics: EarnedValueMetrics;
  
  // Schedule Metrics (recalculated on every task change)
  scheduleMetrics: ScheduleMetrics;
  
  // CPM Data (recalculated on every task change)
  cpmTasks: any[];
  
  // Reports Data (recalculated on every data change)
  reportsData: ReportsData;
  
  // ========== UI STATE ==========
  ui: UIState;
  
  // ========== ACTIONS ==========
  // Project actions
  setProjects: (projects: Project[]) => void;
  setCurrentProject: (project: Project) => void;
  updateProject: (projectId: number, updates: Partial<Project>) => void;
  
  // Task actions
  setTasks: (tasks: Task[]) => void;
  updateTask: (taskId: number, updates: Partial<Task>) => void;
  addTask: (task: Task) => void;
  deleteTask: (taskId: number) => void;
  updateTaskProgress: (taskId: number, progress: number) => void;
  updateTaskCost: (taskId: number, actualCost: number) => void;
  
  // Progress update actions
  setProgressUpdates: (updates: ProgressUpdate[]) => void;
  addProgressUpdate: (update: ProgressUpdate) => void;
  
  // UI state actions
  setTaskFilter: (filter: UIState['taskFilter']) => void;
  setTradeFilter: (filter: string | null) => void;
  setSelectedTask: (taskId: number | null) => void;
  setSelectedProject: (projectId: number) => void;
  setCurrentPage: (page: UIState['currentPage']) => void;
  setDialogOpen: (dialog: keyof Pick<UIState, 'showAddTaskDialog' | 'showProgressDialog' | 'showExpenseDialog' | 'showAIDialog' | 'showAIChat'>, open: boolean) => void;
  setCompactView: (compact: boolean) => void;
  setDarkMode: (dark: boolean) => void;
  setLoading: (loading: boolean) => void;
  setUpdating: (updating: boolean) => void;
  
  // Calculation triggers
  recalculateAll: () => void;
  forceRefresh: () => void;
  
  // Sync actions
  syncWithServer: (data: any) => void;
  markLastUpdate: () => void;
}

// ============================================================================
// CALCULATION FUNCTIONS - All metrics calculated here
// ============================================================================

const calculateScheduleMetrics = (tasks: Task[]): ScheduleMetrics => {
  const cpmTasks = calculateCPM(tasks);
  const criticalTasks = tasks.filter(task => {
    const cpmTask = cpmTasks.find(cpm => cpm.id === task.id);
    return cpmTask?.float === 0;
  });
  
  const totalFloat = tasks.reduce((sum, task) => {
    const cpmTask = cpmTasks.find(cpm => cpm.id === task.id);
    return sum + (cpmTask?.float || 0);
  }, 0);
  
  const activeTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
  const resourceEfficiency = tasks.length > 0 ? (activeTasks.length / tasks.length) * 100 : 0;
  
  return {
    criticalPathLength: criticalTasks.length,
    totalFloat,
    resourceEfficiency,
    scheduleCompression: totalFloat * 0.3, // 30% of total float can be compressed
    parallelActivities: activeTasks.length,
    riskScore: criticalTasks.length > 0 ? (criticalTasks.length / tasks.length) * 100 : 0,
    criticalTasks,
    scheduleEfficiency: criticalTasks.length > 0 ? (criticalTasks.length / tasks.length) * 100 : 100
  };
};

const calculateReportsData = (tasks: Task[], project: Project | null): ReportsData => {
  // Monthly metrics calculation
  const monthlyMetrics = []; // Implement monthly calculations
  
  // Cash flow data calculation
  const cashFlowData = []; // Implement cash flow calculations
  
  // Budget analysis
  const budgetAnalysis = {
    totalBudget: project?.totalBudget ? parseFloat(project.totalBudget) : 0,
    spentBudget: tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0),
    remainingBudget: 0
  };
  budgetAnalysis.remainingBudget = budgetAnalysis.totalBudget - budgetAnalysis.spentBudget;
  
  return {
    monthlyMetrics,
    cashFlowData,
    budgetAnalysis,
    performanceData: {},
    riskAnalysis: {}
  };
};

// ============================================================================
// GLOBAL STATE STORE - Single Source of Truth for EVERYTHING
// ============================================================================

export const useGlobalState = create<GlobalState>()(
  subscribeWithSelector((set, get) => ({
    // ========== INITIAL STATE ==========
    projects: [],
    currentProject: null,
    tasks: [],
    progressUpdates: [],
    earnedValueMetrics: calculateCompleteEarnedValueMetrics([]),
    scheduleMetrics: calculateScheduleMetrics([]),
    cpmTasks: [],
    reportsData: calculateReportsData([], null),
    
    ui: {
      taskFilter: 'all',
      tradeFilter: null,
      selectedTaskId: null,
      selectedProjectId: 1,
      showAddTaskDialog: false,
      showProgressDialog: false,
      showExpenseDialog: false,
      showAIDialog: false,
      showAIChat: false,
      currentPage: 'dashboard',
      compactView: false,
      darkMode: false,
      isLoading: false,
      isUpdating: false,
      lastUpdateTime: new Date()
    },
    
    // ========== PROJECT ACTIONS ==========
    setProjects: (projects) => {
      set({ projects });
      get().recalculateAll();
    },
    
    setCurrentProject: (project) => {
      set({ currentProject: project });
      get().recalculateAll();
    },
    
    updateProject: (projectId, updates) => {
      set(state => ({
        projects: state.projects.map(p => 
          p.id === projectId ? { ...p, ...updates } : p
        ),
        currentProject: state.currentProject?.id === projectId 
          ? { ...state.currentProject, ...updates }
          : state.currentProject
      }));
      get().recalculateAll();
    },
    
    // ========== TASK ACTIONS ==========
    setTasks: (tasks) => {
      set({ tasks });
      get().recalculateAll();
    },
    
    updateTask: (taskId, updates) => {
      set(state => ({
        tasks: state.tasks.map(task =>
          task.id === taskId ? { ...task, ...updates } : task
        )
      }));
      get().recalculateAll();
    },
    
    addTask: (task) => {
      set(state => ({
        tasks: [...state.tasks, task]
      }));
      get().recalculateAll();
    },
    
    deleteTask: (taskId) => {
      set(state => ({
        tasks: state.tasks.filter(task => task.id !== taskId)
      }));
      get().recalculateAll();
    },
    
    updateTaskProgress: (taskId, progress) => {
      set(state => ({
        tasks: state.tasks.map(task =>
          task.id === taskId ? { ...task, progressPercent: progress } : task
        )
      }));
      get().recalculateAll();
    },
    
    updateTaskCost: (taskId, actualCost) => {
      set(state => ({
        tasks: state.tasks.map(task =>
          task.id === taskId ? { ...task, actualCost: actualCost.toString() } : task
        )
      }));
      get().recalculateAll();
    },
    
    // ========== PROGRESS UPDATE ACTIONS ==========
    setProgressUpdates: (progressUpdates) => {
      set({ progressUpdates });
    },
    
    addProgressUpdate: (update) => {
      set(state => ({
        progressUpdates: [...state.progressUpdates, update]
      }));
    },
    
    // ========== UI STATE ACTIONS ==========
    setTaskFilter: (filter) => {
      set(state => ({
        ui: { ...state.ui, taskFilter: filter }
      }));
    },
    
    setTradeFilter: (filter) => {
      set(state => ({
        ui: { ...state.ui, tradeFilter: filter }
      }));
    },
    
    setSelectedTask: (taskId) => {
      set(state => ({
        ui: { ...state.ui, selectedTaskId: taskId }
      }));
    },
    
    setSelectedProject: (projectId) => {
      set(state => ({
        ui: { ...state.ui, selectedProjectId: projectId }
      }));
    },
    
    setCurrentPage: (page) => {
      set(state => ({
        ui: { ...state.ui, currentPage: page }
      }));
    },
    
    setDialogOpen: (dialog, open) => {
      set(state => ({
        ui: { ...state.ui, [dialog]: open }
      }));
    },
    
    setCompactView: (compact) => {
      set(state => ({
        ui: { ...state.ui, compactView: compact }
      }));
    },
    
    setDarkMode: (dark) => {
      set(state => ({
        ui: { ...state.ui, darkMode: dark }
      }));
    },
    
    setLoading: (loading) => {
      set(state => ({
        ui: { ...state.ui, isLoading: loading }
      }));
    },
    
    setUpdating: (updating) => {
      set(state => ({
        ui: { ...state.ui, isUpdating: updating }
      }));
    },
    
    // ========== CALCULATION TRIGGERS ==========
    recalculateAll: () => {
      const state = get();
      const earnedValueMetrics = calculateCompleteEarnedValueMetrics(state.tasks);
      const scheduleMetrics = calculateScheduleMetrics(state.tasks);
      const cpmTasks = calculateCPM(state.tasks);
      const reportsData = calculateReportsData(state.tasks, state.currentProject);
      
      set({
        earnedValueMetrics,
        scheduleMetrics,
        cpmTasks,
        reportsData
      });
      
      get().markLastUpdate();
    },
    
    forceRefresh: () => {
      get().recalculateAll();
    },
    
    // ========== SYNC ACTIONS ==========
    syncWithServer: (data) => {
      if (data.project) {
        set({ currentProject: data.project });
      }
      if (data.tasks) {
        set({ tasks: data.tasks });
      }
      if (data.progressUpdates) {
        set({ progressUpdates: data.progressUpdates });
      }
      if (data.projects) {
        set({ projects: data.projects });
      }
      
      get().recalculateAll();
    },
    
    markLastUpdate: () => {
      set(state => ({
        ui: { ...state.ui, lastUpdateTime: new Date() }
      }));
    }
  }))
);

// ============================================================================
// REACT HOOKS - For component integration
// ============================================================================

export const useProjectData = () => {
  const projects = useGlobalState(state => state.projects);
  const currentProject = useGlobalState(state => state.currentProject);
  const tasks = useGlobalState(state => state.tasks);
  const earnedValueMetrics = useGlobalState(state => state.earnedValueMetrics);
  const scheduleMetrics = useGlobalState(state => state.scheduleMetrics);
  const reportsData = useGlobalState(state => state.reportsData);
  const ui = useGlobalState(state => state.ui);
  
  return {
    projects,
    currentProject,
    tasks,
    earnedValueMetrics,
    scheduleMetrics,
    reportsData,
    ui,
    isLoading: ui.isLoading,
    lastUpdateTime: ui.lastUpdateTime
  };
};

export const useTaskData = () => {
  const tasks = useGlobalState(state => state.tasks);
  const taskFilter = useGlobalState(state => state.ui.taskFilter);
  const tradeFilter = useGlobalState(state => state.ui.tradeFilter);
  const selectedTaskId = useGlobalState(state => state.ui.selectedTaskId);
  
  // Apply filters
  const filteredTasks = tasks.filter(task => {
    if (taskFilter !== 'all' && task.status !== taskFilter) return false;
    if (tradeFilter && !task.name.toLowerCase().includes(tradeFilter.toLowerCase())) return false;
    return true;
  });
  
  return {
    tasks,
    filteredTasks,
    selectedTaskId,
    taskFilter,
    tradeFilter
  };
};

export const useUIState = () => {
  const ui = useGlobalState(state => state.ui);
  const actions = {
    setTaskFilter: useGlobalState(state => state.setTaskFilter),
    setTradeFilter: useGlobalState(state => state.setTradeFilter),
    setSelectedTask: useGlobalState(state => state.setSelectedTask),
    setCurrentPage: useGlobalState(state => state.setCurrentPage),
    setDialogOpen: useGlobalState(state => state.setDialogOpen),
    setCompactView: useGlobalState(state => state.setCompactView),
    setDarkMode: useGlobalState(state => state.setDarkMode)
  };
  
  return { ui, ...actions };
};

// ============================================================================
// CONSOLE LOGGING - For debugging synchronization
// ============================================================================

// Log all state changes for debugging
useGlobalState.subscribe(
  (state) => state.tasks,
  (tasks) => {
    console.log('🔄 SOT: Tasks updated', { taskCount: tasks.length, timestamp: new Date() });
  }
);

useGlobalState.subscribe(
  (state) => state.earnedValueMetrics,
  (metrics) => {
    console.log('📊 SOT: Earned Value Metrics updated', { 
      pv: metrics.plannedValue, 
      ev: metrics.earnedValue, 
      ac: metrics.actualCost,
      timestamp: new Date() 
    });
  }
);

useGlobalState.subscribe(
  (state) => state.ui,
  (ui) => {
    console.log('🎨 SOT: UI State updated', { 
      page: ui.currentPage,
      filter: ui.taskFilter,
      loading: ui.isLoading,
      timestamp: new Date() 
    });
  }
);

// ============================================================================
// EXPORT - Single point of access
// ============================================================================

export default useGlobalState;