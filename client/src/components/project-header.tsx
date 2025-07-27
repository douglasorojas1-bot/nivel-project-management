import { Project } from "@shared/schema";
import { formatDateRange } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";
import { CalendarDays, MapPin, Plus } from "lucide-react";

interface ProjectHeaderProps {
  project: Project;
  onAddTask: () => void;
}

export function ProjectHeader({ project, onAddTask }: ProjectHeaderProps) {
  return (
    <div className="mb-3">
      <div className="md:flex md:items-center md:justify-between">
        <div className="flex-1 min-w-0">
          <h2 className="text-3xl font-bold leading-7 text-hierarchy-primary sm:text-4xl sm:truncate">
            {project.name}
          </h2>
          <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:space-x-6">
            <div className="mt-2 flex items-center text-sm text-hierarchy-secondary">
              <CalendarDays className="mr-2 h-4 w-4" />
              <span>{formatDateRange(
                typeof project.startDate === 'string' ? project.startDate : project.startDate.toISOString(),
                typeof project.endDate === 'string' ? project.endDate : project.endDate.toISOString()
              )}</span>
            </div>
            {project.location && (
              <div className="mt-2 flex items-center text-sm text-hierarchy-secondary">
                <MapPin className="mr-2 h-4 w-4" />
                <span>{project.location}</span>
              </div>
            )}
          </div>
        </div>
        <div className="mt-4 flex md:mt-0 md:ml-4">
          <Button onClick={onAddTask}>
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>
    </div>
  );
}
