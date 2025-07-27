import React, { useState, useMemo } from "react";
import { useParams, Link } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NetworkDiagramCustom } from "@/components/network-diagram-custom";
import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, GitBranch, ArrowRight, BarChart3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { KeyMilestones } from "@/components/key-milestones";
import { ProjectTimeline } from "@/components/project-timeline";

// Define the types for our views and props
type ScheduleView = 'gantt' | 'network' | 'timeline' | 'phases';

export default function Schedule() {
  const { id } = useParams();
  const projectId = parseInt(id || "1");
  
  // Get unified project data
  const {
    project,
    tasks,
    isLoading,
    error,
    updateTask,
    addTask,
    deleteTask
  } = useUnifiedProjectData(projectId);

  const [view, setView] = useState<ScheduleView>('timeline');
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);

  if (isLoading) {
    return <SkeletonLoader />;
  }

  if (error || !project) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
            <h3 className="mt-2 text-lg font-semibold text-foreground">Error loading project</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {error?.message || "Failed to load project data"}
            </p>
            <div className="mt-6">
              <Link href="/projects">
                <Button variant="outline">
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Projects
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Calculate project dates
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const projectRange = projectEnd.getTime() - projectStart.getTime();

  // Calculate project phases
  const getProjectPhases = () => {
    const phases = [
      {
        id: 'planning',
        name: "Project Planning & Permits",
        startDate: project.startDate,
        endDate: tasks.find(t => t.name.toLowerCase().includes('permit'))?.endDate || new Date(projectStart.getTime() + (projectRange * 0.15)),
        tasks: tasks.filter(t => t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('plan'))
      },
      {
        id: 'demolition',
        name: "Demolition & Site Prep",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.15)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.3)),
        tasks: tasks.filter(t => t.name.toLowerCase().includes('demo') || t.name.toLowerCase().includes('site'))
      },
      {
        id: 'structural',
        name: "Structural & MEP Work",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.3)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.7)),
        tasks: tasks.filter(t => t.name.toLowerCase().includes('structural') || t.name.toLowerCase().includes('electrical') || t.name.toLowerCase().includes('plumb'))
      },
      {
        id: 'interior',
        name: "Interior Finishes",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.7)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.9)),
        tasks: tasks.filter(t => t.name.toLowerCase().includes('interior') || t.name.toLowerCase().includes('finish'))
      },
      {
        id: 'final',
        name: "Final Inspections & Handover",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.9)),
        endDate: project.endDate,
        tasks: tasks.filter(t => t.name.toLowerCase().includes('inspection') || t.name.toLowerCase().includes('final'))
      }
    ];

    return phases;
  };

  // Get project milestones
  const getMajorMilestones = () => {
    return [
      { name: "Permits Approved", date: new Date(projectStart.getTime() + (projectRange * 0.15)), type: "permit" },
      { name: "Demolition Complete", date: new Date(projectStart.getTime() + (projectRange * 0.3)), type: "demo" },
      { name: "Structural Complete", date: new Date(projectStart.getTime() + (projectRange * 0.5)), type: "structural" },
      { name: "MEP Rough-in Complete", date: new Date(projectStart.getTime() + (projectRange * 0.65)), type: "mep" },
      { name: "Interior Finishes Start", date: new Date(projectStart.getTime() + (projectRange * 0.75)), type: "interior" },
      { name: "Final Inspections", date: new Date(projectStart.getTime() + (projectRange * 0.95)), type: "inspection" }
    ];
  };

  const phases = getProjectPhases();
  const milestones = getMajorMilestones();

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <AIBAR />
      
      {/* Header */}
      <div className="border-b bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/50">
        <div className="flex h-16 items-center px-6">
          <div className="flex items-center space-x-4">
            <Link href="/projects">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Projects
              </Button>
            </Link>
            <div className="h-6 w-px bg-border" />
            <div>
              <h1 className="text-xl font-semibold">{project.name}</h1>
              <p className="text-sm text-muted-foreground">
                Schedule & Timeline Management
              </p>
            </div>
          </div>
          <div className="ml-auto flex items-center space-x-4">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowAIAnalysis(true)}
            >
              <Bot className="h-4 w-4 mr-2" />
              AI Analysis
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </div>

      <main className="container mx-auto py-6 px-6">
        {/* View Selector */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-2">
            <Button
              variant={view === 'timeline' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setView('timeline')}
            >
              <Calendar className="h-4 w-4 mr-2" />
              Timeline
            </Button>
            <Button
              variant={view === 'gantt' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setView('gantt')}
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              Gantt Chart
            </Button>
            <Button
              variant={view === 'network' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setView('network')}
            >
              <GitBranch className="h-4 w-4 mr-2" />
              Network
            </Button>
            <Button
              variant={view === 'phases' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setView('phases')}
            >
              <TrendingUp className="h-4 w-4 mr-2" />
              Phases
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="space-y-6">
          {view === 'timeline' && (
            <div className="space-y-6">
              {/* Project Timeline */}
              <ProjectTimeline 
                projectStart={projectStart}
                projectEnd={projectEnd}
                phases={phases}
                initialDate={new Date()}
                onDateChange={(date) => {
                  // Handle date changes for what-if scenarios
                  console.log('Timeline date changed:', date);
                }}
              />

              {/* Key Milestones */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Key Project Milestones
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Track major project phases and completion milestones
                  </p>
                </CardHeader>
                <CardContent>
                  <KeyMilestones tasks={tasks} project={project} />
                </CardContent>
              </Card>
            </div>
          )}

          {view === 'gantt' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Gantt Chart View
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Detailed task timeline with dependencies
                </p>
              </CardHeader>
              <CardContent>
                <GanttChartDetailed 
                  tasks={tasks}
                  open={true}
                  onOpenChange={() => {}}
                  projectId={projectId}
                />
              </CardContent>
            </Card>
          )}

          {view === 'network' && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GitBranch className="h-5 w-5" />
                  Network Diagram
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Critical path and task dependencies
                </p>
              </CardHeader>
              <CardContent>
                <NetworkDiagramCustom 
                  tasks={tasks}
                  onTaskClick={(task) => console.log('Task clicked:', task)}
                />
              </CardContent>
            </Card>
          )}

          {view === 'phases' && (
            <div className="space-y-4">
              <h2 className="text-2xl font-bold">Project Phases</h2>
              {phases.map((phase, index) => (
                <Card key={phase.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Badge variant="outline">{index + 1}</Badge>
                      {phase.name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(phase.startDate)} - {formatDate(phase.endDate)} • {phase.tasks.length} tasks
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {phase.tasks.map((task) => (
                        <div key={task.id} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                          <span className="text-sm">{task.name}</span>
                          <Badge variant="outline">{task.progressPercent}%</Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog 
        open={showAIAnalysis}
        onOpenChange={setShowAIAnalysis}
        projectId={projectId}
        tasks={tasks}
      />
    </div>
  );
} 