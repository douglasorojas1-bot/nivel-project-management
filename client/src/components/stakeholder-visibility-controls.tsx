import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, Eye, EyeOff, History, RefreshCcw } from "lucide-react";
import { StakeholderChangeLogEntry, StakeholderSectionVisibility } from "@/hooks/use-stakeholder-preferences";
import { useMemo } from "react";

const SECTION_LABELS: Record<keyof StakeholderSectionVisibility, { title: string; description: string }> = {
  health: {
    title: "Health Overview",
    description: "Percent complete with SPI/CPI insights",
  },
  executiveSummary: {
    title: "Executive Summary",
    description: "Budget burn, forecasts, and EVM commentary",
  },
  milestones: {
    title: "Milestone Timeline",
    description: "Photos, milestone progress, and status",
  },
  alerts: {
    title: "Critical Alerts",
    description: "Only escalations stakeholders should see",
  },
  auditTrail: {
    title: "Transparency Log",
    description: "Audit trail of stakeholder-facing changes",
  },
};

interface StakeholderVisibilityControlsProps {
  sections: StakeholderSectionVisibility;
  onToggle: (section: keyof StakeholderSectionVisibility, visible: boolean) => void;
  onReset?: () => void;
  changeLog: StakeholderChangeLogEntry[];
  lastUpdatedBy?: string;
  lastUpdatedAt?: string;
}

const formatRelativeTime = (isoDate?: string) => {
  if (!isoDate) return "Never";
  const target = new Date(isoDate);
  const now = new Date();
  const diff = now.getTime() - target.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days !== 1 ? "s" : ""} ago`;
};

export function StakeholderVisibilityControls({
  sections,
  onToggle,
  onReset,
  changeLog,
  lastUpdatedBy,
  lastUpdatedAt,
}: StakeholderVisibilityControlsProps) {
  const recentChanges = useMemo(() => changeLog.slice(0, 4), [changeLog]);

  return (
    <Card className="border-dashed border-primary/40 shadow-none">
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Curated Transparency</CardTitle>
          </div>
          <Badge variant="outline" className="gap-1">
            <History className="h-3 w-3" />
            {changeLog.length} change{changeLog.length === 1 ? "" : "s"}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Control what stakeholders can view on the shared dashboard. Every change is tracked in the transparency log.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            Last updated {formatRelativeTime(lastUpdatedAt)}
          </span>
          {lastUpdatedBy && (
            <>
              <span>•</span>
              <span>by {lastUpdatedBy}</span>
            </>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(sections) as Array<keyof StakeholderSectionVisibility>).map((sectionKey) => {
            const visible = sections[sectionKey];
            const metadata = SECTION_LABELS[sectionKey];
            return (
              <div
                key={sectionKey}
                className={`rounded-lg border p-4 transition-all ${
                  visible ? "border-green-200 bg-green-50" : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {visible ? (
                        <Eye className="h-4 w-4 text-green-600" />
                      ) : (
                        <EyeOff className="h-4 w-4 text-slate-500" />
                      )}
                      <p className="text-sm font-semibold text-foreground">{metadata.title}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {metadata.description}
                    </p>
                  </div>
                  <Switch
                    checked={visible}
                    onCheckedChange={(checked) => onToggle(sectionKey, checked)}
                    aria-label={`Toggle stakeholder visibility for ${metadata.title}`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              Recent stakeholder-facing changes
            </p>
            {onReset && (
              <Button
                size="sm"
                variant="ghost"
                className="h-8 rounded-full px-3 gap-2"
                onClick={onReset}
              >
                <RefreshCcw className="h-3 w-3" />
                Reset to defaults
              </Button>
            )}
          </div>
          {recentChanges.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-muted-foreground">
              No stakeholder visibility changes have been recorded yet.
            </div>
          ) : (
            <ol className="space-y-2 text-sm">
              {recentChanges.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2 shadow-sm"
                >
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{entry.userName}</span>
                    <span>{formatRelativeTime(entry.timestamp)}</span>
                  </div>
                  <p className="mt-1 text-sm text-foreground">{entry.message}</p>
                </li>
              ))}
            </ol>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

