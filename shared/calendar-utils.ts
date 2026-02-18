export type CalendarMode = "calendar" | "business";

export type NonWorkingDatesInput = ReadonlySet<string> | string[] | null | undefined;

const WEEKEND_DAYS = new Set([0, 6]);
const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function normalizeNonWorkingDates(
  nonWorkingDates?: NonWorkingDatesInput,
): ReadonlySet<string> | undefined {
  if (!nonWorkingDates) return undefined;
  if (nonWorkingDates instanceof Set) return nonWorkingDates;
  return new Set(nonWorkingDates);
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isWeekendDay(date: Date): boolean {
  return WEEKEND_DAYS.has(date.getDay());
}

export function isNonWorkingDay(
  date: Date,
  nonWorkingDates?: NonWorkingDatesInput,
): boolean {
  const normalized = normalizeNonWorkingDates(nonWorkingDates);
  if (isWeekendDay(date)) return true;
  if (!normalized?.size) return false;
  return normalized.has(formatDateKey(date));
}

export function addCalendarDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function addWorkingDays(
  date: Date,
  days: number,
  nonWorkingDates?: NonWorkingDatesInput,
): Date {
  const cursor = new Date(date);
  if (days === 0) return cursor;

  const direction = days > 0 ? 1 : -1;
  let remaining = Math.abs(days);

  while (remaining > 0) {
    cursor.setDate(cursor.getDate() + direction);
    if (!isNonWorkingDay(cursor, nonWorkingDates)) {
      remaining -= 1;
    }
  }

  return cursor;
}

// Counts working days over (start, end], matching existing scenario semantics.
export function countWorkingDaysBetween(
  start: Date,
  end: Date,
  nonWorkingDates?: NonWorkingDatesInput,
): number {
  if (end <= start) return 0;

  const cursor = new Date(start);
  let count = 0;
  while (cursor < end) {
    cursor.setDate(cursor.getDate() + 1);
    if (!isNonWorkingDay(cursor, nonWorkingDates)) {
      count += 1;
    }
  }
  return count;
}

export function countCalendarDaysBetween(start: Date, end: Date): number {
  return Math.max(0, Math.ceil((end.getTime() - start.getTime()) / MS_PER_DAY));
}

export function countCalendarDayOffset(start: Date, end: Date): number {
  return Math.ceil((end.getTime() - start.getTime()) / MS_PER_DAY);
}

export function countWorkingDayOffset(
  start: Date,
  end: Date,
  nonWorkingDates?: NonWorkingDatesInput,
): number {
  if (end >= start) {
    return countWorkingDaysBetween(start, end, nonWorkingDates);
  }
  return -countWorkingDaysBetween(end, start, nonWorkingDates);
}

export function calculatePlannedProgress(
  startDate: Date,
  endDate: Date,
  referenceDate: Date,
  mode: CalendarMode = "calendar",
  nonWorkingDates?: NonWorkingDatesInput,
): number {
  if (endDate <= startDate) {
    return referenceDate >= endDate ? 1 : 0;
  }

  if (referenceDate <= startDate) return 0;
  if (referenceDate >= endDate) return 1;

  if (mode === "business") {
    const totalBusinessDays = countWorkingDaysBetween(
      startDate,
      endDate,
      nonWorkingDates,
    );
    if (totalBusinessDays <= 0) return 0;

    const elapsedBusinessDays = countWorkingDaysBetween(
      startDate,
      addCalendarDays(referenceDate, -1),
      nonWorkingDates,
    );
    return Math.max(0, Math.min(1, elapsedBusinessDays / totalBusinessDays));
  }

  const totalDuration = endDate.getTime() - startDate.getTime();
  const elapsedTime = referenceDate.getTime() - startDate.getTime();
  if (totalDuration <= 0) return 0;
  return Math.max(0, Math.min(1, elapsedTime / totalDuration));
}
