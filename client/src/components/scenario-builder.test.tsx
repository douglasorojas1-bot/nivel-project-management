import { describe, expect, it } from "vitest";
import { buildScenarioTimeline } from "./scenario-builder";
import type { Task } from "@shared/schema";

const task = (overrides: Partial<Task>): Task => ({
  id: overrides.id ?? 1,
  projectId: 1,
  name: overrides.name ?? `Task ${overrides.id ?? 1}`,
  description: "test task",
  startDate: overrides.startDate ?? new Date("2026-01-05T00:00:00.000Z"),
  endDate: overrides.endDate ?? new Date("2026-01-06T00:00:00.000Z"),
  baselineStartDate: null,
  baselineEndDate: null,
  estimatedCost: "1000",
  actualCost: "0",
  progressPercent: 0,
  status: "scheduled",
  statusOverride: null,
  dependencies: overrides.dependencies ?? null,
  phase: "Other",
  contractor: null,
  subcontractor: null,
  assigneeId: null,
  lastModifiedById: null,
  lastModifiedAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  ...overrides,
});

const baselineOffsets = new Map<number, number>([
  [1, 0],
  [2, 1],
  [3, 2],
]);

describe("buildScenarioTimeline", () => {
  it("blocks missing dependency graphs without fallback baseline dates", () => {
    const result = buildScenarioTimeline(
      [task({ id: 1 }), task({ id: 2, dependencies: "99" })],
      new Map(),
      new Date("2026-01-05T00:00:00.000Z"),
      baselineOffsets,
    );

    expect(result.validation.valid).toBe(false);
    expect(result.validation.type).toBe("missing_dependency");
    expect(result.validation.missingDependencies).toEqual([
      { taskId: 2, dependencyId: 99 },
    ]);
    expect(result.unresolvedTaskIds).toEqual([2]);
    expect(result.schedule.size).toBe(0);
  });

  it("blocks circular dependency graphs separately from missing dependencies", () => {
    const result = buildScenarioTimeline(
      [task({ id: 1, dependencies: "2" }), task({ id: 2, dependencies: "1" })],
      new Map(),
      new Date("2026-01-05T00:00:00.000Z"),
      baselineOffsets,
    );

    expect(result.validation.valid).toBe(false);
    expect(result.validation.type).toBe("circular_dependency");
    expect(result.validation.missingDependencies).toEqual([]);
    expect(result.unresolvedTaskIds.sort()).toEqual([1, 2]);
    expect(result.schedule.size).toBe(0);
  });
});
