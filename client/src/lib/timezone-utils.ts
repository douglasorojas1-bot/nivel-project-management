
/**
 * Timezone-safe utility functions for EVM calculations
 */

export const getCurrentUtcDate = (): Date => {
  // High Priority Fix: Full UTC in EVM - use Date.UTC for true UTC consistency
  const now = new Date();
  return new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds()
  ));
};

export const parseTaskDateToUtc = (dateString: string | null | undefined): Date => {
  // Medium Priority Fix: Enhanced timezone parsing to handle edge cases
  
  // Handle null/undefined dates
  if (!dateString) {
    return new Date(); // Return current date as fallback
  }
  
  const parsedDate = new Date(dateString);
  
  // If the date string ends with 'Z', it's already UTC
  if (dateString.endsWith('Z')) {
    return parsedDate;
  }
  
  // If date string includes timezone offset (e.g., +00:00, -05:00), let Date handle it
  if (dateString.includes('+') || dateString.match(/-\d{2}:\d{2}$/)) {
    return parsedDate;
  }
  
  // Otherwise, treat it as local time and convert to UTC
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