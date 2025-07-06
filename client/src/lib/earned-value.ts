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

export function calculateEarnedValue(tasks: Task[]): number {
  console.log('🔢 Calculating Earned Value from tasks:', tasks.map(t => ({name: t.name, progress: t.progressPercent, cost: t.estimatedCost})));
  
  let earnedValue = 0;
  
  tasks.forEach(task => {
    const estimatedCost = parseFloat(task.estimatedCost ?? '0');
    const progress = (task.progressPercent ?? 0) / 100; // Convert to decimal
    
    // EV = Sum of (Task's Estimated Cost × Task's Progress as Decimal)
    const taskEV = estimatedCost * progress;
    earnedValue += taskEV;
    
    console.log(`📊 Task: ${task.name}, Cost: ${estimatedCost}, Progress: ${progress}, EV: ${taskEV}`);
  });
  
  console.log('🎯 Total Earned Value:', earnedValue);
  return Math.round(earnedValue * 100) / 100;
}

export function calculateActualCost(tasks: Task[]): number {
  console.log('🔢 Calculating Actual Cost from tasks:', tasks.map(t => ({name: t.name, actualCost: t.actualCost})));
  
  let actualCost = 0;
  
  tasks.forEach(task => {
    const taskActualCost = parseFloat(task.actualCost ?? '0');
    actualCost += taskActualCost;
    
    console.log(`📊 Task: ${task.name}, Actual Cost: ${taskActualCost}`);
  });
  
  console.log('🎯 Total Actual Cost:', actualCost);
  return Math.round(actualCost * 100) / 100;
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

// STEP 2: Complete metrics calculation using pure functions
export function calculateCompleteEarnedValueMetrics(tasks: Task[]): EarnedValueMetrics {
  // Use pure calculation functions for consistency
  const plannedValue = Math.max(calculatePlannedValue(tasks), 0);
  const earnedValue = Math.max(calculateEarnedValue(tasks), 0);
  const actualCost = Math.max(calculateActualCost(tasks), 0);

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
    costPerformanceIndex: Math.round(costPerformanceIndex * 1000) / 1000
  };
}

export function getProjectStatus(spi: number, cpi: number): 'on-track' | 'at-risk' | 'critical' {
  if (spi >= 0.9 && cpi >= 0.9) return 'on-track';
  if (spi >= 0.8 && cpi >= 0.8) return 'at-risk';
  return 'critical';
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'on-track': return 'text-green-600';
    case 'at-risk': return 'text-yellow-600';
    case 'critical': return 'text-red-600';
    default: return 'text-gray-600';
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

interface StoredMetrics {
  projectId: number;
  timestamp: number;
  spi: number;
  cpi: number;
  overallProgress: number;
}

function getStoredMetrics(): StoredMetrics[] {
  try {
    const stored = localStorage.getItem('earnedValueHistory');
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function storeMetrics(metrics: StoredMetrics) {
  try {
    const stored = getStoredMetrics();
    stored.push(metrics);
    
    // Keep only last 10 entries per project
    const filtered = stored.slice(-10);
    localStorage.setItem('earnedValueHistory', JSON.stringify(filtered));
  } catch {
    // Ignore storage errors
  }
}

function calculateTrend(current: number, previous: number): MetricTrend {
  const change = current - previous;
  const changePercent = previous !== 0 ? (change / previous) * 100 : 0;
  const trend = Math.abs(changePercent) < 1 ? 'stable' : change > 0 ? 'up' : 'down';
  
  return {
    value: current,
    change: Math.round(change * 100) / 100,
    trend,
    changePercent: Math.round(changePercent * 100) / 100
  };
}

export function calculateEarnedValueWithTrends(tasks: Task[], projectId: number = 1): EarnedValueMetricsWithTrends {
  const metrics = calculateCompleteEarnedValueMetrics(tasks);
  
  // Calculate overall progress
  const totalBudget = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0);
  const overallProgress = totalBudget > 0 ? (metrics.earnedValue / totalBudget) * 100 : 0;
  
  // Get historical data for trends
  const storedMetrics = getStoredMetrics().filter(m => m.projectId === projectId);
  const lastMetrics = storedMetrics[storedMetrics.length - 1];
  
  // Calculate trends
  const spiTrend = lastMetrics ? 
    calculateTrend(metrics.schedulePerformanceIndex, lastMetrics.spi) :
    { value: metrics.schedulePerformanceIndex, change: 0, trend: 'stable' as const, changePercent: 0 };
    
  const cpiTrend = lastMetrics ? 
    calculateTrend(metrics.costPerformanceIndex, lastMetrics.cpi) :
    { value: metrics.costPerformanceIndex, change: 0, trend: 'stable' as const, changePercent: 0 };
    
  const overallProgressTrend = lastMetrics ? 
    calculateTrend(overallProgress, lastMetrics.overallProgress) :
    { value: overallProgress, change: 0, trend: 'stable' as const, changePercent: 0 };
  
  // Store current metrics for future trend calculation
  storeMetrics({
    projectId,
    timestamp: Date.now(),
    spi: metrics.schedulePerformanceIndex,
    cpi: metrics.costPerformanceIndex,
    overallProgress
  });
  
  return {
    ...metrics,
    trends: {
      spi: spiTrend,
      cpi: cpiTrend,
      overallProgress: overallProgressTrend
    }
  };
}