// Shared forecasting helpers: S-curve PV, Earned Schedule (SPI_t), TEAC, and helpers

export interface ScheduleInputs {
  projectStart: Date;
  projectEnd: Date;
  now?: Date;
  BAC: number; // Budget At Completion
  EV: number; // Earned Value
}

export interface PerformanceInputs extends ScheduleInputs {
  AC: number; // Actual Cost
  SPI: number; // Schedule Performance Index
  CPI: number; // Cost Performance Index
}

// Piecewise S-curve fraction used for construction cash flow (20/60/20 by time bands)
export function sCurveFraction(timeProgress: number): number {
  const tp = Math.max(0, Math.min(1, timeProgress));
  if (tp <= 0.3) return 0.2 * (tp / 0.3); // 20% of budget in first 30% of time
  if (tp <= 0.8) return 0.2 + 0.6 * ((tp - 0.3) / 0.5); // next 60% in middle 50%
  return 0.8 + 0.2 * ((tp - 0.8) / 0.2); // final 20% in last 20%
}

// Invert S-curve to find time fraction such that PV/BAC ≈ evFrac
export function invertSCurve(evFrac: number, tol = 1e-4, maxIter = 32): number {
  const target = Math.max(0, Math.min(1, evFrac));
  let lo = 0, hi = 1, mid = 0.5;
  for (let i = 0; i < maxIter; i++) {
    mid = (lo + hi) / 2;
    const f = sCurveFraction(mid);
    if (Math.abs(f - target) < tol) break;
    if (f < target) lo = mid; else hi = mid;
  }
  return mid;
}

export function computeSPI_t(inputs: ScheduleInputs) {
  const { projectStart, projectEnd, now = new Date(), BAC, EV } = inputs;
  const PD = Math.max(1, (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)); // days
  const AT = Math.max(0, Math.min(PD, (now.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24))); // days elapsed
  const evFrac = BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0;
  // Earned Schedule via S-curve inversion
  const esTimeFrac = invertSCurve(evFrac);
  const ES = esTimeFrac * PD; // days of earned schedule
  const SPI_t = AT > 0 ? ES / AT : 0;
  return { PD, AT, ES, SPI_t };
}

export function computeTEAC(inputs: ScheduleInputs) {
  const { projectStart } = inputs;
  const { PD, SPI_t } = computeSPI_t(inputs);
  const teacDays = SPI_t > 0 ? PD / SPI_t : PD;
  const projectedEnd = new Date(projectStart.getTime() + teacDays * 24 * 60 * 60 * 1000);
  const delayDays = Math.round(teacDays - PD);
  return { PD: Math.round(PD), SPI_t, TEAC_days: Math.round(teacDays), projectedEnd, delayDays };
}

export function computeEAC_CPI(AC: number, EV: number, BAC: number, CPI: number): number {
  return Math.max(0, AC + ((BAC - EV) / Math.max(CPI || 0, 0.1)));
}

export function computeEAC_TS(AC: number, EV: number, BAC: number, CPI: number, SPI_t: number): number {
  const denom = Math.max((CPI || 0) * (SPI_t || 0), 0.1);
  return Math.max(0, AC + ((BAC - EV) / denom));
}

// Forecast confidence types and function
export interface ForecastConfidenceResult {
  level: 'LOW' | 'MEDIUM' | 'HIGH';
  reason: string;
  showWarningBanner: boolean;
}

export function computeForecastConfidence(percentComplete: number, baselineCount: number): ForecastConfidenceResult {
  // HIGH confidence: >= 25% progress AND >= 3 snapshots
  if (percentComplete >= 25 && baselineCount >= 3) {
    return {
      level: 'HIGH',
      reason: 'Strong historical data with sufficient progress and snapshot history.',
      showWarningBanner: false,
    };
  }
  
  // MEDIUM confidence: >= 15% progress AND >= 2 snapshots
  if (percentComplete >= 15 && baselineCount >= 2) {
    return {
      level: 'MEDIUM',
      reason: 'Moderate project history available. Forecast accuracy improving.',
      showWarningBanner: false,
    };
  }
  
  // LOW confidence: anything else
  let reason = 'Building project history...';
  if (percentComplete < 15 && baselineCount < 2) {
    reason = 'Early-stage project — history is being tracked automatically.';
  } else if (percentComplete < 15) {
    reason = 'Project is in early stages — less than 15% complete.';
  } else if (baselineCount < 2) {
    reason = 'Building project history — more snapshots coming automatically.';
  }
  
  return {
    level: 'LOW',
    reason,
    showWarningBanner: true,
  };
}

// Trend result types and function
export interface TrendResult {
  direction: 'up' | 'down' | 'stable' | 'unknown';
  delta: number | null;
  label: string;
  color: string;
  icon: string;
}

export function computeTrend(current: number, previous: number | null): TrendResult {
  if (previous === null || !Number.isFinite(previous)) {
    return { direction: 'unknown', delta: null, label: 'No prior data', color: 'text-muted-foreground', icon: '' };
  }
  
  const delta = current - previous;
  const threshold = 0.02; // 2% threshold for "stable"
  
  if (Math.abs(delta) < threshold) {
    return { direction: 'stable', delta, label: 'Stable', color: 'text-muted-foreground', icon: '→' };
  }
  
  if (delta > 0) {
    return { direction: 'up', delta, label: `+${(delta * 100).toFixed(1)}%`, color: 'text-emerald-600', icon: '↑' };
  }
  
  return { direction: 'down', delta, label: `${(delta * 100).toFixed(1)}%`, color: 'text-rose-600', icon: '↓' };
}

// Format currency compactly ($6.06M, $484k)
export function formatCurrencyCompact(value: number): string {
  if (value === null || value === undefined || !isFinite(value)) return '$0';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  return `${sign}$${abs.toFixed(0)}`;
}

// Extended ES breakdown with interpolation details
export interface ESBreakdownInputs extends ScheduleInputs {
  PV: number; // Planned Value at current time
}

export interface InterpolationPoint {
  dayIndex: number;
  pv: number;
}

export interface ESBreakdownResult {
  PD: number;
  AT: number;
  ES: number;
  SPI: number;
  SPI_t: number;
  TEAC_days: number;
  percentComplete: number;
  PV: number;
  hasTaskData: boolean;
  ES_method: 'interpolation' | 'linear';
  interpolationPoints: {
    lower: InterpolationPoint;
    upper: InterpolationPoint;
    fraction: string;
  };
}

export function computeESBreakdown(
  inputs: ESBreakdownInputs,
  tasks?: unknown[]
): ESBreakdownResult {
  const { projectStart, projectEnd, BAC, EV, PV } = inputs;
  const hasTaskData = Array.isArray(tasks) && tasks.length > 0;
  
  const PD = Math.max(1, (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
  const now = inputs.now || new Date();
  const AT = Math.max(0, Math.min(PD, (now.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
  
  const percentComplete = BAC > 0 ? Math.round((EV / BAC) * 100) : 0;
  const SPI = PV > 0 ? EV / PV : 1;
  
  // Compute Earned Schedule
  const evFrac = BAC > 0 ? Math.max(0, Math.min(1, EV / BAC)) : 0;
  const esTimeFrac = invertSCurve(evFrac);
  const ES = Math.round(esTimeFrac * PD);
  const SPI_t = AT > 0 ? ES / AT : 1;
  
  // TEAC = PD / SPI_t
  const TEAC_days = SPI_t > 0 ? Math.round(PD / SPI_t) : Math.round(PD);
  
  // Determine method based on task data availability
  const ES_method: 'interpolation' | 'linear' = hasTaskData ? 'interpolation' : 'linear';
  
  // Build interpolation points (simplified for now)
  const lowerDayIndex = Math.floor(ES);
  const upperDayIndex = Math.ceil(ES);
  const fraction = ES - lowerDayIndex;
  
  return {
    PD: Math.round(PD),
    AT: Math.round(AT),
    ES,
    SPI: Number(SPI.toFixed(3)),
    SPI_t: Number(SPI_t.toFixed(3)),
    TEAC_days,
    percentComplete,
    PV,
    hasTaskData,
    ES_method,
    interpolationPoints: {
      lower: { dayIndex: lowerDayIndex, pv: Math.round(BAC * sCurveFraction(lowerDayIndex / PD)) },
      upper: { dayIndex: upperDayIndex, pv: Math.round(BAC * sCurveFraction(upperDayIndex / PD)) },
      fraction: fraction.toFixed(3),
    },
  };
}

// TEAC calculation with task data (optional enhancement)
export function computeTEACWithTasks(
  inputs: ScheduleInputs,
  tasks?: unknown[]
): ReturnType<typeof computeTEAC> & { hasTaskData: boolean } {
  const result = computeTEAC(inputs);
  return {
    ...result,
    hasTaskData: Array.isArray(tasks) && tasks.length > 0,
  };
}

