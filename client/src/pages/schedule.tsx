import { useState, useEffect } from 'react';
import { useParams, Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Calendar, 
  BarChart3, 
  Network, 
  ArrowLeft,
  Clock,
  Users,
  DollarSign,
  TrendingUp
} from 'lucide-react';

import Navigation from '@/components/navigation';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { NetworkDiagramCustom } from '@/components/network-diagram-custom';
import { GanttChartDetailed } from '@/components/gantt-chart-detailed';
import { GanttPreview } from '@/components/gantt-preview';
import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';
import { useToast } from '@/hooks/use-toast';
import { formatDate } from '@/lib/date-utils';
import { formatCurrency } from '@/lib/earned-value';
import { calculateTaskStatus } from '@/lib/task-status';

export default function Schedule() {
  const params = useParams();
  const { toast } = useToast();
  
  // Get project ID from URL params, default to 1
  const [selectedProject, setSelectedProject] = useState<number>(() => {
    try {
      const projectId = params.id ? parseInt(params.id, 10) : 1;
      return isNaN(projectId) ? 1 : projectId;
    } catch {
      return 1;
    }
  });

  const [selectedTab, setSelectedTab] = useState('timeline');
  const [ganttDialogOpen, setGanttDialogOpen] = useState(false);

  // Unified data (project, tasks, earned value)
  const { project, tasks, earnedValueMetrics, isLoading: projectLoading, error: projectError } = useUnifiedProjectData(selectedProject);
  
  // Fetch available projects for the selector
  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 5_000,
  });

  const isLoading = projectLoading || projectsLoading;

  // Update URL when project changes
  useEffect(() => {
    if (selectedProject && params.id !== String(selectedProject)) {
      window.history.replaceState({}, '', `/schedule/${selectedProject}`);
    }
  }, [selectedProject, params.id]);

  // Calculate schedule metrics
  const scheduleMetrics = {
    totalTasks: tasks?.length || 0,
    completedTasks: tasks?.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length || 0,
    activeTasks: tasks?.filter(t => calculateTaskStatus(t, new Date()) === 'active').length || 0,
    atRiskTasks: tasks?.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length || 0,
  };

  const completionPercentage = scheduleMetrics.totalTasks > 0 
    ? Math.round((scheduleMetrics.completedTasks / scheduleMetrics.totalTasks) * 100)
    : 0;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          <SkeletonLoader />
        </main>
      </div>
    );
  }

  if (projectError) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6">
              <p className="text-red-600">
                Error loading project data. Please try again.
              </p>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      
      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm" data-testid="button-back">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2" data-testid="text-page-title">
                Project Schedule
              </h1>
              <p className="text-muted-foreground" data-testid="text-project-name">
                {project?.name || 'Loading...'}
              </p>
            </div>
          </div>

          {/* Project Selector */}
          {projects && projects.length > 1 && (
            <Select value={String(selectedProject)} onValueChange={(value) => setSelectedProject(parseInt(value, 10))} data-testid="select-project">
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((proj: any) => (
                  <SelectItem key={proj.id} value={String(proj.id)}>
                    {proj.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        {/* Schedule Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card data-testid="card-total-tasks">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-total-tasks">{scheduleMetrics.totalTasks}</div>
            </CardContent>
          </Card>

          <Card data-testid="card-completion">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completion</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-completion">{completionPercentage}%</div>
              <p className="text-xs text-muted-foreground">
                {scheduleMetrics.completedTasks} of {scheduleMetrics.totalTasks} tasks
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-active-tasks">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Tasks</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-active-tasks">{scheduleMetrics.activeTasks}</div>
            </CardContent>
          </Card>

          <Card data-testid="card-at-risk">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">At Risk</CardTitle>
              <Clock className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive" data-testid="text-at-risk">{scheduleMetrics.atRiskTasks}</div>
            </CardContent>
          </Card>
        </div>

        {/* Schedule Views */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle data-testid="text-schedule-views">Schedule Views</CardTitle>
              <Button 
                onClick={() => setGanttDialogOpen(true)}
                variant="outline"
                size="sm"
                data-testid="button-detailed-view"
              >
                <BarChart3 className="h-4 w-4 mr-2" />
                Detailed View
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={selectedTab} onValueChange={setSelectedTab} data-testid="tabs-schedule-views">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="timeline" data-testid="tab-timeline">
                  <Calendar className="h-4 w-4 mr-2" />
                  Timeline
                </TabsTrigger>
                <TabsTrigger value="network" data-testid="tab-network">
                  <Network className="h-4 w-4 mr-2" />
                  Network
                </TabsTrigger>
                <TabsTrigger value="gantt" data-testid="tab-gantt">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Gantt Preview
                </TabsTrigger>
              </TabsList>

              <TabsContent value="timeline" className="mt-6" data-testid="content-timeline">
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center py-12">
                      <Calendar className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-lg font-semibold mb-2">Timeline View</h3>
                      <p className="text-muted-foreground mb-4">
                        Interactive calendar view coming soon. Use the detailed view for full scheduling capabilities.
                      </p>
                      <Button 
                        onClick={() => setGanttDialogOpen(true)}
                        data-testid="button-open-detailed"
                      >
                        Open Detailed View
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="network" className="mt-6" data-testid="content-network">
                <Card>
                  <CardContent className="p-6">
                    {tasks && tasks.length > 0 ? (
                      <div className="h-[600px]">
                        <NetworkDiagramCustom tasks={tasks} />
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <Network className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">No tasks available for network diagram</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="gantt" className="mt-6" data-testid="content-gantt">
                <Card>
                  <CardContent className="p-6">
                    {tasks && tasks.length > 0 ? (
                      <GanttPreview tasks={tasks} />
                    ) : (
                      <div className="text-center py-12">
                        <BarChart3 className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">No tasks available for Gantt chart</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Project Info */}
        {project && (
          <Card className="mt-8" data-testid="card-project-info">
            <CardHeader>
              <CardTitle>Project Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Start Date</p>
                  <p className="text-lg" data-testid="text-start-date">{formatDate(project.startDate)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">End Date</p>
                  <p className="text-lg" data-testid="text-end-date">{formatDate(project.endDate)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Budget</p>
                  <p className="text-lg" data-testid="text-budget">{formatCurrency(project.budget || 0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Detailed Gantt Dialog */}
      <GanttChartDetailed
        tasks={tasks || []}
        open={ganttDialogOpen}
        onOpenChange={setGanttDialogOpen}
        projectId={selectedProject}
      />
    </div>
  );
}