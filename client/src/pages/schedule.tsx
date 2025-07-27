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

// Define the types for our views and props
type ScheduleView = 'gantt' | 'cpm' | 'grid' | 'timeline';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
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

// Advanced Gantt Chart View - Simplified Implementation
const GanttView: React.FC<ViewProps> = ({ tasks, project }) => {
  
  // Build a proper Gantt chart since GanttChartDetailed has different interface
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const today = new Date();
  const projectRange = projectEnd.getTime() - projectStart.getTime();
  const todayPosition = ((today.getTime() - projectStart.getTime()) / projectRange) * 100;

  // Generate month headers
  const generateMonthHeaders = () => {
    const headers = [];
    const totalMonths = Math.ceil(projectRange / (1000 * 60 * 60 * 24 * 30));
    
    for (let i = 0; i <= totalMonths; i++) {
      const headerDate = new Date(projectStart);
      headerDate.setMonth(headerDate.getMonth() + i);
      const position = ((headerDate.getTime() - projectStart.getTime()) / projectRange) * 100;
      
      if (position >= 0 && position <= 100) {
        headers.push({
          position,
          label: headerDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
        });
      }
    }
    return headers;
  };

  const monthHeaders = generateMonthHeaders();

  const getTaskColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-success';
      case 'active': return 'bg-primary';
      case 'at-risk': return 'bg-error';
      case 'scheduled': return 'bg-muted-foreground';
      default: return 'bg-muted';
    }
  };



  return (
    <div className="space-y-4">
      {/* Gantt Header */}
      <div className="bg-card p-4 rounded-lg border">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold mb-2">Gantt Chart</h3>
            <div className="text-sm text-muted-foreground">
              Project duration: {Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days
            </div>
          </div>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="border rounded-lg overflow-hidden">
        {/* Timeline Header */}
        <div className="bg-muted border-b">
          <div className="flex">
            <div className="w-64 p-3 border-r bg-card font-medium">Task Name</div>
            <div className="flex-1 relative h-12">
              {monthHeaders.map((header, index) => (
                <div 
                  key={index}
                  className="absolute top-0 h-full flex items-center"
                  style={{ left: `${header.position}%` }}
                >
                  <div className="w-px h-full bg-border"></div>
                  <div className="absolute top-1 text-xs text-muted-foreground whitespace-nowrap ml-1">
                    {header.label}
                  </div>
                </div>
              ))}
              
              {/* Today line */}
              {todayPosition >= 0 && todayPosition <= 100 && (
                <div 
                  className="absolute top-0 h-full w-0.5 bg-destructive z-10"
                  style={{ left: `${todayPosition}%` }}
                >
                  <div className="absolute -top-1 text-xs font-semibold text-destructive whitespace-nowrap transform -translate-x-1/2">
                    Today
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Task Rows */}
        <div className="bg-card relative">

          {tasks.map((task, index) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
            const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100);
            
            return (
              <div key={task.id} className={`flex border-b border-border ${index % 2 === 0 ? 'bg-card' : 'bg-muted/50'} relative`} style={{ minHeight: '80px' }}>
                <div className="w-64 p-4 border-r border-border flex flex-col justify-center">
                  <div className="font-medium text-sm mb-1 leading-tight">{task.name}</div>
                  <div className="text-xs text-muted-foreground mb-1">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                  <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                    task.status === 'complete' ? 'bg-success/10 text-success' :
                    task.status === 'active' ? 'bg-primary/10 text-primary' :
                    task.status === 'at-risk' ? 'bg-error/10 text-error' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {task.status}
                  </div>
                </div>
                
                <div className="flex-1 relative flex items-center" style={{ minHeight: '80px' }}>
                  <div 
                    className={`absolute h-6 rounded ${getTaskColor(task.status)} shadow-sm z-20 transition-all duration-200 opacity-80`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    <div 
                      className={`h-full rounded ${getTaskColor(task.status)}`}
                      style={{ width: `${task.progressPercent || 0}%` }}
                    />
                    
                    {/* Progress text */}
                    {width > 15 && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs text-primary-foreground font-medium">
                          {task.progressPercent || 0}%
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Executive High-Level Timeline View - Major Milestones and Phases  
const TimelineView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics }) => {
  const [selectedPhase, setSelectedPhase] = useState<number | null>(null);
  
  // Timeline navigation state
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const projectRange = projectEnd.getTime() - projectStart.getTime();
  const projectDurationYears = projectRange / (1000 * 60 * 60 * 24 * 365);
  const isLongProject = projectDurationYears > 1;
  
  const [timelineStart, setTimelineStart] = useState(projectStart);
  const [viewportMonths, setViewportMonths] = useState(
    isLongProject ? 12 : Math.max(6, Math.ceil(projectDurationYears * 12))
  );
  const [showMilestoneDetails, setShowMilestoneDetails] = useState(false);
  const [showResourceAllocation, setShowResourceAllocation] = useState(true);
  
  const today = new Date();
  const todayPosition = ((today.getTime() - projectStart.getTime()) / projectRange) * 100;

  // Enhanced resource allocation calculation
  const getResourceAllocation = (phase: any) => {
    const resources = {
      'Project Planning & Permits': { team: 'Planning Team', count: 3, utilization: 85, lead: 'PM', skillLevel: 'Senior' },
      'Demolition & Site Prep': { team: 'Demo Crew', count: 6, utilization: 95, lead: 'Demo Lead', skillLevel: 'Skilled' },
      'Structural & MEP Work': { team: 'Construction', count: 12, utilization: 90, lead: 'Site Manager', skillLevel: 'Mixed' },
      'Interior Finishes': { team: 'Finish Crew', count: 8, utilization: 80, lead: 'Finish Lead', skillLevel: 'Skilled' },
      'Final Inspections & Handover': { team: 'QA Team', count: 4, utilization: 70, lead: 'QA Manager', skillLevel: 'Expert' }
    };
    return resources[phase.name as keyof typeof resources] || { team: 'General', count: 4, utilization: 75, lead: 'TBD', skillLevel: 'Mixed' };
  };

  // Budget burn rate calculation
  const getBudgetBurnRate = (phase: any) => {
    const phaseBudget = phase.tasks.reduce((sum: number, t: any) => sum + (parseFloat(t.estimatedCost?.toString() || '0') || 0), 0);
    const phaseActual = phase.tasks.reduce((sum: number, t: any) => sum + (parseFloat(t.actualCost?.toString() || '0') || 0), 0);
    const burnRate = phaseBudget > 0 ? (phaseActual / phaseBudget) * 100 : 0;
    const variance = burnRate - getPhaseProgress(phase);
    return { phaseBudget, phaseActual, burnRate, variance };
  };

  // Group tasks into major phases for high-level view
  const getProjectPhases = () => {
    const phases = [
      {
        id: 'planning',
        name: "Project Planning & Permits",
        startDate: project.startDate,
        endDate: tasks.find(t => t.name.toLowerCase().includes('permit'))?.endDate || new Date(projectStart.getTime() + (projectRange * 0.15)),
        status: 'complete',
        color: 'bg-success',
        dependencies: [],
        tasks: tasks.filter(t => t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('planning'))
      },
      {
        id: 'demolition',
        name: "Demolition & Site Prep",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.1)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.25)),
        status: 'complete',
        color: 'bg-primary',
        dependencies: ['planning'],
        tasks: tasks.filter(t => t.name.toLowerCase().includes('demo') || t.name.toLowerCase().includes('site'))
      },
      {
        id: 'structural',
        name: "Structural & MEP Work",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.2)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.7)),
        status: 'active',
        color: 'bg-warning',
        dependencies: ['demolition'],
        tasks: tasks.filter(t => t.name.toLowerCase().includes('structural') || t.name.toLowerCase().includes('mep') || t.name.toLowerCase().includes('electrical') || t.name.toLowerCase().includes('plumbing'))
      },
      {
        id: 'finishes',
        name: "Interior Finishes",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.6)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.95)),
        status: 'scheduled',
        color: 'bg-primary',
        dependencies: ['structural'],
        tasks: tasks.filter(t => t.name.toLowerCase().includes('interior') || t.name.toLowerCase().includes('finish') || t.name.toLowerCase().includes('paint'))
      },
      {
        id: 'final',
        name: "Final Inspections & Handover",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.9)),
        endDate: project.endDate,
        status: 'scheduled',
        color: 'bg-muted-foreground',
        dependencies: ['finishes'],
        tasks: tasks.filter(t => t.name.toLowerCase().includes('final') || t.name.toLowerCase().includes('inspection') || t.name.toLowerCase().includes('handover'))
      }
    ];
    return phases;
  };

  // Enhanced major milestones with types and dependencies
  const getMajorMilestones = () => {
    return [
      {
        id: 'kickoff',
        name: "Project Kickoff",
        date: project.startDate,
        type: "start",
        icon: "🚀",
        priority: "high",
        description: "Project initiation and planning phase begins",
        dependencies: [],
        deliverables: ["Project Charter", "Initial Risk Assessment"]
      },
      {
        id: 'permits',
        name: "Permits Approved",
        date: new Date(projectStart.getTime() + (projectRange * 0.15)),
        type: "milestone",
        icon: "📋",
        priority: "critical",
        description: "All permits and approvals secured",
        dependencies: ['kickoff'],
        deliverables: ["Building Permits", "Regulatory Approvals"]
      },
      {
        id: 'construction',
        name: "Construction Start",
        date: new Date(projectStart.getTime() + (projectRange * 0.25)),
        type: "milestone",
        icon: "🏗️",
        priority: "high",
        description: "Physical construction work begins",
        dependencies: ['permits'],
        deliverables: ["Site Mobilization", "Safety Setup"]
      },
      {
        id: 'structure',
        name: "Structure Complete",
        date: new Date(projectStart.getTime() + (projectRange * 0.6)),
        type: "milestone",
        icon: "🏢",
        priority: "high",
        description: "Structural and MEP work finished",
        dependencies: ['construction'],
        deliverables: ["Structural Completion", "MEP Rough-in"]
      },
      {
        id: 'completion',
        name: "Project Completion",
        date: project.endDate,
        type: "end",
        icon: "🎉",
        priority: "critical",
        description: "Final handover and project closure",
        dependencies: ['structure'],
        deliverables: ["Final Inspections", "Client Handover"]
      }
    ];
  };

  const phases = getProjectPhases();
  const milestones = getMajorMilestones();

  // Calculate phase progress
  const getPhaseProgress = (phase: any) => {
    if (phase.tasks.length === 0) return 0;
    const totalProgress = phase.tasks.reduce((sum: number, task: any) => sum + (task.progressPercent || 0), 0);
    return Math.round(totalProgress / phase.tasks.length);
  };

  // Enhanced quarterly markers with weather/season indicators
  const generateQuarterlyMarkers = () => {
    const markers = [];
    const quarters = Math.ceil(projectRange / (1000 * 60 * 60 * 24 * 90)); // 90 days per quarter
    const seasons = ['❄️ Winter', '🌸 Spring', '☀️ Summer', '🍂 Fall'];
    
    for (let i = 0; i <= quarters; i++) {
      const markerDate = new Date(projectStart);
      markerDate.setDate(markerDate.getDate() + (i * 90));
      const position = ((markerDate.getTime() - projectStart.getTime()) / projectRange) * 100;
      
      if (position >= 0 && position <= 100) {
        const seasonIndex = Math.floor((markerDate.getMonth() / 3)) % 4;
        markers.push({
          position,
          label: `Q${i + 1} ${markerDate.getFullYear()}`,
          date: markerDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          season: seasons[seasonIndex],
          weatherImpact: seasonIndex === 0 ? 'high' : seasonIndex === 2 ? 'medium' : 'low' // Winter high impact, Summer medium, Spring/Fall low
        });
      }
    }
    return markers;
  };

  const quarterlyMarkers = generateQuarterlyMarkers();

  return (
    <div className="space-y-6">
      {/* Enhanced Executive Timeline Header */}
      <div className="bg-card p-6 rounded-lg border border-border shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-semibold text-foreground">Executive Project Timeline</h3>
            <div className="text-sm text-muted-foreground">
              High-level view of major phases and milestones • Real-time performance tracking • Resource allocation analysis
            </div>
          </div>
          <div className="flex space-x-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowResourceAllocation(!showResourceAllocation)}
              className="border-border hover:border-primary/50"
            >
              <Users className="w-4 h-4 mr-1" />
              {showResourceAllocation ? 'Hide' : 'Show'} Resources
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowMilestoneDetails(!showMilestoneDetails)}
              className="border-border hover:border-primary/50"
            >
              <Calendar className="w-4 h-4 mr-1" />
              {showMilestoneDetails ? 'Hide' : 'Show'} Details
            </Button>
          </div>
        </div>
        
        {/* Enhanced Project Overview Stats */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Total Duration</div>
            <div className="text-lg font-semibold text-foreground">{Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days</div>
            <div className="text-xs text-primary">≈ {Math.ceil(projectRange / (1000 * 60 * 60 * 24 * 30))} months</div>
          </div>
          <div className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Days Elapsed</div>
            <div className="text-lg font-semibold text-primary">{Math.ceil((today.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24))}</div>
            <div className="text-xs text-green-600">{Math.round(((today.getTime() - projectStart.getTime()) / projectRange) * 100)}% timeline</div>
          </div>
          <div className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Days Remaining</div>
            <div className="text-lg font-semibold text-orange-600">{Math.ceil((projectEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))}</div>
            <div className="text-xs text-orange-600">{Math.round(((projectEnd.getTime() - today.getTime()) / projectRange) * 100)}% remaining</div>
          </div>
          <div className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Schedule Progress</div>
            <div className="text-lg font-semibold text-green-600">{Math.round(((today.getTime() - projectStart.getTime()) / projectRange) * 100)}%</div>
            <div className="text-xs text-muted-foreground">vs plan</div>
          </div>
          <div className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">SPI</div>
            <div className={`text-lg font-semibold ${earnedValueMetrics?.spi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
              {earnedValueMetrics?.spi?.toFixed(2) || '0.00'}
            </div>
            <div className="text-xs text-muted-foreground">performance</div>
          </div>
          <div className="bg-card p-3 rounded-lg border border-border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">CPI</div>
            <div className={`text-lg font-semibold ${earnedValueMetrics?.cpi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
              {earnedValueMetrics?.cpi?.toFixed(2) || '0.00'}
            </div>
            <div className="text-xs text-muted-foreground">efficiency</div>
          </div>
        </div>
      </div>

      {/* Enhanced Project Phases Timeline */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="bg-muted border-b p-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-foreground">Project Phases Timeline</h4>
              <p className="text-sm text-muted-foreground mt-1">Clean overview of project phases and progress</p>
            </div>
            <div className="flex items-center space-x-4 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span>Complete</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span>Active</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
                <span>Scheduled</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className="p-6">


          {/* Project Phases Timeline Chart */}
          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Project Phases Timeline
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Interactive timeline showing project phases and progress tracking
              </p>
            </CardHeader>
            <CardContent>
              {/* Dynamic Timeline Calculations */}
              {React.useMemo(() => {
                const timelineEnd = new Date(timelineStart.getTime() + (viewportMonths * 30 * 24 * 60 * 60 * 1000));
                const timelineRange = timelineEnd.getTime() - timelineStart.getTime();
                const viewportTodayPosition = ((today.getTime() - timelineStart.getTime()) / timelineRange) * 100;
                
                const canPanLeft = timelineStart > projectStart;
                const canPanRight = timelineEnd < projectEnd;
                
                const panLeft = () => {
                  const newStart = new Date(timelineStart.getTime() - (viewportMonths * 15 * 24 * 60 * 60 * 1000));
                  setTimelineStart(newStart < projectStart ? projectStart : newStart);
                };
                
                const panRight = () => {
                  const newStart = new Date(timelineStart.getTime() + (viewportMonths * 15 * 24 * 60 * 60 * 1000));
                  const maxStart = new Date(projectEnd.getTime() - (viewportMonths * 30 * 24 * 60 * 60 * 1000));
                  setTimelineStart(newStart > maxStart ? maxStart : newStart);
                };
                
                const zoomToProject = () => {
                  setTimelineStart(projectStart);
                  setViewportMonths(Math.max(6, Math.ceil(projectDurationYears * 12)));
                };
                
                const zoomToToday = () => {
                  const todayStart = new Date(today.getTime() - (viewportMonths * 15 * 24 * 60 * 60 * 1000));
                  setTimelineStart(todayStart < projectStart ? projectStart : todayStart);
                };

                return (
                  <>
                    {/* Timeline Controls */}
                    {isLongProject && (
                      <div className="mb-4 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={panLeft} 
                            disabled={!canPanLeft}
                            className="h-8"
                          >
                            ← Earlier
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={panRight} 
                            disabled={!canPanRight}
                            className="h-8"
                          >
                            Later →
                          </Button>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={zoomToToday}
                            className="h-8"
                          >
                            Go to Today
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={zoomToProject}
                            className="h-8"
                          >
                            Full Project
                          </Button>
                          <Select value={viewportMonths.toString()} onValueChange={(value) => setViewportMonths(parseInt(value))}>
                            <SelectTrigger className="w-24 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="3">3 mo</SelectItem>
                              <SelectItem value="6">6 mo</SelectItem>
                              <SelectItem value="12">1 yr</SelectItem>
                              <SelectItem value="24">2 yr</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}

                    {/* Timeline Header */}
                    <div className="mb-6 flex items-center justify-between text-sm text-muted-foreground">
                      <span>{formatDate(timelineStart)}</span>
                      <span className="font-medium">
                        {isLongProject ? `${viewportMonths} Month View` : 'Project Timeline'}
                        {isLongProject && (
                          <span className="ml-2 text-xs">
                            ({Math.round(projectDurationYears * 10) / 10} year project)
                          </span>
                        )}
                      </span>
                      <span>{formatDate(timelineEnd)}</span>
                    </div>

                    {/* Timeline Scale */}
                    <div className="relative mb-6 h-2 bg-muted rounded-full overflow-hidden">
                      {/* Today indicator */}
                      {viewportTodayPosition >= 0 && viewportTodayPosition <= 100 && (
                        <div 
                          className="absolute top-0 bottom-0 w-0.5 bg-destructive z-10"
                          style={{ left: `${viewportTodayPosition}%` }}
                        >
                          <div className="absolute -top-6 left-1/2 transform -translate-x-1/2">
                            <Badge variant="destructive" className="text-xs">Today</Badge>
                          </div>
                        </div>
                      )}
                      
                      {/* Project range indicator for long projects */}
                      {isLongProject && (
                        <div className="absolute -bottom-4 left-0 right-0 h-1 bg-muted-foreground/20 rounded-full">
                          <div 
                            className="absolute h-full bg-primary/40 rounded-full"
                            style={{
                              left: `${((timelineStart.getTime() - projectStart.getTime()) / projectRange) * 100}%`,
                              width: `${(timelineRange / projectRange) * 100}%`
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Phases */}
                    <div className="space-y-4">
                      {phases.map((phase, index) => {
                        const phaseStart = new Date(phase.startDate);
                        const phaseEnd = new Date(phase.endDate);
                        
                        // Calculate position relative to current viewport
                        const left = Math.max(0, ((phaseStart.getTime() - timelineStart.getTime()) / timelineRange) * 100);
                        const width = Math.min(100 - left, ((phaseEnd.getTime() - phaseStart.getTime()) / timelineRange) * 100);
                        
                        // Skip phases completely outside viewport
                        if (phaseEnd < timelineStart || phaseStart > timelineEnd) {
                          return null;
                        }
                        
                        const progress = getPhaseProgress(phase);
                        const isSelected = selectedPhase === index;
                        
                        return (
                          <div key={index} className="border rounded-lg overflow-hidden">
                            {/* Phase Header */}
                            <div 
                              className={`p-4 cursor-pointer transition-colors ${
                                isSelected ? 'bg-muted' : 'hover:bg-muted/50'
                              }`}
                              onClick={() => setSelectedPhase(isSelected ? null : index)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Badge variant={
                                    phase.status === 'complete' ? 'default' : 
                                    phase.status === 'active' ? 'secondary' : 'outline'
                                  }>
                                    {index + 1}
                                  </Badge>
                                  <div>
                                    <h4 className="font-semibold">{phase.name}</h4>
                                    <p className="text-sm text-muted-foreground">
                                      {formatDate(phase.startDate)} - {formatDate(phase.endDate)} • {phase.tasks.length} tasks
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <div className="font-semibold">{progress}%</div>
                                    <div className="text-xs text-muted-foreground">complete</div>
                                  </div>
                                  <Badge variant={
                                    phase.status === 'complete' ? 'default' : 
                                    phase.status === 'active' ? 'secondary' : 'outline'
                                  }>
                                    {phase.status === 'complete' ? 'Complete' :
                                     phase.status === 'active' ? 'Active' : 'Upcoming'}
                                  </Badge>
                                </div>
                              </div>
                              
                              {/* Timeline Bar */}
                              {width > 0 && (
                                <div className="mt-3 relative h-6 bg-muted rounded">
                                  {/* Phase duration */}
                                  <div 
                                    className={`absolute h-full rounded transition-all ${
                                      phase.status === 'complete' ? 'bg-primary' :
                                      phase.status === 'active' ? 'bg-blue-500' : 'bg-muted-foreground'
                                    }`}
                                    style={{ 
                                      left: `${left}%`, 
                                      width: `${width}%`,
                                      opacity: 0.3
                                    }}
                                  />
                                  
                                  {/* Progress fill */}
                                  <div 
                                    className={`absolute h-full rounded transition-all ${
                                      phase.status === 'complete' ? 'bg-primary' :
                                      phase.status === 'active' ? 'bg-blue-500' : 'bg-muted-foreground'
                                    }`}
                                    style={{ 
                                      left: `${left}%`, 
                                      width: `${width * (progress / 100)}%`
                                    }}
                                  />
                                  
                                  {/* Progress label */}
                                  {width > 15 && (
                                    <div 
                                      className="absolute inset-0 flex items-center justify-center text-xs font-medium text-primary-foreground"
                                      style={{ left: `${left}%`, width: `${width}%` }}
                                    >
                                      {progress}%
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Expanded Details */}
                            {isSelected && (
                              <div className="p-4 border-t bg-muted/20">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  {/* Task Status */}
                                  <div>
                                    <h5 className="font-medium mb-2">Task Status</h5>
                                    <div className="space-y-1">
                                      <div className="flex justify-between text-sm">
                                        <span>Completed:</span>
                                        <span className="font-medium text-green-600">
                                          {phase.tasks.filter(t => t.status === 'complete').length}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-sm">
                                        <span>Active:</span>
                                        <span className="font-medium text-blue-600">
                                          {phase.tasks.filter(t => t.status === 'active').length}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-sm">
                                        <span>Scheduled:</span>
                                        <span className="font-medium text-muted-foreground">
                                          {phase.tasks.filter(t => t.status === 'scheduled').length}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  
                                  {/* Timeline Info */}
                                  <div>
                                    <h5 className="font-medium mb-2">Timeline</h5>
                                    <div className="space-y-1 text-sm">
                                      <div className="flex justify-between">
                                        <span>Duration:</span>
                                        <span className="font-medium">
                                          {Math.ceil((phaseEnd.getTime() - phaseStart.getTime()) / (1000 * 60 * 60 * 24))} days
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Progress:</span>
                                        <span className="font-medium">{progress}%</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Status:</span>
                                        <Badge variant="outline" className="text-xs">
                                          {phase.status === 'complete' ? 'Complete' :
                                           phase.status === 'active' ? 'In Progress' : 'Upcoming'}
                                        </Badge>
                                      </div>
                                    </div>
                                  </div>
                                  
                                  {/* Performance */}
                                  <div>
                                    <h5 className="font-medium mb-2">Performance</h5>
                                    <div className="space-y-1 text-sm">
                                      <div className="flex justify-between">
                                        <span>Health:</span>
                                        <Badge variant={
                                          progress >= 75 || phase.status === 'complete' ? 'default' :
                                          progress < 50 && phase.status === 'active' ? 'destructive' : 'secondary'
                                        } className="text-xs">
                                          {progress >= 75 || phase.status === 'complete' ? 'On Track' :
                                           progress < 50 && phase.status === 'active' ? 'At Risk' : 'Normal'}
                                        </Badge>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Tasks:</span>
                                        <span className="font-medium">{phase.tasks.length} total</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      }).filter(Boolean)}
                    </div>
                  </>
                );
              }, [timelineStart, viewportMonths, isLongProject, projectDurationYears, projectStart, projectEnd, projectRange, today, phases, selectedPhase])}

            </CardContent>
          </Card>
        </div>
      </div>

      {/* Enhanced Key Project Milestones */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="bg-muted border-b p-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-foreground">Key Project Milestones</h4>
              <p className="text-sm text-muted-foreground mt-1">Track major project phases and completion milestones</p>
            </div>
            <div className="text-xs text-muted-foreground">
              {milestones.filter(m => new Date(m.date) < today).length} of {milestones.length} completed
            </div>
          </div>
        </div>
        
        <div className="p-6">
          {showMilestoneDetails ? (
            <div className="space-y-6">
              {/* Detailed milestone timeline */}
              <div className="relative">
                {milestones.map((milestone, index) => {
                  const milestoneDate = new Date(milestone.date);
                  const position = ((milestoneDate.getTime() - projectStart.getTime()) / projectRange) * 100;
                  const isCompleted = milestoneDate < today;
                  const isCurrent = Math.abs(milestoneDate.getTime() - today.getTime()) < (7 * 24 * 60 * 60 * 1000); // Within 7 days
                  
                  return (
                    <div key={index} className="flex items-center space-x-4 py-4 border-b last:border-b-0">
                      <div className="flex-shrink-0">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg ${
                          isCompleted ? 'bg-success/10 border-2 border-success/30' :
                          isCurrent ? 'bg-primary/10 border-2 border-primary/30 animate-pulse' :
                          'bg-muted border-2 border-muted-foreground'
                        }`}>
                          {milestone.icon}
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h5 className="font-semibold text-sm">{milestone.name}</h5>
                          <div className={`px-2 py-1 rounded text-xs font-medium ${
                            isCompleted ? 'bg-success/10 text-success' :
                            isCurrent ? 'bg-primary/10 text-primary' :
                            'bg-muted text-muted-foreground'
                          }`}>
                            {isCompleted ? 'Completed' : isCurrent ? 'Current' : 'Upcoming'}
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{milestone.description}</p>
                        <div className="text-xs text-muted-foreground mt-2">
                          Target: {formatDate(milestone.date)}
                          {isCompleted && (
                            <span className="ml-2 text-success">✓ On schedule</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <KeyMilestones 
              tasks={tasks} 
              project={project}
            />
          )}
        </div>
      </div>
      
      {/* Clean Performance Summary */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="bg-muted border-b p-4">
          <h4 className="font-semibold text-foreground">Timeline Performance Summary</h4>
          <p className="text-sm text-muted-foreground mt-1">Key performance indicators for schedule and budget</p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 rounded-lg border border-border">
              <div className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3 ${
                earnedValueMetrics?.spi >= 1 ? 'bg-green-100 border-2 border-green-300' : 'bg-red-100 border-2 border-red-300'
              }`}>
                <div className={`w-6 h-6 rounded-full ${
                  earnedValueMetrics?.spi >= 1 ? 'bg-green-500' : 'bg-red-500'
                }`}></div>
              </div>
              <div className="text-base font-semibold mb-1">Schedule Performance</div>
              <div className={`text-2xl font-bold mb-2 ${
                earnedValueMetrics?.spi >= 1 ? 'text-green-600' : 'text-red-600'
              }`}>
                {earnedValueMetrics?.spi?.toFixed(2) || '0.00'}
              </div>
              <div className="text-sm text-muted-foreground">
                {earnedValueMetrics?.spi >= 1 ? 'On Track' : 'Behind Schedule'}
              </div>
            </div>
            
            <div className="text-center p-4 rounded-lg border border-border">
              <div className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3 ${
                earnedValueMetrics?.cpi >= 1 ? 'bg-green-100 border-2 border-green-300' : 'bg-red-100 border-2 border-red-300'
              }`}>
                <div className={`w-6 h-6 rounded-full ${
                  earnedValueMetrics?.cpi >= 1 ? 'bg-green-500' : 'bg-red-500'
                }`}></div>
              </div>
              <div className="text-base font-semibold mb-1">Cost Performance</div>
              <div className={`text-2xl font-bold mb-2 ${
                earnedValueMetrics?.cpi >= 1 ? 'text-green-600' : 'text-red-600'
              }`}>
                {earnedValueMetrics?.cpi?.toFixed(2) || '0.00'}
              </div>
              <div className="text-sm text-muted-foreground">
                {earnedValueMetrics?.cpi >= 1 ? 'On Budget' : 'Over Budget'}
              </div>
            </div>
            
            <div className="text-center p-4 rounded-lg border border-border">
              <div className={`w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3 ${
                ((earnedValueMetrics?.spi || 0) + (earnedValueMetrics?.cpi || 0)) / 2 >= 1 ? 
                'bg-blue-100 border-2 border-blue-300' : 'bg-orange-100 border-2 border-orange-300'
              }`}>
                <div className={`w-6 h-6 rounded-full ${
                  ((earnedValueMetrics?.spi || 0) + (earnedValueMetrics?.cpi || 0)) / 2 >= 1 ? 
                  'bg-blue-500' : 'bg-orange-500'
                }`}></div>
              </div>
              <div className="text-base font-semibold mb-1">Overall Health</div>
              <div className={`text-2xl font-bold mb-2 ${
                ((earnedValueMetrics?.spi || 0) + (earnedValueMetrics?.cpi || 0)) / 2 >= 1 ? 
                'text-blue-600' : 'text-orange-600'
              }`}>
                {(((earnedValueMetrics?.spi || 0) + (earnedValueMetrics?.cpi || 0)) / 2).toFixed(2)}
              </div>
              <div className="text-sm text-muted-foreground">
                {((earnedValueMetrics?.spi || 0) + (earnedValueMetrics?.cpi || 0)) / 2 >= 1 ? 
                  'Healthy' : 'Needs Attention'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Enhanced Editable Grid View (Spreadsheet-like)
const GridView: React.FC<ViewProps> = ({ tasks, project, updateTask }) => {
  // Core editing state
  const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValues, setEditValues] = useState<{[key: string]: any}>({});
  
  // Advanced filtering state
  const [filters, setFilters] = useState<{[key: string]: string}>({});
  const [searchTerm, setSearchTerm] = useState('');
  const [dateRangeFilter, setDateRangeFilter] = useState<{start: string, end: string}>({start: '', end: ''});
  
  // Bulk operations state
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  
  // Sorting and grouping state
  const [sortConfig, setSortConfig] = useState<{key: string, direction: 'asc' | 'desc'} | null>(null);
  const [groupBy, setGroupBy] = useState<string>('none');
  
  // UI state
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [bulkOperationLoading, setBulkOperationLoading] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set([
    'name', 'startDate', 'endDate', 'duration', 'progressPercent', 'status', 'estimatedCost', 'actualCost'
  ]));

  // Hooks
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Available columns configuration
  const allColumns = [
    { key: 'name', label: 'Task Name', type: 'text' },
    { key: 'startDate', label: 'Start Date', type: 'date' },
    { key: 'endDate', label: 'End Date', type: 'date' },
    { key: 'duration', label: 'Duration (Days)', type: 'calculated' },
    { key: 'progressPercent', label: 'Progress %', type: 'number' },
    { key: 'status', label: 'Status', type: 'select' },
    { key: 'estimatedCost', label: 'Est. Cost', type: 'currency' },
    { key: 'actualCost', label: 'Actual Cost', type: 'currency' },
    { key: 'daysRemaining', label: 'Days Left', type: 'calculated' },
    { key: 'budgetVariance', label: 'Budget Var %', type: 'calculated' },
    { key: 'scheduleVariance', label: 'Schedule Var', type: 'calculated' },
    { key: 'riskLevel', label: 'Risk Level', type: 'calculated' }
  ];

  // Enhanced task calculations
  const enhancedTasks = useMemo(() => {
    const today = new Date();
    return tasks.map(task => {
      const endDate = new Date(task.endDate);
      const daysRemaining = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const estimatedCost = parseFloat(task.estimatedCost?.toString() || '0') || 0;
      const actualCost = parseFloat(task.actualCost?.toString() || '0') || 0;
      const budgetVariance = estimatedCost > 0 ? 
        ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
      
      // Calculate task duration in days
      const startDate = new Date(task.startDate);
      const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      
      // Schedule variance calculation (simplified)
      const expectedProgress = Math.min(100, Math.max(0, 
        ((today.getTime() - new Date(task.startDate).getTime()) / 
         (endDate.getTime() - new Date(task.startDate).getTime())) * 100
      ));
      const scheduleVariance = (task.progressPercent || 0) - expectedProgress;

      // Risk level calculation
      let riskLevel = 'low';
      if (budgetVariance > 50 || scheduleVariance < -30 || daysRemaining < 0) {
        riskLevel = 'high';
      } else if (budgetVariance > 20 || scheduleVariance < -15 || daysRemaining < 3) {
        riskLevel = 'medium';
      }

      return {
        ...task,
        duration,
        daysRemaining,
        budgetVariance,
        scheduleVariance,
        riskLevel,
        expectedProgress
      };
    });
  }, [tasks]);

  // Advanced filtering logic  
  const filteredTasks = useMemo(() => {
    let filtered = enhancedTasks;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(task => 
        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        task.description?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Column filters
    Object.entries(filters).forEach(([key, value]) => {
      if (value) {
        filtered = filtered.filter(task => {
          const taskValue = task[key as keyof typeof task];
          if (typeof taskValue === 'string') {
            return taskValue.toLowerCase().includes(value.toLowerCase());
          }
          return String(taskValue).includes(value);
        });
      }
    });

    // Date range filter
    if (dateRangeFilter.start || dateRangeFilter.end) {
      filtered = filtered.filter(task => {
        const taskStart = new Date(task.startDate);
        const taskEnd = new Date(task.endDate);
        const filterStart = dateRangeFilter.start ? new Date(dateRangeFilter.start) : new Date('1900-01-01');
        const filterEnd = dateRangeFilter.end ? new Date(dateRangeFilter.end) : new Date('2100-01-01');
        
        return (taskStart >= filterStart && taskStart <= filterEnd) ||
               (taskEnd >= filterStart && taskEnd <= filterEnd);
      });
    }

    return filtered;
  }, [enhancedTasks, searchTerm, filters, dateRangeFilter]);

  // Sorting logic
  const sortedTasks = useMemo(() => {
    if (!sortConfig) return filteredTasks;

    return [...filteredTasks].sort((a, b) => {
      const aValue = a[sortConfig.key as keyof typeof a];
      const bValue = b[sortConfig.key as keyof typeof b];

      if (aValue === null || aValue === undefined) return 1;
      if (bValue === null || bValue === undefined) return -1;

      if (sortConfig.key.includes('Date')) {
        const aDate = new Date(aValue as string);
        const bDate = new Date(bValue as string);
        return sortConfig.direction === 'asc' ? 
          aDate.getTime() - bDate.getTime() : 
          bDate.getTime() - aDate.getTime();
      }

      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue;
      }

      const aStr = String(aValue).toLowerCase();
      const bStr = String(bValue).toLowerCase();
      return sortConfig.direction === 'asc' ? 
        aStr.localeCompare(bStr) : 
        bStr.localeCompare(aStr);
    });
  }, [filteredTasks, sortConfig]);

  // Grouping logic
  const groupedTasks = useMemo(() => {
    if (groupBy === 'none') return { 'All Tasks': sortedTasks };

    const groups: { [key: string]: any[] } = {};
    sortedTasks.forEach(task => {
      const groupKey = String(task[groupBy as keyof typeof task] || 'Unassigned');
      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(task);
    });

    return groups;
  }, [sortedTasks, groupBy]);

  // Analytics calculations
  const analytics = useMemo(() => {
    const totalTasks = filteredTasks.length;
    const completedTasks = filteredTasks.filter(t => t.status === 'complete').length;
    const atRiskTasks = filteredTasks.filter(t => t.riskLevel === 'high').length;
    const overdueTasks = filteredTasks.filter(t => t.daysRemaining < 0).length;
    const totalEstimated = filteredTasks.reduce((sum, t) => sum + (parseFloat(t.estimatedCost?.toString() || '0') || 0), 0);
    const totalActual = filteredTasks.reduce((sum, t) => sum + (parseFloat(t.actualCost?.toString() || '0') || 0), 0);
    const avgProgress = totalTasks > 0 ? 
      filteredTasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / totalTasks : 0;

    return {
      totalTasks,
      completedTasks,
      atRiskTasks,
      overdueTasks,
      totalEstimated,
      totalActual,
      avgProgress,
      budgetVariance: totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated * 100) : 0
    };
  }, [filteredTasks]);

  // Bulk operations handlers
  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedTasks(new Set());
    } else {
      setSelectedTasks(new Set(sortedTasks.map(t => t.id)));
    }
    setSelectAll(!selectAll);
  };

  const handleTaskSelection = (taskId: number) => {
    const newSelected = new Set(selectedTasks);
    if (newSelected.has(taskId)) {
      newSelected.delete(taskId);
    } else {
      newSelected.add(taskId);
    }
    setSelectedTasks(newSelected);
    setSelectAll(newSelected.size === sortedTasks.length);
  };

  const bulkUpdateStatus = async (newStatus: string) => {
    setBulkOperationLoading(true);
    try {
      if (!updateTask) {
        throw new Error('Update function not available');
      }
      const updatePromises = Array.from(selectedTasks).map(taskId =>
        updateTask(taskId, { status: newStatus })
      );
      
      await Promise.all(updatePromises);
      
      setSelectedTasks(new Set());
      setSelectAll(false);
      
      toast({
        title: "Tasks Updated",
        description: `Successfully updated ${selectedTasks.size} task${selectedTasks.size !== 1 ? 's' : ''} to ${newStatus}`,
      });
    } catch (error) {
      console.error('Bulk update failed:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update tasks. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBulkOperationLoading(false);
    }
  };

  const bulkAdjustDates = async (daysDelta: number) => {
    setBulkOperationLoading(true);
    try {
      if (!updateTask) {
        throw new Error('Update function not available');
      }
      const updatePromises = Array.from(selectedTasks).map(taskId => {
        const task = enhancedTasks.find(t => t.id === taskId);
        if (!task) return Promise.resolve();
        
        const newStartDate = new Date(task.startDate);
        const newEndDate = new Date(task.endDate);
        newStartDate.setDate(newStartDate.getDate() + daysDelta);
        newEndDate.setDate(newEndDate.getDate() + daysDelta);
        
        return updateTask(taskId, { 
          startDate: newStartDate.toISOString() as any,
          endDate: newEndDate.toISOString() as any
        });
      });
      
      await Promise.all(updatePromises);
      
      // Invalidate queries to refresh data
      await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/projects', project.id, 'dashboard'] });
      
      setSelectedTasks(new Set());
      setSelectAll(false);
      
      toast({
        title: "Dates Adjusted",
        description: `Successfully adjusted ${selectedTasks.size} task${selectedTasks.size !== 1 ? 's' : ''} by ${daysDelta > 0 ? '+' : ''}${daysDelta} days`,
      });
    } catch (error) {
      console.error('Bulk date adjustment failed:', error);
      toast({
        title: "Adjustment Failed",
        description: "Failed to adjust dates. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBulkOperationLoading(false);
    }
  };

  // Enhanced export functionality
  const exportToCSV = () => {
    const csvHeaders = allColumns.filter(col => visibleColumns.has(col.key)).map(col => col.label);
    const csvData = sortedTasks.map(task => 
      allColumns.filter(col => visibleColumns.has(col.key)).map(col => {
        const value = task[col.key as keyof typeof task];
        if (col.type === 'date' && value) {
          return formatDate(value as string);
        } else if (col.type === 'currency' && typeof value === 'number') {
          return formatCurrency(value);
        }
        return value || '';
      })
    );

    const csvContent = [csvHeaders, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}_filtered_tasks_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast({
      title: "Export Complete",
      description: `Exported ${sortedTasks.length} tasks to CSV file`,
    });
  };

  // Quick filter presets
  const applyQuickFilter = (filterType: string) => {
    setSelectedTasks(new Set());
    setSelectAll(false);
    
    switch (filterType) {
      case 'at-risk':
        setFilters({ riskLevel: 'high' });
        break;
      case 'overdue':
        setDateRangeFilter({ start: '', end: new Date().toISOString().split('T')[0] });
        break;
      case 'active':
        setFilters({ status: 'active' });
        break;
      case 'completed':
        setFilters({ status: 'complete' });
        break;
      default:
        setFilters({});
        setDateRangeFilter({ start: '', end: '' });
    }
  };

  // Column visibility toggle
  const toggleColumnVisibility = (columnKey: string) => {
    const newVisibleColumns = new Set(visibleColumns);
    if (newVisibleColumns.has(columnKey)) {
      newVisibleColumns.delete(columnKey);
    } else {
      newVisibleColumns.add(columnKey);
    }
    setVisibleColumns(newVisibleColumns);
  };

  // Sort handler  
  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current?.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleCellClick = (taskId: number, field: string, currentValue: any) => {
    setEditingCell({ taskId, field });
    setEditValues({ [`${taskId}-${field}`]: currentValue });
  };

  const handleCellSave = async (taskId: number, field: string) => {
    const key = `${taskId}-${field}`;
    const newValue = editValues[key];
    
    setIsLoading(true);
    
    try {
      // Prepare update data based on field type
      let updateData: any = {};
      
      if (field === 'progressPercent') {
        updateData.progressPercent = Math.min(100, Math.max(0, parseInt(newValue) || 0));
      } else if (field === 'startDate' || field === 'endDate') {
        updateData[field] = new Date(newValue).toISOString();
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        updateData[field] = parseFloat(newValue) || 0;
      } else {
        updateData[field] = newValue;
      }

      // Make API call to update task
      const response = await fetch(`/api/projects/${project.id}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });

      if (!response.ok) throw new Error('Failed to update task');
      
      // Invalidate queries to refresh data
      await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/projects', project.id, 'dashboard'] });
      
      toast({
        title: "Task Updated",
        description: `${field.charAt(0).toUpperCase() + field.slice(1)} updated successfully`,
      });
      
      console.log('Task updated successfully');
      
    } catch (error) {
      console.error('Error updating task:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
    
    setEditingCell(null);
    setEditValues({});
  };

  const handleKeyPress = (e: React.KeyboardEvent, taskId: number, field: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCellSave(taskId, field);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setEditingCell(null);
      setEditValues({});
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleCellSave(taskId, field);
      // Add basic tab navigation for future enhancement
    }
  };

  const formatDateForInput = (dateString: string) => {
    return new Date(dateString).toISOString().split('T')[0];
  };

  const renderEditableCell = (task: any, field: string, value: any) => {
    const isEditing = editingCell?.taskId === task.id && editingCell?.field === field;
    const key = `${task.id}-${field}`;

    if (isEditing) {
      if (field === 'status') {
        return (
          <select
            className="w-full px-2 py-1 border rounded text-sm"
            value={editValues[key] || value}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          >
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="at-risk">At Risk</option>
            <option value="complete">Complete</option>
          </select>
        );
      } else if (field === 'startDate' || field === 'endDate') {
        return (
          <input
            type="date"
            className="w-full px-2 py-1 border rounded text-sm"
            value={editValues[key] || formatDateForInput(value)}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          />
        );
      } else if (field === 'progressPercent') {
        return (
          <input
            type="number"
            min="0"
            max="100"
            className="w-full px-2 py-1 border border-border rounded text-sm bg-background text-foreground"
            value={editValues[key] || value || 0}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          />
        );
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        return (
          <input
            type="number"
            step="0.01"
            className="w-full px-2 py-1 border border-border rounded text-sm bg-background text-foreground"
            value={editValues[key] || value || 0}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          />
        );
      } else {
        return (
          <input
            type="text"
            className="w-full px-2 py-1 border border-border rounded text-sm bg-background text-foreground"
            value={editValues[key] || value || ''}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          />
        );
      }
    }

    // Conditional formatting - row color based on task status
    const getRowClassName = () => {
      if (task.riskLevel === 'high') return 'bg-error/10 hover:bg-error/20';
      if (task.riskLevel === 'medium') return 'bg-warning/10 hover:bg-warning/20';
      if (task.status === 'complete') return 'bg-success/10 hover:bg-success/20';
      if (task.daysRemaining < 0) return 'bg-error/20 hover:bg-error/30';
      return 'hover:bg-muted';
    };

    // Enhanced display with conditional formatting
    const cellContent = (() => {
      if (field === 'startDate' || field === 'endDate') {
        const isOverdue = field === 'endDate' && task.daysRemaining < 0;
        return (
          <span className={isOverdue ? 'text-red-600 font-semibold' : ''}>
            {formatDate(value)}
          </span>
        );
      } else if (field === 'progressPercent') {
        const progressColor = task.scheduleVariance < -15 ? 'bg-error' : 
                             task.scheduleVariance > 10 ? 'bg-success' : 'bg-primary';
        return (
          <div className="flex items-center space-x-2">
            <div className="w-20 h-3 bg-muted rounded">
              <div 
                className={`h-full rounded ${progressColor}`}
                style={{ width: `${Math.min(100, value || 0)}%` }}
              />
            </div>
            <span className="text-xs font-medium">{value || 0}%</span>
          </div>
        );
      } else if (field === 'status') {
        return (
          <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${
            value === 'complete' ? 'bg-success/10 text-success border-success/20' :
            value === 'active' ? 'bg-primary/10 text-primary border-primary/20' :
            value === 'at-risk' ? 'bg-error/10 text-error border-error/20' :
            'bg-muted text-muted-foreground border-border'
          }`}>
            {value}
          </span>
        );
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        const isOverBudget = field === 'actualCost' && task.budgetVariance > 0;
        return (
          <span className={isOverBudget ? 'text-red-600 font-semibold' : ''}>
            {formatCurrency(value || 0)}
          </span>
        );
      } else if (field === 'daysRemaining') {
        const dayColor = value < 0 ? 'text-red-600 font-bold' :
                        value < 3 ? 'text-warning font-semibold' : 'text-foreground';
        return <span className={dayColor}>{value}</span>;
      } else if (field === 'budgetVariance') {
        const varianceColor = value > 20 ? 'text-red-600 font-bold' :
                             value > 0 ? 'text-yellow-600' :
                             value < -10 ? 'text-success' : 'text-foreground';
        return <span className={varianceColor}>{value.toFixed(1)}%</span>;
      } else if (field === 'scheduleVariance') {
        const scheduleColor = value < -15 ? 'text-red-600 font-bold' :
                             value < -5 ? 'text-yellow-600' :
                             value > 10 ? 'text-success' : 'text-foreground';
        return <span className={scheduleColor}>{value.toFixed(1)} days</span>;
      } else if (field === 'riskLevel') {
        return (
          <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${
            value === 'high' ? 'bg-error/10 text-error border-error/20' :
            value === 'medium' ? 'bg-warning/10 text-warning border-warning/20' :
            'bg-success/10 text-success border-success/20'
          }`}>
            {value}
          </span>
        );
      } else {
        return value || '';
      }
    })();

    return (
      <div
        className="px-3 py-2 cursor-pointer rounded min-h-[36px] flex items-center transition-colors duration-150"
        onClick={() => handleCellClick(task.id, field, value)}
      >
        {cellContent}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Header with Controls */}
      <div className="bg-card p-6 rounded-lg border border-border">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-xl font-semibold mb-2">Advanced Task Grid</h3>
            <p className="text-sm text-muted-foreground">
              Full-featured project management with filtering, bulk operations, and real-time analytics
            </p>
          </div>
          <div className="flex space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              className="flex items-center space-x-1"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </Button>
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowColumnSettings(!showColumnSettings)}
                className="flex items-center space-x-1"
              >
                <Settings className="w-4 h-4" />
                <span>Columns</span>
              </Button>
              
              {showColumnSettings && (
                <div className="absolute right-0 top-10 z-50 bg-card border border-border rounded-lg shadow-lg p-4 w-64">
                  <h4 className="font-semibold mb-3 text-sm">Visible Columns</h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {allColumns.map(column => (
                      <label key={column.key} className="flex items-center space-x-2 text-sm">
                        <input
                          type="checkbox"
                          checked={visibleColumns.has(column.key)}
                          onChange={() => toggleColumnVisibility(column.key)}
                          className="rounded border-border bg-background checked:bg-primary checked:border-primary"
                        />
                        <span>{column.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowColumnSettings(false)}
                      className="w-full"
                    >
                      Close
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Analytics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-4">
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Total Tasks</div>
            <div className="text-lg font-bold text-primary">{analytics.totalTasks}</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Completed</div>
            <div className="text-lg font-bold text-green-600">{analytics.completedTasks}</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">At Risk</div>
            <div className="text-lg font-bold text-red-600">{analytics.atRiskTasks}</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Overdue</div>
            <div className="text-lg font-bold text-red-800">{analytics.overdueTasks}</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Est. Budget</div>
            <div className="text-lg font-bold text-foreground">{formatCurrency(analytics.totalEstimated)}</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Actual Cost</div>
            <div className="text-lg font-bold text-foreground">{formatCurrency(analytics.totalActual)}</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Avg Progress</div>
            <div className="text-lg font-bold text-primary">{analytics.avgProgress.toFixed(0)}%</div>
          </div>
          <div className="bg-card p-3 rounded border border-border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Budget Var</div>
            <div className={`text-lg font-bold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {analytics.budgetVariance.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Quick Filter Buttons */}
        <div className="flex flex-wrap gap-2 mb-3">
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('at-risk')}
            className="flex items-center space-x-1"
          >
            <AlertCircle className="w-3 h-3" />
            <span>At Risk</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('overdue')}
            className="flex items-center space-x-1"
          >
            <Clock className="w-3 h-3" />
            <span>Overdue</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('active')}
            className="flex items-center space-x-1"
          >
            <Users className="w-3 h-3" />
            <span>Active</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('completed')}
            className="flex items-center space-x-1"
          >
            <CheckSquare className="w-3 h-3" />
            <span>Completed</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('all')}
            className="flex items-center space-x-1"
          >
            <TrendingUp className="w-3 h-3" />
            <span>All Tasks</span>
          </Button>
        </div>

        {/* Filter and Search Controls */}
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex-1 min-w-64">
            <div className="relative">
                              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <input
                type="text"
                placeholder="Search tasks..."
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg text-sm bg-background text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary/50 focus:border-primary/50"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <Select value={groupBy} onValueChange={setGroupBy}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Group by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No Grouping</SelectItem>
              <SelectItem value="status">Status</SelectItem>
              <SelectItem value="riskLevel">Risk Level</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex space-x-2">
            <input
              type="date"
              placeholder="Start date"
              className="px-3 py-2 border border-border rounded text-sm w-36 bg-background text-foreground"
              value={dateRangeFilter.start}
              onChange={(e) => setDateRangeFilter({...dateRangeFilter, start: e.target.value})}
            />
            <input
              type="date"
              placeholder="End date"
              className="px-3 py-2 border border-border rounded text-sm w-36 bg-background text-foreground"
              value={dateRangeFilter.end}
              onChange={(e) => setDateRangeFilter({...dateRangeFilter, end: e.target.value})}
            />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchTerm('');
              setFilters({});
              setDateRangeFilter({start: '', end: ''});
              setGroupBy('none');
            }}
          >
            Clear All
          </Button>
        </div>
      </div>

      {/* Enhanced Bulk Actions Panel */}
      {selectedTasks.size > 0 && (
        <div className="bg-muted border border-border rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                              <CheckSquare className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">
                  {selectedTasks.size} task{selectedTasks.size !== 1 ? 's' : ''} selected
                </span>
              </div>
              <div className="flex space-x-2">
                <Button 
                  size="sm" 
                  onClick={() => bulkUpdateStatus('complete')}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckSquare className="w-3 h-3" />}
                  <span>Complete</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkUpdateStatus('active')}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />}
                  <span>Active</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(7)}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Calendar className="w-3 h-3" />}
                  <span>+7 Days</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(-7)}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Clock className="w-3 h-3" />}
                  <span>-7 Days</span>
                </Button>
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSelectedTasks(new Set());
                setSelectAll(false);
              }}
              disabled={bulkOperationLoading}
              className="flex items-center space-x-1"
            >
              <Square className="w-3 h-3" />
              <span>Clear</span>
            </Button>
          </div>
        </div>
      )}

      {/* Enhanced Data Table with Mobile Responsiveness */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1000px]">
            <thead className="bg-muted border-b-2 border-border">
              <tr>
                <th className="w-12 p-3 sticky left-0 bg-muted z-10">
                  <button 
                    onClick={handleSelectAll}
                    className="p-1 rounded hover:bg-accent transition-colors"
                  >
                    {selectAll ? <CheckSquare className="w-4 h-4 text-primary" /> : <Square className="w-4 h-4" />}
                  </button>
                </th>
                {allColumns.filter(col => visibleColumns.has(col.key)).map((column, index) => (
                  <th
                    key={column.key}
                    className={`text-left p-3 font-semibold border-r border-border cursor-pointer hover:bg-accent transition-colors ${
                      index === 0 ? 'sticky left-12 bg-muted z-10' : ''
                    }`}
                    onClick={() => handleSort(column.key)}
                  >
                    <div className="flex items-center space-x-1">
                      <span className="text-foreground">{column.label}</span>
                      {sortConfig?.key === column.key && (
                        sortConfig.direction === 'asc' ? 
                        <ChevronUp className="w-4 h-4 text-primary" /> : 
                        <ChevronDown className="w-4 h-4 text-primary" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(groupedTasks).map(([groupName, groupTasks]) => (
                <React.Fragment key={groupName}>
                  {groupBy !== 'none' && (
                    <tr className="bg-muted border-b">
                      <td colSpan={allColumns.filter(col => visibleColumns.has(col.key)).length + 1} className="p-3 font-semibold text-foreground">
                        {groupName} ({groupTasks.length} tasks)
                      </td>
                    </tr>
                  )}
                  {groupTasks.map((task: any, index: number) => {
                    const rowColor = task.riskLevel === 'high' ? 'bg-error/10 hover:bg-error/20 border-l-4 border-error' :
                                   task.riskLevel === 'medium' ? 'bg-warning/10 hover:bg-warning/20 border-l-4 border-warning' :
                                   task.status === 'complete' ? 'bg-success/10 hover:bg-success/20 border-l-4 border-success' :
                                   task.daysRemaining < 0 ? 'bg-error/20 hover:bg-error/30 border-l-4 border-error' :
                                   'hover:bg-muted border-l-4 border-transparent';
                    
                    return (
                      <tr 
                        key={task.id} 
                        className={`border-b border-border transition-all duration-200 ${rowColor} group ${
                          selectedTasks.has(task.id) ? 'ring-2 ring-primary/20 bg-primary/5' : ''
                        }`}
                      >
                        <td className="p-3 sticky left-0 bg-card z-10">
                          <button 
                            onClick={() => handleTaskSelection(task.id)}
                            className="p-1 rounded hover:bg-muted transition-colors"
                          >
                            {selectedTasks.has(task.id) ? 
                                              <CheckSquare className="w-4 h-4 text-primary" /> :
                <Square className="w-4 h-4 group-hover:text-primary" />
                            }
                          </button>
                        </td>
                        {allColumns.filter(col => visibleColumns.has(col.key)).map((column, index) => (
                          <td 
                            key={column.key} 
                            className={`border-r p-3 ${
                              index === 0 ? 'sticky left-12 bg-card z-10' : ''
                            } ${editingCell?.taskId === task.id && editingCell?.field === column.key ? 'ring-2 ring-primary/30' : ''}`}
                          >
                            {renderEditableCell(task, column.key, task[column.key as keyof typeof task])}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        
        {sortedTasks.length === 0 && (
                          <div className="p-8 text-center text-muted-foreground">
            <p>No tasks match your current filters.</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-2"
              onClick={() => {
                setSearchTerm('');
                setFilters({});
                setDateRangeFilter({start: '', end: ''});
              }}
            >
              Clear Filters
            </Button>
          </div>
        )}
      </div>

      {/* Enhanced Tips and Help */}
                  <div className="bg-muted p-4 rounded-lg border border-border">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-muted-foreground">
          <div>
            <p className="font-semibold mb-1">Editing:</p>
            <p>Click any cell to edit inline. Press Enter to save, Escape to cancel.</p>
          </div>
          <div>
            <p className="font-semibold mb-1">Selection:</p>
            <p>Use checkboxes to select multiple tasks for bulk operations.</p>
          </div>
          <div>
            <p className="font-semibold mb-1">Filtering:</p>
            <p>Use search, date ranges, and grouping to focus on specific tasks.</p>
          </div>
        </div>
      </div>
      
      {/* Enhanced Status Bar */}
      <div className="bg-muted border border-border rounded-lg p-3">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center space-x-6">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Live sync enabled</span>
            </div>
            <div className="flex items-center space-x-2">
              <TrendingUp className="w-3 h-3" />
              <span>Showing {sortedTasks.length} of {tasks.length} tasks</span>
            </div>
            {(searchTerm || Object.keys(filters).length > 0 || dateRangeFilter.start || dateRangeFilter.end) && (
              <div className="flex items-center space-x-2">
                              <Filter className="w-3 h-3 text-primary" />
              <span className="text-primary font-medium">Filters active</span>
              </div>
            )}
          </div>
          <div className="flex items-center space-x-4">
            <span>Last updated: {new Date().toLocaleString()}</span>
            <Button
              size="sm"
              variant="ghost" 
              onClick={() => window.location.reload()}
              className="text-xs px-2 py-1 h-auto"
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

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
  const { project, tasks, earnedValueMetrics, isLoading, error, updateTask, refreshAll } = useUnifiedProjectData(selectedProjectId);
  const [activeView, setActiveView] = useState<ScheduleView>('timeline');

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
                <h1 className="text-2xl font-bold text-primary cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation />
            </div>
            
            {/* Project Selector */}
            <div className="flex items-center space-x-4">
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
              <ThemeToggle />
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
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
          <Card className="bg-card">
            <div className="px-6 border-b">
              <nav className="-mb-px flex space-x-6">
                {(['gantt', 'cpm', 'grid', 'timeline'] as ScheduleView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
                      activeView === view
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                    }`}
                  >
                    {view === 'cpm' ? 'Network Diagram' : view}
                  </button>
                ))}
              </nav>
            </div>
            
            <CardContent className="p-6">
              {activeView === 'timeline' && <TimelineView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'grid' && <GridView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} updateTask={updateTask} />}
              {activeView === 'gantt' && <GanttView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'cpm' && <CmpView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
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
        showChatButton={false}
      />

      {/* AI Analysis Widget */}
      <AIBAR onClick={() => setShowAIDialog(true)} />
    </div>
  );
}