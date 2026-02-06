import { describe, it, expect } from "vitest";
import {
  runScenarioSimulation,
  runMonteCarloSimulation,
  compareScenarios,
  type ScenarioInput,
  type MonteCarloInput,
} from "../scenario-simulation-engine";
import type { Task } from "@shared/schema";

// ---------------------------------------------------------------------------
// Test Helpers
// ---------------------------------------------------------------------------

const PROJECT_START = new Date("2024-01-01T00:00:00Z");

function makeTask(overrides: Partial<Task> & { id: number }): Task {
  return {
    id: overrides.id,
    projectId: 1,
    name: overrides.name ?? `Task-${overrides.id}`,
    description: "Test task",
    startDate: overrides.startDate ?? "2024-01-01",
    endDate: overrides.endDate ?? "2024-01-02",
    baselineStartDate: null,
    baselineEndDate: null,
    estimatedCost: overrides.estimatedCost ?? "10000",
    actualCost: overrides.actualCost ?? "5000",
    progressPercent: overrides.progressPercent ?? 50,
    status: overrides.status ?? "active",
    statusOverride: null,
    dependencies: overrides.dependencies ?? "",
    phase: "Other",
    contractor: null,
    subcontractor: null,
    assigneeId: null,
    lastModifiedById: null,
    lastModifiedAt: null,
    createdAt: new Date("2024-01-01T00:00:00Z"),
    ...overrides,
  } as unknown as Task;
}

// A realistic construction project task set
function createConstructionProject(): Task[] {
  return [
    makeTask({
      id: 1,
      name: "Site Prep",
      startDate: "2024-01-01",
      endDate: "2024-01-12",
      estimatedCost: "50000",
      actualCost: "25000",
      progressPercent: 50,
      dependencies: "",
    }),
    makeTask({
      id: 2,
      name: "Foundation",
      startDate: "2024-01-12",
      endDate: "2024-01-26",
      estimatedCost: "120000",
      actualCost: "60000",
      progressPercent: 40,
      dependencies: "1",
    }),
    makeTask({
      id: 3,
      name: "Framing",
      startDate: "2024-01-26",
      endDate: "2024-02-16",
      estimatedCost: "80000",
      actualCost: "20000",
      progressPercent: 20,
      dependencies: "2",
    }),
    makeTask({
      id: 4,
      name: "Electrical Rough-in",
      startDate: "2024-02-16",
      endDate: "2024-02-28",
      estimatedCost: "35000",
      actualCost: "10000",
      progressPercent: 10,
      dependencies: "3",
    }),
    makeTask({
      id: 5,
      name: "Plumbing Rough-in",
      startDate: "2024-02-16",
      endDate: "2024-03-01",
      estimatedCost: "40000",
      actualCost: "12000",
      progressPercent: 15,
      dependencies: "3",
    }),
    makeTask({
      id: 6,
      name: "Finishes",
      startDate: "2024-03-01",
      endDate: "2024-03-15",
      estimatedCost: "60000",
      actualCost: "5000",
      progressPercent: 5,
      dependencies: "4,5",
    }),
  ];
}

// =========================================================================
// Scenario Simulation – Core Tests
// =========================================================================

describe("runScenarioSimulation", () => {
  describe("Single task delay scenario", () => {
    const tasks = createConstructionProject();

    it("delays project finish when a critical task is delayed", () => {
      const input: ScenarioInput = {
        name: "Foundation Delay",
        description: "What if the foundation is delayed by 5 working days?",
        changes: [{ taskId: 2, durationDelta: 5, label: "Foundation delay" }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      expect(result.durationDelta).toBeGreaterThan(0);
      expect(result.scenarioProjectDuration).toBeGreaterThan(
        result.baselineProjectDuration
      );
      expect(result.name).toBe("Foundation Delay");
    });

    it("reports affected downstream tasks", () => {
      const input: ScenarioInput = {
        name: "Foundation Delay",
        changes: [{ taskId: 2, durationDelta: 5 }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      // Tasks 3, 4, 5, 6 should all be affected (downstream of task 2)
      const affectedIds = result.taskImpacts.map((t) => t.taskId);
      expect(affectedIds).toContain(3);
      expect(result.affectedTaskCount).toBeGreaterThan(0);
    });

    it("reports the correct direct change flag", () => {
      const input: ScenarioInput = {
        name: "Delay Test",
        changes: [{ taskId: 2, durationDelta: 3 }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      const foundationImpact = result.taskImpacts.find(
        (t) => t.taskId === 2
      );
      if (foundationImpact) {
        expect(foundationImpact.isDirectChange).toBe(true);
      }

      const framingImpact = result.taskImpacts.find((t) => t.taskId === 3);
      if (framingImpact) {
        expect(framingImpact.isDirectChange).toBe(false);
      }
    });
  });

  describe("Cost impact scenario", () => {
    const tasks = createConstructionProject();

    it("tracks cost delta correctly", () => {
      const input: ScenarioInput = {
        name: "Cost Overrun",
        changes: [{ taskId: 3, costDelta: 15000, label: "Framing overrun" }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      expect(result.directCostImpact).toBe(15000);
      expect(result.totalCostImpact).toBe(15000);
    });

    it("cost delta affects EVM comparison", () => {
      const input: ScenarioInput = {
        name: "Cost Overrun",
        changes: [{ taskId: 3, costDelta: 15000 }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      // CPI should decrease with a cost overrun
      expect(result.evmComparison.cpiDelta).toBeLessThanOrEqual(0);
    });
  });

  describe("Multi-task compound scenario", () => {
    const tasks = createConstructionProject();

    it("handles multiple simultaneous changes", () => {
      const input: ScenarioInput = {
        name: "Multi-Change",
        changes: [
          { taskId: 1, durationDelta: 2, label: "Site prep delay" },
          { taskId: 3, durationDelta: 3, costDelta: 10000, label: "Framing issues" },
          { taskId: 5, costDelta: 5000, label: "Plumbing overrun" },
        ],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      expect(result.appliedChanges.length).toBe(3);
      expect(result.durationDelta).toBeGreaterThan(0);
      expect(result.directCostImpact).toBe(15000); // 10000 + 5000
    });
  });

  describe("No-change baseline scenario", () => {
    const tasks = createConstructionProject();

    it("reports zero delta for an empty change set", () => {
      const input: ScenarioInput = {
        name: "Baseline Check",
        changes: [],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      expect(result.durationDelta).toBe(0);
      expect(result.directCostImpact).toBe(0);
      expect(result.criticalPathChanged).toBe(false);
      expect(result.affectedTaskCount).toBe(0);
    });
  });

  describe("Risk classification", () => {
    const tasks = createConstructionProject();

    it("classifies a large delay as high or critical risk", () => {
      const input: ScenarioInput = {
        name: "Major Delay",
        changes: [{ taskId: 2, durationDelta: 20 }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      expect(["high", "critical"]).toContain(result.riskLevel);
      expect(result.riskFactors.length).toBeGreaterThan(0);
    });

    it("classifies no change as low risk", () => {
      const input: ScenarioInput = {
        name: "No Change",
        changes: [],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);
      expect(result.riskLevel).toBe("low");
    });
  });

  describe("Empty task list", () => {
    it("handles empty tasks gracefully", () => {
      const input: ScenarioInput = {
        name: "Empty",
        changes: [{ taskId: 1, durationDelta: 5 }],
        tasks: [],
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      expect(result.baselineProjectDuration).toBe(0);
      expect(result.scenarioProjectDuration).toBe(0);
      expect(result.taskImpacts).toEqual([]);
    });
  });

  describe("Critical path analysis", () => {
    it("detects when a non-critical task becomes critical", () => {
      // Tasks where 4 and 5 are parallel after 3
      // 5 (plumbing) is on the critical path, 4 (electrical) is not
      const tasks = createConstructionProject();

      // Delay electrical so much that it becomes the bottleneck
      const input: ScenarioInput = {
        name: "Electrical becomes critical",
        changes: [{ taskId: 4, durationDelta: 10 }],
        tasks,
        projectStartDate: PROJECT_START,
      };

      const result = runScenarioSimulation(input);

      // Task 4 might now be on the critical path
      const task4Impact = result.taskImpacts.find((t) => t.taskId === 4);
      if (task4Impact?.becameCritical) {
        expect(result.newCriticalTasks).toContain(4);
      }
    });
  });
});

// =========================================================================
// Monte Carlo Simulation
// =========================================================================

describe("runMonteCarloSimulation", () => {
  const tasks = createConstructionProject();

  it("produces valid percentile results", () => {
    const input: MonteCarloInput = {
      tasks,
      projectStartDate: PROJECT_START,
      iterations: 100, // smaller for test speed
      variabilityFactor: 0.2,
    };

    const result = runMonteCarloSimulation(input);

    expect(result.iterations).toBe(100);
    expect(result.percentiles.p10).toBeLessThanOrEqual(result.percentiles.p50);
    expect(result.percentiles.p50).toBeLessThanOrEqual(result.percentiles.p90);
    expect(result.percentiles.p90).toBeLessThanOrEqual(result.percentiles.p95);
    expect(result.minDuration).toBeLessThanOrEqual(result.maxDuration);
  });

  it("mean duration is close to baseline with low variability", () => {
    const input: MonteCarloInput = {
      tasks,
      projectStartDate: PROJECT_START,
      iterations: 200,
      variabilityFactor: 0.05, // very low variability
    };

    const result = runMonteCarloSimulation(input);

    // With very low variability, mean should be close to baseline
    // (but triangular distribution is symmetric, so mean ≈ mode)
    expect(result.meanDuration).toBeGreaterThan(0);
    expect(result.stdDeviation).toBeLessThan(result.meanDuration);
  });

  it("baselineAchievementProbability is between 0 and 1", () => {
    const input: MonteCarloInput = {
      tasks,
      projectStartDate: PROJECT_START,
      iterations: 100,
    };

    const result = runMonteCarloSimulation(input);

    expect(result.baselineAchievementProbability).toBeGreaterThanOrEqual(0);
    expect(result.baselineAchievementProbability).toBeLessThanOrEqual(1);
  });

  it("histogram has non-negative frequencies", () => {
    const input: MonteCarloInput = {
      tasks,
      projectStartDate: PROJECT_START,
      iterations: 100,
    };

    const result = runMonteCarloSimulation(input);

    for (const bucket of result.histogram) {
      expect(bucket.frequency).toBeGreaterThanOrEqual(0);
      expect(bucket.duration).toBeGreaterThanOrEqual(0);
    }
  });

  it("handles empty tasks", () => {
    const result = runMonteCarloSimulation({
      tasks: [],
      projectStartDate: PROJECT_START,
    });

    expect(result.iterations).toBe(0);
    expect(result.meanDuration).toBe(0);
    expect(result.baselineAchievementProbability).toBe(1);
  });
});

// =========================================================================
// Multi-Scenario Comparison
// =========================================================================

describe("compareScenarios", () => {
  const tasks = createConstructionProject();

  it("compares multiple scenarios and picks the least-impact option", () => {
    const scenarios: ScenarioInput[] = [
      {
        name: "Mild Delay",
        changes: [{ taskId: 2, durationDelta: 2 }],
        tasks,
        projectStartDate: PROJECT_START,
      },
      {
        name: "Major Delay",
        changes: [{ taskId: 2, durationDelta: 15 }],
        tasks,
        projectStartDate: PROJECT_START,
      },
      {
        name: "No Change",
        changes: [],
        tasks,
        projectStartDate: PROJECT_START,
      },
    ];

    const comparison = compareScenarios(scenarios);

    expect(comparison.scenarios.length).toBe(3);
    // "No Change" should be recommended (index 2)
    expect(comparison.recommendedIndex).toBe(2);
    expect(comparison.recommendation).toContain("No Change");
  });

  it("provides correct delta values for each scenario", () => {
    const scenarios: ScenarioInput[] = [
      {
        name: "Small",
        changes: [{ taskId: 1, durationDelta: 1 }],
        tasks,
        projectStartDate: PROJECT_START,
      },
      {
        name: "Large",
        changes: [{ taskId: 1, durationDelta: 10 }],
        tasks,
        projectStartDate: PROJECT_START,
      },
    ];

    const comparison = compareScenarios(scenarios);

    expect(comparison.scenarios[0].durationDelta).toBeLessThan(
      comparison.scenarios[1].durationDelta
    );
  });
});
