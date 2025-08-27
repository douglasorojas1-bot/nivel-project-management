import React, { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useProjectStore } from "@/stores/projectStore";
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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Building2, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, TrendingDown, GitBranch, ArrowRight, BarChart3, Calculator, Activity, AlertTriangle, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Grid3x3, Layout, Info, CheckCircle2, Play, Target, Check, Zap, LayoutGrid, Grid3X3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Calendar as UiCalendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { KeyMilestones } from "@/components/key-milestones";
import { calculateTaskStatus, calculateEnhancedTaskMetrics, getStatusBadgeVariant } from '@/lib/task-status';


// Define the types for our views and props
type ScheduleView = 'timeline2' | 'split3' | 'calendar';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  headerless?: boolean;
  gridId?: string;
  openScheduleCardDialog?: (card: 'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining') => void;
  openDetailCardDialog?: (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance') => void;
  openMetricDialog?: (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => void;
}

// ============================================================================
// Child View Components
// ============================================================================

// Network Diagram View removed per user request to avoid component linking errors

// Advanced Gantt Chart View - Simplified Implementation
const GanttView: React.FC<ViewProps> = ({ tasks, project, headerless = false, gridId = "default" }) => {
  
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
        <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold mb-2 text-gray-900">Gantt Chart</h3>
              <div className="text-sm text-gray-600">
                Project duration: {Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gantt Chart */}
      <div className={`border border-gray-200 rounded-lg overflow-hidden ${headerless ? 'border-t-0 rounded-t-none' : ''}`}>
        {/* Timeline Header */}
        <div className="bg-gray-50 border-b border-gray-200" style={{ height: '48px' }}>
          <div className="flex h-full">
            <div className="w-64 p-3 border-r border-gray-200 bg-white font-medium flex items-center text-gray-900">Task Name</div>
            <div className="flex-1 relative p-3 flex items-center">
              {monthHeaders.map((header, index) => (
                <div 
                  key={index}
                  className="absolute top-0 h-full flex items-center"
                  style={{ left: `${header.position}%` }}
                >
                  <div className="w-px h-full bg-gray-200"></div>
                  <div className="absolute top-1 text-xs text-gray-600 whitespace-nowrap ml-1">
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
        </div>

        {/* Task Rows */}
        <div className="bg-white relative">
          {tasks.map((task, index) => {
            // CRITICAL FIX: Calculate current status for React key uniqueness  
            const currentStatus = calculateTaskStatus(task, new Date());
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
            const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100);
            
            return (
              <div key={`${gridId}-${task.id}-${currentStatus}`} className={`flex border-b border-gray-200 hover:bg-gray-50 relative`} style={{ height: '60px' }}>
                <div className="w-64 py-3 px-4 border-r border-gray-200 flex flex-col justify-center">
                  <div className="font-medium text-sm truncate text-gray-900">{task.name}</div>
                  <div className="text-xs text-gray-600 truncate">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                </div>
                
                <div className="flex-1 relative flex items-center" style={{ height: '60px' }}>
                  {/* Task Bar Background */}
                  <div 
                    className="absolute h-6 rounded bg-gray-100 border border-gray-300 shadow-sm z-20 transition-all duration-200"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {/* Progress Fill */}
                    <div 
                      className={`h-full rounded transition-all duration-300 ${
                        calculateTaskStatus(task, new Date()) === 'complete' ? 'bg-green-500' :
                        calculateTaskStatus(task, new Date()) === 'active' ? 'bg-blue-500' :
                        calculateTaskStatus(task, new Date()) === 'at-risk' ? 'bg-red-500' :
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
                      calculateTaskStatus(task, new Date()) === 'complete' ? 'bg-green-200' :
                      calculateTaskStatus(task, new Date()) === 'active' ? 'bg-blue-200' :
                      calculateTaskStatus(task, new Date()) === 'at-risk' ? 'bg-red-200 animate-pulse' :
                      'bg-gray-200'
                    }`}></div>
                  </div>
                  
                  {/* Task Duration Label - Show on hover for long tasks */}
                  {width > 20 && (
                    <div 
                      className="absolute text-xs text-gray-600 opacity-0 hover:opacity-100 transition-opacity duration-200 pointer-events-none"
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

// [REMOVED] TimelineView component - deleted per user request

// Enhanced Editable Grid View (Spreadsheet-like)

const GridView: React.FC<ViewProps> = ({ tasks, project, updateTask, headerless = false, gridId = "default" }) => {
  // Core editing state
  const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValues, setEditValues] = useState<{[key: string]: any}>({});
  // Status dropdowns removed - status is now calculated automatically
  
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
    'name', 'startDate', 'endDate', 'status', 'duration', 'progressPercent', 'estimatedCost', 'actualCost'
  ]));

  // Hooks
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Available columns configuration with inline editing rules
  const allColumns = [
    { key: 'name', label: 'Task Name', type: 'text', editable: false, locked: true }, // LOCKED - never editable
    { key: 'startDate', label: 'Start Date', type: 'date', editable: true },
    { key: 'endDate', label: 'End Date', type: 'date', editable: true },
    { key: 'duration', label: 'Duration (Days)', type: 'calculated', editable: true }, // Can be edited to auto-adjust end date
    { key: 'progressPercent', label: 'Progress %', type: 'number', editable: true },
    { key: 'estimatedCost', label: 'Est. Cost', type: 'currency', editable: true },
    { key: 'actualCost', label: 'Actual Cost', type: 'currency', editable: true },
    { key: 'status', label: 'Status', type: 'calculated', editable: false, readOnly: true }, // READ-ONLY - calculated
    { key: 'daysRemaining', label: 'Days Left', type: 'calculated', dynamic: true },
    { key: 'budgetVariance', label: 'Budget Var %', type: 'calculated', dynamic: true },
    { key: 'scheduleVariance', label: 'Schedule Var', type: 'calculated', dynamic: true },
    { key: 'riskScore', label: 'Risk Score', type: 'calculated', dynamic: true },
    { key: 'completionDate', label: 'Est. Completion', type: 'calculated', dynamic: true },
    { key: 'riskLevel', label: 'Risk Level', type: 'calculated' }
  ];

  // Enhanced task calculations - ALL DYNAMIC
  const enhancedTasks = useMemo(() => {
    const today = new Date();
    return tasks.map(task => {
      const startDate = new Date(task.startDate);
      const endDate = new Date(task.endDate);
      const progress = task.progressPercent || 0;
      const estimatedCost = parseFloat(task.estimatedCost?.toString() || '0') || 0;
      const actualCost = parseFloat(task.actualCost?.toString() || '0') || 0;
      
      // Duration calculation
      const duration = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      
      // Days remaining calculation
      const daysRemaining = progress >= 100 ? 0 : Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      
      // Budget variance calculation
      const budgetVariance = estimatedCost > 0 ? 
        ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
      
      // Schedule variance calculation
      const daysTotal = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const daysElapsed = Math.ceil((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const expectedProgress = Math.min(100, Math.max(0, (daysElapsed / daysTotal) * 100));
      const scheduleVariance = progress - expectedProgress;
      
      // Dynamic status calculation
      let dynamicStatus = 'scheduled';
      if (progress >= 100) {
        dynamicStatus = 'complete';
      } else if (today > endDate && progress < 100) {
        dynamicStatus = 'at-risk';
      } else if (progress < expectedProgress - 15) { // 15% tolerance
        dynamicStatus = 'at-risk';
      } else if (progress > 0 && today >= startDate) {
        dynamicStatus = 'active';
      }
      
      // Risk score calculation
      let riskScore = 0;
      if (today > endDate && progress < 100) riskScore += 40; // Overdue
      if (scheduleVariance < -20) riskScore += 30;
      else if (scheduleVariance < -10) riskScore += 20;
      if (budgetVariance > 20) riskScore += 30;
      else if (budgetVariance > 10) riskScore += 20;
      riskScore = Math.min(100, riskScore);
      
      // Risk level calculation
      let riskLevel = 'low';
      if (riskScore > 60) riskLevel = 'high';
      else if (riskScore > 30) riskLevel = 'medium';
      
      // Completion date estimation
      let completionDate = endDate;
      if (progress < 100 && progress > 0 && daysElapsed > 0) {
        const progressRate = progress / daysElapsed;
        const daysToComplete = progressRate > 0 ? (100 - progress) / progressRate : 999;
        completionDate = new Date(today.getTime() + daysToComplete * 24 * 60 * 60 * 1000);
      }

      return {
        ...task,
        status: dynamicStatus, // Override with dynamic status
        duration,
        daysRemaining,
        budgetVariance,
        scheduleVariance,
        riskLevel,
        riskScore,
        expectedProgress,
        completionDate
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
    const completedTasks = filteredTasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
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
        setFilters({ status: 'at-risk' });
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
    // BLOCK EDITING FOR STATUS AND ALL CALCULATED FIELDS
    if (field === 'status' || field === 'duration' || field === 'daysRemaining' || field === 'budgetVariance' || field === 'scheduleVariance' || field === 'riskScore' || field === 'completionDate' || field === 'riskLevel') {
      return; // Completely prevent editing of calculated fields
    }
    try {
      setEditingCell({ taskId, field });
      setEditValues({ [`${taskId}-${field}`]: currentValue || '' });
    } catch (error) {
      console.error('Error handling cell click:', error);
    }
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
    try {
      if (!dateString) return '';
      return new Date(dateString).toISOString().split('T')[0];
    } catch (error) {
      console.error('Error formatting date for input:', error);
      return '';
    }
  };
  const renderEditableCell = (task: any, field: string, value: any) => {
    const isEditing = editingCell?.taskId === task.id && editingCell?.field === field;
    const key = `${task.id}-${field}`;

    if (isEditing) {
      if (field === 'startDate' || field === 'endDate') {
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
      } else if (field !== 'status') {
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
      const currentStatus = calculateTaskStatus(task, new Date());
      if (currentStatus === 'complete') return 'bg-green-50 hover:bg-green-100 dark:bg-green-950 dark:hover:bg-green-900';
      if (currentStatus === 'active') return 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 dark:hover:bg-blue-900';
      if (currentStatus === 'at-risk') return 'bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900';
      if (currentStatus === 'scheduled') return 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800';
      return 'hover:bg-muted/20'; // fallback
    };
    // Enhanced display with conditional formatting
    const cellContent = (() => {
      if (field === 'startDate' || field === 'endDate') {
        return (
          <input
            type="date"
            className="w-full px-2 py-1 border rounded text-xs bg-white cursor-pointer"
            value={formatDateForInput(value)}
            onClick={(e) => e.stopPropagation()}
            onChange={async (e) => {
              e.stopPropagation();
              const newValue = new Date(e.target.value).toISOString();
              setEditValues({ [`${task.id}-${field}`]: newValue });
              
              try {
                const response = await fetch(`/api/projects/${project.id}/tasks/${task.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ [field]: newValue })
                });

                if (!response.ok) throw new Error('Failed to update task');
                
                await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
                await queryClient.invalidateQueries({ queryKey: [`/api/projects/${project.id}/dashboard`] });
                
                toast({
                  title: "Date Updated",
                  description: `${field === 'startDate' ? 'Start' : 'End'} date updated successfully`,
                });
                
              } catch (error) {
                console.error('Error updating date:', error);
                toast({
                  title: "Update Failed",
                  description: "Failed to update date. Please try again.",
                  variant: "destructive",
                });
              }
            }}
          />
        );
      } else if (field === 'progressPercent') {
        return (
          <input
            type="number"
            min="0"
            max="100"
            className="w-full px-2 py-1 border rounded text-xs bg-white cursor-pointer"
            value={value || 0}
            onClick={(e) => e.stopPropagation()}
            onChange={async (e) => {
              e.stopPropagation();
              const newValue = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
              setEditValues({ [`${task.id}-${field}`]: newValue });
              
              try {
                const response = await fetch(`/api/projects/${project.id}/tasks/${task.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ progressPercent: newValue })
                });

                if (!response.ok) throw new Error('Failed to update task');
                
                await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
                await queryClient.invalidateQueries({ queryKey: [`/api/projects/${project.id}/dashboard`] });
                
                toast({
                  title: "Progress Updated",
                  description: `Progress set to ${newValue}%`,
                });
                
              } catch (error) {
                console.error('Error updating progress:', error);
                toast({
                  title: "Update Failed",
                  description: "Failed to update progress. Please try again.",
                  variant: "destructive",
                });
              }
            }}
          />
        );
      } else if (field === 'status') {
        // CALCULATED STATUS - NO EDITING ALLOWED
        const today = new Date();
        const startDate = new Date(task.startDate);
        const endDate = new Date(task.endDate);
        const progress = task.progressPercent || 0;
        
        let statusConfig = {
          label: 'scheduled',
          display: 'Scheduled',
          bgColor: 'bg-gray-100',
          textColor: 'text-gray-700',
          borderColor: 'border-gray-300',
          icon: Clock
        };
        
        if (progress >= 100) {
          statusConfig = {
            label: 'complete',
            display: 'Complete',
            bgColor: 'bg-green-100',
            textColor: 'text-green-800',
            borderColor: 'border-green-300',
            icon: CheckCircle2
          };
        } else if (today > endDate && progress < 100) {
          statusConfig = {
            label: 'at-risk',
            display: 'At Risk',
            bgColor: 'bg-red-100',
            textColor: 'text-red-800',
            borderColor: 'border-red-300',
            icon: AlertTriangle
          };
        } else if (progress > 0) {
          statusConfig = {
            label: 'active',
            display: 'Active',
            bgColor: 'bg-blue-100',
            textColor: 'text-blue-800',
            borderColor: 'border-blue-300',
            icon: Play
          };
        }
        
        const StatusIcon = statusConfig.icon;
        
        return (
          <div className="flex justify-center">
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${statusConfig.bgColor} ${statusConfig.textColor} ${statusConfig.borderColor}`}>
              <StatusIcon className="w-3 h-3 mr-1.5" />
              {statusConfig.display}
            </span>
          </div>
        );
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        return (
          <input
            type="number"
            step="0.01"
            className="w-full px-2 py-1 border rounded text-xs bg-white cursor-pointer"
            value={value || 0}
            onClick={(e) => e.stopPropagation()}
            onChange={async (e) => {
              e.stopPropagation();
              const newValue = parseFloat(e.target.value) || 0;
              setEditValues({ [`${task.id}-${field}`]: newValue });
              
              try {
                const response = await fetch(`/api/projects/${project.id}/tasks/${task.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ [field]: newValue })
                });

                if (!response.ok) throw new Error('Failed to update task');
                
                await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
                await queryClient.invalidateQueries({ queryKey: [`/api/projects/${project.id}/dashboard`] });
                
                toast({
                  title: "Cost Updated",
                  description: `${field === 'estimatedCost' ? 'Estimated' : 'Actual'} cost set to ${formatCurrency(newValue)}`,
                });
                
              } catch (error) {
                console.error('Error updating cost:', error);
                toast({
                  title: "Update Failed",
                  description: "Failed to update cost. Please try again.",
                  variant: "destructive",
                });
              }
            }}
          />
        );
      } else if (field === 'duration') {
        return (
          <div className="text-center text-xs">
            {task.duration} days
          </div>
        );
      } else if (field === 'daysRemaining') {
        const dayColor = task.daysRemaining < 0 ? 'text-red-600 font-bold' :
                        task.daysRemaining < 3 ? 'text-yellow-600 font-semibold' : 
                        task.daysRemaining > 5 ? 'text-green-600' : 'text-gray-600';
        return (
          <div className={`text-center text-xs ${dayColor}`}>
            {task.daysRemaining < 0 ? `${Math.abs(task.daysRemaining)} days overdue` : 
             task.progressPercent >= 100 ? 'Complete' : `${task.daysRemaining} days`}
          </div>
        );
      } else if (field === 'budgetVariance') {
        const variance = task.budgetVariance || 0;
        const varColor = variance > 0 ? 'text-red-600' : variance < 0 ? 'text-green-600' : 'text-gray-600';
        return (
          <div className={`text-center text-xs font-medium ${varColor}`}>
            {variance > 0 ? '+' : ''}{variance.toFixed(1)}%
          </div>
        );
      } else if (field === 'scheduleVariance') {
        const schedVar = task.scheduleVariance || 0;
        if (task.progressPercent >= 100) {
          return <div className="text-center text-xs text-green-600">Complete</div>;
        }
        const varColor = schedVar < -15 ? 'text-red-600' : schedVar > 15 ? 'text-green-600' : 'text-gray-600';
        return (
          <div className={`text-center text-xs font-medium ${varColor}`}>
            {schedVar > 0 ? `${Math.abs(schedVar).toFixed(0)}% ahead` : 
             schedVar < 0 ? `${Math.abs(schedVar).toFixed(0)}% behind` : 'On track'}
          </div>
        );
      } else if (field === 'riskScore') {
        const risk = task.riskScore || 0;
        const riskColor = risk > 60 ? 'text-red-600' : risk > 30 ? 'text-yellow-600' : 'text-green-600';
        return (
          <div className={`text-center text-xs font-medium ${riskColor}`}>
            {risk}%
          </div>
        );
      } else if (field === 'completionDate') {
        const completion = task.completionDate ? new Date(task.completionDate) : new Date(task.endDate);
        const isDelayed = completion > new Date(task.endDate);
        return (
          <div className={`text-center text-xs ${isDelayed ? 'text-red-600' : ''}`}>
            {formatDate(completion)}
          </div>
        );
      } else if (field === 'riskLevel') {
        const riskColor = task.riskLevel === 'high' ? 'border-red-300 bg-red-50' :
                         task.riskLevel === 'medium' ? 'border-yellow-300 bg-yellow-50' :
                         'border-green-300 bg-green-50';
        return (
          <div className={`px-2 py-1 border rounded text-xs font-medium text-center ${riskColor}`}>
            {task.riskLevel ? task.riskLevel.charAt(0).toUpperCase() + task.riskLevel.slice(1) : 'Low'}
          </div>
        );
      } else if (field === 'name') {
        return (
          <input
            type="text"
            className="w-full px-2 py-1 border rounded text-xs bg-white cursor-pointer font-medium"
            value={value || ''}
            onClick={(e) => e.stopPropagation()}
            onChange={async (e) => {
              e.stopPropagation();
              const newValue = e.target.value;
              setEditValues({ [`${task.id}-${field}`]: newValue });
              
              // Debounce the API call
              setTimeout(async () => {
                try {
                  const response = await fetch(`/api/projects/${project.id}/tasks/${task.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name: newValue })
                  });

                  if (!response.ok) throw new Error('Failed to update task');
                  
                  await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
                  await queryClient.invalidateQueries({ queryKey: [`/api/projects/${project.id}/dashboard`] });
                  
                  toast({
                    title: "Task Name Updated",
                    description: `Task renamed to "${newValue}"`,
                  });
                  
                } catch (error) {
                  console.error('Error updating task name:', error);
                  toast({
                    title: "Update Failed",
                    description: "Failed to update task name. Please try again.",
                    variant: "destructive",
                  });
                }
              }, 500);
            }}
          />
        );
      } else {
        return value || '';
      }
    })();

    return (
      <div
        className="px-3 py-2 rounded min-h-[36px] flex items-center transition-colors duration-150"
        onClick={field === 'progressPercent' || field === 'estimatedCost' || field === 'actualCost' || field === 'startDate' || field === 'endDate' || field === 'name' || field === 'status' || field === 'duration' || field === 'daysRemaining' || field === 'budgetVariance' || field === 'scheduleVariance' || field === 'riskScore' || field === 'completionDate' || field === 'riskLevel' ? undefined : () => handleCellClick(task.id, field, value)}
      >
        {cellContent}
      </div>
    );
  };
  return (
    <div className="space-y-6">
      {/* Enhanced Header with Controls */}
      {!headerless && (
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-xl font-semibold mb-2 text-gray-900">Advanced Task Grid</h3>
            <p className="text-sm text-gray-600">
              Full-featured project management with filtering, bulk operations, and real-time analytics
            </p>
          </div>
          <div className="flex space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </Button>
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowColumnSettings(!showColumnSettings)}
                className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
              >
                <Settings className="w-4 h-4" />
                <span>Columns</span>
              </Button>
              
              {showColumnSettings && (
                <div className="absolute right-0 top-10 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4 w-64">
                  <h4 className="font-semibold mb-3 text-sm text-gray-900">Visible Columns</h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {allColumns.map(column => (
                      <label key={column.key} className="flex items-center space-x-2 text-sm">
                        <input
                          type="checkbox"
                          checked={visibleColumns.has(column.key)}
                          onChange={() => toggleColumnVisibility(column.key)}
                          className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600"
                        />
                        <span className="text-gray-700">{column.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-200">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowColumnSettings(false)}
                      className="w-full rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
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
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Total Tasks</div>
            <div className="text-lg font-bold text-blue-600">{analytics.totalTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Completed</div>
            <div className="text-lg font-bold text-green-600">{analytics.completedTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">At Risk</div>
            <div className="text-lg font-bold text-red-600">{analytics.atRiskTasks}</div>
            <div className="text-xs text-gray-400">Risk level = high</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Overdue</div>
            <div className="text-lg font-bold text-red-800">{analytics.overdueTasks}</div>
            <div className="text-xs text-gray-400">Days remaining &lt; 0</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Est. Budget</div>
            <div className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalEstimated)}</div>
            <div className="text-xs text-gray-400">Sum of all estimates</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Actual Cost</div>
            <div className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalActual)}</div>
            <div className="text-xs text-gray-400">Sum of all actuals</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Avg Progress</div>
            <div className="text-lg font-bold text-blue-600">{analytics.avgProgress.toFixed(0)}%</div>
            <div className="text-xs text-gray-400">Sum ÷ {tasks.length} tasks</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Budget Var</div>
            <div className={`text-lg font-bold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {analytics.budgetVariance.toFixed(1)}%
            </div>
            <div className="text-xs text-gray-400">(Actual - Est) ÷ Est</div>
          </div>
        </div>

        {/* Quick Filter Buttons */}
        <div className="flex flex-wrap gap-2 mb-3">
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('at-risk')}
            className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
          >
            <AlertCircle className="w-3 h-3" />
            <span>At Risk</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('overdue')}
            className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
          >
            <Clock className="w-3 h-3" />
            <span>Overdue</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('active')}
            className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
          >
            <Users className="w-3 h-3" />
            <span>Active</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('completed')}
            className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
          >
            <CheckSquare className="w-3 h-3" />
            <span>Completed</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('all')}
            className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
          >
            <TrendingUp className="w-3 h-3" />
            <span>All Tasks</span>
          </Button>
        </div>

        {/* Filter and Search Controls */}
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="flex-1 min-w-64">
            <div className="relative">
                              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search tasks..."
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-900 placeholder:text-gray-500 focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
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
              className="px-3 py-2 border border-gray-300 rounded text-sm w-36 bg-white text-gray-900"
              value={dateRangeFilter.start}
              onChange={(e) => setDateRangeFilter({...dateRangeFilter, start: e.target.value})}
            />
            <input
              type="date"
              placeholder="End date"
              className="px-3 py-2 border border-gray-300 rounded text-sm w-36 bg-white text-gray-900"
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
            className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
          >
            Clear All
          </Button>
        </div>
      </div>
      )}

      {/* Enhanced Bulk Actions Panel */}
      {selectedTasks.size > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                              <CheckSquare className="w-4 h-4 text-blue-600" />
              <span className="text-sm font-medium text-blue-600">
                  {selectedTasks.size} task{selectedTasks.size !== 1 ? 's' : ''} selected
                </span>
              </div>
              <div className="flex space-x-2">
                <Button 
                  size="sm" 
                  onClick={() => bulkUpdateStatus('complete')}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckSquare className="w-3 h-3" />}
                  <span>Complete</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkUpdateStatus('active')}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />}
                  <span>Active</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(7)}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Calendar className="w-3 h-3" />}
                  <span>+7 Days</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(-7)}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center space-x-1"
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
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1000px]">
            <thead className="bg-gray-50 border-b-2 border-gray-200">
              <tr style={{ height: '48px' }}>
                <th className="w-12 py-3 px-4 sticky left-0 bg-gray-50 z-10" style={{ height: '48px', verticalAlign: 'middle' }}>
                  <button 
                    onClick={handleSelectAll}
                    className="p-1 rounded hover:bg-gray-100 transition-colors"
                  >
                    {selectAll ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4 text-gray-400" />}
                  </button>
                </th>
                {allColumns.filter(col => visibleColumns.has(col.key)).map((column, index) => (
                  <th
                    key={column.key}
                    className={`text-left py-3 px-4 font-semibold border-r border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors ${
                      index === 0 ? 'sticky left-12 bg-gray-50 z-10' : ''
                    }`}
                    style={{ height: '48px', verticalAlign: 'middle' }}
                    onClick={() => handleSort(column.key)}
                  >
                    <div className="flex items-center space-x-1">
                      <span className="text-gray-900">{column.label}</span>
                      {sortConfig?.key === column.key && (
                        sortConfig.direction === 'asc' ? 
                        <ChevronUp className="w-4 h-4 text-blue-600" /> : 
                        <ChevronDown className="w-4 h-4 text-blue-600" />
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
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <td colSpan={allColumns.filter(col => visibleColumns.has(col.key)).length + 1} className="p-3 font-semibold text-gray-900">
                        {groupName} ({groupTasks.length} tasks)
                      </td>
                    </tr>
                  )}
                  {groupTasks.map((task: any, index: number) => {
                    // CRITICAL FIX: Calculate current status for React key uniqueness
                    const currentStatus = calculateTaskStatus(task, new Date());
                    
                    const rowColor = task.riskLevel === 'high' ? 'bg-red-50 hover:bg-red-100 border-l-4 border-red-500' :
                                   task.riskLevel === 'medium' ? 'bg-yellow-50 hover:bg-yellow-100 border-l-4 border-yellow-500' :
                                   calculateTaskStatus(task, new Date()) === 'complete' ? 'bg-green-50 hover:bg-green-100 border-l-4 border-green-500' :
                                   task.daysRemaining < 0 ? 'bg-red-100 hover:bg-red-200 border-l-4 border-red-500' :
                                   'hover:bg-gray-50 border-l-4 border-transparent';
                    
                    return (
                      <tr 
                        key={`${gridId}-${task.id}-${currentStatus}`} 
                        className={`border-b border-gray-200 transition-all duration-200 ${rowColor} group ${
                          selectedTasks.has(task.id) ? 'ring-2 ring-blue-200 bg-blue-50' : ''
                        }`}
                        style={{ height: '60px' }}
                      >
                        <td className="py-3 px-4 sticky left-0 bg-white z-10" style={{ height: '60px', verticalAlign: 'middle' }}>
                          <button 
                            onClick={() => handleTaskSelection(task.id)}
                            className="p-1 rounded hover:bg-gray-100 transition-colors"
                          >
                            {selectedTasks.has(task.id) ? 
                                              <CheckSquare className="w-4 h-4 text-blue-600" /> :
                <Square className="w-4 h-4 group-hover:text-blue-600 text-gray-400" />
                            }
                          </button>
                        </td>
                        {allColumns.filter(col => visibleColumns.has(col.key)).map((column, index) => (
                          <td 
                            key={column.key} 
                            className={`border-r border-gray-200 py-3 px-4 ${
                              index === 0 ? 'sticky left-12 bg-white z-10' : ''
                            } ${editingCell?.taskId === task.id && editingCell?.field === column.key ? 'ring-2 ring-blue-300' : ''}`}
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
                          <div className="p-8 text-center text-gray-600">
            <p>No tasks match your current filters.</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-2 rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm"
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
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-600">
          <div>
            <p className="font-semibold mb-1 text-gray-900">Editing:</p>
            <p>Click any cell to edit inline. Press Enter to save, Escape to cancel.</p>
          </div>
          <div>
            <p className="font-semibold mb-1 text-gray-900">Selection:</p>
            <p>Use checkboxes to select multiple tasks for bulk operations.</p>
          </div>
          <div>
            <p className="font-semibold mb-1 text-gray-900">Filtering:</p>
            <p>Use search, date ranges, and grouping to focus on specific tasks.</p>
          </div>
        </div>
      </div>
      
      {/* Enhanced Status Bar */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                        <div className="flex items-center justify-between text-xs text-gray-600">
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
                              <Filter className="w-3 h-3 text-blue-600" />
              <span className="text-blue-600 font-medium">Filters active</span>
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
  
  // Panel collapse states for split view
  const [isGanttCollapsed, setIsGanttCollapsed] = useState(false);
  const [isGridCollapsed, setIsGridCollapsed] = useState(false);
  
  // Toggle functions for panels
  const toggleGanttPanel = () => setIsGanttCollapsed(!isGanttCollapsed);
  const toggleGridPanel = () => setIsGridCollapsed(!isGridCollapsed);
  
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

  // Enhanced task calculations using centralized status system
  const enhancedTasks = useMemo(() => {
    const today = new Date();
    return tasks.map(task => {
      const enhancedMetrics = calculateEnhancedTaskMetrics(task, today);
      return {
        ...task,
        ...enhancedMetrics
      };
    });
  }, [tasks]);

  // Analytics for split view header
  const analytics = useMemo(() => {
    const totalTasks = enhancedTasks.length;
    const completedTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const overdueTasks = enhancedTasks.filter(t => t.daysRemaining < 0 && calculateTaskStatus(t, new Date()) !== 'complete').length;
    const upcomingTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'scheduled').length;
    
    const totalEstimated = enhancedTasks.reduce((sum, t) => sum + parseFloat(t.estimatedCost || '0'), 0);
    const totalActual = enhancedTasks.reduce((sum, t) => sum + parseFloat(t.actualCost || '0'), 0);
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
      
      if (splitFilters.status && calculateTaskStatus(task, new Date()) !== splitFilters.status) return false;
      if (splitFilters.risk && calculateTaskStatus(task, new Date()) !== 'at-risk') return false;
      if (splitFilters.overdue && task.daysRemaining >= 0) return false;
      if (splitFilters.active && calculateTaskStatus(task, new Date()) !== 'active') return false;
      if (splitFilters.completed && calculateTaskStatus(task, new Date()) !== 'complete') return false;
      
      return true;
    });
  }, [enhancedTasks, splitSearchTerm, splitFilters]);

  // Split View Header Component
  const SplitViewHeader = () => (
    <div className="bg-white border-b border-gray-200 p-4 space-y-4">
      {/* Title and Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Advanced Task Grid</h3>
          <p className="text-sm text-gray-600">Full-featured project management with filtering, bulk operations, and real-time analytics</p>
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
            className={`text-xs ${syncScroll ? 'text-blue-600' : 'text-gray-600'}`}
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
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{analytics.totalTasks}</div>
          <div className="text-xs text-gray-600">Total Tasks</div>
        </div>
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{analytics.completedTasks}</div>
          <div className="text-xs text-gray-600">Completed</div>
        </div>
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{analytics.overdueTasks}</div>
          <div className="text-xs text-gray-600">Overdue</div>
        </div>
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{analytics.upcomingTasks}</div>
          <div className="text-xs text-gray-600">Upcoming</div>
        </div>
      </div>

      {/* Budget Analytics */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{formatCurrency(analytics.totalEstimated)}</div>
          <div className="text-xs text-gray-600">Est. Budget</div>
        </div>
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{formatCurrency(analytics.totalActual)}</div>
          <div className="text-xs text-gray-600">Actual Cost</div>
        </div>
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="text-lg font-semibold text-gray-900">{analytics.avgProgress.toFixed(0)}%</div>
          <div className="text-xs text-gray-600">Avg Progress</div>
        </div>
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className={`text-lg font-semibold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
            {analytics.budgetVariance > 0 ? '+' : ''}{analytics.budgetVariance.toFixed(1)}%
          </div>
          <div className="text-xs text-gray-600">Budget Var</div>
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
            <Search className="w-3 h-3 absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-7 pr-3 py-1 text-xs border border-gray-300 rounded-md bg-white text-gray-900"
            />
          </div>
        </div>
      </div>
    </div>
  );

  // Enhanced Split Grid View Component with comprehensive inline editing
  const SplitGridView = () => {
    const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
    const [editValue, setEditValue] = useState<string>('');
    const [pendingSaves, setPendingSaves] = useState<Map<number, Partial<Task>>>(new Map());
    const { recalculateTaskStatus, batchUpdateTasks } = useProjectStore();
    const { toast } = useToast();

    // Available columns configuration with inline editing rules
    const allColumns = [
      { key: 'name', label: 'Task Name', type: 'text', editable: false, locked: true },
      { key: 'startDate', label: 'Start Date', type: 'date', editable: true },
      { key: 'endDate', label: 'End Date', type: 'date', editable: true },
      { key: 'duration', label: 'Duration (Days)', type: 'calculated', editable: true },
      { key: 'progressPercent', label: 'Progress %', type: 'number', editable: true },
      { key: 'estimatedCost', label: 'Est. Cost', type: 'currency', editable: true },
      { key: 'actualCost', label: 'Actual Cost', type: 'currency', editable: true },
      { key: 'status', label: 'Status', type: 'calculated', editable: false, readOnly: true },
    ];

    // Batch save timer - saves after 500ms of inactivity
    const batchSaveTimer = useRef<NodeJS.Timeout>();

    const triggerBatchSave = useCallback(() => {
      if (batchSaveTimer.current) {
        clearTimeout(batchSaveTimer.current);
      }
      
      batchSaveTimer.current = setTimeout(() => {
        if (pendingSaves.size > 0) {
          const updates = Array.from(pendingSaves.entries()).map(([id, data]) => ({ id, data }));
          batchUpdateTasks(updates);
          setPendingSaves(new Map());
          console.log('🔄 Batch saved', updates.length, 'task updates');
        }
      }, 500);
    }, [pendingSaves, batchUpdateTasks]);

    const handleCellEdit = async (taskId: number, field: string, value: string) => {
      try {
        const updateData: any = {};
        
        // Enhanced value conversion with validation
        if (field === 'progressPercent') {
          const numValue = Math.max(0, Math.min(100, parseFloat(value) || 0));
          updateData[field] = numValue;
        } else if (field === 'estimatedCost' || field === 'actualCost') {
          const numValue = parseFloat(value.replace(/[^\d.]/g, '')) || 0;
          if (numValue < 0) {
            toast({ title: "Invalid Value", description: "Cost cannot be negative", variant: "destructive" });
            return;
          }
          updateData[field] = numValue.toString();
        } else if (field === 'duration') {
          const days = Math.max(1, parseInt(value) || 1);
          updateData.duration = days;
          // Auto-adjust end date based on start date + duration
          const task = tasks.find(t => t.id === taskId);
          if (task) {
            const startDate = new Date(task.startDate);
            const newEndDate = new Date(startDate.getTime() + (days * 24 * 60 * 60 * 1000));
            updateData.endDate = newEndDate.toISOString();
          }
        } else if (field === 'startDate' || field === 'endDate') {
          updateData[field] = new Date(value).toISOString();
        } else {
          updateData[field] = value;
        }

        // Add to pending saves for batch processing
        const existing = pendingSaves.get(taskId) || {};
        setPendingSaves(new Map(pendingSaves.set(taskId, { ...existing, ...updateData })));
        
        // Immediate store update for instant UI feedback
        if (updateTask) {
          updateTask(taskId, updateData);
        }
        
        // Trigger recalculation immediately for status/color updates
        recalculateTaskStatus(taskId);
        
        // Trigger batch save
        triggerBatchSave();
        
        setEditingCell(null);
        toast({ title: "Task Updated", description: `${field} updated successfully` });
      } catch (error) {
        console.error('Failed to update task:', error);
        toast({ title: "Update Failed", description: "Could not update task", variant: "destructive" });
      }
    };

    const handleCellClick = (taskId: number, field: string, currentValue: any, column: any) => {
      // Only allow editing for explicitly editable columns
      if (column.editable && !column.locked && !column.readOnly) {
        try {
          setEditingCell({ taskId, field });
          setEditValue(currentValue?.toString() || '');
        } catch (error) {
          console.error('Error handling cell click in SplitGridView:', error);
        }
      }
    };

    const handleKeyPress = (e: React.KeyboardEvent, taskId: number, field: string) => {
      if (e.key === 'Enter') {
        handleCellEdit(taskId, field, editValue);
      } else if (e.key === 'Escape') {
        setEditingCell(null);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        // Move to next editable cell
        const currentTask = tasks.find(t => t.id === taskId);
        const currentColumnIndex = allColumns.filter(col => col.editable).findIndex(c => c.key === field);
        const nextColumn = allColumns.filter(col => col.editable)[currentColumnIndex + 1];
        if (nextColumn && nextColumn.editable) {
          setEditingCell({ taskId, field: nextColumn.key });
          setEditValue('');
        }
      }
    };
    return (
      <div className="h-full flex flex-col bg-white">
        {/* Grid Content */}
        <div 
          ref={gridScrollRef}
          onScroll={handleGridScroll}
          className="flex-1 overflow-auto"
        >
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 border-b border-gray-200 z-10">
              <tr>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Task Name</th>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Start Date</th>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Duration</th>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Progress</th>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Status</th>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Est. Cost</th>
                <th className="text-left py-3 px-4 font-medium text-gray-900">Actual Cost</th>
              </tr>
            </thead>
            <tbody>
              {filteredSplitTasks.map((task) => {
                // CRITICAL FIX: Calculate current status for React key uniqueness
                const currentStatus = calculateTaskStatus(task, new Date());
                return (
                  <tr 
                    key={`split3-grid-${task.id}-${currentStatus}`}
                  data-task-id={task.id}
                  className={`task-grid-row border-b hover:bg-muted/50 cursor-pointer transition-colors ${
                    highlightedTaskId === task.id ? 'bg-primary/10 ring-2 ring-primary/20' : ''
                  } ${
                    (task as any).rowColor || 'row-gray'
                  }`}
                  onMouseEnter={() => handleTaskHover(task.id)}
                  onMouseLeave={() => handleTaskHover(null)}
                  onClick={() => scrollToTask(task.id)}
                >
                  <td 
                    className="py-3 px-4 font-medium locked-column"
                    title="Task names are locked and cannot be edited here"
                  >
                    {task.name}
                  </td>
                  <td className="py-3 px-4 text-muted-foreground">{formatDate(task.startDate)}</td>
                  <td className="py-3 px-4 text-muted-foreground">{task.duration} days</td>
                  <td 
                    className="py-3 px-4 inline-edit-cell"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCellClick(task.id, 'progressPercent', task.progressPercent, { editable: true });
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
                      calculateTaskStatus(task, new Date()) === 'complete' ? 'default' :
                      calculateTaskStatus(task, new Date()) === 'active' ? 'secondary' :
                      calculateTaskStatus(task, new Date()) === 'at-risk' ? 'destructive' :
                      'outline'
                    } className="text-xs">
                      {calculateTaskStatus(task, new Date())}
                    </Badge>
                  </td>
                  <td 
                    className="py-3 px-4 text-muted-foreground cursor-text"
                    onClick={(e) => {
                      e.stopPropagation();
                      const column = allColumns.find(col => col.key === 'estimatedCost');
                      handleCellClick(task.id, 'estimatedCost', task.estimatedCost, column);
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
                      formatCurrency(parseFloat(task.estimatedCost || '0'))
                    )}
                  </td>
                  <td 
                    className="py-3 px-4 text-muted-foreground cursor-text"
                    onClick={(e) => {
                      e.stopPropagation();
                      const column = allColumns.find(col => col.key === 'actualCost');
                      handleCellClick(task.id, 'actualCost', task.actualCost, column);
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
                      formatCurrency(parseFloat(task.actualCost || '0'))
                    )}
                  </td>
                  </tr>
                );
              })}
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
        <div className="bg-gray-50 border-b border-gray-200">
          <div className="h-12 relative">
            {monthHeaders.map((header, index) => (
              <div 
                key={index}
                className="absolute top-0 h-full flex items-center"
                style={{ left: `${header.position}%` }}
              >
                <div className="w-px h-full bg-gray-200"></div>
                <div className="absolute top-1 text-xs text-gray-600 whitespace-nowrap ml-1">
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
          className="flex-1 overflow-auto bg-white"
        >
          {filteredSplitTasks.map((task) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const startPosition = ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100;
            const taskWidth = ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100;

            // CRITICAL FIX: Calculate current status for React key uniqueness
            const currentStatus = calculateTaskStatus(task, new Date());
            
            return (
              <div 
                key={`split3-gantt-${task.id}-${currentStatus}`}
                data-task-id={task.id}
                className={`relative h-12 border-b hover:bg-muted/50 transition-colors ${
                  highlightedTaskId === task.id ? 'bg-primary/10 ring-2 ring-primary/20' : ''
                }`}
                onMouseEnter={() => handleTaskHover(task.id)}
                onMouseLeave={() => handleTaskHover(null)}
                onClick={() => scrollToTask(task.id)}
              >
                <div 
                  className={`absolute top-2 h-8 rounded ${getTaskColor(calculateTaskStatus(task, new Date()))} shadow-sm cursor-pointer transition-all hover:shadow-md`}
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

      {/* Stacked Layout - Gantt on top, Task Grid below */}
      <div className="space-y-4">
        {!isGanttCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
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
            {/* Compact Controls (above charts) */}
            <div className="flex flex-wrap items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Button size="sm" variant={activeFilters.length ? "outline" : "default"} onClick={() => setActiveFilters([])}>All</Button>
                <Button size="sm" variant={activeFilters.includes('at-risk') ? "default" : "outline"} onClick={() => applyQuickFilter('at-risk')}>At Risk</Button>
                <Button size="sm" variant={activeFilters.includes('overdue') ? "default" : "outline"} onClick={() => applyQuickFilter('overdue')}>Overdue</Button>
                <Button size="sm" variant={activeFilters.includes('active') ? "default" : "outline"} onClick={() => applyQuickFilter('active')}>Active</Button>
                <Button size="sm" variant={activeFilters.includes('completed') ? "default" : "outline"} onClick={() => applyQuickFilter('completed')}>Completed</Button>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Columns</Button>
                <div className="relative">
                  <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-6 pr-3 py-1 text-xs border border-border rounded bg-background text-foreground"
                  />
                </div>
              </div>
            </div>
            <div className="h-[420px]">
              <SplitGanttView />
            </div>
          </div>
        )}

        {!isGridCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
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
            {/* Compact Controls (above charts) */}
            <div className="flex flex-wrap items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Button size="sm" variant={(!activeFilters || activeFilters.length === 0) ? "default" : "outline"} onClick={() => setActiveFilters([])}>All</Button>
                <Button size="sm" variant={activeFilters?.includes('at-risk') ? "default" : "outline"} onClick={() => applyQuickFilter('at-risk')}>At Risk</Button>
                <Button size="sm" variant={activeFilters?.includes('overdue') ? "default" : "outline"} onClick={() => applyQuickFilter('overdue')}>Overdue</Button>
                <Button size="sm" variant={activeFilters?.includes('active') ? "default" : "outline"} onClick={() => applyQuickFilter('active')}>Active</Button>
                <Button size="sm" variant={activeFilters?.includes('completed') ? "default" : "outline"} onClick={() => applyQuickFilter('completed')}>Completed</Button>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Columns</Button>
                <div className="relative">
                  <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={splitSearchTerm}
                    onChange={(e) => setSplitSearchTerm(e.target.value)}
                    className="pl-6 pr-3 py-1 text-xs border border-border rounded bg-background text-foreground"
                  />
                </div>
              </div>
            </div>
            <div className="max-h-[calc(100vh-520px)] overflow-auto">
              <SplitGridView />
            </div>
          </div>
        )}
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
  
  // Panel collapse states
  const [isGanttCollapsed, setIsGanttCollapsed] = useState(false);
  const [isGridCollapsed, setIsGridCollapsed] = useState(false);
  
  // Toggle functions for panels
  const toggleGanttPanel = () => setIsGanttCollapsed(!isGanttCollapsed);
  const toggleGridPanel = () => setIsGridCollapsed(!isGridCollapsed);

  // Hooks
  const { toast } = useToast();

  // Enhance tasks with calculated metrics - CRITICAL FIX
  const enhancedTasks = useMemo(() => {
    return tasks.map(task => {
      const metrics = calculateEnhancedTaskMetrics(task, new Date());
      return {
        ...task,
        status: metrics.status,
        rowColor: metrics.rowColor,
        duration: metrics.duration,
        daysRemaining: metrics.daysRemaining,
        scheduleVariance: metrics.scheduleVariance,
        budgetVariance: metrics.budgetVariance,
        riskScore: metrics.riskScore,
        riskLevel: metrics.riskLevel,
        completionDate: metrics.completionDate
      };
    });
  }, [tasks]);

  // Export functionality
  const exportToCSV = () => {
    const headers = ['Task Name', 'Start Date', 'End Date', 'Progress %', 'Status', 'Est. Cost', 'Actual Cost'];
    const csvData = enhancedTasks.map(task => [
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



  // Analytics calculations (simplified from GridView)
  const analytics = useMemo(() => {
    const totalTasks = enhancedTasks.length;
    const completedTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const atRiskTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const overdueTasks = enhancedTasks.filter(t => new Date(t.endDate) < new Date() && calculateTaskStatus(t, new Date()) !== 'complete').length;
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
    return enhancedTasks.filter(task => {
      // Search filter
      if (searchTerm && !task.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      
      // Quick filters with debugging for Timeline 2
      if (activeFilters.includes('at-risk') && calculateTaskStatus(task, new Date()) !== 'at-risk') return false;
      if (activeFilters.includes('overdue') && (new Date(task.endDate) >= new Date() || calculateTaskStatus(task, new Date()) === 'complete')) return false;
      if (activeFilters.includes('active')) {
        const status = calculateTaskStatus(task, new Date());
        console.log(`🎯 TIMELINE 2 DEBUG - Task: ${task.name || 'UNNAMED'}, Calculated Status: ${status}, Raw Status: ${task.status}, Progress: ${task.progressPercent}%`);
        if (status !== 'active') return false;
      }
      if (activeFilters.includes('completed') && calculateTaskStatus(task, new Date()) !== 'complete') return false;
      
      // Date range filter
      if (dateRangeFilter.start && new Date(task.startDate) < new Date(dateRangeFilter.start)) return false;
      if (dateRangeFilter.end && new Date(task.endDate) > new Date(dateRangeFilter.end)) return false;
      
      return true;
    });
  }, [enhancedTasks, searchTerm, activeFilters, dateRangeFilter]);

  // Grid without header component for Split view - call GridView directly without its header
  const GridViewContent: React.FC = () => (
    <div className="h-full">
      <GridView 
        tasks={filteredTasks} 
        project={project} 
        earnedValueMetrics={earnedValueMetrics} 
        updateTask={updateTask}
        headerless={true}
        gridId="split-grid-left"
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
        gridId="split-gantt-right"
      />
    </div>
  );
  return (
    <div className="h-full space-y-4">
      {/* Complete Grid Header Above Split Panels */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-4">
        {/* Title and Action Buttons */}
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-lg font-semibold mb-1 text-gray-900">Advanced Task Grid</h3>
            <p className="text-sm text-gray-600">Full-featured project management with filtering, bulk operations, and real-time analytics</p>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 flex items-center space-x-1"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </Button>
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowColumnSettings(!showColumnSettings)}
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 flex items-center space-x-1"
              >
                <Settings className="w-4 h-4" />
                <span>Columns</span>
              </Button>
              
              {showColumnSettings && (
                <div className="absolute right-0 top-10 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4 w-64">
                  <h4 className="font-semibold mb-3 text-sm text-gray-900">Visible Columns</h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Task Name</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Start Date</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">End Date</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Duration (Days)</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Progress %</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Status</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Est. Cost</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Actual Cost</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Days Left</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Budget Var %</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Schedule Var</span>
                    </label>
                    <label className="flex items-center space-x-2 text-sm">
                      <input type="checkbox" defaultChecked className="rounded border-gray-300 bg-white checked:bg-blue-600 checked:border-blue-600" />
                      <span className="text-gray-700">Risk Level</span>
                    </label>
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-200">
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
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Total Tasks</div>
            <div className="text-lg font-bold text-blue-600">{analytics.totalTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Completed</div>
            <div className="text-lg font-bold text-green-600">{analytics.completedTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">At Risk</div>
            <div className="text-lg font-bold text-red-600">{analytics.atRiskTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Overdue</div>
            <div className="text-lg font-bold text-red-800">{analytics.overdueTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Est. Budget</div>
            <div className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalEstimated)}</div>
            <div className="text-xs text-gray-400">Sum of all estimates</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Actual Cost</div>
            <div className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalActual)}</div>
            <div className="text-xs text-gray-400">Sum of all actuals</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Avg Progress</div>
            <div className="text-lg font-bold text-blue-600">{analytics.avgProgress.toFixed(0)}%</div>
            <div className="text-xs text-gray-400">Sum ÷ {tasks.length} tasks</div>
          </div>
          <div className="bg-white p-3 rounded border border-gray-200 shadow-sm">
            <div className="text-xs font-medium text-gray-600">Budget Var</div>
            <div className={`text-lg font-bold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {analytics.budgetVariance.toFixed(1)}%
            </div>
            <div className="text-xs text-gray-400">(Actual - Est) ÷ Est</div>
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

      {/* Stacked Layout - Gantt on top, Task Grid below */}
      <div className="space-y-4">
        {!isGanttCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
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
            {/* Compact Controls (above charts) */}
            <div className="flex flex-wrap items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Button size="sm" variant={activeFilters.length ? "outline" : "default"} onClick={() => setActiveFilters([])}>All</Button>
                <Button size="sm" variant={activeFilters.includes('at-risk') ? "default" : "outline"} onClick={() => applyQuickFilter('at-risk')}>At Risk</Button>
                <Button size="sm" variant={activeFilters.includes('overdue') ? "default" : "outline"} onClick={() => applyQuickFilter('overdue')}>Overdue</Button>
                <Button size="sm" variant={activeFilters.includes('active') ? "default" : "outline"} onClick={() => applyQuickFilter('active')}>Active</Button>
                <Button size="sm" variant={activeFilters.includes('completed') ? "default" : "outline"} onClick={() => applyQuickFilter('completed')}>Completed</Button>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Columns</Button>
                <div className="relative">
                  <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-6 pr-3 py-1 text-xs border border-border rounded bg-background text-foreground"
                  />
                </div>
              </div>
            </div>
            <div className="h-[420px]">
              <GanttViewContent />
            </div>
          </div>
        )}

        {!isGridCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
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
            {/* Compact Controls (above charts) */}
            <div className="flex flex-wrap items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Button size="sm" variant={(!activeFilters || activeFilters.length === 0) ? "default" : "outline"} onClick={() => setActiveFilters([])}>All</Button>
                <Button size="sm" variant={activeFilters?.includes('at-risk') ? "default" : "outline"} onClick={() => applyQuickFilter('at-risk')}>At Risk</Button>
                <Button size="sm" variant={activeFilters?.includes('overdue') ? "default" : "outline"} onClick={() => applyQuickFilter('overdue')}>Overdue</Button>
                <Button size="sm" variant={activeFilters?.includes('active') ? "default" : "outline"} onClick={() => applyQuickFilter('active')}>Active</Button>
                <Button size="sm" variant={activeFilters?.includes('completed') ? "default" : "outline"} onClick={() => applyQuickFilter('completed')}>Completed</Button>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Columns</Button>
                <div className="relative">
                  <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search tasks..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-6 pr-3 py-1 text-xs border border-border rounded bg-background text-foreground"
                  />
                </div>
              </div>
            </div>
            <div className="max-h-[calc(100vh-520px)] overflow-auto">
              <GridViewContent />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
// ============================================================================
// Split 3 View - Enhanced Split View with Advanced Collapse/Expand Features
// ============================================================================

const Split3View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, updateTask, openDetailCardDialog, openMetricDialog }) => {
  
  // States for split view controls
  const [searchTerm, setSearchTerm] = useState('');
  const [splitSearchTerm, setSplitSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [syncScroll, setSyncScroll] = useState(true);
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [isAnalyticsExpanded, setIsAnalyticsExpanded] = useState(false);
  const [isBudgetExpanded, setIsBudgetExpanded] = useState(false);
  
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
    return saved === 'true' ? false : false; // Force grid to be visible by default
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
        
        // Invalidate all relevant queries to refresh data
        await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
        await queryClient.invalidateQueries({ queryKey: [`/api/projects/${project.id}/dashboard`] });
        await queryClient.invalidateQueries({ queryKey: ['/api/projects', project.id, 'tasks'] });
        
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
        try {
          const formattedDate = currentValue ? formatDate(currentValue) : '';
          setEditValue(formattedDate.includes('T') ? formattedDate.split('T')[0] : formattedDate);
        } catch (error) {
          console.error('Error formatting date:', error);
          setEditValue('');
        }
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
                calculateTaskStatus(task, new Date()) === 'complete' ? 'bg-green-500' :
                calculateTaskStatus(task, new Date()) === 'active' ? 'bg-blue-500' :
                calculateTaskStatus(task, new Date()) === 'at-risk' ? 'bg-red-500' :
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
        <button
          onClick={() => handleCellClick(task.id, field, value)}
          className={`inline-block px-3 py-1 rounded-full text-xs font-medium border cursor-pointer hover:opacity-80 transition-opacity ${
            calculateTaskStatus(task, new Date()) === 'complete' ? 'bg-success/10 text-success border-success/20 hover:bg-success/20' :
            calculateTaskStatus(task, new Date()) === 'active' ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20' :
            calculateTaskStatus(task, new Date()) === 'at-risk' ? 'bg-error/10 text-error border-error/20 hover:bg-error/20' :
            'bg-muted text-muted-foreground border-border hover:bg-muted/80'
          }`}
          title="Click to change status"
        >
          {calculateTaskStatus(task, new Date())}
        </button>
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
        <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium border ${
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

  // Schedule metrics calculation (for Analytics panel)
  const scheduleMetrics = useMemo(() => {
    const cpmTasks = calculateCPM(tasks);
    
    // Total float calculation
    const totalFloat = cpmTasks.reduce((acc, task) => acc + task.float, 0);
    
    // Critical path calculation
    const criticalPathTasks = cpmTasks.filter(task => task.isCritical);
    
    // Calculate critical path length - from earliest start to latest end
    let criticalPathLength = 0;
    if (criticalPathTasks.length > 0) {
      const projectStart = Math.min(...cpmTasks.map(t => t.es));
      const projectEnd = Math.max(...cpmTasks.map(t => t.ef));
      criticalPathLength = projectEnd - projectStart;
    }
    
    // Parallel activities calculation
    const activeTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active');
    const parallelActivities = activeTasks.length;
    
    // Risk score calculation
    const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const riskScore = (atRiskTasks / Math.max(tasks.length, 1)) * 10;
    
    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      parallelActivities,
      riskScore
    };
  }, [tasks]);

  // Analytics calculations (simplified from GridView)
  const analytics = useMemo(() => {
    const totalTasks = enhancedTasks.length;
    const completedTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const atRiskTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const overdueTasks = enhancedTasks.filter(t => new Date(t.endDate) < new Date() && calculateTaskStatus(t, new Date()) !== 'complete').length;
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
      if (activeFilters.includes('at-risk') && calculateTaskStatus(task, new Date()) !== 'at-risk') return false;
      if (activeFilters.includes('overdue') && (new Date(task.endDate) >= new Date() || calculateTaskStatus(task, new Date()) === 'complete')) return false;
      if (activeFilters.includes('active') && calculateTaskStatus(task, new Date()) !== 'active') return false;
      if (activeFilters.includes('completed') && calculateTaskStatus(task, new Date()) !== 'complete') return false;
      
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
            // Row background colors based on task status - consistent with gantt chart
            const getRowClassName = () => {
              const currentStatus = calculateTaskStatus(task, new Date());
              if (currentStatus === 'complete') return 'bg-green-50 hover:bg-green-100 dark:bg-green-950 dark:hover:bg-green-900';
              if (currentStatus === 'active') return 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 dark:hover:bg-blue-900';
              if (currentStatus === 'at-risk') return 'bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900';
              if (currentStatus === 'scheduled') return 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800';
              return 'hover:bg-muted/20'; // fallback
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

      {/* Analytics Panel - Engineering Metrics */}
      <div className="bg-card rounded-lg border border-border shadow-sm">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-foreground">Analytics</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAnalyticsExpanded(!isAnalyticsExpanded)}
              className="flex items-center space-x-2 rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
              style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
            >
              <span className="text-sm font-medium">
                Analytics
              </span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${
                isAnalyticsExpanded ? 'rotate-180' : ''
              }`} />
            </Button>
          </div>
          
          {isAnalyticsExpanded && (
            <div className="grid grid-cols-4 gap-4 animate-in slide-in-from-top-2 duration-200">
              {/* Critical Path Length */}
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-red-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                onClick={() => openMetricDialog?.('criticalPath')}
              >
                <p className="text-xs font-medium text-gray-600">Critical Path Length</p>
                <p className="text-lg font-bold text-gray-900">{scheduleMetrics.criticalPathLength} days</p>
              </div>
              
              {/* Total Float */}
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                onClick={() => openMetricDialog?.('totalFloat')}
              >
                <p className="text-xs font-medium text-gray-600">Total Float</p>
                <p className="text-lg font-bold text-gray-900">{scheduleMetrics.totalFloat} days</p>
              </div>
              
              {/* Parallel Activities */}
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-purple-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                onClick={() => openMetricDialog?.('parallelActivities')}
              >
                <p className="text-xs font-medium text-gray-600">Parallel Activities</p>
                <p className="text-lg font-bold text-gray-900">{scheduleMetrics.parallelActivities}</p>
              </div>
              
              {/* Risk Score */}
              <div 
                className="bg-white border border-gray-200 border-l-4 border-l-orange-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                onClick={() => openMetricDialog?.('riskScore')}
              >
                <p className="text-xs font-medium text-gray-600">Risk Score</p>
                <p className="text-lg font-bold text-gray-900">{scheduleMetrics.riskScore.toFixed(1)}/10</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Detail View Strip - Task & Finance Metrics */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Task & Finance Metrics</h3>
            <span className="text-xs bg-gray-100 px-2 py-1 rounded-full text-gray-600 font-medium">
              Metrics (8)
            </span>
          </div>
          <div className="w-full h-px bg-gray-200 mb-4"></div>
          
          {/* Row 1: Task Metrics */}
          <div className="grid grid-cols-4 gap-4 mb-4">
            <div 
              className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('totalTasks')}
            >
              <p className="text-xs font-medium text-gray-600">Total Tasks</p>
              <p className="text-lg font-bold text-gray-900">{analytics.totalTasks}</p>
              <p className="text-xs text-gray-400">All project tasks</p>
            </div>
            <div 
              className="bg-white border border-gray-200 border-l-4 border-l-green-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('completedTasks')}
            >
              <p className="text-xs font-medium text-gray-600">Completed</p>
              <p className="text-lg font-bold text-gray-900">{analytics.completedTasks}</p>
              <p className="text-xs text-gray-400">Progress ≥ 100%</p>
            </div>
            <div 
              className="bg-white border border-gray-200 border-l-4 border-l-red-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('atRiskTasks')}
            >
              <p className="text-xs font-medium text-gray-600">At Risk</p>
              <p className="text-lg font-bold text-gray-900">{analytics.atRiskTasks}</p>
              <p className="text-xs text-gray-400">Status = 'at-risk'</p>
            </div>
            <div 
              className="bg-white border border-gray-200 border-l-4 border-l-orange-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('overdueTasks')}
            >
              <p className="text-xs font-medium text-gray-600">Overdue</p>
              <p className="text-lg font-bold text-gray-900">{analytics.overdueTasks}</p>
              <p className="text-xs text-gray-400">End date &lt; today</p>
            </div>
          </div>

          {/* Row 2: Finance Metrics - Responsive Design */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Responsive Budget Group - Mobile/Tablet */}
            <div className="md:hidden col-span-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsBudgetExpanded(!isBudgetExpanded)}
                className="w-full h-20 flex flex-col items-center justify-center gap-2 bg-white border border-gray-200 hover:bg-gray-50"
              >
                <span className="text-sm font-medium text-gray-700">Budget</span>
                <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform duration-200 ${
                  isBudgetExpanded ? 'rotate-180' : ''
                }`} />
              </Button>
              
              {isBudgetExpanded && (
                <div className="grid grid-cols-2 gap-4 mt-4 animate-in slide-in-from-top-2 duration-200">
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-purple-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                    onClick={() => openDetailCardDialog?.('estBudget')}
                  >
                    <p className="text-xs font-medium text-gray-600">Est. Budget</p>
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalEstimated)}</p>
                    <p className="text-xs text-gray-400">Sum(estimatedCost)</p>
                  </div>
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-indigo-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
                    onClick={() => openDetailCardDialog?.('actualCost')}
                  >
                    <p className="text-xs font-medium text-gray-600">Actual Cost</p>
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalActual)}</p>
                    <p className="text-xs text-gray-400">Sum(actualCost)</p>
                  </div>
                </div>
              )}
            </div>
            
            {/* Desktop Finance Metrics */}
            <div 
              className="hidden md:block bg-white border border-gray-200 border-l-4 border-l-purple-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('estBudget')}
            >
              <p className="text-xs font-medium text-gray-600">Est. Budget</p>
              <p className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalEstimated)}</p>
              <p className="text-xs text-gray-400">Sum(estimatedCost)</p>
            </div>
            <div 
              className="hidden md:block bg-white border border-gray-200 border-l-4 border-l-indigo-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('actualCost')}
            >
              <p className="text-xs font-medium text-gray-600">Actual Cost</p>
              <p className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalActual)}</p>
              <p className="text-xs text-gray-400">Sum(actualCost)</p>
            </div>
            
            <div 
              className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-3 rounded-lg shadow-sm min-h-[5rem] flex flex-col justify-center cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
              onClick={() => openDetailCardDialog?.('avgProgress')}
            >
              <p className="text-xs font-medium text-gray-600">Avg Progress</p>
              <p className="text-lg font-bold text-gray-900">{analytics.avgProgress.toFixed(1)}%</p>
              <p className="text-xs text-gray-400">Avg(progressPercent)</p>
            </div>
            <div 
              className={`p-3 rounded-lg border min-h-[5rem] flex flex-col justify-center shadow-sm cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105 ${
              analytics.budgetVariance > 0 
                ? 'bg-white border-gray-200 border-l-4 border-l-red-500' 
                : 'bg-white border-gray-200 border-l-4 border-l-green-500'
              }`}
              onClick={() => openDetailCardDialog?.('budgetVariance')}
            >
              <p className="text-xs font-medium text-gray-600">Budget Var</p>
              <p className={`text-lg font-bold ${
                analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'
              }`}>{analytics.budgetVariance.toFixed(1)}%</p>
              <p className="text-xs text-gray-400">(Actual - Est) ÷ Est</p>
            </div>
          </div>
        </div>
      </div>

      {/* Enhanced Toolbar - matching the provided design */}
      <div className="mb-6 space-y-4">
        {/* Filter Buttons Row */}
        <div className="flex flex-wrap items-center gap-2">
          <Button 
            size="sm" 
            variant={activeFilters.length ? "outline" : "default"} 
            onClick={() => setActiveFilters([])}
            className="rounded-full bg-white border border-gray-300 hover:bg-gray-50"
          >
            <Check className="w-4 h-4 mr-1" />
            All Tasks
          </Button>
          <Button 
            size="sm" 
            variant={activeFilters.includes('at-risk') ? "default" : "outline"} 
            onClick={() => applyQuickFilter('at-risk')}
            className="rounded-full bg-white border border-gray-300 hover:bg-gray-50"
          >
            <AlertTriangle className="w-4 h-4 mr-1" />
            At-Risk
          </Button>
          <Button 
            size="sm" 
            variant={activeFilters.includes('overdue') ? "default" : "outline"} 
            onClick={() => applyQuickFilter('overdue')}
            className="rounded-full bg-white border border-gray-300 hover:bg-gray-50"
          >
            <Clock className="w-4 h-4 mr-1" />
            Overdue
          </Button>
          <Button 
            size="sm" 
            variant={activeFilters.includes('active') ? "default" : "outline"} 
            onClick={() => applyQuickFilter('active')}
            className="rounded-full bg-white border border-gray-300 hover:bg-gray-50"
          >
            <Zap className="w-4 h-4 mr-1" />
            Active
          </Button>
          <Button 
            size="sm" 
            variant={activeFilters.includes('completed') ? "default" : "outline"} 
            onClick={() => applyQuickFilter('completed')}
            className="rounded-full bg-white border border-gray-300 hover:bg-gray-50"
          >
            <CheckCircle2 className="w-4 h-4 mr-1" />
            Completed
          </Button>
        </div>

        {/* Search and Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-md bg-white text-foreground min-w-[12rem]"
              />
            </div>
            
            {/* Date Range Filters */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                placeholder="mm/dd/yyyy"
                value={dateRangeFilter.start}
                onChange={(e) => setDateRangeFilter(prev => ({ ...prev, start: e.target.value }))}
                className="px-3 py-2 text-sm border border-gray-300 rounded-md bg-white"
              />
              <input
                type="date"
                placeholder="mm/dd/yyyy"
                value={dateRangeFilter.end}
                onChange={(e) => setDateRangeFilter(prev => ({ ...prev, end: e.target.value }))}
                className="px-3 py-2 text-sm border border-gray-300 rounded-md bg-white"
              />
              <Button 
                size="sm" 
                variant="outline" 
                onClick={() => setDateRangeFilter({ start: '', end: '' })}
                className="bg-white border-gray-300"
              >
                Clear All
              </Button>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Sync Scroll</span>
                <Button
                  size="sm"
                  variant={syncScroll ? "default" : "outline"}
                  onClick={() => setSyncScroll(!syncScroll)}
                  className="bg-white border-gray-300"
                >
                  {syncScroll ? 'On' : 'Off'}
                </Button>
              </div>
            </div>
          </div>
          
          {/* View Mode Controls */}
          <div className="flex items-center gap-4">
            <Button 
              size="sm" 
              variant="outline" 
              onClick={() => setShowColumnSettings(true)}
              className="bg-white border-gray-300"
            >
              <Settings className="w-4 h-4 mr-1" />
              Columns
            </Button>
            
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600 font-medium">View Mode:</span>
              <div className="flex items-center bg-gray-100 rounded-lg p-1 gap-1">
                <Button 
                  size="sm" 
                  variant={isGanttCollapsed && !isGridCollapsed ? "default" : "ghost"} 
                  onClick={() => {
                    setIsGanttCollapsed(true);
                    setIsGridCollapsed(false);
                    localStorage.setItem('split3-gantt-collapsed', 'true');
                    localStorage.setItem('split3-grid-collapsed', 'false');
                  }}
                  className={`h-8 px-3 ${isGanttCollapsed && !isGridCollapsed ? "bg-white text-blue-600 shadow-sm border" : "hover:bg-gray-200"}`}
                >
                  <Grid3X3 className="w-4 h-4 mr-1" />
                  Grid
                </Button>
                <Button 
                  size="sm" 
                  variant={!isGanttCollapsed && !isGridCollapsed ? "default" : "ghost"} 
                  onClick={() => {
                    setIsGanttCollapsed(false);
                    setIsGridCollapsed(false);
                    localStorage.setItem('split3-gantt-collapsed', 'false');
                    localStorage.setItem('split3-grid-collapsed', 'false');
                  }}
                  className={`h-8 px-3 ${!isGanttCollapsed && !isGridCollapsed ? "bg-white text-blue-600 shadow-sm border" : "hover:bg-gray-200"}`}
                >
                  <Layout className="w-4 h-4 mr-1" />
                  Both
                </Button>
                <Button 
                  size="sm" 
                  variant={!isGanttCollapsed && isGridCollapsed ? "default" : "ghost"} 
                  onClick={() => {
                    setIsGanttCollapsed(false);
                    setIsGridCollapsed(true);
                    localStorage.setItem('split3-gantt-collapsed', 'false');
                    localStorage.setItem('split3-grid-collapsed', 'true');
                  }}
                  className={`h-8 px-3 ${!isGanttCollapsed && isGridCollapsed ? "bg-white text-blue-600 shadow-sm border" : "hover:bg-gray-200"}`}
                >
                  <BarChart3 className="w-4 h-4 mr-1" />
                  Gantt
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stacked Layout - Gantt on top, Task Grid below */}
      <div className="space-y-4">
        {!isGanttCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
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
            <div className="h-[340px]">
              <GanttViewContent />
            </div>
          </div>
        )}

        {!isGridCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden">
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
            <div className="max-h-[calc(100vh-520px)] overflow-auto">
              <GridViewContent />
            </div>
          </div>
        )}
      </div>

      {/* Column Settings Dialog */}
      <Dialog open={showColumnSettings} onOpenChange={setShowColumnSettings}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Column Settings</DialogTitle>
            <DialogDescription>
              Choose which columns to display in the task grid.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {allColumns.map((column) => (
              <div key={column.key} className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id={column.key}
                  checked={visibleColumns.has(column.key)}
                  onChange={() => toggleColumnVisibility(column.key)}
                  disabled={column.key === "name"}
                  className="rounded border-gray-300"
                />
                <label
                  htmlFor={column.key}
                  className={`text-sm ${column.key === "name" ? "text-gray-400" : "text-gray-700"}`}
                >
                  {column.label}
                  {column.key === "name" && " (Required)"}
                </label>
              </div>
            ))}
          </div>
          <div className="flex justify-end space-x-2 mt-4">
            <Button variant="outline" onClick={() => setShowColumnSettings(false)}>
              Cancel
            </Button>
            <Button onClick={() => setShowColumnSettings(false)}>
              Apply
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ============================================================================
// Calendar View Component
// ============================================================================

const CalendarView: React.FC<ViewProps> = ({ tasks, project, headerless = false }) => {
  // Dynamic layout constants that calculate perfect fit
  const [containerHeight, setContainerHeight] = useState(0);
  const [layoutVersion, setLayoutVersion] = useState(0); // Force re-renders when layout changes
  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [showFilters, setShowFilters] = useState({
    dueThisWeek: false,
    overdue: false,
    atRisk: false,
    showWeekends: true
  });

  // Calculate perfect fit dimensions based on container height
  const calendarRef = useRef<HTMLDivElement>(null);
  const DAY_HEADER_HEIGHT = 32; // Header height for day labels
  
  // Dynamic weeks calculation based on calendar view and available space
  const getOptimalWeeksAndRowHeight = useCallback(() => {
    if (!calendarRef.current) return { weeksInView: 6, rowHeight: 120 }; // fallback
    
    const containerRect = calendarRef.current.getBoundingClientRect();
    // Account for calendar header (navigation controls) when not headerless
    const CALENDAR_HEADER_HEIGHT = headerless ? 0 : 80; // Height of the calendar's own header with navigation
    const availableHeight = containerRect.height - DAY_HEADER_HEIGHT - CALENDAR_HEADER_HEIGHT - 10; // 10px buffer
    
    // For month view, calculate how many complete weeks we can fit
    if (calendarView === 'month') {
      // Minimum row height for usability - reduced to fit more weeks
      const MIN_ROW_HEIGHT = 60;
      const IDEAL_ROW_HEIGHT = 100;
      
      // Calculate how many weeks we can fit with different heights
      const idealWeeks = Math.floor(availableHeight / IDEAL_ROW_HEIGHT);
      const maxWeeks = Math.floor(availableHeight / MIN_ROW_HEIGHT);
      
      // For month view, prioritize showing 6 weeks (standard calendar month view)
      let optimalWeeks;
      if (maxWeeks >= 6) {
        optimalWeeks = 6; // Standard month view (6 weeks covers all months properly)
      } else if (maxWeeks >= 5) {
        optimalWeeks = 5; // At least 5 weeks for most months
      } else {
        optimalWeeks = Math.max(4, maxWeeks); // Fallback to available space, minimum 4
      }
      
      const optimalRowHeight = Math.floor(availableHeight / optimalWeeks);
      
      // Debug logging to understand space calculation
      console.log('Calendar space calculation:', {
        containerHeight: containerRect.height,
        availableHeight,
        maxWeeks,
        optimalWeeks,
        optimalRowHeight,
        CALENDAR_HEADER_HEIGHT,
        DAY_HEADER_HEIGHT
      });
      
      return { weeksInView: optimalWeeks, rowHeight: optimalRowHeight };
    }
    
    // For week and day views, use available space differently
    return { weeksInView: 1, rowHeight: availableHeight };
  }, [calendarView, headerless]);

  const { weeksInView: WEEKS_IN_VIEW, rowHeight: ROW_HEIGHT } = getOptimalWeeksAndRowHeight();
  const DAY_LABEL_AREA = Math.max(26, Math.floor(ROW_HEIGHT * 0.32)); // 32% of row height, minimum 26px for date numbers
  const BAR_HEIGHT = Math.max(12, Math.floor(ROW_HEIGHT * 0.18));     // 18% of row height, minimum 12px for better visibility
  const BAR_GAP = Math.max(2, Math.floor(ROW_HEIGHT * 0.025));        // 2.5% of row height, minimum 2px for separation

  // Update dimensions when container resizes
  useEffect(() => {
    const handleResize = () => {
      if (calendarRef.current) {
        const rect = calendarRef.current.getBoundingClientRect();
        setContainerHeight(rect.height);
        // Force re-render to recalculate layout
        setLayoutVersion(prev => prev + 1);
      }
    };

    // Initial calculation
    setTimeout(handleResize, 100); // Delay to ensure container is mounted

    // Set up resize observer for container
    const resizeObserver = new ResizeObserver(handleResize);
    if (calendarRef.current) {
      resizeObserver.observe(calendarRef.current);
    }

    return () => resizeObserver.disconnect();
  }, [calendarView, getOptimalWeeksAndRowHeight]);

  // Smooth month switching on wheel (Google Calendar style)
  const SCROLL_THRESHOLD = 120;       // ~1 mouse notch or a few trackpad deltas
  const SCROLL_COOLDOWN_MS = 300;     // avoid rapid-fire month jumps

  const wheelDeltaRef = useRef(0);
  const lastSwitchAtRef = useRef(0);

  // Helper function to get start and end of current week
  const getWeekBounds = (date: Date) => {
    const start = new Date(date);
    const day = start.getDay();
    const diff = start.getDate() - day; // Start of week (Sunday)
    start.setDate(diff);
    start.setHours(0, 0, 0, 0);
    
    const end = new Date(start);
    end.setDate(start.getDate() + 6); // End of week (Saturday)
    end.setHours(23, 59, 59, 999);
    
    return { start, end };
  };

  // Calculate tasks due this week count
  const tasksThisWeekCount = useMemo(() => {
    const { start, end } = getWeekBounds(new Date());
    return tasks.filter(task => {
      const taskEnd = new Date(task.endDate);
      return taskEnd >= start && taskEnd <= end;
    }).length;
  }, [tasks]);
  
  // Helper functions for calendar calculations
  const getCalendarDates = () => {
    const now = new Date();
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    if (calendarView === 'month') {
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      const firstDisplayDay = new Date(firstDay);
      firstDisplayDay.setDate(firstDisplayDay.getDate() - firstDay.getDay());
      
      const dates = [];
      const totalDays = WEEKS_IN_VIEW * 7; // Use dynamic weeks calculation
      for (let i = 0; i < totalDays; i++) {
        const date = new Date(firstDisplayDay);
        date.setDate(date.getDate() + i);
        dates.push(date);
      }
      return { dates, firstDay, lastDay };
    } else if (calendarView === 'week') {
      const firstDay = new Date(currentDate);
      firstDay.setDate(currentDate.getDate() - currentDate.getDay());
      const dates = [];
      for (let i = 0; i < 7; i++) {
        const date = new Date(firstDay);
        date.setDate(date.getDate() + i);
        dates.push(date);
      }
      return { dates, firstDay, lastDay: dates[6] };
    } else { // day
      return { dates: [currentDate], firstDay: currentDate, lastDay: currentDate };
    }
  };

  const { dates, firstDay, lastDay } = useMemo(() => getCalendarDates(), [calendarView, currentDate, WEEKS_IN_VIEW, layoutVersion]);

  // Auto-scroll to today's date when calendar loads
  React.useEffect(() => {
    if (calendarView === 'month') {
      const todayIndex = dates.findIndex(date => 
        date.toDateString() === new Date().toDateString()
      );
      if (todayIndex >= 0) {
        const todayWeekRow = Math.floor(todayIndex / 7);
        const scrollContainer = document.querySelector('.calendar-scroll-container');
        if (scrollContainer && todayWeekRow > 0) {
          // Scroll to today's week with smooth animation using dynamic row height
          setTimeout(() => {
            scrollContainer.scrollTo({
              top: todayWeekRow * ROW_HEIGHT - ROW_HEIGHT, // Show current week near top
              behavior: 'smooth'
            });
          }, 100);
        }
      }
    }
  }, [calendarView, dates, ROW_HEIGHT]);

  const handleCalendarWheel = useCallback((e: React.WheelEvent) => {
    // Prevent the page from scrolling
    e.preventDefault();
    e.stopPropagation();

    // Ignore when user is zooming the page
    if (e.ctrlKey || e.metaKey) return;

    const now = Date.now();

    // Throttle month switches
    if (now - lastSwitchAtRef.current < SCROLL_COOLDOWN_MS) return;

    // Normalize deltas: deltaMode 0 = pixel, 1 = line, 2 = page
    const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 800 : 1;
    const deltaY = e.deltaY * factor;

    // Accumulate to handle smooth trackpads
    wheelDeltaRef.current += deltaY;

    if (Math.abs(wheelDeltaRef.current) >= SCROLL_THRESHOLD) {
      const dir: 'prev' | 'next' = wheelDeltaRef.current > 0 ? 'next' : 'prev';
      const newDate = new Date(currentDate);
      if (calendarView === 'month') {
        newDate.setMonth(newDate.getMonth() + (dir === 'next' ? 1 : -1));
      } else if (calendarView === 'week') {
        newDate.setDate(newDate.getDate() + (dir === 'next' ? 7 : -7));
      } else {
        newDate.setDate(newDate.getDate() + (dir === 'next' ? 1 : -1));
      }
      setCurrentDate(newDate);
      wheelDeltaRef.current = 0;
      lastSwitchAtRef.current = now;
    }
  }, [currentDate, calendarView]);

  // Alias for calendar container scroll handling
  const handleCalendarScroll = handleCalendarWheel;

  // Defensive listener for month view
  useEffect(() => {
    const el = document.querySelector('.calendar-container');
    if (!el) return;

    const stop = (evt: Event) => {
      const wheelEvent = evt as WheelEvent;
      wheelEvent.preventDefault();
      wheelEvent.stopPropagation();
    };

    // Only block default if we're in month view (so week/day can scroll normally)
    if (calendarView === 'month') {
      el.addEventListener('wheel', stop, { passive: false });
      return () => el.removeEventListener('wheel', stop);
    }
  }, [calendarView]);

  // Keyboard navigation for convenience (Left/Right arrows and "T" for Today)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isTyping) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const dir: 'prev' | 'next' = e.key === 'ArrowRight' ? 'next' : 'prev';
        const newDate = new Date(currentDate);
        if (calendarView === 'month') {
          newDate.setMonth(newDate.getMonth() + (dir === 'next' ? 1 : -1));
        } else if (calendarView === 'week') {
          newDate.setDate(newDate.getDate() + (dir === 'next' ? 7 : -7));
        } else {
          newDate.setDate(newDate.getDate() + (dir === 'next' ? 1 : -1));
        }
        setCurrentDate(newDate);
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        setCurrentDate(new Date());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentDate, calendarView]);

  // Get tasks for date range with filtering applied
  const getTasksForDate = useCallback((date: Date) => {
    return tasks.filter(task => {
      const taskStart = new Date(task.startDate);
      const taskEnd = new Date(task.endDate);
      const dateStart = new Date(date);
      dateStart.setHours(0, 0, 0, 0);
      const dateEnd = new Date(date);
      dateEnd.setHours(23, 59, 59, 999);
      
      // Check if task is within date range
      const isInDateRange = (taskStart <= dateEnd && taskEnd >= dateStart);
      if (!isInDateRange) return false;
      
      // Calculate task status for filtering
      const taskStatus = calculateTaskStatus(task, new Date());
      const today = new Date();
      const { start: weekStart, end: weekEnd } = getWeekBounds(new Date());
      
      // Apply filters - only show tasks that match selected filters
      // If no filters are selected, show all tasks
      const hasActiveFilters = showFilters.dueThisWeek || showFilters.overdue || showFilters.atRisk;
      
      if (hasActiveFilters) {
        let matchesFilter = false;
        
        // Due this week filter
        if (showFilters.dueThisWeek && taskEnd >= weekStart && taskEnd <= weekEnd) {
          matchesFilter = true;
        }
        
        // Overdue filter
        if (showFilters.overdue && taskEnd < today && taskStatus !== 'complete') {
          matchesFilter = true;
        }
        
        // At-risk filter
        if (showFilters.atRisk && taskStatus === 'at-risk') {
          matchesFilter = true;
        }
        
        if (!matchesFilter) return false;
      }
      
      return true;
    });
  }, [tasks, showFilters]);

  // Get milestones (high-cost tasks or completion tasks)
  const getMilestonesForDate = (date: Date) => {
    return tasks.filter(task => {
      const taskEnd = new Date(task.endDate);
      const dateStart = new Date(date);
      dateStart.setHours(0, 0, 0, 0);
      const dateEnd = new Date(date);
      dateEnd.setHours(23, 59, 59, 999);
      
      const isMilestone = task.name.toLowerCase().includes('milestone') || 
                         task.name.toLowerCase().includes('complete') ||
                         parseFloat(task.estimatedCost?.toString() || '0') > 50000;
      
      return isMilestone && (taskEnd >= dateStart && taskEnd <= dateEnd);
    });
  };

  const formatCalendarDate = (date: Date) => {
    if (calendarView === 'month') {
      return date.getDate().toString();
    } else if (calendarView === 'week') {
      return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    } else {
      return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    }
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    const newDate = new Date(currentDate);
    if (calendarView === 'month') {
      newDate.setMonth(newDate.getMonth() + (direction === 'next' ? 1 : -1));
    } else if (calendarView === 'week') {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 7 : -7));
    } else {
      newDate.setDate(newDate.getDate() + (direction === 'next' ? 1 : -1));
    }
    setCurrentDate(newDate);
  };

  const getTaskBarInfo = (task: any, date: Date) => {
    const taskStart = new Date(task.startDate);
    const taskEnd = new Date(task.endDate);
    const currentDay = new Date(date);
    
    // Reset time parts for accurate date comparison
    taskStart.setHours(0, 0, 0, 0);
    taskEnd.setHours(0, 0, 0, 0);
    currentDay.setHours(0, 0, 0, 0);
    
    const isFirstDay = taskStart.getTime() === currentDay.getTime();
    const isLastDay = taskEnd.getTime() === currentDay.getTime();
    const isMiddleDay = currentDay > taskStart && currentDay < taskEnd;
    const isSingleDay = taskStart.getTime() === taskEnd.getTime();
    
    // Check if this is the start of a new week for this task
    const isStartOfWeek = currentDay.getDay() === 0; // Sunday
    const isFirstDayOfWeek = isStartOfWeek && (isMiddleDay || isLastDay);
    
    return { isFirstDay, isLastDay, isMiddleDay, isSingleDay, isFirstDayOfWeek };
  };

  return (
    <div className="h-full bg-white flex flex-col overflow-hidden">
      {/* Calendar Header - Fixed inside calendar viewport */}
      {!headerless && (
        <div className="flex-shrink-0 bg-white z-10 sticky top-0">
          <div className="flex items-center justify-between py-4" style={{ paddingLeft: '20px', paddingRight: '20px' }}>
            {/* Left side - Title and Navigation */}
            <div className="flex items-center">
              <h1 className="text-xl font-normal text-gray-900 mr-8">
                {calendarView === 'month' && currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                {calendarView === 'week' && `Week of ${firstDay.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}
                {calendarView === 'day' && currentDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </h1>
              
              <div className="flex items-center">
                <button
                  onClick={() => navigateDate('prev')}
                  className="px-3 py-2 hover:bg-gray-100 rounded-full transition-colors border border-gray-300"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => navigateDate('next')}
                  className="ml-2 px-3 py-2 hover:bg-gray-100 rounded-full transition-colors border border-gray-300"
                >
                  <ChevronRight className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => setCurrentDate(new Date())}
                  className="ml-2 px-3 py-2 text-sm rounded-full border border-gray-300 hover:bg-gray-50"
                >
                  Today
                </button>
                <div className="ml-3">
                  <Popover>
                    <PopoverTrigger asChild>
                      <button className="flex items-center gap-2 px-3 py-2 text-sm rounded-full border border-gray-300 hover:bg-gray-50">
                        <Calendar className="w-4 h-4 text-gray-600" />
                        Jump to
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-2" align="start">
                      <UiCalendar
                        mode="single"
                        selected={currentDate}
                        onSelect={(date) => {
                          if (date) setCurrentDate(date as Date);
                        }}
                        captionLayout="dropdown-buttons"
                        numberOfMonths={2}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            </div>

            {/* Right side - Filter button and View selector */}
            <div className="flex items-center gap-3">
              {/* Filter button */}
              <Popover>
                <PopoverTrigger asChild>
                  <button className="flex items-center gap-2 px-3 py-2 text-sm rounded-full border border-gray-300 hover:bg-gray-50 transition-colors">
                    <Filter className="w-4 h-4 text-gray-600" />
                    Options
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-56 p-3" align="end">
                  <div className="space-y-3">
                    <h4 className="font-medium text-sm text-gray-900">Display Options</h4>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showFilters.dueThisWeek}
                          onChange={(e) => setShowFilters(prev => ({ ...prev, dueThisWeek: e.target.checked }))}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">Due this week ({tasksThisWeekCount})</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showFilters.overdue}
                          onChange={(e) => setShowFilters(prev => ({ ...prev, overdue: e.target.checked }))}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">Overdue</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showFilters.atRisk}
                          onChange={(e) => setShowFilters(prev => ({ ...prev, atRisk: e.target.checked }))}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">At-risk</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showFilters.showWeekends}
                          onChange={(e) => setShowFilters(prev => ({ ...prev, showWeekends: e.target.checked }))}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">Show Weekends</span>
                      </label>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
              
              {/* View selector */}
              <div className="flex border border-gray-300 rounded-full overflow-hidden">
                {(['month', 'week', 'day'] as const).map((view) => (
                  <button
                    key={view}
                    onClick={() => setCalendarView(view)}
                    className={`px-3 py-1.5 text-sm font-medium capitalize transition-all duration-200 ${calendarView === view ? 'btn-primary-depth bg-primary text-primary-foreground' : 'text-gray-700 hover:bg-gray-50 bg-white'} ${view === 'month' ? 'rounded-l-full' : ''} ${view === 'day' ? 'rounded-r-full' : ''}`}
                  >
                    {view}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar Container - contained within shell; no page scroll */}
      <div
        ref={calendarRef}
        className="flex-1 bg-white overflow-hidden calendar-container overscroll-contain relative"
        style={{ paddingLeft: '20px', paddingRight: '20px' }}
        onWheelCapture={handleCalendarScroll}
      >
        {calendarView === 'month' && (
          <div className="h-full flex flex-col">
            {/* Week day headers - Filter weekends if disabled */}
            <div className={`flex-shrink-0 grid bg-white sticky top-0 z-10 ${showFilters.showWeekends ? 'grid-cols-7' : 'grid-cols-5'}`} style={{ height: `${DAY_HEADER_HEIGHT}px` }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                .filter((day, idx) => showFilters.showWeekends || (idx !== 0 && idx !== 6))
                .map((day, idx) => {
                  const originalIdx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(day);
                  return (
                    <div key={day} className={`py-2 text-center text-xs font-medium uppercase tracking-wide ${originalIdx === 0 || originalIdx === 6 ? 'text-gray-400' : 'text-gray-500'}`} style={{ paddingLeft: '8px', paddingRight: '8px' }}>
                      {day}
                    </div>
                  );
                })}
            </div>
            
            {/* Calendar grid - Enhanced navigation with better space utilization */}
            <div
              className="relative bg-stone-100 overflow-hidden overscroll-contain border border-gray-200 rounded-md shadow-sm"
              onWheelCapture={handleCalendarWheel}
              style={{ height: `calc(100% - ${DAY_HEADER_HEIGHT}px)` }}
            >
              {/* Calendar cells */}
              <div 
                className={`grid h-full ${showFilters.showWeekends ? 'grid-cols-7' : 'grid-cols-5'}`} 
                style={{ 
                  gridTemplateRows: `repeat(${WEEKS_IN_VIEW}, 1fr)`
                }}
              >
                {dates
                  .filter(date => showFilters.showWeekends || (date.getDay() !== 0 && date.getDay() !== 6))
                  .map((date, filteredIndex) => {
                  const originalDateIndex = dates.findIndex(d => d.getTime() === date.getTime());
                  const milestones = getMilestonesForDate(date);
                  const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                  const isToday = date.toDateString() === new Date().toDateString();
                  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                  
                  return (
                    <div 
                      key={date.toISOString()} 
                      className={`calendar-cell relative rounded-sm ${
                        isToday ? 'border-2 border-blue-500 rounded-md' :
                        !isCurrentMonth ? 'bg-gray-50/50' : 'bg-white'
                      } hover:bg-blue-50 transition-colors cursor-pointer`}
                      style={{ 
                        paddingTop: `${DAY_LABEL_AREA}px`,
                        borderRight: isToday ? '2px solid #3b82f6' : showFilters.showWeekends 
                          ? (originalDateIndex % 7 === 6 ? 'none' : '1px solid #dadce0')
                          : (filteredIndex % 5 === 4 ? 'none' : '1px solid #dadce0'),
                        borderBottom: isToday ? '2px solid #3b82f6' : '1px solid #dadce0',
                        borderLeft: isToday ? '2px solid #3b82f6' : undefined,
                        borderTop: isToday ? '2px solid #3b82f6' : undefined,
                        backgroundColor: isWeekend && showFilters.showWeekends ? '#fafafa' : undefined
                      }}
                    >
                      {/* Day number - Google Calendar authentic style */}
                      <div className="absolute top-2 left-3 z-20">
                        {isToday ? (
                          <div className="bg-blue-500 text-white rounded-full w-7 h-7 flex items-center justify-center text-sm font-bold shadow-md ring-2 ring-white">
                            {formatCalendarDate(date)}
                          </div>
                        ) : (
                          <div className={`text-sm ${
                            isCurrentMonth ? 'text-gray-900 font-semibold' : 'text-gray-400'
                          }`}>
                            {formatCalendarDate(date)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {/* Static Task Bars Overlay - Google Calendar Style with Stacking */}
              <div className="absolute inset-0">
                <TooltipProvider>
                {(() => {
                  // Calculate task positions and stacking
                  const taskPositions = new Map();
                  const occupiedSlots: { [weekRow: number]: { [slot: number]: { start: number; end: number } } } = {};
                  
                  // Get visible dates (filtered for weekends if needed)
                  const visibleDates = dates.filter(date => showFilters.showWeekends || (date.getDay() !== 0 && date.getDay() !== 6));
                  
                  // Get filtered tasks for the current month view
                  const allFilteredTasks = visibleDates.reduce((acc: Task[], date) => {
                    const dayTasks = getTasksForDate(date);
                    dayTasks.forEach(task => {
                      if (!acc.find(t => t.id === task.id)) {
                        acc.push(task);
                      }
                    });
                    return acc;
                  }, []);
                  
                  // Sort tasks by start date to ensure consistent stacking
                  const sortedTasks = allFilteredTasks.slice(0, 6).sort((a, b) => 
                    new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
                  );
                  
                  sortedTasks.forEach((task) => {
                    const status = calculateTaskStatus(task, new Date());
                    const taskStart = new Date(task.startDate);
                    const taskEnd = new Date(task.endDate);
                    
                    taskStart.setHours(0, 0, 0, 0);
                    taskEnd.setHours(0, 0, 0, 0);
                    
                    // Find which days this task spans in the current visible view
                    const taskDays: number[] = [];
                    visibleDates.forEach((date, index) => {
                      const currentDate = new Date(date);
                      currentDate.setHours(0, 0, 0, 0);
                      if (currentDate >= taskStart && currentDate <= taskEnd) {
                        taskDays.push(index);
                      }
                    });
                    
                    if (taskDays.length === 0) return;
                    
                    // Group consecutive days by week to create continuous bars
                    const weekBars: number[][] = [];
                    let currentWeekBar: number[] = [];
                    
                    const colsPerWeek = showFilters.showWeekends ? 7 : 5;
                    
                    taskDays.forEach((dayIndex) => {
                      const weekIndex = Math.floor(dayIndex / colsPerWeek);
                      
                      if (currentWeekBar.length === 0 || Math.floor(currentWeekBar[currentWeekBar.length - 1] / colsPerWeek) === weekIndex) {
                        currentWeekBar.push(dayIndex);
                      } else {
                        weekBars.push(currentWeekBar);
                        currentWeekBar = [dayIndex];
                      }
                    });
                    
                    if (currentWeekBar.length > 0) {
                      weekBars.push(currentWeekBar);
                    }
                    
                    // Store task bars with stacking information
                    const bars = weekBars.map((weekBar) => {
                      const startDayIndex = weekBar[0];
                      const endDayIndex = weekBar[weekBar.length - 1];
                      const weekRow = Math.floor(startDayIndex / colsPerWeek);
                      const startCol = startDayIndex % colsPerWeek;
                      const endCol = endDayIndex % colsPerWeek;
                      
                      // Find available slot for this bar
                      if (!occupiedSlots[weekRow]) {
                        occupiedSlots[weekRow] = {};
                      }
                      
                      let slot = 0;
                      while (true) {
                        let canUseSlot = true;
                        for (let col = startCol; col <= endCol; col++) {
                          if (occupiedSlots[weekRow][slot] && 
                              occupiedSlots[weekRow][slot].start <= col && 
                              occupiedSlots[weekRow][slot].end >= col) {
                            canUseSlot = false;
                            break;
                          }
                        }
                        if (canUseSlot) break;
                        slot++;
                      }
                      
                      // Mark slot as occupied
                      occupiedSlots[weekRow][slot] = { start: startCol, end: endCol };
                      
                      return {
                        weekBar,
                        startDayIndex,
                        endDayIndex,
                        weekRow,
                        startCol,
                        endCol,
                        slot,
                        status,
                        taskDays
                      };
                    });
                    
                    taskPositions.set(task.id, { task, bars });
                  });
                  
                  // Render all task bars
                  return Array.from(taskPositions.values()).map(({ task, bars }) => {
                    return (bars as Array<{ startDayIndex: number; endDayIndex: number; weekRow: number; startCol: number; endCol: number; slot: number; status: string; taskDays: number[]; }>).map((bar, barIndex: number) => {
                      const { startDayIndex, endDayIndex, weekRow, startCol, endCol, slot, status, taskDays } = bar;
                      
                      // Calculate position based on current column count
                      const colsPerWeek = showFilters.showWeekends ? 7 : 5;
                      const leftPercent = (startCol / colsPerWeek) * 100;
                      const rightPercent = ((colsPerWeek - endCol - 1) / colsPerWeek) * 100;
                      const widthPercent = 100 - leftPercent - rightPercent;
                      
                      // Google Calendar positioning using fractional grid
                      const rowHeight = (100 / WEEKS_IN_VIEW);
                      const topOffset = `calc(${weekRow * rowHeight}% + ${DAY_LABEL_AREA}px + ${slot * (BAR_HEIGHT + BAR_GAP)}px)`;
                      
                      // Show task name appropriately
                      const isTaskStart = startDayIndex === taskDays[0];
                      const isWeekStart = startCol === 0 && !isTaskStart;
                      const showName = isTaskStart || isWeekStart;
                      
                      // Authentic Google Calendar colors with proper opacity
                      const barColors = {
                        'complete': '#34a853',    // Google green
                        'active': '#4285f4',      // Google blue  
                        'at-risk': '#ea4335',     // Google red
                        'default': '#5f6368'      // Google gray
                      };
                      
                      const bgColor = barColors[status as 'complete' | 'active' | 'at-risk'] || barColors.default;
                      
                      return (
                        <Tooltip key={`${task.id}-week-${barIndex}`}>
                          <TooltipTrigger asChild>
                            <div
                              className="absolute text-white text-xs font-medium rounded-sm flex items-center overflow-hidden cursor-pointer transition-opacity hover:opacity-90"
                              style={{
                                left: `calc(${leftPercent}% + 3px)`,
                                width: `calc(${widthPercent}% - 6px)`,
                                top: topOffset,
                                height: `${BAR_HEIGHT}px`,
                                backgroundColor: bgColor,
                                padding: '1px 6px',
                                zIndex: 5,
                                boxShadow: '0 1px 3px rgba(60,64,67,.3)',
                                display: 'flex',
                                alignItems: 'center',
                                fontSize: '11px',
                                fontWeight: '500',
                                color: '#fff',
                                textShadow: '0 1px 2px rgba(0,0,0,0.4)'
                              } as React.CSSProperties}
                            >
                              {showName && (
                                <span className="truncate leading-none">{task.name}</span>
                              )}
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>
                            <div className="text-xs">
                              <div className="font-medium mb-0.5">{task.name}</div>
                              <div>{new Date(task.startDate).toLocaleDateString()} - {new Date(task.endDate).toLocaleDateString()}</div>
                              <div>Status: {status}</div>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      );
                    });
                  });
                })()}
                </TooltipProvider>
              </div>
            </div>
          </div>
        )}

        {calendarView === 'week' && (
          <div className="h-full flex flex-col">
            {/* Week day headers */}
            <div className="grid grid-cols-7 bg-white border-b border-gray-200">
              {dates.slice(0, 7).map(date => (
                <div key={date.toISOString()} className="py-3 px-4 text-center">
                  <div className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                    {date.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                  <div className={`text-lg font-normal mt-1 ${
                    date.toDateString() === new Date().toDateString() 
                      ? 'text-blue-600 font-medium' 
                      : 'text-gray-900'
                  }`}>
                    {date.getDate()}
                  </div>
                </div>
              ))}
            </div>
            
            {/* Week view content */}
            <div className="flex-1 grid grid-cols-7 bg-white">
              {dates.map(date => {
                const dayTasks = getTasksForDate(date);
                const milestones = getMilestonesForDate(date);
                const isToday = date.toDateString() === new Date().toDateString();
                
                return (
                  <div key={date.toISOString()} className={`p-4 bg-white border-r border-gray-200 last:border-r-0 ${isToday ? 'bg-blue-50 ring-2 ring-inset ring-navy-600' : ''}`}>
                    <div className={`text-sm font-semibold mb-4 text-center border-b border-gray-200 pb-2 ${isToday ? 'text-navy-700' : 'text-gray-900'}`}>
                      {formatCalendarDate(date)}
                    </div>
                    
                    {/* Milestones */}
                    {milestones.map(milestone => (
                      <div key={milestone.id} className="mb-2">
                        <div className="text-xs bg-amber-50 text-amber-700 px-2 py-1 rounded border border-amber-200 font-medium">
                          {milestone.name}
                        </div>
                      </div>
                    ))}
                    
                    {/* Task bars for week view */}
                    {dayTasks.map(task => {
                      const status = calculateTaskStatus(task, new Date());
                      const { isFirstDay, isLastDay, isMiddleDay, isSingleDay, isFirstDayOfWeek } = getTaskBarInfo(task, date);
                      
                      if (!isFirstDay && !isLastDay && !isMiddleDay && !isSingleDay) return null;
                      
                      // Show task name on first day or first day of week
                      const showTaskName = isFirstDay || isSingleDay || isFirstDayOfWeek;
                      
                      return (
                        <div key={task.id} className="mb-2">
                          <div 
                            className={`text-xs py-1 px-1 font-medium min-h-[16px] flex items-center ${
                              status === 'complete' ? 'bg-green-100 text-green-800' :
                              status === 'active' ? 'bg-blue-100 text-blue-800' :
                              status === 'at-risk' ? 'bg-red-100 text-red-800' :
                              'bg-gray-100 text-gray-700'
                            } ${
                              isSingleDay ? 'rounded border px-2' :
                              isFirstDay || isFirstDayOfWeek ? 'rounded-l border border-r-0 pl-2' :
                              isLastDay ? 'rounded-r border border-l-0 pr-2' :
                              isMiddleDay ? 'border-t border-b' : ''
                            }`}
                            title={task.name}
                          >
                            {showTaskName && (
                              <span className="truncate text-xs">{task.name}</span>
                            )}
                            {!showTaskName && (
                              <div className="w-full h-1 opacity-60"></div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {calendarView === 'day' && (
          <div className="h-full">
            <div className="bg-white border border-gray-200 rounded-md p-6 h-full shadow-sm">
              <div className="space-y-6">
                {/* Milestones Section */}
                {getMilestonesForDate(currentDate).length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-gray-900 mb-3 flex items-center border-b border-gray-200 pb-2">
                      Key Milestones
                    </h5>
                    <div className="space-y-3">
                      {getMilestonesForDate(currentDate).map(milestone => (
                        <div key={milestone.id} className="flex items-center bg-amber-50 p-4 rounded-md border border-amber-200">
                          <div className="flex-1">
                            <div className="font-semibold text-gray-900">{milestone.name}</div>
                            <div className="text-sm text-gray-600 mt-1">Due: {new Date(milestone.endDate).toLocaleDateString()}</div>
                            <div className="text-sm text-gray-600">Budget: ${parseFloat(milestone.estimatedCost?.toString() || '0').toLocaleString()}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tasks Section */}
                {getTasksForDate(currentDate).length > 0 && (
                  <div>
                    <h5 className="text-sm font-semibold text-gray-900 mb-3 flex items-center border-b border-gray-200 pb-2">
                      Active Tasks ({getTasksForDate(currentDate).length})
                    </h5>
                    <div className="space-y-3">
                      {getTasksForDate(currentDate).map(task => {
                        const status = calculateTaskStatus(task, new Date());
                        return (
                          <div key={task.id} className="flex items-center p-4 rounded-md border border-gray-200 bg-white hover:bg-gray-50 transition-colors">
                            <div 
                              className={`w-3 h-3 rounded-full mr-4 ${
                                status === 'complete' ? 'bg-green-500' :
                                status === 'active' ? 'bg-blue-500' :
                                status === 'at-risk' ? 'bg-red-500' :
                                'bg-gray-400'
                              }`}
                            />
                            <div className="flex-1">
                              <div className="font-semibold text-gray-900">{task.name}</div>
                              <div className="text-sm text-gray-600 mt-1">
                                {new Date(task.startDate).toLocaleDateString()} - {new Date(task.endDate).toLocaleDateString()}
                                <span className="ml-3">•</span>
                                <span className="ml-3">{task.progressPercent || 0}% complete</span>
                                <span className="ml-3">•</span>
                                <span className="ml-3">${parseFloat(task.estimatedCost?.toString() || '0').toLocaleString()}</span>
                              </div>
                              <div className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium mt-2 ${
                                status === 'complete' ? 'bg-green-100 text-green-800' :
                                status === 'active' ? 'bg-blue-100 text-blue-800' :
                                status === 'at-risk' ? 'bg-red-100 text-red-800' :
                                'bg-gray-100 text-gray-800'
                              }`}>
                                {status === 'at-risk' ? 'At Risk' : 
                                 status === 'complete' ? 'Complete' :
                                 status === 'active' ? 'In Progress' : 'Pending'}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {getTasksForDate(currentDate).length === 0 && getMilestonesForDate(currentDate).length === 0 && (
                  <div className="text-center py-12 text-gray-500">
                    <h6 className="text-lg font-medium text-gray-600 mb-2">No Schedule Items</h6>
                    <p className="text-sm">No tasks or milestones are scheduled for this date</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Modern Timeline 2 View Component
// ============================================================================

const Timeline2View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, openScheduleCardDialog }) => {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [detailsDrawerOpen, setDetailsDrawerOpen] = useState(false);
  const [selectedPhaseFilter, setSelectedPhaseFilter] = useState<string[]>([]);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'active' | 'at-risk' | 'complete'>('all');
  const [selectedDateRange, setSelectedDateRange] = useState<'next14' | 'next30' | 'next60' | 'all'>('all');
  
  // Define phases for filtering
  const phases = useMemo(() => {
    const phaseNames = ['Planning', 'Demolition', 'Structural', 'MEP', 'Finishes', 'Other'];
    return phaseNames.map(name => {
      let phaseTasks: Task[] = [];
      if (name === 'Planning') phaseTasks = tasks.filter(t => t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('planning'));
      else if (name === 'Demolition') phaseTasks = tasks.filter(t => t.name.toLowerCase().includes('demolition'));
      else if (name === 'Structural') phaseTasks = tasks.filter(t => t.name.toLowerCase().includes('structural') || t.name.toLowerCase().includes('foundation'));
      else if (name === 'MEP') phaseTasks = tasks.filter(t => t.name.toLowerCase().includes('mep') || t.name.toLowerCase().includes('electrical') || t.name.toLowerCase().includes('plumbing'));
      else if (name === 'Finishes') phaseTasks = tasks.filter(t => t.name.toLowerCase().includes('finish') || t.name.toLowerCase().includes('interior'));
      else {
        const assignedTasks = ['Planning', 'Demolition', 'Structural', 'MEP', 'Finishes']
          .flatMap(p => tasks.filter(t => 
            (p === 'Planning' && (t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('planning'))) ||
            (p === 'Demolition' && t.name.toLowerCase().includes('demolition')) ||
            (p === 'Structural' && (t.name.toLowerCase().includes('structural') || t.name.toLowerCase().includes('foundation'))) ||
            (p === 'MEP' && (t.name.toLowerCase().includes('mep') || t.name.toLowerCase().includes('electrical') || t.name.toLowerCase().includes('plumbing'))) ||
            (p === 'Finishes' && (t.name.toLowerCase().includes('finish') || t.name.toLowerCase().includes('interior')))
          ));
        phaseTasks = tasks.filter(t => !assignedTasks.some(at => at.id === t.id));
      }
      return { name, tasks: phaseTasks };
    }).filter(phase => phase.tasks.length > 0);
  }, [tasks]);

  // Identify milestones from tasks
  const milestones = useMemo(() => {
    const now = new Date();
    return tasks
      .filter(t => t.name.toLowerCase().includes('milestone') || 
                   t.name.toLowerCase().includes('complete') ||
                   parseFloat(t.estimatedCost?.toString() || '0') > 50000)
      .map(task => {
        const status = calculateTaskStatus(task, now);
        const taskEnd = new Date(task.endDate);
        const isLate = status === 'at-risk';
        const isInProgress = status === 'active';
        const isComplete = status === 'complete';
        const isUpcoming = status === 'scheduled';
        
        return {
          ...task,
          status,
          isLate,
          isInProgress,
          isComplete,
          isUpcoming,
          endDate: task.endDate
        };
      })
      .sort((a, b) => new Date(a.endDate).getTime() - new Date(b.endDate).getTime());
  }, [tasks]);

  // Health metrics for the banner
  const healthMetrics = useMemo(() => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const percentComplete = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const milestonesRemaining = milestones.filter(m => !m.isComplete).length;
    
    // Calculate schedule variance in days
    const today = new Date();
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const totalProjectDays = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
    const scheduleVarianceDays = earnedValueMetrics?.scheduleVariance ? 
      Math.round(earnedValueMetrics.scheduleVariance / (parseFloat(project.totalBudget) / totalProjectDays)) : 0;
    
    return {
      percentComplete,
      atRiskTasks,
      milestonesRemaining,
      scheduleVarianceDays
    };
  }, [tasks, milestones, earnedValueMetrics, project]);

  // Filter milestones based on current filters
  const filteredMilestones = useMemo(() => {
    let filtered = milestones;
    
    // Apply phase filter
    if (selectedPhaseFilter.length > 0) {
      filtered = filtered.filter(m => {
        const taskPhase = phases.find(p => p.tasks.some(t => t.id === m.id))?.name;
        return taskPhase && selectedPhaseFilter.includes(taskPhase);
      });
    }
    
    // Apply status filter
    if (selectedStatusFilter !== 'all') {
      filtered = filtered.filter(m => {
        switch (selectedStatusFilter) {
          case 'active': return m.isInProgress;
          case 'at-risk': return m.isLate;
          case 'complete': return m.isComplete;
          default: return true;
        }
      });
    }
    
    // Apply date range filter
    if (selectedDateRange !== 'all') {
      const today = new Date();
      const cutoffDays = selectedDateRange === 'next14' ? 14 : selectedDateRange === 'next30' ? 30 : 60;
      const cutoffDate = new Date(today.getTime() + (cutoffDays * 24 * 60 * 60 * 1000));
      
      filtered = filtered.filter(m => {
        const milestoneDate = new Date(m.endDate);
        return milestoneDate >= today && milestoneDate <= cutoffDate;
      });
    }
    
    return filtered;
  }, [milestones, selectedPhaseFilter, selectedStatusFilter, selectedDateRange, phases]);

  // Group milestones by status
  const groupedMilestones = useMemo(() => {
    const late = filteredMilestones.filter(m => m.isLate);
    const inProgress = filteredMilestones.filter(m => m.isInProgress);
    const upcoming = filteredMilestones.filter(m => m.isUpcoming);
    const completed = filteredMilestones.filter(m => m.isComplete);
    
    return { late, inProgress, upcoming, completed };
  }, [filteredMilestones]);

  const handleMilestoneClick = (milestone: Task) => {
    setSelectedTask(milestone);
    setDetailsDrawerOpen(true);
  };

  const togglePhaseFilter = (phaseName: string) => {
    if (selectedPhaseFilter.includes(phaseName)) {
      setSelectedPhaseFilter(prev => prev.filter(p => p !== phaseName));
    } else {
      setSelectedPhaseFilter(prev => [...prev, phaseName]);
    }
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
      case 'complete': return <CheckCircle2 className="h-4 w-4 text-green-600" />;
      case 'active': return <Play className="h-4 w-4 text-blue-600" />;  
      case 'at-risk': return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
      default: return <Target className="h-4 w-4 text-gray-400" />;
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

  // Create milestone rail data (timeline positions)
  const milestoneRailData = useMemo(() => {
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const totalDays = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
    
    return milestones.map(milestone => {
      const milestoneDate = new Date(milestone.endDate);
      const position = ((milestoneDate.getTime() - projectStart.getTime()) / (projectEnd.getTime() - projectStart.getTime())) * 100;
      
      return {
        ...milestone,
        position: Math.max(0, Math.min(100, position))
      };
    }).sort((a, b) => a.position - b.position);
  }, [milestones, project]);
  return (
    <>
      <div className="space-y-6">
        {/* Health Banner with Chips */}
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                <Target className="h-6 w-6 text-blue-600" />
                Milestone Progress
              </h2>
            </div>
            
            {/* Health Chips Row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-blue-50 rounded-lg border border-blue-200">
                <div className="text-2xl font-bold text-blue-600">{healthMetrics.percentComplete.toFixed(0)}%</div>
                <div className="text-sm text-gray-600">Complete</div>
              </div>
              <div className="text-center p-3 bg-orange-50 rounded-lg border border-orange-200">
                <div className="text-2xl font-bold text-orange-600">{healthMetrics.atRiskTasks}</div>
                <div className="text-sm text-gray-600">At Risk</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg border border-green-200">
                <div className="text-2xl font-bold text-green-600">{healthMetrics.milestonesRemaining}</div>
                <div className="text-sm text-gray-600">Milestones Left</div>
              </div>
              <div className="text-center p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="text-2xl font-bold text-slate-600">
                  {healthMetrics.scheduleVarianceDays > 0 ? '+' : ''}{healthMetrics.scheduleVarianceDays}
                </div>
                <div className="text-sm text-gray-600">Variance (days)</div>
              </div>
            </div>
          </CardContent>
        </Card>



        {/* Filters Row */}
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
          <CardContent className="p-4">
            {/* Phase Chips */}
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-900">Phases:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {phases.map(phase => (
                  <Button
                    key={phase.name}
                    size="sm"
                    variant="outline"
                    onClick={() => togglePhaseFilter(phase.name)}
                    className={`rounded-full px-3 py-1 text-xs transition-all ${
                      selectedPhaseFilter.includes(phase.name)
                        ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {phase.name}
                    <span className="ml-1 text-xs opacity-75">({phase.tasks.length})</span>
                  </Button>
                ))}
              </div>
            </div>
            
            {/* Status and Date Filters */}
            <div className="flex flex-wrap gap-4">
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-900">Status:</span>
                <select 
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value as any)}
                  className="text-sm border border-gray-300 rounded px-2 py-1 bg-white"
                >
                  <option value="all">All</option>
                  <option value="active">Active</option>
                  <option value="at-risk">At Risk</option>
                  <option value="complete">Complete</option>
                </select>
              </div>
              
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-900">Timeline:</span>
                <select
                  value={selectedDateRange}
                  onChange={(e) => setSelectedDateRange(e.target.value as any)}
                  className="text-sm border border-gray-300 rounded px-2 py-1 bg-white"
                >
                  <option value="all">All</option>
                  <option value="next14">Next 14 days</option>
                  <option value="next30">Next 30 days</option>
                  <option value="next60">Next 60 days</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
        {/* Milestone Rail */}
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="h-4 w-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-900">Project Timeline</span>
            </div>
            
            <div className="relative h-12 bg-gray-100 rounded-lg p-2">
              {/* Timeline base */}
              <div className="absolute inset-x-2 top-1/2 h-0.5 bg-gray-300 transform -translate-y-1/2"></div>
              
              {/* Today marker */}
              {(() => {
                const today = new Date();
                const projectStart = new Date(project.startDate);
                const projectEnd = new Date(project.endDate);
                const todayPosition = ((today.getTime() - projectStart.getTime()) / (projectEnd.getTime() - projectStart.getTime())) * 100;
                
                if (todayPosition >= 0 && todayPosition <= 100) {
                  return (
                    <div 
                      className="absolute top-1/2 w-0.5 h-8 bg-red-500 transform -translate-y-1/2"
                      style={{ left: `${todayPosition}%` }}
                      title="Today"
                    ></div>
                  );
                }
                return null;
              })()}
              
              {/* Milestone chips */}
              {milestoneRailData.map(milestone => {
                const statusColor = milestone.isComplete ? 'bg-green-500' : 
                                   milestone.isLate ? 'bg-red-500' : 
                                   milestone.isInProgress ? 'bg-blue-500' : 'bg-gray-400';
                
                return (
                  <div
                    key={milestone.id}
                    className={`absolute top-1/2 w-3 h-3 rounded-full ${statusColor} transform -translate-y-1/2 -translate-x-1/2 cursor-pointer hover:scale-125 transition-transform shadow-sm`}
                    style={{ left: `${milestone.position}%` }}
                    onClick={() => handleMilestoneClick(milestone)}
                    title={milestone.name}
                  ></div>
                );
              })}
            </div>
            
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>{formatDate(project.startDate)}</span>
              <span>{formatDate(project.endDate)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Grouped Milestone List */}
        <div className="space-y-4">
          {/* Late Milestones */}
          {groupedMilestones.late.length > 0 && (
            <Card className="bg-red-50 border-red-200 rounded-lg shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-red-800">
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                  Late Milestones ({groupedMilestones.late.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {groupedMilestones.late.map(milestone => (
                  <div
                    key={milestone.id}
                    className="flex items-center justify-between p-3 bg-white rounded-lg border border-red-200 cursor-pointer hover:shadow-sm transition-all"
                    onClick={() => handleMilestoneClick(milestone)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                      <div>
                        <h4 className="font-medium text-gray-900">{milestone.name}</h4>
                        <p className="text-sm text-gray-600">{formatDate(milestone.endDate)} • {formatCurrency(parseFloat(milestone.estimatedCost?.toString() || '0'))}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          
          {/* In Progress Milestones */}
          {groupedMilestones.inProgress.length > 0 && (
            <Card className="bg-blue-50 border-blue-200 rounded-lg shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-blue-800">
                  <Clock className="h-5 w-5 text-blue-600" />
                  In Progress ({groupedMilestones.inProgress.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {groupedMilestones.inProgress.map(milestone => (
                  <div
                    key={milestone.id}
                    className="flex items-center justify-between p-3 bg-white rounded-lg border border-blue-200 cursor-pointer hover:shadow-sm transition-all"
                    onClick={() => handleMilestoneClick(milestone)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                      <div>
                        <h4 className="font-medium text-gray-900">{milestone.name}</h4>
                        <p className="text-sm text-gray-600">{formatDate(milestone.endDate)} • {formatCurrency(parseFloat(milestone.estimatedCost?.toString() || '0'))}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          
          {/* Upcoming Milestones */}
          {groupedMilestones.upcoming.length > 0 && (
            <Card className="bg-gray-50 border-gray-200 rounded-lg shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-gray-800">
                  <Calendar className="h-5 w-5 text-gray-600" />
                  Upcoming ({groupedMilestones.upcoming.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {groupedMilestones.upcoming.map(milestone => (
                  <div
                    key={milestone.id}
                    className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 cursor-pointer hover:shadow-sm transition-all"
                    onClick={() => handleMilestoneClick(milestone)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
                      <div>
                        <h4 className="font-medium text-gray-900">{milestone.name}</h4>
                        <p className="text-sm text-gray-600">{formatDate(milestone.endDate)} • {formatCurrency(parseFloat(milestone.estimatedCost?.toString() || '0'))}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-400" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          
          {/* Completed Milestones */}
          {groupedMilestones.completed.length > 0 && (
            <Card className="bg-green-50 border-green-200 rounded-lg shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2 text-green-800">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  Completed ({groupedMilestones.completed.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {groupedMilestones.completed.map(milestone => (
                  <div
                    key={milestone.id}
                    className="flex items-center justify-between p-3 bg-white rounded-lg border border-green-200 cursor-pointer hover:shadow-sm transition-all"
                    onClick={() => handleMilestoneClick(milestone)}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                      <div>
                        <h4 className="font-medium text-gray-900">{milestone.name}</h4>
                        <p className="text-sm text-gray-600">{formatDate(milestone.endDate)} • {formatCurrency(parseFloat(milestone.estimatedCost?.toString() || '0'))}</p>
                      </div>
                    </div>
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          
          {/* Empty State */}
          {filteredMilestones.length === 0 && (
            <Card className="bg-gray-50 border-gray-200 rounded-lg shadow-sm">
              <CardContent className="p-8 text-center">
                <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Milestones Found</h3>
                <p className="text-gray-600">Try adjusting your filters to see more milestones.</p>
                <Button
                  onClick={() => {
                    setSelectedPhaseFilter([]);
                    setSelectedStatusFilter('all');
                    setSelectedDateRange('all');
                  }}
                  variant="outline"
                  className="mt-4"
                >
                  Clear All Filters
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      
      {/* Shared Details Drawer */}
      {selectedTask && (
        <div className={`fixed inset-y-0 right-0 w-96 bg-white shadow-xl border-l border-gray-200 transform transition-transform duration-300 z-50 ${
          detailsDrawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}>
          <div className="h-full flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Milestone Details</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDetailsDrawerOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div>
                <h4 className="font-medium text-gray-900 mb-2">{selectedTask.name}</h4>
                <div className="space-y-2 text-sm text-gray-600">
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className={`font-medium ${
                      selectedTask.status === 'complete' ? 'text-green-600' :
                      selectedTask.status === 'at-risk' ? 'text-red-600' :
                      selectedTask.status === 'active' ? 'text-blue-600' : 'text-gray-600'
                    }`}>
                      {selectedTask.status === 'complete' ? 'Complete' :
                       selectedTask.status === 'at-risk' ? 'At Risk' :
                       selectedTask.status === 'active' ? 'In Progress' : 'Upcoming'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Due Date:</span>
                    <span>{formatDate(selectedTask.endDate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated Cost:</span>
                    <span>{formatCurrency(parseFloat(selectedTask.estimatedCost?.toString() || '0'))}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Progress:</span>
                    <span>{selectedTask.progressPercent || 0}%</span>
                  </div>
                </div>
              </div>
              
              {selectedTask.description && (
                <div>
                  <h5 className="font-medium text-gray-900 mb-2">Description</h5>
                  <p className="text-sm text-gray-600">{selectedTask.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      {/* Backdrop */}
      {detailsDrawerOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-25 z-40"
          onClick={() => setDetailsDrawerOpen(false)}
        ></div>
      )}
    </>
  );
};
// ============================================================================
// Main Schedule Page Component
// ============================================================================

interface ScheduleProps {}

const Schedule: React.FC<ScheduleProps> = () => {
  const [activeView, setActiveView] = useState<'timeline2' | 'split3' | 'calendar'>('timeline2');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  
  // Main UI state
  const [isAILoading, setIsAILoading] = useState(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<string>('');
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);
  
  // Project selection via URL param
  const selectedProjectId = 1; // Default Brooklyn Heights
  
  const { data: projects } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error, updateTask, refreshAll } = useUnifiedProjectData(selectedProjectId);
  
  // Schedule Metric Dialog State
  const [selectedMetric, setSelectedMetric] = useState<'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore' | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  
  // Schedule card dialog functions
  const [selectedScheduleCard, setSelectedScheduleCard] = useState<'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining' | null>(null);
  
  // Detail View Card Dialog State
  const [selectedDetailCard, setSelectedDetailCard] = useState<'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance' | null>(null);
  
  // Open metric dialog function
  const openMetricDialog = (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => {
    setSelectedMetric(metric);
    setShowDetails(false); // Reset collapsible state when opening new dialog
  };

  // Schedule card dialog functions
  const openScheduleCardDialog = (card: 'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining') => {
    setSelectedScheduleCard(card);
  };

  const handleScheduleCardDialogClose = () => {
    setSelectedScheduleCard(null);
  };

  // Detail card dialog functions
  const openDetailCardDialog = (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance') => {
    setSelectedDetailCard(card);
  };

  const handleDetailCardDialogClose = () => {
    setSelectedDetailCard(null);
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
          tasks: tasks,
          earnedValueMetrics: earnedValueMetrics
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.analysis || 'Analysis completed successfully';
    } catch (error) {
      console.error('Schedule analysis error:', error);
      return 'Schedule analysis failed. Please try again.';
    }
  };

  const runCompleteAppAnalysis = async (): Promise<string> => {
    try {
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageType: 'complete-app',
          project: project,
          tasks: tasks,
          earnedValueMetrics: earnedValueMetrics
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.analysis || 'Complete analysis performed successfully';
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

    // Parallel Activities
    const parallelActivities = Math.max(1, tasks.filter(task => {
      const startDate = new Date(task.startDate);
      return tasks.some(otherTask => {
        const otherStartDate = new Date(otherTask.startDate);
        return otherTask.id !== task.id && 
               Math.abs(startDate.getTime() - otherStartDate.getTime()) < 24 * 60 * 60 * 1000; // Same day
      });
    }).length);

    // Risk Score - tasks behind schedule
    const today = new Date();
    const behindScheduleTasks = tasks.filter(task => {
      const endDate = new Date(task.endDate);
      return endDate < today && task.progressPercent < 100;
    }).length;
    const riskScore = Math.min(10, (behindScheduleTasks / Math.max(tasks.length, 1)) * 10);

    return { criticalPathLength, totalFloat, parallelActivities, riskScore };
  }, [tasks]);

  // Calculate detailed metrics for the page
  const detailedMetrics = useMemo(() => {
    if (!tasks || tasks.length === 0) {
      return {
        totalTasks: 0,
        completedTasks: 0,
        atRiskTasks: 0,
        overdueTasks: 0,
        estBudget: 0,
        actualCost: 0,
        avgProgress: 0,
        budgetVariance: 0
      };
    }

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.progressPercent >= 100).length;
    
    const today = new Date();
    const atRiskTasks = tasks.filter(t => {
      const endDate = new Date(t.endDate);
      return endDate < today && t.progressPercent < 100;
    }).length;
    
    const overdueTasks = tasks.filter(t => {
      const endDate = new Date(t.endDate);
      return endDate < today && t.progressPercent < 100;
    }).length;

    const estBudget = tasks.reduce((sum, t) => sum + parseFloat(t.estimatedCost?.toString() || '0'), 0);
    const actualCost = tasks.reduce((sum, t) => sum + parseFloat(t.actualCost?.toString() || '0'), 0);
    const avgProgress = totalTasks > 0 ? tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / totalTasks : 0;
    const budgetVariance = estBudget > 0 ? ((actualCost - estBudget) / estBudget * 100) : 0;

    return {
      totalTasks,
      completedTasks,
      atRiskTasks,
      overdueTasks,
      estBudget,
      actualCost,
      avgProgress,
      budgetVariance
    };
  }, [tasks]);

  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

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
        <main className="p-8">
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
            <h1 className="text-2xl font-bold text-card-foreground">Schedule</h1>
            
            {/* View Toggle Buttons */}
            <div className="flex items-center gap-1">
              {(['timeline2', 'split3', 'calendar'] as const).map(view => (
                <button
                  key={view}
                  onClick={() => setActiveView(view)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors duration-200 ${
                    activeView === view
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                  }`}
                >
                  {view === 'split3' ? 'Detail View' : 
                   view === 'timeline2' ? 'Gantt View' :
                   view === 'calendar' ? 'Calendar' : view}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
          {/* Main Content Card */}
          <Card className="border-0 shadow-none bg-transparent">
            <CardContent className="p-0">
              {activeView === 'timeline2' && <Timeline2View tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} openScheduleCardDialog={openScheduleCardDialog} />}
              {activeView === 'split3' && <Split3View tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} updateTask={updateTask} openDetailCardDialog={openDetailCardDialog} openMetricDialog={openMetricDialog} />}
              {activeView === 'calendar' && <CalendarView tasks={tasks} project={project} />}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Schedule Card Dialog */}
      <Dialog open={selectedScheduleCard !== null} onOpenChange={handleScheduleCardDialogClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedScheduleCard === 'plannedDuration' && 'Planned Duration'}
              {selectedScheduleCard === 'daysInProgress' && 'Days In Progress'}
              {selectedScheduleCard === 'atRiskTasks' && 'At-Risk Tasks'}
              {selectedScheduleCard === 'daysRemaining' && 'Days Remaining'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedScheduleCard === 'plannedDuration' && (
              <>
                <div className="text-2xl font-bold text-primary">
                  {scheduleMetrics.criticalPathLength} days
                </div>
                <p className="text-sm text-muted-foreground">
                  This is the estimated time to complete the project based on the critical path method.
                </p>
              </>
            )}
            {selectedScheduleCard === 'daysInProgress' && (
              <>
                <div className="text-2xl font-bold text-blue-600">
                  {(() => {
                    const startDate = new Date(project.startDate);
                    const today = new Date();
                    const diffTime = Math.abs(today.getTime() - startDate.getTime());
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    return diffDays;
                  })()} days
                </div>
                <p className="text-sm text-muted-foreground">
                  Number of days since the project started.
                </p>
              </>
            )}
            {selectedScheduleCard === 'atRiskTasks' && (
              <>
                <div className="text-2xl font-bold text-red-600">
                  {tasks.filter(t => {
                    const endDate = new Date(t.endDate);
                    const today = new Date();
                    return endDate < today && t.progressPercent < 100;
                  }).length} tasks
                </div>
                <p className="text-sm text-muted-foreground">
                  Tasks that are behind schedule and need attention.
                </p>
              </>
            )}
            {selectedScheduleCard === 'daysRemaining' && (
              <>
                <div className="text-2xl font-bold text-green-600">
                  {(() => {
                    const endDate = new Date(project.endDate);
                    const today = new Date();
                    const diffTime = Math.abs(endDate.getTime() - today.getTime());
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    return diffDays;
                  })()} days
                </div>
                <p className="text-sm text-muted-foreground">
                  Estimated days remaining until project completion.
                </p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Card Dialog */}
      <Dialog open={selectedDetailCard !== null} onOpenChange={handleDetailCardDialogClose}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {selectedDetailCard === 'totalTasks' && 'Total Tasks'}
              {selectedDetailCard === 'completedTasks' && 'Completed Tasks'}
              {selectedDetailCard === 'atRiskTasks' && 'At-Risk Tasks'}
              {selectedDetailCard === 'overdueTasks' && 'Overdue Tasks'}
              {selectedDetailCard === 'estBudget' && 'Estimated Budget'}
              {selectedDetailCard === 'actualCost' && 'Actual Cost'}
              {selectedDetailCard === 'avgProgress' && 'Average Progress'}
              {selectedDetailCard === 'budgetVariance' && 'Budget Variance'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedDetailCard === 'totalTasks' && (
              <>
                <div className="text-2xl font-bold text-blue-600">
                  {detailedMetrics.totalTasks} tasks
                </div>
                <p className="text-sm text-muted-foreground">
                  Total number of tasks in the project across all phases.
                </p>
              </>
            )}
            {selectedDetailCard === 'completedTasks' && (
              <>
                <div className="text-2xl font-bold text-green-600">
                  {detailedMetrics.completedTasks} tasks
                </div>
                <p className="text-sm text-muted-foreground">
                  Tasks that have been completed (100% progress).
                </p>
              </>
            )}
            {selectedDetailCard === 'atRiskTasks' && (
              <>
                <div className="text-2xl font-bold text-red-600">
                  {detailedMetrics.atRiskTasks} tasks
                </div>
                <p className="text-sm text-muted-foreground">
                  Tasks that are behind schedule and need immediate attention.
                </p>
              </>
            )}
            {selectedDetailCard === 'overdueTasks' && (
              <>
                <div className="text-2xl font-bold text-orange-600">
                  {detailedMetrics.overdueTasks} tasks
                </div>
                <p className="text-sm text-muted-foreground">
                  Tasks that have passed their due date.
                </p>
              </>
            )}
            {selectedDetailCard === 'estBudget' && (
              <>
                <div className="text-2xl font-bold text-blue-600">
                  {formatCurrency(detailedMetrics.estBudget)}
                </div>
                <p className="text-sm text-muted-foreground">
                  Total estimated budget for all project tasks.
                </p>
              </>
            )}
            {selectedDetailCard === 'actualCost' && (
              <>
                <div className="text-2xl font-bold text-purple-600">
                  {formatCurrency(detailedMetrics.actualCost)}
                </div>
                <p className="text-sm text-muted-foreground">
                  Total actual cost incurred so far.
                </p>
              </>
            )}
            {selectedDetailCard === 'avgProgress' && (
              <>
                <div className="text-2xl font-bold text-indigo-600">
                  {detailedMetrics.avgProgress.toFixed(1)}%
                </div>
                <p className="text-sm text-muted-foreground">
                  Average completion percentage across all tasks.
                </p>
              </>
            )}
            {selectedDetailCard === 'budgetVariance' && (
              <>
                <div className={`text-2xl font-bold ${
                  detailedMetrics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'
                }`}>
                  {detailedMetrics.budgetVariance > 0 ? '+' : ''}{detailedMetrics.budgetVariance.toFixed(1)}%
                </div>
                <p className="text-sm text-muted-foreground">
                  Budget variance - positive means over budget, negative means under budget.
                </p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Task Detail Drawer */}
      {selectedTask && (
        <TaskDetailDrawer 
          isOpen={taskDetailOpen}
          onClose={() => {
            setTaskDetailOpen(false);
            setSelectedTask(null);
          }}
          task={selectedTask}
          project={project}
          updateTask={updateTask}
          refreshAll={refreshAll}
        />
      )}
    </div>
  );
};

export default Schedule;
