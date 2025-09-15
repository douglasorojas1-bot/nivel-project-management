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

