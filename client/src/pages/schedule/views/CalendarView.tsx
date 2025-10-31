import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Task } from "@shared/schema";

import { UiCalendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { FEATURE_FLAGS } from "@/lib/constants";
import { calculateTaskStatus } from "@/lib/task-status";
import { ViewProps } from "../types";
import { Calendar, ChevronLeft, ChevronRight, Filter } from "lucide-react";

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

export default CalendarView;
