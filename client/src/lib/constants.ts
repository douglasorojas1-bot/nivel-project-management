// ============================================================================
// APPLICATION CONSTANTS
// ============================================================================

export const STORAGE_KEYS = {
  SELECTED_PROJECT_ID: 'selectedProjectId',
  DARK_MODE: 'darkMode',
  COMPACT_VIEW: 'compactView',
  TASK_FILTER: 'taskFilter',
  TRADE_FILTER: 'tradeFilter'
} as const;

export const DEFAULT_VALUES = {
  PROJECT_ID: 1,
  TASK_FILTER: 'all' as const,
  TRADE_FILTER: null,
  COMPACT_VIEW: false,
  DARK_MODE: false
} as const;

export const API_ENDPOINTS = {
  PROJECTS: '/api/projects',
  TASKS: '/api/tasks',
  PROGRESS_UPDATES: '/api/progress-updates',
  AI_VALIDATE: '/api/ai/validate-dashboard',
  AI_ANALYZE: '/api/ai/analyze'
} as const;

export const QUERY_KEYS = {
  PROJECTS: ['projects'],
  PROJECT_DASHBOARD: (projectId: number) => ['projects', projectId, 'dashboard'],
  PROJECT_TASKS: (projectId: number) => ['projects', projectId, 'tasks'],
  ALL_PROJECTS: ['projects', 'all']
} as const;