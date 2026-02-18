import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import TaskGrid, { TaskGridColumn } from "@/components/task-grid";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useCPMWorker } from "@/hooks/use-workers";
import { calculateCPM } from "@/lib/cpm-calculations";
import { resolveCPMRequiredFinishDate } from "@/lib/cpm-deadline";
import { FEATURE_FLAGS, FILTER_TYPES, TASK_STATUSES } from "@/lib/constants";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { buildEnhancedTask, computeTaskAnalytics, EnhancedTask, getTaskStatus, isOverdueTask, isUpcomingTask } from "@/lib/task-status";
import { toNumber } from "@/lib/utils";
import { ViewProps } from "../types";
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  GitBranch,
  Grid3X3,
  Layout,
  Search,
  Settings,
  Zap
} from "lucide-react";
import NetworkView from "./NetworkView";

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
            <div className="w-64 p-3 border-r border-gray-200 bg-white font-medium flex items-center text-gray-900">Activity Name</div>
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
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  const DAY_MS = 24 * 60 * 60 * 1000;
                  const delta = e.key === 'ArrowLeft' ? -3 : 3;
                  setViewStart((prev) => new Date(prev.getTime() + delta * DAY_MS));
                  setViewEnd((prev) => new Date(prev.getTime() + delta * DAY_MS));
                  userHasPannedRef.current = true;
                } else if (e.key === 'Home') {
                  e.preventDefault();
                  userHasPannedRef.current = false;
                  resetViewToTodayWindow();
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
            const currentStatus = getTaskStatus(task, now);
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            // Clip task bar to visible window so it aligns with dates correctly
            const visibleStartMs = timelineStart.getTime();
            const visibleEndMs = timelineEnd.getTime();
            const startMs = taskStart.getTime();
            const endMs = taskEnd.getTime();
            const clampedStartMs = Math.max(startMs, visibleStartMs);
            const clampedEndMs = Math.min(endMs, visibleEndMs);

            // Apply critical path styling even to out-of-view tasks (they still show in the name column)
            const isCriticalTask = cpmOverlayEnabled && criticalSet && criticalSet.has(task.id);
            const dim = cpmOverlayEnabled && criticalSet && !criticalSet.has(task.id);

            // Skip bars completely outside the view window
            if (clampedEndMs <= visibleStartMs || clampedStartMs >= visibleEndMs) {
              return (
                <div key={`${gridId}-${task.id}`} data-task-id={task.id} className={`flex border-b border-gray-200 hover:bg-gray-50 relative ${dim ? 'opacity-50 hover:opacity-70' : ''}`} style={{ height: '60px' }}>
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
            
            const normalizedProgress = Math.max(0, Math.min(100, toNumber(task.progressPercent, 0)));
            const progressWidth = normalizedProgress === 0 ? 0 : Math.min(100, Math.max(normalizedProgress, 5));
            return (
              <div key={`${gridId}-${task.id}`} data-task-id={task.id} className={`flex border-b border-gray-200 hover:bg-gray-50 relative ${dim ? 'opacity-50 hover:opacity-70' : ''}`} style={{ height: '60px' }}>
                <div className="w-64 py-3 px-4 border-r border-gray-200 flex flex-col justify-center">
                  <div className="font-medium text-sm truncate text-gray-900">{task.name}</div>
                  <div className="text-xs text-gray-600 truncate">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                </div>

                <div className="flex-1 relative flex items-center" style={{ height: '60px' }}>
                  {/* Task Bar Background */}
                  <div
                    className={`absolute h-6 rounded bg-gray-100 shadow-sm z-20 transition-all duration-200 ${
                      isCriticalTask
                        ? 'border-2 border-red-500 ring-1 ring-red-300'
                        : 'border border-gray-300'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%`, minWidth: '2px' }}
                  >
                    {/* Progress Fill */}
                    <div
                      className={`h-full rounded transition-all duration-300 ${
                        currentStatus === TASK_STATUSES.COMPLETE ? 'bg-green-500' :
                        currentStatus === TASK_STATUSES.ACTIVE ? 'bg-blue-500' :
                        currentStatus === TASK_STATUSES.AT_RISK ? 'bg-red-500' :
                        'bg-gray-400'
                      }`}
                      style={{
                        width: `${progressWidth}%`,
                        minWidth: normalizedProgress > 0 ? '4px' : '0px'
                      }}
                    />

                    {/* Progress Text - Always Show for Better Consistency */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className={`text-xs font-medium transition-colors duration-200 ${
                        normalizedProgress > 50 ? 'text-white' : 'text-gray-700'
                      }`}>
                        {Math.round(normalizedProgress)}%
                      </span>
                    </div>

                    {/* Status Indicator - Small dot for visual consistency */}
                    <div className={`absolute right-1 top-1 w-2 h-2 rounded-full ${
                      currentStatus === TASK_STATUSES.COMPLETE ? 'bg-green-200' :
                      currentStatus === TASK_STATUSES.ACTIVE ? 'bg-blue-200' :
                      currentStatus === TASK_STATUSES.AT_RISK ? 'bg-red-200 animate-pulse' :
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
// [REMOVED] TaskRow component - dead code, never used

// ============================================================================
// Split 2 View - Simple combination of existing Grid and Gantt with unified headers
// ============================================================================

const SplitView: React.FC<
  ViewProps & {
    searchTerm?: string;
    setSearchTerm?: (term: string) => void;
    activeFilters?: string[];
    setActiveFilters?: (filters: string[]) => void;
  }
> = ({
  tasks,
  project,
  earnedValueMetrics,
  updateTask,
  updateTaskProgress,
  openDetailCardDialog,
  openMetricDialog,
  searchTerm: propSearchTerm,
  setSearchTerm: propSetSearchTerm,
  activeFilters: propActiveFilters,
  setActiveFilters: propSetActiveFilters
}) => {
  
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
  // Network Diagram Dialog state
  const [networkDiagramOpen, setNetworkDiagramOpen] = useState(false);
  
  // Critical path highlighting state (use existing cpmOverlay)
  // const [showCriticalPath, setShowCriticalPath] = useState(false); // Removed - using existing cpmOverlay
  
  // Grid editing state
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

  // Available columns configuration (matching GridView)
  const allColumns: TaskGridColumn[] = [
    { key: 'name', label: 'Activity Name', type: 'text', editable: false, locked: true, readOnly: true },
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
  // Task cell editing handled within TaskGrid component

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

  const cpmRequiredFinishDate = useMemo(
    () =>
      resolveCPMRequiredFinishDate({
        projectEndDate: project?.endDate ?? null,
        tasks,
      }),
    [project?.endDate, tasks],
  );

  // Schedule metrics calculation (for Analytics panel)
  const scheduleMetrics = useMemo(() => {
    const cpmCalculation = calculateCPM(tasks, {
      requiredFinishDate: cpmRequiredFinishDate,
    });
    if (cpmCalculation.error) {
      return {
        criticalPathLength: 0,
        totalFloat: 0,
        parallelActivities: 0,
        riskScore: 0,
        cpmError: cpmCalculation.error as string,
      };
    }
    const cpmTasks = cpmCalculation.tasks;
    
    // Total float calculation
    const totalFloat = cpmTasks.reduce((acc, task) => acc + task.float, 0);
    
    // Critical path calculation
    const criticalPathTasks = cpmTasks.filter(task => task.isCritical);
    
    // Calculate critical path length - from earliest ES to latest EF of CRITICAL tasks only
    let criticalPathLength = 0;
    if (criticalPathTasks.length > 0) {
      const cpStart = Math.min(...criticalPathTasks.map(t => t.es));
      const cpEnd = Math.max(...criticalPathTasks.map(t => t.ef));
      criticalPathLength = cpEnd - cpStart;
    }
    
    // Parallel activities calculation
    const activeTasks = tasks.filter(t => getTaskStatus(t, new Date()) === 'active');
    const parallelActivities = activeTasks.length;
    
    // Enhanced risk score calculation tied to risk register count/severity - use enhancedTasks for consistency
    const atRiskTasks = enhancedTasks.filter(t => getTaskStatus(t, new Date()) === 'at-risk').length;
    const overdueTasks = enhancedTasks.filter(t => isOverdueTask(t, new Date())).length;
    const criticalTasksOnPath = criticalPathTasks.filter(t => getTaskStatus(t, new Date()) === 'at-risk').length;
    
    // Calculate comprehensive risk score (0-10 scale) - use enhancedTasks.length for consistency
    const scheduleRisk = (atRiskTasks / Math.max(enhancedTasks.length, 1)) * 4; // 40% weight
    const overdueRisk = (overdueTasks / Math.max(enhancedTasks.length, 1)) * 3; // 30% weight  
    const criticalPathRisk = (criticalTasksOnPath / Math.max(criticalPathTasks.length, 1)) * 3; // 30% weight
    const riskScore = Math.min(10, scheduleRisk + overdueRisk + criticalPathRisk);
    
    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      parallelActivities,
      riskScore,
      cpmError: null as string | null,
    };
  }, [tasks, enhancedTasks, cpmRequiredFinishDate]);

  // Analytics calculations using shared helper
  const analytics = useMemo(() => {
    const baseAnalytics = computeTaskAnalytics(enhancedTasks, new Date());
    // Add SplitView-specific calculations
    const upcomingTasks = enhancedTasks.filter((t) => isUpcomingTask(t)).length;

    return {
      ...baseAnalytics,
      upcomingTasks,
      totalBudget: formatCurrency(baseAnalytics.totalEstimated),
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
  const filteredTasks: EnhancedTask[] = useMemo(() => {
    return enhancedTasks.filter(task => {
      // Search filter
      if (searchTerm && !task.name.toLowerCase().includes(searchTerm.toLowerCase())) {
        return false;
      }
      
      // Quick filters
      if (activeFilters.includes(FILTER_TYPES.AT_RISK) && getTaskStatus(task, now) !== TASK_STATUSES.AT_RISK) return false;
      if (activeFilters.includes(FILTER_TYPES.OVERDUE) && !isOverdueTask(task, now)) return false;
      if (activeFilters.includes(FILTER_TYPES.UPCOMING)) {
        return isUpcomingTask(task, 7, now);
      }
      if (activeFilters.includes(FILTER_TYPES.ACTIVE) && getTaskStatus(task, now) !== TASK_STATUSES.ACTIVE) return false;
      if (activeFilters.includes(FILTER_TYPES.COMPLETED) && getTaskStatus(task, now) !== TASK_STATUSES.COMPLETE) return false;
      
      // Date range filter
      if (dateRangeFilter.start && new Date(task.startDate) < new Date(dateRangeFilter.start)) return false;
      if (dateRangeFilter.end && new Date(task.endDate) > new Date(dateRangeFilter.end)) return false;
      
      return true;
    });
  }, [enhancedTasks, searchTerm, activeFilters, dateRangeFilter]);

  // Calculate dynamic max heights for views
  // Expands based on task count, capped at max to enable internal scrolling when needed
  // Max height for Gantt view - larger when solo, smaller when both views active
  const ganttMaxHeight = useMemo(() => {
    return isGridCollapsed ? 700 : 350;
  }, [isGridCollapsed]);

  // Max height for Grid view - larger when solo, smaller when both views active  
  const gridMaxHeight = useMemo(() => {
    return isGanttCollapsed ? 700 : 350;
  }, [isGanttCollapsed]);

  // Task grid rendered via shared component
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
    const atRisk = filteredTasks.filter(t => getTaskStatus(t, new Date()) === 'at-risk');
    const byKey = new Map<string, { phase: string; week: string; count: number }>();
    const weekOf = (d: Date) => {
      const date = new Date(d);
      const day = date.getDay();
      const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const start = new Date(date.setDate(diff));
      return start.toISOString().slice(0,10);
    };
    for (const t of atRisk) {
      const phase = t.phase ?? 'Other';
      const week = weekOf(new Date(t.endDate));
      const key = `${phase}|${week}`;
      const entry = byKey.get(key) || { phase, week, count: 0 };
      entry.count += 1;
      byKey.set(key, entry);
    }
    return Array.from(byKey.values()).sort((a,b)=>b.count-a.count).slice(0,3);
  }, [filteredTasks]);

  // CPM must run on ALL tasks (not filteredTasks) so the full dependency graph
  // is intact. Filtering only controls what is *displayed*, not what CPM calculates.
  const useWorker = (tasks?.length || 0) > 200;
  const { cpmTasks: cpmTasksWorker } = useCPMWorker(
    tasks,
    useWorker,
    cpmRequiredFinishDate,
  );
  const cpmResult = useMemo(
    () => {
      if (useWorker) return cpmTasksWorker;
      const calculation = calculateCPM(tasks, {
        requiredFinishDate: cpmRequiredFinishDate,
      });
      return calculation.tasks;
    },
    [useWorker, cpmTasksWorker, cpmRequiredFinishDate, tasks],
  );
  const criticalSet = useMemo(() => new Set((cpmResult || []).filter((t: any) => t.isCritical).map((t: any) => t.id)), [cpmResult]);

  useEffect(() => {
    if (scheduleMetrics.cpmError) {
      toast({
        title: "Circular dependency detected",
        description:
          "CPM analysis is unavailable because task dependencies form a loop. Fix dependency links to restore schedule metrics.",
        variant: "destructive",
      });
    }
  }, [scheduleMetrics.cpmError, toast]);

  const ganttViewContent = (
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
            All Activities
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
              count = enhancedTasks.filter(t => getTaskStatus(t, today) === TASK_STATUSES.AT_RISK).length; 
            }
            else if (isOverdue) { 
              label = 'Overdue'; 
              count = enhancedTasks.filter(t => isOverdueTask(t, today)).length; 
            }
            else if (isActive) { 
              label = 'Active'; 
              count = enhancedTasks.filter(t => getTaskStatus(t, today) === TASK_STATUSES.ACTIVE).length; 
            }
            else if (isCompleted) { 
              label = 'Completed'; 
              count = enhancedTasks.filter(t => getTaskStatus(t, today) === TASK_STATUSES.COMPLETE).length; 
            }
            else if (isUpcoming) { 
              label = 'Upcoming';
              count = enhancedTasks.filter((t) => isUpcomingTask(t, 7, today)).length;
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

          {/* Critical Path Length + Network Diagram */}
          <div className="ml-auto flex items-center gap-2">
            <Button 
              size="sm"
              variant="outline"
              onClick={() => {
                setCpDrawerOpen(true);
                if (!cpmOverlay) setCpmOverlay(true);
              }}
              className="border rounded-md px-4"
              style={{ backgroundColor: 'white', borderColor: '#dc2626', color: '#b91c1c' }}
              title="View Critical Path Length details and enable critical path overlay"
            >
              <Calculator className="w-4 h-4 mr-2" />
              Critical Path Length
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNetworkDiagramOpen(true)}
              className="border rounded-md px-4"
              style={{ backgroundColor: 'white', borderColor: '#2563eb', color: '#1d4ed8' }}
              title="Open dependency network diagram"
            >
              <GitBranch className="w-4 h-4 mr-2" />
              Network Diagram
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
                placeholder="Search activities..."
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
                title="Highlight critical path activities and dim non-critical activities"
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
              title="Fit All Activities - Show complete project timeline from earliest to latest activity" 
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
            <div 
              data-export-chart="Schedule Gantt" 
              className="overflow-auto"
              style={{ 
                maxHeight: `${ganttMaxHeight}px`
              }}
            >
              {ganttViewContent}
            </div>
          </div>
        )}

        {!isGridCollapsed && (
          <div className="bg-card border border-border rounded-lg overflow-hidden" id="schedule-grid" data-export-chart="Activity Grid">
            <div className="flex items-center justify-between p-2 border-b border-border bg-muted/30 flex-shrink-0">
              <h4 className="text-sm font-medium text-muted-foreground">Activity Grid</h4>
            </div>
            <div 
              className="overflow-auto"
              style={{ 
                maxHeight: `${gridMaxHeight}px`
              }}
            >
              <TaskGrid
                project={project}
                tasks={tasks}
                filteredTasks={filteredTasks}
                allColumns={allColumns}
                visibleColumns={visibleColumns}
                cpmOverlay={cpmOverlay}
                criticalSet={criticalSet}
                updateTask={updateTask}
                updateTaskProgress={updateTaskProgress}
              />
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
                    <div className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 mb-2">
                      CPM calendar mode: Business days (Mon-Fri)
                    </div>
                    <div>
                      From <span className="font-medium">{start.toLocaleDateString()}</span> to <span className="font-medium">{end.toLocaleDateString()}</span>
                      : ({rawDays.toFixed(1)} days) → <span className="font-bold">{durationDays} days</span> (rounded up)
                    </div>
                    <div className="text-gray-600 mt-1">Critical path calculations now default to business days unless explicitly switched to calendar mode.</div>
                  </div>
                );
              })()}
            </div>
            {/* Critical Path Tasks Table */}
            {(() => {
              const cpTasks = (cpmResult || []).filter((t) => t.isCritical);
              if (cpTasks.length === 0) {
                return (
                  <div className="text-center py-6 text-sm text-muted-foreground">
                    No critical path activities identified under current constraints. This can happen when dependencies are missing or when the required finish date leaves positive float across all activities.
                  </div>
                );
              }
              const now = new Date();
              return (
                <div>
                  <div className="font-semibold text-sm text-red-700 mb-2">Critical Path Activities ({cpTasks.length})</div>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-red-50 border-b text-left">
                            <th className="px-3 py-2 font-semibold text-gray-700">Activity</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">Duration</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">ES</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">EF</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">LS</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">LF</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">Float</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">Progress</th>
                            <th className="px-3 py-2 font-semibold text-gray-700 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cpTasks.map((t) => {
                            const status = getTaskStatus(t, now);
                            const statusColor = status === 'complete' ? 'bg-green-100 text-green-700' :
                              status === 'active' ? 'bg-blue-100 text-blue-700' :
                              status === 'at-risk' ? 'bg-red-100 text-red-700' :
                              'bg-gray-100 text-gray-700';
                            return (
                              <tr key={t.id} className="border-b last:border-b-0 hover:bg-red-50/50">
                                <td className="px-3 py-2 font-medium text-gray-900 max-w-[180px] truncate">{t.name}</td>
                                <td className="px-3 py-2 text-center text-gray-700">{t.duration}d</td>
                                <td className="px-3 py-2 text-center font-mono text-gray-600">{Math.round(t.es)}</td>
                                <td className="px-3 py-2 text-center font-mono text-gray-600">{Math.round(t.ef)}</td>
                                <td className="px-3 py-2 text-center font-mono text-gray-600">{Math.round(t.ls)}</td>
                                <td className="px-3 py-2 text-center font-mono text-gray-600">{Math.round(t.lf)}</td>
                                <td className="px-3 py-2 text-center">
                                  <span
                                    className={`font-semibold ${t.float < 0 ? "text-rose-700" : "text-red-600"}`}
                                    title={
                                      t.float < 0
                                        ? "Negative float: currently late versus required finish date."
                                        : "Available float before this activity affects project finish."
                                    }
                                  >
                                    {Math.round(t.float)}d
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-center text-gray-700">{Math.round(t.progressPercent || 0)}%</td>
                                <td className="px-3 py-2 text-center">
                                  <Badge variant="secondary" className={`text-[10px] px-1.5 py-0 ${statusColor}`}>
                                    {status}
                                  </Badge>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1.5">
                    ES = Early Start, EF = Early Finish, LS = Late Start, LF = Late Finish (days from project start).
                    Negative float indicates delay versus the required finish date.
                  </p>
                </div>
              );
            })()}

            <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg">
              <h3 className="font-semibold text-red-900 dark:text-red-100 mb-2">What This Means</h3>
              <p className="text-red-800 dark:text-red-200 text-sm">
                Any delay in critical path activities extends the overall project timeline. Monitor and mitigate risks on these activities first.
              </p>
              {(() => {
                const negativeFloatCriticalCount = (cpmResult || []).filter(
                  (t) => t.isCritical && t.float < 0,
                ).length;
                if (negativeFloatCriticalCount <= 0) return null;
                return (
                  <p className="text-red-900 dark:text-red-100 text-sm mt-2">
                    <span className="font-semibold">{negativeFloatCriticalCount}</span>{" "}
                    critical {negativeFloatCriticalCount === 1 ? "activity has" : "activities have"} negative float.
                    This means the schedule is already late against the required finish date.
                  </p>
                );
              })()}
            </div>
            <Card>
              <CardContent className="p-4 space-y-2">
                <div className="font-bold text-red-600">Mitigation Guidance</div>
                <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                  <li>Confirm owners and due dates for each critical activity.</li>
                  <li>Crash or fast-track items that threaten the target completion date.</li>
                  <li>Review dependencies daily while the critical path overlay is enabled.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </DrawerContent>
      </Drawer>

      {/* Network Diagram Dialog — full-width floating overlay */}
      <Dialog open={networkDiagramOpen} onOpenChange={setNetworkDiagramOpen}>
        <DialogContent className="max-w-[95vw] w-[95vw] max-h-[90vh] h-[90vh] p-0 gap-0">
          <DialogHeader className="px-6 py-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-3">
              <GitBranch className="w-5 h-5 text-blue-600" />
              <span>Dependency Network Diagram</span>
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {tasks.length} activities
                {(cpmResult || []).filter((t: any) => t.isCritical).length > 0 && (
                  <> &middot; <span className="text-red-600 font-medium">{(cpmResult || []).filter((t: any) => t.isCritical).length} on critical path</span></>
                )}
              </span>
            </DialogTitle>
            <DialogDescription>
              Visualize task dependencies and the critical path. Red nodes and solid edges mark the critical path. Click any node to inspect.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-hidden px-4 pb-4">
            {networkDiagramOpen && (
              <NetworkView
                tasks={tasks}
                cpmTasks={cpmResult || []}
                height="calc(90vh - 140px)"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SplitView;
