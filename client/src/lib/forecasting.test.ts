import { describe, expect, it } from "vitest";
import { computeESBreakdown, sCurveFraction } from "./forecasting";

describe("computeESBreakdown", () => {
  it("labels the current earned schedule implementation as an S-curve heuristic", () => {
    const result = computeESBreakdown({
      projectStart: new Date("2026-01-01T00:00:00.000Z"),
      projectEnd: new Date("2026-01-31T00:00:00.000Z"),
      now: new Date("2026-01-16T00:00:00.000Z"),
      BAC: 100000,
      EV: 50000,
      PV: 60000,
    }, [{ id: 1 }]);

    expect(result.hasTaskData).toBe(true);
    expect(result.ES_method).toBe("s_curve_heuristic");
    expect(result.methodLabel).toBe("S-curve model forecast");
    expect(result.ES_method).not.toBe("task_phased_interpolation");
  });

  it("returns S-curve model points instead of claiming task PV interpolation", () => {
    const result = computeESBreakdown({
      projectStart: new Date("2026-01-01T00:00:00.000Z"),
      projectEnd: new Date("2026-01-31T00:00:00.000Z"),
      now: new Date("2026-01-16T00:00:00.000Z"),
      BAC: 200000,
      EV: 100000,
      PV: 90000,
    });

    expect(result.hasTaskData).toBe(false);
    expect(result.interpolationPoints.lower.pv).toBe(
      Math.round(200000 * sCurveFraction(result.interpolationPoints.lower.dayIndex / result.PD)),
    );
    expect(result.interpolationPoints.upper.pv).toBe(
      Math.round(200000 * sCurveFraction(result.interpolationPoints.upper.dayIndex / result.PD)),
    );
  });
});
