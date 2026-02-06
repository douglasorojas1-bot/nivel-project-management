import { describe, it, expect } from "vitest";
import {
  runKahnCPM,
  kahnTopologicalSort,
  analyzeCascadeImpact,
  addWorkingDays,
  countWorkingDays,
  getDownstreamTasks,
  getUpstreamTasks,
  type CalendarConfig,
} from "../kahn-cpm-engine";
import type { Task } from "@shared/schema";

// ---------------------------------------------------------------------------
// Test Helpers
// ---------------------------------------------------------------------------

const PROJECT_START = new Date("2024-01-01T00:00:00Z");

/**
 * Creates a minimal Task object for testing purposes.
 * Dates are expressed as "day N" relative to 2024-01-01.
 */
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
    estimatedCost: overrides.estimatedCost ?? "1000",
    actualCost: overrides.actualCost ?? "0",
    progressPercent: overrides.progressPercent ?? 0,
    status: overrides.status ?? "scheduled",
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

// =========================================================================
// Kahn's Topological Sort – Unit Tests
// =========================================================================

describe("kahnTopologicalSort", () => {
  it("sorts a simple linear chain A → B → C", () => {
    const ids = [1, 2, 3];
    const preds = new Map([
      [1, [] as number[]],
      [2, [1]],
      [3, [2]],
    ]);
    const succs = new Map([
      [1, [2]],
      [2, [3]],
      [3, [] as number[]],
    ]);

    const { order, cyclicIds } = kahnTopologicalSort(ids, preds, succs);

    expect(order).toEqual([1, 2, 3]);
    expect(cyclicIds).toEqual([]);
  });

  it("handles parallel independent tasks", () => {
    const ids = [1, 2, 3, 4];
    const preds = new Map([
      [1, [] as number[]],
      [2, [] as number[]],
      [3, [1, 2]],
      [4, [3]],
    ]);
    const succs = new Map([
      [1, [3]],
      [2, [3]],
      [3, [4]],
      [4, [] as number[]],
    ]);

    const { order, cyclicIds } = kahnTopologicalSort(ids, preds, succs);

    expect(cyclicIds).toEqual([]);
    // Both 1 and 2 must come before 3, and 3 before 4
    expect(order.indexOf(1)).toBeLessThan(order.indexOf(3));
    expect(order.indexOf(2)).toBeLessThan(order.indexOf(3));
    expect(order.indexOf(3)).toBeLessThan(order.indexOf(4));
  });

  it("detects a simple cycle (A → B → A)", () => {
    const ids = [1, 2];
    const preds = new Map([
      [1, [2]],
      [2, [1]],
    ]);
    const succs = new Map([
      [1, [2]],
      [2, [1]],
    ]);

    const { order, cyclicIds } = kahnTopologicalSort(ids, preds, succs);

    expect(order).toEqual([]);
    expect(cyclicIds.sort()).toEqual([1, 2]);
  });

  it("detects a cycle in a larger graph while sorting non-cyclic nodes", () => {
    // Graph: 1 → 2 → 3 → 2 (cycle), 1 → 4 (valid)
    const ids = [1, 2, 3, 4];
    const preds = new Map([
      [1, [] as number[]],
      [2, [1, 3]], // cycle: 3 depends on 2 and 2 depends on 3
      [3, [2]],
      [4, [1]],
    ]);
    const succs = new Map([
      [1, [2, 4]],
      [2, [3]],
      [3, [2]],
      [4, [] as number[]],
    ]);

    const { order, cyclicIds } = kahnTopologicalSort(ids, preds, succs);

    // 1 and 4 should be resolved; 2 and 3 are in the cycle
    expect(order).toContain(1);
    expect(order).toContain(4);
    expect(cyclicIds.sort()).toEqual([2, 3]);
  });

  it("handles a single task with no dependencies", () => {
    const ids = [42];
    const preds = new Map([[42, [] as number[]]]);
    const succs = new Map([[42, [] as number[]]]);

    const { order, cyclicIds } = kahnTopologicalSort(ids, preds, succs);

    expect(order).toEqual([42]);
    expect(cyclicIds).toEqual([]);
  });
});

// =========================================================================
// Calendar Utilities
// =========================================================================

describe("Calendar utilities", () => {
  describe("addWorkingDays", () => {
    it("skips weekends when adding days", () => {
      // 2024-01-05 is Friday
      const friday = new Date("2024-01-05T00:00:00Z");
      const result = addWorkingDays(friday, 1);
      // Next working day is Monday 2024-01-08
      expect(result.getDay()).toBe(1); // Monday
      expect(result.getDate()).toBe(8);
    });

    it("skips custom holidays", () => {
      const monday = new Date("2024-01-08T00:00:00Z");
      const calendar: CalendarConfig = {
        holidays: new Set(["2024-01-09"]), // Tuesday is a holiday
      };
      const result = addWorkingDays(monday, 1, calendar);
      // Should skip Tuesday (holiday) and land on Wednesday
      expect(result.getDate()).toBe(10);
    });

    it("returns the same date for zero days", () => {
      const date = new Date("2024-01-15T00:00:00Z");
      const result = addWorkingDays(date, 0);
      expect(result.getTime()).toBe(date.getTime());
    });

    it("moves backward with negative days", () => {
      const wednesday = new Date("2024-01-10T00:00:00Z");
      const result = addWorkingDays(wednesday, -2);
      // Go back 2 working days: Tuesday, Monday → 2024-01-08
      expect(result.getDate()).toBe(8);
    });
  });

  describe("countWorkingDays", () => {
    it("counts only weekdays between two dates", () => {
      const start = new Date("2024-01-01T00:00:00Z"); // Monday
      const end = new Date("2024-01-08T00:00:00Z"); // Monday (next week)
      const count = countWorkingDays(start, end);
      // Jan 2 (Tue), 3 (Wed), 4 (Thu), 5 (Fri), 8 (Mon) = 5
      expect(count).toBe(5);
    });

    it("returns 0 when end <= start", () => {
      const start = new Date("2024-01-10T00:00:00Z");
      const end = new Date("2024-01-05T00:00:00Z");
      expect(countWorkingDays(start, end)).toBe(0);
    });
  });
});

// =========================================================================
// Forward Pass & Backward Pass (via runKahnCPM)
// =========================================================================

describe("runKahnCPM", () => {
  describe("Linear chain (A → B → C)", () => {
    const tasks: Task[] = [
      makeTask({
        id: 1,
        name: "A",
        startDate: "2024-01-01",
        endDate: "2024-01-03",
        dependencies: "",
      }),
      makeTask({
        id: 2,
        name: "B",
        startDate: "2024-01-03",
        endDate: "2024-01-05",
        dependencies: "1",
      }),
      makeTask({
        id: 3,
        name: "C",
        startDate: "2024-01-05",
        endDate: "2024-01-09",
        dependencies: "2",
      }),
    ];

    it("produces correct topological order", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.topologicalOrder).toEqual([1, 2, 3]);
    });

    it("all tasks are on the critical path", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.criticalPath).toEqual([1, 2, 3]);
    });

    it("all tasks have zero total float", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      for (const node of result.nodes) {
        expect(node.totalFloat).toBeCloseTo(0);
      }
    });

    it("EF of last task equals project duration", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      const lastNode = result.nodes.find((n) => n.id === 3)!;
      expect(lastNode.ef).toBe(result.projectDuration);
    });

    it("reports no cyclic tasks", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.cyclicTaskIds).toEqual([]);
    });
  });

  describe("Diamond DAG (A → B, A → C, B → D, C → D)", () => {
    //       ┌─ B (2d) ─┐
    //  A (2d)           D (2d)
    //       └─ C (4d) ─┘
    //
    // Critical path: A → C → D (total = 2+4+2 = 8)
    // B has float = 4 - 2 = 2

    const tasks: Task[] = [
      makeTask({
        id: 1,
        name: "A",
        startDate: "2024-01-01",
        endDate: "2024-01-03",
        dependencies: "",
      }),
      makeTask({
        id: 2,
        name: "B",
        startDate: "2024-01-03",
        endDate: "2024-01-05",
        dependencies: "1",
      }),
      makeTask({
        id: 3,
        name: "C",
        startDate: "2024-01-03",
        endDate: "2024-01-09",
        dependencies: "1",
      }),
      makeTask({
        id: 4,
        name: "D",
        startDate: "2024-01-09",
        endDate: "2024-01-11",
        dependencies: "2,3",
      }),
    ];

    it("identifies C as on the critical path (longer duration)", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.criticalPath).toContain(3);
    });

    it("B has positive total float", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      const nodeB = result.nodes.find((n) => n.id === 2)!;
      expect(nodeB.totalFloat).toBeGreaterThan(0);
      expect(nodeB.isCritical).toBe(false);
    });

    it("A and D are on the critical path", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.criticalPath).toContain(1);
      expect(result.criticalPath).toContain(4);
    });

    it("parallelism factor > 1 (parallel branches)", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.stats.parallelismFactor).toBeGreaterThan(1);
    });
  });

  describe("Independent parallel tasks (no dependencies)", () => {
    const tasks: Task[] = [
      makeTask({
        id: 1,
        name: "X",
        startDate: "2024-01-01",
        endDate: "2024-01-05",
        dependencies: "",
      }),
      makeTask({
        id: 2,
        name: "Y",
        startDate: "2024-01-01",
        endDate: "2024-01-03",
        dependencies: "",
      }),
    ];

    it("both tasks start at ES=0", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      for (const node of result.nodes) {
        expect(node.es).toBe(0);
      }
    });

    it("project duration equals the longest task", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      const maxEF = Math.max(...result.nodes.map((n) => n.ef));
      expect(result.projectDuration).toBe(maxEF);
    });

    it("shorter task has positive float", () => {
      const result = runKahnCPM(tasks, PROJECT_START);
      const nodeY = result.nodes.find((n) => n.id === 2)!;
      expect(nodeY.totalFloat).toBeGreaterThan(0);
    });
  });

  describe("Empty task list", () => {
    it("returns empty result without errors", () => {
      const result = runKahnCPM([], PROJECT_START);
      expect(result.nodes).toEqual([]);
      expect(result.criticalPath).toEqual([]);
      expect(result.projectDuration).toBe(0);
      expect(result.stats.totalTasks).toBe(0);
    });
  });

  describe("Single task", () => {
    it("the single task is the entire critical path", () => {
      const tasks: Task[] = [
        makeTask({
          id: 1,
          name: "Solo",
          startDate: "2024-01-01",
          endDate: "2024-01-05",
        }),
      ];
      const result = runKahnCPM(tasks, PROJECT_START);
      expect(result.criticalPath).toEqual([1]);
      expect(result.nodes[0].totalFloat).toBeCloseTo(0);
    });
  });

  describe("Statistics", () => {
    it("computes correct average float", () => {
      const tasks: Task[] = [
        makeTask({
          id: 1,
          name: "A",
          startDate: "2024-01-01",
          endDate: "2024-01-05",
          dependencies: "",
        }),
        makeTask({
          id: 2,
          name: "B",
          startDate: "2024-01-01",
          endDate: "2024-01-03",
          dependencies: "",
        }),
        makeTask({
          id: 3,
          name: "C",
          startDate: "2024-01-05",
          endDate: "2024-01-09",
          dependencies: "1",
        }),
      ];
      const result = runKahnCPM(tasks, PROJECT_START);
      const floats = result.nodes.map((n) => n.totalFloat);
      const expectedAvg = floats.reduce((a, b) => a + b, 0) / floats.length;
      expect(result.stats.averageFloat).toBeCloseTo(expectedAvg);
    });
  });
});

// =========================================================================
// Cascade Impact Analysis
// =========================================================================

describe("analyzeCascadeImpact", () => {
  const linearTasks: Task[] = [
    makeTask({
      id: 1,
      name: "A",
      startDate: "2024-01-01",
      endDate: "2024-01-03",
      dependencies: "",
    }),
    makeTask({
      id: 2,
      name: "B",
      startDate: "2024-01-03",
      endDate: "2024-01-05",
      dependencies: "1",
    }),
    makeTask({
      id: 3,
      name: "C",
      startDate: "2024-01-05",
      endDate: "2024-01-09",
      dependencies: "2",
    }),
  ];

  it("delaying a critical task delays the entire project", () => {
    const impact = analyzeCascadeImpact(
      linearTasks,
      1, // delay task A
      3, // by 3 working days
      PROJECT_START
    );

    expect(impact.projectDelayDays).toBeGreaterThan(0);
    expect(impact.affectedTasks.length).toBeGreaterThan(0);
  });

  it("returns zero delay when no change is made", () => {
    const impact = analyzeCascadeImpact(
      linearTasks,
      1,
      0, // no delay
      PROJECT_START
    );

    expect(impact.projectDelayDays).toBe(0);
    expect(impact.affectedTasks.length).toBe(0);
  });
});

// =========================================================================
// Graph Traversal Utilities
// =========================================================================

describe("getDownstreamTasks", () => {
  it("finds all transitive successors", () => {
    const succs = new Map([
      [1, [2, 3]],
      [2, [4]],
      [3, [4]],
      [4, [5]],
      [5, [] as number[]],
    ]);

    const downstream = getDownstreamTasks(1, succs);
    expect(downstream.sort()).toEqual([2, 3, 4, 5]);
  });

  it("returns empty for a terminal task", () => {
    const succs = new Map([[1, [] as number[]]]);
    expect(getDownstreamTasks(1, succs)).toEqual([]);
  });
});

describe("getUpstreamTasks", () => {
  it("finds all transitive predecessors", () => {
    const preds = new Map([
      [5, [4]],
      [4, [2, 3]],
      [3, [1]],
      [2, [1]],
      [1, [] as number[]],
    ]);

    const upstream = getUpstreamTasks(5, preds);
    expect(upstream.sort()).toEqual([1, 2, 3, 4]);
  });

  it("returns empty for a root task", () => {
    const preds = new Map([[1, [] as number[]]]);
    expect(getUpstreamTasks(1, preds)).toEqual([]);
  });
});
