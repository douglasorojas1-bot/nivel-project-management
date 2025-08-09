import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, XCircle, CheckCircle2 } from 'lucide-react';

interface PerformanceAlertSystemProps {
  spi: number;
  cpi: number;
  percentComplete: number;
  timelineProgress: number;
  projectName: string;
}

export function PerformanceAlertSystem({
  spi,
  cpi,
  percentComplete,
  timelineProgress,
  projectName
}: PerformanceAlertSystemProps) {
  const alerts = [];

  // Critical Schedule Performance Alert
  if (spi < 0.8) {
    const severity = spi < 0.5 ? 'critical' : 'warning';
    alerts.push({
      id: 'schedule-performance',
      type: severity,
      title: `Schedule Performance Alert: ${projectName}`,
      message: `SPI of ${spi.toFixed(2)} indicates significant schedule delays. Project is ${((1 - spi) * 100).toFixed(1)}% behind schedule.`,
      recommendation: 'Consider fast-tracking activities or adding resources to critical path tasks.'
    });
  }

  // Critical Cost Performance Alert
  if (cpi < 0.8) {
    const severity = cpi < 0.5 ? 'critical' : 'warning';
    alerts.push({
      id: 'cost-performance',
      type: severity,
      title: `Cost Performance Alert: ${projectName}`,
      message: `CPI of ${cpi.toFixed(2)} indicates significant cost overruns. Project is ${((1 - cpi) * 100).toFixed(1)}% over budget.`,
      recommendation: 'Review cost controls and consider value engineering opportunities.'
    });
  }

  // Work Progress vs Timeline Discrepancy Alert
  const progressGap = timelineProgress - percentComplete;
  if (progressGap > 30) {
    alerts.push({
      id: 'progress-discrepancy',
      type: 'critical',
      title: `Progress Discrepancy Alert: ${projectName}`,
      message: `${timelineProgress.toFixed(1)}% of time elapsed but only ${percentComplete.toFixed(1)}% work completed. Gap of ${progressGap.toFixed(1)}% indicates serious performance issues.`,
      recommendation: 'Immediate management intervention required. Consider project recovery plan.'
    });
  }

  // Explicit bands for high/medium (schedule/cost early warnings)
  if (spi >= 0.8 && spi < 0.9) {
    alerts.push({
      id: 'band-schedule-high',
      type: 'warning',
      title: `Schedule Risk Band: SPI ${spi.toFixed(2)}`,
      message: 'Schedule efficiency trending below target. Risk of slippage.',
      recommendation: 'Re-sequence near-critical tasks and add buffer to upcoming milestones.'
    });
  }
  if (cpi >= 0.8 && cpi < 0.9) {
    alerts.push({
      id: 'band-cost-high',
      type: 'warning',
      title: `Cost Risk Band: CPI ${cpi.toFixed(2)}`,
      message: 'Cost efficiency trending below target. Overrun risk increasing.',
      recommendation: 'Freeze scope creep and run value-engineering on upcoming packages.'
    });
  }

  // Early Warning System
  if (spi > 0.8 && spi < 0.9) {
    alerts.push({
      id: 'early-warning-schedule',
      type: 'info',
      title: `Early Warning: Schedule Trending`,
      message: `SPI of ${spi.toFixed(2)} shows slight schedule concerns. Monitor closely.`,
      recommendation: 'Review upcoming critical path activities and resource allocation.'
    });
  }

  if (cpi > 0.8 && cpi < 0.9) {
    alerts.push({
      id: 'early-warning-cost',
      type: 'info',
      title: `Early Warning: Cost Trending`,
      message: `CPI of ${cpi.toFixed(2)} shows slight cost concerns. Monitor closely.`,
      recommendation: 'Review cost forecasts and budget tracking processes.'
    });
  }

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'critical': return <XCircle className="h-4 w-4" />;
      case 'warning': return <AlertTriangle className="h-4 w-4" />;
      case 'info': return <CheckCircle2 className="h-4 w-4" />;
      default: return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const getAlertVariant = (type: string) => {
    switch (type) {
      case 'critical': return 'destructive';
      case 'warning': return 'default';
      case 'info': return 'default';
      default: return 'default';
    }
  };

  const getAlertBadgeColor = (type: string) => {
    switch (type) {
      case 'critical': return 'bg-red-500';
      case 'warning': return 'bg-yellow-500';
      case 'info': return 'bg-blue-500';
      default: return 'bg-muted-foreground';
    }
  };

  if (alerts.length === 0) {
    return (
      <Alert className="border-success/20 bg-success/10">
        <CheckCircle2 className="h-4 w-4 text-success" />
        <AlertDescription className="text-success">
          Project performance is within acceptable thresholds. No alerts at this time.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      {alerts.map((alert) => (
        <Alert key={alert.id} variant={getAlertVariant(alert.type)}>
          <div className="flex items-start gap-3">
            {getAlertIcon(alert.type)}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h4 className="font-semibold">{alert.title}</h4>
                <Badge className={`${getAlertBadgeColor(alert.type)} text-white`}>
                  {alert.type.toUpperCase()}
                </Badge>
              </div>
              <AlertDescription className="mb-2">
                {alert.message}
              </AlertDescription>
              <div className="text-sm text-muted-foreground font-medium">
                Recommendation: {alert.recommendation}
                <span className="ml-2 text-[10px] opacity-80">(Source: Automated analytics)</span>
              </div>
            </div>
          </div>
        </Alert>
      ))}
    </div>
  );
}