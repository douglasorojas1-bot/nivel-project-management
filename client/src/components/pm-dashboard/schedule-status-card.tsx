import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatCurrency } from "@/lib/earned-value";

interface ScheduleStatusCardProps {
  spi: number;
  scheduleVariance: number;
  plannedValue: number;
  earnedValue: number;
}

const scheduleMeta = {
  positive: {
    accent: "border-l-[#16A34A]",
    label: "Ahead of schedule",
    chip: "bg-emerald-50 text-emerald-700",
    copy: "Earned value is pacing ahead of the baseline curve.",
    valueColor: "text-emerald-600",
    cardBg: "bg-card/80",
  },
  neutral: {
    accent: "border-l-[#E5E7EB]",
    label: "On schedule",
    chip: "bg-slate-100 text-slate-700",
    copy: "Within the ±5% variance guardrail.",
    valueColor: "text-slate-700",
    cardBg: "bg-card/80",
  },
  negative: {
    accent: "border-l-[#DC2626]",
    label: "Behind schedule",
    chip: "bg-rose-50 text-rose-700",
    copy: "Critical path attention required.",
    valueColor: "text-rose-600",
    cardBg: "bg-[#FFF8F8]",
  },
} as const;

const getScheduleMetaKey = (spi: number, variance: number) => {
  if (spi >= 1.02 || variance > 0) return "positive";
  if (spi <= 0.98 || variance < 0) return "negative";
  return "neutral";
};

export function ScheduleStatusCard({ spi, scheduleVariance, plannedValue, earnedValue }: ScheduleStatusCardProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const safeSPI = Number.isFinite(spi) ? spi : 0;
  const varianceValue = Number.isFinite(scheduleVariance) ? scheduleVariance : 0;
  const metaKey = getScheduleMetaKey(safeSPI, varianceValue);
  const meta = scheduleMeta[metaKey];

  const { deltaCopy, varianceValueText } = useMemo(() => {
    const formattedVariance = `${varianceValue >= 0 ? "+" : "-"}${formatCurrency(Math.abs(varianceValue))}`;
    return {
      deltaCopy:
        varianceValue >= 0
          ? "Progress dollars are slightly ahead of the plan."
          : "Tracking behind plan; focus on this week’s critical path work.",
      varianceValueText: formattedVariance,
    };
  }, [varianceValue]);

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
              Schedule Performance Index (SPI)
            </CardDescription>
            <CardTitle className="tracking-tight text-lg font-bold text-foreground">SPI</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm pt-0">
            <div className="flex items-baseline gap-2">
              <p className="text-[41px] font-extrabold tracking-[-0.03em] leading-none text-foreground">{safeSPI.toFixed(2)}</p>
              <Badge className={cn("rounded-full px-2.5 py-1 text-xs font-medium gap-1.5", meta.chip)}>{meta.label}</Badge>
            </div>
            <div className="text-[11px] leading-tight text-muted-foreground">
              {deltaCopy}
            </div>
            <div className={`flex items-baseline gap-2 text-[11px] ${varianceValue >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
              <span>Schedule variance</span>
              <span className="font-semibold">{varianceValueText}</span>
            </div>
          </CardContent>
        </Card>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>Schedule performance</DialogTitle>
          <DialogDescription>Live SPI and variance from the same earned value stream that powers every dashboard card.</DialogDescription>
        </DialogHeader>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 text-sm text-foreground">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Formula</p>
          <p className="font-mono">SPI = Earned Value (EV) ÷ Planned Value (PV)</p>
          <p className="text-xs text-muted-foreground mt-1">
            EV = {formatCurrency(earnedValue)} (work performed); PV = {formatCurrency(plannedValue)} (work planned by now).
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">SPI</p>
            <p className="text-2xl font-semibold text-foreground">{safeSPI.toFixed(2)}</p>
            <p className="text-xs text-muted-foreground">{meta.copy}</p>
          </div>
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-1">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Variance (EV − PV)</p>
            <p className="text-2xl font-semibold text-foreground">{varianceValueText}</p>
            <p className="text-xs text-muted-foreground">
              EV {formatCurrency(earnedValue)} vs PV {formatCurrency(plannedValue)}.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3 space-y-2 text-sm text-muted-foreground">
          <p>
            Schedule Performance Index compares how much value we have actually earned to how much the baseline expected by now. Schedule
            variance is the same story expressed in dollars (earned value minus planned value), so a negative number means we have fallen
            behind the baseline cash curve.
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-2 text-sm text-muted-foreground">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Calculation</p>
          <p>SPI = {formatCurrency(earnedValue)} ÷ {formatCurrency(plannedValue)} = {safeSPI.toFixed(2)}</p>
          <p>Schedule variance = {formatCurrency(earnedValue)} − {formatCurrency(plannedValue)} = {varianceValueText}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
