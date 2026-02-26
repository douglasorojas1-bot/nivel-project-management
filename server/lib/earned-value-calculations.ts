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
  // PMI PMBOK 7th Edition & Construction Industry Standards
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  varianceAtCompletion: number;
  toCompletePerformanceIndex: number | null;
  // Real Estate & Construction specific metrics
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

export function calculateEarnedValueMetrics(
  tasks: any[],
  options: EarnedValueOptions = {},
): any {
  const calendarMode = options.calendarMode ?? "calendar";
  if (!tasks || tasks.length === 0) {
    return {
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      scheduleVariance: 0,
      costVariance: 0,
      schedulePerformanceIndex: 1.0, // PMI/AACE compliant neutral fallback
      schedulePerformanceState: "on_plan_prestart" as const,
      schedulePerformanceIndexRaw: null,
      costPerformanceIndex: 1.0,     // PMI/AACE compliant neutral fallback
      costPerformanceState: "no_activity" as const,
      costPerformanceIndexRaw: null,
      // PMI PMBOK 7th Edition Advanced Metrics
      budgetAtCompletion: 0,
      estimateAtCompletion: 0,
      varianceAtCompletion: 0,
      toCompletePerformanceIndex: null,
      // Construction & Real Estate Industry Metrics
      cashFlowVariance: 0,
      constructionProgress: 0,
      missingActualCostTaskCount: 0,
      hasIncompleteActualCostData: false,
      riskLevel: 'low' as const,
      performanceStatus: 'excellent' as const,
      timelineProgressPercent: 0,
      // Additional properties for baseline compatibility
      spi: 1.0,
      cpi: 1.0,
      sv: 0,
      cv: 0,
      progress: 0
    };
  }

  // Timezone Fix: Use UTC dates for consistent calculations
  const currentDate = new Date(Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
    new Date().getUTCHours(),
    new Date().getUTCMinutes(),
    new Date().getUTCSeconds()
  ));
  let plannedValueCents = 0;
  let earnedValueCents = 0;
  let actualCostCents = 0;
  let missingActualCostTaskCount = 0;

  const parseTaskDateToUtc = (dateString: string): Date => {
    const date = new Date(dateString);
    return new Date(Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    ));
  };

  let earliestStart: Date | null = null;
  let latestEnd: Date | null = null;

  tasks.forEach((task: any) => {
    const startDate = parseTaskDateToUtc(task.startDate);
    const endDate = parseTaskDateToUtc(task.endDate);
    const estimatedCostCents = parseMoneyToCents(task.estimatedCost);
    const taskActualCostCents = parseMoneyToCents(task.actualCost);
    const progress = (task.progressPercent || 0) / 100;

    if (progress > 0 && taskActualCostCents <= 0) {
      missingActualCostTaskCount += 1;
    }

    if (!earliestStart || startDate < earliestStart) earliestStart = startDate;
    if (!latestEnd || endDate > latestEnd) latestEnd = endDate;

    // PV calculation uses configurable calendar mode (calendar vs business).
    const scheduledProgress = calculatePlannedProgress(
      startDate,
      endDate,
      currentDate,
      calendarMode,
      options.nonWorkingDates,
    );
    plannedValueCents += Math.round(estimatedCostCents * scheduledProgress);

    // Calculate Earned Value (EV)
    earnedValueCents += Math.round(estimatedCostCents * progress);

    // Calculate Actual Cost (AC)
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
  
  // PMI PMBOK 7th Edition & AACE International Standards
  const scheduleResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
  const costResult = computeCostPerformanceIndex(earnedValue, actualCost);
  const schedulePerformanceIndex = scheduleResult.index;
  const costPerformanceIndex = costResult.index;

  // Advanced EVM Calculations per PMI Standards
  const totalBudgetCents = tasks.reduce(
    (sum, task) => sum + parseMoneyToCents(task.estimatedCost),
    0,
  );
  const totalBudget = centsToDollars(totalBudgetCents);
  const budgetAtCompletion = totalBudget;

  // EAC = AC + (BAC − EV) / CPI — guard against CPI = 0 (no earned value yet)
  const estimateAtCompletion = costPerformanceIndex !== 0
    ? actualCost + ((budgetAtCompletion - earnedValue) / costPerformanceIndex)
    : budgetAtCompletion; // When CPI=0, fall back to the original budget

  const varianceAtCompletion = budgetAtCompletion - estimateAtCompletion;

  // TCPI = (BAC − EV) / (BAC − AC)
  // If BAC − AC <= 0, the BAC target is mathematically unachievable.
  const tcpiDenominator = budgetAtCompletion - actualCost;
  const toCompletePerformanceIndex = tcpiDenominator > 0
    ? (budgetAtCompletion - earnedValue) / tcpiDenominator
    : null;

  // Construction Industry Performance Assessment (AACE/PMI Standards)
  const getPerformanceStatus = (spi: number, cpi: number): 'excellent' | 'good' | 'attention' | 'critical' => {
    // AACE International recommended thresholds for construction projects
    if (spi >= 0.95 && cpi >= 0.95) return 'excellent';
    if (spi >= 0.90 && cpi >= 0.90) return 'good';
    if (spi >= 0.80 && cpi >= 0.80) return 'attention';
    return 'critical';
  };

  const getRiskLevel = (spi: number, cpi: number): 'low' | 'medium' | 'high' | 'critical' => {
    // Construction industry risk assessment per AACE standards
    const combinedIndex = (spi + cpi) / 2;
    if (combinedIndex >= 0.95) return 'low';
    if (combinedIndex >= 0.90) return 'medium';
    if (combinedIndex >= 0.80) return 'high';
    return 'critical';
  };

  // Real Estate & Construction specific calculations
  const cashFlowVariance = earnedValue - actualCost; // Same as CV but emphasized for construction
  const constructionProgress = totalBudget > 0 ? (earnedValue / totalBudget) * 100 : 0;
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
    // PMI PMBOK 7th Edition Advanced Metrics
    budgetAtCompletion,
    estimateAtCompletion,
    varianceAtCompletion,
    toCompletePerformanceIndex,
    // Construction & Real Estate Industry Metrics
    cashFlowVariance,
    constructionProgress,
    missingActualCostTaskCount,
    hasIncompleteActualCostData,
    riskLevel: getRiskLevel(schedulePerformanceIndex, costPerformanceIndex),
    performanceStatus: getPerformanceStatus(schedulePerformanceIndex, costPerformanceIndex),
    timelineProgressPercent,
    // Add shorthand properties for baseline compatibility
    spi: schedulePerformanceIndex,
    cpi: costPerformanceIndex,
    sv: scheduleVariance,
    cv: costVariance,
    progress: constructionProgress
  };
}