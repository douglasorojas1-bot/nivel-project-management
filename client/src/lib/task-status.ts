import { Task } from "@shared/schema";
import { devLog } from "./debug-cleaner";
import { toNumber } from "./utils";
import { FEATURE_FLAGS } from "@/lib/constants";

export type TaskStatus = 'complete' | 'at-risk' | 'active' | 'scheduled';

type StatusReadyTask = {
  status?: string | null;
  statusOverride?: string | null;
};

/**
 * Centralized task status classification based on PMI standards and industry best practices.
 * Implements the mandatory calendar-based overdue check followed by EVM variance analysis.
 * 
 * Priority Order:
 * 1. Calendar-based overdue check (takes precedence over all other calculations)
 * 2. Completion status
 * 3. EVM variance-based risk assessment
 * 4. Schedule-based activity status
 */
export function calculateTaskStatus(
  task: Task & { statusOverride?: string | null }, 
  currentDate: Date = new Date()
): TaskStatus {
  // Optional manual override: when enabled, respect persisted task.statusOverride app-wide
  if (FEATURE_FLAGS.ALLOW_STATUS_EDIT && typeof task.statusOverride === 'string') {
    switch (task.statusOverride as TaskStatus) {
      case 'complete':
      case 'active':
      case 'at-risk':
      case 'scheduled':
        return task.statusOverride as TaskStatus;
    }
  }
  const progress = task.progressPercent || 0;
  const endDate = new Date(task.endDate);
  const startDate = new Date(task.startDate);
  
  // PRIORITY 1: Calendar-based overdue check (PMI standard)
  // Any task past deadline with incomplete work = at-risk (regardless of other factors)
  if (currentDate > endDate && progress < 100) {
    const status = 'at-risk';
    if (task.name === 'Demolition') {
      // Debug removed for production
    }
    return status;
  }
  
  // PRIORITY 2: Completion status
  if (progress >= 100) {
    const status = 'complete';
    // Debug: Complete task status calculation
    if (task.name === 'Demolition') {
      // Debug removed for production
    }
    return status;
  }
  
  // PRIORITY 3: EVM variance-based risk assessment
  // Calculate expected progress based on time elapsed
  const totalDuration = endDate.getTime() - startDate.getTime();
  const elapsedTime = Math.max(0, currentDate.getTime() - startDate.getTime());
  const timeElapsed = totalDuration > 0 ? elapsedTime / totalDuration : 0;
  const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
  
  // Schedule variance analysis
  const scheduleVariance = progress - expectedProgress;
  
  // Budget variance analysis
  const estimatedCost = toNumber(task.estimatedCost);
  const actualCost = toNumber(task.actualCost);
  const budgetVariance = estimatedCost > 0 ? 
    ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
  
  // Risk assessment based on variance thresholds (industry standards)
  const isBehindSchedule = scheduleVariance < -15; // 15% tolerance
  const isOverBudget = budgetVariance > 20; // 20% tolerance
  
  devLog.debug(`📊 EVM ANALYSIS - ${task.name}:`, {
    expectedProgress: expectedProgress.toFixed(1),
    actualProgress: progress,
    scheduleVariance: scheduleVariance.toFixed(1),
    budgetVariance: budgetVariance.toFixed(1),
    isBehindSchedule,
    isOverBudget
  });
  
  if (isBehindSchedule || isOverBudget) {
    const status = 'at-risk';
    devLog.warn(`⚠️ VARIANCE RISK DETECTED - ${task.name}: Setting status to '${status}'`);
    if (task.name === 'Demolition') {
      // Debug removed for production
    }
    return status;
  }
  
  // PRIORITY 4: Schedule-based activity status
  if (currentDate >= startDate && progress > 0) {
    const status = 'active';
    // Debug: Active task status calculation
    if (task.name === 'Demolition') {
      // Debug removed for production
    }
    return status;
  }
  
  // Default: future tasks or tasks not yet started
  const status = 'scheduled';
  // Debug: Scheduled task status calculation
  if (task.name === 'Demolition') {
    // Debug removed for production
  }
  return status;
}

export function toStatusReadyTask<T extends StatusReadyTask>(
  task: T
): T & { statusOverride?: string } {
  const override = (task as any)?.statusOverride;
  if (!override || override === (task as any)?.status) {
    return task as T & { statusOverride?: string };
  }
  return { ...(task as any), status: override, statusOverride: override } as T & { statusOverride?: string };
}

export function getTaskStatus(
  task: Task & { statusOverride?: string | null },
  currentDate: Date = new Date()
): TaskStatus {
  return calculateTaskStatus(toStatusReadyTask(task), currentDate);
}

export function isOverdueTask(
  task: Task & { statusOverride?: string | null },
  currentDate: Date = new Date()
): boolean {
  const endDate = new Date(task.endDate);
  if (Number.isNaN(endDate.getTime())) return false;
  const status = getTaskStatus(task, currentDate);
  return endDate < currentDate && status !== 'complete';
}

export function isUpcomingTask(
  task: Task & { statusOverride?: string | null },
  windowDays = 7,
  currentDate: Date = new Date()
): boolean {
  const endDate = new Date(task.endDate ?? (task as any).targetDate ?? task.startDate);
  if (Number.isNaN(endDate.getTime())) return false;
  const status = getTaskStatus(task, currentDate);
  if (status === 'complete') return false;
  const windowEnd = new Date(currentDate);
  windowEnd.setDate(windowEnd.getDate() + Math.max(0, windowDays));
  return endDate >= currentDate && endDate <= windowEnd;
}

// Add final status logging
export function calculateTaskStatusWithLogging(task: Task, currentDate: Date = new Date()): TaskStatus {
  const status = calculateTaskStatus(task, currentDate);
  // Debug: Final status result
  return status;
}

/**
 * Calculate enhanced task metrics including status, risk scores, and variance analysis
 */
export function calculateEnhancedTaskMetrics(task: Task, currentDate: Date = new Date()) {
  const status = calculateTaskStatus(task, currentDate);
  const progress = task.progressPercent || 0;
  const endDate = new Date(task.endDate);
  const startDate = new Date(task.startDate);
  
  // Duration calculations
  const totalDuration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const daysRemaining = Math.ceil((endDate.getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24));
  
  // Variance calculations
  const timeElapsed = Math.max(0, currentDate.getTime() - startDate.getTime()) / 
    Math.max(1, endDate.getTime() - startDate.getTime());
  const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
  const scheduleVariance = progress - expectedProgress;
  
  // Budget calculations
  const estimatedCost = toNumber(task.estimatedCost);
  const actualCost = toNumber(task.actualCost);
  const budgetVariance = estimatedCost > 0 ? 
    ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
  
  // Risk score calculation (0-100 scale)
  let riskScore = 0;
  if (currentDate > endDate && progress < 100) riskScore += 40; // Overdue penalty
  if (scheduleVariance < -20) riskScore += 30;
  else if (scheduleVariance < -10) riskScore += 20;
  if (budgetVariance > 20) riskScore += 30;
  else if (budgetVariance > 10) riskScore += 20;
  riskScore = Math.min(100, riskScore);
  
  // Risk level classification
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (riskScore > 60) riskLevel = 'high';
  else if (riskScore > 30) riskLevel = 'medium';
  
  // Row color for grid display
  const rowColor = 
    status === 'complete' ? 'row-green' :
    status === 'at-risk' ? 'row-red' :
    status === 'active' ? 'row-blue' : 'row-gray';
  
  // Completion date estimation
  let completionDate = endDate;
  if (progress < 100 && progress > 0) {
    const daysElapsed = Math.max(1, (currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const progressRate = progress / daysElapsed;
    if (progressRate > 0) {
      const daysToComplete = (100 - progress) / progressRate;
      completionDate = new Date(currentDate.getTime() + daysToComplete * 24 * 60 * 60 * 1000);
    }
  }
  
  return {
    status,
    rowColor,
    duration: totalDuration,
    daysRemaining,
    scheduleVariance,
    budgetVariance,
    riskScore,
    riskLevel,
    completionDate,
    expectedProgress
  };
}

/**
 * Get status badge variant for UI components
 */
export function getStatusBadgeVariant(status: TaskStatus): string {
  switch (status) {
    case 'complete': return 'default';
    case 'at-risk': return 'destructive';
    case 'active': return 'secondary';
    case 'scheduled': return 'outline';
    default: return 'outline';
  }
}

/**
 * Get status color classes for styling
 */
export function getStatusColor(status: TaskStatus): string {
  switch (status) {
    case 'complete': return 'text-green-700 bg-green-50';
    case 'at-risk': return 'text-red-700 bg-red-50';
    case 'active': return 'text-blue-700 bg-blue-50';
    case 'scheduled': return 'text-gray-700 bg-gray-50';
    default: return 'text-gray-700 bg-gray-50';
  }
}

/**
 * Get human-readable status label for display
 */
export function getStatusLabel(status: TaskStatus): string {
  switch (status) {
    case 'complete': return 'Complete';
    case 'at-risk': return 'At Risk';
    case 'active': return 'In Progress';
    case 'scheduled': return 'Scheduled';
    default: return 'Unknown';
  }
}

/**
 * Get status description for tooltips and help text
 */
export function getStatusDescription(status: TaskStatus): string {
  switch (status) {
    case 'complete': return 'Activity is fully completed and meets all requirements';
    case 'at-risk': return 'Activity is behind schedule or over budget and needs attention';
    case 'active': return 'Activity is currently in progress';
    case 'scheduled': return 'Activity is planned but has not yet started';
    default: return 'Status unknown';
  }
}

/**
 * Enhanced task interface for views that need additional calculated properties
 */
export interface EnhancedTask extends Task {
  duration: number;
  daysRemaining: number;
  budgetVariance: number;
  scheduleVariance: number;
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  completionDate: Date;
  expectedProgress: number;
  dynamicStatus: TaskStatus;
}

/**
 * Build enhanced task data with calculated metrics for display in views
 */
export function buildEnhancedTask(task: Task, currentDate: Date = new Date()): EnhancedTask {
  const startDate = new Date(task.startDate);
  const endDate = new Date(task.endDate);
  const progress = task.progressPercent || 0;
  const estimatedCost = toNumber(task.estimatedCost);
  const actualCost = toNumber(task.actualCost);

  // Duration calculation
  const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  // Days remaining calculation
  const daysRemaining = progress >= 100 ? 0 : Math.ceil((endDate.getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24));

  // Budget variance calculation
  const budgetVariance = estimatedCost > 0 ?
    ((actualCost - estimatedCost) / estimatedCost * 100) : 0;

  // Schedule variance calculation
  const daysTotal = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const daysElapsed = Math.ceil((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const expectedProgress = Math.min(100, Math.max(0, (daysElapsed / daysTotal) * 100));
  const scheduleVariance = progress - expectedProgress;

  // Dynamic status calculation (centralized)
  const dynamicStatus: TaskStatus = getTaskStatus(task, currentDate);

  // Risk score calculation
  let riskScore = 0;
  if (currentDate > endDate && progress < 100) riskScore += 40; // Overdue
  if (scheduleVariance < -20) riskScore += 30;
  else if (scheduleVariance < -10) riskScore += 20;
  if (budgetVariance > 20) riskScore += 30;
  else if (budgetVariance > 10) riskScore += 20;
  riskScore = Math.min(100, riskScore);

  // Risk level calculation
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (riskScore > 60) riskLevel = 'high';
  else if (riskScore > 30) riskLevel = 'medium';

  // Completion date estimation
  let completionDate = endDate;
  if (progress < 100 && progress > 0) {
    const daysElapsedCalc = Math.max(1, (currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const progressRate = progress / daysElapsedCalc;
    if (progressRate > 0) {
      const daysToComplete = (100 - progress) / progressRate;
      completionDate = new Date(currentDate.getTime() + daysToComplete * 24 * 60 * 60 * 1000);
    }
  }

  return {
    ...task,
    duration,
    daysRemaining,
    budgetVariance,
    scheduleVariance,
    riskScore,
    riskLevel,
    completionDate,
    expectedProgress,
    dynamicStatus
  };
}

/**
 * Analytics interface for task summary data
 */
export interface TaskAnalytics {
  totalTasks: number;
  completedTasks: number;
  atRiskTasks: number;
  overdueTasks: number;
  upcomingTasks?: number;
  totalEstimated: number;
  totalActual: number;
  avgProgress: number;
  budgetVariance: number;
  totalBudget?: string;
}

/**
 * Compute analytics from task data
 */
export function computeTaskAnalytics(tasks: Task[], currentDate: Date = new Date()): TaskAnalytics {
  if (!tasks || tasks.length === 0) {
    return {
      totalTasks: 0,
      completedTasks: 0,
      atRiskTasks: 0,
      overdueTasks: 0,
      totalEstimated: 0,
      totalActual: 0,
      avgProgress: 0,
      budgetVariance: 0
    };
  }
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => (t.progressPercent || 0) >= 100).length;
  const atRiskTasks = tasks.filter(t => getTaskStatus(t, currentDate) === 'at-risk').length;
  const overdueTasks = tasks.filter(t => isOverdueTask(t, currentDate)).length;

  const totalEstimated = tasks.reduce((sum, t) => sum + toNumber(t.estimatedCost), 0);
  const totalActual = tasks.reduce((sum, t) => sum + toNumber(t.actualCost), 0);
  const avgProgress = totalTasks > 0 ? tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / totalTasks : 0;
  const budgetVariance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;

  return {
    totalTasks,
    completedTasks,
    atRiskTasks,
    overdueTasks,
    totalEstimated,
    totalActual,
    avgProgress,
    budgetVariance
  };
}
