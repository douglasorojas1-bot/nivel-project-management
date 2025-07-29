import React, { useState, useMemo, useRef, useCallback } from "react";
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
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";

import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, GitBranch, ArrowRight, BarChart3, Calculator, Activity, AlertTriangle, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Grid3x3, Layout, Info } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { KeyMilestones } from "@/components/key-milestones";

// Define the types for our views and props
type ScheduleView = 'timeline' | 'split3';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  headerless?: boolean;
}

// ============================================================================
// Child View Components
// ============================================================================

// Network Diagram View removed per user request to avoid component linking errors

// Advanced Gantt Chart View - Simplified Implementation
const GanttView: React.FC<ViewProps> = ({ tasks, project, headerless = false }) => {
  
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
    <div className={headerless ? "h-full" : "space-y-4"}>
      {/* Gantt Header - only show when not headerless */}
      {!headerless && (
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
      )}

      {/* Gantt Chart */}
      <div className={`border rounded-lg overflow-hidden ${headerless ? 'border-t-0 rounded-t-none' : ''}`}>
        {/* Timeline Header */}
        <div className="bg-muted border-b" style={{ height: '48px' }}>
          <div className="flex h-full">
            <div className="w-64 p-3 border-r bg-card font-medium flex items-center">Task Name</div>
            <div className="flex-1 relative p-3 flex items-center">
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
              <div key={task.id} className={`flex border-b border-border hover:bg-muted/50 relative`} style={{ height: '60px' }}>
                <div className="w-64 py-3 px-4 border-r border-border flex flex-col justify-center">
                  <div className="font-medium text-sm truncate">{task.name}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                </div>
                
                <div className="flex-1 relative flex items-center" style={{ height: '60px' }}>
                  {/* Task Bar Background */}
                  <div 
                    className="absolute h-6 rounded bg-muted border border-border shadow-sm z-20 transition-all duration-200"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {/* Progress Fill */}
                    <div 
                      className={`h-full rounded transition-all duration-300 ${
                        task.status === 'complete' ? 'bg-green-500' :
                        task.status === 'active' ? 'bg-blue-500' :
                        task.status === 'at-risk' ? 'bg-red-500' :
                        'bg-gray-400'
                      }`}
                      style={{ 
                        width: `${Math.max(task.progressPercent || 0, 5)}%`,
                        minWidth: task.progressPercent > 0 ? '4px' : '0px'
                      }}
                    />
                    
                    {/* Progress Text - Always Show for Better Consistency */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className={`text-xs font-medium transition-colors duration-200 ${
                        (task.progressPercent || 0) > 50 ? 'text-white' : 'text-gray-700'
                      }`}>
                        {task.progressPercent || 0}%
                      </span>
                    </div>
                    
                    {/* Status Indicator - Small dot for visual consistency */}
                    <div className={`absolute right-1 top-1 w-2 h-2 rounded-full ${
                      task.status === 'complete' ? 'bg-green-200' :
                      task.status === 'active' ? 'bg-blue-200' :
                      task.status === 'at-risk' ? 'bg-red-200 animate-pulse' :
                      'bg-gray-200'
                    }`}></div>
                  </div>
                  
                  {/* Task Duration Label - Show on hover for long tasks */}
                  {width > 20 && (
                    <div 
                      className="absolute text-xs text-muted-foreground opacity-0 hover:opacity-100 transition-opacity duration-200 pointer-events-none"
                      style={{ 
                        left: `${left + width + 1}%`, 
                        transform: 'translateY(-8px)'
                      }}
                    >
                      {Math.ceil((new Date(task.endDate).getTime() - new Date(task.startDate).getTime()) / (1000 * 60 * 60 * 24))}d
                    </div>
                  )}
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
  const [selectedTimelineMetric, setSelectedTimelineMetric] = useState<'totalDuration' | 'daysElapsed' | 'daysRemaining' | 'scheduleProgress' | 'spi' | 'cpi' | null>(null);
  const [showTimelineDetails, setShowTimelineDetails] = useState(false);
  
  // Open timeline metric dialog function
  const openTimelineMetricDialog = (metric: 'totalDuration' | 'daysElapsed' | 'daysRemaining' | 'scheduleProgress' | 'spi' | 'cpi') => {
    setSelectedTimelineMetric(metric);
    setShowTimelineDetails(false);
  };
  
  // Timeline navigation state
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const projectRange = projectEnd.getTime() - projectStart.getTime();
  const projectDurationYears = projectRange / (1000 * 60 * 60 * 24 * 365);
  const isLongProject = projectDurationYears > 1;

  // Dynamic Timeline Metrics - synchronized with project plan and real data
  const timelineMetrics = useMemo(() => {
    const today = new Date();
    
    // Use PLANNED project dates for timeline calculations (not task dates)
    const plannedProjectRange = projectRange;
    
    // Total Duration - based on PLANNED project timeline
    const totalDurationDays = Math.ceil(plannedProjectRange / (1000 * 60 * 60 * 24));
    
    // Days Elapsed - from PLANNED project start to today
    const daysElapsed = Math.max(0, Math.ceil((today.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
    
    // Days Remaining - from today to PLANNED project end
    const daysRemaining = Math.max(0, Math.ceil((projectEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
    
    // Schedule Progress - based on PLANNED project timeline
    const scheduleProgress = plannedProjectRange > 0 
      ? Math.min(100, Math.max(0, ((today.getTime() - projectStart.getTime()) / plannedProjectRange) * 100))
      : 0;
    
    // Work Progress - based on actual task completion
    const completedTasks = tasks.filter(t => t.status === 'complete').length;
    const totalTasks = tasks.length;
    const workProgress = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    // Average task progress by weight (estimated cost)
    const weightedProgress = tasks.reduce((acc, task) => {
      const weight = parseFloat(task.estimatedCost?.toString() || '1') || 1;
      const progress = task.progressPercent || 0;
      return acc + (weight * progress);
    }, 0);
    const totalWeight = tasks.reduce((acc, task) => {
      return acc + (parseFloat(task.estimatedCost?.toString() || '1') || 1);
    }, 0);
    const avgWeightedProgress = totalWeight > 0 ? weightedProgress / totalWeight : 0;
    
    // Task date analysis for comparison
    const actualStartDates = tasks.filter(t => t.startDate).map(t => new Date(t.startDate));
    const actualEndDates = tasks.filter(t => t.endDate).map(t => new Date(t.endDate));
    
    const actualProjectStart = actualStartDates.length > 0 
      ? new Date(Math.min(...actualStartDates.map(d => d.getTime())))
      : projectStart;
    const actualProjectEnd = actualEndDates.length > 0 
      ? new Date(Math.max(...actualEndDates.map(d => d.getTime())))
      : projectEnd;
    
    return {
      totalDurationDays,
      daysElapsed,
      daysRemaining,
      scheduleProgress,
      workProgress,
      avgWeightedProgress,
      actualProjectStart,
      actualProjectEnd,
      isAheadOfSchedule: avgWeightedProgress > scheduleProgress,
      scheduleVariance: avgWeightedProgress - scheduleProgress,
      // Add planned dates for dialog reference
      plannedProjectStart: projectStart,
      plannedProjectEnd: projectEnd
    };
  }, [tasks, project.startDate, project.endDate, projectStart, projectEnd, projectRange]);
  
  const [timelineStart, setTimelineStart] = useState(projectStart);
  const [viewportMonths, setViewportMonths] = useState(
    isLongProject ? 12 : Math.max(6, Math.ceil(projectDurationYears * 12))
  );

  
  const today = new Date();
  const todayPosition = ((today.getTime() - projectStart.getTime()) / projectRange) * 100;

  // Enhanced resource allocation calculation
  const getResourceAllocation = (phase: any) => {
    // Map individual task names to resource info
    const taskName = phase.name.toLowerCase();
    
    if (taskName.includes('permit') || taskName.includes('planning')) {
      return { team: 'Planning Team', count: 3, utilization: 85, lead: 'PM', skillLevel: 'Senior' };
    } else if (taskName.includes('demo')) {
      return { team: 'Demo Crew', count: 6, utilization: 95, lead: 'Demo Lead', skillLevel: 'Skilled' };
    } else if (taskName.includes('structural')) {
      return { team: 'Structure Team', count: 8, utilization: 90, lead: 'Site Manager', skillLevel: 'Mixed' };
    } else if (taskName.includes('mep') || taskName.includes('electrical') || taskName.includes('plumbing')) {
      return { team: 'MEP Team', count: 6, utilization: 85, lead: 'MEP Lead', skillLevel: 'Skilled' };
    } else if (taskName.includes('interior') || taskName.includes('finish')) {
      return { team: 'Finish Crew', count: 8, utilization: 80, lead: 'Finish Lead', skillLevel: 'Skilled' };
    } else {
      return { team: 'General', count: 4, utilization: 75, lead: 'TBD', skillLevel: 'Mixed' };
    }
  };

  // Budget burn rate calculation
  const getBudgetBurnRate = (task: any) => {
    const taskBudget = parseFloat(task.estimatedCost?.toString() || '0') || 0;
    const taskActual = parseFloat(task.actualCost?.toString() || '0') || 0;
    const burnRate = taskBudget > 0 ? (taskActual / taskBudget) * 100 : 0;
    const variance = burnRate - (task.progressPercent || 0);
    return { taskBudget, taskActual, burnRate, variance };
  };

  // Group tasks into major phases for high-level view
  const getProjectPhases = () => {
    // Use actual individual tasks instead of grouped phases for consistency
    return tasks.map((task, index) => ({
      id: task.id.toString(),
      name: task.name, // Use actual task name
      startDate: task.startDate,
      endDate: task.endDate,
      status: task.status,
      color: task.status === 'complete' ? 'bg-success' : 
             task.status === 'active' || task.status === 'at-risk' ? 'bg-warning' : 'bg-muted',
      dependencies: task.dependencies ? task.dependencies.split(',').filter(d => d.trim()) : [],
      tasks: [task], // Each phase is just one task
      progressPercent: task.progressPercent || 0
    }));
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
    // Since each phase is now an individual task, just return its progress
    return phase.progressPercent || 0;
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

        </div>
        
        {/* Enhanced Interactive Project Overview Stats */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {/* Total Duration Card */}
          <div 
            className={`cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 p-3 rounded-lg ${
              timelineMetrics.totalDurationDays > 365 ? 'border-purple-500 bg-purple-50' :
              timelineMetrics.totalDurationDays > 180 ? 'border-blue-500 bg-blue-50' :
              'border-green-500 bg-green-50'
            }`}
            onClick={() => openTimelineMetricDialog('totalDuration')}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Total Duration</div>
                <div className={`text-lg font-semibold ${
                  timelineMetrics.totalDurationDays > 365 ? 'text-purple-600' :
                  timelineMetrics.totalDurationDays > 180 ? 'text-blue-600' :
                  'text-green-600'
                }`}>{timelineMetrics.totalDurationDays} days</div>
                <div className={`text-xs ${
                  timelineMetrics.totalDurationDays > 365 ? 'text-purple-600' :
                  timelineMetrics.totalDurationDays > 180 ? 'text-blue-600' :
                  'text-green-600'
                }`}>≈ {Math.ceil(timelineMetrics.totalDurationDays / 30)} months</div>
              </div>
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                timelineMetrics.totalDurationDays > 365 ? 'bg-purple-500' :
                timelineMetrics.totalDurationDays > 180 ? 'bg-blue-500' :
                'bg-green-500'
              }`}></div>
            </div>
          </div>

          {/* Days Elapsed Card */}
          <div 
            className={`cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 p-3 rounded-lg ${
              timelineMetrics.scheduleProgress > 75 ? 'border-orange-500 bg-orange-50' :
              timelineMetrics.scheduleProgress > 25 ? 'border-green-500 bg-green-50' :
              'border-blue-500 bg-blue-50'
            }`}
            onClick={() => openTimelineMetricDialog('daysElapsed')}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Days Elapsed</div>
                <div className={`text-lg font-semibold ${
                  timelineMetrics.scheduleProgress > 75 ? 'text-orange-600' :
                  timelineMetrics.scheduleProgress > 25 ? 'text-green-600' :
                  'text-blue-600'
                }`}>{timelineMetrics.daysElapsed}</div>
                <div className={`text-xs ${
                  timelineMetrics.scheduleProgress > 75 ? 'text-orange-600' :
                  timelineMetrics.scheduleProgress > 25 ? 'text-green-600' :
                  'text-blue-600'
                }`}>{timelineMetrics.scheduleProgress.toFixed(0)}% timeline</div>
              </div>
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                timelineMetrics.scheduleProgress > 75 ? 'bg-orange-500' :
                timelineMetrics.scheduleProgress > 25 ? 'bg-green-500' :
                'bg-blue-500'
              }`}></div>
            </div>
          </div>

          {/* Days Remaining Card */}
          <div 
            className={`cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 p-3 rounded-lg ${
              timelineMetrics.daysRemaining < 30 ? 'border-red-500 bg-red-50' :
              timelineMetrics.daysRemaining < 90 ? 'border-orange-500 bg-orange-50' :
              'border-green-500 bg-green-50'
            }`}
            onClick={() => openTimelineMetricDialog('daysRemaining')}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Days Remaining</div>
                <div className={`text-lg font-semibold ${
                  timelineMetrics.daysRemaining < 30 ? 'text-red-600' :
                  timelineMetrics.daysRemaining < 90 ? 'text-orange-600' :
                  'text-green-600'
                }`}>{timelineMetrics.daysRemaining}</div>
                <div className={`text-xs ${
                  timelineMetrics.daysRemaining < 30 ? 'text-red-600' :
                  timelineMetrics.daysRemaining < 90 ? 'text-orange-600' :
                  'text-green-600'
                }`}>{((timelineMetrics.daysRemaining / timelineMetrics.totalDurationDays) * 100).toFixed(0)}% remaining</div>
              </div>
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                timelineMetrics.daysRemaining < 30 ? 'bg-red-500' :
                timelineMetrics.daysRemaining < 90 ? 'bg-orange-500' :
                'bg-green-500'
              }`}></div>
            </div>
          </div>

          {/* Schedule Progress Card */}
          <div 
            className={`cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 p-3 rounded-lg ${
              timelineMetrics.isAheadOfSchedule ? 'border-emerald-500 bg-emerald-50' :
              Math.abs(timelineMetrics.scheduleVariance) < 5 ? 'border-blue-500 bg-blue-50' :
              'border-red-500 bg-red-50'
            }`}
            onClick={() => openTimelineMetricDialog('scheduleProgress')}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">Schedule Progress</div>
                <div className={`text-lg font-semibold ${
                  timelineMetrics.isAheadOfSchedule ? 'text-emerald-600' :
                  Math.abs(timelineMetrics.scheduleVariance) < 5 ? 'text-blue-600' :
                  'text-red-600'
                }`}>{timelineMetrics.scheduleProgress.toFixed(0)}%</div>
                <div className={`text-xs ${
                  timelineMetrics.isAheadOfSchedule ? 'text-emerald-600' :
                  Math.abs(timelineMetrics.scheduleVariance) < 5 ? 'text-blue-600' :
                  'text-red-600'
                }`}>
                  {timelineMetrics.isAheadOfSchedule ? 'ahead' : 
                   Math.abs(timelineMetrics.scheduleVariance) < 5 ? 'on track' : 'behind'}
                </div>
              </div>
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                timelineMetrics.isAheadOfSchedule ? 'bg-emerald-500' :
                Math.abs(timelineMetrics.scheduleVariance) < 5 ? 'bg-blue-500' :
                'bg-red-500'
              }`}></div>
            </div>
          </div>

          {/* SPI Card */}
          <div 
            className={`cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 p-3 rounded-lg ${
              (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 1.1 ? 'border-emerald-500 bg-emerald-50' :
              (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 0.9 ? 'border-blue-500 bg-blue-50' :
              'border-red-500 bg-red-50'
            }`}
            onClick={() => openTimelineMetricDialog('spi')}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">SPI</div>
                <div className={`text-lg font-semibold ${
                  (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 1.1 ? 'text-emerald-600' :
                  (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 0.9 ? 'text-blue-600' :
                  'text-red-600'
                }`}>
                  {earnedValueMetrics?.schedulePerformanceIndex?.toFixed(2) || '0.00'}
                </div>
                <div className={`text-xs ${
                  (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 1.1 ? 'text-emerald-600' :
                  (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 0.9 ? 'text-blue-600' :
                  'text-red-600'
                }`}>
                  {(earnedValueMetrics?.schedulePerformanceIndex || 0) >= 1.1 ? 'excellent' :
                   (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 0.9 ? 'good' : 'poor'}
                </div>
              </div>
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 1.1 ? 'bg-emerald-500' :
                (earnedValueMetrics?.schedulePerformanceIndex || 0) >= 0.9 ? 'bg-blue-500' :
                'bg-red-500'
              }`}></div>
            </div>
          </div>

          {/* CPI Card */}
          <div 
            className={`cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 p-3 rounded-lg ${
              (earnedValueMetrics?.costPerformanceIndex || 0) >= 1.1 ? 'border-teal-500 bg-teal-50' :
              (earnedValueMetrics?.costPerformanceIndex || 0) >= 0.9 ? 'border-blue-500 bg-blue-50' :
              'border-red-500 bg-red-50'
            }`}
            onClick={() => openTimelineMetricDialog('cpi')}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-muted-foreground">CPI</div>
                <div className={`text-lg font-semibold ${
                  (earnedValueMetrics?.costPerformanceIndex || 0) >= 1.1 ? 'text-teal-600' :
                  (earnedValueMetrics?.costPerformanceIndex || 0) >= 0.9 ? 'text-blue-600' :
                  'text-red-600'
                }`}>
                  {earnedValueMetrics?.costPerformanceIndex?.toFixed(2) || '0.00'}
                </div>
                <div className={`text-xs ${
                  (earnedValueMetrics?.costPerformanceIndex || 0) >= 1.1 ? 'text-teal-600' :
                  (earnedValueMetrics?.costPerformanceIndex || 0) >= 0.9 ? 'text-blue-600' :
                  'text-red-600'
                }`}>
                  {(earnedValueMetrics?.costPerformanceIndex || 0) >= 1.1 ? 'efficient' :
                   (earnedValueMetrics?.costPerformanceIndex || 0) >= 0.9 ? 'on budget' : 'over budget'}
                </div>
              </div>
              <div className={`w-3 h-3 rounded-full animate-pulse ${
                (earnedValueMetrics?.costPerformanceIndex || 0) >= 1.1 ? 'bg-teal-500' :
                (earnedValueMetrics?.costPerformanceIndex || 0) >= 0.9 ? 'bg-blue-500' :
                'bg-red-500'
              }`}></div>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Project Phases Timeline */}
      <div className="bg-card border border-border rounded-lg overflow-hidden shadow-sm">
        <div className="bg-muted border-b p-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-foreground">Project Timeline</h4>
              <p className="text-sm text-muted-foreground mt-1">Interactive timeline showing individual tasks and progress tracking</p>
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
                Project Timeline
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Interactive timeline showing individual tasks and progress tracking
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

                    {/* Tasks */}
                    <div className="space-y-4">
                      {phases.map((task, index) => {
                        const taskStart = new Date(task.startDate);
                        const taskEnd = new Date(task.endDate);
                        
                        // Calculate position relative to current viewport
                        const left = Math.max(0, ((taskStart.getTime() - timelineStart.getTime()) / timelineRange) * 100);
                        const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / timelineRange) * 100);
                        
                        // Skip tasks completely outside viewport
                        if (taskEnd < timelineStart || taskStart > timelineEnd) {
                          return null;
                        }
                        
                        const progress = getPhaseProgress(task);
                        const isSelected = selectedPhase === index;
                        
                        return (
                          <div key={index} className="border rounded-lg overflow-hidden">
                            {/* Task Header */}
                            <div 
                              className={`p-4 cursor-pointer transition-colors ${
                                isSelected ? 'bg-muted' : 'hover:bg-muted/50'
                              }`}
                              onClick={() => setSelectedPhase(isSelected ? null : index)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Badge variant={
                                    task.status === 'complete' ? 'default' : 
                                    task.status === 'active' || task.status === 'at-risk' ? 'secondary' : 'outline'
                                  }>
                                    {index + 1}
                                  </Badge>
                                  <div>
                                    <h4 className="font-semibold">{task.name}</h4>
                                    <p className="text-sm text-muted-foreground">
                                      {formatDate(task.startDate)} - {formatDate(task.endDate)}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <div className="font-semibold">{progress}%</div>
                                    <div className="text-xs text-muted-foreground">complete</div>
                                  </div>
                                  <Badge variant={
                                    task.status === 'complete' ? 'default' : 
                                    task.status === 'active' || task.status === 'at-risk' ? 'secondary' : 'outline'
                                  }>
                                    {task.status === 'complete' ? 'Complete' :
                                     task.status === 'active' || task.status === 'at-risk' ? 'Active' : 'Upcoming'}
                                  </Badge>
                                </div>
                              </div>
                              
                              {/* Timeline Bar - Enhanced Visual Design */}
                              <div className="mt-3 relative h-8 bg-gray-200 border border-gray-300 rounded-md">
                                {/* Task duration background - Full width base */}
                                <div className="absolute inset-0 bg-gray-100 rounded-md"></div>
                                
                                {/* Progress fill - Enhanced color scheme with better visibility */}
                                <div 
                                  className={`absolute h-full rounded-md transition-all duration-500 ${
                                    task.status === 'complete' ? 'bg-green-500' :
                                    task.status === 'active' || task.status === 'at-risk' ? 'bg-blue-500' : 'bg-gray-400'
                                  }`}
                                  style={{ 
                                    width: `${Math.max(progress, progress > 0 ? 8 : 0)}%`,
                                    minWidth: progress > 0 ? '20px' : '0px'
                                  }}
                                />
                                
                                {/* Progress label - Enhanced visibility */}
                                <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold">
                                  <span className={`${
                                    progress > 30 ? 'text-white drop-shadow-sm' : 'text-gray-800'
                                  }`}>
                                    {progress}%
                                  </span>
                                </div>
                                
                                {/* Status indicator - Enhanced status badge */}
                                <div 
                                  className={`absolute right-2 top-1 bottom-1 px-2 rounded-sm flex items-center text-xs font-medium ${
                                    task.status === 'complete' ? 'bg-green-100 text-green-800 border border-green-300' :
                                    task.status === 'active' || task.status === 'at-risk' ? 'bg-blue-100 text-blue-800 border border-blue-300' : 
                                    'bg-gray-100 text-gray-600 border border-gray-300'
                                  }`}
                                >
                                  {task.status === 'complete' ? 'Complete' :
                                   task.status === 'active' || task.status === 'at-risk' ? 'Active' : 'Upcoming'}
                                </div>
                              </div>
                            </div>

                            {/* Expanded Details */}
                            {isSelected && (
                              <div className="p-4 border-t bg-muted/20">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                  {/* Task Details */}
                                  <div>
                                    <h5 className="font-medium mb-2">Task Details</h5>
                                    <div className="space-y-1">
                                      <div className="flex justify-between text-sm">
                                        <span>Status:</span>
                                        <span className={`font-medium ${
                                          task.status === 'complete' ? 'text-green-600' :
                                          task.status === 'active' ? 'text-blue-600' : 
                                          task.status === 'at-risk' ? 'text-orange-600' : 'text-gray-600'
                                        }`}>
                                          {task.status === 'complete' ? 'Complete' :
                                           task.status === 'active' ? 'Active' :
                                           task.status === 'at-risk' ? 'At Risk' : 'Scheduled'}
                                        </span>
                                      </div>
                                      <div className="flex justify-between text-sm">
                                        <span>Progress:</span>
                                        <span className="font-medium text-blue-600">{progress}%</span>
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
                                          {Math.ceil((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24))} days
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Start:</span>
                                        <span className="font-medium">{formatDate(task.startDate)}</span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>End:</span>
                                        <span className="font-medium">{formatDate(task.endDate)}</span>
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
                                          progress >= 75 || task.status === 'complete' ? 'default' :
                                          progress < 50 && (task.status === 'active' || task.status === 'at-risk') ? 'destructive' : 'secondary'
                                        } className="text-xs">
                                          {progress >= 75 || task.status === 'complete' ? 'On Track' :
                                           progress < 50 && (task.status === 'active' || task.status === 'at-risk') ? 'At Risk' : 'Normal'}
                                        </Badge>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>ID:</span>
                                        <span className="font-medium">#{task.id}</span>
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
          <KeyMilestones 
            tasks={tasks} 
            project={project}
          />
        </div>
      </div>


      {/* Timeline Metric Explanation Dialog */}
      <Dialog open={selectedTimelineMetric !== null} onOpenChange={() => setSelectedTimelineMetric(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {selectedTimelineMetric === 'totalDuration' && <Calendar className="w-5 h-5 text-blue-500" />}
              {selectedTimelineMetric === 'daysElapsed' && <Clock className="w-5 h-5 text-green-500" />}
              {selectedTimelineMetric === 'daysRemaining' && <AlertTriangle className="w-5 h-5 text-orange-500" />}
              {selectedTimelineMetric === 'scheduleProgress' && <Activity className="w-5 h-5 text-purple-500" />}
              {selectedTimelineMetric === 'spi' && <TrendingUp className="w-5 h-5 text-emerald-500" />}
              {selectedTimelineMetric === 'cpi' && <DollarSign className="w-5 h-5 text-teal-500" />}
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <span>
                    {selectedTimelineMetric === 'totalDuration' && 'Total Duration'}
                    {selectedTimelineMetric === 'daysElapsed' && 'Days Elapsed'}
                    {selectedTimelineMetric === 'daysRemaining' && 'Days Remaining'}
                    {selectedTimelineMetric === 'scheduleProgress' && 'Schedule Progress'}
                    {selectedTimelineMetric === 'spi' && 'Schedule Performance Index'}
                    {selectedTimelineMetric === 'cpi' && 'Cost Performance Index'}
                  </span>
                  <span className={`text-2xl font-bold ${
                    selectedTimelineMetric === 'totalDuration' ? 'text-blue-600' :
                    selectedTimelineMetric === 'daysElapsed' ? 'text-green-600' :
                    selectedTimelineMetric === 'daysRemaining' ? 'text-orange-600' :
                    selectedTimelineMetric === 'scheduleProgress' ? 'text-purple-600' :
                    selectedTimelineMetric === 'spi' ? 'text-emerald-600' :
                    'text-teal-600'
                  }`}>
                    {selectedTimelineMetric === 'totalDuration' && `${timelineMetrics.totalDurationDays} days`}
                    {selectedTimelineMetric === 'daysElapsed' && timelineMetrics.daysElapsed}
                    {selectedTimelineMetric === 'daysRemaining' && timelineMetrics.daysRemaining}
                    {selectedTimelineMetric === 'scheduleProgress' && `${timelineMetrics.scheduleProgress.toFixed(0)}%`}
                    {selectedTimelineMetric === 'spi' && (earnedValueMetrics?.schedulePerformanceIndex?.toFixed(2) || '0.00')}
                    {selectedTimelineMetric === 'cpi' && (earnedValueMetrics?.costPerformanceIndex?.toFixed(2) || '0.00')}
                  </span>
                  <span className="text-sm font-mono bg-muted px-2 py-1 rounded">
                    {selectedTimelineMetric === 'totalDuration' && 'End - Start'}
                    {selectedTimelineMetric === 'daysElapsed' && 'Today - Start'}
                    {selectedTimelineMetric === 'daysRemaining' && 'End - Today'}
                    {selectedTimelineMetric === 'scheduleProgress' && '(Elapsed/Total) × 100'}
                    {selectedTimelineMetric === 'spi' && 'EV ÷ PV'}
                    {selectedTimelineMetric === 'cpi' && 'EV ÷ AC'}
                  </span>
                </div>
              </div>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Executive Summary */}
            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground">
                {selectedTimelineMetric === 'totalDuration' && 'The complete duration of the project from start to finish date. This represents the planned project timeline based on the original schedule.'}
                {selectedTimelineMetric === 'daysElapsed' && 'The number of calendar days that have passed since the project start date. This tracks actual time consumption regardless of work progress.'}
                {selectedTimelineMetric === 'daysRemaining' && 'The number of calendar days remaining until the planned project end date. Critical for deadline management and resource planning.'}
                {selectedTimelineMetric === 'scheduleProgress' && 'The percentage of total project timeline that has elapsed. This is time-based progress, not work completion progress.'}
                {selectedTimelineMetric === 'spi' && 'Schedule Performance Index measures schedule efficiency by comparing earned value to planned value. Values above 1.0 indicate ahead of schedule.'}
                {selectedTimelineMetric === 'cpi' && 'Cost Performance Index measures cost efficiency by comparing earned value to actual costs. Values above 1.0 indicate under budget.'}
              </p>
            </div>

            {/* Collapsible Step-by-Step Calculations */}
            <Collapsible open={showTimelineDetails} onOpenChange={setShowTimelineDetails}>
              <CollapsibleTrigger asChild>
                <Button variant="outline" className="w-full justify-between">
                  <span className="flex items-center gap-2">
                    <Calculator className="h-4 w-4" />
                    View Detailed Calculations
                  </span>
                  {showTimelineDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Card className="mt-4">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Calculator className="h-5 w-5" />
                      Step-by-Step Calculation
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                      
                      {selectedTimelineMetric === 'totalDuration' && (
                        <div className="space-y-2">
                          <div className="font-bold text-blue-600">Total Duration Calculation (Project-Based):</div>
                          <div className="pl-4 border-l-2 border-blue-600/30">
                            <div className="font-medium">Planned Project Timeline:</div>
                            <div className="text-foreground">
                              Project Start: {formatDate(project.startDate)}<br/>
                              Project End: {formatDate(project.endDate)}<br/>
                              Total Duration: {timelineMetrics.totalDurationDays} days
                            </div>
                          </div>
                          <div className="pl-4 border-l-2 border-blue-600/30 mt-2">
                            <div className="font-medium">vs Task Timeline Analysis:</div>
                            <div className="text-foreground">
                              Earliest Task Start: {formatDate(timelineMetrics.actualProjectStart.toISOString())}<br/>
                              Latest Task End: {formatDate(timelineMetrics.actualProjectEnd.toISOString())}<br/>
                              Task Span: {Math.ceil((timelineMetrics.actualProjectEnd.getTime() - timelineMetrics.actualProjectStart.getTime()) / (1000 * 60 * 60 * 24))} days
                            </div>
                          </div>
                          <div className="border-t pt-2 mt-2">
                            <div className="font-bold text-blue-600">
                              Project Duration = Project End - Project Start = {timelineMetrics.totalDurationDays} days
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 space-y-1">
                              <div>📅 Approximately {Math.ceil(timelineMetrics.totalDurationDays / 30)} months</div>
                              <div>⏱️ Working days (assuming 5-day week): ~{Math.ceil(timelineMetrics.totalDurationDays * 5/7)} days</div>
                              <div>📊 Based on planned project timeline</div>
                              <div>📈 Task variance: {Math.ceil((timelineMetrics.actualProjectEnd.getTime() - timelineMetrics.actualProjectStart.getTime()) / (1000 * 60 * 60 * 24)) - timelineMetrics.totalDurationDays} days vs plan</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedTimelineMetric === 'daysElapsed' && (
                        <div className="space-y-2">
                          <div className="font-bold text-green-600">Days Elapsed Calculation (Project Timeline):</div>
                          <div className="pl-4 border-l-2 border-green-600/30">
                            <div className="font-medium">Planned Timeline Tracking:</div>
                            <div className="text-foreground">
                              Project Start Date: {formatDate(project.startDate)}<br/>
                              Today: {formatDate(new Date().toISOString())}<br/>
                              Days Elapsed: {timelineMetrics.daysElapsed} days
                            </div>
                          </div>
                          <div className="pl-4 border-l-2 border-green-600/30 mt-2">
                            <div className="font-medium">vs Task Timeline Analysis:</div>
                            <div className="text-foreground">
                              Earliest Task Start: {formatDate(timelineMetrics.actualProjectStart.toISOString())}<br/>
                              Task Start Variance: {Math.ceil((timelineMetrics.actualProjectStart.getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))} days vs plan<br/>
                              Task Elapsed: {Math.max(0, Math.ceil((new Date().getTime() - timelineMetrics.actualProjectStart.getTime()) / (1000 * 60 * 60 * 24)))} days
                            </div>
                          </div>
                          <div className="pl-4 border-l-2 border-green-600/30 mt-2">
                            <div className="font-medium">Work Progress Tracking:</div>
                            <div className="text-foreground">
                              Tasks Completed: {tasks.filter(t => t.status === 'complete').length} of {tasks.length}<br/>
                              Average Progress: {timelineMetrics.avgWeightedProgress.toFixed(1)}%<br/>
                              Work vs Time: {timelineMetrics.isAheadOfSchedule ? 'Ahead' : 'Behind'} schedule
                            </div>
                          </div>
                          <div className="border-t pt-2 mt-2">
                            <div className="font-bold text-green-600">
                              Elapsed = Today - Project Start = {timelineMetrics.daysElapsed} days
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 space-y-1">
                              <div>📈 Timeline Progress: {timelineMetrics.scheduleProgress.toFixed(1)}% of project duration</div>
                              <div>⏰ Time consumption rate: {(timelineMetrics.daysElapsed / timelineMetrics.totalDurationDays * 100).toFixed(1)}% of total duration</div>
                              <div>📅 Actual working days: ~{Math.ceil(timelineMetrics.daysElapsed * 5/7)} days</div>
                              <div>🎯 Work efficiency: {timelineMetrics.scheduleVariance > 0 ? '+' : ''}{timelineMetrics.scheduleVariance.toFixed(1)}% vs timeline</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedTimelineMetric === 'daysRemaining' && (
                        <div className="space-y-2">
                          <div className="font-bold text-orange-600">Days Remaining Calculation (Project Deadline):</div>
                          <div className="pl-4 border-l-2 border-orange-600/30">
                            <div className="font-medium">Planned Timeline Remaining:</div>
                            <div className="text-foreground">
                              Today: {formatDate(new Date().toISOString())}<br/>
                              Project End Date: {formatDate(project.endDate)}<br/>
                              Days Remaining: {timelineMetrics.daysRemaining} days
                            </div>
                          </div>
                          <div className="pl-4 border-l-2 border-orange-600/30 mt-2">
                            <div className="font-medium">vs Task Timeline Analysis:</div>
                            <div className="text-foreground">
                              Latest Task End: {formatDate(timelineMetrics.actualProjectEnd.toISOString())}<br/>
                              Task Extension: {Math.ceil((timelineMetrics.actualProjectEnd.getTime() - new Date(project.endDate).getTime()) / (1000 * 60 * 60 * 24))} days beyond plan<br/>
                              Task Remaining: {Math.max(0, Math.ceil((timelineMetrics.actualProjectEnd.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))} days
                            </div>
                          </div>
                          <div className="pl-4 border-l-2 border-orange-600/30 mt-2">
                            <div className="font-medium">Remaining Work Analysis:</div>
                            <div className="text-foreground">
                              Incomplete Tasks: {tasks.filter(t => t.status !== 'complete').length} of {tasks.length}<br/>
                              At-Risk Tasks: {tasks.filter(t => t.status === 'at-risk').length}<br/>
                              Remaining Work: {(100 - timelineMetrics.avgWeightedProgress).toFixed(1)}%
                            </div>
                          </div>
                          <div className="border-t pt-2 mt-2">
                            <div className="font-bold text-orange-600">
                              Remaining = Project End - Today = {timelineMetrics.daysRemaining} days
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 space-y-1">
                              <div>⏳ Time buffer: {((timelineMetrics.daysRemaining / timelineMetrics.totalDurationDays) * 100).toFixed(0)}% of total duration</div>
                              <div>📊 Remaining working days: ~{Math.ceil(timelineMetrics.daysRemaining * 5/7)} days</div>
                              <div>🎯 Deadline pressure: {timelineMetrics.daysRemaining < 30 ? 'HIGH' : timelineMetrics.daysRemaining < 90 ? 'MEDIUM' : 'LOW'}</div>
                              <div>⚡ Work pace needed: {timelineMetrics.daysRemaining > 0 ? ((100 - timelineMetrics.avgWeightedProgress) / timelineMetrics.daysRemaining).toFixed(1) : 'URGENT'}% per day</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedTimelineMetric === 'scheduleProgress' && (
                        <div className="space-y-2">
                          <div className="font-bold text-purple-600">Schedule Progress Analysis (Multi-Dimensional):</div>
                          <div className="pl-4 border-l-2 border-purple-600/30">
                            <div className="font-medium">Time-Based Progress:</div>
                            <div className="text-foreground">
                              Days Elapsed: {timelineMetrics.daysElapsed}<br/>
                              Total Duration: {timelineMetrics.totalDurationDays}<br/>
                              Time Progress: ({timelineMetrics.daysElapsed} ÷ {timelineMetrics.totalDurationDays}) × 100 = {timelineMetrics.scheduleProgress.toFixed(1)}%
                            </div>
                          </div>
                          <div className="pl-4 border-l-2 border-purple-600/30 mt-2">
                            <div className="font-medium">Work-Based Progress:</div>
                            <div className="text-foreground">
                              Completed Tasks: {tasks.filter(t => t.status === 'complete').length} of {tasks.length}<br/>
                              Weighted Progress: {timelineMetrics.avgWeightedProgress.toFixed(1)}%<br/>
                              Work Progress: ({tasks.filter(t => t.status === 'complete').length} ÷ {tasks.length}) × 100 = {timelineMetrics.workProgress.toFixed(1)}%
                            </div>
                          </div>
                          <div className="border-t pt-2 mt-2">
                            <div className="font-bold text-purple-600">
                              Schedule Performance = {timelineMetrics.scheduleProgress.toFixed(1)}% (Time) vs {timelineMetrics.avgWeightedProgress.toFixed(1)}% (Work)
                            </div>
                            <div className={`font-mono bg-background p-2 rounded mt-2 ${
                              timelineMetrics.isAheadOfSchedule ? 'text-emerald-600' : 'text-red-600'
                            }`}>
                              Variance: {timelineMetrics.scheduleVariance > 0 ? '+' : ''}{timelineMetrics.scheduleVariance.toFixed(1)}% ({timelineMetrics.isAheadOfSchedule ? 'Ahead' : 'Behind'} Schedule)
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 space-y-1">
                              <div>📅 Time progress: {timelineMetrics.scheduleProgress.toFixed(0)}% of project timeline elapsed</div>
                              <div>⚖️ Work efficiency: {timelineMetrics.isAheadOfSchedule ? '🟢 Ahead' : '🔴 Behind'} schedule expectations</div>
                              <div>🎯 Target: Maintain work progress {timelineMetrics.isAheadOfSchedule ? 'above' : 'at'} time progress</div>
                              <div>📈 Trend: {timelineMetrics.scheduleVariance > 5 ? 'Excellent pace' : timelineMetrics.scheduleVariance > -5 ? 'On track' : 'Needs acceleration'}</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedTimelineMetric === 'spi' && (
                        <div className="space-y-2">
                          <div className="font-bold text-emerald-600">Schedule Performance Index (SPI) Calculation:</div>
                          <div className="pl-4 border-l-2 border-emerald-600/30">
                            <div className="font-medium">Earned Value Components:</div>
                            <div className="text-foreground">
                              Earned Value (EV): {formatCurrency(earnedValueMetrics?.earnedValue || 0)}<br/>
                              Planned Value (PV): {formatCurrency(earnedValueMetrics?.plannedValue || 0)}<br/>
                              SPI Formula: EV ÷ PV
                            </div>
                          </div>
                          <div className="border-t pt-2 mt-2">
                            <div className="font-bold text-emerald-600">
                              SPI = {formatCurrency(earnedValueMetrics?.earnedValue || 0)} ÷ {formatCurrency(earnedValueMetrics?.plannedValue || 0)} = {earnedValueMetrics?.schedulePerformanceIndex?.toFixed(3) || '0.000'}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 space-y-1">
                              <div>🎯 SPI &gt; 1.0 = Ahead of schedule</div>
                              <div>⚖️ SPI = 1.0 = On schedule</div>
                              <div>⚠️ SPI &lt; 1.0 = Behind schedule</div>
                              <div>📊 Current status: {(earnedValueMetrics?.schedulePerformanceIndex || 0) >= 1 ? '✅ On track' : '🔴 Behind schedule'}</div>
                            </div>
                          </div>
                        </div>
                      )}

                      {selectedTimelineMetric === 'cpi' && (
                        <div className="space-y-2">
                          <div className="font-bold text-teal-600">Cost Performance Index (CPI) Calculation:</div>
                          <div className="pl-4 border-l-2 border-teal-600/30">
                            <div className="font-medium">Cost Components:</div>
                            <div className="text-foreground">
                              Earned Value (EV): {formatCurrency(earnedValueMetrics?.earnedValue || 0)}<br/>
                              Actual Cost (AC): {formatCurrency(earnedValueMetrics?.actualCost || 0)}<br/>
                              CPI Formula: EV ÷ AC
                            </div>
                          </div>
                          <div className="border-t pt-2 mt-2">
                            <div className="font-bold text-teal-600">
                              CPI = {formatCurrency(earnedValueMetrics?.earnedValue || 0)} ÷ {formatCurrency(earnedValueMetrics?.actualCost || 0)} = {earnedValueMetrics?.costPerformanceIndex?.toFixed(3) || '0.000'}
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 space-y-1">
                              <div>💰 CPI &gt; 1.0 = Under budget (efficient)</div>
                              <div>⚖️ CPI = 1.0 = On budget</div>
                              <div>⚠️ CPI &lt; 1.0 = Over budget (inefficient)</div>
                              <div>📊 Current status: {(earnedValueMetrics?.costPerformanceIndex || 0) >= 1 ? '✅ Cost efficient' : '🔴 Over budget'}</div>
                            </div>
                          </div>
                        </div>
                      )}
                      
                    </div>
                  </CardContent>
                </Card>
              </CollapsibleContent>
            </Collapsible>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Enhanced Editable Grid View (Spreadsheet-like)
const GridView: React.FC<ViewProps> = ({ tasks, project, updateTask, headerless = false }) => {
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
      {!headerless && (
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
      )}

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
              <tr style={{ height: '48px' }}>
                <th className="w-12 py-3 px-4 sticky left-0 bg-muted z-10" style={{ height: '48px', verticalAlign: 'middle' }}>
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
                    className={`text-left py-3 px-4 font-semibold border-r border-border cursor-pointer hover:bg-accent transition-colors ${
                      index === 0 ? 'sticky left-12 bg-muted z-10' : ''
                    }`}
                    style={{ height: '48px', verticalAlign: 'middle' }}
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
                        style={{ height: '60px' }}
                      >
                        <td className="py-3 px-4 sticky left-0 bg-card z-10" style={{ height: '60px', verticalAlign: 'middle' }}>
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
                            className={`border-r py-3 px-4 ${
                              index === 0 ? 'sticky left-12 bg-card z-10' : ''
                            } ${editingCell?.taskId === task.id && editingCell?.field === column.key ? 'ring-2 ring-primary/30' : ''}`}
                            style={{ height: '60px', verticalAlign: 'middle' }}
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
// Split View Component - Grid + Gantt Combined
// ============================================================================

const SplitView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, updateTask }) => {
  // Split view state
  const [gridCollapsed, setGridCollapsed] = useState(false);
  const [highlightedTaskId, setHighlightedTaskId] = useState<number | null>(null);
  const [syncScroll, setSyncScroll] = useState(true);
  
  // Refs for synchronized scrolling
  const gridScrollRef = useRef<HTMLDivElement>(null);
  const ganttScrollRef = useRef<HTMLDivElement>(null);
  const isScrollingSyncRef = useRef(false);

  // Synchronized scroll handler
  const handleGridScroll = useCallback(() => {
    if (!syncScroll || isScrollingSyncRef.current) return;
    
    const gridElement = gridScrollRef.current;
    const ganttElement = ganttScrollRef.current;
    
    if (gridElement && ganttElement) {
      isScrollingSyncRef.current = true;
      ganttElement.scrollTop = gridElement.scrollTop;
      setTimeout(() => {
        isScrollingSyncRef.current = false;
      }, 50);
    }
  }, [syncScroll]);

  const handleGanttScroll = useCallback(() => {
    if (!syncScroll || isScrollingSyncRef.current) return;
    
    const gridElement = gridScrollRef.current;
    const ganttElement = ganttScrollRef.current;
    
    if (gridElement && ganttElement) {
      isScrollingSyncRef.current = true;
      gridElement.scrollTop = ganttElement.scrollTop;
      setTimeout(() => {
        isScrollingSyncRef.current = false;
      }, 50);
    }
  }, [syncScroll]);

  // Task row highlight handlers
  const handleTaskHover = useCallback((taskId: number | null) => {
    setHighlightedTaskId(taskId);
  }, []);

  // Scroll to specific task
  const scrollToTask = useCallback((taskId: number) => {
    const taskElement = document.querySelector(`[data-task-id="${taskId}"]`);
    if (taskElement) {
      taskElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  // Enhanced task calculations for split view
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
      
      return {
        ...task,
        duration,
        daysRemaining,
        budgetVariance,
        estimatedCost,
        actualCost
      };
    });
  }, [tasks]);

  // Analytics for split view header
  const analytics = useMemo(() => {
    const totalTasks = enhancedTasks.length;
    const completedTasks = enhancedTasks.filter(t => t.status === 'complete').length;
    const overdueTasks = enhancedTasks.filter(t => t.daysRemaining < 0 && t.status !== 'complete').length;
    const upcomingTasks = enhancedTasks.filter(t => t.status === 'scheduled').length;
    
    const totalEstimated = enhancedTasks.reduce((sum, t) => sum + t.estimatedCost, 0);
    const totalActual = enhancedTasks.reduce((sum, t) => sum + t.actualCost, 0);
    const avgProgress = enhancedTasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / totalTasks;
    const budgetVariance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;

    return {
      totalTasks,
      completedTasks,
      overdueTasks,
      upcomingTasks,
      totalEstimated,
      totalActual,
      avgProgress,
      budgetVariance
    };
  }, [enhancedTasks]);

  // Split view filtering state
  const [splitFilters, setSplitFilters] = useState<{[key: string]: string}>({});
  const [splitSearchTerm, setSplitSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Apply quick filter functionality for split view
  const applyQuickFilter = (filterType: string) => {
    if (filterType === 'all') {
      setActiveFilters([]);
      setSplitFilters({});
    } else {
      setActiveFilters([filterType]);
      setSplitFilters({ status: filterType });
    }
  };

  // Apply filters for split view
  const filteredSplitTasks = useMemo(() => {
    return enhancedTasks.filter(task => {
      if (splitSearchTerm && !task.name.toLowerCase().includes(splitSearchTerm.toLowerCase())) {
        return false;
      }
      
      if (splitFilters.status && task.status !== splitFilters.status) return false;
      if (splitFilters.risk && task.status !== 'at-risk') return false;
      if (splitFilters.overdue && task.daysRemaining >= 0) return false;
      if (splitFilters.active && task.status !== 'active') return false;
      if (splitFilters.completed && task.status !== 'complete') return false;
      
      return true;
    });
  }, [enhancedTasks, splitSearchTerm, splitFilters]);

  // Split View Header Component
  const SplitViewHeader = () => (
    <div className="bg-card border-b p-4 space-y-4">
      {/* Title and Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Advanced Task Grid</h3>
          <p className="text-sm text-muted-foreground">Full-featured project management with filtering, bulk operations, and real-time analytics</p>
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setGridCollapsed(!gridCollapsed)}
            className="flex items-center space-x-1"
          >
            {gridCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            <span>{gridCollapsed ? 'Show Grid' : 'Hide Grid'}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSyncScroll(!syncScroll)}
            className={`text-xs ${syncScroll ? 'text-primary' : 'text-muted-foreground'}`}
          >
            Sync Scroll
          </Button>
          <Button variant="outline" size="sm" className="text-xs">
            <Download className="w-3 h-3 mr-1" />
            Export
          </Button>
          <Button variant="outline" size="sm" className="text-xs">
            <Settings className="w-3 h-3 mr-1" />
            Columns
          </Button>
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{analytics.totalTasks}</div>
          <div className="text-xs text-muted-foreground">Total Tasks</div>
        </div>
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{analytics.completedTasks}</div>
          <div className="text-xs text-muted-foreground">Completed</div>
        </div>
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{analytics.overdueTasks}</div>
          <div className="text-xs text-muted-foreground">Overdue</div>
        </div>
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{analytics.upcomingTasks}</div>
          <div className="text-xs text-muted-foreground">Upcoming</div>
        </div>
      </div>

      {/* Budget Analytics */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{formatCurrency(analytics.totalEstimated)}</div>
          <div className="text-xs text-muted-foreground">Est. Budget</div>
        </div>
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{formatCurrency(analytics.totalActual)}</div>
          <div className="text-xs text-muted-foreground">Actual Cost</div>
        </div>
        <div className="bg-muted p-3 rounded-lg">
          <div className="text-lg font-semibold">{analytics.avgProgress.toFixed(0)}%</div>
          <div className="text-xs text-muted-foreground">Avg Progress</div>
        </div>
        <div className="bg-muted p-3 rounded-lg">
          <div className={`text-lg font-semibold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
            {analytics.budgetVariance > 0 ? '+' : ''}{analytics.budgetVariance.toFixed(1)}%
          </div>
          <div className="text-xs text-muted-foreground">Budget Var</div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="flex items-center justify-between space-x-4">
        <div className="flex items-center space-x-2">
          <Button
            variant={!activeFilters.length ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveFilters([])}
            className="text-xs"
          >
            All Tasks
          </Button>
          <Button
            variant={activeFilters.includes('at-risk') ? "default" : "outline"}
            size="sm"
            onClick={() => applyQuickFilter('at-risk')}
            className="text-xs"
          >
            <AlertCircle className="w-3 h-3 mr-1" />
            At Risk
          </Button>
          <Button
            variant={activeFilters.includes('overdue') ? "default" : "outline"}
            size="sm"
            onClick={() => applyQuickFilter('overdue')}
            className="text-xs"
          >
            <Clock className="w-3 h-3 mr-1" />
            Overdue
          </Button>
          <Button
            variant={activeFilters.includes('active') ? "default" : "outline"}
            size="sm"
            onClick={() => applyQuickFilter('active')}
            className="text-xs"
          >
            <Activity className="w-3 h-3 mr-1" />
            Active
          </Button>
          <Button
            variant={activeFilters.includes('completed') ? "default" : "outline"}
            size="sm"
            onClick={() => applyQuickFilter('completed')}
            className="text-xs"
          >
            <CheckSquare className="w-3 h-3 mr-1" />
            Completed
          </Button>
        </div>
        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-3 h-3 absolute left-2 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-7 pr-3 py-1 text-xs border rounded-md bg-background"
            />
          </div>
        </div>
      </div>
    </div>
  );

  // Split Grid View Component with editing functionality
  const SplitGridView = () => {
    const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
    const [editValue, setEditValue] = useState<string>('');

    const handleCellEdit = async (taskId: number, field: string, value: string) => {
      try {
        const updateData: any = {};
        
        // Convert value based on field type
        if (field === 'progressPercent') {
          updateData[field] = Math.max(0, Math.min(100, parseFloat(value) || 0));
        } else if (field === 'estimatedCost' || field === 'actualCost') {
          updateData[field] = parseFloat(value.replace(/[^\d.]/g, '')) || 0;
        } else {
          updateData[field] = value;
        }

        if (updateTask) {
          await updateTask(taskId, updateData);
        }
        setEditingCell(null);
      } catch (error) {
        console.error('Failed to update task:', error);
      }
    };

    const handleCellClick = (taskId: number, field: string, currentValue: any) => {
      if (['name', 'progressPercent', 'estimatedCost', 'actualCost'].includes(field)) {
        setEditingCell({ taskId, field });
        setEditValue(currentValue?.toString() || '');
      }
    };

    const handleKeyPress = (e: React.KeyboardEvent, taskId: number, field: string) => {
      if (e.key === 'Enter') {
        handleCellEdit(taskId, field, editValue);
      } else if (e.key === 'Escape') {
        setEditingCell(null);
      }
    };

    return (
      <div className="h-full flex flex-col bg-card">
        {/* Grid Content */}
        <div 
          ref={gridScrollRef}
          onScroll={handleGridScroll}
          className="flex-1 overflow-auto"
        >
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted border-b z-10">
              <tr>
                <th className="text-left py-3 px-4 font-medium">Task Name</th>
                <th className="text-left py-3 px-4 font-medium">Start Date</th>
                <th className="text-left py-3 px-4 font-medium">Duration</th>
                <th className="text-left py-3 px-4 font-medium">Progress</th>
                <th className="text-left py-3 px-4 font-medium">Status</th>
                <th className="text-left py-3 px-4 font-medium">Est. Cost</th>
                <th className="text-left py-3 px-4 font-medium">Actual Cost</th>
              </tr>
            </thead>
            <tbody>
              {filteredSplitTasks.map((task) => (
                <tr 
                  key={task.id}
                  data-task-id={task.id}
                  className={`border-b hover:bg-muted/50 cursor-pointer transition-colors ${
                    highlightedTaskId === task.id ? 'bg-primary/10 ring-2 ring-primary/20' : ''
                  }`}
                  onMouseEnter={() => handleTaskHover(task.id)}
                  onMouseLeave={() => handleTaskHover(null)}
                  onClick={() => scrollToTask(task.id)}
                >
                  <td 
                    className="py-3 px-4 font-medium cursor-text"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(task.id, 'name', task.name);
                    }}
                  >
                    {editingCell?.taskId === task.id && editingCell?.field === 'name' ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => handleCellEdit(task.id, 'name', editValue)}
                        onKeyDown={(e) => handleKeyPress(e, task.id, 'name')}
                        className="w-full border-0 bg-transparent focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      task.name
                    )}
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">{formatDate(task.startDate)}</td>
                  <td className="py-3 px-4 text-muted-foreground">{task.duration} days</td>
                  <td 
                    className="py-3 px-4 cursor-text"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(task.id, 'progressPercent', task.progressPercent);
                    }}
                  >
                    {editingCell?.taskId === task.id && editingCell?.field === 'progressPercent' ? (
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => handleCellEdit(task.id, 'progressPercent', editValue)}
                        onKeyDown={(e) => handleKeyPress(e, task.id, 'progressPercent')}
                        className="w-16 border-0 bg-transparent focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <div className="flex items-center space-x-2">
                        <div className="w-16 h-2 bg-muted rounded">
                          <div 
                            className="h-full bg-primary rounded"
                            style={{ width: `${task.progressPercent || 0}%` }}
                          />
                        </div>
                        <span className="text-xs">{task.progressPercent || 0}%</span>
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant={
                      task.status === 'complete' ? 'default' :
                      task.status === 'active' ? 'secondary' :
                      task.status === 'at-risk' ? 'destructive' :
                      'outline'
                    } className="text-xs">
                      {task.status}
                    </Badge>
                  </td>
                  <td 
                    className="py-3 px-4 text-muted-foreground cursor-text"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(task.id, 'estimatedCost', task.estimatedCost);
                    }}
                  >
                    {editingCell?.taskId === task.id && editingCell?.field === 'estimatedCost' ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => handleCellEdit(task.id, 'estimatedCost', editValue)}
                        onKeyDown={(e) => handleKeyPress(e, task.id, 'estimatedCost')}
                        className="w-24 border-0 bg-transparent focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      formatCurrency(task.estimatedCost)
                    )}
                  </td>
                  <td 
                    className="py-3 px-4 text-muted-foreground cursor-text"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(task.id, 'actualCost', task.actualCost);
                    }}
                  >
                    {editingCell?.taskId === task.id && editingCell?.field === 'actualCost' ? (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => handleCellEdit(task.id, 'actualCost', editValue)}
                        onKeyDown={(e) => handleKeyPress(e, task.id, 'actualCost')}
                        className="w-24 border-0 bg-transparent focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      formatCurrency(task.actualCost)
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Split Gantt View Component
  const SplitGanttView = () => {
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
        case 'complete': return 'bg-green-500';
        case 'active': return 'bg-blue-500';
        case 'at-risk': return 'bg-red-500';
        case 'scheduled': return 'bg-gray-400';
        default: return 'bg-gray-300';
      }
    };

    return (
      <div className="h-full flex flex-col">
        {/* Timeline Header */}
        <div className="bg-muted border-b">
          <div className="h-12 relative">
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
                className="absolute top-0 h-full w-0.5 bg-red-500 z-10"
                style={{ left: `${todayPosition}%` }}
              >
                <div className="absolute -top-1 text-xs font-semibold text-red-500 whitespace-nowrap transform -translate-x-1/2">
                  Today
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Gantt Chart Content */}
        <div 
          ref={ganttScrollRef}
          onScroll={handleGanttScroll}
          className="flex-1 overflow-auto bg-card"
        >
          {filteredSplitTasks.map((task) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const startPosition = ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100;
            const taskWidth = ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100;

            return (
              <div 
                key={task.id}
                data-task-id={task.id}
                className={`relative h-12 border-b hover:bg-muted/50 transition-colors ${
                  highlightedTaskId === task.id ? 'bg-primary/10 ring-2 ring-primary/20' : ''
                }`}
                onMouseEnter={() => handleTaskHover(task.id)}
                onMouseLeave={() => handleTaskHover(null)}
                onClick={() => scrollToTask(task.id)}
              >
                <div 
                  className={`absolute top-2 h-8 rounded ${getTaskColor(task.status)} shadow-sm cursor-pointer transition-all hover:shadow-md`}
                  style={{ 
                    left: `${Math.max(0, startPosition)}%`, 
                    width: `${Math.min(100 - Math.max(0, startPosition), taskWidth)}%`,
                    minWidth: '2px'
                  }}
                >
                  <div 
                    className="h-full bg-gradient-to-r from-white/20 to-transparent rounded"
                    style={{ width: `${task.progressPercent || 0}%` }}
                  />
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className="text-xs font-medium text-white truncate">
                      {task.progressPercent || 0}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full">
      {/* Split View Header - Analytics and Controls */}
      <SplitViewHeader />

      {/* Split Panel Layout */}
      <div className="h-[calc(100vh-400px)]">
        <PanelGroup direction="horizontal" className="h-full">
          {/* Grid Panel */}
          {!gridCollapsed && (
            <>
              <Panel defaultSize={40} minSize={25} maxSize={60}>
                <SplitGridView />
              </Panel>
              <PanelResizeHandle className="w-2 bg-border hover:bg-primary/20 transition-colors" />
            </>
          )}
          
          {/* Gantt Panel */}
          <Panel>
            <SplitGanttView />
          </Panel>
        </PanelGroup>
      </div>
    </div>
  );
};

// ============================================================================
// Split 2 View - Simple combination of existing Grid and Gantt with unified headers
// ============================================================================

const Split2View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, updateTask }) => {
  // States for split view controls
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [syncScroll, setSyncScroll] = useState(true);
  const [showGridPanel, setShowGridPanel] = useState(true);
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showColumnSettings, setShowColumnSettings] = useState(false);

  // Hooks
  const { toast } = useToast();

  // Export functionality
  const exportToCSV = () => {
    const headers = ['Task Name', 'Start Date', 'End Date', 'Progress %', 'Status', 'Est. Cost', 'Actual Cost'];
    const csvData = tasks.map(task => [
      task.name,
      formatDate(task.startDate),
      formatDate(task.endDate),
      task.progressPercent,
      task.status,
      task.estimatedCost,
      task.actualCost
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}_tasks.csv`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast({
      title: "Export Complete",
      description: "Task data exported to CSV successfully"
    });
  };

  // Enhanced task data (simplified from GridView)
  const enhancedTasks = useMemo(() => {
    return tasks.map(task => {
      const estimatedCost = parseFloat(task.estimatedCost) || 0;
      const actualCost = parseFloat(task.actualCost) || 0;
      const budgetVariance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost) * 100 : 0;
      return { ...task, budgetVariance };
    });
  }, [tasks]);

  // Analytics calculations (simplified from GridView)
  const analytics = useMemo(() => {
    const totalTasks = enhancedTasks.length;
    const completedTasks = enhancedTasks.filter(t => t.status === 'complete').length;
    const atRiskTasks = enhancedTasks.filter(t => t.status === 'at-risk').length;
    const overdueTasks = enhancedTasks.filter(t => new Date(t.endDate) < new Date() && t.status !== 'complete').length;
    const totalEstimated = enhancedTasks.reduce((sum, t) => sum + (parseFloat(t.estimatedCost) || 0), 0);
    const totalActual = enhancedTasks.reduce((sum, t) => sum + (parseFloat(t.actualCost) || 0), 0);
    const avgProgress = enhancedTasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / Math.max(totalTasks, 1);
    const budgetVariance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;

    return {
      totalTasks, completedTasks, atRiskTasks, overdueTasks,
      totalEstimated, totalActual, avgProgress, budgetVariance,
      totalBudget: formatCurrency(totalEstimated)
    };
  }, [enhancedTasks]);

  // Project duration calculation for Gantt header
  const projectRange = new Date(project.endDate).getTime() - new Date(project.startDate).getTime();
  const projectDuration = Math.ceil(projectRange / (1000 * 60 * 60 * 24));

  // Quick filter handler
  const applyQuickFilter = (filterType: string) => {
    if (filterType === 'all') {
      setActiveFilters([]);
    } else {
      setActiveFilters([filterType]);
    }
    toast({
      title: "Filter Applied",
      description: `Showing ${filterType === 'all' ? 'all' : filterType} tasks`
    });
  };

  // Apply search and filter to tasks for both panels
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      // Search filter
      if (searchTerm && !task.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      
      // Quick filters
      if (activeFilters.includes('at-risk') && task.status !== 'at-risk') return false;
      if (activeFilters.includes('overdue') && new Date(task.endDate) >= new Date()) return false;
      if (activeFilters.includes('active') && task.status !== 'active') return false;
      if (activeFilters.includes('completed') && task.status !== 'complete') return false;
      
      // Date range filter
      if (dateRangeFilter.start && new Date(task.startDate) < new Date(dateRangeFilter.start)) return false;
      if (dateRangeFilter.end && new Date(task.endDate) > new Date(dateRangeFilter.end)) return false;
      
      return true;
    });
  }, [tasks, searchTerm, activeFilters, dateRangeFilter]);

  // Grid without header component for Split view - call GridView directly without its header
  const GridViewContent: React.FC = () => (
    <div className="h-full">
      <GridView 
        tasks={filteredTasks} 
        project={project} 
        earnedValueMetrics={earnedValueMetrics} 
        updateTask={updateTask}
        headerless={true} 
      />
    </div>
  );

  // Gantt without header component  
  const GanttViewContent: React.FC = () => (
    <div className="h-full">
      <GanttView 
        tasks={filteredTasks} 
        project={project} 
        earnedValueMetrics={earnedValueMetrics} 
        updateTask={updateTask}
        headerless={true}
      />
    </div>
  );

  return (
    <div className="h-full space-y-4">
      {/* Complete Grid Header Above Split Panels */}
      <div className="bg-card p-4 rounded-lg border border-border shadow-sm">
        {/* Title and Action Buttons */}
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-lg font-semibold mb-1">Advanced Task Grid</h3>
            <p className="text-sm text-muted-foreground">Full-featured project management with filtering, bulk operations, and real-time analytics</p>
          </div>
          <div className="flex items-center space-x-2">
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
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Task Name</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Start Date</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>End Date</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Duration (Days)</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Progress %</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Status</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Est. Cost</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Actual Cost</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Days Left</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Budget Var %</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Schedule Var</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-border bg-background checked:bg-primary checked:border-primary" />
                      <span>Risk Level</span>
                    </label>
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
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-9 gap-3 mb-4">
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
              setActiveFilters([]);
              setDateRangeFilter({start: '', end: ''});
            }}
          >
            Clear All
          </Button>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-muted-foreground">Sync Scroll</span>
            <Button
              size="sm"
              variant={syncScroll ? "default" : "outline"}
              onClick={() => setSyncScroll(!syncScroll)}
              className="text-xs h-7 px-2"
            >
              {syncScroll ? "On" : "Off"}
            </Button>
            <Button
              size="sm"
              variant={showGridPanel ? "default" : "outline"}
              onClick={() => setShowGridPanel(!showGridPanel)}
              className="text-xs h-7 px-2"
            >
              {showGridPanel ? <ChevronLeft className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              Grid
            </Button>
          </div>
        </div>
      </div>

      {/* Split Panel Layout */}
      <div className="h-[calc(100vh-360px)]">
        <PanelGroup direction="horizontal" className="h-full">
          {showGridPanel && (
            <>
              <Panel defaultSize={50} minSize={30}>
                <div className="h-full border-r border-border">
                  <GridViewContent />
                </div>
              </Panel>
              <PanelResizeHandle className="w-2 bg-border hover:bg-primary/20 transition-colors" />
            </>
          )}
          <Panel defaultSize={showGridPanel ? 50 : 100} minSize={30}>
            <div className="h-full">
              <GanttViewContent />
            </div>
          </Panel>
        </PanelGroup>
      </div>
    </div>
  );
};

// ============================================================================
// Split 3 View - Enhanced Split View with Advanced Collapse/Expand Features
// ============================================================================

const Split3View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, updateTask }) => {
  // States for split view controls
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [syncScroll, setSyncScroll] = useState(true);
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  
  // Grid editing state
  const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set([
    'name', 'startDate', 'endDate', 'duration', 'progressPercent', 'status', 'estimatedCost', 'actualCost'
  ]));
  
  // Enhanced panel state management with local storage
  const [gridPanelSize, setGridPanelSize] = useState(() => {
    const saved = localStorage.getItem('split3-grid-size');
    return saved ? parseInt(saved) : 50;
  });
  const [ganttPanelSize, setGanttPanelSize] = useState(() => {
    const saved = localStorage.getItem('split3-gantt-size');
    return saved ? parseInt(saved) : 50;
  });
  const [isGridCollapsed, setIsGridCollapsed] = useState(() => {
    const saved = localStorage.getItem('split3-grid-collapsed');
    return saved === 'true';
  });
  const [isGanttCollapsed, setIsGanttCollapsed] = useState(() => {
    const saved = localStorage.getItem('split3-gantt-collapsed');
    return saved === 'true';
  });
  const [isAnimating, setIsAnimating] = useState(false);

  // Hooks
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Available columns configuration (matching GridView)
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

  // Column visibility management
  const toggleColumnVisibility = (columnKey: string) => {
    // Prevent hiding the name column as it's essential for grid structure
    if (columnKey === 'name') return;
    
    const newVisibleColumns = new Set(visibleColumns);
    if (newVisibleColumns.has(columnKey)) {
      newVisibleColumns.delete(columnKey);
    } else {
      newVisibleColumns.add(columnKey);
    }
    setVisibleColumns(newVisibleColumns);
  };

  // Enhanced task calculations (matching GridView)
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

  // Cell editing handlers
  const handleCellEdit = async (taskId: number, field: string, value: string) => {
    try {
      const updateData: any = {};
      
      // Convert value based on field type
      if (field === 'progressPercent') {
        updateData[field] = Math.max(0, Math.min(100, parseFloat(value) || 0));
      } else if (field === 'startDate' || field === 'endDate') {
        updateData[field] = new Date(value).toISOString();
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        updateData[field] = parseFloat(value.replace(/[^\d.]/g, '')) || 0;
      } else {
        updateData[field] = value;
      }

      if (updateTask) {
        await updateTask(taskId, updateData);
        
        // Invalidate queries to refresh data
        await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
        await queryClient.invalidateQueries({ queryKey: ['/api/projects', project.id, 'dashboard'] });
        
        toast({
          title: "Task Updated",
          description: `${field.charAt(0).toUpperCase() + field.slice(1)} updated successfully`,
        });
      }
      setEditingCell(null);
    } catch (error) {
      console.error('Failed to update task:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update task. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleCellClick = (taskId: number, field: string, currentValue: any) => {
    // Only allow editing for specific editable fields
    if (['name', 'startDate', 'endDate', 'progressPercent', 'estimatedCost', 'actualCost', 'status'].includes(field)) {
      setEditingCell({ taskId, field });
      
      // Format value for editing
      if (field === 'startDate' || field === 'endDate') {
        setEditValue(formatDate(currentValue).split('T')[0]); // Get YYYY-MM-DD format
      } else {
        setEditValue(currentValue?.toString() || '');
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent, taskId: number, field: string) => {
    if (e.key === 'Enter') {
      handleCellEdit(taskId, field, editValue);
    } else if (e.key === 'Escape') {
      setEditingCell(null);
    }
  };

  // Render cell content based on field type
  const renderCellContent = (task: any, field: string) => {
    const value = task[field];
    const isEditing = editingCell?.taskId === task.id && editingCell?.field === field;
    const isEditable = ['name', 'startDate', 'endDate', 'progressPercent', 'estimatedCost', 'actualCost', 'status'].includes(field);

    if (isEditing) {
      if (field === 'status') {
        return (
          <select
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => handleCellEdit(task.id, field, editValue)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            className="w-full p-1 text-sm border rounded"
            autoFocus
          >
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="complete">Complete</option>
            <option value="at-risk">At Risk</option>
          </select>
        );
      } else if (field === 'startDate' || field === 'endDate') {
        return (
          <input
            type="date"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => handleCellEdit(task.id, field, editValue)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            className="w-full p-1 text-sm border rounded"
            autoFocus
          />
        );
      } else {
        return (
          <input
            type={field === 'progressPercent' || field.includes('Cost') ? 'number' : 'text'}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => handleCellEdit(task.id, field, editValue)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            className="w-full p-1 text-sm border rounded"
            autoFocus
          />
        );
      }
    }

    // Display the formatted value
    if (field === 'progressPercent') {
      return (
        <div className="flex items-center space-x-2">
          <div className="w-16 h-3 bg-muted rounded overflow-hidden">
            <div 
              className={`h-full rounded transition-all duration-300 ${
                task.status === 'complete' ? 'bg-green-500' :
                task.status === 'active' ? 'bg-blue-500' :
                task.status === 'at-risk' ? 'bg-red-500' :
                'bg-gray-400'
              }`}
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
    } else if (field === 'startDate' || field === 'endDate') {
      return <span className="text-sm text-muted-foreground">{formatDate(value)}</span>;
    } else if (field === 'duration') {
      return <span className="text-sm">{value} days</span>;
    }

    return <span className={`text-sm ${isEditable ? 'cursor-pointer hover:bg-muted/50' : ''}`}>{value}</span>;
  };

  // Save panel states to localStorage
  const savePanelState = useCallback((gridSize: number, ganttSize: number, gridCollapsed: boolean, ganttCollapsed: boolean) => {
    localStorage.setItem('split3-grid-size', gridSize.toString());
    localStorage.setItem('split3-gantt-size', ganttSize.toString());
    localStorage.setItem('split3-grid-collapsed', gridCollapsed.toString());
    localStorage.setItem('split3-gantt-collapsed', ganttCollapsed.toString());
  }, []);

  // Toggle grid panel with animation
  const toggleGridPanel = useCallback(async () => {
    setIsAnimating(true);
    const newCollapsed = !isGridCollapsed;
    setIsGridCollapsed(newCollapsed);
    
    if (newCollapsed) {
      setGanttPanelSize(100);
    } else {
      setGridPanelSize(50);
      setGanttPanelSize(50);
    }
    
    savePanelState(newCollapsed ? 0 : 50, newCollapsed ? 100 : 50, newCollapsed, isGanttCollapsed);
    
    setTimeout(() => setIsAnimating(false), 200);
  }, [isGridCollapsed, isGanttCollapsed, savePanelState]);

  // Toggle gantt panel with animation
  const toggleGanttPanel = useCallback(async () => {
    setIsAnimating(true);
    const newCollapsed = !isGanttCollapsed;
    setIsGanttCollapsed(newCollapsed);
    
    if (newCollapsed) {
      setGridPanelSize(100);
    } else {
      setGridPanelSize(50);
      setGanttPanelSize(50);
    }
    
    savePanelState(newCollapsed ? 100 : 50, newCollapsed ? 0 : 50, isGridCollapsed, newCollapsed);
    
    setTimeout(() => setIsAnimating(false), 200);
  }, [isGridCollapsed, isGanttCollapsed, savePanelState]);

  // Handle panel resize
  const handlePanelResize = useCallback((sizes: number[]) => {
    if (!isAnimating && !isGridCollapsed && !isGanttCollapsed) {
      const [gridSize, ganttSize] = sizes;
      setGridPanelSize(gridSize);
      setGanttPanelSize(ganttSize);
      savePanelState(gridSize, ganttSize, false, false);
    }
  }, [isAnimating, isGridCollapsed, isGanttCollapsed, savePanelState]);

  // Auto-collapse on drag to edge
  const handleDragToEdge = useCallback((sizes: number[]) => {
    const [gridSize] = sizes;
    if (gridSize < 5 && !isGridCollapsed) {
      toggleGridPanel();
    } else if (gridSize > 95 && !isGanttCollapsed) {
      toggleGanttPanel();
    }
  }, [isGridCollapsed, isGanttCollapsed, toggleGridPanel, toggleGanttPanel]);

  // Analytics calculations (simplified from GridView)
  const analytics = useMemo(() => {
    const totalTasks = enhancedTasks.length;
    const completedTasks = enhancedTasks.filter(t => t.status === 'complete').length;
    const atRiskTasks = enhancedTasks.filter(t => t.status === 'at-risk').length;
    const overdueTasks = enhancedTasks.filter(t => new Date(t.endDate) < new Date() && t.status !== 'complete').length;
    const totalEstimated = enhancedTasks.reduce((sum, t) => sum + (parseFloat(t.estimatedCost) || 0), 0);
    const totalActual = enhancedTasks.reduce((sum, t) => sum + (parseFloat(t.actualCost) || 0), 0);
    const avgProgress = enhancedTasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / Math.max(totalTasks, 1);
    const budgetVariance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;

    return {
      totalTasks, completedTasks, atRiskTasks, overdueTasks,
      totalEstimated, totalActual, avgProgress, budgetVariance,
      totalBudget: formatCurrency(totalEstimated)
    };
  }, [enhancedTasks]);

  // Quick filter handler
  const applyQuickFilter = (filterType: string) => {
    if (filterType === 'all') {
      setActiveFilters([]);
    } else {
      setActiveFilters([filterType]);
    }
    toast({
      title: "Filter Applied",
      description: `Showing ${filterType === 'all' ? 'all' : filterType} tasks`
    });
  };

  // Apply search and filter to enhanced tasks for both panels
  const filteredTasks = useMemo(() => {
    return enhancedTasks.filter(task => {
      // Search filter
      if (searchTerm && !task.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      
      // Quick filters
      if (activeFilters.includes('at-risk') && task.status !== 'at-risk') return false;
      if (activeFilters.includes('overdue') && new Date(task.endDate) >= new Date()) return false;
      if (activeFilters.includes('active') && task.status !== 'active') return false;
      if (activeFilters.includes('completed') && task.status !== 'complete') return false;
      
      // Date range filter
      if (dateRangeFilter.start && new Date(task.startDate) < new Date(dateRangeFilter.start)) return false;
      if (dateRangeFilter.end && new Date(task.endDate) > new Date(dateRangeFilter.end)) return false;
      
      return true;
    });
  }, [enhancedTasks, searchTerm, activeFilters, dateRangeFilter]);

  // Grid with dynamic columns and editable functionality
  const GridViewContent: React.FC = () => {
    const visibleColumnsArray = allColumns.filter(col => visibleColumns.has(col.key));
    const dataColumns = visibleColumnsArray.filter(col => col.key !== 'name');
    
    return (
      <div className="h-full flex flex-col">
        {/* Header - EXACT match to Gantt structure */}
        <div className="bg-muted border-b" style={{ height: '48px' }}>
          <div className="flex h-full">
            <div className="w-64 p-3 border-r bg-card font-medium flex items-center">Task Name</div>
            <div className="flex-1 relative p-3 flex items-center">
              {dataColumns.length > 0 ? (
                <div 
                  className="w-full grid gap-0" 
                  style={{ gridTemplateColumns: `repeat(${dataColumns.length}, 1fr)` }}
                >
                  {dataColumns.map((column, index) => (
                    <div 
                      key={column.key} 
                      className={`text-sm font-medium px-3 ${index < dataColumns.length - 1 ? 'border-r border-border' : ''}`}
                    >
                      {column.label}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="w-full flex items-center justify-center text-muted-foreground text-sm">
                  No columns selected
                </div>
              )}
            </div>
          </div>
        </div>
        
        {/* Rows - EXACT match to Gantt structure */}
        <div className="flex-1 overflow-y-auto bg-card">
          {filteredTasks.map((task, taskIndex) => {
            // Row background colors based on risk level and status (using enhanced task data)
            const getRowClassName = () => {
              if (task.riskLevel === 'high') return 'bg-error/10 hover:bg-error/20';
              if (task.riskLevel === 'medium') return 'bg-warning/10 hover:bg-warning/20';
              if (task.status === 'complete') return 'bg-success/10 hover:bg-success/20';
              if (task.daysRemaining < 0) return 'bg-error/20 hover:bg-error/30';
              return 'hover:bg-muted/50';
            };
            
            return (
            <div key={task.id} className={`flex border-b border-border ${getRowClassName()}`} style={{ height: '60px' }}>
              {/* Task Name - EXACT match to Gantt */}
              <div className="w-64 py-3 px-4 border-r border-border flex flex-col justify-center">
                {editingCell?.taskId === task.id && editingCell?.field === 'name' ? (
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => handleCellEdit(task.id, 'name', editValue)}
                    onKeyDown={(e) => handleKeyPress(e, task.id, 'name')}
                    className="w-full p-1 text-sm border rounded font-medium"
                    autoFocus
                  />
                ) : (
                  <div 
                    className="cursor-pointer hover:bg-muted/50 p-1 rounded"
                    onClick={() => handleCellClick(task.id, 'name', task.name)}
                  >
                    <div className="font-medium text-sm truncate">{task.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {formatDate(task.startDate)} - {formatDate(task.endDate)}
                    </div>
                  </div>
                )}
              </div>
              
              {/* Data Area - EXACT match to Gantt's flex-1 */}
              <div className="flex-1 relative flex items-center" style={{ height: '60px' }}>
                {dataColumns.length > 0 ? (
                  <div 
                    className="w-full grid gap-0 px-3" 
                    style={{ gridTemplateColumns: `repeat(${dataColumns.length}, 1fr)` }}
                  >
                    {dataColumns.map((column, index) => (
                      <div 
                        key={column.key} 
                        className={`text-sm px-3 ${index < dataColumns.length - 1 ? 'border-r border-border' : ''} ${
                          ['name', 'startDate', 'endDate', 'progressPercent', 'estimatedCost', 'actualCost', 'status'].includes(column.key) 
                            ? 'cursor-pointer hover:bg-muted/50 p-1 rounded' 
                            : ''
                        }`}
                        onClick={() => handleCellClick(task.id, column.key, task[column.key as keyof typeof task])}
                      >
                        {renderCellContent(task, column.key)}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="w-full flex items-center justify-center text-muted-foreground text-sm px-3">
                    No data columns visible
                  </div>
                )}
              </div>
            </div>
            );
          })}
          
          {filteredTasks.length === 0 && (
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              No tasks match the current filters
            </div>
          )}
        </div>
      </div>
    );
  };

  // Gantt without header component - with consistent alignment
  const GanttViewContent: React.FC = () => (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-hidden">
        <GanttView 
          tasks={filteredTasks} 
          project={project} 
          earnedValueMetrics={earnedValueMetrics} 
          updateTask={updateTask}
          headerless={true}
        />
      </div>
    </div>
  );

  return (
    <div className="h-full space-y-4">
      {/* Full-Width Header Spanning Both Panes */}
      <div className="bg-card rounded-lg border border-border shadow-sm sticky top-0 z-10">
        {/* Primary Row - Metrics Cards */}
        <div className="p-4 border-b border-border">
          <div className="grid grid-cols-4 lg:grid-cols-8 gap-3 mb-4">
            <div className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 p-3 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-xs font-medium text-blue-600 dark:text-blue-400">Total Tasks</p>
              <p className="text-lg font-bold text-blue-700 dark:text-blue-300">{analytics.totalTasks}</p>
            </div>
            <div className="bg-gradient-to-r from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 p-3 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-xs font-medium text-green-600 dark:text-green-400">Completed</p>
              <p className="text-lg font-bold text-green-700 dark:text-green-300">{analytics.completedTasks}</p>
            </div>
            <div className="bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 p-3 rounded-lg border border-red-200 dark:border-red-800">
              <p className="text-xs font-medium text-red-600 dark:text-red-400">At Risk</p>
              <p className="text-lg font-bold text-red-700 dark:text-red-300">{analytics.atRiskTasks}</p>
            </div>
            <div className="bg-gradient-to-r from-orange-50 to-orange-100 dark:from-orange-900/20 dark:to-orange-800/20 p-3 rounded-lg border border-orange-200 dark:border-orange-800">
              <p className="text-xs font-medium text-orange-600 dark:text-orange-400">Overdue</p>
              <p className="text-lg font-bold text-orange-700 dark:text-orange-300">{analytics.overdueTasks}</p>
            </div>
            <div className="bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-900/20 dark:to-purple-800/20 p-3 rounded-lg border border-purple-200 dark:border-purple-800">
              <p className="text-xs font-medium text-purple-600 dark:text-purple-400">Est. Budget</p>
              <p className="text-lg font-bold text-purple-700 dark:text-purple-300">{formatCurrency(analytics.totalEstimated)}</p>
            </div>
            <div className="bg-gradient-to-r from-indigo-50 to-indigo-100 dark:from-indigo-900/20 dark:to-indigo-800/20 p-3 rounded-lg border border-indigo-200 dark:border-indigo-800">
              <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">Actual Cost</p>
              <p className="text-lg font-bold text-indigo-700 dark:text-indigo-300">{formatCurrency(analytics.totalActual)}</p>
            </div>
            <div className="bg-gradient-to-r from-teal-50 to-teal-100 dark:from-teal-900/20 dark:to-teal-800/20 p-3 rounded-lg border border-teal-200 dark:border-teal-800">
              <p className="text-xs font-medium text-teal-600 dark:text-teal-400">Avg Progress</p>
              <p className="text-lg font-bold text-teal-700 dark:text-teal-300">{analytics.avgProgress.toFixed(1)}%</p>
            </div>
            <div className={`p-3 rounded-lg border ${
              analytics.budgetVariance > 0 
                ? 'bg-gradient-to-r from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border-red-200 dark:border-red-800' 
                : 'bg-gradient-to-r from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border-green-200 dark:border-green-800'
            }`}>
              <p className={`text-xs font-medium ${
                analytics.budgetVariance > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'
              }`}>Budget Var</p>
              <p className={`text-lg font-bold ${
                analytics.budgetVariance > 0 ? 'text-red-700 dark:text-red-300' : 'text-green-700 dark:text-green-300'
              }`}>{analytics.budgetVariance.toFixed(1)}%</p>
            </div>
          </div>

          {/* Quick Filter Buttons */}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={activeFilters.length === 0 ? "default" : "outline"}
              onClick={() => applyQuickFilter('all')}
              className="flex items-center space-x-1"
            >
              <CheckSquare className="w-3 h-3" />
              <span>All Tasks</span>
            </Button>
            <Button
              size="sm"
              variant={activeFilters.includes('at-risk') ? "destructive" : "outline"}
              onClick={() => applyQuickFilter('at-risk')}
              className="flex items-center space-x-1"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>At-Risk</span>
            </Button>
            <Button
              size="sm"
              variant={activeFilters.includes('overdue') ? "destructive" : "outline"}
              onClick={() => applyQuickFilter('overdue')}
              className="flex items-center space-x-1"
            >
              <Clock className="w-3 h-3" />
              <span>Overdue</span>
            </Button>
            <Button
              size="sm"
              variant={activeFilters.includes('active') ? "default" : "outline"}
              onClick={() => applyQuickFilter('active')}
              className="flex items-center space-x-1"
            >
              <Activity className="w-3 h-3" />
              <span>Active</span>
            </Button>
            <Button
              size="sm"
              variant={activeFilters.includes('completed') ? "default" : "outline"}
              onClick={() => applyQuickFilter('completed')}
              className="flex items-center space-x-1"
            >
              <CheckSquare className="w-3 h-3" />
              <span>Completed</span>
            </Button>
          </div>
        </div>

        {/* Secondary Row - Search, Filters, and Controls */}
        <div className="p-4 flex flex-wrap gap-3 items-center">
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
              setActiveFilters([]);
              setDateRangeFilter({start: '', end: ''});
            }}
          >
            Clear All
          </Button>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-muted-foreground">Sync Scroll</span>
            <Button
              size="sm"
              variant={syncScroll ? "default" : "outline"}
              onClick={() => setSyncScroll(!syncScroll)}
              className="text-xs h-7 px-2"
            >
              {syncScroll ? "On" : "Off"}
            </Button>
          </div>
          <div className="flex items-center space-x-2">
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
                <>
                  {/* Backdrop */}
                  <div 
                    className="fixed inset-0 bg-black/10 backdrop-blur-sm z-[90]" 
                    onClick={() => setShowColumnSettings(false)}
                  />
                  {/* Modal */}
                  <div className="fixed right-4 top-20 z-[100] bg-card border border-border rounded-lg shadow-xl p-4 w-64 max-h-[400px] overflow-y-auto">
                    <h4 className="font-semibold mb-3 text-sm">Visible Columns</h4>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {allColumns.map(column => (
                        <label key={column.key} className="flex items-center space-x-2 text-sm">
                          <input
                            type="checkbox"
                            checked={visibleColumns.has(column.key)}
                            onChange={() => toggleColumnVisibility(column.key)}
                            disabled={column.key === 'name'}
                            className={`rounded border-border bg-background checked:bg-primary checked:border-primary ${
                              column.key === 'name' ? 'opacity-50 cursor-not-allowed' : ''
                            }`}
                          />
                          <span className={column.key === 'name' ? 'opacity-75' : ''}>
                            {column.label}
                            {column.key === 'name' && <span className="text-xs text-muted-foreground ml-1">(Required)</span>}
                          </span>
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
                </>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground">View Mode:</span>
              <div className="flex items-center bg-muted/30 rounded-lg p-1">
                <Button
                  size="sm"
                  variant={!isGridCollapsed && isGanttCollapsed ? "default" : "ghost"}
                  onClick={() => {
                    setIsGridCollapsed(false);
                    setIsGanttCollapsed(true);
                  }}
                  className="flex items-center space-x-1 h-7 px-3 text-xs"
                  title="Show Grid Only"
                >
                  <Grid3x3 className="w-3 h-3" />
                  <span>Grid Only</span>
                </Button>
                <Button
                  size="sm"
                  variant={!isGridCollapsed && !isGanttCollapsed ? "default" : "ghost"}
                  onClick={() => {
                    setIsGridCollapsed(false);
                    setIsGanttCollapsed(false);
                  }}
                  className="flex items-center space-x-1 h-7 px-3 text-xs"
                  title="Show Both Grid and Gantt"
                >
                  <Layout className="w-3 h-3" />
                  <span>Split View</span>
                </Button>
                <Button
                  size="sm"
                  variant={isGridCollapsed && !isGanttCollapsed ? "default" : "ghost"}
                  onClick={() => {
                    setIsGridCollapsed(true);
                    setIsGanttCollapsed(false);
                  }}
                  className="flex items-center space-x-1 h-7 px-3 text-xs"
                  title="Show Gantt Only"
                >
                  <BarChart3 className="w-3 h-3" />
                  <span>Gantt Only</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

             {/* Enhanced Split Panel Layout - Horizontally Aligned */}
       <div className="h-[calc(100vh-420px)] relative">
         <PanelGroup 
           direction="horizontal" 
           className="h-full"
           onLayout={handlePanelResize}
         >
           {/* Grid Panel */}
           {!isGridCollapsed && (
             <>
               <Panel 
                 defaultSize={isGanttCollapsed ? 100 : 50} 
                 minSize={15}
                 className={`transition-all duration-200 ease-in-out ${isAnimating ? 'opacity-50' : 'opacity-100'}`}
               >
                 <div className="h-full bg-card border border-border relative flex flex-col">
                   {/* Grid Panel Header with Collapse Button */}
                   <div className="flex items-center justify-between p-2 border-b border-border bg-muted/30 flex-shrink-0">
                     <h4 className="text-sm font-medium text-muted-foreground">Task Grid</h4>
                     <Button
                       size="sm"
                       variant="ghost"
                       onClick={toggleGridPanel}
                       className="h-6 w-6 p-0 hover:bg-muted"
                       title="Hide Grid"
                     >
                       <PanelLeftClose className="w-3 h-3" />
                     </Button>
                   </div>
                   <div className="flex-1 overflow-hidden">
                     <GridViewContent />
                   </div>
                 </div>
               </Panel>
               
               {!isGanttCollapsed && (
                 <PanelResizeHandle className="group relative w-0 bg-transparent hover:w-1 hover:bg-primary/20 transition-all duration-200 cursor-col-resize">
                   {/* Completely invisible by default, only shows subtle line on hover */}
                   <div className="absolute inset-y-0 left-0 w-0 group-hover:w-px bg-transparent group-hover:bg-primary/50 transition-all duration-200" />
                   {/* Small collapse button that appears only on hover, positioned outside content area */}
                   <Button
                     size="sm"
                     variant="ghost"
                     onClick={toggleGridPanel}
                     className="absolute top-4 -right-3 h-4 w-4 p-0 bg-background/95 border border-border/80 rounded-full shadow-sm hover:bg-muted opacity-0 group-hover:opacity-100 transition-all duration-300 backdrop-blur-sm z-20"
                     title="Collapse Grid"
                   >
                     <ChevronLeft className="w-2 h-2" />
                   </Button>
                 </PanelResizeHandle>
               )}
             </>
           )}

           {/* Gantt Panel */}
           {!isGanttCollapsed && (
             <>
               {isGridCollapsed && (
                 <PanelResizeHandle className="group relative w-0 bg-transparent hover:w-1 hover:bg-primary/20 transition-all duration-200 cursor-col-resize">
                   {/* Completely invisible by default, only shows subtle line on hover */}
                   <div className="absolute inset-y-0 left-0 w-0 group-hover:w-px bg-transparent group-hover:bg-primary/50 transition-all duration-200" />
                   {/* Small expand button that appears only on hover, positioned outside content area */}
                   <Button
                     size="sm"
                     variant="ghost"
                     onClick={toggleGridPanel}
                     className="absolute top-4 -left-3 h-4 w-4 p-0 bg-background/95 border border-border/80 rounded-full shadow-sm hover:bg-muted opacity-0 group-hover:opacity-100 transition-all duration-300 backdrop-blur-sm z-20"
                     title="Show Grid"
                   >
                     <ChevronRight className="w-2 h-2" />
                   </Button>
                 </PanelResizeHandle>
               )}
               
               <Panel 
                 defaultSize={isGridCollapsed ? 100 : 50} 
                 minSize={15}
                 className={`transition-all duration-200 ease-in-out ${isAnimating ? 'opacity-50' : 'opacity-100'}`}
               >
                 <div className="h-full bg-card border border-border relative flex flex-col">
                   {/* Gantt Panel Header with Collapse Button */}
                   <div className="flex items-center justify-between p-2 border-b border-border bg-muted/30 flex-shrink-0">
                     <h4 className="text-sm font-medium text-muted-foreground">Gantt Chart</h4>
                     <Button
                       size="sm"
                       variant="ghost"
                       onClick={toggleGanttPanel}
                       className="h-6 w-6 p-0 hover:bg-muted"
                       title="Hide Gantt"
                     >
                       <PanelLeftOpen className="w-3 h-3" />
                     </Button>
                   </div>
                   <div className="flex-1 overflow-hidden">
                     <GanttViewContent />
                   </div>
                 </div>
               </Panel>
             </>
           )}
         </PanelGroup>

        {/* Collapsed Panel Indicators */}
        {isGridCollapsed && (
          <div className="absolute left-0 top-0 bottom-0 w-12 bg-muted/50 border border-border rounded-lg flex flex-col items-center justify-center space-y-2 shadow-lg">
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleGridPanel}
              className="h-8 w-8 p-0 hover:bg-background"
              title="Show Grid"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </Button>
            <div className="text-xs text-muted-foreground transform -rotate-90 whitespace-nowrap">Grid</div>
          </div>
        )}

        {isGanttCollapsed && (
          <div className="absolute right-0 top-0 bottom-0 w-12 bg-muted/50 border border-border rounded-lg flex flex-col items-center justify-center space-y-2 shadow-lg">
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleGanttPanel}
              className="h-8 w-8 p-0 hover:bg-background"
              title="Show Gantt"
            >
              <PanelLeftClose className="w-4 h-4" />
            </Button>
            <div className="text-xs text-muted-foreground transform -rotate-90 whitespace-nowrap">Gantt</div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Modern Timeline 2 View Component
// ============================================================================

const Timeline2View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics }) => {
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set());
  const [showAdvancedMetrics, setShowAdvancedMetrics] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'critical' | 'current' | 'overdue'>('all');
  
  // Group tasks into phases based on status and timing
  const phases = useMemo(() => {
    const phaseGroups: Record<string, Task[]> = {
      'Planning': tasks.filter(t => t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('planning')),
      'Demolition': tasks.filter(t => t.name.toLowerCase().includes('demolition')),
      'Structural': tasks.filter(t => t.name.toLowerCase().includes('structural') || t.name.toLowerCase().includes('foundation')),
      'MEP': tasks.filter(t => t.name.toLowerCase().includes('mep') || t.name.toLowerCase().includes('electrical') || t.name.toLowerCase().includes('plumbing')),
      'Finishes': tasks.filter(t => t.name.toLowerCase().includes('finish') || t.name.toLowerCase().includes('interior'))
    };
    
    // Add remaining tasks to appropriate phases or create "Other" phase
    const assignedTasks = Object.values(phaseGroups).flat();
    const unassignedTasks = tasks.filter(t => !assignedTasks.includes(t));
    if (unassignedTasks.length > 0) {
      phaseGroups['Other'] = unassignedTasks;
    }
    
    return Object.entries(phaseGroups).map(([name, phaseTasks]) => {
      const completedTasks = phaseTasks.filter(t => t.status === 'complete').length;
      const totalTasks = phaseTasks.length;
      const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
      
      const criticalTasks = phaseTasks.filter(t => t.status === 'at-risk').length;
      const milestoneTasks = phaseTasks.filter(t => t.name.toLowerCase().includes('milestone') || 
                                                    t.name.toLowerCase().includes('complete') ||
                                                    parseFloat(t.estimatedCost?.toString() || '0') > 50000).length;
      
      // Calculate phase date range
      const phaseDates = phaseTasks.length > 0 ? {
        start: new Date(Math.min(...phaseTasks.map(t => new Date(t.startDate).getTime()))),
        end: new Date(Math.max(...phaseTasks.map(t => new Date(t.endDate).getTime())))
      } : null;
      
      // Calculate phase health
      const onTrackTasks = phaseTasks.filter(t => t.status === 'complete' || t.status === 'active').length;
      const healthScore = totalTasks > 0 ? (onTrackTasks / totalTasks) * 100 : 0;
      const phaseHealth = healthScore >= 75 ? 'on-track' : 
                         healthScore >= 50 ? 'at-risk' : 'behind';
      
      return {
        name,
        tasks: phaseTasks,
        completedTasks,
        totalTasks,
        progressPercent,
        criticalTasks,
        milestoneTasks,
        phaseDates,
        phaseHealth,
        healthScore,
        status: progressPercent === 100 ? 'complete' : 
                criticalTasks > 0 ? 'at-risk' : 
                completedTasks > 0 ? 'active' : 'scheduled'
      };
    }).filter(phase => phase.totalTasks > 0);
  }, [tasks]);

  // Executive summary metrics
  const executiveSummary = useMemo(() => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'complete').length;
    const percentComplete = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    const totalMilestones = tasks.filter(t => 
      t.name.toLowerCase().includes('milestone') || 
      parseFloat(t.estimatedCost?.toString() || '0') > 50000
    ).length;
    const completedMilestones = tasks.filter(t => 
      (t.name.toLowerCase().includes('milestone') || parseFloat(t.estimatedCost?.toString() || '0') > 50000) && 
      t.status === 'complete'
    ).length;
    const milestonesRemaining = totalMilestones - completedMilestones;
    
    // Enhanced critical issues analysis
    const atRiskTasks = tasks.filter(t => t.status === 'at-risk').length;
    const overdueMilestones = tasks.filter(t => 
      (t.name.toLowerCase().includes('milestone') || parseFloat(t.estimatedCost?.toString() || '0') > 50000) && 
      t.status === 'at-risk'
    ).length;
    const criticalPathDelays = atRiskTasks; // Tasks marked as at-risk are likely on critical path
    
    const criticalIssues = {
      total: atRiskTasks,
      criticalPathDelays,
      overdueMilestones,
      label: overdueMilestones > 0 ? 'Overdue Milestones' : 
             criticalPathDelays > 0 ? 'Critical Path Delays' : 'At-Risk Tasks'
    };
    
    return { percentComplete, milestonesRemaining, criticalIssues };
  }, [tasks]);

  const togglePhase = (phaseName: string) => {
    const newExpanded = new Set(expandedPhases);
    if (newExpanded.has(phaseName)) {
      newExpanded.delete(phaseName);
    } else {
      newExpanded.add(phaseName);
    }
    setExpandedPhases(newExpanded);
  };

  const getPhaseColor = (status: string) => {
    switch (status) {
      case 'complete': return 'text-green-600';
      case 'active': return 'text-blue-600';
      case 'at-risk': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getPhaseBackground = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-50 border-green-300 dark:bg-green-950 dark:border-green-700';
      case 'active': return 'bg-blue-50 border-blue-300 dark:bg-blue-950 dark:border-blue-700';
      case 'at-risk': return 'bg-red-50 border-red-300 dark:bg-red-950 dark:border-red-700';
      default: return 'bg-gray-50 border-gray-300 dark:bg-gray-900 dark:border-gray-700';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'complete': return '✓';
      case 'active': return '→';  
      case 'at-risk': return '⚠';
      default: return '○';
    }
  };

  const getHealthColor = (health: string) => {
    switch (health) {
      case 'on-track': return 'text-green-600';
      case 'at-risk': return 'text-yellow-600';
      case 'behind': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getHealthLabel = (health: string) => {
    switch (health) {
      case 'on-track': return 'On Track';
      case 'at-risk': return 'At Risk';
      case 'behind': return 'Behind Schedule';
      default: return 'Unknown';
    }
  };

  const filteredPhases = useMemo(() => {
    switch (selectedFilter) {
      case 'critical':
        return phases.filter(phase => phase.criticalTasks > 0);
      case 'current':
        return phases.filter(phase => phase.status === 'active' || phase.status === 'at-risk');
      case 'overdue':
        return phases.filter(phase => phase.status === 'at-risk');
      default:
        return phases;
    }
  }, [phases, selectedFilter]);

  return (
    <>
      <div className="space-y-6">
        {/* Executive Summary - Non-Sticky Header */}
        <div className="pb-4">
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-blue-600" />
            Executive Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* First Row - Project Performance */}
          <div className="grid grid-cols-3 gap-6 relative">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">
                {executiveSummary.percentComplete.toFixed(0)}%
              </div>
              <div className="text-sm font-medium text-gray-600">Complete</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-orange-600">
                {executiveSummary.milestonesRemaining}
              </div>
              <div className="text-sm font-medium text-gray-600">Milestones Remaining</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-purple-600">
                {phases?.filter(p => p.status === 'active')?.length || 0}
              </div>
              <div className="text-sm font-medium text-gray-600">Phases In Progress</div>
            </div>
            
            {/* View Details Toggle - Top Right */}
            <div className="absolute top-0 right-0">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setShowAdvancedMetrics(!showAdvancedMetrics)}
                className="text-blue-600 border-blue-300 hover:bg-blue-50"
              >
                {showAdvancedMetrics ? 'Hide Details' : 'View Details'}
                <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${showAdvancedMetrics ? 'rotate-180' : ''}`} />
              </Button>
            </div>
          </div>

          {/* Divider Line */}
          <div className="border-t border-blue-200 mt-4"></div>



          
          {/* Advanced Metrics (Collapsible) */}
          {showAdvancedMetrics && (
            <div className="mt-4 pt-4 border-t border-blue-200">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Schedule Performance (SPI):</span>
                    <span className="font-medium">
                      {earnedValueMetrics?.schedulePerformanceIndex?.toFixed(2) || '0.00'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Cost Performance (CPI):</span>
                    <span className="font-medium">
                      {earnedValueMetrics?.costPerformanceIndex?.toFixed(2) || '0.00'}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Total Budget:</span>
                    <span className="font-medium">{formatCurrency(parseFloat(project.totalBudget))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Budget Variance:</span>
                    <span className="font-medium">
                      {earnedValueMetrics?.costVariance ? formatCurrency(earnedValueMetrics.costVariance) : '$0'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      {/* Filter Controls with Tooltips - Sticky & Enhanced Spacing */}
      <div className="sticky top-20 z-10 my-4 p-4 rounded-lg bg-gray-50/95 dark:bg-gray-900/75 backdrop-blur supports-[backdrop-filter]:bg-gray-50/60 dark:supports-[backdrop-filter]:bg-gray-900/60">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-500" />
              <span className="text-sm font-medium">Filter:</span>
            </div>
            <div className="flex gap-2">
            {[
              { 
                key: 'all', 
                label: 'All Phases',
                tooltip: 'Show all project phases regardless of status'
              },
              { 
                key: 'overdue', 
                label: 'Active',
                tooltip: 'Show phases currently in progress'
              },
              { 
                key: 'current', 
                label: 'At Risk',
                tooltip: 'Show phases with overdue tasks or at-risk milestones'
              },
              { 
                key: 'critical', 
                label: 'Critical Path',
                tooltip: 'Show only phases with tasks on the critical path'
              }
            ].map((filter) => (
              <Button
                key={filter.key}
                size="sm"
                variant={selectedFilter === filter.key ? 'default' : 'outline'}
                onClick={() => setSelectedFilter(filter.key as any)}
                className="text-xs px-3"
                title={filter.tooltip}
              >
                {filter.label}
              </Button>
            ))}
          </div>
        </div>
        
          {/* Legend - Responsive with Popover */}
          <div className="flex items-center gap-4 text-xs text-gray-600">
            {/* Desktop Legend */}
            <div className="hidden lg:flex items-center gap-4">
              <span className="font-medium text-gray-600 dark:text-gray-400">Legend:</span>
              <div className="flex items-center gap-1">
                <span className="text-green-600">✓</span>
                <span>Complete</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-blue-600">→</span>
                <span>Active</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-red-600">⚠</span>
                <span>At Risk</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-orange-600">◆</span>
                <span>Milestone</span>
              </div>
            </div>
            
            {/* Responsive Legend Popover */}
            <div className="lg:hidden">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs p-2 h-7 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950"
                  >
                    <Info className="h-3 w-3 mr-1" />
                    Legend
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-48 p-3 text-xs">
                  <div className="space-y-2">
                    <div className="font-medium text-gray-700 dark:text-gray-300 mb-2">Status Legend:</div>
                    <div className="flex items-center gap-2">
                      <span className="text-green-600">✓</span>
                      <span>Complete</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-blue-600">→</span>
                      <span>Active</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-red-600">⚠</span>
                      <span>At Risk</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-orange-600">◆</span>
                      <span>Milestone</span>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </div>
      </div>

      {/* Project Phases */}
      <div className="space-y-4" style={{ gap: '1rem' }}>
        {filteredPhases.map((phase) => {
          const milestones = phase.tasks.filter(t => 
            t.name.toLowerCase().includes('milestone') || parseFloat(t.estimatedCost?.toString() || '0') > 50000
          );
          const completedMilestones = milestones.filter(t => t.status === 'complete').length;
          const totalMilestones = milestones.length;
          
          const upcomingTasks = phase.tasks.filter(t => 
            t.status === 'active' || (t.status === 'scheduled' && new Date(t.startDate) <= new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
          ).slice(0, 3);
          
          return (
            <Card key={phase.name} className={`${getPhaseBackground(phase.status)} transition-all duration-200 hover:shadow-md`}>
              <CardHeader 
                className="cursor-pointer hover:bg-white/50 transition-colors duration-200 group relative"
                onClick={() => togglePhase(phase.name)}
              >
                {/* Hover Preview Tooltip */}
                {upcomingTasks.length > 0 && (
                  <div className="absolute top-full left-0 mt-2 p-3 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-10 min-w-64 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                    <div className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Upcoming Tasks:</div>
                    {upcomingTasks.map((task, idx) => (
                      <div key={idx} className="text-xs text-gray-600 dark:text-gray-400 mb-1">
                        • {task.name} ({formatDate(task.startDate)})
                      </div>
                    ))}
                  </div>
                )}
                
                <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ChevronRight 
                    className={`h-5 w-5 transition-transform duration-200 ${
                      expandedPhases.has(phase.name) ? 'rotate-90' : ''
                    }`} 
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <CardTitle className={`text-lg font-semibold ${getPhaseColor(phase.status)} flex items-center gap-2`} style={{ fontSize: '1.2em' }}>
                        <span className="text-lg" aria-label={`Phase status: ${phase.status}`}>
                          {getStatusIcon(phase.status)}
                        </span>
                        Phase: {phase.name}
                        {/* Most Urgent Badge Only (Priority: At Risk > Critical > Active > Milestones > Complete) */}
                        {!expandedPhases.has(phase.name) && (
                          <>
                            {phase.status === 'at-risk' && (
                              <span className="text-red-600 text-sm px-2 py-1 bg-red-50 dark:bg-red-900/20 rounded-full border border-red-200 dark:border-red-800" title="Phase at risk">
                                ⚠ At Risk
                              </span>
                            )}
                            {phase.status !== 'at-risk' && phase.criticalTasks > 0 && (
                              <span className="text-red-600 text-sm px-2 py-1 bg-red-50 dark:bg-red-900/20 rounded-full border border-red-200 dark:border-red-800" title={`${phase.criticalTasks} critical tasks`}>
                                🔥 {phase.criticalTasks} Critical
                              </span>
                            )}
                            {phase.status !== 'at-risk' && phase.criticalTasks === 0 && phase.status === 'active' && (
                              <span className="text-blue-600 text-sm px-2 py-1 bg-blue-50 dark:bg-blue-900/20 rounded-full border border-blue-200 dark:border-blue-800" title="Phase in progress">
                                → Active
                              </span>
                            )}
                            {phase.status !== 'at-risk' && phase.criticalTasks === 0 && phase.status !== 'active' && totalMilestones > 0 && (
                              <span className="text-orange-600 text-sm px-2 py-1 bg-orange-50 dark:bg-orange-900/20 rounded-full border border-orange-200 dark:border-orange-800" title={`${completedMilestones} of ${totalMilestones} milestones completed`}>
                                ♦ {completedMilestones}/{totalMilestones}
                              </span>
                            )}
                          </>
                        )}
                        {/* All Badges When Expanded */}
                        {expandedPhases.has(phase.name) && (
                          <div className="flex items-center gap-2">
                            {phase.status === 'at-risk' && (
                              <span className="text-red-600 text-sm px-2 py-1 bg-red-50 dark:bg-red-900/20 rounded-full border border-red-200 dark:border-red-800" title="Phase at risk">
                                ⚠ At Risk
                              </span>
                            )}
                            {phase.criticalTasks > 0 && (
                              <span className="text-red-600 text-sm px-2 py-1 bg-red-50 dark:bg-red-900/20 rounded-full border border-red-200 dark:border-red-800" title={`${phase.criticalTasks} critical tasks`}>
                                🔥 {phase.criticalTasks} Critical
                              </span>
                            )}
                            {phase.status === 'active' && (
                              <span className="text-blue-600 text-sm px-2 py-1 bg-blue-50 dark:bg-blue-900/20 rounded-full border border-blue-200 dark:border-blue-800" title="Phase in progress">
                                → Active
                              </span>
                            )}
                            {totalMilestones > 0 && (
                              <span className="text-orange-600 text-sm px-2 py-1 bg-orange-50 dark:bg-orange-900/20 rounded-full border border-orange-200 dark:border-orange-800" title={`${completedMilestones} of ${totalMilestones} milestones completed`}>
                                ♦ {completedMilestones}/{totalMilestones}
                              </span>
                            )}
                            {phase.status === 'complete' && (
                              <span className="text-green-600 text-sm px-2 py-1 bg-green-50 dark:bg-green-900/20 rounded-full border border-green-200 dark:border-green-800" title="Phase complete">
                                ✓ Complete
                              </span>
                            )}
                          </div>
                        )}
                      </CardTitle>
                    </div>
                    
                    {/* Key dates inline */}
                    {phase.phaseDates && (
                      <div className="text-xs text-gray-500 mt-1">
                        {formatDate(phase.phaseDates.start.toISOString())} – {formatDate(phase.phaseDates.end.toISOString())}
                      </div>
                    )}
                    
                    <div className="flex items-center gap-4 mt-1 text-sm text-gray-600 dark:text-gray-400">
                      <span>{phase.progressPercent.toFixed(0)}% Complete</span>
                      <span>•</span>
                      <span>{phase.completedTasks} of {phase.totalTasks} tasks</span>
                      {phase.criticalTasks > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-red-600 font-medium">
                            {phase.criticalTasks} critical
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  {/* Progress Bar */}
                  <div className="w-32 h-3 bg-white rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-300 ${
                        phase.status === 'complete' ? 'bg-green-500' :
                        phase.status === 'active' ? 'bg-blue-500' :
                        phase.status === 'at-risk' ? 'bg-red-500' : 'bg-gray-400'
                      }`}
                      style={{ width: `${phase.progressPercent}%` }}
                    />
                  </div>
                  
                  {/* Progress Percentage */}
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                    {phase.progressPercent.toFixed(0)}%
                  </span>
                </div>
                </div>
              </CardHeader>
            
            {/* Expanded Phase Details */}
            <Collapsible open={expandedPhases.has(phase.name)}>
              <CollapsibleContent>
                <div className="px-6 pb-6">
                  <div className="bg-white dark:bg-gray-800 rounded-lg p-4 space-y-4">
                    {/* Phase Health Indicator */}
                    <div className="border-b border-gray-200 dark:border-gray-700 pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium text-gray-700 dark:text-gray-300">Phase Health:</div>
                          <div className={`text-lg font-semibold ${getHealthColor(phase.phaseHealth)}`}>
                            {getHealthLabel(phase.phaseHealth)} ({phase.healthScore.toFixed(0)}%)
                          </div>
                        </div>
                        <div className="text-right text-sm text-gray-600 dark:text-gray-400">
                          <div>Tasks: {phase.completedTasks}/{phase.totalTasks}</div>
                          {phase.milestoneTasks > 0 && (
                            <div className="text-orange-600">
                              {phase.milestoneTasks} milestone{phase.milestoneTasks !== 1 ? 's' : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                      Tasks in this phase:
                    </div>
                    
                    {phase.tasks.map((task) => {
                      const isHighValue = parseFloat(task.estimatedCost?.toString() || '0') > 50000;
                      const isMilestone = task.name.toLowerCase().includes('milestone') || isHighValue;
                      
                      return (
                        <div 
                          key={task.id} 
                          className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors duration-150 border border-gray-200 dark:border-gray-600"
                        >
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2">
                              <div 
                                className={`w-3 h-3 rounded-full ${
                                  task.status === 'complete' ? 'bg-green-500' :
                                  task.status === 'active' ? 'bg-blue-500' :
                                  task.status === 'at-risk' ? 'bg-red-500' : 'bg-gray-400'
                                }`}
                                aria-label={`Task status: ${task.status}`}
                              />
                              <span className="text-sm" aria-label={`Task status: ${task.status}`}>
                                {getStatusIcon(task.status)}
                              </span>
                              {isMilestone && (
                                <span className="text-orange-600 text-sm" title="Major milestone">
                                  ◆
                                </span>
                              )}
                            </div>
                            <div>
                              <div className={`font-medium text-sm ${
                                task.status === 'complete' ? 'text-green-700 dark:text-green-300' :
                                task.status === 'at-risk' ? 'text-red-700 dark:text-red-300' :
                                'text-gray-900 dark:text-gray-100'
                              }`}>
                                {task.name}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {formatDate(task.startDate)} – {formatDate(task.endDate)}
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-gray-600 dark:text-gray-400 font-medium">
                              {formatCurrency(parseFloat(task.estimatedCost?.toString() || '0'))}
                            </span>
                            <Badge 
                              variant={task.status === 'complete' ? 'default' : 
                                      task.status === 'at-risk' ? 'destructive' : 'secondary'}
                              className="text-xs"
                            >
                              {task.status === 'complete' ? '✓ Complete' :
                               task.status === 'active' ? '→ Active' :
                               task.status === 'at-risk' ? '⚠ At Risk' : '○ Scheduled'}
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </Card>
            );
          })}
        </div>
      </div>
    </>
  );
};

// ============================================================================
// Analytics Panel Component (Detail View Only)
// ============================================================================

interface AnalyticsPanelProps {
  scheduleMetrics: {
    criticalPathLength: number;
    totalFloat: number;
    parallelActivities: number;
    riskScore: number;
  };
  analyticsExpanded: boolean;
  setAnalyticsExpanded: (expanded: boolean) => void;
  openMetricDialog: (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => void;
}

const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({ 
  scheduleMetrics, 
  analyticsExpanded, 
  setAnalyticsExpanded, 
  openMetricDialog 
}) => {
  return (
    <div className="space-y-4">
      {/* Analytics Toggle Pill */}
      <div className="flex justify-center">
        <Button
          variant="outline"
          onClick={() => setAnalyticsExpanded(!analyticsExpanded)}
          className="flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 hover:bg-blue-100 border-blue-200"
        >
          <BarChart3 className="h-4 w-4 text-blue-600" />
          <span className="text-blue-800 font-medium">Analytics</span>
          <ChevronDown className={`h-4 w-4 text-blue-600 transition-transform ${analyticsExpanded ? 'rotate-180' : ''}`} />
        </Button>
      </div>

      {/* Analytics Cards (Collapsible) */}
      {analyticsExpanded && (
        <div className="space-y-4">
          {/* Schedule Analytics Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Critical Path Length Card (Red) */}
            <Card 
              className="cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 border-red-500 bg-red-50"
              onClick={() => openMetricDialog('criticalPath')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-red-700">Critical Path Length</p>
                    <p className="mt-1 text-2xl font-semibold text-red-600">{scheduleMetrics.criticalPathLength} days</p>
                  </div>
                  <div className="w-3 h-3 rounded-full animate-pulse bg-red-500"></div>
                </div>
              </CardContent>
            </Card>

            {/* Total Float Card (Red) */}
            <Card 
              className="cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 border-red-500 bg-red-50"
              onClick={() => openMetricDialog('totalFloat')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-red-700">Total Float</p>
                    <p className="mt-1 text-2xl font-semibold text-red-600">{scheduleMetrics.totalFloat} days</p>
                  </div>
                  <div className="w-3 h-3 rounded-full animate-pulse bg-red-500"></div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Risk & Resourcing Row 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Parallel Activities Card (Blue) */}
            <Card 
              className="cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 border-blue-500 bg-blue-50"
              onClick={() => openMetricDialog('parallelActivities')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-blue-700">Parallel Activities</p>
                    <p className="mt-1 text-2xl font-semibold text-blue-600">{scheduleMetrics.parallelActivities}</p>
                  </div>
                  <div className="w-3 h-3 rounded-full animate-pulse bg-blue-500"></div>
                </div>
              </CardContent>
            </Card>

            {/* Risk Score Card (Green) */}
            <Card 
              className="cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg border-2 border-green-500 bg-green-50"
              onClick={() => openMetricDialog('riskScore')}
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-700">Risk Score</p>
                    <p className="mt-1 text-2xl font-semibold text-green-600">{scheduleMetrics.riskScore.toFixed(1)}/10</p>
                  </div>
                  <div className="w-3 h-3 rounded-full animate-pulse bg-green-500"></div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Detail View Strip Component
// ============================================================================

interface DetailViewStripProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  moreMetricsExpanded: boolean;
  setMoreMetricsExpanded: (expanded: boolean) => void;
}

const DetailViewStrip: React.FC<DetailViewStripProps> = ({ 
  tasks, 
  project, 
  earnedValueMetrics, 
  moreMetricsExpanded, 
  setMoreMetricsExpanded 
}) => {
  // Calculate metrics
  const totalTasks = tasks?.length || 0;
  const completedTasks = tasks?.filter(t => t.status === 'complete')?.length || 0;
  const atRiskTasks = tasks?.filter(t => t.status === 'at-risk')?.length || 0;
  const overdueTasks = tasks?.filter(t => t.status === 'overdue')?.length || 0;
  
  const estimatedBudget = tasks?.reduce((sum, task) => sum + parseFloat(task.estimatedCost?.toString() || '0'), 0) || 0;
  const actualCost = tasks?.reduce((sum, task) => sum + parseFloat(task.actualCost?.toString() || '0'), 0) || 0;
  const avgProgress = totalTasks > 0 ? tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / totalTasks : 0;
  const budgetVariance = estimatedBudget > 0 ? ((actualCost - estimatedBudget) / estimatedBudget) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Task & Finance Metrics (Two-row layout) */}
      <Card className="bg-card">
        <CardContent className="p-6">
          <div className="space-y-4">
            {/* Row 1 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              {/* Tasks Group (Blue) */}
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-sm font-medium text-blue-700">Total Tasks</div>
                <div className="text-2xl font-bold text-blue-600">{totalTasks}</div>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-sm font-medium text-blue-700">Completed</div>
                <div className="text-2xl font-bold text-blue-600">{completedTasks}</div>
              </div>
              
              {/* Finance Group (Purple) */}
              <div className="bg-purple-50 rounded-lg p-3">
                <div className="text-sm font-medium text-purple-700">Est. Budget</div>
                <div className="text-xl font-bold text-purple-600">{formatCurrency(estimatedBudget)}</div>
              </div>
              <div className="bg-teal-50 rounded-lg p-3">
                <div className="text-sm font-medium text-teal-700">Avg Progress</div>
                <div className="text-2xl font-bold text-teal-600">{avgProgress.toFixed(0)}%</div>
              </div>
            </div>

            {/* Row 2 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              {/* Tasks continued */}
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-sm font-medium text-blue-700">At-Risk</div>
                <div className="text-2xl font-bold text-blue-600">{atRiskTasks}</div>
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <div className="text-sm font-medium text-blue-700">Overdue</div>
                <div className="text-2xl font-bold text-blue-600">{overdueTasks}</div>
              </div>
              
              {/* Finance continued */}
              <div className="bg-purple-50 rounded-lg p-3">
                <div className="text-sm font-medium text-purple-700">Actual Cost</div>
                <div className="text-xl font-bold text-purple-600">{formatCurrency(actualCost)}</div>
              </div>
              
              {/* More Metrics Toggle */}
              <div className="bg-gray-50 rounded-lg p-3 flex items-center justify-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMoreMetricsExpanded(!moreMetricsExpanded)}
                  className="text-gray-600 hover:text-gray-800"
                >
                  <MoreHorizontal className="h-4 w-4 mr-1" />
                  More metrics
                  <ChevronDown className={`h-3 w-3 ml-1 transition-transform ${moreMetricsExpanded ? 'rotate-180' : ''}`} />
                </Button>
              </div>
            </div>

            {/* More Metrics (Collapsible) */}
            {moreMetricsExpanded && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center pt-4 border-t">
                <div className="bg-purple-50 rounded-lg p-3">
                  <div className="text-sm font-medium text-purple-700">Budget Var</div>
                  <div className={`text-xl font-bold ${budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {budgetVariance > 0 ? '+' : ''}{budgetVariance.toFixed(1)}%
                  </div>
                </div>
                <div className="bg-teal-50 rounded-lg p-3">
                  <div className="text-sm font-medium text-teal-700">SPI</div>
                  <div className="text-xl font-bold text-teal-600">
                    {earnedValueMetrics?.schedulePerformanceIndex?.toFixed(2) || '0.00'}
                  </div>
                </div>
                <div className="bg-teal-50 rounded-lg p-3">
                  <div className="text-sm font-medium text-teal-700">CPI</div>
                  <div className="text-xl font-bold text-teal-600">
                    {earnedValueMetrics?.costPerformanceIndex?.toFixed(2) || '0.00'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Filters & Controls */}
      <Card className="bg-card">
        <CardContent className="p-4">
          <div className="space-y-4">
            {/* Task-level filters */}
            <div className="flex flex-wrap gap-2">
              <Button variant="default" size="sm">All Tasks</Button>
              <Button variant="outline" size="sm">At-Risk</Button>
              <Button variant="outline" size="sm">Overdue</Button>
              <Button variant="outline" size="sm">Active</Button>
              <Button variant="outline" size="sm">Completed</Button>
            </div>

            {/* Search & Controls */}
            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <div className="flex-1 max-w-sm">
                <Input
                  placeholder="Search tasks..."
                  className="w-full"
                />
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <Settings className="h-4 w-4 mr-1" />
                  Columns
                </Button>
                <Button variant="outline" size="sm">
                  <Eye className="h-4 w-4 mr-1" />
                  Sync Scroll
                </Button>
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-1" />
                  Export
                </Button>
                <Button variant="outline" size="sm">
                  <RotateCcw className="h-4 w-4 mr-1" />
                  Clear All
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// ============================================================================
// Detail View Component (Analytics + Strip + Grid/Gantt)
// ============================================================================

interface DetailViewProps extends ViewProps {
  scheduleMetrics: {
    criticalPathLength: number;
    totalFloat: number;
    parallelActivities: number;
    riskScore: number;
  };
  analyticsExpanded: boolean;
  setAnalyticsExpanded: (expanded: boolean) => void;
  moreMetricsExpanded: boolean;
  setMoreMetricsExpanded: (expanded: boolean) => void;
  openMetricDialog: (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => void;
}

const DetailView: React.FC<DetailViewProps> = ({ 
  tasks, 
  project, 
  earnedValueMetrics, 
  scheduleMetrics,
  analyticsExpanded,
  setAnalyticsExpanded,
  moreMetricsExpanded,
  setMoreMetricsExpanded,
  openMetricDialog
}) => {
  return (
    <div className="space-y-6">
      {/* Analytics Panel */}
      <AnalyticsPanel
        scheduleMetrics={scheduleMetrics}
        analyticsExpanded={analyticsExpanded}
        setAnalyticsExpanded={setAnalyticsExpanded}
        openMetricDialog={openMetricDialog}
      />

      {/* Detail View Strip */}
      <DetailViewStrip
        tasks={tasks}
        project={project}
        earnedValueMetrics={earnedValueMetrics}
        moreMetricsExpanded={moreMetricsExpanded}
        setMoreMetricsExpanded={setMoreMetricsExpanded}
      />

      {/* Grid/Gantt View Placeholder */}
      <Card className="bg-card">
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">
            <Layout className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium mb-2">Detail View Grid & Gantt</h3>
            <p className="text-sm">Grid and Gantt chart components will be integrated here</p>
          </div>
        </CardContent>
      </Card>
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
  
  // Schedule Metric Dialog State
  const [selectedMetric, setSelectedMetric] = useState<'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore' | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  
  // Analytics Panel State for Detail View
  const [analyticsExpanded, setAnalyticsExpanded] = useState(false);
  const [moreMetricsExpanded, setMoreMetricsExpanded] = useState(false);
  
  // Open metric dialog function
  const openMetricDialog = (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => {
    setSelectedMetric(metric);
    setShowDetails(false); // Reset collapsible state when opening new dialog
  };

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



          {/* View Switcher and Content */}
          <Card className="bg-card">
            <div className="px-6 border-b">
              <nav className="-mb-px flex space-x-6">
                {(['timeline', 'split3'] as ScheduleView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeView === view
                        ? 'border-primary text-primary'
                        : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                    }`}
                  >
                    {view === 'split3' ? 'Detail view' : 'Timeline'}
                  </button>
                ))}
              </nav>
            </div>
            
            <CardContent className="p-6">
              {activeView === 'timeline' && <TimelineView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'split3' && (
                <DetailView 
                  tasks={tasks} 
                  project={project} 
                  earnedValueMetrics={earnedValueMetrics}
                  scheduleMetrics={scheduleMetrics}
                  analyticsExpanded={analyticsExpanded}
                  setAnalyticsExpanded={setAnalyticsExpanded}
                  moreMetricsExpanded={moreMetricsExpanded}
                  setMoreMetricsExpanded={setMoreMetricsExpanded}
                  openMetricDialog={openMetricDialog}
                />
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
        showChatButton={false}
      />

      {/* AI Analysis Widget */}
      <AIBAR onClick={() => setShowAIDialog(true)} />

      {/* Schedule Metric Explanation Dialog */}
      <Dialog open={selectedMetric !== null} onOpenChange={() => setSelectedMetric(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {selectedMetric === 'criticalPath' && <Calculator className="w-5 h-5 text-red-500" />}
              {selectedMetric === 'totalFloat' && <Clock className="w-5 h-5 text-blue-500" />}
              {selectedMetric === 'parallelActivities' && <Activity className="w-5 h-5 text-purple-500" />}
              {selectedMetric === 'riskScore' && <AlertTriangle className="w-5 h-5 text-orange-500" />}
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <span>
                    {selectedMetric === 'criticalPath' && 'Critical Path Length'}
                    {selectedMetric === 'totalFloat' && 'Total Float'}
                    {selectedMetric === 'parallelActivities' && 'Parallel Activities'}
                    {selectedMetric === 'riskScore' && 'Risk Score'}
                  </span>
                  <span className={`text-2xl font-bold ${
                    selectedMetric === 'criticalPath' ? 'text-red-600' :
                    selectedMetric === 'totalFloat' ? 'text-blue-600' :
                    selectedMetric === 'parallelActivities' ? 'text-purple-600' :
                    'text-orange-600'
                  }`}>
                    {selectedMetric === 'criticalPath' && `${scheduleMetrics.criticalPathLength} days`}
                    {selectedMetric === 'totalFloat' && `${scheduleMetrics.totalFloat} days`}
                    {selectedMetric === 'parallelActivities' && scheduleMetrics.parallelActivities}
                    {selectedMetric === 'riskScore' && `${scheduleMetrics.riskScore.toFixed(1)}/10`}
                  </span>
                  <span className="text-sm font-mono bg-muted px-2 py-1 rounded">
                    {selectedMetric === 'criticalPath' && 'Max EF - Min ES'}
                    {selectedMetric === 'totalFloat' && 'Σ(LS - ES)'}
                    {selectedMetric === 'parallelActivities' && 'Active + At-Risk'}
                    {selectedMetric === 'riskScore' && '(At-Risk/Total) × 10'}
                  </span>
                </div>
              </div>
            </DialogTitle>
          </DialogHeader>

                    <div className="space-y-4">
            {/* Executive Summary */}
            <div className="p-4 bg-muted/50 rounded-lg">
              <p className="text-sm text-muted-foreground">
                {selectedMetric === 'criticalPath' && 'The longest sequence of dependent tasks that determines the minimum project duration. Any delay in critical path tasks will extend the entire project timeline.'}
                {selectedMetric === 'totalFloat' && 'The total schedule flexibility buffer available across all project tasks. Higher float provides more flexibility to absorb delays without impacting the project completion date.'}
                {selectedMetric === 'parallelActivities' && 'The number of tasks currently executing concurrently, indicating resource utilization and project complexity. Optimal parallel execution improves project velocity.'}
                {selectedMetric === 'riskScore' && 'A quantitative assessment of schedule delay probability based on the percentage of tasks currently at risk. Higher scores indicate greater likelihood of project delays.'}
              </p>
            </div>

            {/* Collapsible Step-by-Step Calculations */}
            <Collapsible open={showDetails} onOpenChange={setShowDetails}>
              <CollapsibleTrigger asChild>
                <Button variant="outline" className="w-full justify-between">
                  <span className="flex items-center gap-2">
                    <Calculator className="h-4 w-4" />
                    View Detailed Calculations
                  </span>
                  {showDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Card className="mt-4">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Calculator className="h-5 w-5" />
                      Step-by-Step Calculation
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                                             {selectedMetric === 'criticalPath' && (
                         <>
                           {(() => {
                             const cmpTasks = calculateCPM(tasks);
                             const criticalTasks = cmpTasks.filter(t => t.isCritical);
                             const maxEF = criticalTasks.length > 0 ? Math.max(...cmpTasks.map(t => t.ef)) : 0;
                             const minES = criticalTasks.length > 0 ? Math.min(...cmpTasks.map(t => t.es)) : 0;
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-red-600">Critical Path Analysis - Complete Task Breakdown:</div>
                                 
                                 {/* Show ALL critical tasks */}
                                 <div className="max-h-64 overflow-y-auto space-y-2">
                                   {criticalTasks.map((task, index) => {
                                     const originalTask = tasks.find(t => t.id === task.id);
                                     const taskDays = Math.ceil((new Date(originalTask!.endDate).getTime() - new Date(originalTask!.startDate).getTime()) / (1000 * 60 * 60 * 24));
                                     return (
                                       <div key={task.id} className="pl-4 border-l-2 border-red-600/30 bg-red-50/30 rounded-r p-2">
                                         <div className="flex justify-between items-center">
                                           <div className="font-medium text-red-700">{index + 1}. {originalTask?.name}</div>
                                           <div className="text-xs bg-red-100 px-2 py-1 rounded">
                                             {taskDays} days
                                           </div>
                                         </div>
                                         <div className="text-sm text-foreground mt-1">
                                           <div className="grid grid-cols-2 gap-2 text-xs">
                                             <div>Early Start: <strong>{task.es}</strong></div>
                                             <div>Early Finish: <strong>{task.ef}</strong></div>
                                             <div>Late Start: <strong>{task.ls}</strong></div>
                                             <div>Late Finish: <strong>{task.lf}</strong></div>
                                           </div>
                                         </div>
                                         <div className="text-xs text-muted-foreground mt-1 flex justify-between">
                                           <span>Float: <strong className="text-red-600">{task.float} days</strong> (Critical)</span>
                                           <span>Progress: <strong>{originalTask?.progressPercent || 0}%</strong></span>
                                         </div>
                                         {originalTask?.status === 'at-risk' && (
                                           <div className="text-xs text-red-600 font-semibold mt-1">
                                             ⚠️ AT RISK - Immediate attention required!
                                           </div>
                                         )}
                                       </div>
                                     );
                                   })}
                                 </div>

                                 {/* Critical Path Summary */}
                                 <div className="border-t pt-3 mt-3 bg-red-50 p-3 rounded">
                                   <div className="font-bold text-red-600 text-center mb-2">
                                     🎯 CRITICAL PATH LENGTH
                                   </div>
                                   <div className="text-center">
                                     <div className="text-lg font-mono">
                                       Max Early Finish ({maxEF}) - Min Early Start ({minES}) = <strong className="text-red-600">{maxEF - minES} days</strong>
                                     </div>
                                   </div>
                                 </div>

                                 {/* Critical Path Statistics */}
                                 <div className="grid grid-cols-2 gap-3 text-xs">
                                   <div className="bg-gray-50 p-2 rounded">
                                     <div className="font-semibold">Critical Tasks</div>
                                     <div className="text-red-600 font-bold">{criticalTasks.length} out of {tasks.length}</div>
                                     <div className="text-muted-foreground">({((criticalTasks.length / tasks.length) * 100).toFixed(1)}% of project)</div>
                                   </div>
                                   <div className="bg-gray-50 p-2 rounded">
                                     <div className="font-semibold">At-Risk Critical</div>
                                     <div className="text-red-600 font-bold">
                                       {criticalTasks.filter(ct => {
                                         const orig = tasks.find(t => t.id === ct.id);
                                         return orig?.status === 'at-risk';
                                       }).length}
                                     </div>
                                     <div className="text-muted-foreground">tasks need attention</div>
                                   </div>
                                 </div>

                                 {/* Management Insights */}
                                 <div className="text-xs text-muted-foreground mt-2 space-y-1 bg-amber-50 p-3 rounded">
                                   <div className="font-semibold text-amber-800">💡 Management Insights:</div>
                                   <div>🎯 Critical tasks have zero float - any delay directly impacts project completion</div>
                                   <div>📅 {criticalTasks.length} tasks determine your minimum project duration</div>
                                   <div>⚠️ Focus all management attention on critical path activities</div>
                                   <div>🔥 Any critical task delay = entire project delay</div>
                                   {criticalTasks.some(ct => {
                                     const orig = tasks.find(t => t.id === ct.id);
                                     return orig?.status === 'at-risk';
                                   }) && (
                                     <div className="text-red-600 font-semibold">🚨 URGENT: At-risk critical tasks require immediate intervention!</div>
                                   )}
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}

                       {selectedMetric === 'totalFloat' && (
                         <>
                           {(() => {
                             const cmpTasks = calculateCPM(tasks);
                             const totalFloat = cmpTasks.reduce((acc, task) => acc + task.float, 0);
                             const nonCriticalTasks = cmpTasks.filter(t => !t.isCritical);
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-blue-600">Total Float Calculation:</div>
                                 {nonCriticalTasks.slice(0, 3).map((task) => {
                                   const originalTask = tasks.find(t => t.id === task.id);
                                   return (
                                     <div key={task.id} className="pl-4 border-l-2 border-blue-600/30">
                                       <div className="font-medium">{originalTask?.name}:</div>
                                       <div className="text-foreground">
                                         Float = LS ({task.ls}) - ES ({task.es}) = {task.float} days
                                       </div>
                                     </div>
                                   );
                                 })}
                                 {nonCriticalTasks.length > 3 && (
                                   <div className="text-xs text-muted-foreground">... and {nonCriticalTasks.length - 3} more non-critical tasks</div>
                                 )}
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-blue-600">
                                     Total Float = {totalFloat.toFixed(1)} days across {tasks.length} tasks
                                   </div>
                                   <div className="text-xs text-muted-foreground mt-1 space-y-1">
                                     <div>📊 Average float per task: {(totalFloat / Math.max(tasks.length, 1)).toFixed(1)} days</div>
                                     <div>🔒 Critical tasks contribute 0 days to total float</div>
                                     <div>🎯 Higher float provides better schedule flexibility</div>
                                   </div>
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}

                       {selectedMetric === 'parallelActivities' && (
                         <>
                           {(() => {
                             const activeTasks = tasks.filter(t => t.status === 'active');
                             const atRiskTasks = tasks.filter(t => t.status === 'at-risk');
                             const totalParallel = activeTasks.length + atRiskTasks.length;
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-purple-600">Parallel Activities Calculation:</div>
                                 <div className="pl-4 border-l-2 border-purple-600/30">
                                   <div className="font-medium">Active Tasks:</div>
                                   {activeTasks.slice(0, 2).map((task) => (
                                     <div key={task.id} className="text-foreground pl-2">• {task.name}</div>
                                   ))}
                                   {activeTasks.length > 2 && (
                                     <div className="text-xs text-muted-foreground pl-2">... and {activeTasks.length - 2} more</div>
                                   )}
                                 </div>
                                 <div className="pl-4 border-l-2 border-purple-600/30">
                                   <div className="font-medium">At-Risk Tasks:</div>
                                   {atRiskTasks.slice(0, 2).map((task) => (
                                     <div key={task.id} className="text-foreground pl-2">• {task.name}</div>
                                   ))}
                                   {atRiskTasks.length > 2 && (
                                     <div className="text-xs text-muted-foreground pl-2">... and {atRiskTasks.length - 2} more</div>
                                   )}
                                 </div>
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-purple-600">
                                     Parallel Activities = {activeTasks.length} (Active) + {atRiskTasks.length} (At-Risk) = {totalParallel}
                                   </div>
                                   <div className="text-xs text-muted-foreground mt-1 space-y-1">
                                     <div>📈 Resource utilization: {((totalParallel / Math.max(tasks.length, 1)) * 100).toFixed(1)}%</div>
                                     <div>⚡ Optimal range: 2-5 concurrent activities</div>
                                     <div>🎯 Balance parallel work with resource capacity</div>
                                   </div>
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}

                       {selectedMetric === 'riskScore' && (
                         <>
                           {(() => {
                             const atRiskTasks = tasks.filter(t => t.status === 'at-risk');
                             const riskPercentage = (atRiskTasks.length / Math.max(tasks.length, 1)) * 100;
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-orange-600">Risk Score Calculation:</div>
                                 {atRiskTasks.slice(0, 3).map((task) => (
                                   <div key={task.id} className="pl-4 border-l-2 border-orange-600/30">
                                     <div className="font-medium">{task.name}:</div>
                                     <div className="text-foreground">
                                       Progress: {task.progressPercent || 0}% | Status: At-Risk
                                     </div>
                                   </div>
                                 ))}
                                 {atRiskTasks.length > 3 && (
                                   <div className="text-xs text-muted-foreground">... and {atRiskTasks.length - 3} more at-risk tasks</div>
                                 )}
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-orange-600">
                                     Risk Score = ({atRiskTasks.length} ÷ {tasks.length}) × 10 = {scheduleMetrics.riskScore.toFixed(1)}/10
                                   </div>
                                   <div className="text-xs text-muted-foreground mt-1 space-y-1">
                                     <div>📊 Risk percentage: {riskPercentage.toFixed(1)}%</div>
                                     <div>🎯 Target: Keep below 2.0 for healthy projects</div>
                                     <div>⚠️ Monitor at-risk tasks closely to prevent delays</div>
                                   </div>
                                 </div>
                               </div>
                             );
                           })()}
                         </>
                       )}
                     </div>
                   </CardContent>
                 </Card>
               </CollapsibleContent>
                            </Collapsible>
             </div>
          </DialogContent>
        </Dialog>
    </div>
  );
}