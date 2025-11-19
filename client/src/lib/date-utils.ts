/**
 * Date utilities for consistent date handling across the application
 */

/**
 * Validates if end date is after or equal to start date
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
 * Converts date to UTC string for consistent storage
 * @param date - Date to convert
 * @returns {string} UTC date string
 */
export const toUTCString = (date: Date): string => {
  return date.toISOString();
};

/**
 * Parses date string safely
 * @param dateString - Date string to parse
 * @returns {Date | null} Parsed date or null if invalid
 */
export const safeParseDate = (dateString: string): Date | null => {
  try {
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? null : date;
  } catch (error) {
    return null;
  }
};

/**
 * Formats date for display
 * @param date - Date to format (Date object or string)
 * @param format - Format type ('short' | 'long' | 'iso')
 * @returns {string} Formatted date string
 */
export const formatDate = (date: Date | string, format: 'short' | 'long' | 'iso' = 'short'): string => {
  if (!date) return 'N/A';
  
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    // Check if the date is valid
    if (isNaN(dateObj.getTime())) {
      return 'Invalid Date';
    }
    
    switch (format) {
      case 'short':
        return dateObj.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC'
        });
      case 'long':
        return dateObj.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          timeZone: 'UTC'
        });
      case 'iso':
        return dateObj.toISOString().split('T')[0];
      default:
        return dateObj.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC'
        });
    }
  } catch (error) {
    console.warn('Date formatting error:', error);
    return 'Invalid Date';
  }
};

/**
 * Formats date and time for display
 * @param date - Date to format (Date object or string)
 * @param format - Format type ('short' | 'long' | 'full')
 * @returns {string} Formatted date and time string
 */
export const formatDateTime = (date: Date | string, format: 'short' | 'long' | 'full' = 'short'): string => {
  if (!date) return 'N/A';
  
  try {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    
    // Check if the date is valid
    if (isNaN(dateObj.getTime())) {
      return 'Invalid Date';
    }
    
    switch (format) {
      case 'short':
        return dateObj.toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      case 'long':
        return dateObj.toLocaleString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        });
      case 'full':
        return dateObj.toLocaleString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          weekday: 'long',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
          timeZoneName: 'short'
        });
      default:
        return dateObj.toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
    }
  } catch (error) {
    console.warn('Date/time formatting error:', error);
    return 'Invalid Date';
  }
};

/**
 * Formats date range for display
 * @param startDate - Start date string
 * @param endDate - End date string
 * @returns {string} Formatted date range string
 */
export const formatDateRange = (startDate: string, endDate: string): string => {
  const start = safeParseDate(startDate);
  const end = safeParseDate(endDate);
  
  if (!start || !end) return 'Invalid date range';
  
  return `${formatDate(start)} - ${formatDate(end)}`;
};

/**
 * Gets days remaining from current date to target date
 * @param targetDate - Target date string
 * @returns {number} Days remaining (negative if past due)
 */
export const getDaysRemaining = (targetDate: string): number => {
  const target = safeParseDate(targetDate);
  if (!target) return 0;
  
  const today = new Date();
  const timeDiff = target.getTime() - today.getTime();
  return Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
};

/**
 * Gets month abbreviation from date
 * @param date - Date string or Date object
 * @returns {string} Month abbreviation (e.g., 'Jan', 'Feb')
 */
export const getMonthAbbreviation = (date: string | Date): string => {
  const dateObj = typeof date === 'string' ? safeParseDate(date) : date;
  if (!dateObj) return '';
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[dateObj.getMonth()];
};

/**
 * Parses date string to UTC Date object
 * @param dateString - Date string to parse
 * @returns {Date | null} UTC Date object or null if invalid
 */
export const parseToUTC = (dateString: string): Date | null => {
  const date = safeParseDate(dateString);
  if (!date) return null;
  
  return new Date(date.getTime() + (date.getTimezoneOffset() * 60000));
};