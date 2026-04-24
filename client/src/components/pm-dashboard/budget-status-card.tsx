import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/earned-value";
import type { CostPerformanceState } from "@/lib/earned-value-performance";

interface BudgetStatusCardProps {
  cpi: number | null;
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  costVariance: number;
  actualCost: number;
  earnedValue: number;
  costPerformanceState?: CostPerformanceState | null;
  costPerformanceIndexRaw?: number | null;
}

const budgetMeta = {
  positive: {
    accent: "border-l-[#16A34A]",
    label: "Cost efficiency holding",
    chip: "bg-emerald-50 text-emerald-700",
    copy: "Cost performance is ahead of plan.",
    valueColor: "text-emerald-600",
    cardBg: "bg-card/80",
  },
  neutral: {
    accent: "border-l-[#E5E7EB]",
    label: "Spending on target",
    chip: "bg-slate-100 text-slate-700",
    copy: "Tracking close to target; continue monitoring spend.",
    valueColor: "text-slate-700",
    cardBg: "bg-card/80",
  },
  pending: {
    accent: "border-l-[#94A3B8]",
    label: "Missing AC",
    chip: "bg-slate-100 text-slate-600",
    copy: "CPI is not measured until actual cost is reported.",
    valueColor: "text-slate-500",
    cardBg: "bg-card/80",
  },
  negative: {
    accent: "border-l-[#DC2626]",
    label: "Potential overrun",
    chip: "bg-rose-50 text-rose-700",
    copy: "Actuals are outpacing earned value.",
    valueColor: "text-rose-600",
    cardBg: "bg-[#FFF8F8]",
  },
} as const;

const getBudgetMetaKey = (cpi: number | null, variance: number, isMeasured: boolean) => {
  if (!isMeasured || cpi === null) return "pending";
  if (cpi >= 1.02 || variance >= 0) return "positive";
  if (cpi <= 0.98 || variance < 0) return "negative";
  return "neutral";
};

const resolveCostState = ({
  actualCost,
  earnedValue,
  explicitState,
  rawIndex,
}: {
  actualCost: number;
  earnedValue: number;
  explicitState?: CostPerformanceState | null;
  rawIndex?: number | null;
}): CostPerformanceState | "computed" => {
  if (explicitState) return explicitState;
  if (rawIndex === null) {
    return earnedValue > 0 ? "missing_actual_cost" : "no_activity";
  }
  if (!Number.isFinite(actualCost) || actualCost <= 0) {
    return earnedValue > 0 ? "missing_actual_cost" : "no_activity";
  }
  return "computed";
};

export function BudgetStatusCard({
  cpi,
  budgetAtCompletion,
  estimateAtCompletion,
  costVariance,
  actualCost,
  earnedValue,
  costPerformanceState,
  costPerformanceIndexRaw,
}: BudgetStatusCardProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const resolvedState = resolveCostState({
    actualCost,
    earnedValue,
    explicitState: costPerformanceState,
    rawIndex: costPerformanceIndexRaw,
  });
  const hasMeasuredCPI = resolvedState === "computed";
  const safeCPI = hasMeasuredCPI && Number.isFinite(cpi) ? (cpi as number) : null;
  const varianceValue = Number.isFinite(costVariance) ? costVariance : 0;
  const metaKey = getBudgetMetaKey(safeCPI, varianceValue, hasMeasuredCPI);
  const meta = budgetMeta[metaKey];

  const { cvLabel, bacLabel, eacLabel, eacCalcText, cvNarrative, displayValue } = useMemo(() => {
    const bac = Math.max(0, budgetAtCompletion);
    const eac = Math.max(0, estimateAtCompletion);
    const varianceText = `${varianceValue >= 0 ? "+" : "-"}${formatCurrency(Math.abs(varianceValue))}`;
    const eacCalculation =
      safeCPI !== null && safeCPI > 0
        ? `AC (${formatCurrency(actualCost)}) + ((BAC ${formatCurrency(bac)} - EV ${formatCurrency(earnedValue)}) / ${safeCPI.toFixed(2)} CPI) = ${formatCurrency(
            eac,
          )}`
        : `EAC uses BAC (${formatCurrency(bac)}) while CPI is not measurable.`;

    return {
      bacLabel: formatCurrency(bac),
      eacLabel: formatCurrency(eac),
      cvLabel: varianceText,
      eacCalcText: eacCalculation,
      displayValue: safeCPI !== null ? safeCPI.toFixed(2) : "N/A",
      cvNarrative:
        resolvedState === "missing_actual_cost"
          ? "Earned value exists, but actual cost is missing."
          : resolvedState === "no_activity"
            ? "No earned value or actual cost has been recorded yet."
            : varianceValue >= 0
              ? "Earned value is meeting or exceeding spend."
              : "Actual cost is running ahead of progress; investigate drivers.",
    };
  }, [varianceValue, budgetAtCompletion, estimateAtCompletion, actualCost, earnedValue, safeCPI, resolvedState]);

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Card
          role="button"
          tabIndex={0}
          className={`border border-border/60 shadow-sm rounded-2xl border-l-4 ${meta.accent} ${meta.cardBg} cursor-pointer focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:outline-none transition`}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setIsDialogOpen(true);
            }
          }}
        >
          <CardHeader className="space-y-1 pb-1">
            <CardDescription className="text-xs uppercase tracking-wide text-muted-foreground">
              Cost Performance Index (CPI)
            </CardDescription>
            <CardTitle className="tracking-tight text-lg font-bold text-foreground">CPI</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm pt-0">
            <div className="flex items-baseline gap-2">
              <p className="text-[41px] font-extrabold tracking-[-0.03em] leading-none text-foreground">{displayValue}</p>
              <Badge className={cn("rounded-full px-2.5 py-1 text-xs font-medium gap-1.5", meta.chip)}>
                {hasMeasuredCPI ? meta.label : resolvedState === "no_activity" ? "No activity" : "Missing AC"}
              </Badge>
            </div>
            <div className="text-[11px] leading-tight text-muted-foreground">
              {hasMeasuredCPI ? meta.copy : "CPI is indeterminate until actual cost supports EV/AC."}
            </div>
            <div className={`flex items-baseline gap-2 text-[11px] ${varianceValue >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
              <span>Cost variance</span>
              <span className="font-semibold">{cvLabel}</span>
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>Cost performance</DialogTitle>
          <DialogDescription>Real-time CPI, variance, and EAC derived from the shared earned value dataset.</DialogDescription>
        </DialogHeader>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 text-sm text-foreground">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Formula</p>
          <p className="font-mono">CPI = Earned Value (EV) / Actual Cost (AC)</p>
          <p className="text-xs text-muted-foreground mt-1">
            EV = {formatCurrency(earnedValue)} (value earned); AC = {formatCurrency(actualCost)} (cost spent).
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Cost Performance Index (CPI)</p>
            <p className="text-2xl font-semibold text-foreground">{displayValue}</p>
            <p className="text-xs text-muted-foreground">
              {hasMeasuredCPI ? meta.copy : "AC is 0, so EV/AC is indeterminate."}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Cost variance (Earned Value - Actual Cost)</p>
            <p className="text-2xl font-semibold text-foreground">{cvLabel}</p>
            <p className="text-xs text-muted-foreground">{cvNarrative}</p>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-2 text-sm text-muted-foreground">
          <p>
            CPI tells us how efficiently spend becomes earned value. When AC is zero, CPI is not a measured EV/AC ratio and is shown as N/A
            instead of a neutral fallback.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-2 text-sm text-muted-foreground">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Calculation</p>
          <p>
            CPI = {formatCurrency(earnedValue)} / {formatCurrency(actualCost)} = {displayValue}
          </p>
          <p>Cost variance = {formatCurrency(earnedValue)} - {formatCurrency(actualCost)} = {cvLabel}</p>
          <p>BAC = {bacLabel}; EAC = {eacLabel}</p>
          <p>{eacCalcText}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
