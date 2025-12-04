/**
 * Application constants for consistent configuration
 */

export const STORAGE_KEYS = {
  SELECTED_PROJECT_ID: 'selectedProjectId',
  THEME: 'theme',
  COMPACT_VIEW: 'compactView',
  LAST_SYNC: 'lastSync',
  USER_PREFERENCES: 'userPreferences'
} as const;

export const DEFAULT_VALUES = {
  PROJECT_ID: 1,
  THEME: 'light',
  COMPACT_VIEW: false,
  DEBOUNCE_DELAY: 300,
  RETRY_ATTEMPTS: 3,
  CACHE_TTL: 300000, // 5 minutes
  API_TIMEOUT: 10000 // 10 seconds
} as const;

export const API_ENDPOINTS = {
  PROJECTS: '/api/projects',
  TASKS: '/api/tasks', // Note: Use project-specific endpoints like /api/projects/:projectId/tasks
  TASK_PROGRESS: (taskId: number) => `/api/tasks/${taskId}/progress`,
  AI_ANALYZE: '/api/ai/analyze',
  AI_VALIDATE: '/api/ai/validate-dashboard',
  HEALTH_CHECK: '/api/health'
} as const;

export const AI_CONFIG = {
  MODEL: 'grok-4-0709',
  MAX_TOKENS: 4000,
  TEMPERATURE: 0.1,
  TIMEOUT: 30000,
  RETRY_ATTEMPTS: 2
} as const;

// Feature flags for controlling UI visibility without removing code paths
export const FEATURE_FLAGS = {
  AI_UI: false,
  DEBUG_LOGGING: process.env.NODE_ENV === 'development',
  // Allow manual status editing in Split view (off by default to keep status calculated)
  ALLOW_STATUS_EDIT: false,
} as const;

export const QUERY_KEYS = {
  PROJECT_DATA: (projectId: number) => ['projectData', projectId],
  PROJECT_DASHBOARD: (projectId: number) => [`/api/projects/${projectId}/dashboard`],
  ALL_PROJECTS: ['allProjects'],
  TASKS_BY_PROJECT: (projectId: number) => ['tasksByProject', projectId],
  PROGRESS_UPDATES: (taskId: number) => ['progressUpdates', taskId],
  BUDGET_LOGS: (taskId: number) => ['budgetLogs', taskId],
  EARNED_VALUE_METRICS: (projectId: number) => ['earnedValueMetrics', projectId],
  SCHEDULE_METRICS: (projectId: number) => ['scheduleMetrics', projectId]
} as const;

export const UI_CONSTANTS = {
  TASKS_PER_PAGE: 15,
  TASKS_PER_PAGE_COMPACT: 20,
  ANIMATION_DURATION: 200,
  TOAST_DURATION: 4000,
  SCROLL_OFFSET: 100
} as const;

export const VALIDATION_RULES = {
  MIN_TASK_NAME_LENGTH: 3,
  MAX_TASK_NAME_LENGTH: 100,
  MIN_PROGRESS_PERCENT: 0,
  MAX_PROGRESS_PERCENT: 100,
  MIN_COST: 0,
  MAX_COST: 10000000
} as const;

// View modes for the schedule page
export const VIEW_MODES = {
  TASKS: 'tasks',
  PROGRESS: 'timeline2',
  SPLIT: 'split',
  CALENDAR: 'calendar',
} as const;

// Task statuses
export const TASK_STATUSES = {
  COMPLETE: 'complete',
  ACTIVE: 'active',
  AT_RISK: 'at-risk',
  SCHEDULED: 'scheduled',
} as const;

// Task phases
export const TASK_PHASES = {
  PLANNING: 'Planning',
  DEMOLITION: 'Demolition',
  STRUCTURAL: 'Structural',
  MEP: 'MEP',
  FINISHES: 'Finishes',
  OTHER: 'Other',
} as const;

// Filter types
export const FILTER_TYPES = {
  ALL: 'all',
  AT_RISK: 'at-risk',
  OVERDUE: 'overdue',
  UPCOMING: 'upcoming',
  ACTIVE: 'active',
  COMPLETED: 'completed',
} as const;
