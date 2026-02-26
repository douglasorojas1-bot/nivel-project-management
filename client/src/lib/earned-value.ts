import { Task } from "@shared/schema";
import { getCurrentUtcDate, parseTaskDateToUtc } from './timezone-utils';
import {
  computeCostPerformanceIndex,
  computeSchedulePerformanceIndex,
  type CostPerformanceState,
  type SchedulePerformanceState,
} from "./earned-value-performance";

export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  schedulePerformanceState: SchedulePerformanceState;
  schedulePerformanceIndexRaw: number | null;
  costPerformanceIndex: number;
  costPerformanceState: CostPerformanceState;
  costPerformanceIndexRaw: number | null;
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
    percentComplete: MetricTrend;
  };
}

const MONEY_SCALE = 100;

// Helper function to safely parse currency values to integer cents.
function safeParseMoneyToCents(value: string | undefined | null, defaultValue: number = 0): number {
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  if (isNaN(parsed)) {
    if (import.meta.env.DEV) {
      console.warn(`Invalid number: ${value}`);
    }
    return defaultValue;
  }
  return Math.round(parsed * MONEY_SCALE);
}

function centsToDollars(cents: number): number {
  return cents / MONEY_SCALE;
}

// STEP 1: Pure Calculation Functions - Single Source of Truth
export function calculatePlannedValue(tasks: Task[], fixedDate?: Date): number {
  // Use fixed UTC date for consistency across multiple calculations and timezones
  const currentDate = fixedDate || getCurrentUtcDate();
  let plannedValueCents = 0;
  
  tasks.forEach(task => {
    const estimatedCostCents = safeParseMoneyToCents(task.estimatedCost);
    
    // Skip tasks with missing dates
    if (!task.startDate || !task.endDate) {
      if (import.meta.env.DEV) {
        console.warn(`Task ${task.id} is missing start or end date`);
      }
      return; // Skip this task
    }
    
    const startDate = task.startDate instanceof Date ? task.startDate : parseTaskDateToUtc(task.startDate);
    const endDate = task.endDate instanceof Date ? task.endDate : parseTaskDateToUtc(task.endDate);
    
    // Validate dates
    if (endDate < startDate) {
      if (import.meta.env.DEV) {
        console.warn(`Task ${task.id} has end date before start date`);
      }
      return; // Skip this task
    }
    
    // Calculate time-based progress (how much time has elapsed)
    let timeProgress = 0;
    
    if (currentDate < startDate) {
      // Task hasn't started yet
      timeProgress = 0;
    } else if (currentDate > endDate) {
      // Task should be complete based on schedule
      timeProgress = 1;
    } else {
      // Task is in progress - calculate time elapsed
      const totalDuration = endDate.getTime() - startDate.getTime();
      const elapsedTime = currentDate.getTime() - startDate.getTime();
      timeProgress = totalDuration > 0 ? elapsedTime / totalDuration : 0;
    }
    
    // ANSI/EIA-748 STANDARD: PV must be time-based only (not completion-based)
    // "PV remains tied to original baseline schedule - not actual completion dates"
    
    // DEBUG: Log individual task PV calculations  
    if (import.meta.env.DEV) {
      console.log(`📋 PV Task Debug: ${task.name}`);
      console.log(`  Estimated Cost: $${centsToDollars(estimatedCostCents)}`);
      console.log(`  Time Progress: ${(timeProgress * 100).toFixed(1)}%`);
      console.log(`  Task PV: $${centsToDollars(Math.round(estimatedCostCents * timeProgress))}`);
    }
    
    // PV = Sum of (Task's Estimated Cost × Time Progress ONLY)
    const taskPVCents = Math.round(estimatedCostCents * timeProgress);
    plannedValueCents += taskPVCents;
    

  });
  

  return centsToDollars(plannedValueCents);
}

export function calculateEarnedValue(tasks: Task[]): number {
  let earnedValueCents = 0;
  
  tasks.forEach(task => {
    const estimatedCostCents = safeParseMoneyToCents(task.estimatedCost);
    const progress = (task.progressPercent ?? 0) / 100; // Convert to decimal
    
    // EV = Sum of (Task's Estimated Cost × Task's Progress as Decimal)
    const taskEVCents = Math.round(estimatedCostCents * progress);
    earnedValueCents += taskEVCents;
  });
  
  return centsToDollars(earnedValueCents);
}

export function calculateActualCost(tasks: Task[]): number {
  let actualCostCents = 0;
  
  tasks.forEach(task => {
    const taskActualCostCents = safeParseMoneyToCents(task.actualCost);
    actualCostCents += taskActualCostCents;
    

  });
  

  return centsToDollars(actualCostCents);
}

export function calculateWorkProgress(tasks: Task[]): number {
  if (tasks.length === 0) return 0;
  
  // Calculate weighted average based on task cost
  let totalWeightedProgress = 0;
  let totalWeightCents = 0;
  
  tasks.forEach(task => {
    const estimatedCostCents = safeParseMoneyToCents(task.estimatedCost);
    const progress = task.progressPercent ?? 0;
    
    totalWeightedProgress += progress * estimatedCostCents;
    totalWeightCents += estimatedCostCents;
  });
  
  const workProgress = totalWeightCents > 0 ? totalWeightedProgress / totalWeightCents : 0;
  return Math.round(workProgress * 100) / 100;
}

// NEW: Calculate timeline progress (% of baseline schedule elapsed)
export function calculateTimelineProgress(tasks: Task[], fixedDate?: Date): number {
  if (tasks.length === 0) return 0;
  
  const currentDate = fixedDate || getCurrentUtcDate();
  
  // Find project start and end dates with timezone-safe parsing
  // Filter out tasks with missing dates
  const tasksWithDates = tasks.filter(t => t.startDate && t.endDate);
  
  if (tasksWithDates.length === 0) {
    return 0; // No valid tasks to calculate from
  }
  
  const projectStart = new Date(Math.min(...tasksWithDates.map(t => {
    const date = t.startDate instanceof Date ? t.startDate : parseTaskDateToUtc(t.startDate);
    return date.getTime();
  })));
  const projectEnd = new Date(Math.max(...tasksWithDates.map(t => {
    const date = t.endDate instanceof Date ? t.endDate : parseTaskDateToUtc(t.endDate);
    return date.getTime();
  })));
  
  // Calculate timeline progress: (today - start) ÷ (finish - start) × 100
  const totalDuration = projectEnd.getTime() - projectStart.getTime();
  const elapsedDuration = currentDate.getTime() - projectStart.getTime();
  
  if (totalDuration <= 0) return 0;
  if (currentDate < projectStart) return 0;
  if (currentDate > projectEnd) return 100;
  
  const timelineProgress = (elapsedDuration / totalDuration) * 100;
  return Math.max(0, Math.min(100, Math.round(timelineProgress * 100) / 100));
}

// STEP 2: Complete metrics calculation using pure functions
export function calculateCompleteEarnedValueMetrics(tasks: Task[], totalProjectBudget?: number): EarnedValueMetrics {
  // Use fixed date for consistency across all calculations (timezone-safe)
  const fixedDate = getCurrentUtcDate();
  const plannedValue = Math.max(calculatePlannedValue(tasks, fixedDate), 0);
  const earnedValue = Math.max(calculateEarnedValue(tasks), 0);
  const actualCost = Math.max(calculateActualCost(tasks), 0);

  const scheduleVariance = earnedValue - plannedValue;
  const costVariance = earnedValue - actualCost;
  
  // Calculate performance indices using shared logic (server/client parity).
  const scheduleResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
  const costResult = computeCostPerformanceIndex(earnedValue, actualCost);
  const schedulePerformanceIndex = scheduleResult.index;
  const costPerformanceIndex = costResult.index;

  // DEBUG: Log EVM calculations for verification
  if (import.meta.env.DEV) {
    console.log('🔍 EVM Calculation Debug:');
    console.log('  PV (Planned Value):', plannedValue);
    console.log('  EV (Earned Value):', earnedValue);
    console.log('  AC (Actual Cost):', actualCost);
    console.log('  SV (Schedule Variance):', scheduleVariance, '= EV - PV =', earnedValue, '-', plannedValue);
    console.log('  CV (Cost Variance):', costVariance, '= EV - AC =', earnedValue, '-', actualCost);
    console.log('  SPI (Schedule Performance Index):', schedulePerformanceIndex, '= EV/PV =', earnedValue + '/' + plannedValue);
    console.log('  CPI (Cost Performance Index):', costPerformanceIndex, '= EV/AC =', earnedValue + '/' + actualCost);
  }

  return {
    plannedValue: Math.round(plannedValue * 100) / 100,
    earnedValue: Math.round(earnedValue * 100) / 100,
    actualCost: Math.round(actualCost * 100) / 100,
    // PRECISION POLICY: SV/CV rounded to whole dollars for display parity with
    // the server.  Raw float values are computed above (lines 215-216).  If
    // audit-grade cent-level variances are needed, return the unrounded values
    // here and push formatting to the presentation layer.
    scheduleVariance: Math.round(scheduleVariance),
    costVariance: Math.round(costVariance),
    schedulePerformanceIndex: Math.round(schedulePerformanceIndex * 1000) / 1000,
    schedulePerformanceState: scheduleResult.state,
    schedulePerformanceIndexRaw: scheduleResult.rawIndex,
    costPerformanceIndex: Math.round(costPerformanceIndex * 1000) / 1000,
    costPerformanceState: costResult.state,
    costPerformanceIndexRaw: costResult.rawIndex,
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
  percentComplete: number;
}

const STORAGE_VERSION = 'v2';
const STORAGE_KEY = `earnedValueHistory_${STORAGE_VERSION}`;

function getStoredMetrics(): StoredMetrics[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const parsed = JSON.parse(stored);
    // Handle migration from overallProgress to percentComplete
    return parsed.map((item: any) => ({
      projectId: item.projectId,
      timestamp: item.timestamp,
      spi: item.spi,
      cpi: item.cpi,
      percentComplete: item.percentComplete ?? item.overallProgress ?? 0
    }));
  } catch {
    // Clear corrupted data
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function storeMetrics(metrics: StoredMetrics) {
  try {
    const stored = getStoredMetrics();
    stored.push(metrics);
    
    // Keep only last 10 entries per project
    const filtered = stored.slice(-10);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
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

export function calculateEarnedValueWithTrends(tasks: Task[], projectId: number = 1, projectBudget: number = 0): EarnedValueMetricsWithTrends {
  const metrics = calculateCompleteEarnedValueMetrics(tasks);
  
  // Calculate industry-standard Percent Complete using actual project budget
  const percentComplete = projectBudget > 0 ? (metrics.earnedValue / projectBudget) * 100 : 0;
  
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
    
  const percentCompleteTrend = lastMetrics ? 
    calculateTrend(percentComplete, lastMetrics.percentComplete) :
    { value: percentComplete, change: 0, trend: 'stable' as const, changePercent: 0 };
  
  // Store current metrics for future trend calculation
  storeMetrics({
    projectId,
    timestamp: Date.now(),
    spi: metrics.schedulePerformanceIndex,
    cpi: metrics.costPerformanceIndex,
    percentComplete
  });
  
  return {
    ...metrics,
    trends: {
      spi: spiTrend,
      cpi: cpiTrend,
      percentComplete: percentCompleteTrend
    }
  };
}