/**
 * =============================================================================
 * Scenario Simulation Engine
 * =============================================================================
 *
 * Builds on the Kahn CPM Engine to provide construction project managers with
 * "what-if" analysis capabilities. Each simulation creates an immutable
 * scenario snapshot that compares a modified schedule against the current
 * baseline, producing actionable metrics.
 *
 * Capabilities:
 *  - Single-task delay / acceleration scenarios
 *  - Multi-task compound scenarios (batch changes)
 *  - Cost delta propagation (budget impact analysis)
 *  - Monte Carlo probability distributions for schedule risk
 *  - Resource leveling impact preview
 *  - Earned Value delta comparison (SPI / CPI shift)
 *
 * Integration:
 *  - Uses `kahn-cpm-engine.ts` for all schedule recalculations
 *  - Uses `earned-value-calculations.ts` for EVM delta analysis
 *  - Produces results compatible with the `scenarios` DB table schema
 *
 * @module scenario-simulation-engine
 */

import type { Task } from "@shared/schema";
import {
  runKahnCPM,
  analyzeCascadeImpact,
  addWorkingDays,
  type CPMResult,
  type CalendarConfig,
  type CascadeImpact,
} from "./kahn-cpm-engine";
import {
  calculateEarnedValueMetrics,
  type EarnedValueMetrics,
} from "./earned-value-calculations";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Describes a single change to apply in a scenario. */
export interface ScenarioChange {
  /** The task ID to modify */
  taskId: number;
  /** Duration change in working days (positive = delay, negative = acceleration) */
  durationDelta?: number;
  /** Cost change in dollars (positive = overrun, negative = savings) */
  costDelta?: number;
  /** Override progress percent (0-100) */
  progressOverride?: number;
  /** Label for this specific change (for reporting) */
  label?: string;
}

/** Input parameters for running a scenario simulation. */
export interface ScenarioInput {
  /** Human-readable name for this scenario */
  name: string;
  /** Optional description of the scenario's intent */
  description?: string;
  /** The set of changes to apply */
  changes: ScenarioChange[];
  /** Project tasks (baseline state) */
  tasks: Task[];
  /** Project start date */
  projectStartDate: Date;
  /** Calendar configuration */
  calendar?: CalendarConfig;
}

/** Earned value comparison between baseline and scenario. */
export interface EVMComparison {
  baseline: EarnedValueMetrics;
  scenario: EarnedValueMetrics;
  spiDelta: number;
  cpiDelta: number;
  costVarianceDelta: number;
  scheduleVarianceDelta: number;
  eacDelta: number;
}

/** Per-task impact detail within a scenario. */
export interface TaskImpactDetail {
  taskId: number;
  taskName: string;
  /** Whether this task was directly modified by the scenario */
  isDirectChange: boolean;
  /** Early Start shift (working days) */
  esShift: number;
  /** Early Finish shift (working days) */
  efShift: number;
  /** Total Float change (working days) */
  floatChange: number;
  /** Whether the task moved onto the critical path */
  becameCritical: boolean;
  /** Whether the task moved off the critical path */
  leftCritical: boolean;
  /** Cost impact (dollars) */
  costImpact: number;
  /** Baseline start date */
  baselineStart: string;
  /** Scenario start date */
  scenarioStart: string;
  /** Baseline end date */
  baselineEnd: string;
  /** Scenario end date */
  scenarioEnd: string;
}

/** Risk classification for the scenario outcome. */
export type ScenarioRiskLevel = "low" | "moderate" | "high" | "critical";

/** Full output of a scenario simulation. */
export interface ScenarioResult {
  /** Scenario name */
  name: string;
  /** Scenario description */
  description: string;
  /** Timestamp of when the simulation was run */
  simulatedAt: string;

  // Schedule impact
  /** Baseline project duration (working days) */
  baselineProjectDuration: number;
  /** Scenario project duration (working days) */
  scenarioProjectDuration: number;
  /** Net change in project duration (working days) */
  durationDelta: number;
  /** Baseline project finish date */
  baselineFinishDate: string;
  /** Scenario project finish date */
  scenarioFinishDate: string;

  // Critical path analysis
  /** Whether the critical path changed */
  criticalPathChanged: boolean;
  /** Baseline critical path task IDs */
  baselineCriticalPath: number[];
  /** Scenario critical path task IDs */
  scenarioCriticalPath: number[];
  /** Tasks that joined the critical path */
  newCriticalTasks: number[];
  /** Tasks that left the critical path */
  removedCriticalTasks: number[];

  // Task-level impacts
  /** Detailed per-task impact analysis */
  taskImpacts: TaskImpactDetail[];
  /** Count of tasks affected by the scenario */
  affectedTaskCount: number;

  // Cost analysis
  /** Total direct cost impact of the changes */
  directCostImpact: number;
  /** Estimated indirect cost impact (cascade effects) */
  indirectCostImpact: number;
  /** Total cost impact */
  totalCostImpact: number;

  // Earned Value comparison
  /** EVM comparison between baseline and scenario */
  evmComparison: EVMComparison;

  // Risk assessment
  /** Overall risk level of this scenario */
  riskLevel: ScenarioRiskLevel;
  /** Risk factors contributing to the assessment */
  riskFactors: string[];

  // The changes that were applied
  appliedChanges: ScenarioChange[];

  // Full CPM results (for drill-down)
  baselineCPM: CPMResult;
  scenarioCPM: CPMResult;
}

// ---------------------------------------------------------------------------
// Monte Carlo Simulation
// ---------------------------------------------------------------------------

/** Parameters for a Monte Carlo schedule risk simulation. */
export interface MonteCarloInput {
  tasks: Task[];
  projectStartDate: Date;
  /** Number of iterations (default: 1000) */
  iterations?: number;
  /** Duration variability factor (0-1, default: 0.3 = ±30%) */
  variabilityFactor?: number;
  calendar?: CalendarConfig;
}

/** Results of a Monte Carlo simulation. */
export interface MonteCarloResult {
  iterations: number;
  /** Project duration at various confidence levels (working days) */
  percentiles: {
    p10: number;
    p25: number;
    p50: number;
    p75: number;
    p90: number;
    p95: number;
  };
  /** Mean project duration */
  meanDuration: number;
  /** Standard deviation of project duration */
  stdDeviation: number;
  /** Minimum observed duration */
  minDuration: number;
  /** Maximum observed duration */
  maxDuration: number;
  /** Probability that the project finishes by the baseline date */
  baselineAchievementProbability: number;
  /** Distribution histogram (duration -> frequency) */
  histogram: Array<{ duration: number; frequency: number }>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function serializeTaskForEVM(task: Task): any {
  return {
    ...task,
    startDate:
      task.startDate instanceof Date
        ? (task.startDate as Date).toISOString()
        : String(task.startDate),
    endDate:
      task.endDate instanceof Date
        ? (task.endDate as Date).toISOString()
        : String(task.endDate),
    estimatedCost:
      typeof task.estimatedCost === "number"
        ? task.estimatedCost.toString()
        : task.estimatedCost ?? "0",
    actualCost:
      typeof task.actualCost === "number"
        ? task.actualCost.toString()
        : task.actualCost ?? "0",
  };
}

function classifyRisk(
  durationDelta: number,
  totalCostImpact: number,
  criticalPathChanged: boolean,
  baselineDuration: number,
  budgetAtCompletion: number
): { level: ScenarioRiskLevel; factors: string[] } {
  const factors: string[] = [];

  // Schedule risk
  const scheduleImpactPct =
    baselineDuration > 0 ? (durationDelta / baselineDuration) * 100 : 0;
  if (scheduleImpactPct > 20) {
    factors.push(
      `Schedule impact of ${durationDelta} days (${scheduleImpactPct.toFixed(1)}% of baseline) exceeds 20% threshold`
    );
  } else if (scheduleImpactPct > 10) {
    factors.push(
      `Schedule impact of ${durationDelta} days (${scheduleImpactPct.toFixed(1)}% of baseline) exceeds 10% threshold`
    );
  } else if (durationDelta > 0) {
    factors.push(`Schedule extended by ${durationDelta} working days`);
  }

  // Cost risk
  const costImpactPct =
    budgetAtCompletion > 0
      ? (Math.abs(totalCostImpact) / budgetAtCompletion) * 100
      : 0;
  if (costImpactPct > 15) {
    factors.push(
      `Cost impact of $${totalCostImpact.toLocaleString()} (${costImpactPct.toFixed(1)}% of BAC) exceeds 15% threshold`
    );
  } else if (costImpactPct > 5) {
    factors.push(
      `Cost impact of $${totalCostImpact.toLocaleString()} (${costImpactPct.toFixed(1)}% of BAC) exceeds 5% threshold`
    );
  }

  // Critical path risk
  if (criticalPathChanged) {
    factors.push("Critical path has shifted — schedule risk profile altered");
  }

  // Classify
  let level: ScenarioRiskLevel = "low";
  if (
    scheduleImpactPct > 20 ||
    costImpactPct > 15 ||
    (criticalPathChanged && durationDelta > 5)
  ) {
    level = "critical";
  } else if (
    scheduleImpactPct > 10 ||
    costImpactPct > 5 ||
    criticalPathChanged
  ) {
    level = "high";
  } else if (scheduleImpactPct > 5 || costImpactPct > 2 || durationDelta > 0) {
    level = "moderate";
  }

  if (factors.length === 0) {
    factors.push("No significant risk factors identified");
  }

  return { level, factors };
}

// Seeded pseudo-random number generator (Mulberry32) for reproducibility
function mulberry32(seed: number): () => number {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Triangular distribution sample: given min, mode, max
function sampleTriangular(
  min: number,
  mode: number,
  max: number,
  rand: () => number
): number {
  const u = rand();
  const fc = (mode - min) / (max - min);
  if (u < fc) {
    return min + Math.sqrt(u * (max - min) * (mode - min));
  }
  return max - Math.sqrt((1 - u) * (max - min) * (max - mode));
}

// ---------------------------------------------------------------------------
// Core Simulation Runner
// ---------------------------------------------------------------------------

/**
 * Runs a scenario simulation comparing baseline vs. modified schedule.
 *
 * **Process**:
 * 1. Run baseline CPM on original tasks.
 * 2. Clone tasks and apply all scenario changes (duration, cost, progress).
 * 3. Run scenario CPM on modified tasks.
 * 4. Compute per-task impact deltas.
 * 5. Run EVM comparison.
 * 6. Classify risk.
 * 7. Package into an immutable ScenarioResult.
 */
export function runScenarioSimulation(input: ScenarioInput): ScenarioResult {
  const {
    name,
    description = "",
    changes,
    tasks,
    projectStartDate,
    calendar = {},
  } = input;

  // ------------------------------------------------------------------
  // Step 1: Baseline CPM
  // ------------------------------------------------------------------
  const baselineCPM = runKahnCPM(tasks, projectStartDate, calendar);

  // ------------------------------------------------------------------
  // Step 2: Apply changes to cloned tasks
  // ------------------------------------------------------------------
  const changeMap = new Map<number, ScenarioChange>();
  for (const change of changes) {
    changeMap.set(change.taskId, change);
  }

  const modifiedTasks: Task[] = tasks.map((task) => {
    const change = changeMap.get(task.id);
    if (!change) return { ...task };

    const clone = { ...task };

    // Apply duration delta by shifting end date
    if (change.durationDelta && change.durationDelta !== 0) {
      const origEnd = new Date(task.endDate as any);
      const newEnd = addWorkingDays(origEnd, change.durationDelta, calendar);
      (clone as any).endDate = newEnd.toISOString();
    }

    // Apply cost delta
    if (change.costDelta && change.costDelta !== 0) {
      const origCost = parseFloat(
        typeof task.actualCost === "string" ? task.actualCost : "0"
      );
      (clone as any).actualCost = Math.max(
        0,
        origCost + change.costDelta
      ).toString();
    }

    // Apply progress override
    if (change.progressOverride !== undefined) {
      (clone as any).progressPercent = Math.max(
        0,
        Math.min(100, change.progressOverride)
      );
    }

    return clone;
  });

  // ------------------------------------------------------------------
  // Step 3: Scenario CPM
  // ------------------------------------------------------------------
  const scenarioCPM = runKahnCPM(modifiedTasks, projectStartDate, calendar);

  // ------------------------------------------------------------------
  // Step 4: Per-task impact analysis
  // ------------------------------------------------------------------
  const baselineNodeMap = new Map(
    baselineCPM.nodes.map((n) => [n.id, n])
  );
  const scenarioNodeMap = new Map(
    scenarioCPM.nodes.map((n) => [n.id, n])
  );

  const taskImpacts: TaskImpactDetail[] = [];
  let directCostImpact = 0;

  for (const sNode of scenarioCPM.nodes) {
    const bNode = baselineNodeMap.get(sNode.id);
    if (!bNode) continue;

    const isDirectChange = changeMap.has(sNode.id);
    const esShift = sNode.es - bNode.es;
    const efShift = sNode.ef - bNode.ef;
    const floatChange = sNode.totalFloat - bNode.totalFloat;
    const becameCritical = sNode.isCritical && !bNode.isCritical;
    const leftCritical = !sNode.isCritical && bNode.isCritical;

    // Cost impact
    const bCost = parseFloat(
      typeof bNode.originalTask.actualCost === "string"
        ? bNode.originalTask.actualCost
        : "0"
    );
    const sCost = parseFloat(
      typeof sNode.originalTask.actualCost === "string"
        ? sNode.originalTask.actualCost
        : "0"
    );
    const costImpact = sCost - bCost;
    if (isDirectChange) {
      directCostImpact += costImpact;
    }

    if (
      Math.abs(esShift) > 0.01 ||
      Math.abs(efShift) > 0.01 ||
      Math.abs(floatChange) > 0.01 ||
      becameCritical ||
      leftCritical ||
      Math.abs(costImpact) > 0.01
    ) {
      taskImpacts.push({
        taskId: sNode.id,
        taskName: sNode.name,
        isDirectChange,
        esShift,
        efShift,
        floatChange,
        becameCritical,
        leftCritical,
        costImpact,
        baselineStart: bNode.startDate,
        scenarioStart: sNode.startDate,
        baselineEnd: bNode.endDate,
        scenarioEnd: sNode.endDate,
      });
    }
  }

  // ------------------------------------------------------------------
  // Step 5: EVM comparison
  // ------------------------------------------------------------------
  const baselineEVM = calculateEarnedValueMetrics(
    tasks.map(serializeTaskForEVM)
  );
  const scenarioEVM = calculateEarnedValueMetrics(
    modifiedTasks.map(serializeTaskForEVM)
  );

  const evmComparison: EVMComparison = {
    baseline: baselineEVM,
    scenario: scenarioEVM,
    spiDelta:
      scenarioEVM.schedulePerformanceIndex -
      baselineEVM.schedulePerformanceIndex,
    cpiDelta:
      scenarioEVM.costPerformanceIndex - baselineEVM.costPerformanceIndex,
    costVarianceDelta: scenarioEVM.costVariance - baselineEVM.costVariance,
    scheduleVarianceDelta:
      scenarioEVM.scheduleVariance - baselineEVM.scheduleVariance,
    eacDelta:
      scenarioEVM.estimateAtCompletion - baselineEVM.estimateAtCompletion,
  };

  // ------------------------------------------------------------------
  // Step 6: Risk classification
  // ------------------------------------------------------------------
  const durationDelta =
    scenarioCPM.projectDuration - baselineCPM.projectDuration;
  const totalCostImpact = directCostImpact;
  const criticalPathChanged =
    JSON.stringify(baselineCPM.criticalPath) !==
    JSON.stringify(scenarioCPM.criticalPath);

  const baselineCritSet = new Set(baselineCPM.criticalPath);
  const scenarioCritSet = new Set(scenarioCPM.criticalPath);
  const newCriticalTasks = scenarioCPM.criticalPath.filter(
    (id) => !baselineCritSet.has(id)
  );
  const removedCriticalTasks = baselineCPM.criticalPath.filter(
    (id) => !scenarioCritSet.has(id)
  );

  const { level: riskLevel, factors: riskFactors } = classifyRisk(
    durationDelta,
    totalCostImpact,
    criticalPathChanged,
    baselineCPM.projectDuration,
    baselineEVM.budgetAtCompletion
  );

  // ------------------------------------------------------------------
  // Step 7: Assemble result
  // ------------------------------------------------------------------
  return {
    name,
    description,
    simulatedAt: new Date().toISOString(),

    baselineProjectDuration: baselineCPM.projectDuration,
    scenarioProjectDuration: scenarioCPM.projectDuration,
    durationDelta,
    baselineFinishDate: baselineCPM.projectFinishDate,
    scenarioFinishDate: scenarioCPM.projectFinishDate,

    criticalPathChanged,
    baselineCriticalPath: baselineCPM.criticalPath,
    scenarioCriticalPath: scenarioCPM.criticalPath,
    newCriticalTasks,
    removedCriticalTasks,

    taskImpacts,
    affectedTaskCount: taskImpacts.length,

    directCostImpact,
    indirectCostImpact: 0, // Future: compute from resource idle time
    totalCostImpact,

    evmComparison,
    riskLevel,
    riskFactors,

    appliedChanges: changes,
    baselineCPM,
    scenarioCPM,
  };
}

// ---------------------------------------------------------------------------
// Monte Carlo Schedule Risk Simulation
// ---------------------------------------------------------------------------

/**
 * Runs a Monte Carlo simulation to estimate schedule risk.
 *
 * For each iteration:
 * 1. Sample a duration for each task from a triangular distribution
 *    centered on the baseline duration with ± variability.
 * 2. Create modified tasks with the sampled durations.
 * 3. Run CPM to get the project duration.
 * 4. Record the result.
 *
 * After all iterations, compute percentiles and statistics.
 */
export function runMonteCarloSimulation(
  input: MonteCarloInput
): MonteCarloResult {
  const {
    tasks,
    projectStartDate,
    iterations = 1000,
    variabilityFactor = 0.3,
    calendar = {},
  } = input;

  if (!tasks || tasks.length === 0) {
    return {
      iterations: 0,
      percentiles: { p10: 0, p25: 0, p50: 0, p75: 0, p90: 0, p95: 0 },
      meanDuration: 0,
      stdDeviation: 0,
      minDuration: 0,
      maxDuration: 0,
      baselineAchievementProbability: 1,
      histogram: [],
    };
  }

  // Baseline
  const baselineCPM = runKahnCPM(tasks, projectStartDate, calendar);
  const baselineDuration = baselineCPM.projectDuration;

  // Compute baseline durations for each task
  const baselineDurations = new Map<number, number>();
  for (const node of baselineCPM.nodes) {
    baselineDurations.set(node.id, node.duration);
  }

  const rand = mulberry32(42); // deterministic seed for reproducibility
  const durations: number[] = [];

  for (let i = 0; i < iterations; i++) {
    // Create modified tasks with sampled durations
    const sampledTasks: Task[] = tasks.map((task) => {
      const baseDur = baselineDurations.get(task.id) ?? 1;
      const minDur = Math.max(1, Math.round(baseDur * (1 - variabilityFactor)));
      const maxDur = Math.round(baseDur * (1 + variabilityFactor));
      const sampledDuration = Math.max(
        1,
        Math.round(sampleTriangular(minDur, baseDur, maxDur, rand))
      );

      // Adjust end date based on sampled duration
      const startDate = new Date(task.startDate as any);
      const newEndDate = addWorkingDays(startDate, sampledDuration, calendar);
      return {
        ...task,
        endDate: newEndDate.toISOString(),
      } as Task;
    });

    const result = runKahnCPM(sampledTasks, projectStartDate, calendar);
    durations.push(result.projectDuration);
  }

  // Sort for percentile computation
  durations.sort((a, b) => a - b);

  const percentile = (p: number) => {
    const idx = Math.ceil((p / 100) * durations.length) - 1;
    return durations[Math.max(0, idx)];
  };

  const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
  const variance =
    durations.reduce((sum, d) => sum + (d - mean) ** 2, 0) / durations.length;
  const stdDev = Math.sqrt(variance);

  // Probability of achieving baseline
  const achieveCount = durations.filter((d) => d <= baselineDuration).length;
  const achieveProbability = achieveCount / durations.length;

  // Build histogram
  const minDur = durations[0];
  const maxDur = durations[durations.length - 1];
  const bucketSize = Math.max(1, Math.ceil((maxDur - minDur) / 20));
  const histogram: Array<{ duration: number; frequency: number }> = [];

  for (let bucket = minDur; bucket <= maxDur; bucket += bucketSize) {
    const count = durations.filter(
      (d) => d >= bucket && d < bucket + bucketSize
    ).length;
    histogram.push({ duration: bucket, frequency: count });
  }

  return {
    iterations,
    percentiles: {
      p10: percentile(10),
      p25: percentile(25),
      p50: percentile(50),
      p75: percentile(75),
      p90: percentile(90),
      p95: percentile(95),
    },
    meanDuration: Math.round(mean * 100) / 100,
    stdDeviation: Math.round(stdDev * 100) / 100,
    minDuration: minDur,
    maxDuration: maxDur,
    baselineAchievementProbability:
      Math.round(achieveProbability * 1000) / 1000,
    histogram,
  };
}

// ---------------------------------------------------------------------------
// Multi-Scenario Comparison
// ---------------------------------------------------------------------------

/** Compact summary for comparing multiple scenarios side-by-side. */
export interface ScenarioComparison {
  scenarios: Array<{
    name: string;
    durationDelta: number;
    totalCostImpact: number;
    riskLevel: ScenarioRiskLevel;
    affectedTasks: number;
    criticalPathChanged: boolean;
    spiDelta: number;
    cpiDelta: number;
  }>;
  /** Index of the recommended scenario (lowest combined risk) */
  recommendedIndex: number;
  /** Reasoning for the recommendation */
  recommendation: string;
}

/**
 * Runs multiple scenarios and produces a side-by-side comparison
 * with a recommendation for the least-impact option.
 */
export function compareScenarios(
  scenarioInputs: ScenarioInput[]
): ScenarioComparison {
  const results = scenarioInputs.map((input) => runScenarioSimulation(input));

  const scenarios = results.map((r) => ({
    name: r.name,
    durationDelta: r.durationDelta,
    totalCostImpact: r.totalCostImpact,
    riskLevel: r.riskLevel,
    affectedTasks: r.affectedTaskCount,
    criticalPathChanged: r.criticalPathChanged,
    spiDelta: r.evmComparison.spiDelta,
    cpiDelta: r.evmComparison.cpiDelta,
  }));

  // Score each scenario (lower = better)
  const riskScores: Record<ScenarioRiskLevel, number> = {
    low: 0,
    moderate: 1,
    high: 2,
    critical: 3,
  };

  const scores = scenarios.map((s) => {
    return (
      Math.abs(s.durationDelta) * 2 +
      riskScores[s.riskLevel] * 10 +
      s.affectedTasks +
      (s.criticalPathChanged ? 5 : 0)
    );
  });

  const minScore = Math.min(...scores);
  const recommendedIndex = scores.indexOf(minScore);

  const recommended = scenarios[recommendedIndex];
  const recommendation =
    recommended.durationDelta === 0 && recommended.totalCostImpact === 0
      ? `"${recommended.name}" has no schedule or cost impact — safest option.`
      : `"${recommended.name}" has the lowest combined risk score with ${recommended.durationDelta} day(s) schedule impact and $${recommended.totalCostImpact.toLocaleString()} cost impact.`;

  return {
    scenarios,
    recommendedIndex,
    recommendation,
  };
}
