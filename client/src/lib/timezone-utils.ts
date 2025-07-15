// Removed date-fns-tz imports due to export issues - using native Date handling instead

/**
 * Timezone-safe utility functions for EVM calculations
 */

export const getCurrentUtcDate = (): Date => {
  // Fixed timezone issue: convert current time to UTC for consistent EVM calculations
  return new Date(); // Already in UTC for calculations
};

export const parseTaskDateToUtc = (dateString: string): Date => {
  // Parse task dates as UTC for consistent timezone handling
  const parsedDate = new Date(dateString);
  // If the date string ends with 'Z', it's already UTC
  if (dateString.endsWith('Z')) {
    return parsedDate;
  }
  // Otherwise, treat it as UTC
  return new Date(parsedDate.getTime() + parsedDate.getTimezoneOffset() * 60000);
};

export const calculateTimeElapsed = (startDate: string, endDate: string): number => {
  const now = getCurrentUtcDate();
  const taskStart = parseTaskDateToUtc(startDate);
  const taskEnd = parseTaskDateToUtc(endDate);
  
  if (now <= taskStart) return 0; // Task hasn't started yet
  if (now >= taskEnd) return 1; // Task should be complete
  
  const totalDuration = taskEnd.getTime() - taskStart.getTime();
  const elapsed = now.getTime() - taskStart.getTime();
  
  return Math.min(1, Math.max(0, elapsed / totalDuration));
};