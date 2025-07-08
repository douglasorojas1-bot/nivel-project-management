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
 * Construction project task dependencies
 */
const CONSTRUCTION_DEPENDENCIES: Record<string, string[]> = {
  "Permits & Planning": [], // No dependencies - project starts here
  "Demolition": ["Permits & Planning"], // Can't demolish without permits
  "Structural Work": ["Demolition"], // Can't build structure until demolition complete
  "MEP Installation": ["Structural Work"], // Can't install MEP without structure
  "Interior Finishes": ["MEP Installation"] // Can't finish interiors without MEP
};

/**
 * Identifies critical path tasks based on task dependencies and scheduling impact
 * True critical path: tasks that, if delayed, will delay the entire project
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
    
    // Get task dependencies
    const dependencies = CONSTRUCTION_DEPENDENCIES[task.name] || [];
    const dependents = Object.entries(CONSTRUCTION_DEPENDENCIES)
      .filter(([_, deps]) => deps.includes(task.name))
      .map(([taskName, _]) => taskName);
    
    // A task is critical if:
    // 1. It has dependent tasks that cannot start without it (blocking other work)
    // 2. It's currently behind schedule (at-risk status impacts downstream tasks)
    // 3. It's on the longest path through the project (construction sequence)
    const isCritical = 
      dependents.length > 0 || // Other tasks depend on this one
      task.status === 'at-risk' || // Behind schedule affects everything downstream
      isOnLongestPath(task.name); // Part of the main construction sequence
    
    return {
      ...task,
      isCritical,
      daysFromProjectEnd
    };
  });
}

/**
 * Determines if a task is on the longest construction path
 */
function isOnLongestPath(taskName: string): boolean {
  // The main construction sequence that determines project completion
  const mainSequence = ["Permits & Planning", "Demolition", "Structural Work", "MEP Installation", "Interior Finishes"];
  return mainSequence.includes(taskName);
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
    ? "border-l-4 border-red-500 bg-red-50/40 shadow-md" 
    : "";
}

/**
 * Returns critical path badge component props
 */
export function getCriticalPathBadge(isCritical: boolean) {
  return isCritical ? {
    show: true,
    text: "CRITICAL",
    className: "text-xs font-medium px-2 py-1 bg-red-100 text-red-700 rounded border border-red-200"
  } : {
    show: false,
    text: "",
    className: ""
  };
}