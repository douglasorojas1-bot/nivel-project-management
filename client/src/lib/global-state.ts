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
import { format, isValid, parseISO } from 'date-fns';

// ============================================================================
// TYPES - All data structures used across the application
// ============================================================================

interface MonthlyMetric {
  month: string;
  plannedCost: number;
  actualCost: number;
  tasksCompleted: number;
  tasksPlanned: number;
  variance: number;
}

interface CashFlowPoint {
  date: string;
  plannedCumulative: number;
  actualCumulative: number;
  variance: number;
}

interface BudgetAnalysis {
  totalBudget: number;
  spentBudget: number;
  remainingBudget: number;
  utilizationRate: number;
  burnRate: number;
}

interface PerformanceData {
  spi: number;
  cpi: number;
  sv: number;
  cv: number;
  estimateAtCompletion: number;
  estimateToComplete: number;
}

interface RiskAnalysis {
  highRiskTasks: Task[];
  scheduleRisks: string[];
  budgetRisks: string[];
  overallRiskScore: number;
}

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
  monthlyMetrics: MonthlyMetric[];
  cashFlowData: CashFlowPoint[];
  budgetAnalysis: BudgetAnalysis;
  performanceData: PerformanceData;
  riskAnalysis: RiskAnalysis;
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
  
  // Error states
  errors: string[];
  
  // AI analysis data
  aiAnalysisData: {
    lastAnalysis: Date | null;
    results: any[];
    isAnalyzing: boolean;
  };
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
  syncWithServer: (data: { project: Project; tasks: Task[]; progressUpdates?: ProgressUpdate[] }) => void;
  markLastUpdate: () => void;
  
  // Error handling
  addError: (error: string) => void;
  clearErrors: () => void;
  
  // Validation
  validateTaskCost: (cost: string) => boolean;
  validateTaskProgress: (progress: number) => boolean;
}

// ============================================================================
// VALIDATION FUNCTIONS - Input validation and sanitization
// ============================================================================

const validateTaskCost = (cost: string): boolean => {
  const numericCost = parseFloat(cost);
  return !isNaN(numericCost) && numericCost >= 0;
};

const validateTaskProgress = (progress: number): boolean => {
  return typeof progress === 'number' && progress >= 0 && progress <= 100;
};

const safeParseFloat = (value: string | undefined | null, defaultValue: number = 0): number => {
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
};

const formatDateSafely = (date: string | Date | undefined): string => {
  if (!date) return '';
  try {
    const dateObj = typeof date === 'string' ? parseISO(date) : date;
    return isValid(dateObj) ? format(dateObj, 'yyyy-MM-dd') : '';
  } catch (error) {
    console.error('❌ SOT: Date formatting error:', error);
    return '';
  }
};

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
  if (!tasks || tasks.length === 0 || !project) {
    return {
      monthlyMetrics: [],
      cashFlowData: [],
      budgetAnalysis: {
        totalBudget: 0,
        spentBudget: 0,
        remainingBudget: 0,
        utilizationRate: 0,
        burnRate: 0
      },
      performanceData: {
        spi: 1.0,
        cpi: 1.0,
        sv: 0,
        cv: 0,
        estimateAtCompletion: 0,
        estimateToComplete: 0
      },
      riskAnalysis: {
        highRiskTasks: [],
        scheduleRisks: [],
        budgetRisks: [],
        overallRiskScore: 0
      }
    };
  }

  try {
    // Monthly metrics calculation with proper date handling
    const monthlyMetrics: MonthlyMetric[] = [];
    const startDate = parseISO(project.startDate);
    const endDate = parseISO(project.endDate);
    
    if (isValid(startDate) && isValid(endDate)) {
      // Group tasks by month and calculate metrics
      const monthlyGroups = new Map<string, Task[]>();
      tasks.forEach(task => {
        const taskStart = parseISO(task.startDate);
        if (isValid(taskStart)) {
          const monthKey = format(taskStart, 'yyyy-MM');
          if (!monthlyGroups.has(monthKey)) {
            monthlyGroups.set(monthKey, []);
          }
          monthlyGroups.get(monthKey)!.push(task);
        }
      });

      monthlyGroups.forEach((monthTasks, month) => {
        const plannedCost = monthTasks.reduce((sum, task) => sum + safeParseFloat(task.estimatedCost), 0);
        const actualCost = monthTasks.reduce((sum, task) => sum + safeParseFloat(task.actualCost), 0);
        const tasksCompleted = monthTasks.filter(t => t.status === 'completed').length;
        const tasksPlanned = monthTasks.length;
        
        monthlyMetrics.push({
          month,
          plannedCost,
          actualCost,
          tasksCompleted,
          tasksPlanned,
          variance: actualCost - plannedCost
        });
      });
    }

    // Cash flow data calculation with cumulative tracking
    const cashFlowData: CashFlowPoint[] = [];
    let cumulativePlanned = 0;
    let cumulativeActual = 0;
    
    monthlyMetrics.forEach(metric => {
      cumulativePlanned += metric.plannedCost;
      cumulativeActual += metric.actualCost;
      
      cashFlowData.push({
        date: metric.month,
        plannedCumulative: cumulativePlanned,
        actualCumulative: cumulativeActual,
        variance: cumulativeActual - cumulativePlanned
      });
    });

    // Enhanced budget analysis
    const totalBudget = safeParseFloat(project.totalBudget);
    const spentBudget = tasks.reduce((sum, task) => sum + safeParseFloat(task.actualCost), 0);
    const remainingBudget = totalBudget - spentBudget;
    const utilizationRate = totalBudget > 0 ? (spentBudget / totalBudget) * 100 : 0;
    const burnRate = monthlyMetrics.length > 0 ? 
      monthlyMetrics.reduce((sum, m) => sum + m.actualCost, 0) / monthlyMetrics.length : 0;

    const budgetAnalysis: BudgetAnalysis = {
      totalBudget,
      spentBudget,
      remainingBudget,
      utilizationRate,
      burnRate
    };

    // Performance data with EVM metrics
    const evm = calculateCompleteEarnedValueMetrics(tasks);
    const performanceData: PerformanceData = {
      spi: evm.spi,
      cpi: evm.cpi,
      sv: evm.sv,
      cv: evm.cv,
      estimateAtCompletion: totalBudget > 0 && evm.cpi > 0 ? totalBudget / evm.cpi : totalBudget,
      estimateToComplete: totalBudget > 0 && evm.cpi > 0 ? (totalBudget - evm.ev) / evm.cpi : remainingBudget
    };

    // Risk analysis with task categorization
    const highRiskTasks = tasks.filter(task => {
      const progress = task.progressPercent || 0;
      const actualCost = safeParseFloat(task.actualCost);
      const estimatedCost = safeParseFloat(task.estimatedCost);
      return progress < 50 && actualCost > estimatedCost * 1.2;
    });

    const scheduleRisks: string[] = [];
    const budgetRisks: string[] = [];
    
    if (evm.spi < 0.9) scheduleRisks.push('Project behind schedule');
    if (evm.cpi < 0.9) budgetRisks.push('Project over budget');
    if (highRiskTasks.length > tasks.length * 0.3) scheduleRisks.push('High proportion of at-risk tasks');

    const riskAnalysis: RiskAnalysis = {
      highRiskTasks,
      scheduleRisks,
      budgetRisks,
      overallRiskScore: ((scheduleRisks.length + budgetRisks.length + highRiskTasks.length) / tasks.length) * 100
    };

    return {
      monthlyMetrics,
      cashFlowData,
      budgetAnalysis,
      performanceData,
      riskAnalysis
    };
  } catch (error) {
    console.error('❌ SOT: Reports data calculation failed:', error);
    return {
      monthlyMetrics: [],
      cashFlowData: [],
      budgetAnalysis: {
        totalBudget: 0,
        spentBudget: 0,
        remainingBudget: 0,
        utilizationRate: 0,
        burnRate: 0
      },
      performanceData: {
        spi: 1.0,
        cpi: 1.0,
        sv: 0,
        cv: 0,
        estimateAtCompletion: 0,
        estimateToComplete: 0
      },
      riskAnalysis: {
        highRiskTasks: [],
        scheduleRisks: [],
        budgetRisks: [],
        overallRiskScore: 0
      }
    };
  }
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
      lastUpdateTime: new Date(),
      errors: [],
      aiAnalysisData: {
        lastAnalysis: null,
        results: [],
        isAnalyzing: false
      }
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
      const isValid = validateTaskProgress(progress);
      if (!isValid) {
        get().addError('Invalid task progress value');
        return;
      }
      
      set(state => ({
        tasks: state.tasks.map(task =>
          task.id === taskId ? { ...task, progressPercent: progress } : task
        )
      }));
      get().recalculateAll();
    },
    
    updateTaskCost: (taskId, actualCost) => {
      const isValid = validateTaskCost(actualCost.toString());
      if (!isValid) {
        get().addError('Invalid task cost value');
        return;
      }
      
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
    },
    
    // ========== ERROR HANDLING ==========
    addError: (error) => {
      set(state => ({
        ui: { ...state.ui, errors: [...state.ui.errors, error] }
      }));
    },
    
    clearErrors: () => {
      set(state => ({
        ui: { ...state.ui, errors: [] }
      }));
    },
    
    // ========== VALIDATION ==========
    validateTaskCost: (cost) => {
      return validateTaskCost(cost);
    },
    
    validateTaskProgress: (progress) => {
      return validateTaskProgress(progress);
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
    setDarkMode: useGlobalState(state => state.setDarkMode),
    setLoading: useGlobalState(state => state.setLoading),
    setUpdating: useGlobalState(state => state.setUpdating),
    addError: useGlobalState(state => state.addError),
    clearErrors: useGlobalState(state => state.clearErrors)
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