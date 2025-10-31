export function isUpcomingByStart(task: { startDate?: string; progressPercent?: number }, windowDays?: number) {
  try {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    let endOfWindow: Date | null = null;
    if (windowDays && windowDays > 0) {
      endOfWindow = new Date(now);
      endOfWindow.setDate(endOfWindow.getDate() + windowDays);
      endOfWindow.setHours(23, 59, 59, 999);
    }

    const start = new Date(task.startDate as string);
    if (isNaN(start.getTime())) return false;

    const progress = task.progressPercent ?? 0;
    const afterToday = start >= startOfToday;
    const withinWindow = endOfWindow ? start <= endOfWindow : true;
    return progress < 100 && afterToday && withinWindow;
  } catch {
    return false;
  }
}

