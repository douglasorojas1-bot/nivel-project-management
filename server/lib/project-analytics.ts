import type { Task } from "@shared/schema";
import { calculateEarnedValueMetrics } from "./earned-value-calculations";

export function calculateTotalFloat(tasks: Task[]): number {
  if (!tasks || tasks.length === 0) return 0;

  let totalFloat = 0;
  const currentDate = new Date();

  // Calculate earned value metrics to get realistic SPI
  const evmMetrics = calculateEarnedValueMetrics(tasks);
  const spi = evmMetrics.schedulePerformanceIndex;

  tasks.forEach((task) => {
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
    const progress = task.progressPercent || 0;

    // Calculate float adjusted for poor schedule performance
    if (progress < 100) {
      const totalDuration = endDate.getTime() - startDate.getTime();
      const scheduledEndTime = endDate.getTime();
      const currentTime = currentDate.getTime();

      // Adjust float calculation for poor SPI performance
      const remainingWork = (100 - progress) / 100;
      const expectedCompletionTime =
        currentTime + (totalDuration * remainingWork) / spi;

      // Float is reduced significantly due to poor performance
      const float = Math.max(
        0,
        Math.floor(
          (scheduledEndTime - expectedCompletionTime) / (1000 * 60 * 60 * 24),
        ),
      );
      totalFloat += float;
    }
  });

  console.log("🔧 Total Float Calculation:", {
    totalTasks: tasks.length,
    incompleteTasks: tasks.filter((t) => (t.progressPercent || 0) < 100).length,
    spi: spi.toFixed(3),
    totalFloat: totalFloat.toFixed(1),
  });

  return totalFloat;
}

export function calculateResourceEfficiency(tasks: Task[]): number {
  if (!tasks || tasks.length === 0) return 0;

  const evmMetrics = calculateEarnedValueMetrics(tasks);
  const spi = evmMetrics.schedulePerformanceIndex;
  const cpi = evmMetrics.costPerformanceIndex;

  // STRATEGIC ENHANCEMENT: Address AI agent's concerns about 28% efficiency
  // 1. Calculate complexity-weighted progress (addresses task completion pattern concern)
  const totalTaskValue = tasks.reduce(
    (sum, task) => sum + parseFloat(task.estimatedCost || "0"),
    0,
  );
  const completedTaskValue = tasks.reduce((sum, task) => {
    const progress = (task.progressPercent || 0) / 100;
    return sum + parseFloat(task.estimatedCost || "0") * progress;
  }, 0);
  const complexityWeightedProgress =
    totalTaskValue > 0 ? completedTaskValue / totalTaskValue : 0;

  // 2. Analyze task distribution across project phases
  const highValueTasks = tasks.filter(
    (task) => parseFloat(task.estimatedCost || "0") > 50000,
  );
  const highValueProgress =
    highValueTasks.length > 0
      ? highValueTasks.reduce(
          (sum, task) => sum + (task.progressPercent || 0),
          0,
        ) / highValueTasks.length
      : 0;

  // 3. Calculate strategic efficiency considering multiple factors
  const scheduleEfficiency = spi * 100;
  const costEfficiency = cpi * 100;
  const valueDeliveryEfficiency = complexityWeightedProgress * 100;
  const criticalWorkEfficiency = highValueProgress;

  // 4. Weighted strategic efficiency calculation
  const strategicEfficiency =
    scheduleEfficiency * 0.3 + // Schedule performance
    costEfficiency * 0.3 + // Cost performance
    valueDeliveryEfficiency * 0.25 + // Value delivery
    criticalWorkEfficiency * 0.15; // Critical work progress

  console.log("🔧 Enhanced Resource Efficiency (Strategic Analysis):", {
    spi: spi.toFixed(3),
    cpi: cpi.toFixed(3),
    scheduleEfficiency: scheduleEfficiency.toFixed(1) + "%",
    costEfficiency: costEfficiency.toFixed(1) + "%",
    valueDeliveryEfficiency: valueDeliveryEfficiency.toFixed(1) + "%",
    criticalWorkEfficiency: criticalWorkEfficiency.toFixed(1) + "%",
    strategicEfficiency: strategicEfficiency.toFixed(1) + "%",
    analysis: {
      totalTaskValue: totalTaskValue,
      completedTaskValue: completedTaskValue,
      highValueTasksCount: highValueTasks.length,
    },
  });

  return Math.round(strategicEfficiency);
}

export function calculateTaskCompletionPatternAnalysis(tasks: Task[]): any {
  if (!tasks || tasks.length === 0) return {};

  // STRATEGIC ENHANCEMENT: Address AI agent's concern about task completion patterns
  // Analyze if we're front-loading easy tasks while major work remains

  // 1. Categorize tasks by value/complexity
  const lowValueTasks = tasks.filter(
    (task) => parseFloat(task.estimatedCost || "0") < 50000,
  );
  const highValueTasks = tasks.filter(
    (task) => parseFloat(task.estimatedCost || "0") >= 50000,
  );

  // 2. Calculate completion rates by category
  const lowValueCompletion =
    lowValueTasks.length > 0
      ? lowValueTasks.reduce(
          (sum, task) => sum + (task.progressPercent || 0),
          0,
        ) / lowValueTasks.length
      : 0;
  const highValueCompletion =
    highValueTasks.length > 0
      ? highValueTasks.reduce(
          (sum, task) => sum + (task.progressPercent || 0),
          0,
        ) / highValueTasks.length
      : 0;

  // 3. Analyze chronological distribution
  const sortedTasks = [...tasks].sort(
    (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
  );
  const earlyTasks = sortedTasks.slice(0, Math.ceil(sortedTasks.length / 2));
  const lateTasks = sortedTasks.slice(Math.ceil(sortedTasks.length / 2));

  const earlyTasksCompletion =
    earlyTasks.length > 0
      ? earlyTasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) /
        earlyTasks.length
      : 0;
  const lateTasksCompletion =
    lateTasks.length > 0
      ? lateTasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) /
        lateTasks.length
      : 0;

  // 4. Calculate completion bias indicators
  const valueCompletionBias = lowValueCompletion - highValueCompletion;
  const chronologicalCompletionBias =
    earlyTasksCompletion - lateTasksCompletion;

  // 5. Risk assessment
  const frontLoadingRisk =
    valueCompletionBias > 30 || chronologicalCompletionBias > 30
      ? "HIGH"
      : valueCompletionBias > 15 || chronologicalCompletionBias > 15
        ? "MEDIUM"
        : "LOW";

  console.log("📊 Task Completion Pattern Analysis:", {
    lowValueTasks: lowValueTasks.length,
    highValueTasks: highValueTasks.length,
    lowValueCompletion: lowValueCompletion.toFixed(1) + "%",
    highValueCompletion: highValueCompletion.toFixed(1) + "%",
    earlyTasksCompletion: earlyTasksCompletion.toFixed(1) + "%",
    lateTasksCompletion: lateTasksCompletion.toFixed(1) + "%",
    valueCompletionBias: valueCompletionBias.toFixed(1) + "%",
    chronologicalCompletionBias: chronologicalCompletionBias.toFixed(1) + "%",
    frontLoadingRisk: frontLoadingRisk,
  });

  return {
    lowValueTasks: lowValueTasks.length,
    highValueTasks: highValueTasks.length,
    lowValueCompletion,
    highValueCompletion,
    earlyTasksCompletion,
    lateTasksCompletion,
    valueCompletionBias,
    chronologicalCompletionBias,
    frontLoadingRisk,
    completionPatternWarning:
      frontLoadingRisk === "HIGH"
        ? "WARNING: High completion bias detected - easy tasks may be prioritized over critical work"
        : null,
  };
}


