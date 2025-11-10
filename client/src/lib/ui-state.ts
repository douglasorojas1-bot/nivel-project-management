import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

// ============================================================================
// UI STATE ONLY - No server data management
// ============================================================================

interface UIState {
  // Dashboard filters and selections
  taskFilter: 'all' | 'active' | 'completed' | 'at-risk' | 'scheduled';
  tradeFilter: string | null;
  selectedTaskId: number | null;
  selectedProjectId: number;
  dashboardViewMode: 'pm' | 'stakeholder';
  
  // Dialog states
  showAddTaskDialog: boolean;
  showAddProjectDialog: boolean;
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
    results: Array<{ metric: string; value: number | string; status: 'pass' | 'fail' | 'warning' }>;
    isAnalyzing: boolean;
  };
}

interface UIStore {
  ui: UIState;
  
  // UI state actions
  setTaskFilter: (filter: UIState['taskFilter']) => void;
  setTradeFilter: (filter: string | null) => void;
  setSelectedTask: (taskId: number | null) => void;
  setSelectedProject: (projectId: number) => void;
  setDashboardViewMode: (mode: UIState['dashboardViewMode']) => void;
  setCurrentPage: (page: UIState['currentPage']) => void;
  setDialogOpen: (dialog: keyof Pick<UIState, 'showAddTaskDialog' | 'showAddProjectDialog' | 'showProgressDialog' | 'showExpenseDialog' | 'showAIDialog' | 'showAIChat'>, open: boolean) => void;
  setCompactView: (compact: boolean) => void;
  setDarkMode: (dark: boolean) => void;
  setLoading: (loading: boolean) => void;
  setUpdating: (updating: boolean) => void;
  
  // Error handling
  addError: (error: string) => void;
  clearErrors: () => void;
}

// ============================================================================
// UI STORE - Clean, UI-only state management
// ============================================================================

export const useUIState = create<UIStore>()(
  subscribeWithSelector((set, get) => ({
    ui: {
      taskFilter: 'all',
      tradeFilter: null,
      selectedTaskId: null,
      selectedProjectId: 1,
      dashboardViewMode: 'pm',
      showAddTaskDialog: false,
      showAddProjectDialog: false,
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

    setDashboardViewMode: (mode) => {
      set(state => ({
        ui: { ...state.ui, dashboardViewMode: mode }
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
    }
  }))
);

// ============================================================================
// CONVENIENCE HOOKS
// ============================================================================

export const useTaskFilter = () => {
  const taskFilter = useUIState(state => state.ui.taskFilter);
  const setTaskFilter = useUIState(state => state.setTaskFilter);
  return { taskFilter, setTaskFilter };
};

export const useTradeFilter = () => {
  const tradeFilter = useUIState(state => state.ui.tradeFilter);
  const setTradeFilter = useUIState(state => state.setTradeFilter);
  return { tradeFilter, setTradeFilter };
};

export const useSelectedTask = () => {
  const selectedTaskId = useUIState(state => state.ui.selectedTaskId);
  const setSelectedTask = useUIState(state => state.setSelectedTask);
  return { selectedTaskId, setSelectedTask };
};

export const useDialogState = () => {
  const ui = useUIState(state => state.ui);
  const setDialogOpen = useUIState(state => state.setDialogOpen);
  return { ui, setDialogOpen };
};

export const useErrorState = () => {
  const errors = useUIState(state => state.ui.errors);
  const addError = useUIState(state => state.addError);
  const clearErrors = useUIState(state => state.clearErrors);
  return { errors, addError, clearErrors };
};