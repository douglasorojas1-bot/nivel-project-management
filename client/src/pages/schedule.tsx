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
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";

import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, GitBranch, ArrowRight, BarChart3, Calculator, Activity, AlertTriangle, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Grid3x3, Layout } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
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

// Executive Timeline View - Phase-Driven Hierarchy with Progressive Disclosure
const TimelineView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics }) => {
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set());
  const [showDetailsPanel, setShowDetailsPanel] = useState(false);
  
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const today = new Date();
  const projectRange = projectEnd.getTime() - projectStart.getTime();
  
  // Executive-focused metrics (decision-driven)
  const executiveMetrics = useMemo(() => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'complete').length;
    const percentComplete = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    
    const daysElapsed = Math.max(0, Math.ceil((today.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
    const totalDays = Math.ceil(projectRange / (1000 * 60 * 60 * 24));
    const daysRemaining = Math.max(0, totalDays - daysElapsed);
    
    const scheduleProgress = totalDays > 0 ? Math.round((daysElapsed / totalDays) * 100) : 0;
    const isAheadOfSchedule = percentComplete > scheduleProgress;
    const budgetVariance = earnedValueMetrics ? 
      Math.round(((earnedValueMetrics.earnedValue - earnedValueMetrics.actualCost) / earnedValueMetrics.earnedValue) * 100) : 0;
    
    return {
      percentComplete,
      daysRemaining,
      scheduleStatus: isAheadOfSchedule ? 'ahead' : scheduleProgress - percentComplete > 10 ? 'behind' : 'on-track',
      budgetVariance
    };
  }, [tasks, today, projectStart, projectRange, earnedValueMetrics]);

  // Group tasks into logical phases with clear hierarchy
  const phases = useMemo(() => {
    const phaseGroups = [
      { 
        id: 'planning', 
        name: 'Planning Phase', 
        description: 'Permits and project planning',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('planning'))
      },
      { 
        id: 'construction', 
        name: 'Construction Phase', 
        description: 'Demolition and structural work',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('demolition') || t.name.toLowerCase().includes('structural'))
      },
      { 
        id: 'systems', 
        name: 'Systems Phase', 
        description: 'MEP and infrastructure installation',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('mep') || t.name.toLowerCase().includes('installation'))
      },
      { 
        id: 'finishing', 
        name: 'Finishing Phase', 
        description: 'Interior finishes and inspections',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('interior') || t.name.toLowerCase().includes('finish'))
      }
    ];

    return phaseGroups.map(phase => {
      const phaseTasks = phase.tasks.length > 0 ? phase.tasks : tasks.filter((_, i) => i % 4 === phaseGroups.indexOf(phase));
      const completedTasks = phaseTasks.filter(t => t.status === 'complete').length;
      const totalTasks = phaseTasks.length;
      const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
      
      let status: 'complete' | 'active' | 'future' = 'future';
      if (progress === 100) status = 'complete';
      else if (phaseTasks.some(t => t.status === 'active' || t.status === 'at-risk')) status = 'active';
      
      return {
        ...phase,
        tasks: phaseTasks,
        progress,
        status,
        completedTasks,
        totalTasks
      };
    });
  }, [tasks]);

  const togglePhaseExpansion = (phaseId: string) => {
    const newExpanded = new Set(expandedPhases);
    if (newExpanded.has(phaseId)) {
      newExpanded.delete(phaseId);
    } else {
      newExpanded.add(phaseId);
    }
    setExpandedPhases(newExpanded);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'text-green-600 bg-green-50';
      case 'active': return 'text-blue-600 bg-blue-50';
      case 'future': return 'text-gray-500 bg-gray-50';
      default: return 'text-gray-500 bg-gray-50';
    }
  };

  const getPhaseStatusColor = (status: string) => {
    switch (status) {
      case 'complete': return 'border-green-500 bg-green-50';
      case 'active': return 'border-blue-500 bg-blue-50';
      case 'future': return 'border-gray-300 bg-gray-50';
      default: return 'border-gray-300 bg-gray-50';
    }
  };

  return (
    <div className="space-y-6">
      {/* Executive Summary - Decision-focused metrics only */}
      <div className="bg-card border border-border rounded-lg p-6">
        <h3 className="text-lg font-semibold text-foreground mb-4">Project Status</h3>
        <div className="grid grid-cols-3 gap-6">
          <div className="text-center">
            <div className="text-2xl font-bold text-foreground">{executiveMetrics.percentComplete}%</div>
            <div className="text-sm text-muted-foreground">Complete</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-foreground">{executiveMetrics.daysRemaining}</div>
            <div className="text-sm text-muted-foreground">Days Remaining</div>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${
              executiveMetrics.budgetVariance >= 0 ? 'text-green-600' : 'text-red-600'
            }`}>
              {executiveMetrics.budgetVariance >= 0 ? '+' : ''}{executiveMetrics.budgetVariance}%
            </div>
            <div className="text-sm text-muted-foreground">Budget Variance</div>
          </div>
        </div>
      </div>

      {/* Phase Timeline - Progressive disclosure with clear hierarchy */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">Project Phases</h3>
          <div className="text-sm text-muted-foreground">
            Click phases to view detailed tasks
          </div>
        </div>

        {phases.map((phase, index) => (
          <div key={phase.id} className="space-y-2">
            {/* Phase Header - 1.4rem typography, full opacity */}
            <div 
              className={`cursor-pointer transition-all duration-200 rounded-lg border-2 p-4 hover:shadow-md ${getPhaseStatusColor(phase.status)}`}
              onClick={() => togglePhaseExpansion(phase.id)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded-full ${
                    phase.status === 'complete' ? 'bg-green-500' :
                    phase.status === 'active' ? 'bg-blue-500' : 'bg-gray-400'
                  } flex-shrink-0`} />
                  <div>
                    <h4 className="text-xl font-semibold text-foreground">{phase.name}</h4>
                    <p className="text-sm text-muted-foreground mt-1">{phase.description}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <div className="text-lg font-semibold text-foreground">{phase.progress}%</div>
                    <div className="text-sm text-muted-foreground">{phase.completedTasks}/{phase.totalTasks} tasks</div>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-muted-foreground transition-transform duration-200 ${
                    expandedPhases.has(phase.id) ? 'rotate-180' : ''
                  }`} />
                </div>
              </div>
              
              {/* Phase Progress Bar */}
              <div className="mt-3">
                <div className="w-full h-3 bg-muted rounded-full">
                  <div 
                    className={`h-full rounded-full transition-all duration-300 ${
                      phase.status === 'complete' ? 'bg-green-500' :
                      phase.status === 'active' ? 'bg-blue-500' : 'bg-gray-400'
                    }`}
                    style={{ width: `${phase.progress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Expanded Task Details - 0.9rem typography, 60% opacity when collapsed */}
            {expandedPhases.has(phase.id) && (
              <div className="ml-6 space-y-2 border-l-2 border-border pl-6">
                {phase.tasks.map((task) => (
                  <div key={task.id} className="bg-card border border-border rounded-md p-3 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-2 h-2 rounded-full ${
                          task.status === 'complete' ? 'bg-green-500' :
                          task.status === 'active' ? 'bg-blue-500' :
                          task.status === 'at-risk' ? 'bg-red-500' : 'bg-gray-400'
                        } flex-shrink-0`} />
                        <span className="text-sm font-medium text-foreground">{task.name}</span>
                      </div>
                      <div className="flex items-center space-x-3">
                        <div className={`text-xs px-2 py-1 rounded-full ${getStatusColor(task.status)}`}>
                          {task.status}
                        </div>
                        <span className="text-sm text-muted-foreground">{task.progressPercent || 0}%</span>
                      </div>
                    </div>
                    
                    {/* Task Progress Bar */}
                    <div className="mt-2">
                      <div className="w-full h-1.5 bg-muted rounded-full">
                        <div 
                          className={`h-full rounded-full ${
                            task.status === 'complete' ? 'bg-green-500' :
                            task.status === 'active' ? 'bg-blue-500' :
                            task.status === 'at-risk' ? 'bg-red-500' : 'bg-gray-400'
                          }`}
                          style={{ width: `${task.progressPercent || 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Performance Details Link - Hidden by default */}
      <div className="pt-4 border-t border-border">
        <button 
          onClick={() => setShowDetailsPanel(!showDetailsPanel)}
          className="text-sm text-primary hover:text-primary/80 font-medium"
        >
          {showDetailsPanel ? 'Hide' : 'View'} Performance Details
        </button>
        
        {showDetailsPanel && (
          <div className="mt-4 p-4 bg-muted rounded-lg space-y-2">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Schedule Performance:</span>
                <span className={`ml-2 font-medium ${
                  executiveMetrics.scheduleStatus === 'ahead' ? 'text-green-600' :
                  executiveMetrics.scheduleStatus === 'behind' ? 'text-red-600' : 'text-blue-600'
                }`}>
                  {executiveMetrics.scheduleStatus === 'ahead' ? 'Ahead of Schedule' :
                   executiveMetrics.scheduleStatus === 'behind' ? 'Behind Schedule' : 'On Track'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">SPI:</span>
                <span className="ml-2 font-medium text-foreground">
                  {earnedValueMetrics?.schedulePerformanceIndex?.toFixed(2) || '0.00'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">CPI:</span>
                <span className="ml-2 font-medium text-foreground">
                  {earnedValueMetrics?.costPerformanceIndex?.toFixed(2) || '0.00'}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Critical Issues:</span>
                <span className="ml-2 font-medium text-red-600">
                  {tasks.filter(t => t.status === 'at-risk').length}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================

const Split3View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, updateTask }) => {
  // Required hooks for the component
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // States for split view controls
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [dateRangeFilter, setDateRangeFilter] = useState({start: '', end: ''});
  const [syncScroll, setSyncScroll] = useState(true);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set([
    'name', 'startDate', 'endDate', 'duration', 'progressPercent', 'status', 'estimatedCost', 'actualCost'
  ]));
  
  // Panel states
  const [isGridCollapsed, setIsGridCollapsed] = useState(false);
  const [isGanttCollapsed, setIsGanttCollapsed] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  
  // Cell editing states
  const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValue, setEditValue] = useState('');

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
    if (columnKey === 'name') return;
    
    const newVisibleColumns = new Set(visibleColumns);
    if (newVisibleColumns.has(columnKey)) {
      newVisibleColumns.delete(columnKey);
    } else {
      newVisibleColumns.add(columnKey);
    }
    setVisibleColumns(newVisibleColumns);
  };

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

  // Panel management functions
  const toggleGridPanel = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setIsGridCollapsed(!isGridCollapsed);
    if (!isGridCollapsed && isGanttCollapsed) {
      setIsGanttCollapsed(false);
    }
    setTimeout(() => setIsAnimating(false), 300);
  };

  const toggleGanttPanel = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setIsGanttCollapsed(!isGanttCollapsed);
    if (!isGanttCollapsed && isGridCollapsed) {
      setIsGridCollapsed(false);
    }
    setTimeout(() => setIsAnimating(false), 300);
  };

  const handlePanelResize = () => {
    // Panel resize logic would go here
  };

  // Filter functions
  const clearAllFilters = () => {
    setSearchTerm('');
    setActiveFilters([]);
    setDateRangeFilter({start: '', end: ''});
  };

  // Grid and Gantt content components
  const GridViewContent = () => (
    <div className="h-full overflow-auto">
      <div className="min-w-full">
        {/* Grid content would go here - simplified for now */}
        <div className="text-center py-8 text-muted-foreground">
          Grid View Component
        </div>
      </div>
    </div>
  );

  const GanttViewContent = () => (
    <div className="h-full overflow-auto">
      {/* Gantt content would go here - simplified for now */}
      <div className="text-center py-8 text-muted-foreground">
        Gantt View Component
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Analytics Header */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-sm font-medium text-muted-foreground">Total Tasks</div>
          <div className="text-2xl font-bold text-foreground">{tasks.length}</div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-sm font-medium text-muted-foreground">Completed</div>
          <div className="text-2xl font-bold text-green-600">
            {tasks.filter(t => t.status === 'complete').length}
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-sm font-medium text-muted-foreground">At Risk</div>
          <div className="text-2xl font-bold text-red-600">
            {tasks.filter(t => t.status === 'at-risk').length}
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="text-sm font-medium text-muted-foreground">Budget Variance</div>
          <div className="text-2xl font-bold text-foreground">
            {earnedValueMetrics?.costVariance ? 
              `$${(earnedValueMetrics.costVariance / 1000).toFixed(1)}k` : 
              '$0k'
            }
          </div>
        </div>
      </div>

      {/* Control Bar */}
      <div className="flex flex-wrap items-center gap-4 p-4 bg-muted rounded-lg">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="px-3 py-2 border border-border rounded-md text-sm"
          />
          <button
            onClick={clearAllFilters}
            className="px-3 py-2 text-sm border border-border rounded-md hover:bg-muted-foreground/10"
          >
            Clear Filters
          </button>
        </div>
        
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={syncScroll}
              onChange={(e) => setSyncScroll(e.target.checked)}
            />
            Sync Scroll
          </label>
        </div>

        <button
          onClick={() => setShowColumnSettings(!showColumnSettings)}
          className="px-3 py-2 text-sm border border-border rounded-md hover:bg-muted-foreground/10"
        >
          Columns
        </button>

        {!isGridCollapsed && (
          <button
            onClick={toggleGridPanel}
            className="px-3 py-2 text-sm border border-border rounded-md hover:bg-muted-foreground/10"
          >
            Hide Grid
          </button>
        )}

        {!isGanttCollapsed && (
          <button
            onClick={toggleGanttPanel}
            className="px-3 py-2 text-sm border border-border rounded-md hover:bg-muted-foreground/10"
          >
            Hide Gantt
          </button>
        )}
      </div>

      {/* Split Panel Layout */}
      <div className="flex h-96 border border-border rounded-lg overflow-hidden">
        {!isGridCollapsed && (
          <div className={`${isGanttCollapsed ? 'w-full' : 'w-1/2'} border-r border-border transition-all duration-300`}>
            <div className="p-3 border-b border-border bg-muted">
              <h3 className="font-medium text-foreground">Grid View</h3>
            </div>
            <GridViewContent />
          </div>
        )}

        {!isGanttCollapsed && (
          <div className={`${isGridCollapsed ? 'w-full' : 'w-1/2'} transition-all duration-300`}>
            <div className="p-3 border-b border-border bg-muted">
              <h3 className="font-medium text-foreground">Gantt View</h3>
            </div>
            <GanttViewContent />
          </div>
        )}

        {isGridCollapsed && isGanttCollapsed && (
          <div className="w-full flex items-center justify-center">
            <div className="text-center">
              <p className="text-muted-foreground mb-4">Both panels are hidden</p>
              <div className="space-x-2">
                <button
                  onClick={toggleGridPanel}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
                >
                  Show Grid
                </button>
                <button
                  onClick={toggleGanttPanel}
                  className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
                >
                  Show Gantt
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// SCHEDULE PAGE COMPONENT
// ============================================================================

interface SchedulePageProps {
  params: {
    id: string;
  };
}

export default function SchedulePage({ params }: SchedulePageProps) {
  const projectId = parseInt(params.id);
  const [activeView, setActiveView] = useState<ScheduleView>('timeline');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Data fetching
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
  });

  const { data: project } = useQuery<Project>({
    queryKey: ['/api/projects', projectId],
    enabled: !!projectId,
  });

  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: ['/api/projects', projectId, 'tasks'],
    enabled: !!projectId,
  });

  const { data: earnedValueMetrics } = useQuery({
    queryKey: ['/api/projects', projectId, 'earned-value'],
    enabled: !!projectId,
  });

  // Task update mutation
  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, updates }: { taskId: number; updates: Partial<Task> }) => {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error('Failed to update task');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'tasks'] });
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'earned-value'] });
    },
  });

  const updateTask = (taskId: number, updates: Partial<Task>) => {
    return updateTaskMutation.mutateAsync({ taskId, updates });
  };

  if (!project) {
    return <div className="p-6 text-center">Loading project...</div>;
  }

  const tabs = [
    { id: 'timeline' as const, label: 'Timeline' },
    { id: 'split3' as const, label: 'Detail view' },
  ];

  const viewNames = {
    timeline: 'Timeline',
    split3: 'Detail view',
  };

  const renderContent = () => {
    switch (activeView) {
      case 'timeline':
        return <TimelineView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} updateTask={updateTask} />;
      case 'split3':
        return <Split3View tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} updateTask={updateTask} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex items-center space-x-4">
            <Link href="/dashboard" className="flex items-center text-muted-foreground hover:text-foreground">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Link>
            <div className="text-lg font-semibold text-foreground">
              Schedule: {project.name}
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <select 
              value={projectId} 
              onChange={(e) => window.location.href = `/schedule/${e.target.value}`}
              className="px-3 py-1 border border-border rounded-md text-sm bg-background"
            >
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <ThemeToggle />
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center text-primary-foreground text-sm font-medium">
                JD
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-border bg-card">
        <div className="px-6">
          <div className="flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id)}
                className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                  activeView === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-muted-foreground/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        <div className="mb-4">
          <h1 className="text-2xl font-bold text-foreground">
            {viewNames[activeView]}
          </h1>
        </div>
        {renderContent()}
      </div>
      
      <AIBAR onClick={() => {}} />
    </div>
  );
}
