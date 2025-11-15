import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/earned-value";

interface ScheduleStatusCardProps {
  spi: number;
  scheduleVariance: number;
}

const formatVariance = (value: number) => {
  const prefix = value >= 0 ? "+" : "-";
  return `${prefix}${formatCurrency(Math.abs(value))}`;
};

export function ScheduleStatusCard({ spi, scheduleVariance }: ScheduleStatusCardProps) {
  const safeSPI = Number.isFinite(spi) ? spi : 1;
  const varianceLabel = Number.isFinite(scheduleVariance) ? formatVariance(scheduleVariance) : "N/A";
  const advisory =
    scheduleVariance >= 0 ? "Schedule holding; monitor critical path." : "Behind plan; pull forward recovery tasks.";

  return (
    <Card className="border-border/60 bg-card/80 shadow-sm rounded-2xl">
      <CardHeader className="pb-2">
        <CardDescription className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
          Schedule Status
        </CardDescription>
        <CardTitle className="text-base font-semibold text-muted-foreground">SPI signal</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm text-muted-foreground">
        <p className="text-3xl font-semibold text-foreground">{safeSPI.toFixed(2)}</p>
        <p className="text-sm text-muted-foreground">SV: {varianceLabel}</p>
        <p className="text-xs text-muted-foreground">{advisory}</p>
      </CardContent>
    </Card>
  );
}
