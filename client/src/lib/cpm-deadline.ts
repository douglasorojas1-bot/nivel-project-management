import type { Task } from "@shared/schema";

type DateInput = Date | string | null | undefined;

const toTimestamp = (value: DateInput): number | null => {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    const timestamp = value.getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  if (typeof value === "string") {
    const normalized = value.trim();
    if (!normalized) {
      return null;
    }
    const timestamp = new Date(normalized).getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  return null;
};

const normalizeDateInput = (value: DateInput): Date | string | null => {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }

  if (typeof value === "string") {
    const normalized = value.trim();
    if (!normalized) {
      return null;
    }
    return Number.isFinite(new Date(normalized).getTime()) ? normalized : null;
  }

  return null;
};

export interface CPMDeadlineResolverOptions {
  projectEndDate?: DateInput;
  tasks?: Pick<Task, "baselineEndDate">[] | null;
}

/**
 * Resolve the CPM required finish date from a single shared rule:
 * 1) explicit project end date (planned finish), else
 * 2) latest baseline task finish, else
 * 3) unconstrained CPM.
 */
export function resolveCPMRequiredFinishDate(
  options: CPMDeadlineResolverOptions = {},
): Date | string | null {
  const projectDeadline = normalizeDateInput(options.projectEndDate);
  if (projectDeadline !== null) {
    return projectDeadline;
  }

  let latestBaselineFinish = Number.NEGATIVE_INFINITY;
  for (const task of options.tasks ?? []) {
    const candidate = toTimestamp(task?.baselineEndDate ?? null);
    if (candidate !== null && candidate > latestBaselineFinish) {
      latestBaselineFinish = candidate;
    }
  }

  if (!Number.isFinite(latestBaselineFinish)) {
    return null;
  }

  return new Date(latestBaselineFinish).toISOString();
}
