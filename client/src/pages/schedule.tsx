import React, { useState, useMemo } from "react";
import { useParams } from "wouter";
import { useProjectData } from "@/hooks/use-project-data";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Navigation } from "@/components/navigation";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NetworkDiagramCustom } from "@/components/network-diagram-custom";
import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign } from "lucide-react";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Link } from "wouter";

// Define the types for our views and props
type ScheduleView = 'gantt' | 'cpm' | 'grid' | 'timeline';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
}

// ============================================================================
// Child View Components
// ============================================================================

// CPM Network Diagram View
const CmpView: React.FC<ViewProps> = ({ tasks }) => (
  <div>
    <NetworkDiagramCustom tasks={tasks} />
  </div>
);

// Advanced Gantt Chart View
const GanttView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics }) => (
  <div>
    <GanttChartDetailed 
      tasks={tasks} 
      projectId={project.id} 
      earnedValueMetrics={earnedValueMetrics}
    />
  </div>
);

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
            <div className="flex-1 relative h-6 bg-slate-100 rounded">
              <div 
                className="absolute h-full bg-blue-500 rounded"
                style={{ left: `${left}%`, width: `${width}%` }}
              >
                <div 
                  className="h-full bg-blue-700 rounded"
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
                    className="h-full bg-blue-500 rounded"
                    style={{ width: `${task.progressPercent || 0}%` }}
                  />
                </div>
                <span className="text-xs">{task.progressPercent || 0}%</span>
              </div>
            </td>
            <td className="py-3 px-4">
              <span className={`text-xs font-medium ${
                task.status === 'complete' ? 'text-green-600' :
                task.status === 'active' ? 'text-blue-600' :
                task.status === 'at-risk' ? 'text-red-600' :
                'text-gray-600'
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
// Main Schedule Page Component
// ============================================================================

export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [showAIDialog, setShowAIDialog] = useState(false);

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error } = useProjectData(selectedProjectId);
  const [activeView, setActiveView] = useState<ScheduleView>('gantt');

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


  


  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation */}
      <header className="bg-card shadow-soft border-b">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="schedule" projectId={selectedProjectId} />
            </div>
            
            {/* Project Selector */}
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => setShowAIDialog(true)}
                className="bg-blue-900 hover:bg-blue-800 text-white shadow-lg px-4 py-2"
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
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Critical Path Length</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.criticalPathLength} days</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Total Float</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.totalFloat} days</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Parallel Activities</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.parallelActivities}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Risk Score</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.riskScore.toFixed(1)}/10</p>
              </CardContent>
            </Card>
          </div>

          {/* View Switcher and Content */}
          <Card>
            <div className="px-6 border-b">
              <nav className="-mb-px flex space-x-6">
                {(['gantt', 'cmp', 'grid', 'timeline'] as ScheduleView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
                      activeView === view
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                    }`}
                  >
                    {view === 'cmp' ? 'Network Diagram' : view}
                  </button>
                ))}
              </nav>
            </div>
            
            <CardContent className="p-6">
              {activeView === 'timeline' && <TimelineView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'grid' && <GridView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'gantt' && <GanttView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'cmp' && <CmpView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        onPageAnalysis={runScheduleAnalysis}
        onCompleteAppAnalysis={runCompleteAppAnalysis}
        dialogTitle="Schedule Analysis"
        analysisContext={`${project.name} - Schedule Management`}
      />
    </div>
  );
}