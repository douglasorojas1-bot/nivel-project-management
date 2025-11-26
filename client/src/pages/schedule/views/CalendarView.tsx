import React, { useCallback, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import {
  DateSelectArg,
  EventClickArg,
  EventContentArg,
  DatesSetArg
} from "@fullcalendar/core";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";

import { Task } from "@shared/schema";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { FEATURE_FLAGS, FILTER_TYPES } from "@/lib/constants";
import { calculateTaskStatus } from "@/lib/task-status";
import { cn } from "@/lib/utils";
import { ViewProps } from "../types";
import { Calendar as CalendarIcon, Filter, Search, ChevronLeft, ChevronRight, Layers } from "lucide-react";

import "./calendar-view.css";
import { buildTaskDrawerData } from "../utils/task-drawer";

type FullCalendarView = "dayGridMonth" | "timeGridWeek" | "timeGridDay";

type StatusToken = {
  badge: string;
  border: string;
  accent: string;
  label: string;
};

const FILTER_MENU = [
  { value: FILTER_TYPES.AT_RISK, label: "At Risk", description: "Activities flagged as at-risk" },
  { value: FILTER_TYPES.OVERDUE, label: "Overdue", description: "Activities that have passed their end date" },
  { value: FILTER_TYPES.UPCOMING, label: "Upcoming", description: "Due within the next 7 days" },
  { value: FILTER_TYPES.ACTIVE, label: "Active", description: "Currently in progress" },
  { value: FILTER_TYPES.COMPLETED, label: "Completed", description: "Finished work packages" }
] as const;

const STATUS_STYLES: Record<string, StatusToken> = {
  "at-risk": {
    badge: "nivel-status-at-risk",
    border: "bg-red-100 text-red-700",
    accent: "border-red-200 bg-red-50 text-red-600",
    label: "At Risk"
  },
  "behind": {
    badge: "nivel-status-behind",
    border: "bg-amber-100 text-amber-700",
    accent: "border-amber-200 bg-amber-50 text-amber-600",
    label: "Delayed"
  },
  "active": {
    badge: "nivel-status-active",
    border: "bg-blue-100 text-blue-700",
    accent: "border-blue-200 bg-blue-50 text-blue-600",
    label: "In Progress"
  },
  "complete": {
    badge: "nivel-status-complete",
    border: "bg-emerald-100 text-emerald-700",
    accent: "border-emerald-200 bg-emerald-50 text-emerald-600",
    label: "Complete"
  },
  "scheduled": {
    badge: "nivel-status-scheduled",
    border: "bg-slate-100 text-slate-700",
    accent: "border-slate-200 bg-slate-50 text-slate-600",
    label: "Scheduled"
  }
};

const CALENDAR_VIEWS: Array<{ id: FullCalendarView; label: string }> = [
  { id: "dayGridMonth", label: "Month" },
  { id: "timeGridWeek", label: "Week" },
  { id: "timeGridDay", label: "Day" }
];

const formatDateRangeSummary = (dateRange: DatesSetArg | null) => {
  if (!dateRange) {
    return "";
  }

  const { start, end, view } = dateRange;
  if (view.type === "dayGridMonth") {
    return view.title;
  }

  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: view.type === "timeGridDay" ? "numeric" : undefined
  });

  const formattedStart = formatter.format(start);
  const formattedEnd = formatter.format(new Date(end.getTime() - 1));

  if (formattedStart === formattedEnd) {
    return formattedStart;
  }

  return `${formattedStart} - ${formattedEnd}`;
};

const getInclusiveEndISO = (
  startDate: Date | string,
  endDate?: Date | string | null
) => {
  const start = new Date(startDate);
  const end = new Date(endDate ?? startDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return {
      start: startDate,
      end: endDate ?? startDate,
      allDay: true
    };
  }

  // Treat schedule tasks as all-day blocks and extend the end date so FullCalendar renders inclusively
  const inclusiveEnd = new Date(end);
  inclusiveEnd.setDate(inclusiveEnd.getDate() + 1);
  inclusiveEnd.setHours(0, 0, 0, 0);

  return {
    start: start.toISOString(),
    end: inclusiveEnd.toISOString(),
    allDay: true
  };
};

const applyLocalFilters = (
  tasks: Task[],
  searchTerm: string,
  activeFilters: string[]
) => {
  const now = new Date();
  let result = tasks;

  if (searchTerm) {
    const query = searchTerm.toLowerCase();
    result = result.filter((task) => {
      const name = task.name?.toLowerCase() ?? "";
      const description = task.description?.toLowerCase() ?? "";
      return name.includes(query) || description.includes(query);
    });
  }

  if (activeFilters.length > 0) {
    result = result.filter((task) => {
      const status = calculateTaskStatus(task, now);
      const endDate = new Date(task.endDate);
      const isOverdue = endDate < now && status !== "complete";
      const isUpcoming =
        endDate >= now &&
        endDate <= new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

      for (const filter of activeFilters) {
        switch (filter) {
          case FILTER_TYPES.AT_RISK:
            if (status === "at-risk") return true;
            break;
          case FILTER_TYPES.OVERDUE:
            if (isOverdue) return true;
            break;
          case FILTER_TYPES.UPCOMING:
            if (isUpcoming) return true;
            break;
          case FILTER_TYPES.ACTIVE:
            if (status === "active") return true;
            break;
          case FILTER_TYPES.COMPLETED:
            if (status === "complete") return true;
            break;
          default:
            break;
        }
      }

      return activeFilters.includes(FILTER_TYPES.ALL);
    });
  }

  return result;
};

const CalendarView: React.FC<ViewProps & {
  filteredTasks?: Task[];
  searchTerm?: string;
  setSearchTerm?: (term: string) => void;
  activeFilters?: string[];
  setActiveFilters?: (filters: string[]) => void;
}> = ({
  tasks,
  filteredTasks,
  project,
  headerless = false,
  searchTerm: propSearchTerm,
  setSearchTerm: propSetSearchTerm,
  activeFilters: propActiveFilters,
  setActiveFilters: propSetActiveFilters,
  openMilestoneDrawer
}) => {
  const calendarRef = useRef<FullCalendar | null>(null);
  const [calendarView, setCalendarView] = useState<FullCalendarView>("dayGridMonth");
  const [showWeekends, setShowWeekends] = useState(true);
  const [dateSummary, setDateSummary] = useState<DatesSetArg | null>(null);

  // Local fallbacks for schedule-embedded filters/search if parent isn't controlling them
  const [localSearchTerm, setLocalSearchTerm] = useState("");
  const [localActiveFilters, setLocalActiveFilters] = useState<string[]>([]);

  const searchTerm = propSearchTerm ?? localSearchTerm;
  const setSearchTerm = propSetSearchTerm ?? setLocalSearchTerm;
  const activeFilters = propActiveFilters ?? localActiveFilters;
  const setActiveFilters = propSetActiveFilters ?? setLocalActiveFilters;

  const visibleTasks = useMemo(() => {
    if (filteredTasks) {
      return filteredTasks;
    }
    return applyLocalFilters(tasks, searchTerm ?? "", activeFilters ?? []);
  }, [tasks, filteredTasks, searchTerm, activeFilters]);

  const eventData = useMemo(() => {
    const now = new Date();

    return visibleTasks.map((task) => {
      const status = calculateTaskStatus(task, now);
      const statusToken =
        STATUS_STYLES[status] ?? STATUS_STYLES["scheduled"];
      const { start, end, allDay } = getInclusiveEndISO(
        task.startDate,
        task.endDate
      );

      return {
        id: String(task.id),
        title: task.name,
        start,
        end,
        allDay,
        display: "block" as const,
        extendedProps: {
          task,
          status,
          statusToken,
          progress: task.progressPercent ?? 0
        }
      };
    });
  }, [visibleTasks]);

  const statusSummary = useMemo(() => {
    const summary: Record<string, number> = {
      "at-risk": 0,
      active: 0,
      complete: 0,
      scheduled: 0
    };

    const now = new Date();
    visibleTasks.forEach((task) => {
      const status = calculateTaskStatus(task, now);
      summary[status] = (summary[status] ?? 0) + 1;
    });

    return summary;
  }, [visibleTasks]);

  const handleViewChange = useCallback((viewId: FullCalendarView) => {
    const api = calendarRef.current?.getApi();
    if (!api) return;

    api.changeView(viewId);
    setCalendarView(viewId);
  }, []);

  const handleNavigate = useCallback((direction: "prev" | "next" | "today") => {
    const api = calendarRef.current?.getApi();
    if (!api) return;

    if (direction === "today") {
      api.today();
    } else if (direction === "prev") {
      api.prev();
    } else {
      api.next();
    }
  }, []);

  const handleEventClick = useCallback((event: EventClickArg) => {
    const task = event.event.extendedProps.task as Task | undefined;
    if (!task) return;
    if (openMilestoneDrawer) {
      const drawerData = buildTaskDrawerData(task, tasks, { context: "calendar" });
      openMilestoneDrawer(drawerData);
    }
  }, [openMilestoneDrawer, tasks]);

  const renderEventContent = useCallback((eventInfo: EventContentArg) => {
    const task = eventInfo.event.extendedProps.task as Task;
    const status = eventInfo.event.extendedProps.status as string;
    const token = STATUS_STYLES[status] ?? STATUS_STYLES["scheduled"];

    return (
      <div className={cn("nivel-calendar-event-content", token.badge)}>
        <div className="nivel-calendar-event-title">
          {eventInfo.timeText && (
            <span className="nivel-calendar-event-time">{eventInfo.timeText}</span>
          )}
          <span>{task.name}</span>
        </div>
      </div>
    );
  }, []);

  const handleFiltersToggle = useCallback((value: string, checked: boolean) => {
    const current = activeFilters ?? [];
    let next: string[];

    if (checked) {
      next = current.includes(value) ? current : [...current, value];
    } else {
      next = current.filter((item) => item !== value);
    }

    setActiveFilters(next);
  }, [activeFilters, setActiveFilters]);

  const handleDatesSet = useCallback((arg: DatesSetArg) => {
    setDateSummary(arg);
  }, []);

  const handleSelectEmptyDate = useCallback(
    (selection: DateSelectArg) => {
      if (!FEATURE_FLAGS.DEBUG_LOGGING) return;
      console.info("[CalendarView] Empty date selected:", selection);
    },
    []
  );

  return (
    <div className="flex h-full flex-col">
      {!headerless && (
        <div className="pb-4">
          <Card className="border border-border bg-card shadow-none">
            <CardContent className="space-y-4 p-4 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CalendarIcon className="h-4 w-4 text-primary" />
                    <span>{project?.name ?? "Selected Project"}</span>
                  </div>
                  <h2 className="mt-1 text-2xl font-semibold text-foreground">
                    {formatDateRangeSummary(dateSummary) || "Schedule Calendar"}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {visibleTasks.length} task{visibleTasks.length === 1 ? "" : "s"} scheduled
                  </p>
                </div>

                <div className="filter-scroll-mobile">
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleNavigate("prev")}
                    aria-label="Previous period"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    onClick={() => handleNavigate("next")}
                    aria-label="Next period"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" onClick={() => handleNavigate("today")}>
                    Today
                  </Button>

                  <div className="inline-flex rounded-full border border-border bg-background p-1">
                    {CALENDAR_VIEWS.map(({ id, label }) => (
                      <Button
                        key={id}
                        variant={calendarView === id ? "default" : "ghost"}
                        size="sm"
                        className={cn(
                          "rounded-full px-4 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                          calendarView === id ? "shadow-sm" : "text-muted-foreground"
                        )}
                        onClick={() => handleViewChange(id)}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-1 items-center gap-3">
                  <div className="relative w-full md:max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={searchTerm ?? ""}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Search activities by name or description"
                      className="pl-10"
                    />
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" className="gap-2">
                        <Filter className="h-4 w-4" />
                        Filters
                        {activeFilters?.length ? (
                          <Badge variant="secondary" className="ml-1 rounded-full text-xs">
                            {activeFilters.length}
                          </Badge>
                        ) : null}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-64">
                      <DropdownMenuLabel>Highlight Activities</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {FILTER_MENU.map((filter) => (
                        <DropdownMenuCheckboxItem
                          key={filter.value}
                          checked={activeFilters?.includes(filter.value) ?? false}
                          onCheckedChange={(checked) => handleFiltersToggle(filter.value, !!checked)}
                        >
                          <div className="flex flex-col">
                            <span className="text-sm font-medium">{filter.label}</span>
                            <span className="text-xs text-muted-foreground">{filter.description}</span>
                          </div>
                        </DropdownMenuCheckboxItem>
                      ))}
                      <DropdownMenuSeparator />
                      <DropdownMenuCheckboxItem
                        checked={showWeekends}
                        onCheckedChange={(checked) => setShowWeekends(!!checked)}
                      >
                        Show Weekends
                      </DropdownMenuCheckboxItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="filter-scroll-mobile">
                  {Object.entries(statusSummary).map(([status, count]) => {
                    const token = STATUS_STYLES[status] ?? STATUS_STYLES["scheduled"];
                    return (
                      <span
                        key={status}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap",
                          token.accent
                        )}
                      >
                        <Layers className="h-3 w-3" />
                        {token.label}
                        <Badge variant="outline" className="border-transparent bg-white/70 text-foreground">
                          {count}
                        </Badge>
                      </span>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="nivel-calendar flex-1 overflow-hidden rounded-xl border border-border bg-white shadow-sm">
        <FullCalendar
          ref={calendarRef}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView={calendarView}
          height="100%"
          events={eventData}
          weekends={showWeekends}
          headerToolbar={false}
          nowIndicator
          dayMaxEvents={3}
          selectable
          selectMirror
          eventClick={handleEventClick}
          eventContent={renderEventContent}
          eventClassNames={(event) => {
            const status = (event.event.extendedProps.status as string) ?? "scheduled";
            const token = STATUS_STYLES[status] ?? STATUS_STYLES["scheduled"];
            return ["nivel-calendar-event", token.badge];
          }}
          select={handleSelectEmptyDate}
          datesSet={handleDatesSet}
          slotMinTime="06:00:00"
          slotMaxTime="20:00:00"
        />
      </div>

    </div>
  );
};

export default CalendarView;
