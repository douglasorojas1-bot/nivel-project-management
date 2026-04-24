// Server-side centralized EVM calculations
// Single source of truth for all Earned Value Management calculations

import {
  computeCostPerformanceIndex,
  computeSchedulePerformanceIndex,
  type CostPerformanceState,
  type SchedulePerformanceState,
} from "./earned-value-performance";
import {
  calculatePlannedProgress,
  type CalendarMode,
  type NonWorkingDatesInput,
} from "../../shared/calendar-utils";

export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  schedulePerformanceState: SchedulePerformanceState;
  schedulePerformanceIndexRaw: number | null;
  costPerformanceIndex: number;
  costPerformanceState: CostPerformanceState;
  costPerformanceIndexRaw: number | null;
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  varianceAtCompletion: number;
  toCompletePerformanceIndex: number | null;
  cashFlowVariance: number;
  constructionProgress: number;
  missingActualCostTaskCount: number;
  hasIncompleteActualCostData: boolean;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  performanceStatus: 'excellent' | 'good' | 'attention' | 'critical';
  timelineProgressPercent: number;
}

export interface EarnedValueOptions {
  calendarMode?: CalendarMode;
  nonWorkingDates?: NonWorkingDatesInput;
  budgetAtCompletion?: number;
}

const MONEY_SCALE = 100;

function parseMoneyToCents(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.round(value * MONEY_SCALE) : 0;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? Math.round(parsed * MONEY_SCALE) : 0;
  }
  return 0;
}

function centsToDollars(cents: number): number {
  return cents / MONEY_SCALE;
}

function parseTaskDateToUtc(value: unknown): Date | null {
  if (!value) return null;
  const date = new Date(value as string | number | Date);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds(),
  ));
}

function resolveAuthorizedBudgetCents(
  tasks: any[],
  options: EarnedValueOptions,
): { cents: number; basis: "authorized" | "work_package" } {
  const explicitBudgetCents = parseMoneyToCents(options.budgetAtCompletion);
  if (explicitBudgetCents > 0) {
    return { cents: explicitBudgetCents, basis: "authorized" };
  }

  return {
    cents: tasks.reduce(
      (sum, task) => sum + parseMoneyToCents(task.estimatedCost),
      0,
    ),
    basis: "work_package",
  };
}

function getPerformanceStatus(spi: number, cpi: number): 'excellent' | 'good' | 'attention' | 'critical' {
  if (spi >= 0.95 && cpi >= 0.95) return 'excellent';
  if (spi >= 0.90 && cpi >= 0.90) return 'good';
  if (spi >= 0.80 && cpi >= 0.80) return 'attention';
  return 'critical';
}

function getRiskLevel(spi: number, cpi: number): 'low' | 'medium' | 'high' | 'critical' {
  const weakerIndex = Math.min(spi, cpi);
  const combinedIndex = (spi + cpi) / 2;
  if (weakerIndex < 0.80) return 'critical';
  if (weakerIndex < 0.90) return 'high';
  if (combinedIndex < 0.95) return 'medium';
  return 'low';
}

export function calculateEarnedValueMetrics(
  tasks: any[],
  options: EarnedValueOptions = {},
): any {
  const calendarMode = options.calendarMode ?? "calendar";
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const authorizedBudget = resolveAuthorizedBudgetCents(safeTasks, options);
  const budgetAtCompletion = centsToDollars(authorizedBudget.cents);

  if (safeTasks.length === 0) {
    return {
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      scheduleVariance: 0,
      costVariance: 0,
      schedulePerformanceIndex: 1.0,
      schedulePerformanceState: "on_plan_prestart" as const,
      schedulePerformanceIndexRaw: null,
      costPerformanceIndex: 1.0,
      costPerformanceState: "no_activity" as const,
      costPerformanceIndexRaw: null,
      budgetAtCompletion,
      budgetAtCompletionBasis: authorizedBudget.basis,
      estimateAtCompletion: budgetAtCompletion,
      varianceAtCompletion: 0,
      toCompletePerformanceIndex: null,
      cashFlowVariance: 0,
      constructionProgress: 0,
      missingActualCostTaskCount: 0,
      hasIncompleteActualCostData: false,
      riskLevel: 'low' as const,
      performanceStatus: 'excellent' as const,
      timelineProgressPercent: 0,
      spi: 1.0,
      cpi: 1.0,
      sv: 0,
      cv: 0,
      progress: 0,
    };
  }

  const now = new Date();
  const currentDate = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    now.getUTCHours(),
    now.getUTCMinutes(),
    now.getUTCSeconds(),
  ));

  let plannedValueCents = 0;
  let earnedValueCents = 0;
  let actualCostCents = 0;
  let missingActualCostTaskCount = 0;
  let earliestStart: Date | null = null;
  let latestEnd: Date | null = null;

  safeTasks.forEach((task: any) => {
    const startDate = parseTaskDateToUtc(task.startDate);
    const endDate = parseTaskDateToUtc(task.endDate);
    const estimatedCostCents = parseMoneyToCents(task.estimatedCost);
    const taskActualCostCents = parseMoneyToCents(task.actualCost);
    const progress = Math.max(0, Math.min(1, (Number(task.progressPercent) || 0) / 100));

    if (progress > 0 && taskActualCostCents <= 0) {
      missingActualCostTaskCount += 1;
    }

    if (startDate && endDate) {
      if (!earliestStart || startDate < earliestStart) earliestStart = startDate;
      if (!latestEnd || endDate > latestEnd) latestEnd = endDate;

      const scheduledProgress = calculatePlannedProgress(
        startDate,
        endDate,
        currentDate,
        calendarMode,
        options.nonWorkingDates,
      );
      plannedValueCents += Math.round(estimatedCostCents * scheduledProgress);
    }

    earnedValueCents += Math.round(estimatedCostCents * progress);
    actualCostCents += taskActualCostCents;
  });

  const plannedValue = centsToDollars(plannedValueCents);
  const earnedValue = centsToDollars(earnedValueCents);
  const actualCost = centsToDollars(actualCostCents);
  // PRECISION POLICY: SV and CV are rounded to whole dollars.  PV, EV, and AC
  // retain cent precision from the internal cents-based accumulator, but
  // variances are intentionally coarsened for dashboard display.  If audit-grade
  // cent-level variance reporting is ever required, remove these Math.round()
  // calls and push formatting to the presentation layer instead.
  const scheduleVariance = Math.round(earnedValue - plannedValue);
  const costVariance = Math.round(earnedValue - actualCost);

  const scheduleResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
  const costResult = computeCostPerformanceIndex(earnedValue, actualCost);
  const schedulePerformanceIndex = scheduleResult.index;
  const costPerformanceIndex = costResult.index;

  const estimateAtCompletion = costPerformanceIndex !== 0
    ? actualCost + ((budgetAtCompletion - earnedValue) / costPerformanceIndex)
    : budgetAtCompletion;
  const varianceAtCompletion = budgetAtCompletion - estimateAtCompletion;

  const tcpiDenominator = budgetAtCompletion - actualCost;
  const toCompletePerformanceIndex = tcpiDenominator > 0
    ? (budgetAtCompletion - earnedValue) / tcpiDenominator
    : null;

  const cashFlowVariance = earnedValue - actualCost;
  const constructionProgress = budgetAtCompletion > 0 ? (earnedValue / budgetAtCompletion) * 100 : 0;
  const hasIncompleteActualCostData = missingActualCostTaskCount > 0;
  const timelineProgressPercent =
    earliestStart && latestEnd
      ? Math.round(
          calculatePlannedProgress(
            earliestStart,
            latestEnd,
            currentDate,
            calendarMode,
            options.nonWorkingDates,
          ) * 1000,
        ) / 10
      : 0;

  return {
    plannedValue,
    earnedValue,
    actualCost,
    scheduleVariance,
    costVariance,
    schedulePerformanceIndex,
    schedulePerformanceState: scheduleResult.state,
    schedulePerformanceIndexRaw: scheduleResult.rawIndex,
    costPerformanceIndex,
    costPerformanceState: costResult.state,
    costPerformanceIndexRaw: costResult.rawIndex,
    budgetAtCompletion,
    budgetAtCompletionBasis: authorizedBudget.basis,
    estimateAtCompletion,
    varianceAtCompletion,
    toCompletePerformanceIndex,
    cashFlowVariance,
    constructionProgress,
    missingActualCostTaskCount,
    hasIncompleteActualCostData,
    riskLevel: getRiskLevel(schedulePerformanceIndex, costPerformanceIndex),
    performanceStatus: getPerformanceStatus(schedulePerformanceIndex, costPerformanceIndex),
    timelineProgressPercent,
    spi: schedulePerformanceIndex,
    cpi: costPerformanceIndex,
    sv: scheduleVariance,
    cv: costVariance,
    progress: constructionProgress,
  };
}
