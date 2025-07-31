/**
 * DYNAMIC BEHAVIOR ENGINE
 * 
 * Intelligent system that makes all project components adaptive and responsive
 * to real-time project performance and user behavior patterns.
 */

import { Task } from '@shared/schema';

export interface DynamicThresholds {
  // Adaptive risk thresholds based on project performance
  criticalRisk: number;
  highRisk: number;
  mediumRisk: number;
  
  // Performance-based alert sensitivity
  scheduleAlertThreshold: number;
  budgetAlertThreshold: number;
  
  // Intelligent refresh intervals
  criticalDataRefreshMs: number;
  normalDataRefreshMs: number;
}

export interface ProjectPerformanceContext {
  spi: number;
  cpi: number;
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
  projectPhase: 'planning' | 'execution' | 'closeout';
  recentChanges: number; // Number of changes in last 24h
}

/**
 * Calculates adaptive thresholds based on current project performance
 */
export function calculateAdaptiveThresholds(context: ProjectPerformanceContext): DynamicThresholds {
  const { spi, cpi, riskLevel, projectPhase, recentChanges } = context;
  
  // Base thresholds
  let criticalRisk = 30;
  let highRisk = 20;
  let mediumRisk = 15;
  let scheduleAlertThreshold = 0.9;
  let budgetAlertThreshold = 0.9;
  
  // Adaptive adjustments based on project performance
  if (spi < 0.8 || cpi < 0.8) {
    // Project in trouble - tighten thresholds for early warning
    criticalRisk = 20;
    highRisk = 15;
    mediumRisk = 10;
    scheduleAlertThreshold = 0.95;
    budgetAlertThreshold = 0.95;
  } else if (spi > 1.1 && cpi > 1.0) {
    // Project performing well - relax thresholds slightly
    criticalRisk = 40;
    highRisk = 25;
    mediumRisk = 20;
    scheduleAlertThreshold = 0.85;
    budgetAlertThreshold = 0.85;
  }
  
  // Project phase adjustments
  if (projectPhase === 'planning') {
    // Planning phase - focus on schedule risks
    scheduleAlertThreshold += 0.05;
  } else if (projectPhase === 'closeout') {
    // Closeout phase - focus on budget control
    budgetAlertThreshold += 0.05;
  }
  
  // Activity-based refresh intervals
  const baseCriticalRefresh = 30000; // 30 seconds
  const baseNormalRefresh = 120000; // 2 minutes
  
  // High activity = faster refresh
  const activityMultiplier = Math.max(0.5, Math.min(2.0, 1 - (recentChanges / 50)));
  
  return {
    criticalRisk,
    highRisk,
    mediumRisk,
    scheduleAlertThreshold,
    budgetAlertThreshold,
    criticalDataRefreshMs: baseCriticalRefresh * activityMultiplier,
    normalDataRefreshMs: baseNormalRefresh * activityMultiplier,
  };
}

/**
 * Determines project context for adaptive behavior
 */
export function analyzeProjectContext(
  tasks: Task[], 
  spi: number, 
  cpi: number
): ProjectPerformanceContext {
  // Calculate risk level
  let riskLevel: 'critical' | 'high' | 'medium' | 'low' = 'low';
  if (spi < 0.7 || cpi < 0.7) riskLevel = 'critical';
  else if (spi < 0.8 || cpi < 0.8) riskLevel = 'high';
  else if (spi < 0.9 || cpi < 0.9) riskLevel = 'medium';
  
  // Determine project phase based on task completion
  const completedTasks = tasks.filter(t => t.status === 'complete').length;
  const completionRatio = completedTasks / Math.max(tasks.length, 1);
  
  let projectPhase: 'planning' | 'execution' | 'closeout' = 'execution';
  if (completionRatio < 0.1) projectPhase = 'planning';
  else if (completionRatio > 0.8) projectPhase = 'closeout';
  
  // Calculate recent activity (simulated - in real app would track actual changes)
  const recentChanges = Math.floor(Math.random() * 20) + (riskLevel === 'critical' ? 15 : 5);
  
  return {
    spi,
    cpi,
    riskLevel,
    projectPhase,
    recentChanges,
  };
}

/**
 * Intelligent status classification based on dynamic thresholds
 */
export function calculateDynamicTaskStatus(
  task: Task, 
  thresholds: DynamicThresholds
): 'critical' | 'at-risk' | 'on-track' | 'ahead' {
  const startDate = new Date(task.startDate);
  const endDate = new Date(task.endDate);
  const now = new Date();
  
  // Calculate expected progress
  const totalDuration = endDate.getTime() - startDate.getTime();
  const elapsedDuration = Math.max(0, now.getTime() - startDate.getTime());
  const timeElapsed = Math.min(1, elapsedDuration / totalDuration);
  const expectedProgress = timeElapsed * 100;
  
  // Calculate progress variance
  const taskProgress = task.progressPercent || 0;
  const progressVariance = taskProgress - expectedProgress;
  const variancePercent = Math.abs(progressVariance);
  
  // Dynamic classification
  if (variancePercent > thresholds.criticalRisk) return 'critical';
  if (variancePercent > thresholds.highRisk) return 'at-risk';
  if (progressVariance > 5) return 'ahead';
  return 'on-track';
}

/**
 * Intelligent color scheme based on project context
 */
export function getDynamicColorScheme(context: ProjectPerformanceContext) {
  const base = {
    primary: '#001F3F', // Navy theme
    success: '#10B981',
    warning: '#F59E0B',
    error: '#EF4444',
  };
  
  // Adjust intensity based on risk level
  switch (context.riskLevel) {
    case 'critical':
      return {
        ...base,
        warning: '#DC2626', // More intense warnings
        error: '#B91C1C',
      };
    case 'high':
      return {
        ...base,
        warning: '#D97706',
      };
    default:
      return base;
  }
}

/**
 * Calculates optimal refresh strategy
 */
export function getOptimalRefreshStrategy(
  context: ProjectPerformanceContext,
  lastUpdate: Date,
  userActivity: boolean
): {
  shouldRefresh: boolean;
  nextRefreshIn: number;
  priority: 'critical' | 'normal' | 'background';
} {
  const thresholds = calculateAdaptiveThresholds(context);
  const timeSinceUpdate = Date.now() - lastUpdate.getTime();
  
  // Critical projects need faster updates
  const refreshInterval = context.riskLevel === 'critical' 
    ? thresholds.criticalDataRefreshMs 
    : thresholds.normalDataRefreshMs;
  
  // User activity increases refresh priority
  const priority = userActivity && context.riskLevel === 'critical' 
    ? 'critical' 
    : context.riskLevel === 'critical' 
    ? 'normal' 
    : 'background';
  
  return {
    shouldRefresh: timeSinceUpdate > refreshInterval,
    nextRefreshIn: Math.max(0, refreshInterval - timeSinceUpdate),
    priority,
  };
}