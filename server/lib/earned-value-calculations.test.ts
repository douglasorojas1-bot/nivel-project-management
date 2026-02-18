import { describe, expect, it } from "vitest";
import { calculateEarnedValueMetrics } from "./earned-value-calculations";

const makeTask = (
  estimatedCost: string,
  actualCost: string,
  progressPercent: number,
) => ({
  id: 1,
  name: "Task",
  startDate: "2026-01-01T00:00:00.000Z",
  endDate: "2026-12-31T00:00:00.000Z",
  estimatedCost,
  actualCost,
  progressPercent,
});

describe("calculateEarnedValueMetrics TCPI handling", () => {
  it("returns null when actual cost exceeds budget (unachievable BAC target)", () => {
    const tasks = [makeTask("100000", "110000", 60)];
    const metrics = calculateEarnedValueMetrics(tasks);

    expect(metrics.toCompletePerformanceIndex).toBeNull();
  });

  it("returns null when budget is fully spent", () => {
    const tasks = [makeTask("100000", "100000", 50)];
    const metrics = calculateEarnedValueMetrics(tasks);

    expect(metrics.toCompletePerformanceIndex).toBeNull();
  });

  it("returns finite TCPI when BAC target is still achievable", () => {
    const tasks = [makeTask("100000", "40000", 50)];
    const metrics = calculateEarnedValueMetrics(tasks);

    expect(metrics.toCompletePerformanceIndex).toBeCloseTo(0.833333, 5);
  });

  it("keeps money math stable for decimal inputs", () => {
    const tasks = [
      makeTask("0.10", "0.10", 100),
      makeTask("0.20", "0.20", 100),
    ];
    const metrics = calculateEarnedValueMetrics(tasks);

    expect(metrics.budgetAtCompletion).toBe(0.3);
    expect(metrics.earnedValue).toBe(0.3);
    expect(metrics.actualCost).toBe(0.3);
    expect(metrics.costVariance).toBe(0);
  });
});
