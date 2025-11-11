import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/earned-value";

interface DailyDollarMeterProps {
  actualCost: number;
  earnedValue: number;
  projectBudget: number;
  projectStartDate?: string | Date;
}

const clampNumber = (value: number) => (Number.isFinite(value) ? value : 0);

const getDeltaClass = (value: number) => {
  if (value > 0) return "text-success";
  if (value < 0) return "text-error";
  return "text-muted-foreground";
};

export function DailyDollarMeter({
  actualCost,
  earnedValue,
  projectBudget,
  projectStartDate,
}: DailyDollarMeterProps) {
  const {
    burnedToday,
    earnedToday,
    delta,
    runwayDays,
  } = useMemo(() => {
    const ac = clampNumber(actualCost);
    const ev = clampNumber(earnedValue);

    const acYesterday = ac * 0.95;
    const evYesterday = ev * 0.95;

    const burned = Math.max(0, ac - acYesterday);
    const earned = Math.max(0, ev - evYesterday);
    const deltaValue = earned - burned;

    const remainingBudget = Math.max(0, clampNumber(projectBudget) - ac);

    let elapsedDays = 1;
    if (projectStartDate) {
      const start = new Date(projectStartDate);
      const now = new Date();
      const diff = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      elapsedDays = Math.max(1, diff);
    }

    const fallbackBurnRate = ac > 0 ? ac / elapsedDays : 0;
    const burnRate = burned > 0 ? burned : fallbackBurnRate;
    const runway =
      burnRate > 0 ? Math.round(remainingBudget / burnRate) : null;

    return {
      burnedToday: burned,
      earnedToday: earned,
      delta: deltaValue,
      runwayDays: runway,
    };
  }, [actualCost, earnedValue, projectBudget, projectStartDate]);

  const runwayLabel =
    runwayDays === null
      ? "Stable"
      : runwayDays === Infinity
      ? "∞ days"
      : `${Math.max(0, runwayDays)} d runway`;

  return (
    <Card>
      <CardHeader className="gap-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">Cash Efficiency Signal</div>
        <CardTitle className="text-lg font-semibold text-foreground">Daily Dollar Meter</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Tracking spend velocity against earned value to highlight burn efficiency.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-4">
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Burned Today</div>
          <div className="text-base font-semibold text-foreground">{formatCurrency(burnedToday)}</div>
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Earned Today</div>
          <div className="text-base font-semibold text-foreground">{formatCurrency(earnedToday)}</div>
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Delta</div>
          <div className={`text-base font-semibold ${getDeltaClass(delta)}`}>
            {delta >= 0 ? "+" : "-"}
            {formatCurrency(Math.abs(delta))}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">Budget Runway</div>
          <div className="text-base font-semibold text-foreground">{runwayLabel}</div>
        </div>
      </CardContent>
    </Card>
  );
}

