import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Calendar, Clock, DollarSign } from "lucide-react";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Task, Project } from "@shared/schema";
import { Navigation } from "@/components/navigation";
import { TaskDetailDrawer } from "@/components/task-detail-drawer";


export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskDetailOpen, setIsTaskDetailOpen] = useState(false);

  // Fetch all projects for the dropdown
  const { data: projects = [] } = useQuery({
    queryKey: ['/api/projects'],
  });

  // Fetch project data for the selected project
  const { data: projectData, isLoading } = useQuery({
    queryKey: [`/api/projects/${selectedProjectId}/dashboard`],
    enabled: !!selectedProjectId,
  });

  const project = projectData?.project;
  const tasks = projectData?.tasks || [];
  
  // Log schedule page data for verification
  console.log('📅 Schedule Page - Data Sync:', {
    projectId: selectedProjectId,
    projectName: project?.name,
    tasksCount: tasks.length,
    projectBudget: parseFloat(project?.totalBudget || '0')
  });

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setIsTaskDetailOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200';
      case 'active': return 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200';
      case 'at-risk': return 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200';
      case 'scheduled': return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200';
      default: return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200';
    }
  };

  const calculateTaskPosition = (task: Task, projectStart: Date, projectEnd: Date) => {
    const projectDuration = projectEnd.getTime() - projectStart.getTime();
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    
    const startOffset = taskStart.getTime() - projectStart.getTime();
    const taskDuration = taskEnd.getTime() - taskStart.getTime();
    
    const leftPercent = (startOffset / projectDuration) * 100;
    const widthPercent = (taskDuration / projectDuration) * 100;
    
    return { left: Math.max(0, leftPercent), width: Math.max(1, widthPercent) };
  };

  const generateTimelineMonths = (startDate: Date, endDate: Date) => {
    const months = [];
    const current = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const end = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    
    while (current <= end) {
      months.push({
        label: current.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        date: new Date(current)
      });
      current.setMonth(current.getMonth() + 1);
    }
    
    return months;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card shadow-soft border-b">
          <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4">
            <div className="flex justify-between items-center h-16">
              <h1 className="text-2xl font-bold text-card-foreground">Project Schedule</h1>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-8">
          <div className="text-center text-muted-foreground">Loading...</div>
        </main>
      </div>
    );
  }

  // Don't show "Project not found" immediately, let it load

  if (!project) {
    return (
      <div className="min-h-screen bg-background">
        <header className="bg-card shadow-soft border-b">
          <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4">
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
        <main className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-8">
          <div className="text-center text-muted-foreground">Loading project...</div>
        </main>
      </div>
    );
  }

  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const timelineMonths = generateTimelineMonths(projectStart, projectEnd);
  


  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation */}
      <header className="bg-card shadow-soft border-b">
        <div className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="schedule" projectId={selectedProjectId} />
            </div>
            
            {/* Project Selector */}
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
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-2 sm:px-3 lg:px-4 py-8">
        {/* Project Info */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-card-foreground mb-2">{project?.name || 'Loading...'}</h2>
          {project && (
            <div className="flex items-center space-x-6 text-sm text-muted-foreground">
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

        {/* Gantt Chart */}
        <Card>
          <CardHeader>
            <CardTitle>Project Timeline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <div className="min-w-[800px]">
                {/* Timeline Header */}
                <div className="flex border-b pb-2 mb-4">
                  <div className="w-64 flex-shrink-0"></div>
                  <div className="flex-1 flex">
                    {timelineMonths.map((month, index) => (
                      <div key={index} className="flex-1 text-center text-sm font-medium text-muted-foreground">
                        {month.label}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Task Rows */}
                <div className="space-y-3">
                  {tasks.map((task) => {
                    const position = calculateTaskPosition(task, projectStart, projectEnd);
                    
                    return (
                      <div key={task.id} className="flex items-center">
                        {/* Task Info */}
                        <div className="w-64 flex-shrink-0 pr-4">
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <div className="font-medium text-card-foreground text-sm">{task.name}</div>
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatDate(task.startDate)} - {formatDate(task.endDate)}
                              </div>

                            </div>
                            <Badge className={getStatusColor(task.status)}>
                              {task.status}
                            </Badge>
                          </div>
                        </div>

                        {/* Timeline */}
                        <div className="flex-1 relative h-8 bg-muted rounded cursor-pointer hover:bg-secondary transition-colors" onClick={() => handleTaskClick(task)}>
                          <div
                            className={`absolute top-1 bottom-1 rounded ${
                              task.status === 'complete' ? 'bg-green-500' :
                              task.status === 'active' ? 'bg-blue-500' :
                              task.status === 'at-risk' ? 'bg-yellow-500' :
                              'bg-gray-400'
                            }`}
                            style={{
                              left: `${position.left}%`,
                              width: `${position.width}%`,
                            }}
                          >
                            <div className="flex items-center justify-center h-full text-white text-xs font-medium">
                              {task.progressPercent}%
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Task Summary */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-green-600">
                {tasks.filter(t => t.status === 'complete').length}
              </div>
              <div className="text-sm text-muted-foreground">Completed Tasks</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-blue-600">
                {tasks.filter(t => t.status === 'active').length}
              </div>
              <div className="text-sm text-muted-foreground">Active Tasks</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-yellow-600">
                {tasks.filter(t => t.status === 'at-risk').length}
              </div>
              <div className="text-sm text-muted-foreground">At-Risk Tasks</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-muted-foreground">
                {tasks.filter(t => t.status === 'scheduled').length}
              </div>
              <div className="text-sm text-muted-foreground">Scheduled Tasks</div>
            </CardContent>
          </Card>
        </div>

        {/* Task Detail Drawer */}
        <TaskDetailDrawer
          task={selectedTask}
          open={isTaskDetailOpen}
          onOpenChange={setIsTaskDetailOpen}
        />
      </main>
    </div>
  );
}