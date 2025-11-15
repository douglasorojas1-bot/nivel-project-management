import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/earned-value";

interface BudgetStatusCardProps {
  cpi: number;
  budgetAtCompletion: number;
  estimateAtCompletion: number;
  costVariance: number;
}

const formatVariance = (value: number) => {
  const prefix = value >= 0 ? "+" : "-";
  return `${prefix}${formatCurrency(Math.abs(value))}`;
};

export function BudgetStatusCard({
  cpi,
  budgetAtCompletion,
  estimateAtCompletion,
  costVariance,
}: BudgetStatusCardProps) {
  const safeCPI = Number.isFinite(cpi) && cpi > 0 ? cpi : 1;
  const bacLabel = formatCurrency(Math.max(0, budgetAtCompletion));
  const eacLabel = formatCurrency(Math.max(0, estimateAtCompletion));
  const varianceLabel = Number.isFinite(costVariance) ? formatVariance(costVariance) : "N/A";
  const advisory = costVariance >= 0 ? "Cost efficiency OK." : "Overruns detected; review spend plan.";

  return (
    <Card className="border-border/60 bg-card/80 shadow-sm rounded-2xl">
      <CardHeader className="pb-2">
        <CardDescription className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
          Budget Status
        </CardDescription>
        <CardTitle className="text-base font-semibold text-muted-foreground">CPI signal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm text-muted-foreground">
        <p className="text-3xl font-semibold text-foreground">{safeCPI.toFixed(2)} CPI</p>
        <p className="text-sm text-muted-foreground">
          BAC vs EAC: {bacLabel} → {eacLabel}
        </p>
        <p className="text-xs text-muted-foreground">
          CV: {varianceLabel}. {advisory}
        </p>
      </CardContent>
    </Card>
  );
}
