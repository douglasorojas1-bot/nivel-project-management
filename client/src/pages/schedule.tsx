import React, { useState, useMemo } from "react";
import { useParams } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { ArrowLeft, Calendar, Clock, DollarSign, Settings, Users, TrendingUp, BarChart3, AlertTriangle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { calculateTaskStatus, getStatusBadgeVariant } from '@/lib/task-status';

type ScheduleView = 'list' | 'timeline' | 'calendar';

export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [activeView, setActiveView] = useState<ScheduleView>('list');

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error } = useUnifiedProjectData(selectedProjectId);

  // Calculate schedule metrics
  const scheduleMetrics = useMemo(() => {
    if (!tasks || tasks.length === 0) {
      return { 
        totalTasks: 0, 
        completedTasks: 0, 
        inProgressTasks: 0, 
        scheduledTasks: 0,
        atRiskTasks: 0,
        overdueTasks: 0
      };
    }

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const inProgressTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active').length;
    const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const scheduledTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'scheduled').length;
    const overdueTasks = tasks.filter(t => {
      const status = calculateTaskStatus(t, new Date());
      return new Date(t.endDate) < new Date() && status !== 'complete';
    }).length;

    return {
      totalTasks,
      completedTasks,
      inProgressTasks,
      scheduledTasks,
      atRiskTasks,
      overdueTasks
    };
  }, [tasks]);

  if (isLoading || projectsLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navigation />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <SkeletonLoader />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navigation />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12">
            <AlertTriangle className="mx-auto h-12 w-12 text-red-500" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">Error loading schedule</h3>
            <p className="mt-1 text-sm text-gray-500">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Project Schedule</h1>
              <p className="text-gray-600">Track and manage project timelines</p>
            </div>
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((proj) => (
                    <SelectItem key={proj.id} value={proj.id.toString()}>
                      {proj.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Schedule Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Tasks</CardTitle>
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{scheduleMetrics.totalTasks}</div>
              <p className="text-xs text-muted-foreground">
                All scheduled tasks
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{scheduleMetrics.completedTasks}</div>
              <p className="text-xs text-muted-foreground">
                {scheduleMetrics.totalTasks > 0 ? 
                  Math.round((scheduleMetrics.completedTasks / scheduleMetrics.totalTasks) * 100) : 0}% complete
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">In Progress</CardTitle>
              <Clock className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{scheduleMetrics.inProgressTasks}</div>
              <p className="text-xs text-muted-foreground">
                Currently active
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">At Risk</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{scheduleMetrics.atRiskTasks}</div>
              <p className="text-xs text-muted-foreground">
                Need attention
              </p>
            </CardContent>
          </Card>
        </div>

        {/* View Toggle */}
        <div className="mb-6">
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg w-fit">
            <Button
              variant={activeView === 'list' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveView('list')}
            >
              List View
            </Button>
            <Button
              variant={activeView === 'timeline' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveView('timeline')}
            >
              Timeline
            </Button>
            <Button
              variant={activeView === 'calendar' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveView('calendar')}
            >
              Calendar
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <Card>
          <CardHeader>
            <CardTitle>{project?.name} Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {activeView === 'list' && (
              <div className="space-y-4">
                {tasks && tasks.length > 0 ? (
                  tasks.map((task) => {
                    const status = calculateTaskStatus(task, new Date());
                    const statusVariant = getStatusBadgeVariant(status);
                    
                    return (
                      <div key={task.id} className="border rounded-lg p-4 hover:bg-gray-50">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <h3 className="font-medium text-gray-900">{task.name}</h3>
                            <div className="flex items-center space-x-4 mt-2 text-sm text-gray-600">
                              <div className="flex items-center">
                                <Calendar className="h-4 w-4 mr-1" />
                                {formatDate(task.startDate)} - {formatDate(task.endDate)}
                              </div>
                              <div className="flex items-center">
                                <DollarSign className="h-4 w-4 mr-1" />
                                {formatCurrency(parseFloat(task.estimatedCost?.toString() || '0'))}
                              </div>
                              <div className="flex items-center">
                                <Users className="h-4 w-4 mr-1" />
                                Unassigned
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-3">
                            <div className="text-right">
                              <div className="text-sm font-medium">{task.progressPercent || 0}%</div>
                              <div className="w-20 bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-blue-600 h-2 rounded-full" 
                                  style={{ width: `${task.progressPercent || 0}%` }}
                                ></div>
                              </div>
                            </div>
                            <Badge variant={statusVariant as "default" | "destructive" | "outline" | "secondary" | null | undefined}>
                              {status === 'at-risk' ? 'At Risk' : 
                               status === 'complete' ? 'Complete' :
                               status === 'active' ? 'In Progress' : 'Scheduled'}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-12">
                    <Calendar className="mx-auto h-12 w-12 text-gray-400" />
                    <h3 className="mt-2 text-sm font-medium text-gray-900">No tasks scheduled</h3>
                    <p className="mt-1 text-sm text-gray-500">Get started by adding tasks to your project.</p>
                  </div>
                )}
              </div>
            )}

            {activeView === 'timeline' && (
              <div className="text-center py-12">
                <Calendar className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">Timeline View</h3>
                <p className="mt-1 text-sm text-gray-500">Timeline visualization coming soon.</p>
              </div>
            )}

            {activeView === 'calendar' && (
              <div className="text-center py-12">
                <Calendar className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-2 text-sm font-medium text-gray-900">Calendar View</h3>
                <p className="mt-1 text-sm text-gray-500">Calendar visualization coming soon.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}