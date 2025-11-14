import { useMemo } from "react";
import { Project } from "@shared/schema";
import { formatDateRange } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";
import { CalendarDays, MapPin, Plus } from "lucide-react";

interface ProjectHeaderProps {
  project: Project;
  onAddTask?: () => void;
  canEdit?: boolean;
}

export function ProjectHeader({ project, onAddTask, canEdit = true }: ProjectHeaderProps) {

  const durationLabel = useMemo(() => {
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const location = project.location ?? "Location TBD";
    return `${location} · ${diffDays}-day window`;
  }, [project.startDate, project.endDate, project.location]);

  const actionPills = [
    { label: "What-If", accent: "text-blue-900 border-blue-200 bg-blue-50" },
    { label: "Summary", accent: "text-teal-900 border-teal-200 bg-teal-50" },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border/60 bg-card/80 shadow-sm p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold text-foreground">{project.name}</h2>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5" />
                {durationLabel}
              </span>
              <span className="inline-flex items-center gap-2 text-xs sm:text-sm">
                <CalendarDays className="h-3 w-3" />
                {formatDateRange(project.startDate.toString(), project.endDate.toString())}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actionPills.map((pill) => (
              <span
                key={pill.label}
                className={`px-4 py-1.5 rounded-full text-sm font-medium border ${pill.accent}`}
              >
                {pill.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {canEdit && onAddTask && (
        <div className="flex">
          <Button onClick={onAddTask} className="rounded-full px-6">
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        </div>
      )}
    </div>
  );
}
