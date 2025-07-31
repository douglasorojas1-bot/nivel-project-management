import { Task } from "@shared/schema";

export type TaskStatus = 'complete' | 'at-risk' | 'active' | 'scheduled';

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
  task: Task, 
  currentDate: Date = new Date()
): TaskStatus {
  const progress = task.progressPercent || 0;
  const endDate = new Date(task.endDate);
  const startDate = new Date(task.startDate);
  
  // DEBUG: Comprehensive logging for status calculation
  console.log(`🔥 CENTRALIZED STATUS DEBUG - ${task.name}:`, {
    taskId: task.id,
    taskName: task.name,
    currentDate: currentDate.toISOString(),
    endDate: endDate.toISOString(),
    startDate: startDate.toISOString(),
    progress: progress,
    isOverdue: currentDate > endDate,
    isIncomplete: progress < 100,
    overdueAndIncomplete: currentDate > endDate && progress < 100
  });
  
  // PRIORITY 1: Calendar-based overdue check (PMI standard)
  // Any task past deadline with incomplete work = at-risk (regardless of other factors)
  const isOverdueCheck = currentDate > endDate;
  const isIncompleteCheck = progress < 100;
  const shouldBeAtRisk = isOverdueCheck && isIncompleteCheck;
  
  console.log(`🔍 OVERDUE CHECK - ${task.name}:`, {
    currentTime: currentDate.getTime(),
    endTime: endDate.getTime(),
    isOverdueCheck,
    progress,
    isIncompleteCheck,
    shouldBeAtRisk
  });
  
  if (shouldBeAtRisk) {
    console.log(`🚨 OVERDUE TASK DETECTED - ${task.name}: Setting status to 'at-risk'`);
    return 'at-risk';
  }
  
  // PRIORITY 2: Completion status
  if (progress >= 100) {
    console.log(`✅ COMPLETE TASK - ${task.name}: Setting status to 'complete'`);
    return 'complete';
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
  const estimatedCost = parseFloat(task.estimatedCost?.toString() || '0') || 0;
  const actualCost = parseFloat(task.actualCost?.toString() || '0') || 0;
  const budgetVariance = estimatedCost > 0 ? 
    ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
  
  // Risk assessment based on variance thresholds (industry standards)
  const isBehindSchedule = scheduleVariance < -15; // 15% tolerance
  const isOverBudget = budgetVariance > 20; // 20% tolerance
  
  console.log(`📊 EVM ANALYSIS - ${task.name}:`, {
    expectedProgress: expectedProgress.toFixed(1),
    actualProgress: progress,
    scheduleVariance: scheduleVariance.toFixed(1),
    budgetVariance: budgetVariance.toFixed(1),
    isBehindSchedule,
    isOverBudget
  });
  
  if (isBehindSchedule || isOverBudget) {
    console.log(`⚠️ VARIANCE RISK DETECTED - ${task.name}: Setting status to 'at-risk'`);
    return 'at-risk';
  }
  
  // PRIORITY 4: Schedule-based activity status
  if (currentDate >= startDate && progress > 0) {
    console.log(`🔄 ACTIVE TASK - ${task.name}: Setting status to 'active'`);
    return 'active';
  }
  
  // Default: future tasks or tasks not yet started
  console.log(`⏰ SCHEDULED TASK - ${task.name}: Setting status to 'scheduled'`);
  return 'scheduled';
}

// Add final status logging
export function calculateTaskStatusWithLogging(task: Task, currentDate: Date = new Date()): TaskStatus {
  const status = calculateTaskStatus(task, currentDate);
  console.log(`✨ FINAL STATUS RESULT - ${task.name}: ${status}`);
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
  const estimatedCost = parseFloat(task.estimatedCost?.toString() || '0') || 0;
  const actualCost = parseFloat(task.actualCost?.toString() || '0') || 0;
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