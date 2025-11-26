import { Task } from "@shared/schema";

import { calculateTaskStatus } from "@/lib/task-status";
import { toNumber } from "@/lib/utils";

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
  health?: "healthy" | "concern" | "critical" | null;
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
  name?: string;
  description?: string | null;
  phase?: string | null;
  contractor?: string | null;
  subcontractor?: string | null;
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
  context?: "progress" | "calendar" | "tasks";
  projectId?: number;
  lastModifiedById?: number | null;
  lastModifiedByName?: string | null;
  lastModifiedAt?: Date | null;
  meta: {
    progressNarrativeGenerated: boolean;
    nextStepGenerated: boolean;
    lastNoteGenerated: boolean;
    healthGenerated: boolean;
    descriptionGenerated: boolean;
  };
}

const MS_IN_DAY = 1000 * 60 * 60 * 24;

interface NarrativeInputs {
  status: string;
  progress: number;
  scheduleVariance: number;
  expectedProgress: number;
  budgetVariance: number;
  daysRemaining: number | null;
  overdue: boolean;
  hasUpcomingDeadline: boolean;
  predecessors: number;
  successors: number;
  targetDate?: string | Date | null;
  actualDate?: string | Date | null;
}

const deriveNarrative = ({
  status,
  progress,
  scheduleVariance,
  expectedProgress,
  budgetVariance,
  daysRemaining,
  overdue,
  hasUpcomingDeadline,
  predecessors,
  successors,
  targetDate,
  actualDate,
}: NarrativeInputs) => {
  const progressRounded = Math.round(progress);
  const scheduleDiff = Math.round(scheduleVariance);
  const budgetDiff = Math.round(budgetVariance);
  const target = targetDate ? new Date(targetDate) : null;
  const actual = actualDate ? new Date(actualDate) : null;
  const targetValid = target && !Number.isNaN(target.getTime());
  const actualValid = actual && !Number.isNaN(actual.getTime());
  const finishedLate =
    Boolean(actualValid && targetValid && actual!.getTime() > target!.getTime()) ||
    (status === "completed-late");
  const daysLate =
    finishedLate && actualValid && targetValid
      ? Math.max(
          1,
          Math.ceil((actual!.getTime() - target!.getTime()) / MS_IN_DAY)
        )
      : null;

  const scheduleDescriptor =
    Math.abs(scheduleDiff) < 1
      ? "tracking the baseline"
      : scheduleDiff > 0
      ? `${Math.abs(scheduleDiff)}% ahead of schedule`
      : `${Math.abs(scheduleDiff)}% behind schedule`;

  const budgetDescriptor =
    Math.abs(budgetDiff) < 1
      ? "on budget"
      : budgetDiff < 0
      ? `${Math.abs(budgetDiff)}% under budget`
      : `${Math.abs(budgetDiff)}% over budget`;

  const dependencyDescriptor =
    predecessors > 0 && successors > 0
      ? `Has ${predecessors} ${predecessors === 1 ? "activity" : "activities"} that must finish first and ${successors} ${successors === 1 ? "activity" : "activities"} that start${successors === 1 ? "s" : ""} after this one`
      : successors > 0
      ? `Has ${successors} ${successors === 1 ? "activity" : "activities"} that start${successors === 1 ? "s" : ""} after this one`
      : predecessors > 0
      ? `Needs ${predecessors} ${predecessors === 1 ? "activity" : "activities"} finished before it can begin`
      : null;

  let timelineDescriptor: string | null = null;
  if (overdue) {
    if (daysRemaining !== null) {
      const slip = Math.abs(daysRemaining) === 0 ? "<1" : Math.abs(daysRemaining);
      timelineDescriptor =
        slip === "<1"
          ? "deadline slipped earlier today"
          : `deadline passed ${slip} day${slip === 1 ? "" : "s"} ago`;
    } else {
      timelineDescriptor = "deadline passed";
    }
  } else if (hasUpcomingDeadline && daysRemaining !== null) {
    timelineDescriptor =
      daysRemaining === 0
        ? "due today"
        : `due in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}`;
  }

  const varianceDetail = describeScheduleVariance(scheduleVariance, expectedProgress);

  if (status === "complete" || status === "completed-on-time" || status === "completed-late") {
    const completionSummary = finishedLate
      ? daysLate
        ? `Closed ${daysLate} day${daysLate === 1 ? "" : "s"} past the target while ${scheduleDescriptor}`
        : `Closed after the planned deadline while ${scheduleDescriptor}`
      : `Closed on plan and ${scheduleDescriptor}`;
    return {
      narrative: finishedLate
        ? `Activity finished at ${progressRounded}% complete — ${completionSummary}. Budget status: ${budgetDescriptor}.`
        : `Activity finished at ${progressRounded}% complete — ${completionSummary}. Budget status: ${budgetDescriptor}.`,
      next: finishedLate
        ? "Capture recovery actions and communicate the final variance."
        : "Confirm deliverables are accepted and archive the documentation.",
      health: finishedLate ? ("concern" as const) : ("healthy" as const),
      note: dependencyDescriptor ?? "Log lessons learned and release remaining resources."
    };
  }

  if (overdue) {
    return {
      narrative: `Activity is overdue with ${progressRounded}% complete — ${timelineDescriptor ?? "deadline passed"}, ${scheduleDescriptor}, and ${budgetDescriptor}.`,
      next: "Escalate blockers, renegotiate the finish date, and realign dependent owners.",
      health: "critical" as const,
      note:
        dependencyDescriptor ??
        "Resolve blockers immediately and update the baseline once a recovery plan is agreed."
    };
  }

  if (status === "at-risk") {
    return {
      narrative: `Activity is trending ${scheduleDescriptor} with ${progressRounded}% progress and ${budgetDescriptor}${timelineDescriptor ? `, ${timelineDescriptor}` : ""}.`,
      next: hasUpcomingDeadline
        ? "Hold a checkpoint within 48 hours and deploy extra coverage if needed."
        : "Rebalance scope, capacity, or sequencing to restore the schedule.",
      health: "concern" as const,
      note:
        dependencyDescriptor ??
        (varianceDetail ??
          (timelineDescriptor
            ? `Timeline pressure: ${timelineDescriptor}. Document risks and mitigation steps for the program review.`
            : "Document risks and mitigation steps for the program review."))
    };
  }

  if (status === "active") {
    return {
      narrative: `Activity is active at ${progressRounded}% complete — ${scheduleDescriptor}, ${budgetDescriptor}${timelineDescriptor ? `, ${timelineDescriptor}` : ""}.`,
      next:
        scheduleVariance < -10
          ? "Focus on clearing blockers and consider fast-tracking critical work."
          : scheduleVariance > 5
          ? "Maintain momentum and share the positive variance with stakeholders."
          : "Monitor daily, keep dependencies aligned, and log progress updates.",
      health: resolveHealth(
        status,
        scheduleVariance,
        budgetVariance,
        progress,
        overdue,
        hasUpcomingDeadline
      ),
      note:
        dependencyDescriptor ??
        (hasUpcomingDeadline
          ? "Deadline is close—confirm handoffs and approvals are lined up."
          : varianceDetail ?? "Keep recording highlights for the executive summary.")
    };
  }

  if (status === "upcoming" || status === "planned" || status === "scheduled") {
    return {
      narrative:
        progress > 0
          ? `Activity has started but remains ${scheduleDescriptor}${timelineDescriptor ? ` and ${timelineDescriptor}` : ""}.`
          : `Activity is queued to start once prerequisites are satisfied${timelineDescriptor ? ` and is ${timelineDescriptor}` : "."}`,
      next:
        predecessors > 0
          ? "Verify upstream deliverables are on track before kickoff."
          : "Confirm resources and inputs so the team can start on time.",
      health: resolveHealth(
        status,
        scheduleVariance,
        budgetVariance,
        progress,
        overdue,
        hasUpcomingDeadline
      ),
      note:
        dependencyDescriptor ??
        (hasUpcomingDeadline
          ? "Countdown to kickoff—notify the team and ensure briefs are ready."
          : varianceDetail ?? "Monitor conditions and be ready to activate when the window opens.")
    };
  }

  return {
    narrative: `Activity status: ${status}. Currently ${scheduleDescriptor} with ${budgetDescriptor}${timelineDescriptor ? ` and ${timelineDescriptor}` : ""}.`,
    next: "Review with the activity owner and adjust scope or dates if needed.",
    health: resolveHealth(
      status,
      scheduleVariance,
      budgetVariance,
      progress,
      overdue,
      hasUpcomingDeadline
    ),
    note:
      dependencyDescriptor ??
      (varianceDetail
        ? varianceDetail
        : "Capture the latest context so stakeholders stay informed.")
  };
};

function describeScheduleVariance(scheduleVariance: number, expectedProgress: number) {
  const variance = Math.round(scheduleVariance);
  if (Math.abs(variance) < 3) return null;
  if (variance < 0) {
    return `Progress is ${Math.abs(variance)}% below the expected ${Math.round(expectedProgress)}%.`;
  }
  return `Progress is ${variance}% ahead of the expected ${Math.round(expectedProgress)}%.`;
}

function resolveHealth(
  status: string,
  scheduleVariance: number,
  budgetVariance: number,
  progress: number,
  overdue: boolean,
  hasUpcomingDeadline: boolean
): "healthy" | "concern" | "critical" {
  if (overdue) return "critical";
  const behindSchedule = scheduleVariance <= -15;
  const overBudget = budgetVariance >= 20;
  const marginalSchedule = scheduleVariance <= -7;
  const marginalBudget = budgetVariance >= 12;
  const isPreStart = status === "scheduled" || status === "planned" || status === "upcoming";

  if (behindSchedule || overBudget) return "critical";

  if (isPreStart) {
    if (hasUpcomingDeadline && scheduleVariance < -5) {
      return "concern";
    }
    return "healthy";
  }

  if (marginalSchedule || marginalBudget) return "concern";
  if (hasUpcomingDeadline && scheduleVariance < 0) return "concern";
  if (progress < 25 && scheduleVariance <= 0) return "concern";
  return "healthy";
}

export function buildTaskDrawerData(
  task: TaskLike,
  allTasks: Task[],
  options?: { context?: "progress" | "calendar" | "tasks" }
): TaskDrawerData {
  const now = new Date();
  const baseTask = allTasks.find((t) => t.id === task.id);

  const title = task.title ?? task.name ?? baseTask?.name ?? "Activity";
  const startDate = task.startDate ?? baseTask?.startDate ?? null;
  const endDate = task.endDate ?? baseTask?.endDate ?? null;
  const targetDate = task.targetDate ?? endDate;
  const actualDate = task.actualDate ?? null;

  const progressSource =
    (task as { progressPercent?: string | number | null | undefined }).progressPercent ??
    (baseTask?.progressPercent as unknown as string | number | null | undefined);
  const progressPercent = Math.max(0, Math.min(100, toNumber(progressSource, 0)));

  const normalizedStatus =
    task.status ??
    (baseTask ? calculateTaskStatus(baseTask, now) : "planned");

  const budgetValue =
    task.costBudget ??
    task.totalBudget ??
    (baseTask ? baseTask.estimatedCost : null);

  const actualValue =
    task.costSpent ?? task.budgetSpent ?? (baseTask ? baseTask.actualCost : null);

  const plannedCost = toNumber(budgetValue);
  const actualCost = toNumber(actualValue);

  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;

  let expectedProgress = 0;
  let scheduleVariance = 0;
  let daysRemaining: number | null = null;

  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end.getTime() > start.getTime()) {
    const totalDurationMs = end.getTime() - start.getTime();
    const elapsedMs = Math.max(0, now.getTime() - start.getTime());
    expectedProgress = Math.min(100, Math.max(0, (elapsedMs / totalDurationMs) * 100));
    scheduleVariance = progressPercent - expectedProgress;
  }

  if (end && !Number.isNaN(end.getTime())) {
    daysRemaining = Math.ceil((end.getTime() - now.getTime()) / MS_IN_DAY);
  }

  const overdue = Boolean(end && !Number.isNaN(end.getTime()) && now.getTime() > end.getTime() && progressPercent < 100);
  const hasUpcomingDeadline = !overdue && daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7;
  const budgetVariance = plannedCost > 0 ? ((actualCost - plannedCost) / plannedCost) * 100 : 0;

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

  const narrativeInfo = deriveNarrative({
    status: normalizedStatus,
    progress: progressPercent,
    scheduleVariance,
    expectedProgress,
    budgetVariance,
    daysRemaining,
    overdue,
    hasUpcomingDeadline,
    predecessors: predecessors.length,
    successors: successors.length,
    targetDate,
    actualDate,
  });

  const hasCustomNarrative =
    typeof task.progressNarrative === "string" && task.progressNarrative.trim().length > 0;
  const progressNarrative = hasCustomNarrative
    ? task.progressNarrative!
    : narrativeInfo.narrative;

  const hasCustomNextStep = typeof task.nextStep === "string" && task.nextStep.trim().length > 0;
  const nextStep = hasCustomNextStep ? task.nextStep! : narrativeInfo.next;

  const hasCustomHealth = typeof task.health === "string" && task.health.trim().length > 0;
  const health: "healthy" | "concern" | "critical" = hasCustomHealth
    ? (task.health as "healthy" | "concern" | "critical")
    : narrativeInfo.health;

  const hasCustomLastNote = typeof task.lastNote === "string" && task.lastNote.trim().length > 0;
  const lastNote = hasCustomLastNote ? task.lastNote! : narrativeInfo.note;

  const hasCustomDescription =
    typeof task.description === "string" && task.description.trim().length > 0;
  const hasBaseDescription =
    typeof baseTask?.description === "string" && baseTask.description.trim().length > 0;
  const description = hasCustomDescription
    ? task.description
    : hasBaseDescription
    ? baseTask?.description
    : progressNarrative;

  return {
    id: task.id,
    title,
    description,
    phase: task.phase ?? baseTask?.phase ?? null,
    contractor: task.contractor ?? baseTask?.contractor ?? null,
    subcontractor: task.subcontractor ?? baseTask?.subcontractor ?? null,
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
    projectId: baseTask?.projectId ?? task.projectId,
    lastModifiedById: baseTask?.lastModifiedById ?? null,
    lastModifiedByName: (baseTask as TaskWithLegacyFields | undefined)?.lastModifiedBy ?? null,
    lastModifiedAt: baseTask?.lastModifiedAt ?? null,
    meta: {
      progressNarrativeGenerated: !hasCustomNarrative,
      nextStepGenerated: !hasCustomNextStep,
      lastNoteGenerated: !hasCustomLastNote,
      healthGenerated: !hasCustomHealth,
      descriptionGenerated: !hasCustomDescription && !hasBaseDescription,
    },
  };
}

type TaskWithLegacyFields = Task & { lastModifiedBy?: string | null };
