const DAY_IN_MS = 1000 * 60 * 60 * 24;

const normalizeDate = (value?: string | Date): Date | null => {
  if (!value) return null;
  const normalized = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(normalized.getTime()) ? null : normalized;
};

export interface ScheduleOutlookResult {
  baselineDays: number | null;
  plannedDuration: number | null;
  adjustedDurationDays: number | null;
  projectedFinishDate: Date | null;
  delayDays: number | null;
}

/**
 * Calculates schedule outlook data using the standard EVMS TEAC formula.
 * TEAC = PD / SPI (Planned Duration / Schedule Performance Index)
 * Projected End = Project Start + TEAC
 * 
 * This aligns with PMI/AACE standards for schedule forecasting.
 */
export function calculateScheduleOutlook(
  projectStartDate?: string | Date,
  projectEndDate?: string | Date,
  schedulePerformanceIndex?: number,
  referenceDate: Date = new Date()
): ScheduleOutlookResult {
  const projectStart = normalizeDate(projectStartDate);
  const baselineFinish = normalizeDate(projectEndDate);
  
  if (!baselineFinish) {
    return { baselineDays: null, plannedDuration: null, adjustedDurationDays: null, projectedFinishDate: null, delayDays: null };
  }

  const now = normalizeDate(referenceDate);
  if (!now) {
    return { baselineDays: null, plannedDuration: null, adjustedDurationDays: null, projectedFinishDate: null, delayDays: null };
  }

  // Calculate days remaining to baseline (for display purposes)
  const diffMs = baselineFinish.getTime() - now.getTime();
  const rawRemainingDays = Math.ceil(diffMs / DAY_IN_MS);
  const baselineDays = Number.isFinite(rawRemainingDays) ? rawRemainingDays : null;

  // If no project start date, fall back to today-based calculation
  if (!projectStart) {
    const spi =
      typeof schedulePerformanceIndex === "number" && Number.isFinite(schedulePerformanceIndex) && schedulePerformanceIndex > 0
        ? schedulePerformanceIndex
        : 1;
    const spanMagnitude = Math.abs(baselineDays ?? 0);
    const adjustedDays = Math.round(spanMagnitude / spi);
    const forecastDate = new Date(now);
    forecastDate.setDate(forecastDate.getDate() + Math.max(0, adjustedDays));
    const delayDays = adjustedDays - spanMagnitude;
    return {
      baselineDays,
      plannedDuration: null,
      adjustedDurationDays: adjustedDays,
      projectedFinishDate: forecastDate,
      delayDays,
    };
  }

  // Standard EVMS TEAC formula: TEAC = PD / SPI
  const plannedDurationMs = baselineFinish.getTime() - projectStart.getTime();
  const plannedDuration = Math.max(1, Math.round(plannedDurationMs / DAY_IN_MS));

  const spi =
    typeof schedulePerformanceIndex === "number" && Number.isFinite(schedulePerformanceIndex) && schedulePerformanceIndex > 0
      ? schedulePerformanceIndex
      : 1;

  // TEAC = PD / SPI
  const teac = Math.round(plannedDuration / spi);

  if (!Number.isFinite(teac)) {
    return { baselineDays, plannedDuration, adjustedDurationDays: null, projectedFinishDate: null, delayDays: null };
  }

  // Projected End = Project Start + TEAC
  const forecastDate = new Date(projectStart);
  forecastDate.setDate(forecastDate.getDate() + teac);

  // Delay = TEAC - PD
  const delayDays = teac - plannedDuration;

  return {
    baselineDays,
    plannedDuration,
    adjustedDurationDays: teac,
    projectedFinishDate: forecastDate,
    delayDays,
  };
}

