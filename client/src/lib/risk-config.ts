// Centralized Risk Configuration - Clean & Configurable
// Single source of truth for all risk calculations across the app

export interface RiskThresholds {
  schedule: {
    critical: number;    // Schedule gap % for critical risk
    high: number;        // Schedule gap % for high risk  
    medium: number;      // Schedule gap % for medium risk
  };
  budget: {
    critical: number;    // Budget overrun % for critical risk
    high: number;        // Budget overrun % for high risk
    medium: number;      // Budget overrun % for medium risk
  };
  urgency: {
    critical: number;    // Days remaining for critical urgency
    high: number;        // Days remaining for high urgency
    medium: number;      // Days remaining for medium urgency
  };
}

// Default configuration - easily adjustable
export const DEFAULT_RISK_THRESHOLDS: RiskThresholds = {
  schedule: {
    critical: 30,  // 30% behind schedule = critical
    high: 20,      // 20% behind schedule = high  
    medium: 10     // 10% behind schedule = medium
  },
  budget: {
    critical: 50,  // 50% over budget = critical
    high: 30,      // 30% over budget = high
    medium: 15     // 15% over budget = medium
  },
  urgency: {
    critical: 3,   // 3 days or less = critical urgency
    high: 7,       // 7 days or less = high urgency
    medium: 14     // 14 days or less = medium urgency
  }
};

// Risk level type for consistency
export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';
export type RiskType = 'schedule' | 'budget' | 'urgency' | 'composite';

// Unified risk calculation service
export class RiskCalculator {
  private static thresholds = DEFAULT_RISK_THRESHOLDS;
  
  // Allow threshold customization (for future use)
  static setThresholds(customThresholds: Partial<RiskThresholds>) {
    this.thresholds = { ...DEFAULT_RISK_THRESHOLDS, ...customThresholds };
  }
  
  static getThresholds(): RiskThresholds {
    return this.thresholds;
  }
  
  // Calculate schedule risk level
  static calculateScheduleRisk(progressGap: number): RiskLevel {
    const { schedule } = this.thresholds;
    if (progressGap >= schedule.critical) return 'critical';
    if (progressGap >= schedule.high) return 'high';
    if (progressGap >= schedule.medium) return 'medium';
    return 'low';
  }
  
  // Calculate budget risk level
  static calculateBudgetRisk(budgetOverrunPercent: number): RiskLevel {
    const { budget } = this.thresholds;
    if (budgetOverrunPercent >= budget.critical) return 'critical';
    if (budgetOverrunPercent >= budget.high) return 'high';
    if (budgetOverrunPercent >= budget.medium) return 'medium';
    return 'low';
  }
  
  // Calculate urgency risk level
  static calculateUrgencyRisk(daysRemaining: number): RiskLevel {
    const { urgency } = this.thresholds;
    if (daysRemaining <= urgency.critical) return 'critical';
    if (daysRemaining <= urgency.high) return 'high';
    if (daysRemaining <= urgency.medium) return 'medium';
    return 'low';
  }
  
  // Calculate composite risk (highest of all factors)
  static calculateCompositeRisk(
    progressGap: number,
    budgetOverrunPercent: number,
    daysRemaining?: number
  ): { level: RiskLevel; factors: RiskType[] } {
    const scheduleRisk = this.calculateScheduleRisk(progressGap);
    const budgetRisk = this.calculateBudgetRisk(budgetOverrunPercent);
    const urgencyRisk = daysRemaining ? this.calculateUrgencyRisk(daysRemaining) : 'low';
    
    // Find highest risk level
    const riskLevels: RiskLevel[] = [scheduleRisk, budgetRisk, urgencyRisk];
    const riskOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    const highestRisk = riskLevels.reduce((highest, current) => 
      riskOrder[current] > riskOrder[highest] ? current : highest
    );
    
    // Identify contributing factors
    const factors: RiskType[] = [];
    if (scheduleRisk !== 'low') factors.push('schedule');
    if (budgetRisk !== 'low') factors.push('budget');
    if (urgencyRisk !== 'low') factors.push('urgency');
    
    return { level: highestRisk, factors };
  }
}

// Consistent visual styling for risk levels
export const RISK_STYLES = {
  critical: {
    bg: 'bg-red-50 dark:bg-red-950/30',
    border: 'border-red-200 dark:border-red-800',
    text: 'text-red-800 dark:text-red-200',
    icon: 'text-red-600',
    badge: 'bg-red-100 text-red-800'
  },
  high: {
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    border: 'border-amber-200 dark:border-amber-800',
    text: 'text-amber-800 dark:text-amber-200',
    icon: 'text-amber-600',
    badge: 'bg-amber-100 text-amber-800'
  },
  medium: {
    bg: 'bg-yellow-50 dark:bg-yellow-950/30',
    border: 'border-yellow-200 dark:border-yellow-800',
    text: 'text-yellow-800 dark:text-yellow-200',
    icon: 'text-yellow-600',
    badge: 'bg-yellow-100 text-yellow-800'
  },
  low: {
    bg: 'bg-green-50 dark:bg-green-950/30',
    border: 'border-green-200 dark:border-green-800',
    text: 'text-green-800 dark:text-green-200',
    icon: 'text-green-600',
    badge: 'bg-green-100 text-green-800'
  }
} as const;

// Helper to get consistent risk styling
export const getRiskStyle = (level: RiskLevel) => RISK_STYLES[level];