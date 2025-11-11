import { useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface FinishForecastCardProps {
  projectEndDate?: string | Date;
  schedulePerformanceIndex: number;
}

const formatDate = (value: Date) =>
  value.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

export function FinishForecastCard({ projectEndDate, schedulePerformanceIndex }: FinishForecastCardProps) {
  const { remainingDays, projectedFinishDate } = useMemo(() => {
    if (!projectEndDate) {
      return { remainingDays: null, projectedFinishDate: null };
    }
    const now = new Date();
    const plannedFinish = new Date(projectEndDate);
    if (Number.isNaN(plannedFinish.getTime())) {
      return { remainingDays: null, projectedFinishDate: null };
    }

    const diffMs = plannedFinish.getTime() - now.getTime();
    const rawRemainingDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    const spi = schedulePerformanceIndex > 0 ? schedulePerformanceIndex : 1;

    const adjustedDurationDays = Math.max(0, Math.round(rawRemainingDays / spi));
    const forecastDate = new Date(now);
    forecastDate.setDate(forecastDate.getDate() + adjustedDurationDays);

    return {
      remainingDays: rawRemainingDays,
      projectedFinishDate: forecastDate,
    };
  }, [projectEndDate, schedulePerformanceIndex]);

  const spiDisplay = Number.isFinite(schedulePerformanceIndex)
    ? schedulePerformanceIndex.toFixed(2)
    : "1.00";

  return (
    <Card>
      <CardHeader className="gap-2.5">
        <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/80">Schedule Outlook</div>
        <CardTitle className="text-lg font-semibold text-foreground">Finish Forecast</CardTitle>
        <CardDescription className="text-sm text-muted-foreground">
          Predicting finish date based on current schedule performance.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="text-xl font-semibold text-foreground">
          {projectedFinishDate ? formatDate(projectedFinishDate) : "Not available"}
        </div>
        <div className="text-sm text-muted-foreground">
          {remainingDays !== null
            ? "Remaining " + remainingDays + " days • current SPI " + spiDisplay
            : "Awaiting schedule data"}
        </div>
      </CardContent>
    </Card>
  );
}