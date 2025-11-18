const DAY_IN_MS = 1000 * 60 * 60 * 24;

const normalizeDate = (value?: string | Date): Date | null => {
  if (!value) return null;
  const normalized = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(normalized.getTime()) ? null : normalized;
};

export interface ScheduleOutlookResult {
  baselineDays: number | null;
  adjustedDurationDays: number | null;
  projectedFinishDate: Date | null;
}

/**
 * Calculates schedule outlook data by comparing the baseline finish and SPI-adjusted forecast.
 * Returns the raw days remaining to the baseline date plus the projected finish date once SPI is applied.
 */
export function calculateScheduleOutlook(
  projectEndDate?: string | Date,
  schedulePerformanceIndex?: number,
  referenceDate: Date = new Date()
): ScheduleOutlookResult {
  const baselineFinish = normalizeDate(projectEndDate);
  if (!baselineFinish) {
    return { baselineDays: null, adjustedDurationDays: null, projectedFinishDate: null };
  }

  const now = normalizeDate(referenceDate);
  if (!now) {
    return { baselineDays: null, adjustedDurationDays: null, projectedFinishDate: null };
  }

  const diffMs = baselineFinish.getTime() - now.getTime();
  const rawRemainingDays = Math.ceil(diffMs / DAY_IN_MS);
  const baselineDays = Number.isFinite(rawRemainingDays) ? rawRemainingDays : null;

  if (baselineDays === null) {
    return { baselineDays: null, adjustedDurationDays: null, projectedFinishDate: null };
  }

  const spi =
    typeof schedulePerformanceIndex === "number" && Number.isFinite(schedulePerformanceIndex) && schedulePerformanceIndex > 0
      ? schedulePerformanceIndex
      : 1;

  const spanMagnitude = Math.abs(baselineDays);
  const adjustedDurationDays = Math.round(spanMagnitude / spi);

  if (!Number.isFinite(adjustedDurationDays)) {
    return { baselineDays, adjustedDurationDays: null, projectedFinishDate: null };
  }

  const forecastDate = new Date(now);
  forecastDate.setDate(forecastDate.getDate() + Math.max(0, adjustedDurationDays));

  return {
    baselineDays,
    adjustedDurationDays: Math.max(0, adjustedDurationDays),
    projectedFinishDate: forecastDate,
  };
}

