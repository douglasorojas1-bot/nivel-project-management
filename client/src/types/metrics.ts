// ============================================================================
// METRIC TYPE DEFINITIONS - Industry-standard EVM and Schedule metrics
// ============================================================================

export interface EarnedValueMetrics {
  plannedValue: number;
  earnedValue: number;
  actualCost: number;
  scheduleVariance: number;
  costVariance: number;
  schedulePerformanceIndex: number;
  costPerformanceIndex: number;
  estimateAtCompletion?: number;
  estimateToComplete?: number;
  varianceAtCompletion?: number;
  toCompletePerformanceIndex?: number;
}

export interface ScheduleMetrics {
  criticalPathLength: number;
  totalFloat: number;
  resourceEfficiency: number;
  scheduleCompression: number;
  parallelActivities: number;
  riskScore: number;
  criticalTasks: Array<{
    id: number;
    name: string;
    float: number;
  }>;
  scheduleEfficiency: number;
  activeTaskCount?: number;
}

export interface HealthMetrics {
  overallProgress: number;
  budgetUtilization: number;
  scheduleStatus: 'on-track' | 'at-risk' | 'behind';
  costStatus: 'under-budget' | 'on-budget' | 'over-budget';
  qualityScore: number;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface CashFlowMetrics {
  projectedCost: number;
  actualCost: number;
  variance: number;
  burnRate: number;
  remainingBudget: number;
  completionForecast: Date;
}

export interface MonthlyMetric {
  month: string;
  planned: number;
  actual: number;
  variance: number;
}

export interface BudgetAnalysis {
  totalBudget: number;
  spent: number;
  committed: number;
  remaining: number;
  projectedOverrun: number;
  contingencyUsed: number;
}

export interface CPMTask {
  id: number;
  name: string;
  duration: number;
  earlyStart: number;
  earlyFinish: number;
  lateStart: number;
  lateFinish: number;
  float: number;
  dependencies: number[];
  isCritical: boolean;
}

export interface PerformanceData {
  date: string;
  spi: number;
  cpi: number;
  ev: number;
  pv: number;
  ac: number;
}

export interface RiskAnalysis {
  scheduleRisk: number;
  costRisk: number;
  qualityRisk: number;
  overallRisk: number;
  criticalRisks: Array<{
    id: string;
    category: 'schedule' | 'cost' | 'quality' | 'resource';
    impact: 'low' | 'medium' | 'high';
    probability: number;
    description: string;
  }>;
}