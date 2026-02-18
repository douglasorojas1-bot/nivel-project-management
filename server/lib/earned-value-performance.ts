export type SchedulePerformanceState =
  | "computed"
  | "on_plan_prestart"
  | "ahead_prestart";

export interface SchedulePerformanceIndexResult {
  index: number;
  rawIndex: number | null;
  state: SchedulePerformanceState;
}

export type CostPerformanceState =
  | "computed"
  | "missing_actual_cost"
  | "no_activity";

export interface CostPerformanceIndexResult {
  index: number;
  rawIndex: number | null;
  state: CostPerformanceState;
}

export function computeSchedulePerformanceIndex(
  earnedValue: number,
  plannedValue: number,
): SchedulePerformanceIndexResult {
  if (plannedValue > 0) {
    const computed = earnedValue / plannedValue;
    return {
      index: computed,
      rawIndex: computed,
      state: "computed",
    };
  }

  if (earnedValue > 0) {
    return {
      index: 1.0,
      rawIndex: null,
      state: "ahead_prestart",
    };
  }

  return {
    index: 1.0,
    rawIndex: null,
    state: "on_plan_prestart",
  };
}

export function computeCostPerformanceIndex(
  earnedValue: number,
  actualCost: number,
): CostPerformanceIndexResult {
  if (actualCost > 0) {
    const computed = earnedValue / actualCost;
    return {
      index: computed,
      rawIndex: computed,
      state: "computed",
    };
  }

  if (earnedValue > 0) {
    return {
      index: 0,
      rawIndex: null,
      state: "missing_actual_cost",
    };
  }

  return {
    index: 1.0,
    rawIndex: null,
    state: "no_activity",
  };
}
