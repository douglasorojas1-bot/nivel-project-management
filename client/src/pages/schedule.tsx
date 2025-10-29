import React, { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useProjectStore } from "@/stores/projectStore";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Task, Project } from "@shared/schema";
import { EarnedValueMetrics, ScheduleMetrics } from "@/types/metrics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { calculateCPM } from "@/lib/cpm-calculations";
import { useCPMWorker } from "@/hooks/use-workers";
import { exportService } from "@/lib/export-service";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, TrendingDown, GitBranch, ArrowRight, BarChart3, Calculator, Activity, AlertTriangle, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Grid3x3, Layout, Info, CheckCircle2, Play, Target, Check, Zap, LayoutGrid, Grid3X3, MapPin } from "lucide-react";

// Import PendulumIcon for consistent logo display
const PendulumIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {/* Pivot point - solid and modern */}
    <circle
      cx="32"
      cy="8"
      r="3"
      fill="currentColor"
      opacity="1"
    />
    
    {/* Support structure - clean lines */}
    <path
      d="M20 8 L44 8 M28 6 L28 10 M36 6 L36 10"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      opacity="0.8"
    />

    {/* Pendulum rod - sleek and precise */}
    <line
      x1="32"
      y1="11"
      x2="32"
      y2="48"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.9"
    />

    {/* Pendulum bob - weighted and modern */}
    <circle
      cx="32"
      cy="52"
      r="6"
      fill="currentColor"
      opacity="0.95"
    />
    
    {/* Inner detail on bob */}
    <circle
      cx="32"
      cy="52"
      r="3"
      fill="none"
      stroke="currentColor"
      strokeWidth="0.8"
      opacity="0.6"
    />

    {/* Motion arc indicators - suggesting movement */}
    <path
      d="M18 45 Q32 40 46 45"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      fill="none"
      opacity="0.4"
      strokeDasharray="2,3"
    />
    
    <path
      d="M22 48 Q32 44 42 48"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeLinecap="round"
      fill="none"
      opacity="0.3"
      strokeDasharray="1,2"
    />

    {/* Inner rings - geometric and clean */}
    <circle
      cx="32"
      cy="32"
      r="20"
      stroke="currentColor"
      strokeWidth="1.5"
      fill="none"
      opacity="0.7"
    />

    <circle
      cx="32"
      cy="32"
      r="12"
      stroke="currentColor"
      strokeWidth="1"
      fill="none"
      opacity="0.6"
    />

    {/* Radial indicators - modern */}
    {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => (
      <line
        key={`spoke-${i}`}
        x1="32"
        y1="12"
        x2="32"
        y2="20"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
        transform={`rotate(${angle} 32 32)`}
        opacity="0.6"
      />
    ))}

    {/* Central hub - solid and modern */}
    <circle
      cx="32"
      cy="32"
      r="3.5"
      fill="currentColor"
      opacity="1"
    />

    {/* Alidade - streamlined and contemporary */}
    <g opacity="0.95">
      {/* Main sighting line - clean and bold */}
      <line
        x1="32"
        y1="8"
        x2="32"
        y2="52"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Alidade crossbar - minimal design */}
      <line
        x1="28"
        y1="8"
        x2="36"
        y2="8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Sighting vane - triangular tip */}
      <path
        d="M30 6 L32 2 L34 6 L30 6"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="0.5"
        strokeLinejoin="round"
      />

      {/* Measurement markers - subtle */}
      <circle cx="30" cy="8" r="0.5" fill="currentColor" opacity="0.8" />
      <circle cx="34" cy="8" r="0.5" fill="currentColor" opacity="0.8" />
    </g>

    {/* Fine degree markings - minimal */}
    {[15, 45, 75].map((angle) => (
      <line
        key={`fine-${angle}`}
        x1="32"
        y1="12"
        x2="32"
        y2="14"
        stroke="currentColor"
        strokeWidth="0.5"
        strokeLinecap="round"
        transform={`rotate(${angle} 32 32)`}
        opacity="0.4"
      />
    ))}
  </svg>
);
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import { Calendar as UiCalendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { FEATURE_FLAGS, VIEW_MODES, TASK_STATUSES, TASK_PHASES, FILTER_TYPES, QUERY_KEYS, VALIDATION_RULES } from "@/lib/constants";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, validateDateRange } from "@/lib/date-utils";
import { calculateTaskStatus, calculateEnhancedTaskMetrics, getStatusBadgeVariant, buildEnhancedTask, computeTaskAnalytics, EnhancedTask, TaskAnalytics } from '@/lib/task-status';
import { toNumber } from '@/lib/utils';
import { useProjectAnalytics } from '@/hooks/use-project-analytics';
import ProjectProgressDrawer from '@/components/project-progress-drawer';
import { TaskPhaseSelector } from "@/components/task-phase-selector";


// Define the types for our views and props
type ScheduleView = typeof VIEW_MODES[keyof typeof VIEW_MODES];

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: EarnedValueMetrics | null;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  refreshAll?: () => Promise<void>;
  headerless?: boolean;
  gridId?: string;
  // Optional signal to recenter the gantt view to "today"
  resetToTodayKey?: number;
  // Notify parent when user manually pans the calendar header
  onUserPan?: () => void;
  // Zoom controls for timeline view
  zoomLevel?: number; // Number of days to show in view
  zoomToFit?: boolean; // Signal to fit all tasks in view
  onZoomChange?: (days: number) => void; // Callback when zoom changes
  openScheduleCardDialog?: (card: 'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining') => void;
  openDetailCardDialog?: (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance') => void;
  openMetricDialog?: (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => void;
  openMilestoneDrawer?: (milestone: any) => void;
}

// ============================================================================
// Child View Components
// ============================================================================

// Shared helper: determine if a task is upcoming within a window (based on start date)
function isUpcomingByStart(task: { startDate?: string; progressPercent?: number }, windowDays?: number) {
  try {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    let endOfWindow: Date | null = null;
    if (windowDays && windowDays > 0) {
      endOfWindow = new Date(now);
      endOfWindow.setDate(endOfWindow.getDate() + windowDays);
      endOfWindow.setHours(23, 59, 59, 999);
    }
    const start = new Date(task.startDate as string);
    if (isNaN(start.getTime())) return false;
    // Not completed and starts within window, including today
    const progress = task.progressPercent ?? 0;
    const afterToday = start >= startOfToday;
    const withinWindow = endOfWindow ? start <= endOfWindow : true;
    return progress < 100 && afterToday && withinWindow;
  } catch {
    return false;
  }
}

// Network Diagram View removed per user request to avoid component linking errors

// Advanced Gantt Chart View - Simplified Implementation
const GanttView: React.FC<ViewProps & { cpmOverlayEnabled?: boolean; criticalSet?: Set<number> }> = ({ 
  tasks, 
  project, 
  headerless = false, 
  gridId = "default", 
  resetToTodayKey, 
  onUserPan, 
  zoomLevel, 
  zoomToFit, 
  onZoomChange,
  refreshAll: _refreshAll,
  cpmOverlayEnabled = false,
  criticalSet
}) => {
  const rowsRef = useRef<HTMLDivElement | null>(null);
  const [autoRevealNew, setAutoRevealNew] = useState(true);
  const previousViewRef = useRef<{ start: Date; end: Date } | null>(null);
  const overlayWasEnabledRef = useRef<boolean>(cpmOverlayEnabled);
  
  // Build a proper Gantt chart with custom timeline implementation
  // Use actual task range to align the today marker precisely with visible timeline
  const allDates = useMemo(() => 
    tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]), 
    [tasks]
  );
  const today = useMemo(() => new Date(), []); // Stabilize today to prevent constant re-renders
  const now = new Date(); // Use consistent now date for all calculations in this component
  const initialStart = allDates.length ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date(project.startDate);
  const initialEnd = allDates.length ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date(project.endDate);
  // Manage a visible window so header can pan with the cursor (no scrollbars)
  const [viewStart, setViewStart] = useState<Date>(new Date(Math.min(initialStart.getTime(), today.getTime())));
  const [viewEnd, setViewEnd] = useState<Date>(new Date(Math.max(initialEnd.getTime(), today.getTime())));
  // Helper: center the view around Today with an intelligent window
  const resetViewToTodayWindow = useCallback(() => {
    // Calculate project span to determine optimal view window
    const projectSpanDays = allDates.length ? 
      Math.ceil((Math.max(...allDates.map(d => d.getTime())) - Math.min(...allDates.map(d => d.getTime()))) / (24 * 60 * 60 * 1000)) : 
      60;
    
    // Adaptive window size based on project span
    let daysBefore, daysAfter;
    if (projectSpanDays <= 30) {
      daysBefore = daysAfter = 15; // 1 month view for short projects
    } else if (projectSpanDays <= 90) {
      daysBefore = daysAfter = 30; // 2 month view for medium projects
    } else if (projectSpanDays <= 365) {
      daysBefore = daysAfter = 45; // 3 month view for longer projects
    } else {
      daysBefore = daysAfter = 60; // 4 month view for very long projects
    }
    
    const s = new Date(today);
    s.setDate(s.getDate() - daysBefore);
    const e = new Date(today);
    e.setDate(e.getDate() + daysAfter);
    setViewStart(s);
    setViewEnd(e);
  }, [today, allDates]);

  // Reset view to a Today-centered window only when tasks actually change (not on re-renders)
  // Track the task array length to detect actual changes vs re-renders
  const taskCountRef = useRef(tasks.length);
  const hasTasksChangedRef = useRef(false);
  
  useEffect(() => {
    if (tasks.length !== taskCountRef.current) {
      hasTasksChangedRef.current = true;
      taskCountRef.current = tasks.length;
    }
  }, [tasks]);
  
  useEffect(() => {
    // Only reset if tasks actually changed AND user hasn't manually panned
    if (hasTasksChangedRef.current && !userHasPannedRef.current && !isPanningRef.current && !didPanRef.current) {
      hasTasksChangedRef.current = false; // Reset the flag
      
      // Inline the reset logic to avoid callback dependency issues
      const projectSpanDays = allDates.length ? 
        Math.ceil((Math.max(...allDates.map(d => d.getTime())) - Math.min(...allDates.map(d => d.getTime()))) / (24 * 60 * 60 * 1000)) : 
        60;
      
      let daysBefore, daysAfter;
      if (projectSpanDays <= 30) {
        daysBefore = daysAfter = 15;
      } else if (projectSpanDays <= 90) {
        daysBefore = daysAfter = 30;
      } else if (projectSpanDays <= 365) {
        daysBefore = daysAfter = 45;
      } else {
        daysBefore = daysAfter = 60;
      }
      
      const s = new Date(today);
      s.setDate(s.getDate() - daysBefore);
      const e = new Date(today);
      e.setDate(e.getDate() + daysAfter);
      setViewStart(s);
      setViewEnd(e);
    }
  }, [allDates, today]);

  // Imperative-like: when resetToTodayKey changes, center around Today
  useEffect(() => {
    if (resetToTodayKey === undefined) return;
    userHasPannedRef.current = false; // Allow auto-reset again
    resetViewToTodayWindow();
  }, [resetToTodayKey, resetViewToTodayWindow]);

  // Zoom functionality: when zoomLevel changes, adjust the view window
  useEffect(() => {
    if (zoomLevel === undefined) return;
    
    const daysBefore = Math.floor(zoomLevel / 2);
    const daysAfter = Math.ceil(zoomLevel / 2);
    
    const s = new Date(today);
    s.setDate(s.getDate() - daysBefore);
    const e = new Date(today);
    e.setDate(e.getDate() + daysAfter);
    
    setViewStart(s);
    setViewEnd(e);
    userHasPannedRef.current = true; // Prevent auto-reset after zoom
    
    // Notify parent of zoom change
    const actualDays = Math.ceil((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000));
    onZoomChange?.(actualDays);
  }, [zoomLevel, today, onZoomChange]);

  // Fit-to-screen functionality: when zoomToFit changes, show all tasks
  useEffect(() => {
    if (!zoomToFit) return;
    
    if (tasks.length === 0) {
      if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('📐 No tasks to fit - using project dates');
      // Fallback to project dates if no tasks
      const projectStart = new Date(project.startDate);
      const projectEnd = new Date(project.endDate);
      setViewStart(projectStart);
      setViewEnd(projectEnd);
      const fallbackDays = Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (24 * 60 * 60 * 1000));
      onZoomChange?.(fallbackDays);
      return;
    }
    
    // Calculate the absolute earliest start and latest end from all tasks
    const taskStartDates = tasks.map(t => new Date(t.startDate).getTime()).filter(d => !isNaN(d));
    const taskEndDates = tasks.map(t => new Date(t.endDate).getTime()).filter(d => !isNaN(d));
    
    if (taskStartDates.length === 0 || taskEndDates.length === 0) {
      if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('📐 Invalid task dates - using project dates');
      const projectStart = new Date(project.startDate);
      const projectEnd = new Date(project.endDate);
      setViewStart(projectStart);
      setViewEnd(projectEnd);
      return;
    }
    
    const earliestStart = Math.min(...taskStartDates);
    const latestEnd = Math.max(...taskEndDates);
    
    const minDate = new Date(earliestStart);
    const maxDate = new Date(latestEnd);
    
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('📐 Fitting to screen:', {
      earliestTask: minDate.toLocaleDateString(),
      latestTask: maxDate.toLocaleDateString(),
      totalTasks: tasks.length
    });
    
    // Add some padding (5% on each side, minimum 3 days, maximum 30 days)
    const range = maxDate.getTime() - minDate.getTime();
    const paddingPercent = Math.max(range * 0.05, 3 * 24 * 60 * 60 * 1000);
    const padding = Math.min(paddingPercent, 30 * 24 * 60 * 60 * 1000); // Cap at 30 days
    
    const s = new Date(minDate.getTime() - padding);
    const e = new Date(maxDate.getTime() + padding);
    
    setViewStart(s);
    setViewEnd(e);
    userHasPannedRef.current = true; // Prevent auto-reset after fit
    
    // Notify parent of zoom change
    const actualDays = Math.ceil((e.getTime() - s.getTime()) / (24 * 60 * 60 * 1000));
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('📐 Fit complete:', actualDays, 'days from', s.toLocaleDateString(), 'to', e.toLocaleDateString());
    onZoomChange?.(actualDays);
  }, [zoomToFit, tasks, project, onZoomChange]);
  const timelineStart = viewStart;
  const timelineEnd = viewEnd;
  const timelineRange = Math.max(1, timelineEnd.getTime() - timelineStart.getTime());
  const todayPosition = ((today.getTime() - timelineStart.getTime()) / timelineRange) * 100;
  const clampedToday = Number.isFinite(todayPosition) ? Math.max(0, Math.min(100, todayPosition)) : 0;

  // Generate month headers with proper month boundaries - using same date parsing as tasks
  const generateMonthHeaders = () => {
    const headers = [];
    const start = new Date(timelineStart.getFullYear(), timelineStart.getMonth(), 1);
    const end = new Date(timelineEnd.getFullYear(), timelineEnd.getMonth() + 1, 1);
    
    for (let date = new Date(start); date <= end; date.setMonth(date.getMonth() + 1)) {
      const position = ((date.getTime() - timelineStart.getTime()) / timelineRange) * 100;
      
      if (position >= -5 && position <= 105) { // Show slightly beyond visible range
        headers.push({
          position,
          label: date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
        });
      }
    }
    return headers;
  };

  const monthHeaders = generateMonthHeaders();

  // Generate time markers based on timeline range for optimal spacing
  const generateTimeMarkers = () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const totalDays = timelineRange / dayMs;
    
    const weekTicks: { position: number }[] = [];
    const dayTicks: { position: number }[] = [];
    
    if (totalDays <= 90) { // Less than 3 months - show daily ticks
      const start = new Date(timelineStart.getFullYear(), timelineStart.getMonth(), timelineStart.getDate());
      for (let d = new Date(start); d <= timelineEnd; d.setDate(d.getDate() + 1)) {
        const pos = ((d.getTime() - timelineStart.getTime()) / timelineRange) * 100;
        if (pos >= 0 && pos <= 100) {
          dayTicks.push({ position: pos });
        }
      }
    } else if (totalDays <= 365) { // Less than 1 year - show weekly ticks
    const start = new Date(timelineStart);
      // align to Monday
    const first = new Date(start);
      const day = first.getDay();
      first.setDate(first.getDate() - (day === 0 ? 6 : day - 1));
      
    for (let d = new Date(first); d <= timelineEnd; d.setDate(d.getDate() + 7)) {
      const pos = ((d.getTime() - timelineStart.getTime()) / timelineRange) * 100;
        if (pos >= 0 && pos <= 100) {
          weekTicks.push({ position: pos });
        }
      }
    } else { // More than 1 year - show monthly sub-divisions (15th of each month)
      const start = new Date(timelineStart.getFullYear(), timelineStart.getMonth(), 1);
      const end = new Date(timelineEnd.getFullYear(), timelineEnd.getMonth() + 1, 1);
      
      for (let date = new Date(start); date <= end; date.setMonth(date.getMonth() + 1)) {
        // Add mid-month marker
        const midMonth = new Date(date.getFullYear(), date.getMonth(), 15);
        const pos = ((midMonth.getTime() - timelineStart.getTime()) / timelineRange) * 100;
        if (pos >= 0 && pos <= 100) {
          weekTicks.push({ position: pos });
        }
      }
    }
    
    return { weekTicks, dayTicks };
  };

  const { weekTicks, dayTicks } = generateTimeMarkers();

  // Cursor-only panning on the header (no scrollbars)
  const isPanningRef = useRef(false);
  const didPanRef = useRef(false);
  const userHasPannedRef = useRef(false); // Track if user has manually panned
  const timelineHeaderRef = useRef<HTMLDivElement | null>(null);
  const panStartRef = useRef<{ x: number; start: number; end: number } | null>(null);
  const shiftViewByDays = (days: number) => {
    const ms = days * 24 * 60 * 60 * 1000;
    setViewStart(prev => new Date(prev.getTime() + ms));
    setViewEnd(prev => new Date(prev.getTime() + ms));
  };
  const handleHeaderWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const visibleDays = Math.max(1, Math.round(timelineRange / (1000 * 60 * 60 * 24)));
    const step = Math.max(1, Math.round(((e.deltaY || e.deltaX) / 100) * Math.ceil(visibleDays * 0.15)));
    if (step !== 0) {
      userHasPannedRef.current = true; // Mark that user has manually panned
      onUserPan?.();
    }
    shiftViewByDays(step);
  };
  const handleHeaderMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    isPanningRef.current = true;
    didPanRef.current = false;
    panStartRef.current = { x: e.clientX, start: timelineStart.getTime(), end: timelineEnd.getTime() };
    
    // Change cursor to grabbing and prevent text selection
    if (timelineHeaderRef.current) {
      timelineHeaderRef.current.style.cursor = 'grabbing';
      timelineHeaderRef.current.style.userSelect = 'none';
    }
    if (rowsRef.current) {
      rowsRef.current.style.cursor = 'grabbing';
      rowsRef.current.style.userSelect = 'none';
    }
    
    // Also prevent text selection on the body during drag
    document.body.style.userSelect = 'none';
    
    // Add global listeners only when drag starts - PERFORMANCE OPTIMIZATION  
    document.addEventListener('mousemove', handleGlobalMouseMoveRef.current!, { passive: false });
    document.addEventListener('mouseup', handleGlobalMouseUpRef.current!);
    document.addEventListener('mouseleave', handleGlobalMouseLeaveRef.current!);
  };
  
  const handleHeaderMouseMove = (e: React.MouseEvent) => {
    if (!isPanningRef.current || !panStartRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    
    const dx = e.clientX - panStartRef.current.x;
    const px = timelineHeaderRef.current?.clientWidth || 800;
    const msPerPx = timelineRange / px;
    const msShift = -dx * msPerPx;
    
    if (!didPanRef.current && Math.abs(dx) > 2) {
      didPanRef.current = true;
      userHasPannedRef.current = true; // Mark that user has manually panned
      onUserPan?.();
    }
    
    if (didPanRef.current) {
      setViewStart(new Date(panStartRef.current.start + msShift));
      setViewEnd(new Date(panStartRef.current.end + msShift));
    }
  };
  
  const endPan = () => { 
    isPanningRef.current = false; 
    panStartRef.current = null;
    didPanRef.current = false;
    
    // Reset cursor and text selection
    if (timelineHeaderRef.current) {
      timelineHeaderRef.current.style.cursor = 'grab';
      timelineHeaderRef.current.style.userSelect = '';
    }
    if (rowsRef.current) {
      rowsRef.current.style.cursor = 'grab';
      rowsRef.current.style.userSelect = '';
    }
    
    // Reset body text selection
    document.body.style.userSelect = '';
  };

  // When tasks list changes, auto-reveal the newest tasks (scroll to bottom)
  useEffect(() => {
    if (!rowsRef.current || !autoRevealNew) return;
    const id = window.setTimeout(() => {
      try {
        rowsRef.current?.scrollTo({ top: rowsRef.current.scrollHeight, behavior: 'smooth' });
      } catch {}
    }, 50);
    return () => window.clearTimeout(id);
  }, [tasks, autoRevealNew]);

  // Global event handlers for drag operations - stable references for proper cleanup
  const handleGlobalMouseMoveRef = useRef<(e: MouseEvent) => void>();
  const handleGlobalMouseUpRef = useRef<() => void>();
  const handleGlobalMouseLeaveRef = useRef<() => void>();

  // Create stable event handlers
  const handleGlobalMouseMove = useCallback((e: MouseEvent) => {
    if (!isPanningRef.current || !panStartRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    
    const dx = e.clientX - panStartRef.current.x;
    const px = timelineHeaderRef.current?.clientWidth || 800;
    const msPerPx = timelineRange / px;
    const msShift = -dx * msPerPx;
    
    if (!didPanRef.current && Math.abs(dx) > 2) {
      didPanRef.current = true;
      userHasPannedRef.current = true; // Mark that user has manually panned
      onUserPan?.();
    }
    
    if (didPanRef.current) {
      setViewStart(new Date(panStartRef.current.start + msShift));
      setViewEnd(new Date(panStartRef.current.end + msShift));
    }
  }, [timelineRange, onUserPan]);

  const cleanupGlobalListeners = useCallback(() => {
    if (handleGlobalMouseMoveRef.current) {
      document.removeEventListener('mousemove', handleGlobalMouseMoveRef.current);
    }
    if (handleGlobalMouseUpRef.current) {
      document.removeEventListener('mouseup', handleGlobalMouseUpRef.current);
    }
    if (handleGlobalMouseLeaveRef.current) {
      document.removeEventListener('mouseleave', handleGlobalMouseLeaveRef.current);
    }
  }, []);

  const handleGlobalMouseUp = useCallback(() => {
    if (isPanningRef.current) {
      endPan();
      cleanupGlobalListeners();
    }
  }, [cleanupGlobalListeners]);

  const handleGlobalMouseLeave = useCallback(() => {
    // Handle case where mouse leaves the window while dragging
    if (isPanningRef.current) {
      endPan();
      cleanupGlobalListeners();
    }
  }, [cleanupGlobalListeners]);

  // Update refs when handlers change
  useEffect(() => {
    handleGlobalMouseMoveRef.current = handleGlobalMouseMove;
    handleGlobalMouseUpRef.current = handleGlobalMouseUp;
    handleGlobalMouseLeaveRef.current = handleGlobalMouseLeave;
  });

  // Cleanup on unmount
  useEffect(() => {
    return cleanupGlobalListeners;
  }, [cleanupGlobalListeners]);

  useEffect(() => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const wasEnabled = overlayWasEnabledRef.current;
    overlayWasEnabledRef.current = cpmOverlayEnabled;

    const hasCriticalOverlay = cpmOverlayEnabled && criticalSet && criticalSet.size > 0;

    if (hasCriticalOverlay) {
      if (!wasEnabled) {
        previousViewRef.current = {
          start: new Date(viewStart),
          end: new Date(viewEnd)
        };
      }

      const criticalTasks = tasks.filter(task => criticalSet?.has(task.id));
      if (criticalTasks.length === 0) {
        return;
      }

      const startTimes = criticalTasks
        .map(task => new Date(task.startDate).getTime())
        .filter(time => Number.isFinite(time));
      const endTimes = criticalTasks
        .map(task => new Date(task.endDate).getTime())
        .filter(time => Number.isFinite(time));

      if (startTimes.length === 0 || endTimes.length === 0) {
        return;
      }

      const earliest = Math.min(...startTimes);
      const latest = Math.max(...endTimes);
      if (!Number.isFinite(earliest) || !Number.isFinite(latest)) {
        return;
      }

      const rawRange = Math.max(latest - earliest, DAY_MS);
      const padding = Math.min(Math.max(rawRange * 0.05, 3 * DAY_MS), 30 * DAY_MS);
      const nextStart = new Date(earliest - padding);
      const nextEnd = new Date(latest + padding);
      const currentStart = viewStart.getTime();
      const currentEnd = viewEnd.getTime();
      const needsUpdate = !wasEnabled || nextStart.getTime() < currentStart || nextEnd.getTime() > currentEnd;

      if (needsUpdate) {
        setViewStart(nextStart);
        setViewEnd(nextEnd);
        userHasPannedRef.current = true;
        didPanRef.current = true;
        const actualDays = Math.ceil((nextEnd.getTime() - nextStart.getTime()) / DAY_MS);
        onZoomChange?.(actualDays);
      }
      return;
    }

    if (!cpmOverlayEnabled && wasEnabled && previousViewRef.current) {
      const { start, end } = previousViewRef.current;
      setViewStart(start);
      setViewEnd(end);
      userHasPannedRef.current = true;
      previousViewRef.current = null;
      const actualDays = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
      onZoomChange?.(actualDays);
    }
  }, [cpmOverlayEnabled, criticalSet, tasks, viewStart, viewEnd, onZoomChange]);

  const getTaskColor = (status: string) => {
    switch (status) {
      case TASK_STATUSES.COMPLETE: return 'bg-success';
      case TASK_STATUSES.ACTIVE: return 'bg-primary';
      case TASK_STATUSES.AT_RISK: return 'bg-error';
      case TASK_STATUSES.SCHEDULED: return 'bg-muted-foreground';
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
                Project duration: {Math.ceil(timelineRange / (1000 * 60 * 60 * 24))} days
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gantt Chart */}
      <div className={`relative border border-gray-200 rounded-lg overflow-hidden ${headerless ? 'border-t-0 rounded-t-none' : ''}`}>
        {/* Timeline Header */}
        <div className="bg-gray-50 border-b border-gray-200 select-none" style={{ height: '48px' }}>
          <div className="flex h-full">
            <div className="w-64 p-3 border-r border-gray-200 bg-white font-medium flex items-center text-gray-900">Task Name</div>
            <div
              className="flex-1 relative p-3 flex items-center cursor-grab select-none active:cursor-grabbing hover:bg-gray-100/50 transition-colors"
              ref={timelineHeaderRef}
              onWheel={handleHeaderWheel}
              onMouseDown={handleHeaderMouseDown}
              onMouseMove={handleHeaderMouseMove}
              onMouseUp={endPan}
              onMouseLeave={endPan}
              role="application"
              aria-label="Timeline header - drag to pan timeline view"
              tabIndex={0}
              onKeyDown={(e) => {
                // Add keyboard navigation for timeline panning
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  // Pan left by simulating mouse drag
                  const event = new MouseEvent('mousedown', { clientX: 100, clientY: 0 });
                  timelineHeaderRef.current?.dispatchEvent(event);
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  // Pan right by simulating mouse drag
                  const event = new MouseEvent('mousedown', { clientX: 200, clientY: 0 });
                  timelineHeaderRef.current?.dispatchEvent(event);
                }
              }}
            >
              {/* Month headers - primary time markers */}
              {monthHeaders.map((header, index) => (
                <div 
                  key={`month-${index}`}
                  className="absolute top-0 h-full flex items-center"
                  style={{ left: `${header.position}%` }}
                >
                  <div className="w-px h-full bg-gray-400"></div>
                  <div className="absolute top-1 text-[11px] font-semibold text-gray-800 whitespace-nowrap ml-1 bg-white px-1.5 py-0.5 rounded shadow-sm border border-gray-300">
                    {header.label}
                  </div>
                </div>
              ))}
              
              {/* Week ticks - secondary time markers */}
              {weekTicks.map((tick, i) => (
                <div key={`week-${i}`} className="absolute top-0 h-full" style={{ left: `${tick.position}%` }}>
                  <div className="w-px h-full bg-gray-200/70"></div>
                </div>
              ))}
              
              {/* Day ticks - tertiary time markers (only shown for short ranges) */}
              {dayTicks.map((tick, i) => {
                // Add day labels for better debugging/alignment checking
                const dayDate = new Date(timelineStart.getTime() + (tick.position / 100) * timelineRange);
                const isFirstOfMonth = dayDate.getDate() === 1;
                return (
                  <div key={`day-${i}`} className="absolute top-0 h-full" style={{ left: `${tick.position}%` }}>
                    <div className={`w-px h-full ${isFirstOfMonth ? 'bg-blue-300' : 'bg-gray-100/80'}`}></div>
                    {isFirstOfMonth && (
                      <div className="absolute top-6 text-[9px] text-blue-600 whitespace-nowrap ml-0.5 font-medium">
                        {dayDate.getDate()}
                      </div>
                    )}
                  </div>
                );
              })}
              {/* Today line and hover zone within the timeline header area (avoids being hidden by name column) */}
              {clampedToday >= 0 && clampedToday <= 100 && (
                <>
                  <div
                    className="pointer-events-none absolute top-0 bottom-0 z-30"
                    style={{ left: `${clampedToday}%`, borderLeft: '2px dashed #ef4444' }}
                    aria-hidden
                  />
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          className="absolute top-0 bottom-0 w-12 -translate-x-1/2 z-40 pointer-events-none"
                          style={{ left: `${clampedToday}%` }}
                          title={formatDate(today, 'long')}
                          aria-label={formatDate(today, 'long')}
                          role="presentation"
                        />
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        <span>Today: {formatDate(today, 'long')}</span>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Task Rows - no inner scrolling; outer container handles overflow */}
        <div 
          ref={rowsRef} 
          className="bg-white relative cursor-grab select-none active:cursor-grabbing"
          onMouseDown={handleHeaderMouseDown}
          onMouseMove={handleHeaderMouseMove}
          onMouseUp={endPan}
          onMouseLeave={endPan}
        >
          {/* Today dashed line and hover zone inside rows area, aligned to timeline (after name column) */}
          {clampedToday >= 0 && clampedToday <= 100 && (
            <div className="pointer-events-none absolute inset-y-0 left-64 right-0 z-30">
              {/* Dashed line positioned within the timeline track */}
              <div
                className="absolute top-0 bottom-0"
                style={{ left: `${clampedToday}%`, borderLeft: '2px dashed #ef4444' }}
                aria-hidden
              />
              {/* Wider invisible hover zone for tooltip */}
              <div
                className="absolute top-0 bottom-0 w-12 -translate-x-1/2"
                style={{ left: `${clampedToday}%` }}
                title={formatDate(today, 'long')}
                aria-label={formatDate(today, 'long')}
                role="presentation"
              />
            </div>
          )}
          {tasks.map((task, index) => {
            // CRITICAL FIX: Calculate current status for React key uniqueness  
            const currentStatus = calculateTaskStatus(task, now);
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            // Clip task bar to visible window so it aligns with dates correctly
            const visibleStartMs = timelineStart.getTime();
            const visibleEndMs = timelineEnd.getTime();
            const startMs = taskStart.getTime();
            const endMs = taskEnd.getTime();
            const clampedStartMs = Math.max(startMs, visibleStartMs);
            const clampedEndMs = Math.min(endMs, visibleEndMs);

            // Skip bars completely outside the view window
            if (clampedEndMs <= visibleStartMs || clampedStartMs >= visibleEndMs) {
              return (
                <div key={`${gridId}-${task.id}`} data-task-id={task.id} className={`flex border-b border-gray-200 hover:bg-gray-50 relative`} style={{ height: '60px' }}>
                  <div className="w-64 py-3 px-4 border-r border-gray-200 flex flex-col justify-center">
                    <div className="font-medium text-sm truncate text-gray-900">{task.name}</div>
                    <div className="text-xs text-gray-600 truncate">
                      {formatDate(task.startDate)} - {formatDate(task.endDate)}
                    </div>
                  </div>
                  <div className="flex-1 relative flex items-center" style={{ height: '60px' }} />
                </div>
              );
            }

            const left = ((clampedStartMs - visibleStartMs) / timelineRange) * 100;
            const width = Math.max(0, ((clampedEndMs - clampedStartMs) / timelineRange) * 100);
            
            const dim = cpmOverlayEnabled && criticalSet && !criticalSet.has(task.id);
            return (
              <div key={`${gridId}-${task.id}`} data-task-id={task.id} className={`flex border-b border-gray-200 hover:bg-gray-50 relative ${dim ? 'opacity-40' : ''}`} style={{ height: '60px' }}>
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
                    style={{ left: `${left}%`, width: `${width}%`, minWidth: '2px' }}
                  >
                    {/* Progress Fill */}
                    <div 
                      className={`h-full rounded transition-all duration-300 ${
                        calculateTaskStatus(task, now) === TASK_STATUSES.COMPLETE ? 'bg-green-500' :
                        calculateTaskStatus(task, now) === TASK_STATUSES.ACTIVE ? 'bg-blue-500' :
                        calculateTaskStatus(task, now) === TASK_STATUSES.AT_RISK ? 'bg-red-500' :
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
                      calculateTaskStatus(task, now) === TASK_STATUSES.COMPLETE ? 'bg-green-200' :
                      calculateTaskStatus(task, now) === TASK_STATUSES.ACTIVE ? 'bg-blue-200' :
                      calculateTaskStatus(task, now) === TASK_STATUSES.AT_RISK ? 'bg-red-200 animate-pulse' :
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
                      {Math.ceil((clampedEndMs - clampedStartMs) / (1000 * 60 * 60 * 24))}d
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {/* small spacer to ensure last row is scrollable without creating excess empty space */}
          <div className="h-4" />
        </div>
      </div>
    </div>
  );
};

// [REMOVED] TimelineView component - deleted per user request

// Enhanced Editable Grid View (Spreadsheet-like)

// Memoized TaskRow component for performance optimization
const TaskRow = React.memo(({
  task,
  columns,
  editingCell,
  editValue,
  onEditValueChange,
  onCellEdit,
  onKeyPress,
  onSelect,
  isSelected
}: {
  task: Task;
  columns: any[];
  editingCell: {taskId: number, field: string} | null;
  editValue: string;
  onEditValueChange: (value: string) => void;
  onCellEdit: (taskId: number, field: string, value: string) => void;
  onKeyPress: (e: React.KeyboardEvent, taskId: number, field: string) => void;
  onSelect?: (taskId: number, selected: boolean) => void;
  isSelected?: boolean;
}) => {
  // Use consistent now date for all calculations in this component
  const now = new Date();

  // Row background colors based on task status
  const getRowClassName = () => {
    const currentStatus = calculateTaskStatus(task, now);
    if (currentStatus === TASK_STATUSES.COMPLETE) return 'bg-green-50 hover:bg-green-100 dark:bg-green-950 dark:hover:bg-green-900';
    if (currentStatus === TASK_STATUSES.ACTIVE) return 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 dark:hover:bg-blue-900';
    if (currentStatus === TASK_STATUSES.AT_RISK) return 'bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900';
    if (currentStatus === TASK_STATUSES.SCHEDULED) return 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800';
    return 'hover:bg-muted/20'; // fallback
  };

  return (
    <div className={`flex border-b border-border ${getRowClassName()}`} style={{ height: '60px' }}>
      {/* Task Name - EXACT match to Gantt */}
      <div className="w-64 py-3 px-4 border-r border-border flex flex-col justify-center">
        {editingCell?.taskId === task.id && editingCell?.field === 'name' ? (
          <input
            type="text"
            value={editValue}
            onChange={(e) => onEditValueChange(e.target.value)}
            onBlur={() => onCellEdit(task.id, 'name', editValue)}
            onKeyDown={(e) => onKeyPress(e, task.id, 'name')}
            className="w-full p-1 text-sm border rounded font-medium"
            autoFocus
          />
        ) : (
          <div
            className="cursor-pointer hover:bg-muted/50 p-1 rounded"
            onClick={() => onCellEdit(task.id, 'name', task.name)}
          >
            <div className="font-medium text-foreground">{task.name}</div>
            <div className="text-xs text-muted-foreground">
              {task.description ? task.description.substring(0, 40) + (task.description.length > 40 ? '...' : '') : 'No description'}
            </div>
          </div>
        )}
      </div>

      {/* Dynamic columns */}
      <div className="flex-1 grid gap-0 px-3" style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}>
        {columns.map((column, index) => {
          const columnConfig = columns.find(col => col.key === column.key);
          const isEditable = columnConfig?.editable && !columnConfig?.locked && !columnConfig?.readOnly;

          return (
            <div key={column.key} className="py-3 px-2 flex items-center">
              {(() => {
                const value = task[column.key as keyof Task];

                // Handle editing state
                if (editingCell?.taskId === task.id && editingCell?.field === column.key) {
                  if (column.type === 'select') {
                    return (
                      <select
                        value={editValue}
                        onChange={(e) => onEditValueChange(e.target.value)}
                        onBlur={() => onCellEdit(task.id, column.key, editValue)}
                        onKeyDown={(e) => onKeyPress(e, task.id, column.key)}
                        className="w-full p-1 text-sm border rounded"
                        autoFocus
                      >
                        {column.options?.map((option: string) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    );
                  } else if (column.type === 'date') {
                    return (
                      <input
                        type="date"
                        value={editValue}
                        onChange={(e) => onEditValueChange(e.target.value)}
                        onBlur={() => onCellEdit(task.id, column.key, editValue)}
                        onKeyDown={(e) => onKeyPress(e, task.id, column.key)}
                        className="w-full p-1 text-sm border rounded"
                        autoFocus
                      />
                    );
                  } else if (column.type === 'currency') {
                    return (
                      <input
                        type="number"
                        step="0.01"
                        value={editValue}
                        onChange={(e) => onEditValueChange(e.target.value)}
                        onBlur={() => onCellEdit(task.id, column.key, editValue)}
                        onKeyDown={(e) => onKeyPress(e, task.id, column.key)}
                        className="w-full p-1 text-sm border rounded"
                        autoFocus
                      />
                    );
                  } else {
                    return (
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => onEditValueChange(e.target.value)}
                        onBlur={() => onCellEdit(task.id, column.key, editValue)}
                        onKeyDown={(e) => onKeyPress(e, task.id, column.key)}
                        className="w-full p-1 text-sm border rounded"
                        autoFocus
                      />
                    );
                  }
                }

                // Display formatted value
                if (column.key === 'progressPercent') {
                  return (
                    <div className="flex items-center space-x-2">
                      <div className="w-16 h-3 bg-muted rounded overflow-hidden">
                        <div
                          className={`h-full rounded transition-all duration-300 ${
                            calculateTaskStatus(task, now) === TASK_STATUSES.COMPLETE ? 'bg-green-500' :
                            calculateTaskStatus(task, now) === TASK_STATUSES.ACTIVE ? 'bg-blue-500' :
                            calculateTaskStatus(task, now) === TASK_STATUSES.AT_RISK ? 'bg-red-500' :
                            'bg-gray-400'
                          }`}
                          style={{ width: `${Math.min(100, value || 0)}%` }}
                        />
                      </div>
                      <span className="text-xs font-medium">{value || 0}%</span>
                    </div>
                  );
                } else if (column.key === 'status') {
                  return (
                    <button
                      onClick={() => isEditable && onCellEdit(task.id, column.key, value)}
                      className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        value === TASK_STATUSES.COMPLETE ? 'bg-green-100 text-green-800' :
                        value === TASK_STATUSES.ACTIVE ? 'bg-blue-100 text-blue-800' :
                        value === TASK_STATUSES.AT_RISK ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      } ${isEditable ? 'cursor-pointer hover:opacity-80' : ''}`}
                    >
                      {value || TASK_STATUSES.SCHEDULED}
                    </button>
                  );
                } else if (column.key === 'startDate' || column.key === 'endDate') {
                  return (
                    <button
                      onClick={() => isEditable && onCellEdit(task.id, column.key, value)}
                      className={`text-sm text-foreground ${isEditable ? 'cursor-pointer hover:text-primary' : ''}`}
                    >
                      {value ? new Date(value).toLocaleDateString() : 'Not set'}
                    </button>
                  );
                } else if (column.key === 'estimatedCost' || column.key === 'actualCost') {
                  return (
                    <button
                      onClick={() => isEditable && onCellEdit(task.id, column.key, value)}
                      className={`text-sm text-foreground ${isEditable ? 'cursor-pointer hover:text-primary' : ''}`}
                    >
                      ${parseFloat(value || '0').toLocaleString()}
                    </button>
                  );
                } else {
                  return (
                    <button
                      onClick={() => isEditable && onCellEdit(task.id, column.key, value)}
                      className={`text-sm text-foreground text-left ${isEditable ? 'cursor-pointer hover:text-primary' : ''}`}
                    >
                      {value || 'Not set'}
                    </button>
                  );
                }
              })()}
            </div>
          );
        })}
      </div>
    </div>
  );
});

const GridView: React.FC<ViewProps> = ({ tasks, project, updateTask, refreshAll, headerless = false, gridId = "default" }) => {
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

  // Mutation for updating tasks
  const updateTaskMutation = useMutation({
    mutationFn: async ({ taskId, updates }: { taskId: number; updates: Partial<Task> }) => {
      // Standardize to the same endpoint used by the unified data hook
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!response.ok) throw new Error('Failed to update task');
      return response.json();
    },
    onSuccess: () => {
      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ALL_PROJECTS });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(project.id) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(project.id) });
      toast({
        title: "Task Updated",
        description: "Task updated successfully",
      });
    },
    onError: (error: any) => {
      console.error('Error updating task:', error);
      toast({
        title: "Update Failed",
        description: "Failed to update task. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Available columns configuration with inline editing rules
  const allColumns = [
    { key: 'name', label: 'Task Name', type: 'text', editable: false, locked: true }, // LOCKED - never editable
    { key: 'startDate', label: 'Start Date', type: 'date', editable: true },
    { key: 'endDate', label: 'End Date', type: 'date', editable: true },
    { key: 'duration', label: 'Duration (Days)', type: 'calculated', editable: false }, // READ-ONLY - calculated from start/end dates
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
      const enhancedTask = buildEnhancedTask(task, today);
      return {
        ...enhancedTask,
        status: enhancedTask.dynamicStatus // Override with dynamic status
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

  // Analytics calculations using shared helper
  const analytics = useMemo(() => {
    const baseAnalytics = computeTaskAnalytics(filteredTasks, new Date());
    // Adjust atRiskTasks to use riskLevel instead of status calculation for this view
    const atRiskTasks = filteredTasks.filter(t => t.riskLevel === 'high').length;

    return {
      ...baseAnalytics,
      atRiskTasks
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
        updateTask(taskId, { statusOverride: newStatus })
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
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ALL_PROJECTS });
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(project.id) });
      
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
      case TASK_STATUSES.AT_RISK:
        setFilters({ status: TASK_STATUSES.AT_RISK });
        break;
      case FILTER_TYPES.OVERDUE:
        setDateRangeFilter({ start: '', end: new Date().toISOString().split('T')[0] });
        break;
      case FILTER_TYPES.UPCOMING:
        const nextWindow = new Date();
        nextWindow.setDate(nextWindow.getDate() + 30);
        setDateRangeFilter({ start: new Date().toISOString().split('T')[0], end: nextWindow.toISOString().split('T')[0] });
        setFilters({ status: TASK_STATUSES.SCHEDULED });
        break;
      case TASK_STATUSES.ACTIVE:
        setFilters({ status: TASK_STATUSES.ACTIVE });
        break;
      case FILTER_TYPES.COMPLETED:
        setFilters({ status: TASK_STATUSES.COMPLETE });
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
    // BLOCK EDITING FOR CALCULATED FIELDS ONLY (allow date editing)
    if (field === 'status' || field === 'duration' || field === 'daysRemaining' || field === 'budgetVariance' || field === 'scheduleVariance' || field === 'riskScore' || field === 'riskLevel') {
      return; // Completely prevent editing of calculated fields
    }
    try {
      setEditingCell({ taskId, field });
      setEditValues({ [`${taskId}-${field}`]: currentValue || '' });
    } catch (error) {
      console.error('Error handling cell click:', error);
    }
  };

  const handleCellSave = (taskId: number, field: string) => {
    const key = `${taskId}-${field}`;
    const newValue = editValues[key];
    const task = tasks.find(t => t.id === taskId);
    
    if (!task) return;
    
    // Prepare update data based on field type
    let updateData: any = {};
    let hasWarning = false;
    let warningMessage = '';
    
    if (field === 'progressPercent') {
      updateData.progressPercent = Math.min(100, Math.max(0, parseInt(newValue) || 0));
    } else if (field === 'startDate' || field === 'endDate') {
      const newDate = new Date(newValue);
      if (isNaN(newDate.getTime())) {
        toast({
          title: "Invalid Date",
          description: "Please enter a valid date.",
          variant: "destructive",
        });
        return;
      }
      
      // Validate date logic
      if (field === 'startDate' && task.endDate) {
        const endDate = new Date(task.endDate);
        if (newDate > endDate) {
          toast({
            title: "Date Conflict",
            description: "Start date cannot be after end date.",
            variant: "destructive",
          });
          return;
        }
      } else if (field === 'endDate' && task.startDate) {
        const startDate = new Date(task.startDate);
        if (newDate < startDate) {
          toast({
            title: "Date Conflict",
            description: "End date cannot be before start date.",
            variant: "destructive",
          });
          return;
        }
      }
      
      updateData[field] = newDate.toISOString();
    } else if (field === 'estimatedCost' || field === 'actualCost') {
      const min = VALIDATION_RULES.MIN_COST;
      const max = VALIDATION_RULES.MAX_COST;
      const num = parseFloat(newValue) || 0;
      updateData[field] = Math.max(min, Math.min(max, num));
      
      // Check for cost warnings
      if (field === 'actualCost') {
        const estimatedCost = task.estimatedCost || 0;
        if (num > estimatedCost) {
          hasWarning = true;
          warningMessage = `Actual cost ($${num.toFixed(2)}) exceeds estimated cost ($${estimatedCost.toFixed(2)})`;
        }
      }
    } else {
      updateData[field] = newValue;
    }

    // Use mutation to update task
    updateTaskMutation.mutate(
      { taskId, updates: updateData },
      {
        onSuccess: () => {
          if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('Task updated successfully');
          
          // Show warning if applicable
          if (hasWarning) {
            toast({
              title: "Cost Warning",
              description: warningMessage,
              variant: "default",
            });
          } else if (field !== 'startDate' && field !== 'endDate') {
            // Only show success toast for non-date fields to avoid interference
            const fieldDisplayName = field === 'progressPercent' ? 'Progress' :
                                   field === 'estimatedCost' ? 'Estimated Cost' :
                                   field === 'actualCost' ? 'Actual Cost' :
                                   field === 'name' ? 'Task Name' :
                                   field.charAt(0).toUpperCase() + field.slice(1);
            toast({
              title: "Task Updated",
              description: `${fieldDisplayName} has been updated successfully.`,
              variant: "default",
            });
          }
        },
        onError: (error) => {
          console.error('Error updating task:', error);
          toast({
            title: "Update Failed",
            description: "Failed to update task. Please try again.",
            variant: "destructive",
          });
        }
      }
    );
    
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
            className="w-full px-2 py-2 border-2 border-blue-300 rounded-md text-sm focus:border-blue-500 focus:outline-none bg-blue-50 font-medium"
            value={editValues[key] || formatDateForInput(value)}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            onClick={(e) => e.stopPropagation()}
            autoFocus
            min="2020-01-01"
            max="2030-12-31"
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
            onClick={(e) => e.stopPropagation()}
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
            onClick={(e) => e.stopPropagation()}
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
            onClick={(e) => e.stopPropagation()}
            autoFocus
          />
        );
      }
    }

    // Conditional formatting - row color based on task status
    const getRowClassName = () => {
      const currentStatus = calculateTaskStatus(task, now);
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
          <div className="text-center text-xs">
            {formatDate(value)}
          </div>
        );
      } else if (field === 'progressPercent') {
        return (
          <div className="text-center text-xs">
            {value || 0}%
          </div>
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
          <div className="text-center text-xs">
            {formatCurrency(value || 0)}
          </div>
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
          <div className="text-left text-xs font-medium">
            {value || ''}
          </div>
        );
      } else {
        return value || '';
      }
    })();

    return (
      <div
        className="px-3 py-2 rounded min-h-[36px] flex items-center transition-colors duration-150 cursor-pointer hover:bg-gray-100"
        onClick={field === 'status' || field === 'duration' || field === 'daysRemaining' || field === 'budgetVariance' || field === 'scheduleVariance' || field === 'riskScore' || field === 'riskLevel' ? undefined : () => handleCellClick(task.id, field, value)}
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
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowColumnSettings(!showColumnSettings)}
                className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium flex items-center space-x-1"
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

        {/* Quick Filter Buttons (status-colored chips) */}
        <div className="flex flex-wrap gap-2 mb-3 schedule-toolbar">
          <Button size="sm" variant="outline" onClick={() => applyQuickFilter('at-risk')} className="chip chip-atrisk">
            <AlertCircle className="w-3 h-3" />
            <span>At Risk</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => applyQuickFilter('overdue')} className="chip chip-overdue">
            <Clock className="w-3 h-3" />
            <span>Overdue</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => applyQuickFilter('active')} className="chip chip-active">
            <Users className="w-3 h-3" />
            <span>Active</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => applyQuickFilter('completed')} className="chip chip-completed">
            <CheckSquare className="w-3 h-3" />
            <span>Completed</span>
          </Button>
          <Button size="sm" variant="outline" onClick={() => applyQuickFilter('all')} className="chip chip-all">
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
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckSquare className="w-3 h-3" />}
                  <span>Complete</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkUpdateStatus('active')}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />}
                  <span>Active</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(7)}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Calendar className="w-3 h-3" />}
                  <span>+7 Days</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(-7)}
                  disabled={bulkOperationLoading}
                  className="rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium flex items-center space-x-1"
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
                    const currentStatus = calculateTaskStatus(task, now);
                    
                    return (
                      <tr 
                        key={`${gridId}-${task.id}`} 
                        className={`border-b border-gray-200 transition-all duration-200 group ${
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
                        {allColumns.filter(col => visibleColumns.has(col.key)).map((column, colIndex) => (
                          <td 
                            key={column.key} 
                            className={`border-r border-gray-200 py-3 px-4 ${
                              colIndex === 0 ? 'sticky left-12 bg-white z-10' : ''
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
// Split 2 View - Simple combination of existing Grid and Gantt with unified headers
// ============================================================================

const SplitView: React.FC<ViewProps & {
    filteredTasks?: Task[];
    searchTerm?: string;
    setSearchTerm?: (term: string) => void;
    activeFilters?: string[];
    setActiveFilters?: (filters: string[]) => void;
  }> = ({ tasks, filteredTasks: propFilteredTasks, project, earnedValueMetrics, updateTask, openDetailCardDialog, openMetricDialog, searchTerm: propSearchTerm, setSearchTerm: propSetSearchTerm, activeFilters: propActiveFilters, setActiveFilters: propSetActiveFilters }) => {
  
  // Zoom control state and functions
  const [currentZoomLevel, setCurrentZoomLevel] = useState<number | undefined>(undefined);
  const [shouldFitToScreen, setShouldFitToScreen] = useState(false);
  const [currentViewDays, setCurrentViewDays] = useState<number>(60); // Default view
  
  // Today button state (moved up to be accessible by zoom functions)
  const [todayResetKey, setTodayResetKey] = useState(0);
  const [isTodayPinned, setIsTodayPinned] = useState(true);

  // Use consistent now date for all calculations in this component
  const now = new Date();

  const setZoomLevel = useCallback((days: number) => {
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('🔍 Setting zoom level to', days, 'days');
    setCurrentZoomLevel(days);
    setShouldFitToScreen(false); // Reset fit-to-screen when setting specific zoom
    setIsTodayPinned(false); // Deselect Today button when zoom is changed
  }, []);

  const fitToScreen = useCallback(() => {
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('📐 Fitting to screen');
    setShouldFitToScreen(true);
    setCurrentZoomLevel(undefined); // Reset zoom level when fitting to screen
    setIsTodayPinned(false); // Deselect Today button when fitting to screen
  }, []);

  const handleZoomChange = useCallback((days: number) => {
    setCurrentViewDays(days);
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('📊 View updated to', days, 'days');
  }, []);

  // Use centralized filter state or fallback to local state
  const [localSearchTerm, setLocalSearchTerm] = useState('');
  const [localActiveFilters, setLocalActiveFilters] = useState<string[]>([]);

  const searchTerm = propSearchTerm ?? localSearchTerm;
  const setSearchTerm = propSetSearchTerm ?? setLocalSearchTerm;
  const activeFilters = propActiveFilters ?? localActiveFilters;
  const setActiveFilters = propSetActiveFilters ?? setLocalActiveFilters;
  const [syncScroll, setSyncScroll] = useState(true);
  const [dateRangeFilter, setDateRangeFilter] = useState({ start: '', end: '' });
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [isAnalyticsExpanded, setIsAnalyticsExpanded] = useState(false);
  const [isBudgetExpanded, setIsBudgetExpanded] = useState(false);
  // Critical Path Drawer state
  const [cpDrawerOpen, setCpDrawerOpen] = useState(false);
  
  // Critical path highlighting state (use existing cpmOverlay)
  // const [showCriticalPath, setShowCriticalPath] = useState(false); // Removed - using existing cpmOverlay
  
  // Grid editing state
    const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set([
    'name', 'startDate', 'endDate', 'duration', 'progressPercent', 'status', 'estimatedCost', 'actualCost'
  ]));
  
  // Enhanced panel state management with local storage
  const [gridPanelSize, setGridPanelSize] = useState(() => {
    try {
      const saved = localStorage.getItem('split-grid-size');
      return saved ? parseInt(saved) : 50;
    } catch {
      return 50;
    }
  });
  const [ganttPanelSize, setGanttPanelSize] = useState(() => {
    try {
      const saved = localStorage.getItem('split-gantt-size');
      return saved ? parseInt(saved) : 50;
    } catch {
      return 50;
    }
  });
  const [isGridCollapsed, setIsGridCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('split-grid-collapsed');
      return saved === 'true';
    } catch {
      return false;
    }
  });
  const [isGanttCollapsed, setIsGanttCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('split-gantt-collapsed');
      return saved === 'true';
    } catch {
      return false;
    }
  });
  const [isAnimating, setIsAnimating] = useState(false);

  // Hooks
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Available columns configuration (matching GridView)
  const allColumns = [
    { key: 'name', label: 'Task Name', type: 'text', editable: false, locked: true, readOnly: true },
    { key: 'startDate', label: 'Start Date', type: 'date', editable: true, locked: false, readOnly: false },
    { key: 'endDate', label: 'End Date', type: 'date', editable: true, locked: false, readOnly: false },
    { key: 'duration', label: 'Duration (Days)', type: 'calculated', editable: false, locked: false, readOnly: true },
    { key: 'progressPercent', label: 'Progress %', type: 'number', editable: true, locked: false, readOnly: false },
    { key: 'status', label: 'Status', type: FEATURE_FLAGS.ALLOW_STATUS_EDIT ? 'select' : 'calculated', editable: FEATURE_FLAGS.ALLOW_STATUS_EDIT, locked: false, readOnly: !FEATURE_FLAGS.ALLOW_STATUS_EDIT },
    { key: 'estimatedCost', label: 'Est. Cost', type: 'currency', editable: true, locked: false, readOnly: false },
    { key: 'actualCost', label: 'Actual Cost', type: 'currency', editable: true, locked: false, readOnly: false },
    { key: 'daysRemaining', label: 'Days Left', type: 'calculated', editable: false, locked: false, readOnly: true },
    { key: 'budgetVariance', label: 'Budget Var %', type: 'calculated', editable: false, locked: false, readOnly: true },
    { key: 'scheduleVariance', label: 'Schedule Var', type: 'calculated', editable: false, locked: false, readOnly: true },
    { key: 'riskLevel', label: 'Risk Level', type: 'calculated', editable: false, locked: false, readOnly: true }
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

  // Enhanced task calculations using shared helper
  const enhancedTasks = useMemo(() => {
    const today = new Date();
    return tasks.map(task => {
      const enhancedTask = buildEnhancedTask(task, today);
      return {
        ...enhancedTask,
        // Override risk level with SplitView-specific logic if needed
        riskLevel: enhancedTask.riskLevel
      };
    });
  }, [tasks]);


  // Cell editing handlers
  const handleCellEdit = async (taskId: number, field: string, value: string) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      if (!task) return;
      
      const updateData: any = {};
      let hasWarning = false;
      let warningMessage = '';
      
      // Convert value based on field type
      if (field === 'progressPercent') {
        updateData[field] = Math.max(0, Math.min(100, parseFloat(value) || 0));
      } else if (field === 'startDate' || field === 'endDate') {
        const newDate = new Date(value);
        if (isNaN(newDate.getTime())) {
          toast({
            title: "Invalid Date",
            description: "Please enter a valid date.",
            variant: "destructive",
          });
          return;
        }
        
        // Validate date logic
        if (field === 'startDate' && task.endDate) {
          const endDate = new Date(task.endDate);
          if (newDate > endDate) {
            toast({
              title: "Date Conflict",
              description: "Start date cannot be after end date.",
              variant: "destructive",
            });
            return;
          }
        } else if (field === 'endDate' && task.startDate) {
          const startDate = new Date(task.startDate);
          if (newDate < startDate) {
            toast({
              title: "Date Conflict",
              description: "End date cannot be before start date.",
              variant: "destructive",
            });
            return;
          }
        }
        
        updateData[field] = newDate.toISOString();
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        const min = VALIDATION_RULES.MIN_COST;
        const max = VALIDATION_RULES.MAX_COST;
        const num = parseFloat(value.replace(/[^\d.]/g, '')) || 0;
        updateData[field] = Math.max(min, Math.min(max, num));
        
        // Check for cost warnings
        if (field === 'actualCost') {
          const estimatedCost = task.estimatedCost || 0;
          if (num > estimatedCost) {
            hasWarning = true;
            warningMessage = `Actual cost ($${num.toFixed(2)}) exceeds estimated cost ($${estimatedCost.toFixed(2)})`;
          }
        }
      } else {
        // Route status edits to statusOverride to avoid colliding with calculated status
        if (field === 'status') {
          updateData['statusOverride'] = value;
        } else {
          updateData[field] = value;
        }
      }

      if (updateTask) {
        await updateTask(taskId, updateData);
        
        // Show warning if applicable
        if (hasWarning) {
          toast({
            title: "Cost Warning",
            description: warningMessage,
            variant: "default",
          });
        } else if (field !== 'startDate' && field !== 'endDate') {
          // Only show success toast for non-date fields to avoid interference
          const fieldDisplayName = field === 'progressPercent' ? 'Progress' :
                                 field === 'estimatedCost' ? 'Estimated Cost' :
                                 field === 'actualCost' ? 'Actual Cost' :
                                 field === 'name' ? 'Task Name' :
                                 field === 'statusOverride' ? 'Status' :
                                 field.charAt(0).toUpperCase() + field.slice(1);
          toast({
            title: "Task Updated",
            description: `${fieldDisplayName} has been updated successfully.`,
            variant: "default",
          });
        }
        
        // Invalidate all relevant queries to refresh data
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ALL_PROJECTS });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PROJECT_DASHBOARD(project.id) });
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.TASKS_BY_PROJECT(project.id) });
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
    const editableFields = ['name', 'startDate', 'endDate', 'progressPercent', 'estimatedCost', 'actualCost'] as const;
    const canEditStatus = FEATURE_FLAGS.ALLOW_STATUS_EDIT && field === 'status';
    if ([...editableFields, ...(canEditStatus ? ['status'] : [])].includes(field as any)) {
      setEditingCell({ taskId, field });
      
      // Format value for editing
      if (field === 'startDate' || field === 'endDate') {
        const dateValue = currentValue ? new Date(currentValue).toISOString().split('T')[0] : '';
        setEditValue(dateValue);
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        const numericValue = currentValue !== undefined && currentValue !== null ? toNumber(currentValue) : undefined;
        setEditValue(
          numericValue !== undefined && Number.isFinite(numericValue)
            ? numericValue.toString()
            : ''
        );
      } else if (field === 'progressPercent') {
        setEditValue(currentValue !== undefined && currentValue !== null ? String(currentValue) : '');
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
    const isEditable = ['name', 'startDate', 'endDate', 'progressPercent', 'estimatedCost', 'actualCost']
      .concat(FEATURE_FLAGS.ALLOW_STATUS_EDIT ? ['status'] : [])
      .includes(field);

    if (isEditing) {
      if (field === 'status') {
        return (
          <select
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => handleCellEdit(task.id, field, editValue)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            onClick={(e) => e.stopPropagation()}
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
            onClick={(e) => e.stopPropagation()}
            className="w-full p-2 text-sm border-2 border-blue-300 rounded-md focus:border-blue-500 focus:outline-none bg-blue-50 font-medium"
            autoFocus
            min="2020-01-01"
            max="2030-12-31"
          />
        );
      } else {
        return (
          <input
            type={field === 'progressPercent' || field === 'estimatedCost' || field === 'actualCost' ? 'number' : 'text'}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => handleCellEdit(task.id, field, editValue)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            onClick={(e) => e.stopPropagation()}
            className="w-full p-1 text-sm border rounded"
            autoFocus
            min={field === 'progressPercent' || field === 'estimatedCost' || field === 'actualCost' ? 0 : undefined}
            max={field === 'progressPercent' ? 100 : undefined}
            step={field === 'estimatedCost' || field === 'actualCost' ? '0.01' : field === 'progressPercent' ? '1' : undefined}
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
                calculateTaskStatus(task, now) === 'complete' ? 'bg-green-500' :
                calculateTaskStatus(task, now) === 'active' ? 'bg-blue-500' :
                calculateTaskStatus(task, now) === 'at-risk' ? 'bg-red-500' :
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
            calculateTaskStatus(task, now) === 'complete' ? 'bg-success/10 text-success border-success/20 hover:bg-success/20' :
            calculateTaskStatus(task, now) === 'active' ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/20' :
            calculateTaskStatus(task, now) === 'at-risk' ? 'bg-error/10 text-error border-error/20 hover:bg-error/20' :
            'bg-muted text-muted-foreground border-border hover:bg-muted/80'
          }`}
          title="Click to change status"
        >
          {calculateTaskStatus(task, now)}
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
      return <span className={scheduleColor}>{value.toFixed(1)}%</span>;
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
    try {
      localStorage.setItem('split-grid-size', gridSize.toString());
      localStorage.setItem('split-gantt-size', ganttSize.toString());
      localStorage.setItem('split-grid-collapsed', gridCollapsed.toString());
      localStorage.setItem('split-gantt-collapsed', ganttCollapsed.toString());
    } catch (error) {
      // localStorage may not be available in some environments (SSR, private browsing, etc.)
      console.warn('Failed to save panel state to localStorage:', error);
    }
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
    
    // Enhanced risk score calculation tied to risk register count/severity - use enhancedTasks for consistency
    const atRiskTasks = enhancedTasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const overdueTasks = enhancedTasks.filter(t => new Date(t.endDate) < new Date() && calculateTaskStatus(t, new Date()) !== 'complete').length;
    const criticalTasksOnPath = criticalPathTasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    
    // Calculate comprehensive risk score (0-10 scale) - use enhancedTasks.length for consistency
    const scheduleRisk = (atRiskTasks / Math.max(enhancedTasks.length, 1)) * 4; // 40% weight
    const overdueRisk = (overdueTasks / Math.max(enhancedTasks.length, 1)) * 3; // 30% weight  
    const criticalPathRisk = (criticalTasksOnPath / Math.max(criticalPathTasks.length, 1)) * 3; // 30% weight
    const riskScore = Math.min(10, scheduleRisk + overdueRisk + criticalPathRisk);
    
    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      parallelActivities,
      riskScore
    };
  }, [tasks, enhancedTasks]);

  // Analytics calculations using shared helper
  const analytics = useMemo(() => {
    const baseAnalytics = computeTaskAnalytics(enhancedTasks, new Date());
    // Add SplitView-specific calculations
    const upcomingTasks = enhancedTasks.filter(t => isUpcomingByStart(t as any)).length;

    return {
      ...baseAnalytics,
      upcomingTasks,
      totalBudget: formatCurrency(baseAnalytics.totalEstimated)
    };
  }, [enhancedTasks]);

  // Quick filter handler
  const applyQuickFilter = (filterType: string) => {
    if (filterType === FILTER_TYPES.ALL) {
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
      if (activeFilters.includes(FILTER_TYPES.AT_RISK) && calculateTaskStatus(task, now) !== TASK_STATUSES.AT_RISK) return false;
      if (activeFilters.includes(FILTER_TYPES.OVERDUE) && (new Date(task.endDate) >= now || calculateTaskStatus(task, now) === TASK_STATUSES.COMPLETE)) return false;
      if (activeFilters.includes(FILTER_TYPES.UPCOMING)) {
        return isUpcomingByStart(task as any);
      }
      if (activeFilters.includes(FILTER_TYPES.ACTIVE) && calculateTaskStatus(task, now) !== TASK_STATUSES.ACTIVE) return false;
      if (activeFilters.includes(FILTER_TYPES.COMPLETED) && calculateTaskStatus(task, now) !== TASK_STATUSES.COMPLETE) return false;
      
      // Date range filter
      if (dateRangeFilter.start && new Date(task.startDate) < new Date(dateRangeFilter.start)) return false;
      if (dateRangeFilter.end && new Date(task.endDate) > new Date(dateRangeFilter.end)) return false;
      
      return true;
    });
  }, [enhancedTasks, searchTerm, activeFilters, dateRangeFilter]);
  // Grid with dynamic columns and editable functionality
  const GridViewContent: React.FC = () => {
    // Use consistent now date for all calculations in this component
    const now = new Date();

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
            // Row background colors based on task status and critical path - consistent with gantt chart
            const getRowClassName = () => {
              const currentStatus = calculateTaskStatus(task, now);
              const isCritical = criticalSet.has(task.id);
              
              // Base status colors
              let baseClass = '';
              if (currentStatus === 'complete') baseClass = 'bg-green-50 hover:bg-green-100 dark:bg-green-950 dark:hover:bg-green-900';
              else if (currentStatus === 'active') baseClass = 'bg-blue-50 hover:bg-blue-100 dark:bg-blue-950 dark:hover:bg-blue-900';
              else if (currentStatus === 'at-risk') baseClass = 'bg-red-50 hover:bg-red-100 dark:bg-red-950 dark:hover:bg-red-900';
              else if (currentStatus === 'scheduled') baseClass = 'bg-gray-50 hover:bg-gray-100 dark:bg-gray-900 dark:hover:bg-gray-800';
              else baseClass = 'hover:bg-muted/20'; // fallback
              
              // Apply critical path highlighting if enabled
              if (cpmOverlay) {
                if (isCritical) {
                  // Critical tasks get a red border and slightly stronger colors
                  return `${baseClass} border-l-4 border-l-red-500 shadow-sm`;
                } else {
                  // Non-critical tasks are dimmed
                  return `${baseClass} opacity-60 hover:opacity-80`;
                }
              }
              
              return baseClass;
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
                    {dataColumns.map((column, index) => {
                      const columnConfig = allColumns.find(col => col.key === column.key);
                      const isEditable = columnConfig?.editable && !columnConfig?.locked && !columnConfig?.readOnly;
                      
                      return (
                      <div 
                        key={column.key} 
                        className={`text-sm px-3 ${index < dataColumns.length - 1 ? 'border-r border-border' : ''} ${
                            isEditable ? 'cursor-pointer hover:bg-muted/50 p-1 rounded' : ''
                        }`}
                          onClick={isEditable ? () => handleCellClick(task.id, column.key, task[column.key as keyof typeof task]) : undefined}
                      >
                        {renderCellContent(task, column.key)}
                      </div>
                      );
                    })}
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
  const [cpmOverlay, setCpmOverlay] = useState(false);
  // Remember view per project (zoom only for now)
  useEffect(() => {
    const key = `schedule_zoom_${project.id}`;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const days = parseInt(raw, 10);
        if (!isNaN(days) && days > 0) setZoomLevel(days);
      }
    } catch {}
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);
  useEffect(() => {
    const key = `schedule_zoom_${project.id}`;
    try {
      if (currentZoomLevel) localStorage.setItem(key, String(currentZoomLevel));
      else localStorage.removeItem(key);
    } catch {}
  }, [project.id, currentZoomLevel]);

  // Slippage hotspots (phase + week)
  const hotspots = useMemo(() => {
    const atRisk = filteredTasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk');
    const byKey = new Map<string, { phase: string; week: string; count: number }>();
    const weekOf = (d: Date) => {
      const date = new Date(d);
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const start = new Date(date.setDate(diff));
      return start.toISOString().slice(0,10);
    };
    for (const t of atRisk) {
      const phase = (t as any).phase || 'Other';
      const week = weekOf(new Date(t.endDate));
      const key = `${phase}|${week}`;
      const entry = byKey.get(key) || { phase, week, count: 0 };
      entry.count += 1;
      byKey.set(key, entry);
    }
    return Array.from(byKey.values()).sort((a,b)=>b.count-a.count).slice(0,3);
  }, [filteredTasks]);

  // Background CPM when many tasks
  const useWorker = (filteredTasks?.length || 0) > 200;
  const { cpmTasks: cpmTasksWorker } = useCPMWorker(filteredTasks, useWorker);
  const cpmResult = useMemo(() => (useWorker ? cpmTasksWorker : calculateCPM(filteredTasks)), [useWorker, cpmTasksWorker, filteredTasks]);
  const criticalSet = useMemo(() => new Set((cpmResult || []).filter((t: any) => t.isCritical).map((t: any) => t.id)), [cpmResult]);

  const GanttViewContent: React.FC = () => (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-hidden">
        <GanttView
          tasks={filteredTasks}
          project={project}
          earnedValueMetrics={earnedValueMetrics}
          updateTask={updateTask}
          headerless={true}
          resetToTodayKey={todayResetKey}
          onUserPan={() => {
            setIsTodayPinned(false);
            setShouldFitToScreen(false);
          }}
          zoomLevel={currentZoomLevel}
          zoomToFit={shouldFitToScreen}
          onZoomChange={handleZoomChange}
          cpmOverlayEnabled={cpmOverlay}
          criticalSet={criticalSet}
        />
      </div>
    </div>
  );


  return (
    <div className="h-full space-y-4">

      {/* Enhanced Toolbar - align filter button styling with Project Progress tab */}
      <div className="mb-6 space-y-4 schedule-toolbar">
        {/* Filter Buttons Row */}
        <div className="flex flex-wrap items-center gap-2 schedule-toolbar">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setActiveFilters([])}
            className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
              activeFilters.length === 0
                ? ''
                : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
            }`}
            style={activeFilters.length === 0 ? {
              backgroundColor: 'rgba(96, 165, 250, 0.15)',
              borderColor: 'rgba(96, 165, 250, 0.30)',
              color: '#1e40af'
            } : undefined}
          >
            <Check className="w-4 h-4 mr-1" />
            All Tasks
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter(FILTER_TYPES.AT_RISK)}
            className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
              activeFilters.includes(FILTER_TYPES.AT_RISK)
                ? ''
                : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
            }`}
            style={activeFilters.includes('at-risk') ? {
              backgroundColor: 'rgba(96, 165, 250, 0.15)',
              borderColor: 'rgba(96, 165, 250, 0.30)',
              color: '#1e40af'
            } : undefined}
          >
            <AlertTriangle className="w-4 h-4 mr-1" />
            At-Risk
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter(FILTER_TYPES.OVERDUE)}
            className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
              activeFilters.includes(FILTER_TYPES.OVERDUE)
                ? ''
                : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
            }`}
            style={activeFilters.includes('overdue') ? {
              backgroundColor: 'rgba(96, 165, 250, 0.15)',
              borderColor: 'rgba(96, 165, 250, 0.30)',
              color: '#1e40af'
            } : undefined}
          >
            <Clock className="w-4 h-4 mr-1" />
            Overdue
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter('upcoming')}
            className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
              activeFilters.includes('upcoming')
                ? ''
                : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
            }`}
            style={activeFilters.includes('upcoming') ? {
              backgroundColor: 'rgba(96, 165, 250, 0.15)',
              borderColor: 'rgba(96, 165, 250, 0.30)',
              color: '#1e40af'
            } : undefined}
          >
            <Calendar className="w-4 h-4 mr-1" />
            Upcoming
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter(FILTER_TYPES.ACTIVE)}
            className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
              activeFilters.includes(FILTER_TYPES.ACTIVE)
                ? ''
                : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
            }`}
            style={activeFilters.includes('active') ? {
              backgroundColor: 'rgba(96, 165, 250, 0.15)',
              borderColor: 'rgba(96, 165, 250, 0.30)',
              color: '#1e40af'
            } : undefined}
          >
            <Zap className="w-4 h-4 mr-1" />
            Active
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => applyQuickFilter(FILTER_TYPES.COMPLETED)}
            className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
              activeFilters.includes(FILTER_TYPES.COMPLETED)
                ? ''
                : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
            }`}
            style={activeFilters.includes('completed') ? {
              backgroundColor: 'rgba(96, 165, 250, 0.15)',
              borderColor: 'rgba(96, 165, 250, 0.30)',
              color: '#1e40af'
            } : undefined}
          >
            <CheckCircle2 className="w-4 h-4 mr-1" />
            Completed
          </Button>
          {/* Inline Info Pill for selections */}
          {(() => {
            const today = new Date();
            const nextWindow = new Date();
            nextWindow.setDate(today.getDate() + 30);
            const isAtRisk = activeFilters.includes(FILTER_TYPES.AT_RISK);
            const isOverdue = activeFilters.includes(FILTER_TYPES.OVERDUE);
            const isUpcoming = activeFilters.includes(FILTER_TYPES.UPCOMING);
            const isActive = activeFilters.includes(FILTER_TYPES.ACTIVE);
            const isCompleted = activeFilters.includes(FILTER_TYPES.COMPLETED);
            if (!(isAtRisk || isOverdue || isUpcoming || isActive || isCompleted)) return null;
            let label = '';
            let count = 0;
            if (isAtRisk) { 
              label = 'At Risk'; 
              count = enhancedTasks.filter(t => calculateTaskStatus(t, today) === TASK_STATUSES.AT_RISK).length; 
            }
            else if (isOverdue) { 
              label = 'Overdue'; 
              count = enhancedTasks.filter(t => new Date(t.endDate) < today && calculateTaskStatus(t, today) !== TASK_STATUSES.COMPLETE).length; 
            }
            else if (isActive) { 
              label = 'Active'; 
              count = enhancedTasks.filter(t => calculateTaskStatus(t, today) === TASK_STATUSES.ACTIVE).length; 
            }
            else if (isCompleted) { 
              label = 'Completed'; 
              count = enhancedTasks.filter(t => calculateTaskStatus(t, today) === TASK_STATUSES.COMPLETE).length; 
            }
            else if (isUpcoming) { 
              label = 'Upcoming';
              count = enhancedTasks.filter(t => isUpcomingByStart(t as any)).length;
            }
            return (
              <div
                className="inline-flex items-center ml-2 px-3 py-1 border border-black rounded-full text-sm bg-white text-black"
                title={`${label} tasks count`}
              >
                {label}: {count}
              </div>
            );
          })()}

          {/* Critical Path Length + Highlight Critical Path */}
          <div className="ml-auto flex items-center gap-2">
            <Button 
              size="sm"
              variant="outline"
              onClick={() => setCpDrawerOpen(true)}
              className="border rounded-md px-4"
              style={{ backgroundColor: 'white', borderColor: '#dc2626', color: '#b91c1c' }}
              title="View Critical Path Length details"
            >
              <Calculator className="w-4 h-4 mr-2" />
              Critical Path Length
            </Button>
            <Button 
              size="sm"
              variant={cpmOverlay ? "default" : "outline"}
              onClick={() => setCpmOverlay(v => !v)}
              className="border rounded-md px-4"
              title="Highlight critical (zero‑float) tasks"
            >
              Highlight Critical Path
            </Button>
            
          </div>
        </div>

        {/* Search and Controls Row */}
        <div className="flex flex-wrap items-center gap-4">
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
                className="border"
                style={{
                  backgroundColor: 'white',
                  borderColor: '#000',
                  color: '#000'
                }}
              >
                Clear All
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => { 
                  if (isTodayPinned) {
                    // If already pinned, deselect it
                    setIsTodayPinned(false);
                  } else {
                    // If not pinned, activate today view
                    setTodayResetKey(k => k + 1); 
                    setIsTodayPinned(true);
                    setShouldFitToScreen(false);
                  }
                }}
                className="border"
                style={isTodayPinned ? {
                  backgroundColor: 'rgba(96, 165, 250, 0.15)',
                  borderColor: 'rgba(96, 165, 250, 0.30)',
                  color: '#1e40af'
                } : {
                  backgroundColor: 'white',
                  borderColor: '#000',
                  color: '#000'
                }}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Today
              </Button>

              {/* View Mode Controls - Next to Today Button */}
              <div className="flex items-center bg-gray-100 rounded-lg p-1 gap-1 ml-4">
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setIsGanttCollapsed(true);
                    setIsGridCollapsed(false);
                    try {
                      localStorage.setItem('split-gantt-collapsed', 'true');
                      localStorage.setItem('split-grid-collapsed', 'false');
                    } catch (error) {
                      console.warn('Failed to save panel state to localStorage:', error);
                    }
                  }}
                  className="h-8 px-3 border"
                  style={isGanttCollapsed && !isGridCollapsed ? {
                    backgroundColor: 'rgba(96, 165, 250, 0.15)',
                    borderColor: 'rgba(96, 165, 250, 0.30)',
                    color: '#1e40af'
                  } : {
                    backgroundColor: 'white',
                    borderColor: '#000',
                    color: '#000'
                  }}
                >
                  <Grid3X3 className="w-4 h-4 mr-1" />
                  Grid
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setIsGanttCollapsed(false);
                    setIsGridCollapsed(false);
                    try {
                      localStorage.setItem('split-gantt-collapsed', 'false');
                      localStorage.setItem('split-grid-collapsed', 'false');
                    } catch (error) {
                      console.warn('Failed to save panel state to localStorage:', error);
                    }
                  }}
                  className="h-8 px-3 border"
                  style={!isGanttCollapsed && !isGridCollapsed ? {
                    backgroundColor: 'rgba(96, 165, 250, 0.15)',
                    borderColor: 'rgba(96, 165, 250, 0.30)',
                    color: '#1e40af'
                  } : {
                    backgroundColor: 'white',
                    borderColor: '#000',
                    color: '#000'
                  }}
                >
                  <Layout className="w-4 h-4 mr-1" />
                  Both
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => {
                    setIsGanttCollapsed(false);
                    setIsGridCollapsed(true);
                    try {
                      localStorage.setItem('split-gantt-collapsed', 'false');
                      localStorage.setItem('split-grid-collapsed', 'true');
                    } catch (error) {
                      console.warn('Failed to save panel state to localStorage:', error);
                    }
                  }}
                  className="h-8 px-3 border"
                  style={!isGanttCollapsed && isGridCollapsed ? {
                    backgroundColor: 'rgba(96, 165, 250, 0.15)',
                    borderColor: 'rgba(96, 165, 250, 0.30)',
                    color: '#1e40af'
                  } : {
                    backgroundColor: 'white',
                    borderColor: '#000',
                    color: '#000'
                  }}
                >
                  <BarChart3 className="w-4 h-4 mr-1" />
                  Gantt
                </Button>
              </div>

              {/* Column Button - In the middle */}
              <Button 
                size="sm" 
                variant="outline"
                onClick={() => setShowColumnSettings(true)}
                className="h-8 px-3 border ml-4"
                style={{ backgroundColor: 'white', borderColor: '#000', color: '#000' }}
              >
                <Settings className="w-4 h-4 mr-1" />
                Columns
              </Button>
              
              {/* Critical Path Toggle Button */}
              <Button 
                size="sm" 
                variant={cpmOverlay ? "default" : "outline"}
                onClick={() => setCpmOverlay(!cpmOverlay)}
                className="h-8 px-3 border ml-2"
                style={cpmOverlay ? {
                  backgroundColor: 'rgba(239, 68, 68, 0.15)',
                  borderColor: 'rgba(239, 68, 68, 0.30)',
                  color: '#dc2626'
                } : { backgroundColor: 'white', borderColor: '#000', color: '#000' }}
                title="Highlight critical path tasks and dim non-critical tasks"
              >
                <GitBranch className="w-4 h-4 mr-1" />
                Critical Path
              </Button>
            </div>
          </div>

          {/* Zoom Controls - Aligned to the right edge to match Critical Path Length */}
          <div className="flex items-center gap-1 ml-auto">
            <span className="text-xs font-medium text-muted-foreground mr-2">Zoom:</span>
            <Button 
              size="sm" 
              variant={currentZoomLevel === 30 ? "default" : "outline"} 
              onClick={() => setZoomLevel(30)} 
              title="1 Month View" 
              className="h-6 px-1.5 text-xs scale-90"
            >
              1M
            </Button>
            <Button 
              size="sm" 
              variant={currentZoomLevel === 90 ? "default" : "outline"} 
              onClick={() => setZoomLevel(90)} 
              title="3 Months View" 
              className="h-6 px-1.5 text-xs scale-90"
            >
              3M
            </Button>
            <Button 
              size="sm" 
              variant={currentZoomLevel === 180 ? "default" : "outline"} 
              onClick={() => setZoomLevel(180)} 
              title="6 Months View" 
              className="h-6 px-1.5 text-xs scale-90"
            >
              6M
            </Button>
            <Button 
              size="sm" 
              variant={currentZoomLevel === 365 ? "default" : "outline"} 
              onClick={() => setZoomLevel(365)} 
              title="1 Year View" 
              className="h-6 px-1.5 text-xs scale-90"
            >
              1Y
            </Button>
            
            <div className="h-6 w-px bg-border mx-1" />
            <Button 
              size="sm" 
              variant={shouldFitToScreen ? "default" : "outline"} 
              onClick={() => fitToScreen()} 
              title="Fit All Tasks - Show complete project timeline from earliest to latest task" 
              className="h-6 px-1.5 text-xs scale-90"
            >
              📐
            </Button>
            <span className="text-xs text-muted-foreground ml-2">({Math.round(currentViewDays)} days)</span>
          </div>
        </div>
      </div>

      {/* Stacked Layout - Gantt on top, Task Grid below */}
      <div className="space-y-4">
        {!isGanttCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden" id="schedule-gantt" data-export-chart="Schedule Gantt">
            <div className="flex items-center justify-between p-2 border-b border-border bg-muted/30 flex-shrink-0">
              <h4 className="text-sm font-medium text-muted-foreground">Gantt Chart</h4>
            </div>
            <div data-export-chart="Schedule Gantt" className="max-h-[calc(100vh-520px)] overflow-auto">
              <GanttViewContent />
            </div>
          </div>
        )}

        {!isGridCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden" id="schedule-grid" data-export-chart="Task Grid">
            <div className="flex items-center justify-between p-2 border-b border-border bg-muted/30 flex-shrink-0">
              <h4 className="text-sm font-medium text-muted-foreground">Task Grid</h4>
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

      {/* Critical Path Length Drawer */}
      <Drawer open={cpDrawerOpen} onOpenChange={setCpDrawerOpen}>
        <DrawerContent className="h-[85vh] max-w-3xl ml-auto">
          <DrawerHeader className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b">
            <DrawerTitle className="flex items-center gap-3">
              <Calculator className="w-5 h-5 text-red-500" />
              <span>Critical Path Length</span>
              <span className="ml-2 text-2xl font-bold text-red-600">{scheduleMetrics.criticalPathLength} days</span>
              <span className="text-xs font-mono bg-red-50 text-red-700 px-2 py-1 rounded-full border border-red-200">Max EF - Min ES</span>
            </DrawerTitle>
            <DrawerDescription className="text-sm text-gray-600">
              Longest sequence of dependent tasks determining minimum project duration.
            </DrawerDescription>
          </DrawerHeader>
          <div className="p-4 space-y-4 overflow-y-auto">
            {/* Compact KPI row (removed Efficiency per UX) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-white border border-red-200 rounded-md p-3">
                <div className="text-xs text-gray-600">Path Length</div>
                <div className="text-xl font-bold text-red-600">{scheduleMetrics.criticalPathLength}d</div>
              </div>
              <div className="bg-white border border-gray-200 rounded-md p-3">
                <div className="text-xs text-gray-600">Project Duration</div>
                <div className="text-xl font-bold text-gray-900">{Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))}d</div>
              </div>
            </div>
            {/* Progress bar */}
            <div className="bg-gray-100 rounded-full h-3 w-full overflow-hidden">
              {(() => {
                const duration = Math.max(1, Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24)));
                const pct = Math.min(100, Math.max(0, (scheduleMetrics.criticalPathLength / duration) * 100));
                return <div className="h-full bg-red-500" style={{ width: pct + '%' }} />;
              })()}
            </div>

            {/* Why the project duration equals N days */}
            <div className="mt-3 text-xs text-gray-700 bg-white border border-gray-200 rounded-md p-3">
              {(() => {
                const start = new Date(project.startDate);
                const end = new Date(project.endDate);
                const MS_PER_DAY = 1000 * 60 * 60 * 24;
                const rawDays = (end.getTime() - start.getTime()) / MS_PER_DAY;
                const durationDays = Math.ceil(rawDays);
                return (
                  <div>
                    <div className="font-semibold mb-1">How project duration is calculated</div>
                    <div>
                      From <span className="font-medium">{start.toLocaleDateString()}</span> to <span className="font-medium">{end.toLocaleDateString()}</span>
                      : ({rawDays.toFixed(1)} days) → <span className="font-bold">{durationDays} days</span> (rounded up)
                    </div>
                    <div className="text-gray-600 mt-1">Includes weekends and holidays (calendar days).</div>
                  </div>
                );
              })()}
            </div>
            <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg">
              <h3 className="font-semibold text-red-900 dark:text-red-100 mb-2">What This Means</h3>
              <p className="text-red-800 dark:text-red-200 text-sm">
                Any delay in critical path tasks extends the overall project timeline. Monitor and mitigate risks on these tasks first.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4">
                  <h4 className="font-medium text-black mb-2">Critical Path Analysis</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-black">Path Length:</span>
                      <span className="font-medium text-red-600">{scheduleMetrics.criticalPathLength} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-black">Project Duration:</span>
                      <span className="font-medium text-black">{Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))} days</span>
                    </div>
                    {/* Removed Schedule Efficiency equation per UX request */}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <h4 className="font-medium text-black mb-2">Impact & Recommendations</h4>
                  <div className="text-sm text-black">
                    <p className="mb-2">• Monitor critical tasks closely</p>
                    <p className="mb-2">• Allocate best resources to CP tasks</p>
                    <p className="mb-2">• Plan buffers and fast-track where possible</p>
                    <p>• Address overdue risks immediately</p>
                  </div>
                </CardContent>
              </Card>
            </div>
            {/* Detailed calculation breakdown (condensed) */}
            <Card>
              <CardHeader className="bg-white rounded-t-lg">
                <CardTitle className="text-lg flex items-center gap-2 text-red-700">
                  <Calculator className="h-5 w-5" />
                  Step-by-Step Calculation
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="bg-white p-4 rounded-lg font-mono text-sm">
                  {(() => {
                    const cmpTasks = calculateCPM(tasks);
                    const criticalTasks = cmpTasks.filter(t => t.isCritical);
                    const maxEF = criticalTasks.length > 0 ? Math.max(...cmpTasks.map(t => t.ef)) : 0;
                    const minES = criticalTasks.length > 0 ? Math.min(...cmpTasks.map(t => t.es)) : 0;
                    return (
                      <div className="space-y-2">
                        <div className="font-bold text-red-600">Critical Path Analysis - Complete Task Breakdown:</div>
                        <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
                          {criticalTasks.map((task, index) => {
                            const originalTask = tasks.find(t => t.id === task.id);
                            const taskDays = originalTask ? Math.ceil((new Date(originalTask.endDate).getTime() - new Date(originalTask.startDate).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                            return (
                              <div key={task.id} className="pl-4 border-l-2 border-red-600/30 bg-red-50/30 rounded-r p-2">
                                <div className="flex justify-between items-center">
                                  <div className="font-medium text-red-700">{index + 1}. {originalTask?.name}</div>
                                  <div className="text-xs bg-red-100 px-2 py-1 rounded">{taskDays} days</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        <div className="mt-3">
                          <div>Max EF: <span className="font-bold text-red-700">{maxEF}</span></div>
                          <div>Min ES: <span className="font-bold text-red-700">{minES}</span></div>
                          <div>CP Length = Max EF - Min ES = <span className="font-bold text-red-700">{scheduleMetrics.criticalPathLength} days</span></div>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </CardContent>
            </Card>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
};

// ============================================================================
// Calendar View Component
// ============================================================================

const CalendarView: React.FC<ViewProps & {
  filteredTasks?: Task[];
  searchTerm?: string;
  setSearchTerm?: (term: string) => void;
  activeFilters?: string[];
  setActiveFilters?: (filters: string[]) => void;
}> = ({ tasks, filteredTasks, project, headerless = false, searchTerm: propSearchTerm, setSearchTerm: propSetSearchTerm, activeFilters: propActiveFilters, setActiveFilters: propSetActiveFilters }) => {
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

  // Use consistent now date for all calculations in this component
  const now = new Date();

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
      // Minimum row height for usability - optimized to show full calendar
      const MIN_ROW_HEIGHT = 45; // Reduced to fit more weeks
      const IDEAL_ROW_HEIGHT = 80; // Reduced ideal height
      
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
        optimalWeeks = Math.max(5, maxWeeks); // Always try to show at least 5 weeks, prefer 6
      }
      
      const optimalRowHeight = Math.floor(availableHeight / optimalWeeks);
      
      // Debug logging to understand space calculation
      if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('Calendar space calculation:', {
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
    // Use filteredTasks if provided, otherwise use tasks
    const tasksToFilter = filteredTasks || tasks;

    return tasksToFilter.filter(task => {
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
      const taskStatus = calculateTaskStatus(task, now);
      const today = now;
      const { start: weekStart, end: weekEnd } = getWeekBounds(now);
      
      // Apply local calendar filters if they exist
      const hasLocalFilters = showFilters.dueThisWeek || showFilters.overdue || showFilters.atRisk;
      
      if (hasLocalFilters) {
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
  }, [tasks, filteredTasks, showFilters]);

  // Get milestones (high-cost tasks or completion tasks)
  const getMilestonesForDate = (date: Date) => {
    // Use filteredTasks if provided, otherwise use tasks
    const tasksToFilter = filteredTasks || tasks;

    return tasksToFilter.filter(task => {
      const taskEnd = new Date(task.endDate);
      const dateStart = new Date(date);
      dateStart.setHours(0, 0, 0, 0);
      const dateEnd = new Date(date);
      dateEnd.setHours(23, 59, 59, 999);
      
      const isMilestone = task.name.toLowerCase().includes('milestone') ||
                         task.name.toLowerCase().includes('complete') ||
                         toNumber(task.estimatedCost) > 50000;
      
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
              className="relative bg-stone-50 overflow-hidden overscroll-contain border border-gray-200 rounded-md shadow-sm"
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
                        !isCurrentMonth ? 'bg-orange-50/15' : 'bg-orange-50/5'
                      } hover:bg-blue-50 transition-colors cursor-pointer`}
                      style={{
                        paddingTop: `${DAY_LABEL_AREA}px`,
                        borderRight: isToday ? '2px solid #3b82f6' : showFilters.showWeekends
                          ? (originalDateIndex % 7 === 6 ? 'none' : '1px solid #dadce0')
                          : (filteredIndex % 5 === 4 ? 'none' : '1px solid #dadce0'),
                        borderBottom: isToday ? '2px solid #3b82f6' : '1px solid #dadce0',
                        borderLeft: isToday ? '2px solid #3b82f6' : undefined,
                        borderTop: isToday ? '2px solid #3b82f6' : undefined,
                        backgroundColor: isWeekend && showFilters.showWeekends ? '#fffaf2' : undefined
                      }}
                      role="button"
                      aria-label={`${formatCalendarDate(date)} ${date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long' })}${isToday ? ' - Today' : ''}${isCurrentMonth ? '' : ' - Not current month'}${isWeekend ? ' - Weekend' : ''}`}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          // Trigger click behavior (could navigate to day view or select date)
                          if (FEATURE_FLAGS.DEBUG_LOGGING) console.log(`Selected date: ${date.toLocaleDateString()}`);
                        } else if (e.key === 'ArrowRight') {
                          e.preventDefault();
                          // Move to next day
                          const nextDate = new Date(date);
                          nextDate.setDate(nextDate.getDate() + 1);
                          setCurrentDate(nextDate);
                        } else if (e.key === 'ArrowLeft') {
                          e.preventDefault();
                          // Move to previous day
                          const prevDate = new Date(date);
                          prevDate.setDate(prevDate.getDate() - 1);
                          setCurrentDate(prevDate);
                        }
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
                  const sortedTasks = allFilteredTasks.sort((a, b) => 
                    new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
                  );
                  
                  sortedTasks.forEach((task) => {
                    const status = calculateTaskStatus(task, now);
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
                      const status = calculateTaskStatus(task, now);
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
                            <div className="text-sm text-gray-600">Budget: ${toNumber(milestone.estimatedCost).toLocaleString()}</div>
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
                        const status = calculateTaskStatus(task, now);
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
                                <span className="ml-3">${toNumber(task.estimatedCost).toLocaleString()}</span>
                              </div>
                              <div className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium mt-2 ${
                                status === 'complete' ? 'bg-green-100 text-green-800' :
                                status === 'active' ? 'bg-blue-100 text-blue-800' :
                                status === 'at-risk' ? 'bg-red-100 text-red-800' :
                                'bg-gray-100 text-gray-800'
                              }`}>
                                {status === 'at-risk' ? 'At Risk' :
                                 status === 'complete' ? 'Complete' :
                                 status === 'active' ? 'In Progress' : 'Scheduled'}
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

const Timeline2View: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics, openScheduleCardDialog, openDetailCardDialog, openMilestoneDrawer }) => {
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set());
  const [showAdvancedMetrics, setShowAdvancedMetrics] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'critical' | 'current' | 'overdue' | 'upcoming' | 'completed'>('all');
  const [selectedPhase, setSelectedPhase] = useState<string>('All Tasks');

  // Use consistent now date for all calculations in this component
  const now = new Date();

  // Group tasks into phases based on task.phase field
  const phases = useMemo(() => {
    const phaseGroups: Record<string, Task[]> = {
      'Planning': tasks.filter(t => t.phase === 'Planning'),
      'Demolition': tasks.filter(t => t.phase === 'Demolition'),
      'Structural': tasks.filter(t => t.phase === 'Structural'),
      'MEP': tasks.filter(t => t.phase === 'MEP'),
      'Finishes': tasks.filter(t => t.phase === 'Finishes'),
      'Other': tasks.filter(t => t.phase === 'Other' || !t.phase)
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
  }, [tasks]);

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

  // Filter tasks based on selectedFilter to match Detail view behavior - synchronized
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const status = calculateTaskStatus(task, now);
      const today = now;
      const taskEndDate = new Date(task.endDate);
      const taskStartDate = new Date(task.startDate);
      
      switch (selectedFilter) {
        case 'critical':
          return status === 'at-risk';
        case 'current':
          return status === 'active';
        case FILTER_TYPES.OVERDUE:
          // More precise overdue logic matching dashboard/detail view
          return status === 'at-risk' && taskEndDate < today;
        case FILTER_TYPES.UPCOMING:
          return isUpcomingByStart(task as any);
        case FILTER_TYPES.COMPLETED:
          return status === 'complete';
        case FILTER_TYPES.ALL:
        default:
          return true; // Show all tasks for 'all' filter
      }
    });
  }, [tasks, selectedFilter]);
  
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
                key: 'all', 
                label: 'All Phases',
                tooltip: 'Show all project phases regardless of status'
              },
              { 
                key: 'current', 
                label: 'Active',
                tooltip: 'Show phases currently in progress'
              },
              { 
                key: 'critical', 
                label: 'At Risk',
                tooltip: 'Show phases with overdue tasks or at-risk milestones'
              },
              { 
                key: 'overdue', 
                label: 'Overdue',
                tooltip: 'Show only overdue phases with tasks on the critical path'
              },
              { 
                key: 'upcoming', 
                label: 'Upcoming',
                tooltip: 'Show tasks starting today or later'
              },
              { 
                key: 'completed', 
                label: 'Completed',
                tooltip: 'Show completed milestones and phases'
              }
            ].map((filter) => (
              <Button
                key={filter.key}
                size="sm"
                variant="outline"
                onClick={() => setSelectedFilter(filter.key as any)}
                className={`rounded-full px-6 py-2 transition-all font-medium shadow-sm border ${
                  selectedFilter === filter.key
                    ? ''
                    : 'bg-white border-black text-black hover:bg-gray-50 hover:border-black dark:bg-transparent dark:text-white dark:border-white'
                }`}
                style={selectedFilter === filter.key ? {
                  backgroundColor: 'rgba(96, 165, 250, 0.15)',  // match phase selector tint
                  borderColor: 'rgba(96, 165, 250, 0.30)',      // match phase selector border
                  color: '#1e40af'                               // match phase selector text blue
                } : undefined}
                title={filter.tooltip}
              >
                <span className="text-sm font-medium">{filter.label}</span>
              </Button>
            ))}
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
// ============================================================================
// Main Schedule Page Component
// ============================================================================

export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [showAIDialog, setShowAIDialog] = useState(false);
  
  // Milestone drawer state
  const [selectedMilestone, setSelectedMilestone] = useState<any>(null);
  const [milestoneDrawerOpen, setMilestoneDrawerOpen] = useState(false);
  
  const openMilestoneDrawer = (milestone: any) => {
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('Opening milestone drawer with:', milestone);
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('Current drawer state:', { milestoneDrawerOpen, selectedMilestone });
    setSelectedMilestone(milestone);
    setMilestoneDrawerOpen(true);
    if (FEATURE_FLAGS.DEBUG_LOGGING) console.log('After setting state - drawer should open');
  };
  
  const closeMilestoneDrawer = () => {
    setMilestoneDrawerOpen(false);
    setSelectedMilestone(null);
  };

  // Inject current date into store and set up midnight refresh
  const {
    setCurrentDate,
    enhancedTasks,
    recalculateTaskStatus
  } = useProjectStore();

  // Hoist now calculation for consistent use across the component
  const now = new Date();

  useEffect(() => {
    setCurrentDate(now);

    // Set up midnight refresh timer for real-time status updates
    const msUntilMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
    const midnightTimer = setTimeout(() => {
      setCurrentDate(new Date());
      // Set up daily refresh
      const dailyTimer = setInterval(() => {
        setCurrentDate(new Date());
      }, 24 * 60 * 60 * 1000);
      return () => clearInterval(dailyTimer);
    }, msUntilMidnight);
    
    return () => clearTimeout(midnightTimer);
  }, [setCurrentDate]);

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error, updateTask, refreshAll } = useUnifiedProjectData(selectedProjectId);
  const [activeView, setActiveView] = useState<ScheduleView>(VIEW_MODES.PROGRESS);

  // Centralized filtering state
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  // Centralized filtering logic
  const filteredTasks = useMemo(() => {
    const now = new Date();
    if (!tasks) return [];

    let filtered = tasks;

    // Search filter - check task name and description
    if (searchTerm) {
      filtered = filtered.filter(task =>
        task.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (task.description && task.description.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    // Status-based filters
    if (activeFilters.length > 0) {
      filtered = filtered.filter(task => {
        const status = calculateTaskStatus(task, now);

        // If no filters are active, show all tasks
        if (activeFilters.length === 0) return true;

        // Check each active filter
        for (const filter of activeFilters) {
          switch (filter) {
            case FILTER_TYPES.AT_RISK:
              if (status === 'at-risk') return true;
              break;
            case FILTER_TYPES.OVERDUE:
              if (status === 'at-risk' || (new Date(task.endDate) < now && status !== 'complete')) return true;
              break;
            case FILTER_TYPES.UPCOMING:
              if (isUpcomingByStart({ startDate: new Date(task.startDate).toISOString(), progressPercent: task.progressPercent })) return true;
              break;
            case FILTER_TYPES.ACTIVE:
              if (status === 'active') return true;
              break;
            case FILTER_TYPES.COMPLETED:
              if (status === 'complete') return true;
              break;
            default:
              return true;
          }
        }
        return false;
      });
    }

    return filtered;
  }, [tasks, searchTerm, activeFilters]);
  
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

  // Narrative signals and helper for Executive Summary dialogs (Schedule scope)
  const scheduleSignals = useMemo(() => {
    const total = tasks?.length || 0;
    const completed = (tasks || []).filter(t => calculateTaskStatus(t, new Date()) === 'complete').length;
    const active = (tasks || []).filter(t => calculateTaskStatus(t, new Date()) === 'active').length;
    const atRisk = (tasks || []).filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const percentComplete = total > 0 ? Math.round((completed / total) * 100) : 0;
    const today = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    const start = project ? new Date(project.startDate) : today;
    const end = project ? new Date(project.endDate) : new Date(today.getTime() + dayMs);
    const daysRemaining = Math.max(0, Math.ceil((end.getTime() - today.getTime()) / dayMs));
    const daysElapsed = Math.max(0, Math.ceil((today.getTime() - start.getTime()) / dayMs));
    const duration = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / dayMs));

    let status: 'healthy' | 'watch' | 'risk' | 'critical';
    const expectedPct = Math.min(100, Math.round((daysElapsed / duration) * 100));
    if (atRisk === 0 && percentComplete >= Math.max(0, expectedPct - 5)) status = 'healthy';
    else if (atRisk <= 2) status = 'watch';
    else if (atRisk >= 5 || daysRemaining <= 14) status = 'critical';
    else status = 'risk';

    return { total, completed, active, atRisk, percentComplete, daysRemaining, daysElapsed, duration, status };
  }, [tasks, project]);

  const getCardNarrative = useCallback(
    (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'daysRemaining', section: 'what' | 'interpretation') => {
      const s = scheduleSignals;
      const pct = s.percentComplete;
      const ar = s.atRisk;
      const dr = s.daysRemaining;

      switch (card) {
        case 'completedTasks':
          if (section === 'what') {
            if (s.status === 'healthy') return `High completion (${pct}%) shows strong momentum with ${ar} at-risk tasks.`;
            if (s.status === 'watch') return `Completion at ${pct}% with ${ar} at-risk tasks; maintain pace to hit target date.`;
            if (s.status === 'risk') return `Completion at ${pct}% and ${ar} at-risk tasks — pace needs attention.`;
            return `Only ${pct}% complete with ${ar} at-risk and ${dr} days remaining — timeline risk is high.`;
          } else {
            if (s.status === 'healthy') return 'Sustain throughput; keep the critical path clear and approve quickly.';
            if (s.status === 'watch') return 'Focus on near-term milestones; unblock dependencies and maintain daily progress.';
            if (s.status === 'risk') return 'Re-sequence or add capacity on blockers to regain momentum.';
            return 'Escalate now: fast-track critical tasks, add resources, and consider rebaselining.';
          }
        case 'totalTasks':
          if (section === 'what') {
            return `Scope contains ${s.total} tasks (${s.completed} complete, ${s.active} in progress, ${ar} at risk).`;
          } else {
            if (ar > 0) return 'Balance workload on at‑risk areas and confirm owners for remaining scope.';
            return 'Scope looks stable; continue grooming and close out low‑risk items.';
          }
        case 'atRiskTasks':
          if (section === 'what') {
            if (ar === 0) return 'No tasks are currently at risk; schedule is on track.';
            if (ar <= 2) return `${ar} task(s) at risk — monitor closely and clear blockers.`;
            if (ar <= 5) return `${ar} tasks at risk — prioritize fixes to protect the critical path.`;
            return `${ar} tasks at risk with ${dr} days remaining — schedule is critical.`;
          } else {
            if (ar === 0) return 'Keep daily checks; maintain buffer and avoid new dependencies near deadlines.';
            if (ar <= 2) return 'Assign owners and due dates; verify predecessors and adjust sequencing.';
            if (ar <= 5) return 'Run a short recovery plan: add capacity, split work, or extend working windows.';
            return 'Launch a recovery plan now: crash/fast‑track critical tasks and align stakeholders.';
          }
        case 'daysRemaining':
          if (section === 'what') {
            if (dr > 30) return `${dr} days remain — sufficient time if momentum stays steady.`;
            if (dr > 14) return `${dr} days remain — window tightening; validate critical milestones.`;
            if (dr > 7) return `${dr} days remain — high urgency; de‑risk critical tasks.`;
            return `${dr} days remain — extreme urgency; focus only on critical path.`;
          } else {
            if (dr > 30) return 'Maintain cadence and keep buffers intact; avoid scope creep.';
            if (dr > 14) return 'Lock the plan, reduce thrash, and monitor slip indicators daily.';
            if (dr > 7) return 'Reprioritize to critical tasks and add coverage where needed.';
            return 'Escalate: timebox decisions, cut non-critical scope, and crash schedule.';
          }
      }
      return '';
    },
    [scheduleSignals]
  );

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
    const activeTasks = tasks.filter(t => {
      const currentStatus = calculateTaskStatus(t, new Date());
      return currentStatus === 'active' || currentStatus === 'at-risk';
    });
    const parallelActivities = activeTasks.length;

    // Risk Score - based on schedule performance
    const behindScheduleTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length;
    const riskScore = Math.min(10, (behindScheduleTasks / Math.max(tasks.length, 1)) * 10);

    return { criticalPathLength, totalFloat, parallelActivities, riskScore };
  }, [tasks]);

  // Calculate analytics for dialog content
  const analytics = useMemo(() => {
    if (!tasks || tasks.length === 0) {
      return {
        totalTasks: 0,
        completedTasks: 0,
        atRiskTasks: 0,
        overdueTasks: 0,
        totalEstimated: 0,
        totalActual: 0,
        avgProgress: 0,
        budgetVariance: 0
      };
    }

    const currentDate = new Date();
    const completedTasks = tasks.filter(t => (t.progressPercent || 0) >= 100).length;
    const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, currentDate) === 'at-risk').length;
    const overdueTasks = tasks.filter(t => {
      const status = calculateTaskStatus(t, currentDate);
      return status === 'at-risk' && new Date(t.endDate) < currentDate;
    }).length;

    const totalEstimated = tasks.reduce((sum, t) => sum + toNumber(t.estimatedCost), 0);
    const totalActual = tasks.reduce((sum, t) => sum + toNumber(t.actualCost), 0);
    const avgProgress = tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length;
    const budgetVariance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;

    return {
      totalTasks: tasks.length,
      completedTasks,
      atRiskTasks,
      overdueTasks,
      totalEstimated,
      totalActual,
      avgProgress,
      budgetVariance
    };
  }, [tasks]);


  if (isLoading || projectsLoading) {
    return <SkeletonLoader />;
  }

  if (error || !project) {
    return (
      <div className="bg-background">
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
    <div className="bg-background">
      {/* Header Navigation */}
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center">
                <Link href="/" className="flex items-center hover:opacity-90 transition-opacity" data-testid="link-logo-home" aria-label="Home">
                  <PendulumIcon
                    className="h-10 w-10 text-primary flex-shrink-0"
                    data-testid="icon-logo"
                  />
                  <span className="text-xl font-bold text-foreground ml-3">Astrolabe</span>
              </Link>
              </div>
              <Navigation />
            </div>
            
            {/* Project Selector */}
            <div className="flex items-center space-x-4">
              <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                <SelectTrigger className="w-64 rounded-full">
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
        <div className="space-y-4">
          {/* Page Header */}
          <div className="border-b border-border pb-6">
            <h1 className="text-3xl font-bold tracking-tight text-card-foreground">{project.name}: Schedule Analysis</h1>
            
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

          {/* Project Cascade Button */}
          <div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
                <span>/</span>
                <span className="text-foreground font-medium">Schedule</span>
              </div>
              <div className="h-4 w-px bg-border" />
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                  <SelectTrigger className="w-[280px] h-9 rounded-full">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">Active Projects</div>
                    {projects?.map((proj: any) => (
                      <SelectItem key={proj.id} value={proj.id.toString()} className="py-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                          <span>{proj.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* View Switcher and Content (hide the Card when calendar is active to avoid duplicate tabs) */}
          {activeView !== VIEW_MODES.CALENDAR && (
            <Card className="bg-card -mt-2">
              <div className="px-6 border-b bg-card">
                <nav className="-mb-px flex space-x-6">
                  {([VIEW_MODES.PROGRESS, VIEW_MODES.SPLIT, VIEW_MODES.CALENDAR] as ScheduleView[]).map((view) => (
                    <button
                      key={view}
                      onClick={() => setActiveView(view)}
                      className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                        activeView === view
                          ? 'border-primary text-primary'
                          : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                      }`}
                    >
                      {view === VIEW_MODES.SPLIT ? 'Gantt & Grid' :
                       view === VIEW_MODES.PROGRESS ? 'Project Progress' :
                       view === VIEW_MODES.CALENDAR ? 'Calendar' : view}
                    </button>
                  ))}
                </nav>
              </div>
              
              <CardContent className="p-6">
                {activeView === VIEW_MODES.PROGRESS && <Timeline2View tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} openScheduleCardDialog={openScheduleCardDialog} openDetailCardDialog={openDetailCardDialog} openMilestoneDrawer={openMilestoneDrawer} />}
                {activeView === VIEW_MODES.SPLIT && <SplitView
                  tasks={tasks}
                  filteredTasks={filteredTasks}
                  project={project}
                  earnedValueMetrics={earnedValueMetrics}
                  updateTask={updateTask}
                  openDetailCardDialog={openDetailCardDialog}
                  openMetricDialog={openMetricDialog}
                  searchTerm={searchTerm}
                  setSearchTerm={setSearchTerm}
                  activeFilters={activeFilters}
                  setActiveFilters={setActiveFilters}
                />}
              </CardContent>
            </Card>
          )}
          {activeView === VIEW_MODES.CALENDAR && (
            <div className="fixed inset-x-0 bg-white z-40" style={{ top: 64, bottom: 0 }}>
              <div className="h-full grid grid-rows-[200px_1fr] bg-white overflow-hidden">
                <div className="sticky top-0 z-40 bg-white">
                  {/* Project Header for Calendar View - Aligned with other views */}
                  <div className="px-12 sm:px-16 lg:px-18 py-4 border-b">
                    <div>
                      <h1 className="text-3xl font-bold tracking-tight text-card-foreground">{project.name}: Schedule Analysis</h1>
                      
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
                  </div>
                  
                  {/* Project Cascade Button for Calendar View */}
                  <div className="px-12 sm:px-16 lg:px-18 py-3">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Link href="/" className="hover:text-foreground transition-colors">Home</Link>
                        <span>/</span>
                        <span className="text-foreground font-medium">Schedule</span>
                      </div>
                      <div className="h-4 w-px bg-border" />
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Project:</span>
                        <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                          <SelectTrigger className="w-[280px] h-9 rounded-full">
                            <SelectValue placeholder="Select a project" />
                          </SelectTrigger>
                          <SelectContent>
                            <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">Active Projects</div>
                            {projects?.map((proj: any) => (
                              <SelectItem key={proj.id} value={proj.id.toString()} className="py-2">
                                <div className="flex items-center gap-2">
                                  <CheckCircle2 className="w-4 h-4 text-primary" />
                                  <span>{proj.name}</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="min-h-0 mx-12 sm:mx-16 lg:mx-18 pt-1 pb-1" style={{ height: 'calc(100% - 2px)' }}>
                  <Card className="h-full bg-card -mt-2">
                    <div className="px-6 border-b bg-card">
                      <nav className="-mb-px flex space-x-6">
                        {([VIEW_MODES.PROGRESS, VIEW_MODES.SPLIT, VIEW_MODES.CALENDAR] as ScheduleView[]).map((view) => (
                          <button
                            key={view}
                            onClick={() => setActiveView(view)}
                            className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                              activeView === view
                                ? 'border-primary text-primary'
                                : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                            }`}
                          >
                      {view === VIEW_MODES.SPLIT ? 'Gantt & Grid' :
                       view === VIEW_MODES.PROGRESS ? 'Project Progress' :
                       view === VIEW_MODES.CALENDAR ? 'Calendar' : view}
                          </button>
                        ))}
                      </nav>
                    </div>
                    
                    <CardContent className="p-6 overflow-hidden h-full" style={{ height: 'calc(100% - 65px)' }}>
                      <div className="h-full bg-white overflow-hidden">
                        <CalendarView
                          tasks={tasks}
                          filteredTasks={filteredTasks}
                          project={project}
                          earnedValueMetrics={earnedValueMetrics}
                          headerless={false}
                          searchTerm={searchTerm}
                          setSearchTerm={setSearchTerm}
                          activeFilters={activeFilters}
                          setActiveFilters={setActiveFilters}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* AI Analysis Dialog (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && (
        <AIAnalysisDialog
          open={showAIDialog}
          onOpenChange={setShowAIDialog}
          title="Schedule Analysis"
          analysisButtonText="Schedule Analysis"
          runAIValidation={runScheduleAnalysis}
          runCompleteApplicationAnalysis={runCompleteAppAnalysis}
          showChatButton={false}
        />
      )}

      {/* AI Analysis Widget (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setShowAIDialog(true)} />}

      {/* Schedule Card Explanation Dialog */}
      <Dialog open={selectedScheduleCard !== null} onOpenChange={handleScheduleCardDialogClose}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {selectedScheduleCard === 'plannedDuration' && (
                <>
                  <Calendar className="h-6 w-6 text-blue-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Planned Duration:</span>
                      <span className="text-2xl font-bold text-blue-600">
                        {(() => {
                          const today = new Date();
                          const projectStart = new Date(project.startDate);
                          const projectEnd = new Date(project.endDate);
                          return Math.ceil((projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24));
                        })()} days
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedScheduleCard === 'daysInProgress' && (
                <>
                  <Clock className="h-6 w-6 text-purple-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Days In Progress:</span>
                      <span className="text-2xl font-bold text-purple-600">
                        {(() => {
                          const today = new Date();
                          const projectStart = new Date(project.startDate);
                          return Math.max(0, Math.ceil((today.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24)));
                        })()} days
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedScheduleCard === 'atRiskTasks' && (
                <>
                  <AlertTriangle className="h-6 w-6 text-orange-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>At Risk Tasks:</span>
                      <span className="text-2xl font-bold text-orange-600">
                        {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length} tasks
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedScheduleCard === 'daysRemaining' && (
                <>
                  <TrendingUp className="h-6 w-6 text-green-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Days Remaining:</span>
                      <span className="text-2xl font-bold text-green-600">
                        {(() => {
                          const today = new Date();
                          const projectEnd = new Date(project.endDate);
                          return Math.max(0, Math.ceil((projectEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
                        })()} days
                      </span>
                    </div>
                  </div>
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Executive Summary */}
            {selectedScheduleCard === 'plannedDuration' && (
              <>
                <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg">
                  <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">What This Means</h3>
                  <p className="text-blue-800 dark:text-blue-200 text-sm">
                    The planned duration represents the total calendar days scheduled for this project from start to completion. 
                    This includes weekends, holidays, and all calendar days within the project timeline.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Project Timeline</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Start Date:</span>
                          <span className="font-medium">{formatDate(project.startDate)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>End Date:</span>
                          <span className="font-medium">{formatDate(project.endDate)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Total Duration:</span>
                          <span className="font-bold text-blue-600">
                            {Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))} calendar days
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Calculation Method</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">Formula: End Date - Start Date</p>
                        <p className="mb-2">Includes all calendar days (weekends & holidays)</p>
                        <p>Used for timeline planning and milestone tracking</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
            
            {selectedScheduleCard === 'daysInProgress' && (
              <>
                <div className="p-4 bg-purple-50 dark:bg-purple-950 rounded-lg">
                  <h3 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">What This Means</h3>
                  <p className="text-purple-800 dark:text-purple-200 text-sm">
                    Days in progress shows how many calendar days have elapsed since the project started. 
                    This helps track how much time has been consumed relative to the total planned duration.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Progress Timeline</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Project Started:</span>
                          <span className="font-medium">{formatDate(project.startDate)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Today's Date:</span>
                          <span className="font-medium">{formatDate(new Date())}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Days Elapsed:</span>
                          <span className="font-bold text-purple-600">
                            {Math.max(0, Math.ceil((new Date().getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24)))} days
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>% of Timeline:</span>
                          <span className="font-bold text-purple-600">
                            {Math.round((Math.max(0, Math.ceil((new Date().getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))) / Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Usage & Insights</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Track project time consumption</p>
                        <p className="mb-2">• Monitor timeline adherence</p>
                        <p className="mb-2">• Calculate remaining duration</p>
                        <p>• Assess project pace</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {selectedScheduleCard === 'atRiskTasks' && (
              <>
                <div className="p-4 bg-orange-50 dark:bg-orange-950 rounded-lg">
                  <h3 className="font-semibold text-orange-900 dark:text-orange-100 mb-2">What This Means</h3>
                  <p className="text-orange-800 dark:text-orange-200 text-sm">{getCardNarrative('atRiskTasks', 'what')}</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Risk Summary</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Total Tasks:</span>
                          <span className="font-medium">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>At-Risk Tasks:</span>
                          <span className="font-medium text-orange-600">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Risk Percentage:</span>
                          <span className="font-bold text-orange-600">
                            {tasks.length > 0 ? Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length / tasks.length) * 100) : 0}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Status:</span>
                          <span className={`font-medium ${
                            tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length === 0 ? 'text-green-600' :
                            tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length <= 2 ? 'text-yellow-600' :
                            'text-red-600'
                          }`}>
                            {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length === 0 ? 'On Track' :
                             tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length <= 2 ? 'Monitor' :
                             'Critical'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Impact Assessment</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Delays may cascade to dependent tasks</p>
                        <p className="mb-2">• Budget overruns likely if not addressed</p>
                        <p className="mb-2">• Client satisfaction may be affected</p>
                        <p>• Resource reallocation may be needed</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Replaced breakdown with details; interpretation will follow below */}

                {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length > 0 && (
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-3">At-Risk Task Details</h4>
                      <div className="space-y-2">
                        {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').map((task, index) => (
                          <div key={task.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-xs bg-orange-100 text-orange-800 px-2 py-1 rounded-full font-medium">
                                  #{index + 1}
                                </span>
                                <span className="font-medium text-gray-900">{task.name}</span>
                              </div>
                              <div className="text-sm text-gray-600 mt-1 ml-8">
                                Due: {formatDate(task.endDate)} • Progress: {task.progressPercent || 0}%
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-medium text-red-600">
                                {Math.ceil((new Date().getTime() - new Date(task.endDate).getTime()) / (1000 * 60 * 60 * 24))} days
                              </div>
                              <div className="text-xs text-gray-500">overdue</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Interpretation - placed after details list */}
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mt-4">
                  <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                  <p className="text-sm text-gray-700">{getCardNarrative('atRiskTasks', 'interpretation')}</p>
                </div>

                {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length === 0 && (
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-center py-6">
                        <div className="text-4xl mb-2">✅</div>
                        <h4 className="font-medium text-gray-900 mb-1">All Tasks On Track</h4>
                        <p className="text-sm text-gray-600">No tasks are currently at risk. Keep up the excellent work!</p>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            {selectedScheduleCard === 'daysRemaining' && (
              <>
                <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                  <h3 className="font-semibold text-green-900 dark:text-green-100 mb-2">What This Means</h3>
                  <p className="text-green-800 dark:text-green-200 text-sm">{getCardNarrative('daysRemaining', 'what')}</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Remaining Timeline</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Today's Date:</span>
                          <span className="font-medium">{formatDate(new Date())}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Project End Date:</span>
                          <span className="font-medium">{formatDate(project.endDate)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Days Remaining:</span>
                          <span className="font-bold text-green-600">
                            {Math.max(0, Math.ceil((new Date(project.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))} days
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>% of Timeline:</span>
                          <span className="font-bold text-green-600">
                            {Math.round((Math.max(0, Math.ceil((new Date(project.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))) / Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Time Management</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Plan remaining work allocation</p>
                        <p className="mb-2">• Assess deadline pressure</p>
                        <p className="mb-2">• Schedule final tasks & reviews</p>
                        <p>• Monitor project completion pace</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown + Interpretation (match other cards) */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-green-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  <div className="space-y-4">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h5 className="font-medium text-green-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-green-200 rounded-lg p-3">
                          <strong>Method:</strong> Project End Date − Today
                        </div>
                        <div className="bg-white border border-green-200 rounded-lg p-3">
                          <strong>Calendar Basis:</strong> Uses calendar days (includes weekends and holidays)
                        </div>
                        <div className="bg-green-100 border border-green-300 rounded-lg p-3 font-bold text-green-900">
                          <strong>Days Remaining:</strong> {Math.max(0, Math.ceil((new Date(project.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))} days
                        </div>
                      </div>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">{getCardNarrative('daysRemaining', 'interpretation')}</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* Detail Card Explanation Dialog */}
      <Dialog open={selectedDetailCard !== null} onOpenChange={handleDetailCardDialogClose}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              {selectedDetailCard === 'totalTasks' && (
                <>
                  <Calculator className="h-6 w-6 text-blue-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Total Tasks:</span>
                      <span className="text-2xl font-bold text-blue-600">
                        {tasks.length} tasks
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'completedTasks' && (
                <>
                  <CheckCircle2 className="h-6 w-6 text-green-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Completed Tasks:</span>
                      <span className="text-2xl font-bold text-green-600">
                        {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length} tasks
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'atRiskTasks' && (
                <>
                  <AlertTriangle className="h-6 w-6 text-red-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>At Risk Tasks:</span>
                      <span className="text-2xl font-bold text-red-600">
                        {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length} tasks
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'overdueTasks' && (
                <>
                  <Clock className="h-6 w-6 text-orange-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Overdue Tasks:</span>
                      <span className="text-2xl font-bold text-orange-600">
                        {tasks.filter(t => {
                          const status = calculateTaskStatus(t, new Date());
                          return status === 'at-risk' && new Date(t.endDate) < new Date();
                        }).length} tasks
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'estBudget' && (
                <>
                  <DollarSign className="h-6 w-6 text-purple-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Estimated Budget:</span>
                      <span className="text-2xl font-bold text-purple-600">
                        {formatCurrency(tasks.reduce((sum, t) => sum + (Number(t.estimatedCost) || 0), 0))}
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'actualCost' && (
                <>
                  <DollarSign className="h-6 w-6 text-indigo-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Actual Cost:</span>
                      <span className="text-2xl font-bold text-indigo-600">
                        {formatCurrency(tasks.reduce((sum, t) => sum + (Number(t.actualCost) || 0), 0))}
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'avgProgress' && (
                <>
                  <TrendingUp className="h-6 w-6 text-teal-600" />
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <span>Average Progress:</span>
                      <span className="text-2xl font-bold text-teal-600">
                        {(tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / Math.max(tasks.length, 1)).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </>
              )}
              {selectedDetailCard === 'budgetVariance' && (
                <>
                  {(() => {
                    const totalEstimated = tasks.reduce((sum, t) => sum + (Number(t.estimatedCost) || 0), 0);
                    const totalActual = tasks.reduce((sum, t) => sum + (Number(t.actualCost) || 0), 0);
                    const variance = totalEstimated > 0 ? ((totalActual - totalEstimated) / totalEstimated) * 100 : 0;
                    return (
                      <>
                        {variance > 0 ? <AlertTriangle className="h-6 w-6 text-red-600" /> : <TrendingUp className="h-6 w-6 text-green-600" />}
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <span>Budget Variance:</span>
                            <span className={`text-2xl font-bold ${variance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {variance > 0 ? '+' : ''}{variance.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Content for each card type */}
            {selectedDetailCard === 'totalTasks' && (
              <>
                <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg">
                  <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">What This Means</h3>
                  <p className="text-blue-800 dark:text-blue-200 text-sm">{getCardNarrative('totalTasks', 'what')}</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Task Breakdown</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Total Tasks:</span>
                          <span className="font-medium">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Completed:</span>
                          <span className="font-medium text-green-600">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>In Progress:</span>
                          <span className="font-medium text-blue-600">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active').length}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Completion Rate:</span>
                          <span className="font-bold text-blue-600">
                            {Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length / Math.max(tasks.length, 1)) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Project Insights</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Tracks overall project scope</p>
                        <p className="mb-2">• Monitors workload distribution</p>
                        <p className="mb-2">• Helps with resource planning</p>
                        <p>• Indicates project complexity</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-blue-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h5 className="font-medium text-blue-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-blue-200 rounded-lg p-3">
                          <strong>Method:</strong> Count all tasks in the project
                        </div>
                        <div className="bg-white border border-blue-200 rounded-lg p-3">
                          <strong>Source:</strong> All tasks from planning through completion ({tasks.filter(t => (t.progressPercent || 0) >= 100).length} finished, {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active').length} active)
                        </div>
                        <div className="bg-blue-100 border border-blue-300 rounded-lg p-3 font-bold text-blue-900">
                          <strong>Total Count:</strong> {tasks.length} tasks
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">{getCardNarrative('totalTasks', 'interpretation')}</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Add similar content blocks for other card types */}
            {selectedDetailCard === 'completedTasks' && (
              <>
                <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg">
                  <h3 className="font-semibold text-green-900 dark:text-green-100 mb-2">What This Means</h3>
                  <p className="text-green-800 dark:text-green-200 text-sm">{getCardNarrative('completedTasks', 'what')}</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Completion Status</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Completed:</span>
                          <span className="font-medium text-green-600">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Total Tasks:</span>
                          <span className="font-medium">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Progress:</span>
                          <span className="font-bold text-green-600">
                            {Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length / Math.max(tasks.length, 1)) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Success Metrics</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Shows project momentum</p>
                        <p className="mb-2">• Tracks team productivity</p>
                        <p className="mb-2">• Measures milestone achievement</p>
                        <p>• Indicates delivery capability</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-green-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                            <h5 className="font-medium text-green-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-green-200 rounded-lg p-3">
                          <strong>Method:</strong> Count tasks marked as 100% complete
                        </div>
                        <div className="bg-white border border-green-200 rounded-lg p-3">
                          <strong>Criteria:</strong> Progress percentage at or above 100% (out of {tasks.length} total tasks)
                        </div>
                        <div className="bg-green-100 border border-green-300 rounded-lg p-3 font-bold text-green-900">
                          <strong>Completed Count:</strong> {tasks.filter(t => (t.progressPercent || 0) >= 100).length} tasks finished
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">{getCardNarrative('completedTasks', 'interpretation')}</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* At Risk Tasks */}
            {selectedDetailCard === 'atRiskTasks' && (
              <>
                <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg">
                  <h3 className="font-semibold text-red-900 dark:text-red-100 mb-2">What This Means</h3>
                  <p className="text-red-800 dark:text-red-200 text-sm">
                    At-risk tasks are activities that have passed their scheduled end date but are not yet complete. 
                    These tasks require immediate attention to prevent project delays.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Risk Breakdown</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>At Risk:</span>
                          <span className="font-medium text-red-600">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Total Tasks:</span>
                          <span className="font-medium">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Calculation:</span>
                          <span className="font-medium text-xs">At Risk ÷ Total × 100</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Risk Rate:</span>
                          <span className="font-bold text-red-600">
                            {Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length / Math.max(tasks.length, 1)) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Immediate Actions</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Review task dependencies</p>
                        <p className="mb-2">• Reallocate resources if needed</p>
                        <p className="mb-2">• Update timeline estimates</p>
                        <p>• Communicate with stakeholders</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-red-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                                            <h5 className="font-medium text-red-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-red-200 rounded-lg p-3">
                          <strong>Method:</strong> Identify tasks behind schedule or problematic
                        </div>
                        <div className="bg-white border border-red-200 rounded-lg p-3">
                          <strong>Criteria:</strong> Tasks with delayed progress or missed deadlines (out of {tasks.length} total tasks)
                        </div>
                        <div className="bg-red-100 border border-red-300 rounded-lg p-3 font-bold text-red-900">
                          <strong>At-Risk Count:</strong> {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length} tasks need attention
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">
                        Tasks are marked as 'at-risk' when they have passed their scheduled end date but are not yet complete, requiring immediate attention.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Overdue Tasks */}
            {selectedDetailCard === 'overdueTasks' && (
              <>
                <div className="p-4 bg-orange-50 dark:bg-orange-950 rounded-lg">
                  <h3 className="font-semibold text-orange-900 dark:text-orange-100 mb-2">What This Means</h3>
                  <p className="text-orange-800 dark:text-orange-200 text-sm">
                    Overdue tasks are activities that should have been completed but remain unfinished. 
                    These represent the highest priority items requiring immediate intervention.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Overdue Analysis</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Overdue:</span>
                          <span className="font-medium text-orange-600">{analytics.overdueTasks}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Total Tasks:</span>
                          <span className="font-medium">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Calculation:</span>
                          <span className="font-medium text-xs">Overdue ÷ Total × 100</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Overdue Rate:</span>
                          <span className="font-bold text-orange-600">
                            {Math.round((analytics.overdueTasks / Math.max(tasks.length, 1)) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Recovery Actions</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Prioritize overdue items</p>
                        <p className="mb-2">• Fast-track critical tasks</p>
                        <p className="mb-2">• Add additional resources</p>
                        <p>• Revise project schedule</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-orange-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                                            <h5 className="font-medium text-orange-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-orange-200 rounded-lg p-3">
                          <strong>Method:</strong> Find tasks past their deadline
                        </div>
                        <div className="bg-white border border-orange-200 rounded-lg p-3">
                          <strong>Criteria:</strong> End date passed and still incomplete (highest priority for action)
                        </div>
                        <div className="bg-orange-100 border border-orange-300 rounded-lg p-3 font-bold text-orange-900">
                          <strong>Overdue Count:</strong> {analytics.overdueTasks} tasks past deadline
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">
                        Overdue tasks are a subset of at-risk tasks that have definitively passed their scheduled end date and require immediate intervention.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
            {/* Estimated Budget */}
            {selectedDetailCard === 'estBudget' && (
              <>
                <div className="p-4 bg-purple-50 dark:bg-purple-950 rounded-lg">
                  <h3 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">What This Means</h3>
                  <p className="text-purple-800 dark:text-purple-200 text-sm">
                    Estimated budget represents the total planned cost for all project tasks. 
                    This is your baseline for budget planning and cost control.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Budget Breakdown</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Total Estimated:</span>
                          <span className="font-medium text-purple-600">{formatCurrency(analytics.totalEstimated)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Number of Tasks:</span>
                          <span className="font-medium">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Calculation:</span>
                          <span className="font-medium text-xs">Total Budget ÷ Tasks</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Avg per Task:</span>
                          <span className="font-bold text-purple-600">
                            {formatCurrency(analytics.totalEstimated / Math.max(tasks.length, 1))}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Budget Management</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Track against actual costs</p>
                        <p className="mb-2">• Monitor cost variance</p>
                        <p className="mb-2">• Plan resource allocation</p>
                        <p>• Forecast final project cost</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-purple-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                                            <h5 className="font-medium text-purple-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-purple-200 rounded-lg p-3">
                          <strong>Method:</strong> Add up planned costs for all tasks
                        </div>
                        <div className="bg-white border border-purple-200 rounded-lg p-3">
                          <strong>Source:</strong> Estimated cost entered for each task (average: {formatCurrency(analytics.totalEstimated / Math.max(tasks.length, 1))} per task)
                        </div>
                        <div className="bg-purple-100 border border-purple-300 rounded-lg p-3 font-bold text-purple-900">
                          <strong>Total Budget:</strong> {formatCurrency(analytics.totalEstimated)} planned
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">
                        This represents the total planned cost for all project tasks, serving as the baseline for budget planning and cost control.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Actual Cost */}
            {selectedDetailCard === 'actualCost' && (
              <>
                <div className="p-4 bg-indigo-50 dark:bg-indigo-950 rounded-lg">
                  <h3 className="font-semibold text-indigo-900 dark:text-indigo-100 mb-2">What This Means</h3>
                  <p className="text-indigo-800 dark:text-indigo-200 text-sm">
                    Actual cost shows the real money spent on project tasks so far. 
                    Compare this with estimated budget to track financial performance.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Cost Analysis</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Actual Spent:</span>
                          <span className="font-medium text-indigo-600">{formatCurrency(analytics.totalActual)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Budget Estimate:</span>
                          <span className="font-medium">{formatCurrency(analytics.totalEstimated)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Variance:</span>
                          <span className={`font-bold ${analytics.totalActual > analytics.totalEstimated ? 'text-red-600' : 'text-green-600'}`}>
                            {analytics.totalActual > analytics.totalEstimated ? '+' : ''}{formatCurrency(analytics.totalActual - analytics.totalEstimated)}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Cost Control</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Monitor spending patterns</p>
                        <p className="mb-2">• Identify cost overruns early</p>
                        <p className="mb-2">• Optimize resource usage</p>
                        <p>• Implement cost controls</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-indigo-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                                            <h5 className="font-medium text-indigo-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-indigo-200 rounded-lg p-3">
                          <strong>Method:</strong> Add up money actually spent on tasks
                        </div>
                        <div className="bg-white border border-indigo-200 rounded-lg p-3">
                          <strong>Source:</strong> Actual costs recorded for each task (average: {formatCurrency(analytics.totalActual / Math.max(tasks.length, 1))} per task)
                        </div>
                        <div className="bg-indigo-100 border border-indigo-300 rounded-lg p-3 font-bold text-indigo-900">
                          <strong>Total Spent:</strong> {formatCurrency(analytics.totalActual)} to date
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">
                        This represents the real money spent on project tasks so far, which should be compared with the estimated budget to track financial performance.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Average Progress */}
            {selectedDetailCard === 'avgProgress' && (
              <>
                <div className="p-4 bg-teal-50 dark:bg-teal-950 rounded-lg">
                  <h3 className="font-semibold text-teal-900 dark:text-teal-100 mb-2">What This Means</h3>
                  <p className="text-teal-800 dark:text-teal-200 text-sm">
                    Average progress shows the overall completion percentage across all project tasks. 
                    This metric helps gauge project momentum and delivery pace.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Progress Analysis</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Average Progress:</span>
                          <span className="font-medium text-teal-600">{analytics.avgProgress.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Calculation:</span>
                          <span className="font-medium text-xs">Sum of all progress ÷ {tasks.length} tasks</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Completed Tasks:</span>
                          <span className="font-medium">{analytics.completedTasks}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Project Velocity:</span>
                          <span className="font-bold text-teal-600">
                            {analytics.avgProgress < 25 ? 'Starting' : 
                             analytics.avgProgress < 50 ? 'Building' :
                             analytics.avgProgress < 75 ? 'Progressing' : 'Completing'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Performance Insights</h4>
                      <div className="text-sm text-gray-600">
                        <p className="mb-2">• Measures team productivity</p>
                        <p className="mb-2">• Indicates delivery pace</p>
                        <p className="mb-2">• Helps predict completion</p>
                        <p>• Guides resource allocation</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-teal-600" />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-teal-50 border border-teal-200 rounded-lg p-4">
                                            <h5 className="font-medium text-teal-900 mb-2">How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-teal-200 rounded-lg p-3">
                          <strong>Method:</strong> Average completion across all tasks
                        </div>
                        <div className="bg-white border border-teal-200 rounded-lg p-3">
                          <strong>Source:</strong> Progress percentage from each of {tasks.length} tasks
                        </div>
                        <div className="bg-teal-100 border border-teal-300 rounded-lg p-3 font-bold text-teal-900">
                          <strong>Overall Progress:</strong> {analytics.avgProgress.toFixed(1)}% complete
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">
                        This represents the overall completion percentage across all project tasks, helping gauge project momentum and delivery pace.
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
            {/* Budget Variance */}
            {selectedDetailCard === 'budgetVariance' && (
              <>
                <div className={`p-4 rounded-lg ${
                  analytics.budgetVariance > 0 ? 'bg-red-50 dark:bg-red-950' : 'bg-green-50 dark:bg-green-950'
                }`}>
                  <h3 className={`font-semibold mb-2 ${
                    analytics.budgetVariance > 0 ? 'text-red-900 dark:text-red-100' : 'text-green-900 dark:text-green-100'
                  }`}>What This Means</h3>
                  <p className={`text-sm ${
                    analytics.budgetVariance > 0 ? 'text-red-800 dark:text-red-200' : 'text-green-800 dark:text-green-200'
                  }`}>
                    Budget variance shows the percentage difference between actual costs and estimated budget. 
                    {analytics.budgetVariance > 0 ? ' Positive values indicate over-budget spending.' : ' Negative values indicate under-budget performance.'}
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Variance Analysis</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span>Budget Variance:</span>
                          <span className={`font-medium ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {analytics.budgetVariance.toFixed(1)}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Formula:</span>
                          <span className="font-medium text-xs">(Actual - Estimated) ÷ Estimated × 100</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Actual Cost:</span>
                          <span className="font-medium">{formatCurrency(analytics.totalActual)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2">
                          <span>Variance Amount:</span>
                          <span className={`font-bold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {analytics.budgetVariance > 0 ? '+' : ''}{formatCurrency(analytics.totalActual - analytics.totalEstimated)}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-gray-900 mb-2">Corrective Actions</h4>
                      <div className="text-sm text-gray-600">
                        {analytics.budgetVariance > 0 ? (
                          <>
                            <p className="mb-2">• Review cost overruns</p>
                            <p className="mb-2">• Implement cost controls</p>
                            <p className="mb-2">• Optimize resource usage</p>
                            <p>• Revise budget forecasts</p>
                          </>
                        ) : (
                          <>
                            <p className="mb-2">• Document cost savings</p>
                            <p className="mb-2">• Reallocate saved budget</p>
                            <p className="mb-2">• Invest in quality</p>
                            <p>• Plan for contingencies</p>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Detailed Calculation Breakdown */}
                <div className="bg-white border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <BarChart3 className={`h-5 w-5 ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`} />
                    Detailed Calculation Breakdown
                  </h4>
                  
                  <div className="space-y-4">
                    <div className={`border rounded-lg p-4 ${analytics.budgetVariance > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
                      <h5 className={`font-medium mb-2 ${analytics.budgetVariance > 0 ? 'text-red-900' : 'text-green-900'}`}>How This Number is Calculated</h5>
                      <div className="space-y-2 text-sm">
                        <div className="bg-white border border-gray-200 rounded-lg p-3">
                          <strong>Method:</strong> Compare actual spending to planned budget
                        </div>
                        <div className="bg-white border border-gray-200 rounded-lg p-3">
                          <strong>Comparison:</strong> {formatCurrency(analytics.totalActual)} spent vs {formatCurrency(analytics.totalEstimated)} planned
                        </div>
                        <div className={`border rounded-lg p-3 font-bold ${analytics.budgetVariance > 0 ? 'bg-red-100 border-red-300 text-red-900' : 'bg-green-100 border-green-300 text-green-900'}`}>
                          <strong>Variance:</strong> {analytics.budgetVariance.toFixed(1)}% {analytics.budgetVariance > 0 ? 'over budget' : 'under budget'}
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="font-medium text-gray-900 mb-2">Interpretation</h5>
                      <p className="text-sm text-gray-700">
                        {analytics.budgetVariance > 0 
                          ? 'Positive values indicate over-budget spending, requiring cost control measures.' 
                          : 'Negative values indicate under-budget performance, showing cost efficiency.'}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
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
            {selectedMetric === 'criticalPath' && (
              <>
                <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg">
                  <h3 className="font-semibold text-red-900 dark:text-red-100 mb-2">What This Means</h3>
                  <p className="text-red-800 dark:text-red-200 text-sm">
                    The longest sequence of dependent tasks that determines the minimum project duration. Any delay in critical path tasks will extend the entire project timeline.
              </p>
            </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Critical Path Analysis</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-black">Path Length:</span>
                          <span className="font-medium text-red-600">{scheduleMetrics.criticalPathLength} days</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-black">Project Duration:</span>
                          <span className="font-medium text-black">{Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))} days</span>
                        </div>
                        {/* Removed Schedule Efficiency per UX request */}
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Impact & Recommendations</h4>
                      <div className="text-sm text-black">
                        <p className="mb-2">• Monitor critical tasks closely</p>
                        <p className="mb-2">• Allocate best resources to critical path</p>
                        <p className="mb-2">• Minimize dependencies where possible</p>
                        <p>• Consider parallel execution options</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {selectedMetric === 'totalFloat' && (
              <>
                <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg">
                  <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">What This Means</h3>
                  <p className="text-blue-800 dark:text-blue-200 text-sm">
                    Total schedule flexibility buffer available across all project tasks. Higher float provides more flexibility to absorb delays without impacting the project completion date.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Schedule Flexibility</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-black">Total Float:</span>
                          <span className="font-medium text-blue-600">{scheduleMetrics.totalFloat} days</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-black">Average per Task:</span>
                          <span className="font-medium text-black">{(scheduleMetrics.totalFloat / Math.max(tasks.length, 1)).toFixed(1)} days</span>
                        </div>
                        <div className="flex justify-between border-t border-blue-200 pt-2">
                          <span className="text-black">Flexibility Rating:</span>
                          <span className={`font-bold ${scheduleMetrics.totalFloat > 10 ? 'text-green-600' : scheduleMetrics.totalFloat > 5 ? 'text-yellow-600' : 'text-red-600'}`}>
                            {scheduleMetrics.totalFloat > 10 ? 'High' : scheduleMetrics.totalFloat > 5 ? 'Medium' : 'Low'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Strategic Insights</h4>
                      <div className="text-sm text-black">
                        <p className="mb-2">• Use float for risk mitigation</p>
                        <p className="mb-2">• Schedule non-critical tasks flexibly</p>
                        <p className="mb-2">• Buffer for unexpected delays</p>
                        <p>• Optimize resource allocation</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {selectedMetric === 'parallelActivities' && (
              <>
                <div className="p-4 bg-purple-50 dark:bg-purple-950 rounded-lg">
                  <h3 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">What This Means</h3>
                  <p className="text-purple-800 dark:text-purple-200 text-sm">
                    The number of tasks currently executing concurrently, indicating resource utilization and project complexity. Optimal parallel execution improves project velocity.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Concurrency Analysis</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-black">Parallel Activities:</span>
                          <span className="font-medium text-purple-600">{scheduleMetrics.parallelActivities}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-black">Total Tasks:</span>
                          <span className="font-medium text-black">{tasks.length}</span>
                        </div>
                        <div className="flex justify-between border-t border-purple-200 pt-2">
                          <span className="text-black">Utilization Rate:</span>
                          <span className="font-bold text-purple-600">
                            {Math.round((scheduleMetrics.parallelActivities / Math.max(tasks.length, 1)) * 100)}%
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Optimization Tips</h4>
                      <div className="text-sm text-black">
                        <p className="mb-2">• Balance resource capacity</p>
                        <p className="mb-2">• Identify dependency bottlenecks</p>
                        <p className="mb-2">• Optimize team coordination</p>
                        <p>• Monitor concurrent workload</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {selectedMetric === 'riskScore' && (
              <>
                <div className="p-4 bg-orange-50 dark:bg-orange-950 rounded-lg">
                  <h3 className="font-semibold text-orange-900 dark:text-orange-100 mb-2">What This Means</h3>
                  <p className="text-orange-800 dark:text-orange-200 text-sm">
                    A quantitative assessment of schedule delay probability based on the percentage of tasks currently at risk. Higher scores indicate greater likelihood of project delays.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Risk Assessment</h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-black">Risk Score:</span>
                          <span className="font-medium text-orange-600">{scheduleMetrics.riskScore.toFixed(1)}/10</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-black">At-Risk Tasks:</span>
                          <span className="font-medium text-black">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length}</span>
                        </div>
                        <div className="flex justify-between border-t border-orange-200 pt-2">
                          <span className="text-black">Risk Level:</span>
                          <span className={`font-bold ${scheduleMetrics.riskScore < 3 ? 'text-green-600' : scheduleMetrics.riskScore < 7 ? 'text-yellow-600' : 'text-red-600'}`}>
                            {scheduleMetrics.riskScore < 3 ? 'Low' : scheduleMetrics.riskScore < 7 ? 'Medium' : 'High'}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <h4 className="font-medium text-black mb-2">Risk Mitigation</h4>
                      <div className="text-sm text-black">
                        <p className="mb-2">• Address overdue tasks immediately</p>
                        <p className="mb-2">• Reassign resources to critical tasks</p>
                        <p className="mb-2">• Implement contingency plans</p>
                        <p>• Increase monitoring frequency</p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {/* Collapsible Step-by-Step Calculations */}
            <Collapsible open={showDetails} onOpenChange={setShowDetails}>
              <CollapsibleTrigger asChild>
                <Button 
                  variant="outline" 
                  className={`w-full justify-between rounded-full border-2 ${
                    selectedMetric === 'criticalPath' ? 'border-red-200 bg-white hover:bg-red-50 text-red-700' :
                    selectedMetric === 'totalFloat' ? 'border-blue-200 bg-white hover:bg-blue-50 text-blue-700' :
                    selectedMetric === 'parallelActivities' ? 'border-purple-200 bg-white hover:bg-purple-50 text-purple-700' :
                    'border-orange-200 bg-white hover:bg-orange-50 text-orange-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Calculator className="h-4 w-4" />
                    View Detailed Calculations
                  </span>
                  {showDetails ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Card className="mt-4">
                  <CardHeader className="bg-white rounded-t-lg">
                    <CardTitle className={`text-lg flex items-center gap-2 ${
                      selectedMetric === 'criticalPath' ? 'text-red-700' :
                      selectedMetric === 'totalFloat' ? 'text-blue-700' :
                      selectedMetric === 'parallelActivities' ? 'text-purple-700' :
                      'text-orange-700'
                    }`}>
                      <Calculator className="h-5 w-5" />
                      Step-by-Step Calculation
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-white p-4 rounded-lg font-mono text-sm">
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
                                                                                  <div className="text-sm text-gray-900 mt-1">
                                           <div className="grid grid-cols-2 gap-2 text-xs">
                                             <div>Early Start: <strong>{task.es}</strong></div>
                                             <div>Early Finish: <strong>{task.ef}</strong></div>
                                             <div>Late Start: <strong>{task.ls}</strong></div>
                                             <div>Late Finish: <strong>{task.lf}</strong></div>
                                           </div>
                                         </div>
                                                                                 <div className="text-xs text-gray-600 mt-1 flex justify-between">
                                           <span>Float: <strong className="text-red-600">{task.float} days</strong> (Critical)</span>
                                           <span>Progress: <strong>{originalTask?.progressPercent || 0}%</strong></span>
                                         </div>
                                         {originalTask && calculateTaskStatus(originalTask, new Date()) === 'at-risk' && (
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
                                                                     <div className="bg-white border border-red-200 p-2 rounded">
                                    <div className="font-semibold">Critical Tasks</div>
                                    <div className="text-red-600 font-bold">{criticalTasks.length} out of {tasks.length}</div>
                                    <div className="text-black">({((criticalTasks.length / tasks.length) * 100).toFixed(1)}% of project)</div>
                                  </div>
                                  <div className="bg-white border border-red-200 p-2 rounded">
                                    <div className="font-semibold">At-Risk Critical</div>
                                    <div className="text-red-600 font-bold">
                                      {criticalTasks.filter(ct => {
                                        const orig = tasks.find(t => t.id === ct.id);
                                        return orig && calculateTaskStatus(orig, new Date()) === 'at-risk';
                                      }).length}
                                    </div>
                                    <div className="text-black">tasks need attention</div>
                                  </div>
                                 </div>

                                 {/* Management Insights */}
                                 <div className="text-xs text-black mt-2 space-y-1 bg-amber-50 p-3 rounded">
                                   <div className="font-semibold text-amber-800">💡 Management Insights:</div>
                                   <div>🎯 Critical tasks have zero float - any delay directly impacts project completion</div>
                                   <div>📅 {criticalTasks.length} tasks determine your minimum project duration</div>
                                   <div>⚠️ Focus all management attention on critical path activities</div>
                                   <div>🔥 Any critical task delay = entire project delay</div>
                                   {criticalTasks.some(ct => {
                                     const orig = tasks.find(t => t.id === ct.id);
                                     return orig && calculateTaskStatus(orig, new Date()) === 'at-risk';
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
                                   <div className="text-xs text-black">... and {nonCriticalTasks.length - 3} more non-critical tasks</div>
                                 )}
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-blue-600">
                                     Total Float = {totalFloat.toFixed(1)} days across {tasks.length} tasks
                                   </div>
                                   <div className="text-xs text-black mt-1 space-y-1">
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
                             const activeTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active');
                             const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk');
                             const totalParallel = activeTasks.length + atRiskTasks.length;
                             
                             return (
                               <div className="space-y-2">
                                 <div className="font-bold text-purple-600">Parallel Activities Calculation:</div>
                                 <div className="pl-4 border-l-2 border-purple-600/30">
                                   <div className="font-medium">Active Tasks:</div>
                                   {activeTasks.slice(0, 2).map((task) => (
                                     <div key={task.id} className="text-black pl-2">• {task.name}</div>
                                   ))}
                                   {activeTasks.length > 2 && (
                                     <div className="text-xs text-black pl-2">... and {activeTasks.length - 2} more</div>
                                   )}
                                 </div>
                                 <div className="pl-4 border-l-2 border-purple-600/30">
                                   <div className="font-medium">At-Risk Tasks:</div>
                                   {atRiskTasks.slice(0, 2).map((task) => (
                                     <div key={task.id} className="text-black pl-2">• {task.name}</div>
                                   ))}
                                   {atRiskTasks.length > 2 && (
                                     <div className="text-xs text-black pl-2">... and {atRiskTasks.length - 2} more</div>
                                   )}
                                 </div>
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-purple-600">
                                     Parallel Activities = {activeTasks.length} (Active) + {atRiskTasks.length} (At-Risk) = {totalParallel}
                                   </div>
                                   <div className="text-xs text-black mt-1 space-y-1">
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
                             const atRiskTasks = tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk');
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
                                   <div className="text-xs text-black">... and {atRiskTasks.length - 3} more at-risk tasks</div>
                                 )}
                                 <div className="border-t pt-2 mt-2">
                                   <div className="font-bold text-orange-600">
                                     Risk Score = ({atRiskTasks.length} ÷ {tasks.length}) × 10 = {scheduleMetrics.riskScore.toFixed(1)}/10
                                   </div>
                                   <div className="text-xs text-black mt-1 space-y-1">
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
        
        <ProjectProgressDrawer
          task={selectedMilestone}
          isOpen={milestoneDrawerOpen}
          onClose={closeMilestoneDrawer}
        />
    </div>
  );
}
