import { format, parseISO, isValid, isBefore, isAfter, differenceInDays, addDays } from 'date-fns';
import { utcToZonedTime, zonedTimeToUtc } from 'date-fns-tz';

/**
 * Converts a date to UTC timezone
 * @param date - Date to convert
 * @returns {Date} UTC date
 */
export const toUTC = (date: Date): Date => {
  return zonedTimeToUtc(date, 'UTC');
};

/**
 * Converts a UTC date to local timezone
 * @param date - UTC date
 * @returns {Date} Local date
 */
export const fromUTC = (date: Date): Date => {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return utcToZonedTime(date, timezone);
};

/**
 * Safely parses a date string to Date object
 * @param dateString - Date string to parse
 * @returns {Date | null} Parsed date or null if invalid
 */
export const safeParseDateString = (dateString: string): Date | null => {
  if (!dateString) return null;
  
  try {
    const parsed = parseISO(dateString);
    return isValid(parsed) ? parsed : null;
  } catch (error) {
    console.warn('Failed to parse date string:', dateString, error);
    return null;
  }
};

/**
 * Validates that a date range is valid (end date is after start date) using UTC
 * @param startDate - Start date
 * @param endDate - End date
 * @returns {boolean} Whether the date range is valid
 */
export const validateDateRange = (startDate: Date | string, endDate: Date | string): boolean => {
  try {
    const start = typeof startDate === 'string' ? safeParseDateString(startDate) : startDate;
    const end = typeof endDate === 'string' ? safeParseDateString(endDate) : endDate;
    
    if (!start || !end) return false;
    
    // Convert to UTC for consistent comparison
    const startUTC = toUTC(start);
    const endUTC = toUTC(end);
    
    return !isAfter(startUTC, endUTC);
  } catch (error) {
    console.warn('Date range validation failed:', error);
    return false;
  }
};

/**
 * Formats a date for display
 * @param date - Date to format
 * @param formatStr - Format string (default: 'MMM d, yyyy')
 * @returns {string} Formatted date string
 */
export const formatDateForDisplay = (date: Date | string, formatStr: string = 'MMM d, yyyy'): string => {
  try {
    const dateObj = typeof date === 'string' ? safeParseDateString(date) : date;
    if (!dateObj) return '';
    
    return format(dateObj, formatStr);
  } catch (error) {
    console.warn('Date formatting failed:', error);
    return '';
  }
};

/**
 * Calculates the duration between two dates in days
 * @param startDate - Start date
 * @param endDate - End date
 * @returns {number} Duration in days
 */
export const calculateDurationInDays = (startDate: Date | string, endDate: Date | string): number => {
  try {
    const start = typeof startDate === 'string' ? safeParseDateString(startDate) : startDate;
    const end = typeof endDate === 'string' ? safeParseDateString(endDate) : endDate;
    
    if (!start || !end) return 0;
    
    return differenceInDays(end, start);
  } catch (error) {
    console.warn('Duration calculation failed:', error);
    return 0;
  }
};

/**
 * Calculates the percentage of time elapsed for a task using UTC
 * @param startDate - Task start date
 * @param endDate - Task end date
 * @param currentDate - Current date (default: now)
 * @returns {number} Percentage of time elapsed (0-100)
 */
export const calculateTimeElapsedPercentage = (
  startDate: Date | string,
  endDate: Date | string,
  currentDate: Date = new Date()
): number => {
  try {
    const start = typeof startDate === 'string' ? safeParseDateString(startDate) : startDate;
    const end = typeof endDate === 'string' ? safeParseDateString(endDate) : endDate;
    
    if (!start || !end) return 0;
    
    // Convert all dates to UTC for consistent comparison
    const startUTC = toUTC(start);
    const endUTC = toUTC(end);
    const currentUTC = toUTC(currentDate);
    
    // If task hasn't started yet
    if (isBefore(currentUTC, startUTC)) return 0;
    
    // If task is complete
    if (isAfter(currentUTC, endUTC)) return 100;
    
    // Calculate percentage
    const totalDuration = differenceInDays(endUTC, startUTC);
    const elapsedDuration = differenceInDays(currentUTC, startUTC);
    
    return Math.min(100, Math.max(0, (elapsedDuration / totalDuration) * 100));
  } catch (error) {
    console.warn('Time elapsed percentage calculation failed:', error);
    return 0;
  }
};

/**
 * Checks if a date is today
 * @param date - Date to check
 * @returns {boolean} Whether the date is today
 */
export const isToday = (date: Date | string): boolean => {
  try {
    const dateObj = typeof date === 'string' ? safeParseDateString(date) : date;
    if (!dateObj) return false;
    
    const today = new Date();
    return format(dateObj, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd');
  } catch (error) {
    console.warn('Date comparison failed:', error);
    return false;
  }
};

/**
 * Adds days to a date
 * @param date - Base date
 * @param days - Number of days to add
 * @returns {Date} New date with added days
 */
export const addDaysToDate = (date: Date | string, days: number): Date => {
  try {
    const dateObj = typeof date === 'string' ? safeParseDateString(date) : date;
    if (!dateObj) return new Date();
    
    return addDays(dateObj, days);
  } catch (error) {
    console.warn('Add days failed:', error);
    return new Date();
  }
};