import React from 'react';
import { Task } from '@shared/schema';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/lib/date-utils';
import { Calendar, Clock, TrendingUp, AlertTriangle } from 'lucide-react';

interface ProjectTimelineProps {
  tasks: Task[];
  className?: string;
}

export function ProjectTimeline({ tasks, className = "" }: ProjectTimelineProps) {
  // Sort tasks by start date
  const sortedTasks = [...tasks].sort((a, b) => 
    new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
  );

  // Calculate overall project progress
  const totalProgress = tasks.length > 0 
    ? tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length
    : 0;

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'complete':
        return 'bg-green-500';
      case 'active':
        return 'bg-blue-500';
      case 'at-risk':
        return 'bg-yellow-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'complete':
        return <div className="w-2 h-2 bg-green-500 rounded-full" />;
      case 'active':
        return <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />;
      case 'at-risk':
        return <AlertTriangle className="w-3 h-3 text-yellow-500" />;
      default:
        return <div className="w-2 h-2 bg-gray-500 rounded-full" />;
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Project Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Project Timeline Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium">Overall Progress</span>
              <span className="text-sm text-muted-foreground">{totalProgress.toFixed(1)}%</span>
            </div>
            <Progress value={totalProgress} className="h-2" />
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="text-center">
                <div className="font-semibold text-green-600">
                  {tasks.filter(t => t.status === 'complete').length}
                </div>
                <div className="text-muted-foreground">Complete</div>
              </div>
              <div className="text-center">
                <div className="font-semibold text-blue-600">
                  {tasks.filter(t => t.status === 'active').length}
                </div>
                <div className="text-muted-foreground">Active</div>
              </div>
              <div className="text-center">
                <div className="font-semibold text-yellow-600">
                  {tasks.filter(t => t.status === 'at-risk').length}
                </div>
                <div className="text-muted-foreground">At Risk</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Timeline Items */}
      <div className="space-y-4">
        {sortedTasks.map((task, index) => (
          <Card key={task.id} className="relative">
            <CardContent className="p-4">
              <div className="flex items-start gap-4">
                {/* Timeline indicator */}
                <div className="flex flex-col items-center pt-1">
                  {getStatusIcon(task.status)}
                  {index < sortedTasks.length - 1 && (
                    <div className="w-px h-16 bg-border mt-2" />
                  )}
                </div>

                {/* Task content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-sm truncate">{task.name}</h3>
                    <Badge variant="secondary" className="text-xs">
                      {task.status}
                    </Badge>
                  </div>
                  
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                    {task.description}
                  </p>

                  <div className="grid grid-cols-2 gap-4 mb-3">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="h-3 w-3" />
                      {formatDate(task.startDate)}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatDate(task.endDate)}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <span>Progress</span>
                      <span>{task.progressPercent || 0}%</span>
                    </div>
                    <Progress value={task.progressPercent || 0} className="h-1" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {tasks.length === 0 && (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">
            <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No tasks to display in timeline</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}