import React, { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useProjectStore } from "@/stores/projectStore";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Task, Project } from "@shared/schema";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { calculateTaskStatus } from '@/lib/task-status';
import { CalendarSidebar } from '@/components/calendar-sidebar';
import { Calendar, DollarSign, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from "@/components/ui/tooltip";

// Define the types for our views and props
type ScheduleView = 'timeline2' | 'split3' | 'calendar';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  headerless?: boolean;
}

// ============================================================================
// Schedule Shell Component for fixed viewport
// ============================================================================

const ScheduleShell: React.FC<{
  activeView: ScheduleView;
  setActiveView: (view: ScheduleView) => void;
  tasks: any[];
  project: any;
  earnedValueMetrics: any;
}> = ({ activeView, setActiveView, tasks, project, earnedValueMetrics }) => {
  return (
    <div className="h-full grid grid-rows-[auto_1fr] bg-white overflow-hidden">
      {/* Row 1: Tabs (sticky at panel top) */}
      <div className="sticky top-0 z-40 bg-white border-b">
        <div className="px-6 py-3">
          <nav className="flex space-x-6">
            {(['timeline2', 'split3', 'calendar'] as ScheduleView[]).map((view) => (
              <button
                key={view}
                onClick={() => setActiveView(view)}
                className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeView === view
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                }`}
              >
                {view === 'split3' ? 'Detail View' : 
                 view === 'timeline2' ? 'Gantt View' :
                 view === 'calendar' ? 'Calendar' : view}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Row 2: Calendar with sticky header and non-scrolling grid */}
      <CalendarView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} headerless={false} />
    </div>
  );
};

// ============================================================================
// Calendar View Component with Sidebar
// ============================================================================

const CalendarView: React.FC<ViewProps> = ({ tasks, project, headerless = false }) => {
  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    showCompleted: true,
    showWeekends: true,
    showOverdue: true,
    showMilestones: true,
  });

  // Calendar date calculations
  const dates = useMemo(() => {
    if (calendarView === 'month') {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const firstDay = new Date(year, month, 1);
      const firstDisplayDay = new Date(firstDay);
      firstDisplayDay.setDate(firstDisplayDay.getDate() - firstDay.getDay());
      
      const dates = [];
      for (let i = 0; i < 42; i++) { // 6 weeks
        const date = new Date(firstDisplayDay);
        date.setDate(date.getDate() + i);
        dates.push(date);
      }
      return dates;
    }
    return [currentDate];
  }, [currentDate, calendarView]);

  const navigateDate = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    if (calendarView === 'month') {
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
    }
    setCurrentDate(newDate);
  };

  // Keyboard navigation for convenience
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isTyping) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        navigateDate('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        navigateDate('next');
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        setCurrentDate(new Date());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigateDate]);

  // Filter tasks based on search and filters
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const matchesSearch = task.name.toLowerCase().includes(searchQuery.toLowerCase());
      const status = calculateTaskStatus(task, new Date());
      
      if (!filters.showCompleted && status === 'complete') return false;
      if (!filters.showOverdue && status === 'at-risk') return false;
      
      return matchesSearch;
    });
  }, [tasks, searchQuery, filters]);

  // Task counts for sidebar
  const taskCount = useMemo(() => {
    const completed = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const overdue = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const milestones = tasks.filter(t => t.name.toLowerCase().includes('milestone')).length;
    
    return {
      total: tasks.length,
      completed,
      overdue,
      milestones
    };
  }, [tasks]);

  const handleFilterChange = (filterName: string, enabled: boolean) => {
    setFilters(prev => ({
      ...prev,
      [filterName]: enabled
    }));
  };

  // Get tasks for a specific date
  const getTasksForDate = (date: Date) => {
    return filteredTasks.filter(task => {
      const taskStart = new Date(task.startDate);
      const taskEnd = new Date(task.endDate);
      taskStart.setHours(0, 0, 0, 0);
      taskEnd.setHours(23, 59, 59, 999);
      date.setHours(12, 0, 0, 0);
      
      return date >= taskStart && date <= taskEnd;
    });
  };

  return (
    <div className="grid grid-rows-[auto_1fr] h-full overflow-hidden">
      {/* Sticky month header under tabs */}
      {!headerless && (
        <div className="sticky top-0 z-30 bg-white border-b">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-normal">
                {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h1>
              <button onClick={() => navigateDate('prev')} className="p-2 hover:bg-gray-100 rounded-md" aria-label="Previous month">
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              <button onClick={() => navigateDate('next')} className="p-2 hover:bg-gray-100 rounded-md" aria-label="Next month">
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
              <button
                onClick={() => setCurrentDate(new Date())}
                className="ml-2 px-3 py-1.5 text-sm rounded-md border border-gray-300 hover:bg-gray-50"
              >
                Today
              </button>
              <label className="ml-2 text-xs text-gray-500" htmlFor="jump-month">Jump to</label>
              <input
                id="jump-month"
                type="month"
                className="ml-1 px-2 py-1 text-sm border rounded-md"
                value={`${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`}
                onChange={(e) => {
                  const [y, m] = e.target.value.split('-').map(Number);
                  if (!isNaN(y) && !isNaN(m)) {
                    const d = new Date(currentDate);
                    d.setFullYear(y);
                    d.setMonth(m - 1);
                    setCurrentDate(d);
                  }
                }}
              />
            </div>

            <div className="flex border border-gray-300 rounded-md overflow-hidden">
              {(['month','week','day'] as const).map(v => (
                <button
                  key={v}
                  onClick={() => setCalendarView(v)}
                  className={`px-3 py-1.5 text-sm font-medium capitalize ${
                    calendarView === v ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main content area with calendar and sidebar */}
      <div className="flex h-full">
        {/* Calendar section */}
        <div className="flex-1 relative overflow-hidden">
          {calendarView === 'month' && (
            <div className="h-full flex flex-col">
              {/* Week day headers */}
              <div className="flex-shrink-0 grid grid-cols-7 bg-white border-b border-gray-200">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, idx) => (
                  <div key={day} className={`py-3 px-4 text-center text-xs font-medium uppercase tracking-wide ${idx === 0 || idx === 6 ? 'text-gray-400' : 'text-gray-500'}`}>
                    {day}
                  </div>
                ))}
              </div>
              
              {/* Calendar grid */}
              <div className="flex-1 relative bg-white overflow-hidden">
                <TooltipProvider>
                  <div className="grid grid-cols-7 h-full">
                  {dates.map((date) => {
                    const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                    const isToday = date.toDateString() === new Date().toDateString();
                    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                    const tasksForDate = getTasksForDate(date);
                    
                    return (
                      <div 
                        key={date.toISOString()} 
                        className={`relative ${
                          !isCurrentMonth ? 'bg-gray-50/50' : 'bg-white'
                        } ${isWeekend ? 'bg-gray-50' : ''} ${!filters.showWeekends && isWeekend ? 'opacity-50 pointer-events-none' : ''} hover:bg-blue-50 transition-colors cursor-pointer min-h-[120px] border-r border-b border-gray-200`}
                      >
                        {/* Day number */}
                        <div className="absolute top-3 left-3 z-20">
                          {isToday ? (
                            <div className="bg-blue-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-sm font-medium">
                              {date.getDate()}
                            </div>
                          ) : (
                            <div className={`text-sm ${
                              isCurrentMonth ? 'text-gray-900 font-medium' : 'text-gray-400'
                            }`}>
                              {date.getDate()}
                            </div>
                          )}
                        </div>

                        {/* Task bars */}
                        <div className="absolute top-12 left-2 right-2 bottom-2 space-y-1">
                          {tasksForDate.slice(0, 3).map((task) => {
                            const status = calculateTaskStatus(task, new Date());
                            const statusColors = {
                              complete: 'bg-green-100 text-green-800 border-green-300',
                              active: 'bg-blue-100 text-blue-800 border-blue-300',
                              'at-risk': 'bg-red-100 text-red-800 border-red-300',
                              default: 'bg-gray-100 text-gray-800 border-gray-300'
                            };
                            
                            return (
                              <Tooltip key={task.id}>
                                <TooltipTrigger asChild>
                                  <div
                                    className={`text-xs px-2 py-1 rounded border truncate ${
                                      statusColors[status as keyof typeof statusColors] || statusColors.default
                                    }`}
                                  >
                                    {task.name}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <div className="text-xs">
                                    <div className="font-medium mb-0.5">{task.name}</div>
                                    <div>{new Date(task.startDate).toLocaleDateString()} - {new Date(task.endDate).toLocaleDateString()}</div>
                                    <div>Status: {status}</div>
                                  </div>
                                </TooltipContent>
                              </Tooltip>
                            );
                          })}
                          {tasksForDate.length > 3 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="text-xs text-gray-500 px-2 underline cursor-pointer">
                                  +{tasksForDate.length - 3} more
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                <div className="max-w-[220px]">
                                  {tasksForDate.slice(3, 10).map((t) => (
                                    <div key={t.id} className="text-xs truncate">{t.name}</div>
                                  ))}
                                  {tasksForDate.length > 10 && (
                                    <div className="text-[10px] text-gray-500 mt-1">and more...</div>
                                  )}
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </TooltipProvider>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <CalendarSidebar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filters={filters}
          onFilterChange={handleFilterChange}
          taskCount={taskCount}
        />
      </div>
    </div>
  );
};

// ============================================================================
// Main Schedule Component
// ============================================================================

function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [activeView, setActiveView] = useState<ScheduleView>('calendar');

  // Inject current date into store
  const { setCurrentDate } = useProjectStore();
  
  useEffect(() => {
    setCurrentDate(new Date());
  }, [setCurrentDate]);

  // Fetch projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000,
  });

  // Fetch project data
  const { project, tasks, earnedValueMetrics, isLoading, error } = useUnifiedProjectData(selectedProjectId);

  if (isLoading || projectsLoading) {
    return <SkeletonLoader />;
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-background">
        <div className="text-center text-muted-foreground">Error loading project schedule data. Please try again.</div>
      </div>
    );
  }

  const TOP_OFFSET = 64; // Height of app navbar

  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation */}
      <header className="bg-card shadow-soft border-b">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation />
            </div>
            
            <div className="flex items-center space-x-4">
              <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((proj: Project) => (
                    <SelectItem key={proj.id} value={proj.id.toString()}>
                      {proj.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ThemeToggle />
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {activeView === 'calendar' ? (
        // Fixed viewport panel for calendar view
        <div
          className="fixed inset-x-0 bg-white"
          style={{ top: TOP_OFFSET, bottom: 0 }}
        >
          <ScheduleShell 
            activeView={activeView}
            setActiveView={setActiveView}
            tasks={tasks}
            project={project}
            earnedValueMetrics={earnedValueMetrics}
          />
        </div>
      ) : (
        // Regular layout for other views
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          <div className="space-y-8">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-card-foreground">{project.name}: Schedule Analysis</h1>
              <p className="mt-2 text-lg text-muted-foreground">A unified view of the project timeline, tasks, and dependencies.</p>
              
              <div className="flex items-center space-x-6 text-sm text-muted-foreground mt-4">
                <div className="flex items-center">
                  <Calendar className="mr-2 h-4 w-4" />
                  {formatDate(project.startDate)} - {formatDate(project.endDate)}
                </div>
                <div className="flex items-center">
                  <DollarSign className="mr-2 h-4 w-4" />
                  {formatCurrency(parseFloat(project.totalBudget))} Total Budget
                </div>
                <div className="flex items-center">
                  <Clock className="mr-2 h-4 w-4" />
                  {tasks.length} Tasks
                </div>
              </div>
            </div>

            <Card className="bg-card">
              <div className="px-6 border-b">
                <nav className="-mb-px flex space-x-6">
                  {(['timeline2', 'split3', 'calendar'] as ScheduleView[]).map((view) => (
                    <button
                      key={view}
                      onClick={() => setActiveView(view)}
                      className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeView === view
                          ? 'border-primary text-primary'
                          : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                      }`}
                    >
                      {view === 'split3' ? 'Detail View' : 
                       view === 'timeline2' ? 'Gantt View' :
                       view === 'calendar' ? 'Calendar' : view}
                    </button>
                  ))}
                </nav>
              </div>
              
              <CardContent className="p-6">
                <div className="text-center text-muted-foreground">Other views coming soon...</div>
              </CardContent>
            </Card>
          </div>
        </main>
      )}
    </div>
  );
}

export default Schedule;