import { describe, expect, it } from "vitest";
import { calculateCompleteEarnedValueMetrics } from "./earned-value";
import type { Task } from "@shared/schema";

const task = (overrides: Partial<Task>): Task => ({
  id: overrides.id ?? 1,
  projectId: 1,
  name: overrides.name ?? "Budgeted task",
  description: "test task",
  startDate: overrides.startDate ?? new Date("2026-01-05T00:00:00.000Z"),
  endDate: overrides.endDate ?? new Date("2026-01-10T00:00:00.000Z"),
  baselineStartDate: null,
  baselineEndDate: null,
  estimatedCost: overrides.estimatedCost ?? "100000",
  actualCost: overrides.actualCost ?? "25000",
  progressPercent: overrides.progressPercent ?? 50,
  status: "active",
  statusOverride: null,
  dependencies: null,
  phase: "Other",
  contractor: null,
  subcontractor: null,
  assigneeId: null,
  lastModifiedById: null,
  lastModifiedAt: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  ...overrides,
});

const percentCompleteFromApprovedBac = (earnedValue: number, currentApprovedBudget: number) =>
  currentApprovedBudget > 0 ? Math.round((earnedValue / currentApprovedBudget) * 100) : 0;

describe("approved change order BAC math", () => {
  it("uses additive approved change orders as the BAC basis for EV and percent complete", () => {
    const originalBudget = 100000;
    const approvedAdditiveChangeOrders = 10000;
    const currentApprovedBudget = originalBudget + approvedAdditiveChangeOrders;
    const metrics = calculateCompleteEarnedValueMetrics([task({})], currentApprovedBudget);

    expect(metrics.earnedValue).toBe(55000);
    expect(percentCompleteFromApprovedBac(metrics.earnedValue, currentApprovedBudget)).toBe(50);
  });

  it("uses approved credit change orders as the BAC basis for EV and percent complete", () => {
    const originalBudget = 100000;
    const approvedCreditChangeOrders = -10000;
    const currentApprovedBudget = originalBudget + approvedCreditChangeOrders;
    const metrics = calculateCompleteEarnedValueMetrics([task({})], currentApprovedBudget);

    expect(metrics.earnedValue).toBe(45000);
    expect(percentCompleteFromApprovedBac(metrics.earnedValue, currentApprovedBudget)).toBe(50);
  });
});
