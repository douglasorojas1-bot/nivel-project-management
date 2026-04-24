import { Task } from "@shared/schema";
import { getCurrentUtcDate, parseTaskDateToUtc } from './timezone-utils';
import { calculatePlannedProgress } from "../../../shared/calendar-utils";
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

function safeParseMoneyToCents(value: string | number | undefined | null, defaultValue: number = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value * MONEY_SCALE) : defaultValue;
  }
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

function resolveBudgetScale(tasks: Task[], totalProjectBudget?: number): number {
  const taskBudgetCents = tasks.reduce(
    (sum, task) => sum + safeParseMoneyToCents(task.estimatedCost),
    0,
  );
  const explicitBudgetCents = safeParseMoneyToCents(totalProjectBudget);
  if (taskBudgetCents > 0 && explicitBudgetCents > 0) {
    return explicitBudgetCents / taskBudgetCents;
  }
  return 1;
}

function scaledEstimatedCostCents(task: Task, budgetScale: number): number {
  return Math.round(safeParseMoneyToCents(task.estimatedCost) * budgetScale);
}

export function calculatePlannedValue(tasks: Task[], fixedDate?: Date, totalProjectBudget?: number): number {
  const currentDate = fixedDate || getCurrentUtcDate();
  const budgetScale = resolveBudgetScale(tasks, totalProjectBudget);
  let plannedValueCents = 0;

  tasks.forEach(task => {
    const estimatedCostCents = scaledEstimatedCostCents(task, budgetScale);

    if (!task.startDate || !task.endDate) {
      if (import.meta.env.DEV) {
        console.warn(`Task ${task.id} is missing start or end date`);
      }
      return;
    }

    const startDate = task.startDate instanceof Date ? task.startDate : parseTaskDateToUtc(task.startDate);
    const endDate = task.endDate instanceof Date ? task.endDate : parseTaskDateToUtc(task.endDate);

    if (endDate < startDate) {
      if (import.meta.env.DEV) {
        console.warn(`Task ${task.id} has end date before start date`);
      }
      return;
    }

    const timeProgress = calculatePlannedProgress(
      startDate,
      endDate,
      currentDate,
      "business",
    );

    if (import.meta.env.DEV) {
      console.log(`📋 PV Task Debug: ${task.name}`);
      console.log(`  Estimated Cost: $${centsToDollars(estimatedCostCents)}`);
      console.log(`  Business-Day Time Progress: ${(timeProgress * 100).toFixed(1)}%`);
      console.log(`  Task PV: $${centsToDollars(Math.round(estimatedCostCents * timeProgress))}`);
    }

    plannedValueCents += Math.round(estimatedCostCents * timeProgress);
  });

  return centsToDollars(plannedValueCents);
}

export function calculateEarnedValue(tasks: Task[], totalProjectBudget?: number): number {
  const budgetScale = resolveBudgetScale(tasks, totalProjectBudget);
  let earnedValueCents = 0;

  tasks.forEach(task => {
    const estimatedCostCents = scaledEstimatedCostCents(task, budgetScale);
    const progress = (task.progressPercent ?? 0) / 100;
    earnedValueCents += Math.round(estimatedCostCents * progress);
  });

  return centsToDollars(earnedValueCents);
}

export function calculateActualCost(tasks: Task[]): number {
  let actualCostCents = 0;

  tasks.forEach(task => {
    actualCostCents += safeParseMoneyToCents(task.actualCost);
  });

  return centsToDollars(actualCostCents);
}

export function calculateWorkProgress(tasks: Task[]): number {
  if (tasks.length === 0) return 0;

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

export function calculateTimelineProgress(tasks: Task[], fixedDate?: Date): number {
  if (tasks.length === 0) return 0;

  const currentDate = fixedDate || getCurrentUtcDate();
  const tasksWithDates = tasks.filter(t => t.startDate && t.endDate);

  if (tasksWithDates.length === 0) {
    return 0;
  }

  const projectStart = new Date(Math.min(...tasksWithDates.map(t => {
    const date = t.startDate instanceof Date ? t.startDate : parseTaskDateToUtc(t.startDate);
    return date.getTime();
  })));
  const projectEnd = new Date(Math.max(...tasksWithDates.map(t => {
    const date = t.endDate instanceof Date ? t.endDate : parseTaskDateToUtc(t.endDate);
    return date.getTime();
  })));

  return Math.max(0, Math.min(100, Math.round(
    calculatePlannedProgress(projectStart, projectEnd, currentDate, "business") * 10000,
  ) / 100));
}

export function calculateCompleteEarnedValueMetrics(tasks: Task[], totalProjectBudget?: number): EarnedValueMetrics {
  const fixedDate = getCurrentUtcDate();
  const plannedValue = Math.max(calculatePlannedValue(tasks, fixedDate, totalProjectBudget), 0);
  const earnedValue = Math.max(calculateEarnedValue(tasks, totalProjectBudget), 0);
  const actualCost = Math.max(calculateActualCost(tasks), 0);

  const scheduleVariance = earnedValue - plannedValue;
  const costVariance = earnedValue - actualCost;

  const scheduleResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
  const costResult = computeCostPerformanceIndex(earnedValue, actualCost);
  const schedulePerformanceIndex = scheduleResult.index;
  const costPerformanceIndex = costResult.index;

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
    return parsed.map((item: any) => ({
      projectId: item.projectId,
      timestamp: item.timestamp,
      spi: item.spi,
      cpi: item.cpi,
      percentComplete: item.percentComplete ?? item.overallProgress ?? 0,
    }));
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }
}

function storeMetrics(metrics: StoredMetrics) {
  try {
    const stored = getStoredMetrics();
    stored.push(metrics);
    const filtered = stored.slice(-10);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage errors.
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
    changePercent: Math.round(changePercent * 100) / 100,
  };
}

export function calculateEarnedValueWithTrends(tasks: Task[], projectId: number = 1, projectBudget: number = 0): EarnedValueMetricsWithTrends {
  const metrics = calculateCompleteEarnedValueMetrics(tasks, projectBudget);
  const percentComplete = projectBudget > 0 ? (metrics.earnedValue / projectBudget) * 100 : 0;

  const storedMetrics = getStoredMetrics().filter(m => m.projectId === projectId);
  const lastMetrics = storedMetrics[storedMetrics.length - 1];

  const spiTrend = lastMetrics
    ? calculateTrend(metrics.schedulePerformanceIndex, lastMetrics.spi)
    : { value: metrics.schedulePerformanceIndex, change: 0, trend: 'stable' as const, changePercent: 0 };

  const cpiTrend = lastMetrics
    ? calculateTrend(metrics.costPerformanceIndex, lastMetrics.cpi)
    : { value: metrics.costPerformanceIndex, change: 0, trend: 'stable' as const, changePercent: 0 };

  const percentCompleteTrend = lastMetrics
    ? calculateTrend(percentComplete, lastMetrics.percentComplete)
    : { value: percentComplete, change: 0, trend: 'stable' as const, changePercent: 0 };

  storeMetrics({
    projectId,
    timestamp: Date.now(),
    spi: metrics.schedulePerformanceIndex,
    cpi: metrics.costPerformanceIndex,
    percentComplete,
  });

  return {
    ...metrics,
    trends: {
      spi: spiTrend,
      cpi: cpiTrend,
      percentComplete: percentCompleteTrend,
    },
  };
}
