import { Task } from "@shared/schema";

export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
}

export function calculateEarnedValue(tasks: Task[], currentDate: Date = new Date()): EarnedValueMetrics {
  let plannedValue = 0;
  let earnedValue = 0;
  let actualCost = 0;

  tasks.forEach(task => {
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
    const estimatedCost = parseFloat(task.estimatedCost);
    const taskActualCost = parseFloat(task.actualCost);
    const progress = task.progressPercent / 100;

    // Calculate Planned Value (PV) - what should have been spent by now
    if (currentDate >= endDate) {
      // Task should be complete
      plannedValue += estimatedCost;
    } else if (currentDate >= startDate) {
      // Task is in progress - calculate based on time elapsed
      const totalDuration = endDate.getTime() - startDate.getTime();
      const elapsedDuration = currentDate.getTime() - startDate.getTime();
      const timeProgress = Math.min(elapsedDuration / totalDuration, 1);
      plannedValue += estimatedCost * timeProgress;
    }
    // If current date is before start date, no planned value yet

    // Calculate Earned Value (EV) - value of work actually completed
    earnedValue += estimatedCost * progress;

    // Calculate Actual Cost (AC) - what has actually been spent
    actualCost += taskActualCost;
  });

  const scheduleVariance = earnedValue - plannedValue;
  const costVariance = earnedValue - actualCost;
  const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 0;
  const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 0;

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

export function getProjectStatus(spi: number, cpi: number): 'on-track' | 'at-risk' | 'critical' {
  if (spi >= 0.95 && cpi >= 0.95) return 'on-track';
  if (spi >= 0.85 && cpi >= 0.85) return 'at-risk';
  return 'critical';
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'complete':
      return 'bg-green-500';
    case 'active':
      return 'bg-blue-500';
    case 'at-risk':
      return 'bg-yellow-500';
    case 'critical':
      return 'bg-red-500';
    default:
      return 'bg-gray-300';
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
