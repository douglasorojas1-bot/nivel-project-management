import { Task } from "@shared/schema";

import { calculateTaskStatus } from "@/lib/task-status";

type TaskLike = Partial<Task> & {
  id: number;
  title?: string;
  name?: string;
  totalBudget?: number | string | null;
  budgetSpent?: number | string | null;
  targetDate?: string | Date | null;
  actualDate?: string | Date | null;
  costBudget?: number | string | null;
  costSpent?: number | string | null;
  progressNarrative?: string | null;
  nextStep?: string | null;
  lastNote?: string | null;
  status?: string;
  phase?: string | null;
};

export interface TaskDrawerLink {
  id: number;
  title: string;
  status: string;
  targetDate: string | Date;
}

export interface TaskDrawerData {
  id: number;
  title: string;
  description?: string | null;
  phase?: string | null;
  status: string;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  targetDate?: string | Date | null;
  actualDate?: string | Date | null;
  costBudget?: number | string | null;
  costSpent?: number | string | null;
  progressPercent: number;
  progressNarrative?: string | null;
  nextStep?: string | null;
  lastNote?: string | null;
  predecessors: TaskDrawerLink[];
  successors: TaskDrawerLink[];
  health: "healthy" | "concern" | "critical";
  isTask: boolean;
  context?: "progress" | "calendar";
  projectId?: number;
}

const deriveNarrative = (status: string, progress: number) => {
  switch (status) {
    case "completed-on-time":
    case "complete":
      return {
        narrative: `Task completed successfully at ${progress}% completion.`,
        next: "Task completed - monitor for any follow-up requirements",
        health: "healthy" as const
      };
    case "completed-late":
      return {
        narrative: `Task completed late but wrapped at ${progress}% completion.`,
        next: "Review schedule variance and communicate learnings",
        health: "concern" as const
      };
    case "overdue":
      return {
        narrative: `Task is overdue and requires immediate attention. Current progress: ${progress}%.`,
        next: "Prioritize this task - deadline has passed",
        health: "critical" as const
      };
    case "at-risk":
      return {
        narrative: `Task is at risk with deadline approaching soon. Current progress: ${progress}%.`,
        next: "Monitor closely - deadline approaching within 7 days",
        health: "concern" as const
      };
    case "active":
      return {
        narrative: `Task is ${progress}% complete and actively progressing.`,
        next: `Continue monitoring progress - currently ${progress}% complete`,
        health: progress >= 50 ? "healthy" : "concern"
      };
    case "upcoming":
      return {
        narrative: "Task is upcoming and will begin soon.",
        next: "Track task initiation and early progress indicators",
        health: "concern" as const
      };
    case "planned":
      return {
        narrative: "Task is planned for future execution.",
        next: "Monitor planning progress and resource allocation",
        health: "concern" as const
      };
    default:
      return {
        narrative: `Task status: ${status}. Current progress ${progress}%.`,
        next: "Review task progress to confirm next actions",
        health: progress >= 75 ? "healthy" : progress >= 25 ? "concern" : "critical"
      };
  }
};

export function buildTaskDrawerData(
  task: TaskLike,
  allTasks: Task[],
  options?: { context?: "progress" | "calendar" }
): TaskDrawerData {
  const now = new Date();
  const baseTask = allTasks.find((t) => t.id === task.id);

  const title = task.title ?? task.name ?? baseTask?.name ?? "Task";
  const startDate = task.startDate ?? baseTask?.startDate ?? null;
  const endDate = task.endDate ?? baseTask?.endDate ?? null;
  const targetDate = task.targetDate ?? endDate;
  const actualDate = task.actualDate ?? null;

  const progressPercent =
    typeof task.progressPercent === "number"
      ? task.progressPercent
      : typeof baseTask?.progressPercent === "number"
      ? baseTask.progressPercent
      : 0;

  const normalizedStatus =
    task.status ??
    (baseTask ? calculateTaskStatus(baseTask, now) : "planned");

  const budgetValue =
    task.costBudget ??
    task.totalBudget ??
    (baseTask ? baseTask.estimatedCost : null);

  const actualValue =
    task.costSpent ?? task.budgetSpent ?? (baseTask ? baseTask.actualCost : null);

  // Calculate predecessors and successors based on dependencies
  let predecessors: TaskDrawerLink[] = [];
  let successors: TaskDrawerLink[] = [];

  if (baseTask) {
    const dependencyIds = (baseTask.dependencies || "")
      .split(",")
      .map((id) => parseInt(id.trim(), 10))
      .filter((id) => !Number.isNaN(id));

    predecessors = allTasks
      .filter((candidate) => dependencyIds.includes(candidate.id))
      .map((candidate) => ({
        id: candidate.id,
        title: candidate.name,
        status: calculateTaskStatus(candidate, now),
        targetDate: candidate.endDate
      }));

    successors = allTasks
      .filter((candidate) => {
        const deps = (candidate.dependencies || "")
          .split(",")
          .map((id) => parseInt(id.trim(), 10))
          .filter((id) => !Number.isNaN(id));
        return deps.includes(baseTask.id);
      })
      .map((candidate) => ({
        id: candidate.id,
        title: candidate.name,
        status: calculateTaskStatus(candidate, now),
        targetDate: candidate.endDate
      }));
  }

  const narrativeInfo = deriveNarrative(normalizedStatus, progressPercent);

  const progressNarrative = task.progressNarrative ?? narrativeInfo.narrative;
  const nextStep = task.nextStep ?? narrativeInfo.next;
  const health =
    task.health ??
    (progressPercent >= 75
      ? "healthy"
      : progressPercent >= 25
      ? "concern"
      : narrativeInfo.health);

  const lastNote =
    task.lastNote ??
    (normalizedStatus === "overdue"
      ? `OVERDUE: Task past deadline with ${progressPercent}% progress.`
      : normalizedStatus === "at-risk"
      ? `AT RISK: Deadline approaching - ${progressPercent}% complete.`
      : normalizedStatus === "active"
      ? `IN PROGRESS: ${progressPercent}% complete, work continuing.`
      : normalizedStatus === "complete" || normalizedStatus === "completed-on-time"
      ? "COMPLETED: Task finished successfully."
      : "PLANNED: Task scheduled for future execution.");

  return {
    id: task.id,
    title,
    description: task.description ?? baseTask?.description ?? progressNarrative,
    phase: task.phase ?? baseTask?.phase ?? null,
    status: normalizedStatus,
    startDate,
    endDate,
    targetDate,
    actualDate,
    costBudget: budgetValue,
    costSpent: actualValue,
    progressPercent,
    progressNarrative,
    nextStep,
    lastNote,
    predecessors,
    successors,
    health,
    isTask: true,
    context: options?.context,
    projectId: baseTask?.projectId ?? task.projectId
  };
}
