import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './queryClient';
import { STORAGE_KEYS, DEFAULT_VALUES, QUERY_KEYS } from './constants';
import { Project } from '../../shared/schema';

/**
 * Validates and manages project selection with fallback handling
 * @returns {object} Project validation utilities
 */
export const useProjectValidation = () => {
  // Get all projects to validate against
  const { data: allProjects, isLoading: projectsLoading } = useQuery({
    queryKey: QUERY_KEYS.ALL_PROJECTS,
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/projects');
      const data = await response.json();
      return data as Project[];
    },
    staleTime: 10 * 60 * 1000, // Projects list is more stable, cache for 10 minutes
    retry: 3,
    retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
  });

  /**
   * Get valid project ID with fallback logic
   * @param requestedProjectId - The requested project ID
   * @returns {number} Valid project ID or fallback
   */
  const getValidProjectId = (requestedProjectId?: number): number => {
    // If no projects loaded yet, return requested ID (will be validated when loaded)
    if (projectsLoading || !allProjects) {
      return requestedProjectId || DEFAULT_VALUES.PROJECT_ID;
    }

    // If no projects exist, return default
    if (allProjects.length === 0) {
      return DEFAULT_VALUES.PROJECT_ID;
    }

    // If requested project exists, use it
    if (requestedProjectId && allProjects.some(p => p.id === requestedProjectId)) {
      return requestedProjectId;
    }

    // Fallback to first available project
    return allProjects[0].id;
  };

  /**
   * Get project ID from localStorage with validation
   * @returns {number} Valid project ID
   */
  const getStoredProjectId = (): number => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
      const parsedId = stored ? parseInt(stored, 10) : null;
      
      // Validate the parsed ID
      if (parsedId && !isNaN(parsedId)) {
        return getValidProjectId(parsedId);
      }
    } catch (error) {
      console.warn('Failed to parse stored project ID:', error);
    }
    
    return getValidProjectId();
  };

  /**
   * Save project ID to localStorage
   * @param projectId - Project ID to save
   */
  const saveProjectId = (projectId: number): void => {
    try {
      const validId = getValidProjectId(projectId);
      localStorage.setItem(STORAGE_KEYS.SELECTED_PROJECT_ID, validId.toString());
    } catch (error) {
      console.warn('Failed to save project ID to localStorage:', error);
    }
  };

  /**
   * Check if a project exists
   * @param projectId - Project ID to check
   * @returns {boolean} Whether project exists
   */
  const projectExists = (projectId: number): boolean => {
    return allProjects?.some(p => p.id === projectId) || false;
  };

  return {
    allProjects: allProjects || [],
    projectsLoading,
    getValidProjectId,
    getStoredProjectId,
    saveProjectId,
    projectExists
  };
};

/**
 * Validates API response data structure
 * @param data - API response data
 * @returns {boolean} Whether data is valid
 */
export const validateApiResponse = (data: any): boolean => {
  // Check for required project structure
  if (!data || typeof data !== 'object') {
    return false;
  }

  // Validate project object
  if (!data.project || typeof data.project !== 'object') {
    return false;
  }

  // Validate tasks array
  if (!data.tasks || !Array.isArray(data.tasks)) {
    return false;
  }

  // Basic project field validation
  const project = data.project;
  if (!project.id || !project.name) {
    return false;
  }

  return true;
};

/**
 * Safely parse numeric values from API responses
 * @param value - Value to parse (string or number)
 * @param defaultValue - Default value if parsing fails
 * @returns {number} Parsed number or default
 */
export const safeParseNumber = (value: string | number | null | undefined, defaultValue: number = 0): number => {
  if (typeof value === 'number' && !isNaN(value)) {
    return value;
  }
  
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? defaultValue : parsed;
  }
  
  return defaultValue;
};

/**
 * Safely parse date values from API responses
 * @param value - Value to parse
 * @returns {Date | null} Parsed date or null
 */
export const safeParseDate = (value: string | Date | null | undefined): Date | null => {
  if (value instanceof Date) {
    return value;
  }
  
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  
  return null;
};