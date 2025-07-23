import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Calendar, Clock, DollarSign, Bot, GitBranch, Timer, Activity, Shield, Sparkles } from "lucide-react";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Task, Project } from "@shared/schema";
import { Navigation } from "@/components/navigation";
import { GanttChart } from "@/components/gantt-chart";
import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { useProjectData } from "@/hooks/use-project-data";
import { ScenarioBuilder } from "@/components/scenario-builder";


// Schedule view types
type ScheduleView = 'timeline' | 'grid' | 'gantt' | 'cpm';

// Individual view components
interface ViewProps {
  tasks: Task[];
  project: Project;
  onWhatIf: (task: Task) => void;
}

const TimelineView: React.FC<ViewProps> = ({ tasks, onWhatIf }) => (
  <div className="space-y-4">
    {tasks.map(task => (
      <div key={task.id} className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border">
        <div className="flex-1">
          <p className="font-medium text-blue-950 dark:text-blue-100">{task.name}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{formatDate(task.startDate)} - {formatDate(task.endDate)}</p>
          <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
            <span>Progress: {task.progressPercent || 0}%</span>
            <span className={`px-2 py-1 rounded ${
              task.status === 'complete' ? 'text-green-600' :
              task.status === 'active' ? 'text-blue-600' :
              task.status === 'at-risk' ? 'text-red-600' : 'text-slate-600'
            }`}>
              {task.status}
            </span>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => onWhatIf(task)} className="border-blue-200 hover:border-blue-300">
          <Sparkles className="h-4 w-4 mr-1" />
          What-If
        </Button>
      </div>
    ))}
  </div>
);

const GridView: React.FC<ViewProps> = ({ tasks, onWhatIf }) => (
  <div className="overflow-x-auto">
    <table className="w-full border-collapse">
      <thead>
        <tr className="bg-blue-50 dark:bg-blue-950/20">
          <th className="p-3 text-left text-blue-950 dark:text-blue-100 font-medium">Task</th>
          <th className="p-3 text-left text-blue-950 dark:text-blue-100 font-medium">Start</th>
          <th className="p-3 text-left text-blue-950 dark:text-blue-100 font-medium">End</th>
          <th className="p-3 text-left text-blue-950 dark:text-blue-100 font-medium">Progress</th>
          <th className="p-3 text-left text-blue-950 dark:text-blue-100 font-medium">Status</th>
          <th className="p-3 text-left text-blue-950 dark:text-blue-100 font-medium">Actions</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map(task => (
          <tr key={task.id} className="border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900/50">
            <td className="p-3 font-medium">{task.name}</td>
            <td className="p-3 text-sm text-slate-600 dark:text-slate-400">{formatDate(task.startDate)}</td>
            <td className="p-3 text-sm text-slate-600 dark:text-slate-400">{formatDate(task.endDate)}</td>
            <td className="p-3">
              <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${task.progressPercent || 0}%` }} />
              </div>
              <span className="text-xs text-slate-500 mt-1">{task.progressPercent || 0}%</span>
            </td>
            <td className="p-3">
              <span className={`text-xs ${
                task.status === 'complete' ? 'text-green-600' :
                task.status === 'active' ? 'text-blue-600' :
                task.status === 'at-risk' ? 'text-red-600' : 'text-slate-600'
              }`}>
                {task.status}
              </span>
            </td>
            <td className="p-3">
              <Button variant="outline" size="sm" onClick={() => onWhatIf(task)} className="border-blue-200 hover:border-blue-300">
                <Sparkles className="h-4 w-4 mr-1" />
                What-If
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const GanttView: React.FC<ViewProps> = ({ tasks, project, onWhatIf }) => {
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);

  return (
    <div className="space-y-4">
      {tasks.map(task => {
        const taskStart = new Date(task.startDate);
        const taskEnd = new Date(task.endDate);
        const taskDuration = (taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24);
        const startOffset = (taskStart.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
        
        const leftPosition = (startOffset / projectDuration) * 100;
        const width = (taskDuration / projectDuration) * 100;
        
        return (
          <div key={task.id} className="flex items-center gap-4 p-3 border-b border-slate-200 dark:border-slate-700">
            <div className="w-48 font-medium text-blue-950 dark:text-blue-100">{task.name}</div>
            <div className="flex-1 relative h-8 bg-slate-200 dark:bg-slate-700 rounded">
              <div 
                className={`absolute top-0 h-8 rounded flex items-center justify-center text-white text-xs font-medium ${
                  task.status === 'complete' ? 'bg-green-500' :
                  task.status === 'active' ? 'bg-blue-500' :
                  task.status === 'at-risk' ? 'bg-red-500' : 'bg-slate-400'
                }`}
                style={{ left: `${leftPosition}%`, width: `${width}%` }}
              >
                <div 
                  className="h-full bg-black bg-opacity-20 rounded-r"
                  style={{ width: `${task.progressPercent || 0}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center">
                  {task.progressPercent || 0}%
                </span>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => onWhatIf(task)} className="border-blue-200 hover:border-blue-300">
              <Sparkles className="h-4 w-4 mr-1" />
              What-If
            </Button>
          </div>
        );
      })}
    </div>
  );
};

const CpmView: React.FC<ViewProps> = ({ tasks, onWhatIf }) => (
  <div className="space-y-4">
    {tasks.map(task => {
      const dependencies = task.dependencies ? task.dependencies.split(',').map(d => d.trim()).filter(Boolean) : [];
      
      return (
        <div key={task.id} className="p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <p className="font-medium text-blue-950 dark:text-blue-100">{task.name}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Dependencies: {dependencies.length > 0 ? dependencies.join(', ') : 'None'}
              </p>
              <div className="flex items-center gap-4 mt-2 text-xs">
                <span className="text-slate-500">Duration: {Math.ceil((new Date(task.endDate).getTime() - new Date(task.startDate).getTime()) / (1000 * 60 * 60 * 24))} days</span>
                <span className={`px-2 py-1 rounded ${
                  task.status === 'complete' ? 'text-green-600' :
                  task.status === 'active' ? 'text-blue-600' :
                  task.status === 'at-risk' ? 'text-red-600' : 'text-slate-600'
                }`}>
                  {task.status}
                </span>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => onWhatIf(task)} className="border-blue-200 hover:border-blue-300">
              <Sparkles className="h-4 w-4 mr-1" />
              What-If
            </Button>
          </div>
        </div>
      );
    })}
  </div>
);

export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [showAIDialog, setShowAIDialog] = useState(false);
  const [activeView, setActiveView] = useState<ScheduleView>('gantt');
  const [showWhatIf, setShowWhatIf] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error } = useProjectData(selectedProjectId);

  // Calculate schedule metrics (preserving existing metric cards)
  const scheduleMetrics = useMemo(() => {
    if (!tasks.length || !project) return { criticalPathLength: 0, totalFloat: 0, parallelActivities: 0, riskScore: 0 };
    
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
    
    // Critical Path Length - tasks with dependencies and low float
    const criticalTasks = tasks.filter(task => {
      const dependencies = task.dependencies ? task.dependencies.split(',').filter(Boolean) : [];
      return dependencies.length > 0 || task.status === 'at-risk';
    });
    const criticalPathLength = criticalTasks.length > 0 ? 
      Math.max(...criticalTasks.map(t => Math.ceil((new Date(t.endDate).getTime() - new Date(t.startDate).getTime()) / (1000 * 60 * 60 * 24)))) : 0;
    
    // Total Float - sum of schedule flexibility
    const totalFloat = tasks.reduce((sum, task) => {
      const taskDuration = (new Date(task.endDate).getTime() - new Date(task.startDate).getTime()) / (1000 * 60 * 60 * 24);
      const expectedProgress = Math.min(100, ((Date.now() - projectStart.getTime()) / (projectEnd.getTime() - projectStart.getTime())) * 100);
      const actualProgress = task.progressPercent || 0;
      return sum + Math.max(0, expectedProgress - actualProgress);
    }, 0);
    
    // Parallel Activities - currently active tasks
    const parallelActivities = tasks.filter(t => t.status === 'active').length;
    
    // Risk Score - based on at-risk tasks and schedule performance
    const atRiskCount = tasks.filter(t => t.status === 'at-risk').length;
    const riskScore = Math.min(10, Math.round((atRiskCount / tasks.length) * 10 + (totalFloat / projectDuration) * 2));
    
    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      parallelActivities,
      riskScore
    };
  }, [tasks, project]);

  const handleWhatIf = (task: Task) => {
    setSelectedTask(task);
    setShowWhatIf(true);
  };

  // Debug logging
  console.log('📅 Schedule Page - URL Params:', { 
    params, 
    projectId, 
    selectedProjectId,
    pathname: window.location.pathname 
  });
  
  // Log any errors
  if (error) {
    console.error('❌ Schedule Page Error:', error);
  }

  // Project and tasks already extracted from useProjectData hook
  
  // Log schedule page data for verification
  console.log('📅 Schedule Page - Data Sync:', {
    projectId: selectedProjectId,
    projectName: project?.name,
    tasksCount: tasks.length,
    projectBudget: parseFloat(project?.totalBudget || '0'),
    isLoading,
    projectsLoading,
    projectsCount: (projects as Project[]).length
  });



  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-success/10 text-success border-success/20';
      case 'active': return 'bg-primary/10 text-primary border-primary/20';
      case 'at-risk': return 'bg-warning/10 text-warning border-warning/20';
      case 'scheduled': return 'bg-secondary text-secondary-foreground border-border';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  // AI Analysis functions - proper API integration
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
          <div className="text-center text-muted-foreground">Loading schedule data...</div>
        </main>
      </div>
    );
  }

  // Don't show "Project not found" immediately, let it load

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card shadow-soft border-b">
          <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-4">
                <Button variant="outline" size="sm" onClick={() => window.location.href = `/`}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Dashboard
                </Button>
                <h1 className="text-2xl font-bold text-card-foreground">Project Schedule</h1>
              </div>
            </div>
          </div>
        </header>
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          <div className="text-center text-destructive">
            Error loading project data: {error.message}
          </div>
        </main>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card shadow-soft border-b">
          <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center space-x-4">
                <Button variant="outline" size="sm" onClick={() => window.location.href = `/`}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Dashboard
                </Button>
                <h1 className="text-2xl font-bold text-card-foreground">Project Schedule</h1>
              </div>
            </div>
          </div>
        </header>
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          <div className="text-center text-muted-foreground">
            Project not found. Please select a valid project.
          </div>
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
        {/* Project Info */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-blue-950 dark:text-blue-100 mb-2">Schedule for {project?.name || 'Loading...'}</h2>
          {project && (
            <div className="flex items-center space-x-6 text-sm text-slate-600 dark:text-slate-400">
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
          )}
        </div>

        {/* Preserved Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-white dark:bg-slate-800 border-blue-200 dark:border-blue-800">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-blue-950 dark:text-blue-400">Critical Path Length</p>
                  <p className="mt-1 text-3xl font-semibold text-blue-900 dark:text-blue-100">{scheduleMetrics.criticalPathLength} days</p>
                </div>
                <GitBranch className="h-8 w-8 text-blue-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white dark:bg-slate-800 border-red-200 dark:border-red-800">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-red-600 dark:text-red-400">Total Float</p>
                  <p className="mt-1 text-3xl font-semibold text-red-900 dark:text-red-100">{scheduleMetrics.totalFloat} days</p>
                </div>
                <Timer className="h-8 w-8 text-red-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white dark:bg-slate-800 border-green-200 dark:border-green-800">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-green-600 dark:text-green-400">Parallel Activities</p>
                  <p className="mt-1 text-3xl font-semibold text-green-900 dark:text-green-100">{scheduleMetrics.parallelActivities}</p>
                </div>
                <Activity className="h-8 w-8 text-green-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="bg-white dark:bg-slate-800 border-indigo-200 dark:border-indigo-800">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Risk Score</p>
                  <p className="mt-1 text-3xl font-semibold text-indigo-900 dark:text-indigo-100">{scheduleMetrics.riskScore}/10</p>
                </div>
                <Shield className="h-8 w-8 text-indigo-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Multi-View Schedule Interface */}
        <Card className="bg-white dark:bg-slate-800">
          <CardHeader className="border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <CardTitle className="text-blue-950 dark:text-blue-100">Schedule Views</CardTitle>
              <nav className="flex space-x-1">
                {(['timeline', 'grid', 'gantt', 'cpm'] as ScheduleView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`px-4 py-2 text-sm font-medium rounded-md transition-colors capitalize ${
                      activeView === view
                        ? 'bg-blue-900 text-white'
                        : 'text-blue-950 dark:text-blue-100 hover:bg-blue-50 dark:hover:bg-blue-950/20'
                    }`}
                  >
                    {view}
                  </button>
                ))}
              </nav>
            </div>
          </CardHeader>
          
          <CardContent className="p-6">
            {activeView === 'timeline' && <TimelineView tasks={tasks} project={project!} onWhatIf={handleWhatIf} />}
            {activeView === 'grid' && <GridView tasks={tasks} project={project!} onWhatIf={handleWhatIf} />}
            {activeView === 'gantt' && <GanttView tasks={tasks} project={project!} onWhatIf={handleWhatIf} />}
            {activeView === 'cpm' && <CpmView tasks={tasks} project={project!} onWhatIf={handleWhatIf} />}
          </CardContent>
        </Card>

      </main>

      {/* AI Analysis Dialog - New Reusable Component with Navy Blue Theme */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="AI Schedule Analysis"
        analysisButtonText="Schedule Analysis"
        runAIValidation={runScheduleAnalysis}
        runCompleteApplicationAnalysis={runCompleteAppAnalysis}
        showChatButton={false}
      />

      {/* What-If Analysis Integration */}
      {selectedTask && (
        <ScenarioBuilder 
          open={showWhatIf} 
          onClose={() => setShowWhatIf(false)} 
          task={selectedTask} 
        />
      )}
    </div>
  );
}