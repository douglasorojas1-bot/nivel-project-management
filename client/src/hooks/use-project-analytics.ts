import { useMemo } from 'react';
import { Task } from '@shared/schema';
import { calculateTaskStatus, calculateEnhancedTaskMetrics } from '@/lib/task-status';
import { calculateCPM, CPMTask } from '@/lib/cpm-calculations';
import { resolveCPMRequiredFinishDate } from '@/lib/cpm-deadline';
import { RiskCalculator } from '@/lib/risk-config';

interface ProjectAnalytics {
  // Task status breakdown
  taskStatusBreakdown: {
    complete: number;
    active: number;
    atRisk: number;
    scheduled: number;
  };
  
  // Enhanced task data with pre-computed status and metrics
  enhancedTasks: (Task & {
    currentStatus: 'complete' | 'active' | 'at-risk' | 'scheduled';
    duration: number;
    daysRemaining: number;
    scheduleVariance: number;
    budgetVariance: number;
    riskScore: number;
    riskLevel: 'low' | 'medium' | 'high';
    completionDate: Date;
    rowColor: string;
  })[];
  
  // Critical Path Method calculations
  cpmAnalytics: {
    cmpTasks: CPMTask[];
    criticalTasks: CPMTask[];
    totalFloat: number;
    projectDuration: number;
    criticalPath: CPMTask[];
  };
  
  // Risk metrics
  riskMetrics: {
    totalAtRisk: number;
    highRiskTasks: Task[];
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    riskTrend: 'improving' | 'stable' | 'worsening';
    categoryBreakdown: {
      schedule: number;
      budget: number;
      resource: number;
      quality: number;
    };
  };
  
  // Executive summary
  executiveSummary: {
    overallHealth: 'healthy' | 'warning' | 'critical';
    progressScore: number;
    budgetScore: number;
    scheduleScore: number;
    keyInsights: string[];
    recommendedActions: string[];
  };
  
  // Progress analytics  
  progressAnalytics: {
    tasksOnTrack: number;
    tasksBehindSchedule: number;
    tasksAheadOfSchedule: number;
    averageProgress: number;
  };
  
  // Budget analytics
  budgetAnalytics: {
    totalBudget: number;
    spentBudget: number;
    remainingBudget: number;
    budgetUtilization: number;
    tasksOverBudget: number;
    averageBudgetVariance: number;
  };
}

interface UseProjectAnalyticsOptions {
  requiredFinishDate?: Date | string | null;
}

export function useProjectAnalytics(
  tasks: Task[],
  currentDate: Date = new Date(),
  options: UseProjectAnalyticsOptions = {},
): ProjectAnalytics {
  return useMemo(() => {
    // Enhanced tasks with pre-computed metrics (calculate once, use everywhere)
    const enhancedTasks = tasks.map(task => {
      const enhancedMetrics = calculateEnhancedTaskMetrics(task, currentDate);
      return {
        ...task,
        currentStatus: calculateTaskStatus(task, currentDate) as 'complete' | 'active' | 'at-risk' | 'scheduled',
        ...enhancedMetrics
      };
    });

    // Critical Path Method calculations
    const requiredFinishDate = resolveCPMRequiredFinishDate({
      projectEndDate: options.requiredFinishDate ?? null,
      tasks,
    });
    const cpmResult = calculateCPM(tasks, { requiredFinishDate });
    const cmpTasks = cpmResult.tasks;
    const criticalTasks = cmpTasks.filter(t => t.isCritical);
    const totalFloat = cmpTasks.reduce((sum, task) => sum + task.float, 0);
    const projectDuration = Math.max(0, ...cmpTasks.map(t => t.ef));
    
    // Task Status Breakdown (using pre-computed status)
    const taskStatusBreakdown = enhancedTasks.reduce(
      (acc, task) => {
        // Normalize status key to match interface
        const normalizedStatus = task.currentStatus === 'at-risk' ? 'atRisk' : task.currentStatus;
        acc[normalizedStatus]++;
        return acc;
      },
      { complete: 0, active: 0, atRisk: 0, scheduled: 0 }
    );

    // Risk level assessment (using pre-computed enhanced tasks)
    const highRiskTasks = enhancedTasks.filter(task => {
      return task.riskLevel === 'high' || task.currentStatus === 'at-risk';
    });

    // Overall risk level calculation
    const riskLevel = (() => {
      const atRiskPercentage = (taskStatusBreakdown.atRisk / Math.max(1, tasks.length)) * 100;
      if (atRiskPercentage >= 30) return 'critical';
      if (atRiskPercentage >= 15) return 'high';
      if (atRiskPercentage >= 5) return 'medium';
      return 'low';
    })();

    // Risk category breakdown
    const categoryBreakdown = highRiskTasks.reduce(
      (acc, task) => {
        const startDate = new Date(task.startDate);
        const endDate = new Date(task.endDate);
        const totalDuration = endDate.getTime() - startDate.getTime();
        const elapsedDuration = Math.max(0, currentDate.getTime() - startDate.getTime());
        const timeElapsed = Math.min(1, elapsedDuration / totalDuration);
        const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
        const actualProgress = task.progressPercent || 0;
        const progressGap = expectedProgress - actualProgress;
        
        const budgetAllocated = parseFloat(task.estimatedCost || '0');
        const budgetUsed = parseFloat(task.actualCost || '0');
        const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;
        
        if (progressGap > budgetOverrunPercent) {
          acc.schedule++;
        } else if (budgetOverrunPercent > 0) {
          acc.budget++;
        } else if (task.name.toLowerCase().includes('quality') || task.name.toLowerCase().includes('inspection')) {
          acc.quality++;
        } else {
          acc.resource++;
        }
        return acc;
      },
      { schedule: 0, budget: 0, resource: 0, quality: 0 }
    );

    // Progress Analytics
    const progressAnalytics = (() => {
      let tasksOnTrack = 0;
      let tasksBehindSchedule = 0;
      let tasksAheadOfSchedule = 0;
      let totalProgress = 0;

      tasks.forEach(task => {
        const progress = task.progressPercent || 0;
        totalProgress += progress;
        
        const startDate = new Date(task.startDate);
        const endDate = new Date(task.endDate);
        const totalDuration = endDate.getTime() - startDate.getTime();
        const elapsedDuration = Math.max(0, currentDate.getTime() - startDate.getTime());
        const timeElapsed = Math.min(1, elapsedDuration / totalDuration);
        const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
        
        const scheduleVariance = progress - expectedProgress;
        
        if (Math.abs(scheduleVariance) <= 10) {
          tasksOnTrack++;
        } else if (scheduleVariance < -10) {
          tasksBehindSchedule++;
        } else {
          tasksAheadOfSchedule++;
        }
      });

      return {
        tasksOnTrack,
        tasksBehindSchedule,
        tasksAheadOfSchedule,
        averageProgress: tasks.length > 0 ? totalProgress / tasks.length : 0
      };
    })();

    // Budget Analytics
    const budgetAnalytics = (() => {
      let totalBudget = 0;
      let spentBudget = 0;
      let tasksOverBudget = 0;
      let totalVariance = 0;

      tasks.forEach(task => {
        const estimated = parseFloat(task.estimatedCost || '0');
        const actual = parseFloat(task.actualCost || '0');
        
        totalBudget += estimated;
        spentBudget += actual;
        
        if (actual > estimated && estimated > 0) {
          tasksOverBudget++;
        }
        
        if (estimated > 0) {
          totalVariance += ((actual - estimated) / estimated) * 100;
        }
      });

      return {
        totalBudget,
        spentBudget,
        remainingBudget: Math.max(0, totalBudget - spentBudget),
        budgetUtilization: totalBudget > 0 ? (spentBudget / totalBudget) * 100 : 0,
        tasksOverBudget,
        averageBudgetVariance: tasks.length > 0 ? totalVariance / tasks.length : 0
      };
    })();

    // Executive Summary
    const executiveSummary = (() => {
      const progressScore = progressAnalytics.averageProgress;
      const budgetScore = Math.max(0, 100 - Math.abs(budgetAnalytics.averageBudgetVariance));
      const scheduleScore = Math.max(0, 100 - (taskStatusBreakdown.atRisk / Math.max(1, tasks.length)) * 100);
      
      const overallHealth = (() => {
        const avgScore = (progressScore + budgetScore + scheduleScore) / 3;
        if (avgScore >= 80) return 'healthy';
        if (avgScore >= 60) return 'warning';
        return 'critical';
      })() as 'healthy' | 'warning' | 'critical';

      const keyInsights: string[] = [];
      const recommendedActions: string[] = [];

      // Generate insights based on data
      if (taskStatusBreakdown.atRisk > 0) {
        keyInsights.push(`${taskStatusBreakdown.atRisk} task${taskStatusBreakdown.atRisk > 1 ? 's' : ''} at risk`);
        recommendedActions.push('Review at-risk tasks and develop mitigation plans');
      }

      if (budgetAnalytics.averageBudgetVariance > 10) {
        keyInsights.push(`Budget variance averaging ${budgetAnalytics.averageBudgetVariance.toFixed(1)}%`);
        recommendedActions.push('Implement tighter budget controls');
      }

      if (progressAnalytics.tasksBehindSchedule > progressAnalytics.tasksOnTrack) {
        keyInsights.push('More tasks behind than on schedule');
        recommendedActions.push('Accelerate delivery or adjust timeline');
      }

      return {
        overallHealth,
        progressScore,
        budgetScore,
        scheduleScore,
        keyInsights,
        recommendedActions
      };
    })();

    return {
      taskStatusBreakdown: {
        complete: taskStatusBreakdown.complete,
        active: taskStatusBreakdown.active,
        atRisk: taskStatusBreakdown.atRisk,
        scheduled: taskStatusBreakdown.scheduled
      },
      enhancedTasks,
      cpmAnalytics: {
        cmpTasks,
        criticalTasks,
        totalFloat,
        projectDuration,
        criticalPath: criticalTasks // Critical path is the sequence of critical tasks
      },
      riskMetrics: {
        totalAtRisk: highRiskTasks.length,
        highRiskTasks,
        riskLevel,
        riskTrend: 'stable', // Could be enhanced with historical data
        categoryBreakdown
      },
      executiveSummary,
      progressAnalytics,
      budgetAnalytics
    };
  }, [tasks, currentDate, options.requiredFinishDate]);
}