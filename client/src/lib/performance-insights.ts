export type InsightSeverity = "positive" | "stable" | "warning" | "critical";

export const INDEX_SEVERITY_BANDS = {
  ON_TRACK: 0.95,
  WATCH: 0.9,
  AT_RISK: 0.8,
} as const;

const SEVERITY_RANK: Record<InsightSeverity, number> = {
  positive: 0,
  stable: 1,
  warning: 2,
  critical: 3,
};

export function mergeSeverity(...levels: InsightSeverity[]): InsightSeverity {
  return levels.reduce<InsightSeverity>((current, candidate) => {
    return SEVERITY_RANK[candidate] > SEVERITY_RANK[current] ? candidate : current;
  }, "stable");
}

export function severityFromIndex(index?: number | null): InsightSeverity {
  if (!Number.isFinite(index ?? null) || (index ?? 0) <= 0) return "stable";
  const safeIndex = index as number;
  if (safeIndex >= INDEX_SEVERITY_BANDS.ON_TRACK) return "positive";
  if (safeIndex >= INDEX_SEVERITY_BANDS.WATCH) return "stable";
  if (safeIndex >= INDEX_SEVERITY_BANDS.AT_RISK) return "warning";
  return "critical";
}

export function severityFromVariance(variancePercent: number): InsightSeverity {
  if (!Number.isFinite(variancePercent)) return "stable";
  if (variancePercent >= 5) return "positive";
  if (variancePercent >= -2) return "stable";
  if (variancePercent >= -6) return "warning";
  return "critical";
}

export function severityFromDelay(delayDays?: number | null): InsightSeverity {
  if (typeof delayDays !== "number" || !Number.isFinite(delayDays) || delayDays <= 0) {
    return "stable";
  }
  if (delayDays > 30) return "critical";
  if (delayDays > 10) return "warning";
  return "stable";
}

export interface SeverityAccent {
  border: string;
  pill: string;
  title: string;
}

const SEVERITY_ACCENTS: Record<InsightSeverity, SeverityAccent> = {
  positive: {
    border: "border-l-emerald-500",
    pill: "bg-emerald-100 text-emerald-700",
    title: "text-emerald-700",
  },
  stable: {
    border: "border-l-blue-500",
    pill: "bg-blue-100 text-blue-700",
    title: "text-blue-700",
  },
  warning: {
    border: "border-l-amber-500",
    pill: "bg-amber-100 text-amber-700",
    title: "text-amber-700",
  },
  critical: {
    border: "border-l-red-500",
    pill: "bg-red-100 text-red-700",
    title: "text-red-600",
  },
};

export function getSeverityAccent(severity: InsightSeverity): SeverityAccent {
  return SEVERITY_ACCENTS[severity] ?? SEVERITY_ACCENTS.stable;
}

export function getExecutiveSeverityLabel(severity: InsightSeverity): "On Track" | "Watch" | "At Risk" | "Critical" {
  switch (severity) {
    case "positive":
      return "On Track";
    case "stable":
      return "Watch";
    case "warning":
      return "At Risk";
    default:
      return "Critical";
  }
}
