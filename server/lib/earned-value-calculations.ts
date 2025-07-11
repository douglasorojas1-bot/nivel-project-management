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

export function calculateEarnedValueMetrics(tasks: any[]): EarnedValueMetrics {
  if (!tasks || tasks.length === 0) {
    return {
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      scheduleVariance: 0,
      costVariance: 0,
      schedulePerformanceIndex: 1.0, // PMI/AACE compliant neutral fallback
      costPerformanceIndex: 1.0,     // PMI/AACE compliant neutral fallback
    };
  }

  const currentDate = new Date();
  let plannedValue = 0;
  let earnedValue = 0;
  let actualCost = 0;

  tasks.forEach((task: any) => {
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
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
  };
}