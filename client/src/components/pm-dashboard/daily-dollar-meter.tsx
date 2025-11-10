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
  if (value > 0) return "text-emerald-600";
  if (value < 0) return "text-rose-600";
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
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Daily Dollar Meter</CardTitle>
        <CardDescription>
          Tracking spend velocity against earned value to highlight burn efficiency.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-4">
        <div>
          <div className="text-xs font-medium text-muted-foreground uppercase">Burned Today</div>
          <div className="text-xl font-semibold text-foreground">{formatCurrency(burnedToday)}</div>
        </div>
        <div>
          <div className="text-xs font-medium text-muted-foreground uppercase">Earned Today</div>
          <div className="text-xl font-semibold text-foreground">{formatCurrency(earnedToday)}</div>
        </div>
        <div>
          <div className="text-xs font-medium text-muted-foreground uppercase">Delta</div>
          <div className={`text-xl font-semibold ${getDeltaClass(delta)}`}>
            {delta >= 0 ? "+" : "-"}
            {formatCurrency(Math.abs(delta))}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-muted-foreground uppercase">Budget Runway</div>
          <div className="text-xl font-semibold text-foreground">{runwayLabel}</div>
        </div>
      </CardContent>
    </Card>
  );
}

