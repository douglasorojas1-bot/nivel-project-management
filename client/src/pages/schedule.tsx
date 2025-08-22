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

      {/* Row 2: Content based on active view */}
      <div className="flex-1 overflow-hidden">
        {activeView === 'calendar' && (
          <CalendarView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} headerless={false} />
        )}
        {activeView === 'timeline2' && (
          <GanttView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} headerless={false} />
        )}
        {activeView === 'split3' && (
          <DetailView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} headerless={false} />
        )}
      </div>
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
              <button onClick={() => navigateDate('prev')} className="p-2 hover:bg-gray-100 rounded-md">
                <ChevronLeft className="w-5 h-5 text-gray-600" />
              </button>
              <button onClick={() => navigateDate('next')} className="p-2 hover:bg-gray-100 rounded-md">
                <ChevronRight className="w-5 h-5 text-gray-600" />
              </button>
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
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                  <div key={day} className="py-3 px-4 text-center text-xs font-medium text-gray-500 uppercase tracking-wide">
                    {day}
                  </div>
                ))}
              </div>
              
              {/* Calendar grid */}
              <div className="flex-1 relative bg-white overflow-hidden">
                <div className="grid grid-cols-7 h-full">
                  {dates.map((date, dateIndex) => {
                    const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                    const isToday = date.toDateString() === new Date().toDateString();
                    const tasksForDate = getTasksForDate(date);
                    
                    return (
                      <div 
                        key={date.toISOString()} 
                        className={`relative ${
                          !isCurrentMonth ? 'bg-gray-50/50' : 'bg-white'
                        } hover:bg-blue-50 transition-colors cursor-pointer min-h-[120px] border-r border-b border-gray-200`}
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
                          {tasksForDate.slice(0, 3).map((task, taskIndex) => {
                            const status = calculateTaskStatus(task, new Date());
                            const statusColors = {
                              complete: 'bg-green-100 text-green-800 border-green-300',
                              active: 'bg-blue-100 text-blue-800 border-blue-300',
                              'at-risk': 'bg-red-100 text-red-800 border-red-300',
                              default: 'bg-gray-100 text-gray-800 border-gray-300'
                            };
                            
                            return (
                              <div
                                key={task.id}
                                className={`text-xs px-2 py-1 rounded border truncate ${
                                  statusColors[status as keyof typeof statusColors] || statusColors.default
                                }`}
                                title={task.name}
                              >
                                {task.name}
                              </div>
                            );
                          })}
                          {tasksForDate.length > 3 && (
                            <div className="text-xs text-gray-500 px-2">
                              +{tasksForDate.length - 3} more
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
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
// Gantt View Component
// ============================================================================

const GanttView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, headerless = false }) => {
  return (
    <div className="h-full flex flex-col bg-white">
      {/* Toolbar - appears ABOVE chart cards for Gantt view */}
      {!headerless && (
        <div className="sticky top-0 z-30 bg-white border-b px-6 py-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Gantt Chart Timeline</h2>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">Total Tasks: {tasks.length}</span>
            </div>
          </div>
        </div>
      )}
      
      {/* Chart Cards Area */}
      <div className="flex-1 p-6 space-y-6 overflow-auto">
        {/* Project Overview Card */}
        <Card className="bg-white shadow-sm">
          <CardContent className="p-6">
            <h3 className="text-lg font-medium mb-4">Project Timeline Overview</h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Start Date:</span>
                <div className="font-medium">{formatDate(project.startDate)}</div>
              </div>
              <div>
                <span className="text-gray-600">End Date:</span>
                <div className="font-medium">{formatDate(project.endDate)}</div>
              </div>
              <div>
                <span className="text-gray-600">Total Budget:</span>
                <div className="font-medium">{formatCurrency(parseFloat(project.totalBudget))}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tasks Timeline Card */}
        <Card className="bg-white shadow-sm">
          <CardContent className="p-6">
            <h3 className="text-lg font-medium mb-4">Task Timeline</h3>
            <div className="space-y-3">
              {tasks.map((task) => {
                const status = calculateTaskStatus(task, new Date());
                const statusColors = {
                  complete: 'bg-green-100 border-green-300',
                  active: 'bg-blue-100 border-blue-300',
                  'at-risk': 'bg-red-100 border-red-300',
                  default: 'bg-gray-100 border-gray-300'
                };
                
                return (
                  <div key={task.id} className={`p-4 rounded-lg border ${statusColors[status as keyof typeof statusColors] || statusColors.default}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium">{task.name}</h4>
                        <p className="text-sm text-gray-600">
                          {formatDate(task.startDate)} - {formatDate(task.endDate)}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium">{task.progressPercent}% Complete</div>
                        <div className="text-sm text-gray-600">{formatCurrency(parseFloat(task.estimatedCost))}</div>
                      </div>
                    </div>
                    <div className="mt-2 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full" 
                        style={{ width: `${task.progressPercent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// ============================================================================
// Detail View Component
// ============================================================================

const DetailView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, headerless = false }) => {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  
  return (
    <div className="h-full flex bg-white">
      {/* Task List Panel */}
      <div className="w-1/2 border-r bg-white flex flex-col">
        <div className="sticky top-0 z-30 bg-white border-b px-6 py-3">
          <h2 className="text-lg font-medium">Task Details</h2>
        </div>
        
        <div className="flex-1 overflow-auto">
          <div className="space-y-2 p-4">
            {tasks.map((task) => {
              const status = calculateTaskStatus(task, new Date());
              const isSelected = selectedTask?.id === task.id;
              
              return (
                <div
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                    isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium text-gray-900">{task.name}</h3>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      status === 'complete' ? 'bg-green-100 text-green-800' :
                      status === 'active' ? 'bg-blue-100 text-blue-800' :
                      status === 'at-risk' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-gray-600">Progress: {task.progressPercent}%</span>
                    <span className="text-sm font-medium">{formatCurrency(parseFloat(task.estimatedCost))}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Detail Panel */}
      <div className="w-1/2 bg-gray-50 flex flex-col">
        <div className="sticky top-0 z-30 bg-white border-b px-6 py-3">
          <h2 className="text-lg font-medium">
            {selectedTask ? selectedTask.name : 'Select a task to view details'}
          </h2>
        </div>
        
        <div className="flex-1 overflow-auto p-6">
          {selectedTask ? (
            <div className="space-y-6">
              {/* Task Information */}
              <Card className="bg-white shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-lg font-medium mb-4">Task Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-600">Start Date</label>
                      <div className="text-gray-900">{formatDate(selectedTask.startDate)}</div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-600">End Date</label>
                      <div className="text-gray-900">{formatDate(selectedTask.endDate)}</div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-600">Progress</label>
                      <div className="text-gray-900">{selectedTask.progressPercent}%</div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-600">Estimated Cost</label>
                      <div className="text-gray-900">{formatCurrency(parseFloat(selectedTask.estimatedCost))}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Progress Visualization */}
              <Card className="bg-white shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-lg font-medium mb-4">Progress Overview</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span>Completion</span>
                      <span>{selectedTask.progressPercent}%</span>
                    </div>
                    <div className="bg-gray-200 rounded-full h-3">
                      <div 
                        className="bg-blue-600 h-3 rounded-full transition-all" 
                        style={{ width: `${selectedTask.progressPercent}%` }}
                      ></div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Dependencies */}
              <Card className="bg-white shadow-sm">
                <CardContent className="p-6">
                  <h3 className="text-lg font-medium mb-4">Dependencies</h3>
                  {selectedTask.dependencies && selectedTask.dependencies.trim().length > 0 ? (
                    <div className="space-y-2">
                      {selectedTask.dependencies.split(',').map((depId, index) => {
                        const depTask = tasks.find(t => t.id === parseInt(depId.trim()));
                        return depTask ? (
                          <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                            <span className="font-medium">{depTask.name}</span>
                            <span className="text-sm text-gray-600">{depTask.progressPercent}% complete</span>
                          </div>
                        ) : null;
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-600 text-sm">No dependencies</p>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-gray-500">
                <div className="text-lg font-medium">Select a Task</div>
                <p className="text-sm">Click on a task from the left panel to view its details</p>
              </div>
            </div>
          )}
        </div>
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