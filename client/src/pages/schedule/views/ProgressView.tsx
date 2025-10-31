import React, { useCallback, useMemo, useState } from "react";
import { Task } from "@shared/schema";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TaskPhaseSelector } from "@/components/task-phase-selector";
import { FILTER_TYPES, TASK_STATUSES } from "@/lib/constants";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { calculateTaskStatus } from "@/lib/task-status";
import { toNumber } from "@/lib/utils";
import { ViewProps } from "../types";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Clock,
  DollarSign,
  Eye,
  Filter,
  GitBranch,
  MapPin,
  Play,
  Target
} from "lucide-react";

const ProgressView: React.FC<ViewProps> = ({ 
  tasks, 
  filteredTasks: parentFilteredTasks, 
  project, 
  earnedValueMetrics, 
  openScheduleCardDialog, 
  openDetailCardDialog, 
  openMilestoneDrawer,
  searchTerm: propSearchTerm,
  setSearchTerm: propSetSearchTerm,
  activeFilters: propActiveFilters,
  setActiveFilters: propSetActiveFilters
}) => {
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set());
  const [showAdvancedMetrics, setShowAdvancedMetrics] = useState(false);
  const [selectedPhase, setSelectedPhase] = useState<string>('All Tasks');
  
  // Local state as fallback if parent doesn't provide filter state
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [localActiveFilters, setLocalActiveFilters] = useState<string[]>([]);
  
  // Use parent's filter state if provided, otherwise use local state
  const searchTerm = propSearchTerm ?? localSearchTerm;
  const setSearchTerm = propSetSearchTerm ?? setLocalSearchTerm;
  const activeFilters = propActiveFilters ?? localActiveFilters;
  const setActiveFilters = propSetActiveFilters ?? setLocalActiveFilters;

  // Use consistent now date for all calculations in this component
  const now = new Date();
  
  // Use parent's filtered tasks if provided, otherwise use all tasks
  const baseTasksForFiltering = parentFilteredTasks || tasks;

  // Group tasks into phases based on task.phase field
  // Use baseTasksForFiltering to respect parent's search/filter state
  const phases = useMemo(() => {
    const phaseGroups: Record<string, Task[]> = {
      'Planning': baseTasksForFiltering.filter(t => t.phase === 'Planning'),
      'Demolition': baseTasksForFiltering.filter(t => t.phase === 'Demolition'),
      'Structural': baseTasksForFiltering.filter(t => t.phase === 'Structural'),
      'MEP': baseTasksForFiltering.filter(t => t.phase === 'MEP'),
      'Finishes': baseTasksForFiltering.filter(t => t.phase === 'Finishes'),
      'Other': baseTasksForFiltering.filter(t => t.phase === 'Other' || !t.phase)
    };
    
    // Filter out empty phases
    Object.keys(phaseGroups).forEach(phase => {
      if (phaseGroups[phase].length === 0) {
        delete phaseGroups[phase];
      }
    });
    
    // Filter by selected phase if not 'All Tasks'
    if (selectedPhase !== 'All Tasks') {
      // Handle specific phase selection
      const selectedPhaseTasks = phaseGroups[selectedPhase] || [];
      if (selectedPhaseTasks.length > 0) {
      return {
        [selectedPhase]: selectedPhaseTasks
      };
      }
      // If no tasks found for selected phase, show all tasks
      return Object.entries(phaseGroups);
    }
    
    return Object.entries(phaseGroups).map(([name, phaseTasks]) => {
      const completedTasks = phaseTasks.filter(t => calculateTaskStatus(t, now) === 'complete').length;
      const totalTasks = phaseTasks.length;
      const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

      const criticalTasks = phaseTasks.filter(t => calculateTaskStatus(t, now) === 'at-risk').length;
      const milestoneTasks = phaseTasks.filter(t => t.name.toLowerCase().includes('milestone') || 
                                                    t.name.toLowerCase().includes('complete') ||
                                                    toNumber(t.estimatedCost) > 50000).length;
      
      // Calculate phase date range
      const phaseDates = phaseTasks.length > 0 ? {
        start: new Date(Math.min(...phaseTasks.map(t => new Date(t.startDate).getTime()))),
        end: new Date(Math.max(...phaseTasks.map(t => new Date(t.endDate).getTime())))
      } : null;
      
      // Calculate phase health
      const onTrackTasks = phaseTasks.filter(t => calculateTaskStatus(t, now) === 'complete' || calculateTaskStatus(t, now) === 'active').length;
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
  }, [baseTasksForFiltering]);

  // Executive summary metrics - synchronized with dashboard and other views
  const executiveSummary = useMemo(() => {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    
    // Use same calculation logic as dashboard for consistency
    const percentComplete = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;
    
    // Simplified task calculation - sync with Project Progress cards
    const incompleteTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) !== 'complete').length;
    const milestonesRemaining = incompleteTasks; // Show actual remaining tasks, not artificial milestones
    
    // Enhanced critical issues analysis - synchronized with Detail View
    const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const overdueTasks = tasks.filter(t => {
      const status = calculateTaskStatus(t, new Date());
      return status === 'at-risk' && new Date(t.endDate) < new Date();
    }).length;
    
    const overdueTasksCount = overdueTasks; // Simple count of overdue tasks
    
    // Use same logic as dashboard for critical path calculation
    const criticalPathDelays = atRiskTasks;
    
    const criticalIssues = {
      total: atRiskTasks,
      criticalPathDelays,
      overdueTasksCount,
      overdueTasks,
      label: overdueTasksCount > 0 ? 'Overdue Tasks' : 
             criticalPathDelays > 0 ? 'Critical Path Delays' : 'At-Risk Tasks'
    };
    
    // Include earned value metrics for synchronization
    const budgetMetrics = {
      plannedValue: earnedValueMetrics?.plannedValue || 0,
      earnedValue: earnedValueMetrics?.earnedValue || 0,
      actualCost: earnedValueMetrics?.actualCost || 0,
      scheduleVariance: earnedValueMetrics?.scheduleVariance || 0,
      costVariance: earnedValueMetrics?.costVariance || 0,
      schedulePerformanceIndex: earnedValueMetrics?.schedulePerformanceIndex || 1,
      costPerformanceIndex: earnedValueMetrics?.costPerformanceIndex || 1
    };
    
    return { 
      percentComplete, 
      milestonesRemaining, 
      criticalIssues, 
      budgetMetrics,
      totalTasks,
      completedTasks
    };
  }, [tasks, earnedValueMetrics]);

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

  // baseTasksForFiltering already has parent's search/filter applied
  // ProgressView uses the parent's filtered tasks directly
  const filteredTasks = baseTasksForFiltering;
  
  // Group filtered tasks into phases
  const filteredPhases = useMemo(() => {
    const phaseGroups: Record<string, Task[]> = {
      'Planning': filteredTasks.filter(t => t.phase === 'Planning'),
      'Demolition': filteredTasks.filter(t => t.phase === 'Demolition'),
      'Structural': filteredTasks.filter(t => t.phase === 'Structural'),
      'MEP': filteredTasks.filter(t => t.phase === 'MEP'),
      'Finishes': filteredTasks.filter(t => t.phase === 'Finishes'),
      'Other': filteredTasks.filter(t => t.phase === 'Other' || !t.phase)
    };

    // Filter out empty phases
    Object.keys(phaseGroups).forEach(phase => {
      if (phaseGroups[phase].length === 0) {
        delete phaseGroups[phase];
      }
    });
    
    return Object.entries(phaseGroups).map(([name, phaseTasks]) => {
      const completedTasks = phaseTasks.filter(t => calculateTaskStatus(t, now) === 'complete').length;
      const totalTasks = phaseTasks.length;
      const progressPercent = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

      const criticalTasks = phaseTasks.filter(t => calculateTaskStatus(t, now) === 'at-risk').length;
      const milestoneTasks = phaseTasks.filter(t => t.name.toLowerCase().includes('milestone') || 
                                                    t.name.toLowerCase().includes('complete') ||
                                                    toNumber(t.estimatedCost) > 50000).length;
      
      // Calculate phase date range
      const phaseDates = phaseTasks.length > 0 ? {
        start: new Date(Math.min(...phaseTasks.map(t => new Date(t.startDate).getTime()))),
        end: new Date(Math.max(...phaseTasks.map(t => new Date(t.endDate).getTime())))
      } : null;
      
      // Calculate phase health
      const onTrackTasks = phaseTasks.filter(t => calculateTaskStatus(t, now) === 'complete' || calculateTaskStatus(t, now) === 'active').length;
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
  }, [filteredTasks]);
  return (
    <>
      <div className="space-y-6">
        {/* Executive Summary - Non-Sticky Header */}
        <div className="pb-4">
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2 text-gray-900">
            <BarChart3 className="h-6 w-6 text-blue-600" />
            Executive Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Executive Summary - Four Cards in One Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {(() => {
              // Calculate detailed metrics
              const today = new Date();
              const projectStart = new Date(project.startDate);
              const projectEnd = new Date(project.endDate);
              const totalProjectDays = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
              const daysElapsed = Math.max(0, Math.ceil((today.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
              const daysRemaining = Math.max(0, Math.ceil((projectEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
              
              return (
                <>
                                    {/* Project Complete - Simple */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg p-3 cursor-pointer hover:shadow-sm transition-shadow text-center"
                    onClick={() => openDetailCardDialog?.('completedTasks')}
                  >
                    <div className="text-lg font-bold text-blue-600">
                      {executiveSummary.percentComplete.toFixed(0)}%
                    </div>
                    <div className="text-xs font-medium text-gray-600">Complete</div>
                  </div>

                  {/* Total Tasks - keep click target consistent */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-orange-500 rounded-lg p-3 cursor-pointer hover:shadow-sm transition-shadow text-center"
                    onClick={() => openDetailCardDialog?.('totalTasks')}
                  >
                    <div className="text-lg font-bold text-orange-600">
                      {executiveSummary.totalTasks}
                    </div>
                    <div className="text-xs font-medium text-gray-600">Total Tasks</div>
                  </div>

                                    {/* At Risk Tasks - Simple */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-red-500 rounded-lg p-3 cursor-pointer hover:shadow-sm transition-shadow text-center"
                    onClick={() => openScheduleCardDialog?.('atRiskTasks')}
                  >
                    <div className="text-lg font-bold text-red-600">{executiveSummary.criticalIssues.total}</div>
                    <div className="text-xs font-medium text-gray-600">At Risk</div>
                  </div>

                  {/* Days Remaining - matches dialog content */}
                  <div 
                    className="bg-white border border-gray-200 border-l-4 border-l-green-500 rounded-lg p-3 cursor-pointer hover:shadow-sm transition-shadow text-center"
                    onClick={() => openScheduleCardDialog?.('daysRemaining')}
                  >
                    <div className="text-lg font-bold text-green-600">
                      {daysRemaining}d
                    </div>
                    <div className="text-xs font-medium text-gray-600">Days Remaining</div>
                  </div>
                </>
              );
            })()}
          </div>

        </CardContent>
      </Card>
      </div>



      {/* Filter Controls with Tooltips - Fixed Position */}
      <div className="my-4 p-4 rounded-lg bg-white border border-gray-200 shadow-sm schedule-toolbar">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-900">Filter:</span>
            </div>
            
            {/* Phase Selector Dropdown */}
            <TaskPhaseSelector
              tasks={tasks}
              selectedPhase={selectedPhase}
              onPhaseSelect={setSelectedPhase}
              className="mr-4"
            />
            
            <div className="flex gap-2">
            {[
              { 
                key: FILTER_TYPES.ACTIVE, 
                label: 'Active',
                tooltip: 'Show phases currently in progress'
              },
              { 
                key: FILTER_TYPES.AT_RISK, 
                label: 'At Risk',
                tooltip: 'Show phases with overdue tasks or at-risk milestones'
              },
              { 
                key: FILTER_TYPES.OVERDUE, 
                label: 'Overdue',
                tooltip: 'Show only overdue phases with tasks on the critical path'
              },
              { 
                key: FILTER_TYPES.UPCOMING, 
                label: 'Upcoming',
                tooltip: 'Show tasks starting today or later'
              },
              { 
                key: FILTER_TYPES.COMPLETED, 
                label: 'Completed',
                tooltip: 'Show completed milestones and phases'
              }
            ].map((filter) => {
              const isActive = activeFilters.includes(filter.key);
              return (
                <Button
                  key={filter.key}
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (isActive) {
                      // Remove filter
                      setActiveFilters(activeFilters.filter(f => f !== filter.key));
                    } else {
                      // Add filter
                      setActiveFilters([...activeFilters, filter.key]);
                    }
                  }}
                  className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
                    isActive
                      ? ''
                      : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
                  }`}
                  style={isActive ? {
                    backgroundColor: 'rgba(96, 165, 250, 0.15)',  // match phase selector tint
                    borderColor: 'rgba(96, 165, 250, 0.30)',      // match phase selector border
                    color: '#1e40af'                               // match phase selector text blue
                  } : undefined}
                  title={filter.tooltip}
                >
                  <span className="text-sm font-medium">{filter.label}</span>
                </Button>
              );
            })}
          </div>
        </div>
        </div>
      </div>
        {/* Removed phase breakdown section */}
        
        {/* Key Project Milestones - McKinsey/BCG Professional Styling */}
        <Card className="mt-8 mb-24 bg-white border border-gray-200 rounded-lg shadow-sm">
          <CardHeader className="p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CardTitle className="text-xl flex items-center gap-2 font-semibold" style={{ color: '#001F3F' }}>
                  <Calendar className="h-6 w-6" style={{ color: '#001F3F' }} />
                  Project Progress Overview
                </CardTitle>
              </div>
              
            </div>
            
            <p className="text-sm text-gray-600 mt-1">
              Monitor progress of all {tasks.length} project tasks with real-time status and budget tracking
            </p>
          </CardHeader>
          <CardContent>
            {(() => {
              // Show actual Brooklyn project tasks as progress items - honest task progress approach
              // SIMPLIFIED: Show actual Brooklyn project tasks as progress items
              const generateTaskProgress = () => {
                // Filter tasks based on selected phase
                let filteredTasks = tasks;
                if (selectedPhase !== 'All Tasks') {
                  // Filter by selected phase using task.phase field
                  filteredTasks = tasks.filter(task => task.phase === selectedPhase);
                }
                
                return filteredTasks.map((task, index) => {
                const today = new Date();
                    const taskEndDate = new Date(task.endDate);
                  
                                    // Status mapping with proper risk assessment while minimizing artificial drawer content
                  let status = 'upcoming'; // Default for future tasks not started
                  if (task.progressPercent === 100) {
                    status = 'completed-on-time'; // Maps to 'completed' (acceptable content)
                  } else if (task.progressPercent > 0) {
                    // Task has started
                    status = 'active'; // Falls through to default case (generic but acceptable)
                      if (taskEndDate < today) {
                      status = 'overdue'; // Task started but past deadline
                      }
                  } else if (taskEndDate < today) {
                    // Task not started and past deadline
                    status = 'overdue'; // Clear overdue status
                    } else {
                    // Task not started but check how close to deadline
                    const daysUntilDeadline = Math.ceil((taskEndDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                    if (daysUntilDeadline <= 7) {
                      status = 'at-risk'; // Approaching deadline
                    } else if (daysUntilDeadline <= 30) {
                      status = 'upcoming'; // Within a month
                      } else {
                      status = 'planned'; // Far future
                    }
                  }

                                    return {
                    id: task.id,
                    title: task.name,
                    description: task.description,
                      targetDate: task.endDate,
                      startDate: task.startDate,
                    actualDate: task.progressPercent === 100 ? task.endDate : null,
                      status: status,
                      budgetSpent: toNumber(task.actualCost),
                      totalBudget: toNumber(task.estimatedCost),
                    phase: null, // No artificial phase labeling - let card show real task info
                    taskCount: null, // No artificial task counting
                    completedTasks: null, // No artificial completion counting  
                    atRiskTasks: null, // No artificial risk counting
                      progressPercent: task.progressPercent || 0,
                    isTask: true
                  };
                });
              };

              const allTaskProgress = generateTaskProgress();
              const keyMilestones = allTaskProgress.filter(task => {
                if (selectedFilter === 'completed') {
                  return task.status === 'completed-on-time' || task.status === 'completed-late';
                }
                
                switch (selectedFilter) {
                  case 'critical':
                    return task.status === 'at-risk' || task.status === 'overdue'; // Critical includes both at-risk and overdue
                  case 'current':
                    return task.status === 'active'; // Currently in progress
                  case FILTER_TYPES.OVERDUE:
                    return task.status === 'overdue'; // Past deadline
                  case FILTER_TYPES.UPCOMING:
                    {
                      const start = new Date((task as any).startDate || task.targetDate);
                      if (isNaN(start.getTime())) return false;
                      const progress = (task as any).progressPercent ?? 0;
                      const startOfToday = new Date();
                      startOfToday.setHours(0, 0, 0, 0);
                      return progress < 100 && start >= startOfToday;
                    }
                  case FILTER_TYPES.ALL:
                  default:
                    return true;
                }
              });

              // Calculate summary stats
              const completed = keyMilestones.filter(m => m.status === 'completed-on-time' || m.status === 'completed-late').length;
              const late = keyMilestones.filter(m => m.status === 'completed-late').length;
              const inProgress = keyMilestones.filter(m => m.status === 'active').length; // Updated to match new status
              const upcoming = keyMilestones.filter(m => m.status === 'upcoming' || m.status === 'planned').length; // Updated to match new status
              const total = keyMilestones.length;

              // Group milestones by time horizon
              const pastMilestones = keyMilestones.filter(m => m.status === 'completed-on-time');
              const lateMilestones = keyMilestones.filter(m => m.status === 'completed-late');
              const currentMilestones = keyMilestones.filter(m => m.status === 'active');
              const atRiskMilestones = keyMilestones.filter(m => m.status === 'at-risk' || m.status === 'overdue'); // Include both at-risk and overdue
              const futureMilestones = keyMilestones.filter(m => m.status === 'upcoming' || m.status === 'planned');
              

              const getStatusIcon = (status: string) => {
                switch (status) {
                  case 'completed-on-time':
                    return <CheckCircle2 className="h-6 w-6 text-green-600" aria-label="Completed on time" />;
                  case 'completed-late':
                    return <AlertTriangle className="h-6 w-6 text-yellow-600" aria-label="Completed late" />;
                  case 'active':
                    return <Clock className="h-6 w-6 text-blue-600" aria-label="In progress" />;
                  case 'at-risk':
                    return <AlertTriangle className="h-6 w-6 text-orange-600" aria-label="At risk" />;
                  case FILTER_TYPES.OVERDUE:
                    return <AlertTriangle className="h-6 w-6 text-red-600" aria-label="Overdue" />;
                  case FILTER_TYPES.UPCOMING:
                    return <Calendar className="h-6 w-6 text-blue-500" aria-label="Upcoming" />;
                  case 'planned':
                    return <Calendar className="h-6 w-6 text-gray-500" aria-label="Planned" />;
                  default:
                    return <Target className="h-6 w-6 text-gray-400" aria-label="Scheduled" />;
                }
              };

              const formatMilestoneDate = (targetDate: string, actualDate: string | null, status: string) => {
                const target = new Date(targetDate);
                const actual = actualDate ? new Date(actualDate) : null;
                
                if (actual) {
                  const daysDiff = Math.ceil((actual.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
                  return (
                    <div>
                      <div className="font-medium text-gray-900">
                        Completed: {formatDate(actualDate!)}
                        {daysDiff > 0 && <span className="text-red-600 ml-2">({daysDiff} days late)</span>}
                        {daysDiff < 0 && <span className="text-green-600 ml-2">({Math.abs(daysDiff)} days early)</span>}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        Target: {formatDate(targetDate)}
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <div className="font-medium text-gray-900">
                      Target: {formatDate(targetDate)}
                    </div>
                  );
                }
              };

              const renderSparkline = (targetDate: string, actualDate: string | null) => {
                if (!actualDate) return null;
                
                const target = new Date(targetDate);
                const actual = new Date(actualDate);
                const daysDiff = Math.ceil((actual.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
                
                return (
                  <div className="flex items-center space-x-1 mt-2">
                    <div className="flex items-center">
                      <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                      <div className={`h-0.5 w-8 ${daysDiff > 0 ? 'bg-red-300' : 'bg-green-300'}`}></div>
                      <div className={`w-2 h-2 ${daysDiff > 0 ? 'bg-red-500' : 'bg-green-500'} rounded-full`}></div>
                    </div>
                    <span className="text-xs text-gray-500 ml-2">Target → Actual</span>
                  </div>
                );
              };
              const MilestoneGroup = ({ title, milestones, bgColor, textColor, icon }: any) => {
                if (milestones.length === 0) return null;
                
                const [isExpanded, setIsExpanded] = React.useState(milestones.length <= 3); // Auto-collapse if more than 3 items
                const [showAll, setShowAll] = React.useState(milestones.length <= 2); // Show all if 2 or fewer
                
                const visibleMilestones = showAll ? milestones : milestones.slice(0, 2);
                const hiddenCount = milestones.length - visibleMilestones.length;
                
                return (
                  <div className="mb-8">
                    {/* Professional McKinsey-style Group Header */}
                    <div className={`sticky top-20 z-20 mb-6 rounded-lg shadow-sm border ${bgColor}`}>
                      <div className="flex items-center justify-between px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-white/80 rounded-lg shadow-sm">
                            {icon}
                          </div>
                          <div>
                            <h4 className={`font-bold text-lg ${textColor}`}>{title}</h4>
                            <p className="text-sm text-gray-600 font-medium">{milestones.length} milestone{milestones.length !== 1 ? 's' : ''}</p>
                          </div>
                        </div>
                        
                        {/* Mobile Accordion Toggle */}
                        <button 
                          onClick={() => setIsExpanded(!isExpanded)}
                          className="md:hidden p-2 rounded-lg bg-white/60 hover:bg-white/80 transition-all duration-200"
                        >
                          <ChevronDown className={`w-5 h-5 text-gray-600 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180' : ''
                          }`} />
                        </button>
                      </div>
                    </div>
                    
                    {/* Collapsible Content */}
                    <div className={`space-y-4 ${!isExpanded ? 'hidden md:block' : ''}`}>
                      {visibleMilestones.map((milestone: any) => (
                        <Card key={milestone.id} className="bg-white border border-gray-200 rounded-xl shadow-sm hover:shadow-lg transition-all duration-300 hover:scale-[1.02] group">
                          <CardContent className="p-6">
                            <div className="flex items-start gap-6">
                              <div className="mt-1 p-3 bg-gray-50 rounded-lg group-hover:bg-gray-100 transition-colors duration-200" role="img">
                                {getStatusIcon(calculateTaskStatus(milestone, new Date()))}
                              </div>
                              
                              <div className="flex-1">
                                <div className="flex justify-between items-start mb-4">
                                  <div className="flex-1">
                                    <h5 className="font-bold text-gray-900 text-xl mb-2 leading-tight">
                                      {milestone.title}
                                    </h5>
                                    <p className="text-gray-600 leading-relaxed">
                                      {milestone.description}
                                    </p>
                                  </div>
                                  
                                  <Badge 
                                    variant={
                                      milestone.status === 'completed-on-time' ? 'default' :
                                      milestone.status === 'completed-late' ? 'destructive' :
                                      milestone.status === 'in-progress' ? 'secondary' : 'outline'
                                    }
                                    className="ml-4 px-3 py-1 text-sm font-semibold"
                                  >
                                    {milestone.status === 'completed-on-time' ? 'Completed On Time' :
                                     milestone.status === 'completed-late' ? 'Completed Late' :
                                     milestone.status === 'in-progress' ? 'In Progress' : 'Upcoming'}
                                  </Badge>
                                </div>
                                
                                <div className="mt-4 grid grid-cols-2 gap-3">
                                  <div className="bg-gray-50 rounded-lg p-3">
                                    <div className="flex items-center gap-1.5 mb-2">
                                      <Calendar className="h-3 w-3 text-blue-600" />
                                      <h6 className="font-semibold text-gray-900 text-sm">Timeline</h6>
                                    </div>
                                    <div className="text-sm">
                                      {formatMilestoneDate(milestone.targetDate, milestone.actualDate, milestone.status)}
                                    </div>
                                    {renderSparkline(milestone.targetDate, milestone.actualDate)}
                                  </div>
                                  
                                  {/* Enhanced Budget Display - Hide empty budget for upcoming milestones */}
                                  {(milestone.budgetSpent > 0 || (milestone.status !== 'upcoming' && milestone.status !== 'in-progress')) && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                      <div className="flex items-center gap-1.5 mb-2">
                                        <DollarSign className="h-3 w-3 text-green-600" />
                                        <h6 className="font-semibold text-gray-900 text-sm">Financial Impact</h6>
                                      </div>
                                      <div className="space-y-1">
                                        <div>
                                          <span className="text-xs font-medium text-gray-600">Budget Spent:</span>
                                          <div className="font-bold text-lg" style={{ color: '#001F3F' }}>
                                            {milestone.budgetSpent > 0 ? formatCurrency(milestone.budgetSpent) : '—'}
                                          </div>
                                        </div>
                                        {milestone.budgetSpent > 0 && (
                                          <div className="text-xs text-gray-500 bg-white px-2 py-1 rounded">
                                            {((milestone.budgetSpent / parseFloat(project.totalBudget)) * 100).toFixed(1)}% of total project budget
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                  
                                  {/* Show TBD for upcoming milestones - subtle styling */}
                                  {milestone.status === 'upcoming' && milestone.budgetSpent === 0 && (
                                    <div className="bg-gray-50 rounded-lg p-3">
                                      <div className="flex items-center gap-1.5 mb-2">
                                        <DollarSign className="h-3 w-3 text-gray-600" />
                                        <h6 className="font-semibold text-gray-900 text-sm">Financial Impact</h6>
                                      </div>
                                      <div className="text-xs text-gray-500 bg-white px-2 py-1 rounded italic">
                                        Budget estimate to be determined
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                      
                      {/* Professional Show More Button */}
                      {hiddenCount > 0 && (
                        <button
                          onClick={() => setShowAll(true)}
                          className="w-full py-4 px-6 border-2 border-dashed border-gray-300 rounded-xl text-sm font-semibold text-gray-700 hover:text-gray-900 hover:border-gray-400 hover:bg-gray-50 transition-all duration-300 flex items-center justify-center gap-3 group"
                        >
                          <span>View {hiddenCount} Additional Milestone{hiddenCount !== 1 ? 's' : ''}</span>
                          <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              };

              // Pass real task data directly to drawer - optimized for Project Progress UX
              const enhanceTaskForDrawer = (task: any) => {
                const progress = task.progressPercent || 0;
                const isCompleted = progress === 100;
                const isInProgress = progress > 0 && progress < 100;
                
                // Create progress-focused narrative based on status
                let progressNarrative = '';
                let nextStep = '';
                
                if (task.status === 'completed-on-time') {
                  progressNarrative = `Task completed successfully at ${progress}% completion.`;
                  nextStep = 'Task completed - monitor for any follow-up requirements';
                } else if (task.status === 'active') {
                  progressNarrative = `Task is ${progress}% complete and actively progressing.`;
                  nextStep = `Continue monitoring progress - currently ${progress}% complete`;
                } else if (task.status === 'overdue') {
                  progressNarrative = `Task is overdue and requires immediate attention. Current progress: ${progress}%.`;
                  nextStep = 'Prioritize this task - deadline has passed';
                } else if (task.status === 'at-risk') {
                  progressNarrative = `Task is at risk with deadline approaching soon. Current progress: ${progress}%.`;
                  nextStep = 'Monitor closely - deadline approaching within 7 days';
                } else if (task.status === 'upcoming') {
                  progressNarrative = `Task is upcoming and will begin soon. Currently ${progress}% ready.`;
                  nextStep = 'Track task initiation and early progress indicators';
                } else { // planned
                  progressNarrative = `Task is planned for future execution. Currently ${progress}% ready.`;
                  nextStep = 'Monitor planning progress and resource allocation';
                }

                // Compute predecessors and successors from real task data
                // Match against the original full tasks list by id
                const fullBaseTask = tasks.find((t) => t.id === task.id);
                let predecessors: Array<{ id: number; title: string; status: string; targetDate: string }> = [];
                let successors: Array<{ id: number; title: string; status: string; targetDate: string }> = [];
                if (fullBaseTask) {
                  const depIds = (fullBaseTask.dependencies || '')
                    .split(',')
                    .map((s) => parseInt(s.trim(), 10))
                    .filter((n) => !isNaN(n));

                  // Predecessors: tasks this task depends on
                  predecessors = tasks
                    .filter((t) => depIds.includes(t.id))
                    .map((t) => ({
                      id: t.id,
                      title: t.name,
                      status: calculateTaskStatus(t, new Date()),
                      targetDate: t.endDate as unknown as string,
                    }));

                  // Successors: tasks that depend on this task
                  successors = tasks
                    .filter((t) => {
                      const tDeps = (t.dependencies || '')
                        .split(',')
                        .map((s) => parseInt(s.trim(), 10))
                        .filter((n) => !isNaN(n));
                      return tDeps.includes(fullBaseTask.id);
                    })
                    .map((t) => ({
                      id: t.id,
                      title: t.name,
                      status: calculateTaskStatus(t, new Date()),
                      targetDate: t.endDate as unknown as string,
                    }));
                }
                
                return {
                  id: task.id,
                  title: task.title,
                  description: task.description || progressNarrative, // Use progress narrative if no description
                  phase: task.phase || 'Project Task',
                  status: task.status,
                  targetDate: task.targetDate,
                  actualDate: task.actualDate,
                  costBudget: task.totalBudget,
                  costSpent: task.budgetSpent,
                  progressPercent: progress,
                  // Context indicators for better UX
                  isProjectProgress: true, // Flag to indicate this is from Project Progress tab
                  progressNarrative: progressNarrative, // Custom narrative for progress context
                  nextStep: nextStep, // Realistic next step based on progress
                  // Explicitly prevent artificial data generation
                  blockers: [], // No fake blockers
                  risks: [], // No fake risks  
                  predecessors,
                  successors,
                  nextMilestone: null, // No fake next milestones
                  lastUpdated: new Date().toISOString().split('T')[0], // Real current date
                  lastNote: task.status === 'overdue' ? `OVERDUE: Task past deadline with ${progress}% progress.` :
                           task.status === 'at-risk' ? `AT RISK: Deadline approaching - ${progress}% complete.` :
                           task.status === 'active' ? `IN PROGRESS: ${progress}% complete, work continuing.` :
                           task.status === 'completed-on-time' ? `COMPLETED: Task finished successfully.` :
                           task.status === 'upcoming' ? `UPCOMING: Task will begin soon, ${progress}% prepared.` :
                           `PLANNED: Task scheduled for future, ${progress}% prepared.`,
                  attachment: null, // No fake attachments
                  health: progress >= 75 ? 'healthy' : progress >= 25 ? 'concern' : 'critical', // Progress-based health
                  // Real task data only - no artificial enhancement
                  isTask: true
                };
              };

              const CompactMilestoneCard = ({ milestone, onViewDetails }: any) => {
                // Enhanced status info with synchronized data
                const getStatusInfo = () => {
                  switch (milestone.status) {
                    case 'completed-on-time':
                      return { 
                        status: 'Completed', 
                        color: 'bg-green-100 text-green-800',
                        icon: <CheckCircle2 className="h-4 w-4 text-green-600" />
                      };
                    case 'completed-late':
                      return { 
                        status: 'Completed Late', 
                        color: 'bg-amber-100 text-amber-800',
                        icon: <AlertTriangle className="h-4 w-4 text-amber-600" />
                      };
                    case 'active':
                      return { 
                        status: 'Active', 
                        color: 'bg-blue-100 text-blue-800',
                        icon: <Clock className="h-4 w-4 text-blue-600" />
                      };
                    case 'at-risk':
                      return { 
                        status: 'At Risk', 
                        color: 'bg-orange-100 text-orange-800',
                        icon: <AlertTriangle className="h-4 w-4 text-orange-600" />
                      };
                    case FILTER_TYPES.OVERDUE:
                      return { 
                        status: 'Overdue', 
                        color: 'bg-red-100 text-red-800',
                        icon: <AlertTriangle className="h-4 w-4 text-red-600" />
                      };
                    case FILTER_TYPES.UPCOMING:
                      return { 
                        status: 'Upcoming', 
                        color: 'bg-blue-100 text-blue-700',
                        icon: <Calendar className="h-4 w-4 text-blue-600" />
                      };
                    case 'planned':
                      return { 
                        status: 'Planned', 
                        color: 'bg-gray-100 text-gray-700',
                        icon: <Calendar className="h-4 w-4 text-gray-600" />
                      };
                    default:
                      return { 
                        status: 'Scheduled', 
                        color: 'bg-gray-100 text-gray-700',
                        icon: <Target className="h-4 w-4 text-gray-600" />
                      };
                  }
                };

                const statusInfo = getStatusInfo();

                return (
                  <Card key={milestone.id} className={`bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 mb-6 border-l-4 ${
                    milestone.status === 'completed-on-time' ? 'border-l-green-500' :
                    milestone.status === 'completed-late' ? 'border-l-amber-500' :
                    milestone.status === 'active' ? 'border-l-blue-500' :
                    milestone.status === 'overdue' ? 'border-l-red-500' :
                    milestone.status === 'at-risk' ? 'border-l-orange-500' :
                    milestone.status === 'upcoming' ? 'border-l-blue-400' :
                    milestone.status === 'planned' ? 'border-l-gray-400' :
                    'border-l-gray-300'
                  }`}>
                    <CardHeader className="p-4">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-lg font-semibold text-gray-900">{milestone.title}</CardTitle>
                        <Badge className={statusInfo.color}>
                          {statusInfo.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 pt-0">
                      <div className="space-y-3">
                        {milestone.description && (
                          <p className="text-sm text-gray-600 line-clamp-2">
                            {milestone.description}
                          </p>
                        )}
                        
                        {milestone.phase && (
                        <div className="flex items-center text-sm text-gray-600">
                          <MapPin className="mr-2 h-4 w-4" />
                            {milestone.phase}
                        </div>
                        )}
                        
                        <div className="flex items-center text-sm text-gray-600">
                          <Calendar className="mr-2 h-4 w-4" />
                          {milestone.actualDate ? (
                            <>Completed: {formatDate(milestone.actualDate)}</>
                          ) : (
                            <>Target: {formatDate(milestone.targetDate)}</>
                          )}
                        </div>
                        {/* Dependencies summary (dynamic, synced with drawer) */}
                        {(() => {
                          const baseTask = tasks.find((t) => t.id === milestone.id);
                          if (!baseTask) return null;
                          const predIds = (baseTask.dependencies || '')
                            .split(',')
                            .map((s) => parseInt(s.trim(), 10))
                            .filter((n) => !isNaN(n));
                          const predecessors = tasks.filter((t) => predIds.includes(t.id));
                          const successors = tasks.filter((t) => {
                            const deps = (t.dependencies || '')
                              .split(',')
                              .map((s) => parseInt(s.trim(), 10))
                              .filter((n) => !isNaN(n));
                            return deps.includes(baseTask.id);
                          });
                          return (
                            <div className="flex items-center text-xs text-gray-600">
                              <GitBranch className="mr-2 h-3 w-3" />
                              <span title={`Depends on: ${predecessors.map(p=>p.name).join(', ') || 'None'} | Blocks: ${successors.map(s=>s.name).join(', ') || 'None'}`}>
                                Depends on {predecessors.length} · Blocks {successors.length}
                              </span>
                            </div>
                          );
                        })()}
                        
                        <div className="flex items-center text-sm text-gray-600">
                          <DollarSign className="mr-2 h-4 w-4" />
                          Budget: {formatCurrency(milestone.totalBudget || 0)} | Spent: {formatCurrency(milestone.budgetSpent || 0)}
                        </div>
                        
                        {/* Synchronized task and progress info */}
                        {milestone.taskCount && (
                          <div className="flex items-center text-sm text-gray-600">
                            <CheckSquare className="mr-2 h-4 w-4" />
                            Tasks: {milestone.completedTasks || 0}/{milestone.taskCount}
                          </div>
                        )}
                        
                        {milestone.progressPercent !== undefined && (
                          <div className="flex items-center text-sm text-gray-600">
                            <Activity className="mr-2 h-4 w-4" />
                            Progress: {milestone.progressPercent}%
                          </div>
                        )}
                        
                        {/* Progress bar */}
                        {milestone.progressPercent !== undefined && (
                          <div className="mt-2">
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                              <div 
                                className={`h-1.5 rounded-full transition-all duration-300 ${
                                  milestone.progressPercent === 100 ? 'bg-green-500' : 
                                  milestone.progressPercent > 0 ? 'bg-blue-500' : 'bg-gray-300'
                                }`}
                                style={{ width: `${Math.max(milestone.progressPercent, 2)}%` }}
                              ></div>
                            </div>
                          </div>
                        )}
                        
                        <div className="pt-3">
                          <Button 
                            variant="outline" 
                            size="sm"
                            className="w-full rounded-full px-4 py-1.5 hover:bg-opacity-70 transition-colors text-xs font-medium" 
                            style={{
                              backgroundColor: 'rgba(96, 165, 250, 0.15)', 
                              borderColor: 'rgba(96, 165, 250, 0.3)',
                              color: '#1e40af'
                            }}
                            onClick={() => {
                              if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('Button clicked for task:', milestone.title);
                              const taskData = enhanceTaskForDrawer(milestone);
                              if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('Real task data:', taskData);
                              onViewDetails(taskData);
                            }}
                          >
                            <Eye className="mr-1.5 h-3 w-3" />
                            View Details
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              };

              return (
                <div>

                  {/* Milestones grid */}
                  <div>
                    {/* Section headers and cards */}
                    <div className="mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                        <h3 className="font-semibold text-gray-700">Upcoming</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {futureMilestones.map((milestone: any) => (
                          <CompactMilestoneCard key={milestone.id} milestone={milestone} onViewDetails={openMilestoneDrawer} />
                        ))}
                      </div>
                    </div>

                    <div className="mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <h3 className="font-semibold text-gray-700">Completed</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {[...pastMilestones, ...lateMilestones].map((milestone: any) => (
                          <CompactMilestoneCard key={milestone.id} milestone={milestone} onViewDetails={openMilestoneDrawer} />
                        ))}
                      </div>
                    </div>

                    {currentMilestones.length > 0 && (
                      <div className="mb-6">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                          <h3 className="font-semibold text-gray-700">In Progress</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {currentMilestones.map((milestone: any) => (
                            <CompactMilestoneCard key={milestone.id} milestone={milestone} onViewDetails={openMilestoneDrawer} />
                          ))}
                        </div>
                      </div>
                    )}

                    {atRiskMilestones.length > 0 && (
                      <div className="mb-6">
                        <div className="flex items-center gap-2 mb-3">
                          <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                          <h3 className="font-semibold text-gray-700">At Risk / Overdue</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {atRiskMilestones.map((milestone: any) => (
                            <CompactMilestoneCard key={milestone.id} milestone={milestone} onViewDetails={openMilestoneDrawer} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default ProgressView;
