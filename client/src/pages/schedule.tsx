import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Calendar, Clock, DollarSign, Bot } from "lucide-react";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Task, Project } from "@shared/schema";
import { Navigation } from "@/components/navigation";
import { GanttChart } from "@/components/gantt-chart";
import { EngineeringViewClean } from "@/components/engineering-view-clean";

import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { useProjectData } from "@/hooks/use-project-data";


export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [showAIDialog, setShowAIDialog] = useState(false);
  const [showEngineeringView, setShowEngineeringView] = useState(false);

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error } = useProjectData(selectedProjectId);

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
    projectsCount: projects.length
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
              <Button
                onClick={() => setShowEngineeringView(true)}
                className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg px-4 py-2"
              >
                <Calendar className="h-4 w-4 mr-2" />
                Engineering View
              </Button>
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

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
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

        {/* Executive Gantt Chart with Critical Path & Baseline Analysis */}
        <GanttChart tasks={tasks} />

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

      {/* Clean Engineering View - New Streamlined Component */}
      <EngineeringViewClean
        open={showEngineeringView}
        onOpenChange={setShowEngineeringView}
        tasks={tasks}
        projectId={selectedProjectId}
        onAnalyze={runScheduleAnalysis}
        prepareData={async () => ({ project, tasks })}
      />
    </div>
  );
}