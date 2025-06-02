import { Project } from "@shared/schema";
import { formatDateRange } from "@/lib/date-utils";
import { Button } from "@/components/ui/button";
import { CalendarDays, MapPin, Download, Plus } from "lucide-react";

interface ProjectHeaderProps {
  project: Project;
  onAddTask: () => void;
  onExportReport: () => void;
}

export function ProjectHeader({ project, onAddTask, onExportReport }: ProjectHeaderProps) {
  return (
    <div className="mb-8">
      <div className="md:flex md:items-center md:justify-between">
        <div className="flex-1 min-w-0">
          <h2 className="text-3xl font-bold leading-7 text-gray-900 sm:text-4xl sm:truncate">
            {project.name}
          </h2>
          <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:space-x-6">
            <div className="mt-2 flex items-center text-sm text-gray-500">
              <CalendarDays className="mr-2 h-4 w-4" />
              <span>{formatDateRange(project.startDate, project.endDate)}</span>
            </div>
            {project.location && (
              <div className="mt-2 flex items-center text-sm text-gray-500">
                <MapPin className="mr-2 h-4 w-4" />
                <span>{project.location}</span>
              </div>
            )}
          </div>
        </div>
        <div className="mt-4 flex md:mt-0 md:ml-4 space-x-3">
          <Button variant="outline" onClick={onExportReport}>
            <Download className="mr-2 h-4 w-4" />
            Export Report
          </Button>
          <Button onClick={onAddTask}>
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>
    </div>
  );
}
