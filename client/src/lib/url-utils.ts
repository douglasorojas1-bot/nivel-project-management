/**
 * URL validation and parsing utilities
 */

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates HTTP request parameters
 * @param method - HTTP method
 * @param url - Request URL
 * @param data - Request data
 * @returns {ValidationResult} Validation result
 */
export const validateRequest = (method: string, url: string, data?: any): ValidationResult => {
  const errors: string[] = [];
  
  // Validate method
  const validMethods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
  if (!validMethods.includes(method.toUpperCase())) {
    errors.push(`Invalid HTTP method: ${method}`);
  }
  
  // Validate URL
  if (!url || typeof url !== 'string') {
    errors.push('URL is required and must be a string');
  } else if (url.includes('..') || url.includes('<script>')) {
    errors.push('URL contains potentially dangerous characters');
  }
  
  // Validate data for mutation methods
  if (['POST', 'PUT', 'PATCH'].includes(method.toUpperCase()) && data) {
    if (typeof data !== 'object') {
      errors.push('Request data must be an object');
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Validates HTTP response
 * @param response - HTTP response object
 * @returns {ValidationResult} Validation result
 */
export const validateResponse = (response: Response): ValidationResult => {
  const errors: string[] = [];
  
  if (!response) {
    errors.push('Response is required');
    return { isValid: false, errors };
  }
  
  // Check response status
  if (response.status < 200 || response.status >= 500) {
    errors.push(`HTTP error status: ${response.status}`);
  }
  
  // Check content type for JSON responses
  const contentType = response.headers.get('content-type');
  if (contentType && !contentType.includes('application/json')) {
    // This is a warning, not an error
    console.warn(`Unexpected content type: ${contentType}`);
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Extracts task ID from URL with robust validation
 * @param url - URL string
 * @returns {number | null} Task ID or null if not found
 */
export const extractTaskIdFromUrl = (url: string): number | null => {
  try {
    // More robust regex that handles query params and trailing slashes
    const taskIdMatch = url.match(/\/tasks\/(\d+)(?:\/|$|\?)/);
    if (!taskIdMatch) return null;
    
    const taskId = parseInt(taskIdMatch[1], 10);
    return isNaN(taskId) ? null : taskId;
  } catch (error) {
    console.warn('Failed to extract task ID from URL:', url, error);
    return null;
  }
};

/**
 * URL patterns for validation
 */
export const URL_PATTERNS = {
  TASK_PATCH: /\/tasks\/\d+/,
  PROJECT_GET: /\/projects\/\d+/,
  TASKS_GET: /\/tasks/,
  PROGRESS_POST: /\/progress/
} as const;

/**
 * Validates URL against pattern
 * @param url - URL to validate
 * @param pattern - RegExp pattern to match
 * @returns {boolean} Whether URL matches pattern
 */
export const validateUrlPattern = (url: string, pattern: RegExp): boolean => {
  return pattern.test(url);
};

/**
 * Builds URL with query parameters
 * @param baseUrl - Base URL
 * @param params - Query parameters
 * @returns {string} Complete URL with query string
 */
export const buildUrlWithParams = (baseUrl: string, params: Record<string, any>): string => {
  const url = new URL(baseUrl, window.location.origin);
  
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });
  
  return url.toString();
};