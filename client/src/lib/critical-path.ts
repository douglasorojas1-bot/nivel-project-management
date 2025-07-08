import { Task } from "@shared/schema";

/**
 * Critical Path Analysis utilities for executive project management
 * Identifies tasks that directly impact project completion dates
 */

export interface CriticalPathTask extends Task {
  isCritical: boolean;
  daysFromProjectEnd: number;
}

/**
 * Identifies critical path tasks based on proximity to project end date
 * and sequential dependencies (simplified critical path method)
 */
export function identifyCriticalPath(
  tasks: Task[], 
  projectEndDate: Date | string,
  criticalThresholdDays: number = 14
): CriticalPathTask[] {
  const projectEnd = new Date(projectEndDate);
  
  return tasks.map(task => {
    const taskEnd = new Date(task.endDate);
    const daysFromProjectEnd = Math.ceil((projectEnd.getTime() - taskEnd.getTime()) / (1000 * 60 * 60 * 24));
    
    // A task is critical if:
    // 1. It ends within the threshold days of project completion, OR
    // 2. It's currently behind schedule (at-risk status), OR  
    // 3. It's one of the final tasks in the project timeline
    const isCritical = 
      daysFromProjectEnd <= criticalThresholdDays || 
      task.status === 'at-risk' ||
      daysFromProjectEnd <= 30; // Final month tasks are typically critical
    
    return {
      ...task,
      isCritical,
      daysFromProjectEnd
    };
  });
}

/**
 * Gets tasks that are on the critical path
 */
export function getCriticalTasks(tasks: Task[], projectEndDate: Date | string): Task[] {
  const criticalPathTasks = identifyCriticalPath(tasks, projectEndDate);
  return criticalPathTasks.filter(task => task.isCritical);
}

/**
 * Returns CSS classes for critical path styling
 */
export function getCriticalPathStyles(isCritical: boolean): string {
  return isCritical 
    ? "border-l-4 border-l-red-500 bg-red-50/30" 
    : "";
}

/**
 * Returns critical path badge component props
 */
export function getCriticalPathBadge(isCritical: boolean) {
  return isCritical ? {
    show: true,
    text: "CRITICAL",
    className: "text-xs font-semibold px-2 py-1 bg-red-100 text-red-700 rounded-md border border-red-200"
  } : {
    show: false,
    text: "",
    className: ""
  };
}