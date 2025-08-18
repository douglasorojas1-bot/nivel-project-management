import React, { useState, useMemo, useEffect } from "react";
import { useParams } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import Navigation from "@/components/navigation";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { calculateTaskStatus } from "@/lib/task-status";
import { NetworkDiagramCustom } from "@/components/network-diagram-custom";
import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import {
  ArrowLeft,
  Bot,
  Calendar,
  Clock,
  DollarSign,
  Search,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Link } from "wouter";

// Define the types for our views and props
type ScheduleView = "gantt" | "cmp" | "grid" | "timeline";
type LayoutMode = "gantt-only" | "grid-only" | "split-vertical";

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  hideToolbar?: boolean;
}

// ============================================================================
// Unified Schedule Toolbar Component (Your Solution)
// ============================================================================

const ScheduleToolbar: React.FC<{
  layout: LayoutMode;
  setLayout: (v: LayoutMode) => void;
  onFilterChange: (k: string, v: any) => void;
  filters: Record<string, any>;
}> = ({ layout, setLayout, filters, onFilterChange }) => {
  return (
    <div className="w-full px-6 py-4 border-b bg-card sticky top-0 z-10">
      <div className="flex flex-wrap items-center gap-3">
        {/* Status Filter Buttons */}
        <div className="flex gap-2">
          <Button
            variant={filters.status === 'all' ? "default" : "outline"}
            size="sm"
            onClick={() => onFilterChange('status', 'all')}
          >
            All Tasks
          </Button>
          <Button
            variant={filters.status === 'at-risk' ? "default" : "outline"}
            size="sm"
            onClick={() => onFilterChange('status', 'at-risk')}
          >
            At-Risk
          </Button>
          <Button
            variant={filters.status === 'overdue' ? "default" : "outline"}
            size="sm"
            onClick={() => onFilterChange('status', 'overdue')}
          >
            Overdue
          </Button>
          <Button
            variant={filters.status === 'active' ? "default" : "outline"}
            size="sm"
            onClick={() => onFilterChange('status', 'active')}
          >
            Active
          </Button>
          <Button
            variant={filters.status === 'completed' ? "default" : "outline"}
            size="sm"
            onClick={() => onFilterChange('status', 'completed')}
          >
            Completed
          </Button>
        </div>

        {/* Search and Date Filters */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search tasks..."
              value={filters.search || ""}
              onChange={(e) => onFilterChange('search', e.target.value)}
              className="pl-10 w-64"
            />
          </div>
          <Input
            type="date"
            value={filters.startDate || ""}
            onChange={(e) => onFilterChange('startDate', e.target.value)}
            className="w-36"
          />
          <span className="text-muted-foreground">to</span>
          <Input
            type="date"
            value={filters.endDate || ""}
            onChange={(e) => onFilterChange('endDate', e.target.value)}
            className="w-36"
          />
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => onFilterChange('clear', true)}
          >
            Clear All
          </Button>
        </div>

        {/* Layout Mode Controls - Your Fix Solution */}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground">View Mode:</span>
          <Button
            variant={layout === 'grid-only' ? "default" : "outline"}
            size="sm"
            onClick={() => setLayout('grid-only')}
          >
            Grid Only
          </Button>
          <Button
            variant={layout === 'split-vertical' ? "default" : "outline"}
            size="sm"
            onClick={() => setLayout('split-vertical')}
          >
            Split View
          </Button>
          <Button
            variant={layout === 'gantt-only' ? "default" : "outline"}
            size="sm"
            onClick={() => setLayout('gantt-only')}
          >
            Gantt Only
          </Button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Child View Components (Your Solution - hideToolbar)
// ============================================================================

// CPM Network Diagram View
const CmpView: React.FC<ViewProps> = ({ tasks }) => (
  <div>
    <NetworkDiagramCustom tasks={tasks} />
  </div>
);

// Simple Gantt Chart View Section (Your Solution)
const GanttSection: React.FC<ViewProps> = ({ tasks, project, hideToolbar = false }) => {
  return (
    <div className="h-64 border rounded-lg overflow-auto bg-muted/20">
      <div className="p-4">
        <div className="space-y-2">
          {tasks.map(task => {
            const projectStart = new Date(project.startDate);
            const projectEnd = new Date(project.endDate);
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const projectRange = projectEnd.getTime() - projectStart.getTime();
            const left = ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100;
            const width = ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100;
            
            return (
              <div key={task.id} className="flex items-center gap-4 h-8">
                <div className="w-48 text-sm font-medium truncate">{task.name}</div>
                <div className="flex-1 relative h-6 bg-muted rounded">
                  <div 
                    className="absolute h-full bg-primary rounded"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    <div 
                      className="h-full bg-primary/80 rounded"
                      style={{ width: `${task.progressPercent || 0}%` }}
                    />
                  </div>
                </div>
                <div className="w-16 text-xs text-muted-foreground text-right">
                  {task.progressPercent || 0}%
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Task Grid Section (Your Solution)
const GridSection: React.FC<ViewProps> = ({ tasks, project, hideToolbar = false }) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b">
            <th className="text-left py-3 px-4 font-medium">Task Name</th>
            <th className="text-left py-3 px-4 font-medium">Start Date</th>
            <th className="text-left py-3 px-4 font-medium">End Date</th>
            <th className="text-left py-3 px-4 font-medium">Duration (Days)</th>
            <th className="text-left py-3 px-4 font-medium">Progress %</th>
            <th className="text-left py-3 px-4 font-medium">Status</th>
            <th className="text-left py-3 px-4 font-medium">Est. Cost</th>
            <th className="text-left py-3 px-4 font-medium">Actual Cost</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map(task => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const durationDays = Math.ceil((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24));
            
            return (
              <tr key={task.id} className="border-b hover:bg-muted/50">
                <td className="py-3 px-4 font-medium">{task.name}</td>
                <td className="py-3 px-4 text-muted-foreground">{formatDate(task.startDate)}</td>
                <td className="py-3 px-4 text-muted-foreground">{formatDate(task.endDate)}</td>
                <td className="py-3 px-4 text-muted-foreground">{durationDays}</td>
                <td className="py-3 px-4">
                  <div className="flex items-center space-x-2">
                    <div className="w-16 h-2 bg-slate-200 rounded">
                      <div 
                        className="h-full bg-primary rounded"
                        style={{ width: `${task.progressPercent || 0}%` }}
                      />
                    </div>
                    <span className="text-xs">{task.progressPercent || 0}%</span>
                  </div>
                </td>
                <td className="py-3 px-4">
                  {(() => {
                    const taskStatus = calculateTaskStatus(task, new Date());
                    return (
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        taskStatus === 'complete' ? 'bg-green-100 text-green-800' :
                        taskStatus === 'active' ? 'bg-blue-100 text-blue-800' :
                        taskStatus === 'at-risk' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {taskStatus}
                      </span>
                    );
                  })()}
                </td>
                <td className="py-3 px-4 text-muted-foreground">${task.estimatedCost || 0}</td>
                <td className="py-3 px-4 text-muted-foreground">${task.actualCost || 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

// Simple Timeline View 
const TimelineView: React.FC<ViewProps> = ({ tasks, project }) => (
  <div className="space-y-4">
    <div className="flex justify-between text-xs text-muted-foreground mb-4">
      <span>{formatDate(project.startDate)}</span>
      <span>Today</span>
      <span>{formatDate(project.endDate)}</span>
    </div>
    <div className="space-y-3">
      {tasks.map(task => {
        const projectStart = new Date(project.startDate);
        const projectEnd = new Date(project.endDate);
        const taskStart = new Date(task.startDate);
        const taskEnd = new Date(task.endDate);
        const projectRange = projectEnd.getTime() - projectStart.getTime();
        const left = ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100;
        const width = ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100;
        
        return (
          <div key={task.id} className="flex items-center space-x-4">
            <div className="w-48 text-sm font-medium truncate">{task.name}</div>
            <div className="flex-1 relative h-6 bg-muted rounded">
              <div 
                className="absolute h-full bg-primary rounded"
                style={{ left: `${left}%`, width: `${width}%` }}
              >
                <div 
                  className="h-full bg-primary/80 rounded"
                  style={{ width: `${task.progressPercent || 0}%` }}
                />
              </div>
            </div>
            <div className="w-16 text-xs text-muted-foreground text-right">
              {task.progressPercent || 0}%
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

// Grid View 
const GridView: React.FC<ViewProps> = ({ tasks }) => (
  <div className="overflow-x-auto">
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b">
          <th className="text-left py-3 px-4 font-medium">Task Name</th>
          <th className="text-left py-3 px-4 font-medium">Start Date</th>
          <th className="text-left py-3 px-4 font-medium">End Date</th>
          <th className="text-left py-3 px-4 font-medium">Progress</th>
          <th className="text-left py-3 px-4 font-medium">Status</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map(task => (
          <tr key={task.id} className="border-b hover:bg-muted/50">
            <td className="py-3 px-4 font-medium">{task.name}</td>
            <td className="py-3 px-4 text-muted-foreground">{formatDate(task.startDate)}</td>
            <td className="py-3 px-4 text-muted-foreground">{formatDate(task.endDate)}</td>
            <td className="py-3 px-4">
              <div className="flex items-center space-x-2">
                <div className="w-16 h-2 bg-slate-200 rounded">
                  <div 
                    className="h-full bg-primary rounded"
                    style={{ width: `${task.progressPercent || 0}%` }}
                  />
                </div>
                <span className="text-xs">{task.progressPercent || 0}%</span>
              </div>
            </td>
            <td className="py-3 px-4">
              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                task.status === 'complete' ? 'bg-success/10 text-success' :
                task.status === 'active' ? 'bg-primary/10 text-primary' :
                task.status === 'at-risk' ? 'bg-error/10 text-error' :
                'bg-muted text-muted-foreground'
              }`}>
                {task.status}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ============================================================================
// Main Schedule Page Component (Your Solution)
// ============================================================================

export default function SchedulePage() {
  const params = useParams();
  const projectId = Number(params.id || 1);
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [activeView, setActiveView] = useState<ScheduleView>('gantt');
  const [showAIDialog, setShowAIDialog] = useState(false);
  
  // Your Solution: Layout and Filter State
  const [layout, setLayout] = useState<LayoutMode>('split-vertical');
  const [filters, setFilters] = useState<Record<string, any>>({ 
    status: 'all',
    search: '',
    startDate: '',
    endDate: ''
  });

  const onFilterChange = (k: string, v: any) => {
    if (k === 'clear') {
      setFilters({ status: 'all', search: '', startDate: '', endDate: '' });
    } else {
      setFilters((f) => ({ ...f, [k]: v }));
    }
  };

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000,
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error } = useUnifiedProjectData(selectedProjectId);

  // Calculate schedule metrics
  const scheduleMetrics = useMemo(() => {
    if (!tasks || tasks.length === 0) {
      return { criticalPathLength: 0, totalFloat: 0, parallelActivities: 0, riskScore: 0 };
    }

    const cmpTasks = calculateCPM(tasks);
    
    // Critical Path Length - proper CPM calculation
    const criticalTasks = cmpTasks.filter(t => t.isCritical);
    const criticalPathLength = criticalTasks.length > 0 
      ? Math.max(...cmpTasks.map(t => t.ef)) - Math.min(...cmpTasks.map(t => t.es))
      : 0;

    // Total Float
    const totalFloat = cmpTasks.reduce((acc, task) => acc + task.float, 0);

    // Parallel Activities - count of concurrent tasks
    const activeTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
    const parallelActivities = activeTasks.length;

    // Risk Score - based on schedule performance
    const behindScheduleTasks = tasks.filter(t => t.status === 'at-risk').length;
    const riskScore = Math.min(10, (behindScheduleTasks / Math.max(tasks.length, 1)) * 10);

    return { criticalPathLength, totalFloat, parallelActivities, riskScore };
  }, [tasks]);

  // Filter tasks based on filters
  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    
    const today = new Date();
    return tasks.filter(task => {
      const matchesSearch = !filters.search || 
        task.name.toLowerCase().includes(filters.search.toLowerCase()) ||
        task.description?.toLowerCase().includes(filters.search.toLowerCase());
      
      const currentStatus = calculateTaskStatus(task, today);
      let matchesStatus = filters.status === 'all';
      
      if (!matchesStatus) {
        if (filters.status === 'overdue') {
          const taskEndDate = new Date(task.endDate);
          matchesStatus = today > taskEndDate && (task.progressPercent || 0) < 100;
        } else {
          matchesStatus = currentStatus === filters.status;
        }
      }
      
      let matchesDateRange = true;
      if (filters.startDate) {
        matchesDateRange = matchesDateRange && new Date(task.startDate) >= new Date(filters.startDate);
      }
      if (filters.endDate) {
        matchesDateRange = matchesDateRange && new Date(task.endDate) <= new Date(filters.endDate);
      }
      
      return matchesSearch && matchesStatus && matchesDateRange;
    });
  }, [tasks, filters]);

  // AI Analysis functions
  const runScheduleAnalysis = async (): Promise<string> => {
    try {
      if (!project || !tasks) {
        return 'No project data available for analysis';
      }
      
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageType: 'schedule',
          project: project,
          tasks: tasks
        })
      });
      
      if (!response.ok) throw new Error('Schedule analysis failed');
      const data = await response.json();
      return data.analysis;
    } catch (error) {
      console.error('Schedule analysis error:', error);
      return 'Schedule analysis failed. Please try again.';
    }
  };

  const runCompleteAppAnalysis = async (): Promise<string> => {
    try {
      if (!project || !tasks) {
        return 'No project data available for complete analysis';
      }
      
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: project,
          tasks: tasks
        })
      });
      
      if (!response.ok) throw new Error('Complete analysis failed');
      const data = await response.json();
      return data.analysis;
    } catch (error) {
      console.error('Complete analysis error:', error);
      return 'Complete application analysis failed. Please try again.';
    }
  };

  if (isLoading || projectsLoading) {
    return <SkeletonLoader />;
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card shadow-medium border-b border-border">
          <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
            <div className="flex justify-between items-center h-16">
              <h1 className="text-2xl font-bold text-card-foreground">Project Schedule</h1>
            </div>
          </div>
        </header>
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          <div className="text-center text-muted-foreground">Error loading project schedule data. Please try again.</div>
        </main>
      </div>
    );
  }

  const metricCards = [
    { title: "Critical Path Length", value: `${scheduleMetrics.criticalPathLength} days` },
    { title: "Total Float", value: `${scheduleMetrics.totalFloat} days` },
    { title: "Parallel Activities", value: `${scheduleMetrics.parallelActivities}` },
    { title: "Risk Score", value: `${scheduleMetrics.riskScore.toFixed(1)}/10` },
  ];

  // Your Solution: If user switches to Timeline or CPM, ignore layout and show that view only
  const isSingleOnlyView = activeView === 'timeline' || activeView === 'cmp';

  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation */}
      <header className="bg-card shadow-soft border-b">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
              <Navigation />
            </div>
            
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <Button
                onClick={() => setShowAIDialog(true)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg px-4 py-2"
              >
                <Bot className="h-4 w-4 mr-2" />
                AI Analysis
              </Button>
              <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {(projects as Project[]).map((proj: Project) => (
                    <SelectItem key={proj.id} value={proj.id.toString()}>
                      {proj.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        <div className="space-y-8">
          {/* Page Header */}
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-card-foreground">{project.name}: Schedule Analysis</h1>
            <p className="mt-2 text-lg text-muted-foreground">A unified view of the project timeline, tasks, and dependencies.</p>
            
            {/* Project Info */}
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

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {metricCards.map(card => (
              <Card key={card.title} className="bg-card">
                <CardContent className="p-6">
                  <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
                  <p className="mt-1 text-3xl font-semibold text-card-foreground">{card.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* View Switcher and Content - Your Solution */}
          <Card className="bg-card">
            {/* View tabs */}
            <div className="px-6 border-b">
              <nav className="-mb-px flex space-x-6">
                {(['gantt', 'cmp', 'grid', 'timeline'] as ScheduleView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
                      activeView === view
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                    }`}
                  >
                    {view === 'cmp' ? 'Network Diagram' : view}
                  </button>
                ))}
              </nav>
            </div>

            {/* ONE shared toolbar that always sits above the content (Your Fix) */}
            {!isSingleOnlyView && (
              <ScheduleToolbar
                layout={layout}
                setLayout={setLayout}
                filters={filters}
                onFilterChange={onFilterChange}
              />
            )}

            <CardContent className="p-6">
              {/* Single-only views (timeline/cmp) ignore the layout switcher */}
              {isSingleOnlyView && (
                <>
                  {activeView === 'timeline' && (
                    <TimelineView tasks={filteredTasks} project={project} earnedValueMetrics={earnedValueMetrics} />
                  )}
                  {activeView === 'cmp' && (
                    <CmpView tasks={filteredTasks} project={project} earnedValueMetrics={earnedValueMetrics} />
                  )}
                </>
              )}

              {/* Gantt/Grid views follow the layout switcher (Your Fix) */}
              {!isSingleOnlyView && layout === 'gantt-only' && (
                <GanttSection tasks={filteredTasks} project={project} earnedValueMetrics={earnedValueMetrics} hideToolbar />
              )}

              {!isSingleOnlyView && layout === 'grid-only' && (
                <GridSection tasks={filteredTasks} project={project} earnedValueMetrics={earnedValueMetrics} hideToolbar />
              )}

              {!isSingleOnlyView && layout === 'split-vertical' && (
                <div className="grid grid-rows-[minmax(320px,1fr)_minmax(320px,1fr)] gap-6">
                  <GanttSection tasks={filteredTasks} project={project} earnedValueMetrics={earnedValueMetrics} hideToolbar />
                  <GridSection tasks={filteredTasks} project={project} earnedValueMetrics={earnedValueMetrics} hideToolbar />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="Schedule Analysis"
        analysisButtonText="Schedule Analysis"
        runAIValidation={runScheduleAnalysis}
        runCompleteApplicationAnalysis={runCompleteAppAnalysis}
        showChatButton={true}
      />
    </div>
  );
}