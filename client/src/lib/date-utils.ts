import { parseISO, format } from 'date-fns';
import { toZonedTime, fromZonedTime } from 'date-fns-tz';

/**
 * Parse a date string to UTC, handling timezone conversion
 * @param dateString - ISO date string or date string with timezone
 * @returns Date object in UTC
 */
export function parseToUTC(dateString: string): Date {
  try {
    // If it's already an ISO string with timezone info, parse directly
    if (dateString.includes('T') || dateString.includes('Z')) {
      return parseISO(dateString);
    }
    
    // Otherwise, assume it's a local date and convert to UTC
    const date = parseISO(dateString);
    return fromZonedTime(date, Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch (error) {
    console.error('Error parsing date to UTC:', error);
    // Fallback to regular date parsing
    return new Date(dateString);
  }
}

/**
 * Format a UTC date to local timezone for display
 * @param date - Date object in UTC
 * @param formatStr - date-fns format string
 * @returns Formatted date string in local timezone
 */
export function formatLocalDate(date: Date, formatStr: string = 'MMM dd, yyyy'): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zonedDate = toZonedTime(date, timeZone);
  return format(zonedDate, formatStr);
}

/**
 * Validate date format
 * @param dateString - Date string to validate
 * @returns true if valid ISO date format
 */
export function isValidISODate(dateString: string): boolean {
  try {
    const date = parseISO(dateString);
    return date instanceof Date && !isNaN(date.getTime());
  } catch {
    return false;
  }
}

/**
 * Ensure dates are in correct order
 * @param startDate - Start date
 * @param endDate - End date
 * @returns true if start date is before or equal to end date
 */
export function validateDateRange(startDate: Date | string, endDate: Date | string): boolean {
  const start = typeof startDate === 'string' ? parseToUTC(startDate) : startDate;
  const end = typeof endDate === 'string' ? parseToUTC(endDate) : endDate;
  return start <= end;
}

/**
 * Format a date range for display
 * @param startDate - Start date
 * @param endDate - End date
 * @returns Formatted date range string
 */
export function formatDateRange(startDate: Date | string, endDate: Date | string): string {
  const start = typeof startDate === 'string' ? parseToUTC(startDate) : startDate;
  const end = typeof endDate === 'string' ? parseToUTC(endDate) : endDate;
  
  const formatStr = 'MMM dd, yyyy';
  const startFormatted = formatLocalDate(start, formatStr);
  const endFormatted = formatLocalDate(end, formatStr);
  
  return `${startFormatted} - ${endFormatted}`;
}

/**
 * Get the number of days remaining from today to a given date
 * @param endDate - End date to calculate days remaining
 * @returns Number of days remaining (negative if past)
 */
export function getDaysRemaining(endDate: Date | string): number {
  const end = typeof endDate === 'string' ? parseToUTC(endDate) : endDate;
  const today = new Date();
  const diffTime = end.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

/**
 * Format a date for display
 * @param date - Date to format
 * @param formatStr - date-fns format string
 * @returns Formatted date string
 */
export function formatDate(date: Date | string, formatStr: string = 'MMM dd, yyyy'): string {
  const dateObj = typeof date === 'string' ? parseToUTC(date) : date;
  return formatLocalDate(dateObj, formatStr);
}

/**
 * Get month abbreviation from a date
 * @param date - Date to get month from
 * @returns Three-letter month abbreviation
 */
export function getMonthAbbreviation(date: Date | string): string {
  const dateObj = typeof date === 'string' ? parseToUTC(date) : date;
  return formatLocalDate(dateObj, 'MMM');
}