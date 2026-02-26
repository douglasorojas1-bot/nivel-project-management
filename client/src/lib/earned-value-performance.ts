// METHODOLOGY POLICY — Neutral Fallback Indexes
//
// When denominators are zero (PV=0 pre-start, AC=0 no spend), the functions
// below return a neutral fallback index (typically 1.0) instead of NaN/Infinity.
// This is a deliberate UX choice so dashboards don't show broken values before
// a project has meaningful data.
//
// Every result carries three fields:
//   index    — the value consumers display (may be a fallback)
//   rawIndex — the mathematically computed value, or null when the formula is
//              undefined (division by zero).  Null signals "this is a fallback."
//   state    — a semantic tag explaining why the value was produced:
//              "computed"           → real EV/PV or EV/AC division
//              "on_plan_prestart"   → PV=0, EV=0 — project hasn't started
//              "ahead_prestart"     → PV=0, EV>0 — work ahead of baseline
//              "no_activity"        → AC=0, EV=0 — no cost activity yet
//              "missing_actual_cost"→ AC=0, EV>0 — earned value with no spend
//
// Consumers MUST check `state !== "computed"` (or `rawIndex === null`) before
// treating the index as literal measured performance.  Fallback values are
// compatibility semantics, not evidence of on-track execution.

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

export function describeSchedulePerformance(
  index: number,
  state?: SchedulePerformanceState | null,
): string {
  if (state === "ahead_prestart") {
    return "Ahead pre-start";
  }
  if (state === "on_plan_prestart") {
    return "Pre-start baseline";
  }
  return `SPI ${index.toFixed(2)}`;
}

export function explainSchedulePerformance(
  index: number,
  state?: SchedulePerformanceState | null,
): string {
  if (state === "ahead_prestart") {
    return "Earned value recorded before planned value started.";
  }
  if (state === "on_plan_prestart") {
    return "No planned or earned value yet for this period.";
  }
  return `SPI ${index.toFixed(2)}`;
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
