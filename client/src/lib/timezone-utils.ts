import { utcToZonedTime, toZonedTime, fromZonedTime } from 'date-fns-tz';

/**
 * Timezone-safe utility functions for EVM calculations
 */

export const getCurrentUtcDate = (): Date => {
  return fromZonedTime(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
};

export const parseTaskDateToUtc = (dateString: string): Date => {
  const parsedDate = new Date(dateString);
  return fromZonedTime(parsedDate, 'UTC');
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