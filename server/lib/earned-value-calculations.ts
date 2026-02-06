// Server-side centralized EVM calculations
// Single source of truth for all Earned Value Management calculations

export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
  // PMI PMBOK 7th Edition & Construction Industry Standards
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  varianceAtCompletion: number;
  toCompletePerformanceIndex: number;
  // Real Estate & Construction specific metrics
  cashFlowVariance: number;
  constructionProgress: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  performanceStatus: 'excellent' | 'good' | 'attention' | 'critical';
}

export function calculateEarnedValueMetrics(tasks: any[]): any {
  if (!tasks || tasks.length === 0) {
    return {
      plannedValue: 0,
      earnedValue: 0,
      actualCost: 0,
      scheduleVariance: 0,
      costVariance: 0,
      schedulePerformanceIndex: 1.0, // PMI/AACE compliant neutral fallback
      costPerformanceIndex: 1.0,     // PMI/AACE compliant neutral fallback
      // PMI PMBOK 7th Edition Advanced Metrics
      budgetAtCompletion: 0,
      estimateAtCompletion: 0,
      varianceAtCompletion: 0,
      toCompletePerformanceIndex: 1.0,
      // Construction & Real Estate Industry Metrics
      cashFlowVariance: 0,
      constructionProgress: 0,
      riskLevel: 'low' as const,
      performanceStatus: 'excellent' as const,
      // Additional properties for baseline compatibility
      spi: 1.0,
      cpi: 1.0,
      sv: 0,
      cv: 0,
      progress: 0
    };
  }

  // Timezone Fix: Use UTC dates for consistent calculations
  const currentDate = new Date(Date.UTC(
    new Date().getUTCFullYear(),
    new Date().getUTCMonth(),
    new Date().getUTCDate(),
    new Date().getUTCHours(),
    new Date().getUTCMinutes(),
    new Date().getUTCSeconds()
  ));
  let plannedValue = 0;
  let earnedValue = 0;
  let actualCost = 0;

  const parseTaskDateToUtc = (dateString: string): Date => {
    const date = new Date(dateString);
    return new Date(Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    ));
  };

  tasks.forEach((task: any) => {
    const startDate = parseTaskDateToUtc(task.startDate);
    const endDate = parseTaskDateToUtc(task.endDate);
    const estimatedCost = parseFloat(task.estimatedCost || "0");
    const taskActualCost = parseFloat(task.actualCost || "0");
    const progress = (task.progressPercent || 0) / 100;

    // CORRECT PV CALCULATION: Task-by-task based on individual schedules
    const taskDuration = endDate.getTime() - startDate.getTime();
    if (currentDate >= endDate) {
      // Task was scheduled to be finished by now
      plannedValue += estimatedCost;
    } else if (currentDate > startDate && taskDuration > 0) {
      // Task is in progress, calculate planned progress based on time elapsed
      const elapsedTaskTime = currentDate.getTime() - startDate.getTime();
      const scheduledProgress = elapsedTaskTime / taskDuration;
      plannedValue += estimatedCost * scheduledProgress;
    }
    // If task is scheduled for the future (currentDate < startDate), PV contribution is 0

    // Calculate Earned Value (EV)
    earnedValue += estimatedCost * progress;

    // Calculate Actual Cost (AC)
    actualCost += taskActualCost;
  });

  const scheduleVariance = Math.round(earnedValue - plannedValue);
  const costVariance = Math.round(earnedValue - actualCost);
  
  // PMI PMBOK 7th Edition & AACE International Standards
  const schedulePerformanceIndex = plannedValue > 0 ? earnedValue / plannedValue : 1.0;
  const costPerformanceIndex = actualCost > 0 ? earnedValue / actualCost : 1.0;

  // Advanced EVM Calculations per PMI Standards
  const totalBudget = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0);
  const budgetAtCompletion = totalBudget;

  // EAC = AC + (BAC − EV) / CPI — guard against CPI = 0 (no earned value yet)
  const estimateAtCompletion = costPerformanceIndex !== 0
    ? actualCost + ((budgetAtCompletion - earnedValue) / costPerformanceIndex)
    : budgetAtCompletion; // When CPI=0, fall back to the original budget

  const varianceAtCompletion = budgetAtCompletion - estimateAtCompletion;

  // TCPI = (BAC − EV) / (BAC − AC) — guard against BAC = AC (budget fully spent)
  const tcpiDenominator = budgetAtCompletion - actualCost;
  const toCompletePerformanceIndex = tcpiDenominator !== 0
    ? (budgetAtCompletion - earnedValue) / tcpiDenominator
    : 0; // When budget fully spent, TCPI is unachievable — return 0

  // Construction Industry Performance Assessment (AACE/PMI Standards)
  const getPerformanceStatus = (spi: number, cpi: number): 'excellent' | 'good' | 'attention' | 'critical' => {
    // AACE International recommended thresholds for construction projects
    if (spi >= 0.95 && cpi >= 0.95) return 'excellent';
    if (spi >= 0.90 && cpi >= 0.90) return 'good';
    if (spi >= 0.80 && cpi >= 0.80) return 'attention';
    return 'critical';
  };

  const getRiskLevel = (spi: number, cpi: number): 'low' | 'medium' | 'high' | 'critical' => {
    // Construction industry risk assessment per AACE standards
    const combinedIndex = (spi + cpi) / 2;
    if (combinedIndex >= 0.95) return 'low';
    if (combinedIndex >= 0.90) return 'medium';
    if (combinedIndex >= 0.80) return 'high';
    return 'critical';
  };

  // Real Estate & Construction specific calculations
  const cashFlowVariance = earnedValue - actualCost; // Same as CV but emphasized for construction
  const constructionProgress = totalBudget > 0 ? (earnedValue / totalBudget) * 100 : 0;

  return {
    plannedValue,
    earnedValue,
    actualCost,
    scheduleVariance,
    costVariance,
    schedulePerformanceIndex,
    costPerformanceIndex,
    // PMI PMBOK 7th Edition Advanced Metrics
    budgetAtCompletion,
    estimateAtCompletion,
    varianceAtCompletion,
    toCompletePerformanceIndex,
    // Construction & Real Estate Industry Metrics
    cashFlowVariance,
    constructionProgress,
    riskLevel: getRiskLevel(schedulePerformanceIndex, costPerformanceIndex),
    performanceStatus: getPerformanceStatus(schedulePerformanceIndex, costPerformanceIndex),
    // Add shorthand properties for baseline compatibility
    spi: schedulePerformanceIndex,
    cpi: costPerformanceIndex,
    sv: scheduleVariance,
    cv: costVariance,
    progress: constructionProgress
  };
}