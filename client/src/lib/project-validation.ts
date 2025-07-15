import { useQuery } from '@tanstack/react-query';
import { apiRequest } from './queryClient';
import { STORAGE_KEYS, DEFAULT_VALUES, QUERY_KEYS } from './constants';
import { Project } from '../../shared/schema';
import { z } from 'zod';

// Zod schemas for API response validation
const TaskSchema = z.object({
  id: z.number(),
  name: z.string(),
  status: z.enum(['scheduled', 'active', 'complete', 'at-risk']),
  progressPercent: z.number().min(0).max(100),
  estimatedCost: z.number().min(0),
  actualCost: z.number().min(0),
  startDate: z.string(),
  endDate: z.string(),
  projectId: z.number(),
  dependencies: z.string().optional(),
  description: z.string().optional(),
}).passthrough(); // Allow additional properties

const ProjectSchema = z.object({
  id: z.number(),
  name: z.string(),
  totalBudget: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  location: z.string().optional(),
  description: z.string().optional(),
}).passthrough();

const DashboardDataSchema = z.object({
  project: ProjectSchema,
  tasks: z.array(TaskSchema),
  progressUpdates: z.array(z.any()).optional(),
  earnedValueMetrics: z.object({
    plannedValue: z.number(),
    earnedValue: z.number(),
    actualCost: z.number(),
    scheduleVariance: z.number(),
    costVariance: z.number(),
    schedulePerformanceIndex: z.number(),
    costPerformanceIndex: z.number(),
  }).optional(),
  scheduleMetrics: z.any().optional(),
  reportsData: z.any().optional(),
  cpmTasks: z.array(z.any()).optional(),
}).passthrough();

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
 * Validates API response data structure using Zod schema
 * @param data - API response data
 * @returns {boolean} Whether data is valid
 */
export const validateApiResponse = (data: any): boolean => {
  try {
    DashboardDataSchema.parse(data);
    return true;
  } catch (error) {
    console.error('API response validation failed:', error);
    return false;
  }
};

/**
 * Validates and parses API response data with full type safety
 * @param data - API response data
 * @returns {object} Parsed and validated data or throws error
 */
export const parseApiResponse = (data: any) => {
  return DashboardDataSchema.parse(data);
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