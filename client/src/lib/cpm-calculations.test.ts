import { describe, expect, it } from "vitest";
import { calculateCPM } from "./cpm-calculations";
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

describe("calculateCPM", () => {
  it("computes total float and free float from successor early starts", () => {
    const result = calculateCPM([
      task({ id: 1, startDate: new Date("2026-01-05"), endDate: new Date("2026-01-06") }),
      task({ id: 2, dependencies: "1", startDate: new Date("2026-01-07"), endDate: new Date("2026-01-08") }),
      task({ id: 3, dependencies: "1", startDate: new Date("2026-01-07"), endDate: new Date("2026-01-12") }),
    ]);

    expect(result.error).toBeNull();
    const byId = new Map(result.tasks.map((entry) => [entry.id, entry]));
    expect(byId.get(1)?.float).toBe(0);
    expect(byId.get(1)?.freeFloat).toBe(0);
    expect(byId.get(2)?.float).toBe(2);
    expect(byId.get(2)?.freeFloat).toBe(2);
    expect(byId.get(3)?.isCritical).toBe(true);
  });

  it("keeps terminal free float tied to the unconstrained project finish", () => {
    const result = calculateCPM([
      task({ id: 1, startDate: new Date("2026-01-05"), endDate: new Date("2026-01-06") }),
      task({ id: 2, dependencies: "1", startDate: new Date("2026-01-07"), endDate: new Date("2026-01-08") }),
    ], {
      requiredFinishDate: new Date("2026-01-16"),
    });

    expect(result.error).toBeNull();
    const terminal = result.tasks.find((entry) => entry.id === 2);
    expect(terminal?.float).toBeGreaterThan(0);
    expect(terminal?.freeFloat).toBe(0);
    expect(terminal?.isCritical).toBe(false);
    expect(terminal?.isDriving).toBe(true);
  });

  it("returns explicit missing dependency metadata before cycle detection", () => {
    const result = calculateCPM([
      task({ id: 1, dependencies: "99" }),
      task({ id: 2, dependencies: "1" }),
    ]);

    expect(result.error).toBe("missing_dependency");
    expect(result.missingDependencyIds).toEqual([99]);
    expect(result.missingDependencies).toEqual([{ taskId: 1, dependencyId: 99 }]);
    expect(result.tasks).toEqual([]);
  });

  it("does not call positive required-finish slack critical", () => {
    const result = calculateCPM([
      task({ id: 1, startDate: new Date("2026-01-05"), endDate: new Date("2026-01-06") }),
      task({ id: 2, dependencies: "1", startDate: new Date("2026-01-07"), endDate: new Date("2026-01-08") }),
    ], {
      requiredFinishDate: new Date("2026-01-20"),
    });

    expect(result.error).toBeNull();
    expect(result.tasks.every((entry) => entry.float > 0)).toBe(true);
    expect(result.tasks.every((entry) => entry.isCritical === false)).toBe(true);
    expect(result.tasks.every((entry) => entry.isDriving === true)).toBe(true);
  });
});
