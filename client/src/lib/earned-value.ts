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

  // Validate and clean task data
  const validTasks = tasks.filter(task => {
    const estimatedCost = parseFloat(task.estimatedCost ?? '0');
    const actualCost = parseFloat(task.actualCost ?? '0');
    const progress = task.progressPercent ?? 0;
    
    // Check for valid data
    return !isNaN(estimatedCost) && 
           !isNaN(actualCost) && 
           typeof progress === 'number' && 
           progress >= 0 && 
           progress <= 100 &&
           estimatedCost >= 0 &&
           actualCost >= 0;
  });

  validTasks.forEach(task => {
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
    const estimatedCost = parseFloat(task.estimatedCost ?? '0');
    const taskActualCost = parseFloat(task.actualCost ?? '0');
    const progress = (task.progressPercent ?? 0) / 100;

    // Validate dates
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      console.warn(`Invalid dates for task: ${task.name}`);
      return;
    }

    // Calculate Planned Value (PV) - what should have been spent by now
    if (currentDate >= endDate) {
      // Task should be complete
      plannedValue += estimatedCost;
    } else if (currentDate >= startDate) {
      // Task is in progress - calculate based on time elapsed
      const totalDuration = endDate.getTime() - startDate.getTime();
      const elapsedDuration = currentDate.getTime() - startDate.getTime();
      
      // Ensure we don't have negative durations
      if (totalDuration > 0) {
        const timeProgress = Math.min(Math.max(elapsedDuration / totalDuration, 0), 1);
        plannedValue += estimatedCost * timeProgress;
      }
    }
    // If current date is before start date, no planned value yet

    // Calculate Earned Value (EV) - value of work actually completed
    earnedValue += estimatedCost * progress;

    // Calculate Actual Cost (AC) - what has actually been spent
    actualCost += taskActualCost;
  });

  // Ensure we don't have negative values
  plannedValue = Math.max(plannedValue, 0);
  earnedValue = Math.max(earnedValue, 0);
  actualCost = Math.max(actualCost, 0);

  const scheduleVariance = earnedValue - plannedValue;
  const costVariance = earnedValue - actualCost;
  
  // Calculate performance indices with safer division
  const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : (earnedValue > 0 ? 1 : 0);
  const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : (earnedValue > 0 ? 1 : 0);

  return {
    plannedValue: Math.round(plannedValue * 100) / 100,
    earnedValue: Math.round(earnedValue * 100) / 100,
    actualCost: Math.round(actualCost * 100) / 100,
    scheduleVariance: Math.round(scheduleVariance * 100) / 100,
    costVariance: Math.round(costVariance * 100) / 100,
    schedulePerformanceIndex: Math.round(schedulePerformanceIndex * 1000) / 1000,
    costPerformanceIndex: Math.round(costPerformanceIndex * 1000) / 1000,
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
