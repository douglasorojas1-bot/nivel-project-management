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
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, TrendingDown, GitBranch, ArrowRight, BarChart3, Calculator, Activity, AlertTriangle, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Grid3x3, Layout, Info, CheckCircle2, Play, Target, Check, Zap, LayoutGrid, Grid3X3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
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
// Google Calendar View Component
// ============================================================================

const CalendarView: React.FC<ViewProps> = ({ tasks, project, headerless = false }) => {
  const [currentDate, setCurrentDate] = useState(() => {
    // Start with project start date or current date
    const projectStart = new Date(project.startDate);
    const today = new Date();
    return projectStart > today ? projectStart : today;
  });

  const [calendarView, setCalendarView] = useState<'month' | 'week' | 'day'>('month');

  // Calculate calendar dates for the month view
  const dates = useMemo(() => {
    if (calendarView === 'month') {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      
      // Get first day of month
      const firstDay = new Date(year, month, 1);
      // Get last day of month
      const lastDay = new Date(year, month + 1, 0);
      
      // Get first Sunday before or on the first day
      const startDate = new Date(firstDay);
      startDate.setDate(startDate.getDate() - startDate.getDay());
      
      // Get last Saturday after or on the last day
      const endDate = new Date(lastDay);
      endDate.setDate(endDate.getDate() + (6 - endDate.getDay()));
      
      // Generate all dates
      const dateArray = [];
      const currentIterDate = new Date(startDate);
      
      while (currentIterDate <= endDate) {
        dateArray.push(new Date(currentIterDate));
        currentIterDate.setDate(currentIterDate.getDate() + 1);
      }
      
      return dateArray;
    } else if (calendarView === 'week') {
      // Week view - 7 days starting from Sunday of current week
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
      
      const weekDates = [];
      for (let i = 0; i < 7; i++) {
        const date = new Date(startOfWeek);
        date.setDate(startOfWeek.getDate() + i);
        weekDates.push(date);
      }
      return weekDates;
    } else {
      // Day view - just current date
      return [new Date(currentDate)];
    }
  }, [currentDate, calendarView]);

  // Calculate first day for week view title
  const firstDay = useMemo(() => {
    if (calendarView === 'week') {
      const startOfWeek = new Date(currentDate);
      startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
      return startOfWeek;
    }
    return currentDate;
  }, [currentDate, calendarView]);

  // Auto-scroll to current week on month change
  useEffect(() => {
    if (calendarView === 'month') {
      // Find today's index in the dates array
      const today = new Date().toDateString();
      const todayIndex = dates.findIndex(date => date.toDateString() === today);
      
      if (todayIndex >= 0) {
        const todayWeekRow = Math.floor(todayIndex / 7);
        const scrollContainer = document.querySelector('.calendar-scroll-container');
        if (scrollContainer && todayWeekRow > 0) {
          // Scroll to today's week with smooth animation
          setTimeout(() => {
            scrollContainer.scrollTo({
              top: todayWeekRow * 128 - 128, // Show current week near top
              behavior: 'smooth'
            });
          }, 100);
        }
      }
    }
  }, [calendarView, dates]);

  // Handle month navigation with wheel scrolling - prevent ALL page scroll
  const handleCalendarScroll = (e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const scrollAmount = e.deltaY;
    
    // Simple month navigation on scroll
    if (scrollAmount > 0) {
      // Scroll down - next month
      navigateDate('next');
    } else {
      // Scroll up - previous month
      navigateDate('prev');
    }
  };

  // Prevent calendar from triggering page scroll
  useEffect(() => {
    // Only prevent default scroll behavior when over calendar
    const calendarContainer = document.querySelector('.calendar-container');
    if (calendarContainer) {
      const preventScrollPropagation = (e: WheelEvent) => {
        e.stopPropagation();
      };
      
      calendarContainer.addEventListener('wheel', preventScrollPropagation, { passive: false });
      
      return () => {
        calendarContainer.removeEventListener('wheel', preventScrollPropagation);
      };
    }
  }, []);

  // Get tasks for date range
  const getTasksForDate = (date: Date) => {
    return tasks.filter(task => {
      const taskStart = new Date(task.startDate);
      const taskEnd = new Date(task.endDate);
      const dateStart = new Date(date);
      dateStart.setHours(0, 0, 0, 0);
      const dateEnd = new Date(date);
      dateEnd.setHours(23, 59, 59, 999);
      
      return (taskStart <= dateEnd && taskEnd >= dateStart);
    });
  };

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
    <div className="h-screen bg-white flex flex-col overflow-hidden">
      {/* Calendar Header - Fixed Position */}
      {!headerless && (
        <div className="flex-shrink-0 bg-white border-b border-gray-200 z-10">
          <div className="flex items-center justify-between px-6 py-4">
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
                  className="p-2 hover:bg-gray-100 rounded-md transition-colors"
                >
                  <ChevronLeft className="w-5 h-5 text-gray-600" />
                </button>
                <button
                  onClick={() => navigateDate('next')}
                  className="p-2 hover:bg-gray-100 rounded-md transition-colors"
                >
                  <ChevronRight className="w-5 h-5 text-gray-600" />
                </button>
              </div>
            </div>

            {/* Right side - View selector */}
            <div className="flex border border-gray-300 rounded-md overflow-hidden">
              {(['month', 'week', 'day'] as const).map((view) => (
                <button
                  key={view}
                  onClick={() => setCalendarView(view)}
                  className={`px-3 py-1.5 text-sm font-medium capitalize transition-colors ${
                    calendarView === view
                      ? 'bg-blue-600 text-white' 
                      : 'text-gray-600 hover:bg-gray-50 bg-white'
                  }`}
                >
                  {view}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Calendar Container - Contained scrolling only */}
      <div className="flex-1 bg-white overflow-hidden calendar-container">
        {calendarView === 'month' && (
          <div className="h-full flex flex-col">
            {/* Week day headers - Always visible */}
            <div className="flex-shrink-0 grid grid-cols-7 bg-white border-b border-gray-200">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                <div key={day} className="py-3 px-4 text-center text-xs font-medium text-gray-500 uppercase tracking-wide">
                  {day}
                </div>
              ))}
            </div>
            
            {/* Calendar grid - Month navigation within container */}
            <div 
              className="flex-1 relative bg-white overflow-hidden"
              onWheel={handleCalendarScroll}
            >
              {/* Calendar cells */}
              <div className="grid grid-cols-7 h-full">
                {dates.map((date, dateIndex) => {
                  const milestones = getMilestonesForDate(date);
                  const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                  const isToday = date.toDateString() === new Date().toDateString();
                  const weekRow = Math.floor(dateIndex / 7);
                  
                  return (
                    <div 
                      key={date.toISOString()} 
                      className={`calendar-cell relative ${
                        !isCurrentMonth ? 'bg-gray-50/50' : 'bg-white'
                      } hover:bg-blue-50 transition-colors cursor-pointer`}
                      style={{ 
                        minHeight: '120px',
                        borderRight: dateIndex % 7 === 6 ? 'none' : '1px solid #dadce0',
                        borderBottom: weekRow === Math.floor((dates.length - 1) / 7) ? 'none' : '1px solid #dadce0'
                      }}
                    >
                      {/* Day number - Google Calendar authentic style */}
                      <div className="absolute top-3 left-3">
                        {isToday ? (
                          <div className="bg-blue-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-sm font-medium">
                            {formatCalendarDate(date)}
                          </div>
                        ) : (
                          <div className={`text-sm ${
                            isCurrentMonth ? 'text-gray-900 font-medium' : 'text-gray-400'
                          }`}>
                            {formatCalendarDate(date)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Task bars overlay - Google Calendar style positioning */}
                {(() => {
                  // Task positioning system - assign each task to rows to prevent overlapping
                  const taskPositions = new Map();
                  const occupiedSlots: { [key: number]: { start: number; end: number; }[] } = {};

                  // Initialize occupied slots for each week
                  for (let i = 0; i < Math.ceil(dates.length / 7); i++) {
                    occupiedSlots[i] = [];
                  }

                  // Process each task and find position
                  tasks.forEach(task => {
                    const taskStart = new Date(task.startDate);
                    const taskEnd = new Date(task.endDate);
                    taskStart.setHours(0, 0, 0, 0);
                    taskEnd.setHours(0, 0, 0, 0);
                    
                    const status = calculateTaskStatus(task, new Date());
                    
                    // Find all days this task spans
                    const taskDays: number[] = [];
                    dates.forEach((date, index) => {
                      const currentDay = new Date(date);
                      currentDay.setHours(0, 0, 0, 0);
                      
                      if (currentDay >= taskStart && currentDay <= taskEnd) {
                        taskDays.push(index);
                      }
                    });
                    
                    if (taskDays.length === 0) return;
                    
                    // Split task into week bars
                    const bars = [];
                    let currentWeekStart = -1;
                    let currentWeekEnd = -1;
                    let currentWeek = -1;
                    
                    taskDays.forEach((dayIndex, i) => {
                      const weekRow = Math.floor(dayIndex / 7);
                      
                      if (weekRow !== currentWeek) {
                        // New week - save previous bar if exists
                        if (currentWeekStart >= 0) {
                          bars.push({
                            weekBar: { start: currentWeekStart, end: currentWeekEnd, week: currentWeek },
                            startDayIndex: currentWeekStart,
                            endDayIndex: currentWeekEnd
                          });
                        }
                        
                        // Start new week bar
                        currentWeek = weekRow;
                        currentWeekStart = dayIndex;
                        currentWeekEnd = dayIndex;
                      } else {
                        // Same week - extend bar
                        currentWeekEnd = dayIndex;
                      }
                      
                      // Handle last day
                      if (i === taskDays.length - 1) {
                        bars.push({
                          weekBar: { start: currentWeekStart, end: currentWeekEnd, week: currentWeek },
                          startDayIndex: currentWeekStart,
                          endDayIndex: currentWeekEnd
                        });
                      }
                    });
                    
                    // Assign slot for each bar
                    const barsWithSlots = bars.map(bar => {
                      const { weekBar, startDayIndex, endDayIndex } = bar;
                      const weekRow = weekBar.week;
                      const startCol = startDayIndex % 7;
                      const endCol = endDayIndex % 7;
                      
                      // Find available slot
                      let slot = 0;
                      let canUseSlot = false;
                      
                      while (!canUseSlot) {
                        canUseSlot = true;
                        
                        // Check if this slot is occupied by any overlapping task
                        for (const occupied of occupiedSlots[weekRow] || []) {
                          if (occupied.start <= endCol && occupied.end >= startCol) {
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
                    
                    taskPositions.set(task.id, { task, bars: barsWithSlots });
                  });
                  
                  // Render all task bars
                  return Array.from(taskPositions.values()).map(({ task, bars }) => {
                    return bars.map((bar, barIndex) => {
                      const { startDayIndex, endDayIndex, weekRow, startCol, endCol, slot, status, taskDays } = bar;
                      
                      // Calculate position
                      const leftPercent = (startCol / 7) * 100;
                      const rightPercent = ((7 - endCol - 1) / 7) * 100;
                      const widthPercent = 100 - leftPercent - rightPercent;
                      
                      // Google Calendar positioning - 35px below date numbers, 18px height
                      const topOffset = weekRow * 120 + 35 + (slot * 20);
                      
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
                      
                      const bgColor = barColors[status] || barColors.default;
                      
                      return (
                        <div
                          key={`${task.id}-week-${barIndex}`}
                          className="absolute text-white text-xs font-medium rounded-sm flex items-center overflow-hidden cursor-pointer transition-opacity hover:opacity-90"
                          style={{
                            left: `calc(${leftPercent}% + 3px)`,
                            width: `calc(${widthPercent}% - 6px)`,
                            top: `${topOffset}px`,
                            height: '16px',
                            backgroundColor: bgColor,
                            padding: '0 4px',
                            zIndex: 10,
                            boxShadow: '0 1px 3px rgba(60,64,67,.3)',
                            // Google Calendar CSS custom properties
                            '--task-start-day': startCol + 1,
                            '--task-duration': endCol - startCol + 1,
                            '--task-row': slot + 1
                          } as React.CSSProperties}
                          title={`${task.name} - ${status}`}
                        >
                          {showName && (
                            <span className="truncate text-xs leading-none">{task.name}</span>
                          )}
                        </div>
                      );
                    });
                  });
                })()}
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
                      
                      return (
                        <div key={task.id} className="mb-1">
                          <div className={`text-xs px-2 py-1 rounded text-white font-medium ${
                            status === 'complete' ? 'bg-success' : 
                            status === 'at-risk' ? 'bg-error' : 
                            status === 'active' ? 'bg-primary' : 
                            'bg-muted-foreground'
                          } ${
                            isFirstDay || isFirstDayOfWeek ? '' : 
                            isLastDay ? 'rounded-l-none' : 
                            isMiddleDay ? 'rounded-none' : ''
                          }`}>
                            {(isFirstDay || isFirstDayOfWeek) && (
                              <span className="font-medium truncate">{task.name}</span>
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
          <div className="h-full p-6">
            <div className="bg-white rounded-lg border border-gray-200 shadow-sm h-full p-6">
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {formatCalendarDate(currentDate)}
                </h3>
                <div className="text-sm text-gray-600">
                  {getTasksForDate(currentDate).length} tasks scheduled
                </div>
              </div>
              
              <div className="space-y-3">
                {getTasksForDate(currentDate).map(task => {
                  const status = calculateTaskStatus(task, new Date());
                  return (
                    <div key={task.id} className="flex items-center p-3 bg-gray-50 rounded-lg">
                      <div className={`w-3 h-3 rounded-full mr-3 ${
                        status === 'complete' ? 'bg-success' : 
                        status === 'at-risk' ? 'bg-error' : 
                        status === 'active' ? 'bg-primary' : 
                        'bg-muted-foreground'
                      }`}></div>
                      <div className="flex-1">
                        <div className="font-medium text-gray-900">{task.name}</div>
                        <div className="text-sm text-gray-600">
                          {formatDate(task.startDate)} - {formatDate(task.endDate)}
                        </div>
                      </div>
                      <Badge variant={getStatusBadgeVariant(status)}>
                        {status.replace('-', ' ')}
                      </Badge>
                    </div>
                  );
                })}
                
                {getTasksForDate(currentDate).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    No tasks scheduled for this day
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

// Main Schedule Component Export
const Schedule: React.FC = () => {
  return <CalendarView tasks={[]} project={{} as Project} />;
};

export default Schedule;