import { Task, Project, ProgressUpdate } from '@shared/schema';
import { DEFAULT_VALUES, STORAGE_KEYS } from './constants';

/**
 * Validation utilities for project data integrity
 */

/**
 * Validates API response structure for project data
 * @param data - Data to validate
 * @returns {boolean} Whether the data is valid
 */
export const validateApiResponse = (data: any): boolean => {
  if (!data || typeof data !== 'object') {
    console.warn('Invalid API response: not an object');
    return false;
  }
  
  // For dashboard endpoint, we expect project and tasks
  if (data.project || data.tasks) {
    // Validate project if present
    if (data.project && !validateProject(data.project)) {
      console.warn('Invalid project data:', data.project);
      return false;
    }
    
    // Validate tasks array if present
    if (data.tasks && Array.isArray(data.tasks)) {
      for (const task of data.tasks) {
        if (!validateTask(task)) {
          console.warn('Invalid task data:', task);
          return false;
        }
      }
    }
    
    return true;
  }
  
  // For other endpoints, validate as array (like /api/projects)
  if (Array.isArray(data)) {
    for (const item of data) {
      if (!validateProject(item)) {
        console.warn('Invalid project in array:', item);
        return false;
      }
    }
    return true;
  }
  
  // Validate progress updates if present
  if (data.progressUpdates && Array.isArray(data.progressUpdates)) {
    for (const update of data.progressUpdates) {
      if (!validateProgressUpdate(update)) {
        console.warn('Invalid progress update:', update);
        return false;
      }
    }
  }
  
  return true;
};

/**
 * Validates a task object
 * @param task - Task to validate
 * @returns {boolean} Whether the task is valid
 */
export const validateTask = (task: any): boolean => {
  const isValid = (
    task &&
    typeof task === 'object' &&
    typeof task.id === 'number' &&
    typeof task.name === 'string' &&
    typeof task.projectId === 'number' &&
    (task.progressPercent === undefined ||
      typeof task.progressPercent === 'number' ||
      typeof task.progressPercent === 'string' ||
      task.progressPercent === null) &&
    (task.estimatedCost === undefined || typeof task.estimatedCost === 'string' || typeof task.estimatedCost === 'number') &&
    (task.actualCost === undefined || typeof task.actualCost === 'string' || typeof task.actualCost === 'number')
  );
  
  if (!isValid) {
    console.warn('Task validation failed:', {
      id: task?.id,
      name: task?.name,
      projectId: task?.projectId,
      progressPercent: task?.progressPercent,
      estimatedCost: task?.estimatedCost,
      actualCost: task?.actualCost
    });
  }
  
  return isValid;
};

/**
 * Validates a project object
 * @param project - Project to validate
 * @returns {boolean} Whether the project is valid
 */
export const validateProject = (project: any): boolean => {
  const isValid = (
    project &&
    typeof project === 'object' &&
    typeof project.id === 'number' &&
    typeof project.name === 'string' &&
    (project.totalBudget === undefined ||
      typeof project.totalBudget === 'string' ||
      typeof project.totalBudget === 'number' ||
      project.totalBudget === null) &&
    (project.budget === undefined ||
      typeof project.budget === 'string' ||
      typeof project.budget === 'number' ||
      project.budget === null)
  );
  
  if (!isValid) {
    console.warn('Project validation failed:', {
      id: project?.id,
      name: project?.name,
      totalBudget: project?.totalBudget
    });
  }
  
  return isValid;
};

/**
 * Validates a progress update object
 * @param update - Progress update to validate
 * @returns {boolean} Whether the update is valid
 */
export const validateProgressUpdate = (update: any): boolean => {
  return (
    update &&
    typeof update === 'object' &&
    typeof update.id === 'number' &&
    typeof update.taskId === 'number' &&
    (update.progressPercent === undefined ||
      typeof update.progressPercent === 'number' ||
      typeof update.progressPercent === 'string' ||
      update.progressPercent === null)
  );
};

/**
 * Validates date range for tasks
 * @param startDate - Start date string
 * @param endDate - End date string
 * @returns {boolean} Whether the date range is valid
 */
export const validateDateRange = (startDate: string, endDate: string): boolean => {
  try {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Check if dates are valid
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return false;
    }
    
    // Check if end date is after or equal to start date
    return end >= start;
  } catch (error) {
    return false;
  }
};

/**
 * Safely parses number from string with validation
 * @param value - Value to parse
 * @returns {number | null} Parsed number or null if invalid
 */
export const safeParseNumber = (value: any): number | null => {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? null : parsed;
  }
  return null;
};

/**
 * Hook for project validation with caching
 * @param projectData - Project data to validate
 * @returns {object} Validation result with errors and warnings
 */
export const useProjectValidation = (projectData: any) => {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Validate project structure
  if (!validateApiResponse(projectData)) {
    errors.push('Invalid project data structure');
  }
  
  // Validate tasks if present
  if (projectData?.tasks) {
    projectData.tasks.forEach((task: any, index: number) => {
      if (!validateTask(task)) {
        errors.push(`Task ${index + 1} has invalid data`);
      }
    });
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
};

/**
 * Gets stored project ID from localStorage with validation
 * @returns {number} Valid project ID
 */
export const getStoredProjectId = (fallback: number = DEFAULT_VALUES.PROJECT_ID): number => {
  if (typeof window === 'undefined' || !('localStorage' in window)) {
    return fallback;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
    if (!stored) {
      return fallback;
    }

    const parsed = Number.parseInt(stored, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
      return fallback;
    }

    return parsed;
  } catch (error) {
    console.warn('Failed to read stored project ID:', error);
    return fallback;
  }
};

/**
 * Saves project ID to localStorage
 * @param projectId - Project ID to save
 */
export const saveProjectId = (projectId: number): void => {
  if (typeof window === 'undefined' || !('localStorage' in window)) {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEYS.SELECTED_PROJECT_ID, projectId.toString());
  } catch (error) {
    console.warn('Failed to save project ID:', error);
  }
};

/**
 * Checks if project exists (mock implementation)
 * @param projectId - Project ID to check
 * @returns {boolean} Whether project exists
 */
export const projectExists = (projectId: number): boolean => {
  return Number.isInteger(projectId) && projectId > 0;
};

/**
 * Clear invalid project cache - call this when getting 404 errors
 */
export const clearProjectCache = (): void => {
  try {
    if (typeof window !== 'undefined' && 'localStorage' in window) {
      window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
      console.log('Cleared invalid project cache');
    }
  } catch (error) {
    console.warn('Failed to clear project cache:', error);
  }
};