import { Task } from "@shared/schema";
import { calculateTaskStatus } from "@/lib/task-status";

export type AtRiskTask = Task & {
  progressGap: number;
  expectedProgress: number;
  budgetOverrunPercent: number;
  riskLevel: "Critical" | "High" | "Medium";
};

export type RiskCounts = {
  Critical: number;
  High: number;
  Medium: number;
};

const DEFAULT_COUNTS: RiskCounts = {
  Critical: 0,
  High: 0,
  Medium: 0,
};

export function computeAtRiskTasks(tasks: Task[] | undefined | null): AtRiskTask[] {
  if (!tasks || tasks.length === 0) {
    return [];
  }

  const now = new Date();

  return tasks
    .map((task) => {
      const status = calculateTaskStatus(task, now);
      if (status === "complete") {
        return null;
      }

      const taskEnd = new Date(task.endDate);
      const taskStart = new Date(task.startDate);

      const taskDuration = taskEnd.getTime() - taskStart.getTime();
      const elapsedTime = now.getTime() - taskStart.getTime();

      let timeElapsed = 0;
      if (taskDuration > 0) {
        timeElapsed = elapsedTime / taskDuration;
      } else if (taskDuration === 0 && now >= taskStart) {
        timeElapsed = 1;
      }

      const expectedProgress = Math.min(100, Math.max(0, timeElapsed * 100));
      const actualProgress = task.progressPercent || 0;
      const progressGap = expectedProgress - actualProgress;

      const budgetAllocated = parseFloat(task.estimatedCost || "0");
      const budgetUsed = parseFloat(task.actualCost || "0");
      const budgetOverrunPercent = budgetAllocated > 0 ? ((budgetUsed - budgetAllocated) / budgetAllocated) * 100 : 0;

      if (status !== "at-risk") {
        return null;
      }

      let riskLevel: AtRiskTask["riskLevel"] = "Medium";
      if (progressGap > 30 || budgetOverrunPercent > 50) {
        riskLevel = "Critical";
      } else if (progressGap > 20 || budgetOverrunPercent > 30) {
        riskLevel = "High";
      }

      return {
        ...task,
        progressGap: Math.round(progressGap),
        expectedProgress: Math.round(expectedProgress),
        budgetOverrunPercent: Math.round(budgetOverrunPercent),
        riskLevel,
      };
    })
    .filter((entry): entry is AtRiskTask => entry !== null)
    .sort((a, b) => {
      const order: Record<AtRiskTask["riskLevel"], number> = { Critical: 0, High: 1, Medium: 2 };
      return order[a.riskLevel] - order[b.riskLevel];
    });
}

export function summarizeRiskCounts(atRiskTasks: AtRiskTask[]): RiskCounts {
  if (!atRiskTasks || atRiskTasks.length === 0) {
    return { ...DEFAULT_COUNTS };
  }

  return atRiskTasks.reduce<RiskCounts>((counts, task) => {
    if (task.riskLevel in counts) {
      counts[task.riskLevel] += 1;
    }
    return counts;
  }, { ...DEFAULT_COUNTS });
}










