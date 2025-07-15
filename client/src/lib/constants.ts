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
  TASKS: '/api/tasks',
  PROGRESS: '/api/progress',
  AI_ANALYZE: '/api/ai/analyze',
  AI_VALIDATE: '/api/ai/validate-dashboard',
  HEALTH_CHECK: '/api/health'
} as const;

export const AI_CONFIG = {
  MODEL: 'claude-sonnet-4-20250514',
  MAX_TOKENS: 4000,
  TEMPERATURE: 0.1,
  TIMEOUT: 30000,
  RETRY_ATTEMPTS: 2
} as const;

export const QUERY_KEYS = {
  PROJECT_DATA: 'projectData',
  ALL_PROJECTS: 'allProjects',
  TASKS_BY_PROJECT: 'tasksByProject',
  PROGRESS_UPDATES: 'progressUpdates',
  EARNED_VALUE_METRICS: 'earnedValueMetrics',
  SCHEDULE_METRICS: 'scheduleMetrics'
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