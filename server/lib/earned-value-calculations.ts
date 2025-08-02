// Server-side centralized EVM calculations
// Single source of truth for all Earned Value Management calculations

export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
}

export function calculateEarnedValueMetrics(tasks: any[]): any {
  if (!tasks || tasks.length === 0) {
    return {
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      scheduleVariance: 0,
      costVariance: 0,
      schedulePerformanceIndex: 1.0, // PMI/AACE compliant neutral fallback
      costPerformanceIndex: 1.0,     // PMI/AACE compliant neutral fallback
      // Additional properties for baseline compatibility
      spi: 1.0,
      cpi: 1.0,
      sv: 0,
      cv: 0,
      progress: 0
    };
  }

  // Timezone Fix: Use UTC dates for consistent calculations
  const currentDate = new Date(Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
    new Date().getUTCHours(),
    new Date().getUTCMinutes(),
    new Date().getUTCSeconds()
  ));
  let plannedValue = 0;
  let earnedValue = 0;
  let actualCost = 0;

  const parseTaskDateToUtc = (dateString: string): Date => {
    const date = new Date(dateString);
    return new Date(Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    ));
  };

  tasks.forEach((task: any) => {
    const startDate = parseTaskDateToUtc(task.startDate);
    const endDate = parseTaskDateToUtc(task.endDate);
    const estimatedCost = parseFloat(task.estimatedCost || "0");
    const taskActualCost = parseFloat(task.actualCost || "0");
    const progress = (task.progressPercent || 0) / 100;

    // CORRECT PV CALCULATION: Task-by-task based on individual schedules
    const taskDuration = endDate.getTime() - startDate.getTime();
    if (currentDate >= endDate) {
      // Task was scheduled to be finished by now
      plannedValue += estimatedCost;
    } else if (currentDate > startDate && taskDuration > 0) {
      // Task is in progress, calculate planned progress based on time elapsed
      const elapsedTaskTime = currentDate.getTime() - startDate.getTime();
      const scheduledProgress = elapsedTaskTime / taskDuration;
      plannedValue += estimatedCost * scheduledProgress;
    }
    // If task is scheduled for the future (currentDate < startDate), PV contribution is 0

    // Calculate Earned Value (EV)
    earnedValue += estimatedCost * progress;

    // Calculate Actual Cost (AC)
    actualCost += taskActualCost;
  });

  const scheduleVariance = earnedValue - plannedValue;
  const costVariance = earnedValue - actualCost;
  
  // Industry-standard fallback values (PMI/AACE compliant)
  const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 1.0;
  const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 1.0;

  return {
    plannedValue,
    earnedValue,
    actualCost,
    scheduleVariance,
    costVariance,
    schedulePerformanceIndex,
    costPerformanceIndex,
    // Add shorthand properties for baseline compatibility
    spi: schedulePerformanceIndex,
    cpi: costPerformanceIndex,
    sv: scheduleVariance,
    cv: costVariance,
    // Use industry-standard EVM calculation: EV / Total Project Budget (dynamic calculation)
    progress: (() => {
      if (tasks.length === 0) return 0;
      const totalBudget = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0);
      return totalBudget > 0 ? (earnedValue / totalBudget) * 100 : 0;
    })()
  };
}