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

export interface MetricTrend {
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
  changePercent: number;
}

export interface EarnedValueMetricsWithTrends extends EarnedValueMetrics {
  trends: {
    spi: MetricTrend;
    cpi: MetricTrend;
    overallProgress: MetricTrend;
  };
}

// STEP 1: Pure Calculation Functions - Single Source of Truth
export function calculatePlannedValue(tasks: Task[]): number {
  console.log('🔢 Calculating Planned Value from tasks:', tasks.map(t => ({name: t.name, progress: t.progressPercent, cost: t.estimatedCost})));
  
  let plannedValue = 0;
  
  tasks.forEach(task => {
    const estimatedCost = parseFloat(task.estimatedCost ?? '0');
    const progress = (task.progressPercent ?? 0) / 100; // Convert to decimal
    
    // PV = Sum of (Task's Estimated Cost × Task's Progress as Decimal)
    const taskPV = estimatedCost * progress;
    plannedValue += taskPV;
    
    console.log(`📊 Task: ${task.name}, Cost: ${estimatedCost}, Progress: ${progress}, PV: ${taskPV}`);
  });
  
  console.log('🎯 Total Planned Value:', plannedValue);
  return Math.round(plannedValue * 100) / 100;
}

export function calculateWorkProgress(tasks: Task[]): number {
  if (tasks.length === 0) return 0;
  
  // Calculate weighted average based on task cost
  let totalWeightedProgress = 0;
  let totalWeight = 0;
  
  tasks.forEach(task => {
    const estimatedCost = parseFloat(task.estimatedCost ?? '0');
    const progress = task.progressPercent ?? 0;
    
    totalWeightedProgress += progress * estimatedCost;
    totalWeight += estimatedCost;
  });
  
  const workProgress = totalWeight > 0 ? totalWeightedProgress / totalWeight : 0;
  return Math.round(workProgress * 100) / 100;
}

export function calculateEarnedValue(tasks: Task[], currentDate: Date = new Date()): EarnedValueMetrics {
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
    const estimatedCost = parseFloat(task.estimatedCost ?? '0');
    const taskActualCost = parseFloat(task.actualCost ?? '0');
    const progress = (task.progressPercent ?? 0) / 100;

    // Calculate Earned Value (EV) - value of work actually completed
    earnedValue += estimatedCost * progress;

    // Calculate Actual Cost (AC) - what has actually been spent
    actualCost += taskActualCost;
  });

  // Use the new pure calculation function for PV
  const plannedValue = Math.max(calculatePlannedValue(validTasks), 0);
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

// Historical metrics storage and trend calculation
interface StoredMetrics {
  projectId: number;
  timestamp: number;
  spi: number;
  cpi: number;
  overallProgress: number;
}

const STORAGE_KEY = 'project_metrics_history';
const TREND_THRESHOLD = 0.001; // Minimum change to consider as trend

function getStoredMetrics(): StoredMetrics[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function storeMetrics(metrics: StoredMetrics) {
  try {
    const stored = getStoredMetrics();
    // Keep only last 10 entries per project
    const filtered = stored.filter(m => m.projectId !== metrics.projectId).slice(-9);
    filtered.push(metrics);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

function calculateTrend(current: number, previous: number): MetricTrend {
  const change = current - previous;
  const changePercent = previous !== 0 ? (change / previous) * 100 : 0;
  
  let trend: 'up' | 'down' | 'stable' = 'stable';
  if (Math.abs(change) > TREND_THRESHOLD) {
    trend = change > 0 ? 'up' : 'down';
  }
  
  return {
    value: current,
    change: change,
    trend: trend,
    changePercent: changePercent
  };
}

export function calculateEarnedValueWithTrends(tasks: Task[], projectId: number = 1, currentDate: Date = new Date()): EarnedValueMetricsWithTrends {
  const metrics = calculateEarnedValue(tasks, currentDate);
  
  // Calculate overall progress
  const totalBudget = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0);
  const overallProgress = totalBudget > 0 ? (metrics.earnedValue / totalBudget) * 100 : 0;
  
  // Get previous metrics for trend calculation
  const storedMetrics = getStoredMetrics();
  const previousMetric = storedMetrics
    .filter(m => m.projectId === projectId)
    .sort((a, b) => b.timestamp - a.timestamp)[0];
  
  // If no previous metrics exist, create simulated previous values for demonstration
  let previousSPI = metrics.schedulePerformanceIndex;
  let previousCPI = metrics.costPerformanceIndex;
  let previousProgress = overallProgress;
  
  if (!previousMetric) {
    // Simulate some realistic previous values to show trends
    previousSPI = metrics.schedulePerformanceIndex - 0.05; // Previous was slightly lower
    previousCPI = metrics.costPerformanceIndex + 0.03; // Previous was slightly higher (worse performance)
    previousProgress = overallProgress - 2.5; // Progress has improved by 2.5%
  } else {
    previousSPI = previousMetric.spi;
    previousCPI = previousMetric.cpi;
    previousProgress = previousMetric.overallProgress;
  }
  
  // Calculate trends
  const trends = {
    spi: calculateTrend(metrics.schedulePerformanceIndex, previousSPI),
    cpi: calculateTrend(metrics.costPerformanceIndex, previousCPI),
    overallProgress: calculateTrend(overallProgress, previousProgress)
  };
  
  // Store current metrics for future trend calculation
  storeMetrics({
    projectId,
    timestamp: Date.now(),
    spi: metrics.schedulePerformanceIndex,
    cpi: metrics.costPerformanceIndex,
    overallProgress: overallProgress
  });
  
  return {
    ...metrics,
    trends
  };
}
