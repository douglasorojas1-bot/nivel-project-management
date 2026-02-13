type UpcomingTaskLike = {
  startDate?: string | Date | null;
  targetDate?: string | Date | null;
  progressPercent?: number | null;
};

const parseDateValue = (value?: string | Date | null): Date | null => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export function isUpcomingByStart(
  task: UpcomingTaskLike,
  windowDays?: number,
  referenceDate?: Date,
) {
  try {
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    let endOfWindow: Date | null = null;
    if (windowDays && windowDays > 0) {
      endOfWindow = new Date(now);
      endOfWindow.setDate(endOfWindow.getDate() + windowDays);
      endOfWindow.setHours(23, 59, 59, 999);
    }

    const start = parseDateValue(task.startDate ?? task.targetDate);
    if (!start) return false;

    const progress = task.progressPercent ?? 0;
    const afterToday = start >= startOfToday;
    const withinWindow = endOfWindow ? start <= endOfWindow : true;
    return progress < 100 && afterToday && withinWindow;
  } catch {
    return false;
  }
}

type ScheduleTaskLike = {
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  targetDate?: string | Date | null;
  progressPercent?: number | null;
  status?: string | null;
  statusOverride?: string | null;
};

export function isUpcomingTask(
  task: ScheduleTaskLike,
  windowDays = 7,
  referenceDate?: Date,
) {
  try {
    const now = referenceDate ? new Date(referenceDate) : new Date();
    const end = parseDateValue(task.endDate ?? task.targetDate ?? task.startDate);
    if (!end) return false;

    const progress = task.progressPercent ?? 0;
    if (progress >= 100) return false;

    const windowEnd = new Date(now);
    windowEnd.setDate(windowEnd.getDate() + Math.max(0, windowDays));
    windowEnd.setHours(23, 59, 59, 999);

    return end >= now && end <= windowEnd;
  } catch {
    return false;
  }
}
