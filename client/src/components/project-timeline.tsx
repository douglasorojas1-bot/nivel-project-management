"use client";

import React, { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  format,
  addDays,
  addWeeks,
  addMonths,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  differenceInDays,
  getDay,
} from "date-fns";

type ZoomLevel = "month" | "week" | "day";

interface ProjectTimelineProps {
  projectStart?: Date;
  projectEnd?: Date;
  phases?: Array<{
    name: string;
    startDate: Date;
    endDate: Date;
    tasks?: any[];
  }>;
  onDateChange?: (date: Date) => void;
  initialDate?: Date;
}

// Pixels per day at each zoom (adjust for UI feel)
const pixelsPerDayByZoom: Record<ZoomLevel, number> = {
  month: 2, // Compact for broad view
  week: 5,  // Balanced
  day: 20,  // Detailed, wider
};

export const ProjectTimeline: React.FC<ProjectTimelineProps> = ({
  projectStart = new Date(2025, 0, 15),
  projectEnd = new Date(2025, 11, 11),
  phases = [],
  onDateChange,
  initialDate = new Date(2025, 6, 27)
}) => {
  const [zoom, setZoom] = useState<ZoomLevel>("week");
  const [currentDaysFromStart, setCurrentDaysFromStart] = useState(
    differenceInDays(initialDate, projectStart)
  );
  
  const currentDate = addDays(projectStart, currentDaysFromStart);
  const totalDays = differenceInDays(projectEnd, projectStart) + 1;

  const containerRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [isDraggingMarker, setIsDraggingMarker] = useState(false);
  const [isDraggingScroll, setIsDraggingScroll] = useState(false);
  const prevX = useRef<number>(0);
  const velocity = useRef<number>(0);

  const pixelsPerDay = pixelsPerDayByZoom[zoom];
  const totalWidth = Math.max(800, totalDays * pixelsPerDay); // Minimum width

  // Notify parent of date changes
  React.useEffect(() => {
    if (onDateChange) {
      onDateChange(currentDate);
    }
  }, [currentDate, onDateChange]);

  // Generate timeline units based on zoom
  const generateUnits = () => {
    const units: { start: Date; end: Date; label: string; subLabels?: string[] }[] = [];
    let cursor = projectStart;

    if (zoom === "month") {
      while (cursor <= projectEnd) {
        const monthStart = startOfMonth(cursor);
        const monthEnd = endOfMonth(cursor);
        units.push({
          start: monthStart > projectStart ? monthStart : projectStart,
          end: monthEnd < projectEnd ? monthEnd : projectEnd,
          label: format(cursor, "MMM yy"),
        });
        cursor = addMonths(cursor, 1);
      }
    } else if (zoom === "week") {
      while (cursor <= projectEnd) {
        const weekStart = startOfWeek(cursor, { weekStartsOn: 1 }); // Monday start
        const weekEnd = endOfWeek(cursor, { weekStartsOn: 1 });
        units.push({
          start: weekStart > projectStart ? weekStart : projectStart,
          end: weekEnd < projectEnd ? weekEnd : projectEnd,
          label: `${format(weekStart, "MMM d")}-${format(weekEnd, "d")}`,
          subLabels: ["M", "T", "W", "T", "F", "S", "S"],
        });
        cursor = addWeeks(cursor, 1);
      }
    } else { // day
      while (cursor <= projectEnd) {
        units.push({
          start: cursor,
          end: cursor,
          label: format(cursor, "d"),
          subLabels: [format(cursor, "eee").charAt(0)], // e.g., "M"
        });
        cursor = addDays(cursor, 1);
      }
    }
    return units;
  };

  const units = generateUnits();

  // Calculate position in pixels
  const getPositionPixels = (days: number) => days * pixelsPerDay;

  const currentPosition = getPositionPixels(currentDaysFromStart);
  const markerPosition = `${currentPosition}px`;

  // Handle marker drag (adjust date)
  const handleMarkerStart = (event: React.MouseEvent | React.TouchEvent) => {
    event.stopPropagation(); // Prevent scroll drag
    setIsDraggingMarker(true);
    prevX.current = "touches" in event ? event.touches[0].clientX : event.clientX;
  };

  const handleMarkerMove = (event: MouseEvent | TouchEvent) => {
    if (!isDraggingMarker || !barRef.current) return;
    const clientX = "touches" in event ? event.touches[0].clientX : event.clientX;
    const deltaX = clientX - prevX.current;
    velocity.current = Math.abs(deltaX);

    // Step based on velocity and zoom (crown-like: slow=fine, fast=coarse)
    let stepDays = zoom === "day" ? 1 : zoom === "week" ? 7 : 30;
    if (velocity.current > 50) stepDays *= 4; // Accelerate
    else if (velocity.current < 10) stepDays = 1; // Fine

    const deltaDays = deltaX / pixelsPerDay;
    const newDays = Math.min(totalDays - 1, Math.max(0, currentDaysFromStart + deltaDays));
    setCurrentDaysFromStart(Math.round(newDays / stepDays) * stepDays);

    prevX.current = clientX;
  };

  const handleMarkerEnd = () => setIsDraggingMarker(false);

  // Handle scroll drag (pan timeline)
  const handleScrollStart = (event: React.MouseEvent | React.TouchEvent) => {
    if ((event.target as HTMLElement).closest(".marker")) return; // Ignore if on marker
    setIsDraggingScroll(true);
    prevX.current = "touches" in event ? event.touches[0].clientX : event.clientX;
  };

  const handleScrollMove = (event: MouseEvent | TouchEvent) => {
    if (!isDraggingScroll || !containerRef.current) return;
    const clientX = "touches" in event ? event.touches[0].clientX : event.clientX;
    const deltaX = prevX.current - clientX; // Reverse for natural scroll
    containerRef.current.scrollLeft += deltaX;
    prevX.current = clientX;
  };

  const handleScrollEnd = () => setIsDraggingScroll(false);

  React.useEffect(() => {
    if (isDraggingMarker || isDraggingScroll) {
      const moveHandler = isDraggingMarker ? handleMarkerMove : handleScrollMove;
      const endHandler = isDraggingMarker ? handleMarkerEnd : handleScrollEnd;
      window.addEventListener("mousemove", moveHandler);
      window.addEventListener("mouseup", endHandler);
      window.addEventListener("touchmove", moveHandler);
      window.addEventListener("touchend", endHandler);
      return () => {
        window.removeEventListener("mousemove", moveHandler);
        window.removeEventListener("mouseup", endHandler);
        window.removeEventListener("touchmove", moveHandler);
        window.removeEventListener("touchend", endHandler);
      };
    }
  }, [isDraggingMarker, isDraggingScroll, currentDaysFromStart, pixelsPerDay, totalDays]);

  // Quick navigation functions
  const goToToday = () => {
    const realToday = new Date();
    const daysFromStart = Math.max(0, Math.min(totalDays - 1, differenceInDays(realToday, projectStart)));
    setCurrentDaysFromStart(daysFromStart);
  };

  const goToStart = () => setCurrentDaysFromStart(0);
  const goToEnd = () => setCurrentDaysFromStart(totalDays - 1);

  return (
    <div className="p-6 bg-slate-50 rounded-lg border shadow-sm">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Project Phases Timeline</h3>
          <p className="text-sm text-slate-600">Adjustable timeline: Zoom, scroll, or drag marker to simulate dates</p>
        </div>
        <div className="flex space-x-1">
          <Button 
            variant={zoom === "month" ? "default" : "outline"} 
            size="sm"
            onClick={() => setZoom("month")}
          >
            Month
          </Button>
          <Button 
            variant={zoom === "week" ? "default" : "outline"} 
            size="sm"
            onClick={() => setZoom("week")}
          >
            Week
          </Button>
          <Button 
            variant={zoom === "day" ? "default" : "outline"} 
            size="sm"
            onClick={() => setZoom("day")}
          >
            Day
          </Button>
        </div>
      </div>

      <div className="flex justify-between items-center mb-4">
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
          onClick={goToStart}
        >
          Start: {format(projectStart, "MMM d, yyyy")}
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
          onClick={goToToday}
        >
          TODAY
        </Button>
        <Button 
          variant="outline" 
          size="sm" 
          className="bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
          onClick={goToEnd}
        >
          End: {format(projectEnd, "MMM d, yyyy")}
        </Button>
      </div>

      {/* Scrollable Container */}
      <div
        ref={containerRef}
        className={cn(
          "overflow-x-auto bg-white rounded-lg border border-slate-200 p-2",
          isDraggingScroll ? "cursor-grabbing" : "cursor-grab"
        )}
        style={{ 
          maxWidth: "100%", 
          scrollbarWidth: "thin",
          touchAction: "none"
        }}
        onMouseDown={handleScrollStart}
        onTouchStart={handleScrollStart}
      >
        {/* Timeline Wrapper */}
        <div ref={barRef} className="relative select-none" style={{ width: `${totalWidth}px`, minWidth: "100%" }}>
          {/* Unit Labels (Top Row) */}
          <div className="flex border-b border-slate-200">
            {units.map((unit, i) => {
              const unitDays = differenceInDays(unit.end, unit.start) + 1;
              const unitWidth = unitDays * pixelsPerDay;
              return (
                <div 
                  key={i} 
                  className="text-center text-sm font-medium text-slate-700 py-2 border-r border-slate-200 bg-slate-50" 
                  style={{ width: `${unitWidth}px` }}
                >
                  {unit.label}
                </div>
              );
            })}
          </div>

          {/* Sub Labels (Bottom Row, e.g., days) */}
          {(zoom === "week" || zoom === "day") && (
            <div className="flex border-b border-slate-200">
              {units.map((unit, i) => {
                const unitDays = differenceInDays(unit.end, unit.start) + 1;
                const unitWidth = unitDays * pixelsPerDay;
                const subWidth = unitWidth / (unit.subLabels?.length || 1);
                return (
                  <div key={i} className="flex" style={{ width: `${unitWidth}px` }}>
                    {unit.subLabels?.map((sub, j) => (
                      <div 
                        key={j} 
                        className="text-center text-xs text-slate-500 py-1 border-r border-slate-100" 
                        style={{ width: `${subWidth}px` }}
                      >
                        {sub}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {/* Progress Bar */}
          <div className="relative h-6 bg-slate-200 mt-2 rounded-md overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-gradient-to-r from-blue-400 to-blue-500 rounded-md shadow-sm"
              style={{ width: `${(currentPosition / totalWidth) * 100}%` }}
            />
            
            {/* Phase Indicators */}
            {phases.map((phase, i) => {
              const phaseStartDays = differenceInDays(new Date(phase.startDate), projectStart);
              const phaseEndDays = differenceInDays(new Date(phase.endDate), projectStart);
              const phaseStartPos = getPositionPixels(phaseStartDays);
              const phaseWidth = getPositionPixels(phaseEndDays - phaseStartDays);
              
              return (
                <div
                  key={i}
                  className="absolute top-0 bottom-0 border-l-2 border-r-2 border-slate-400 bg-slate-300/30"
                  style={{
                    left: `${phaseStartPos}px`,
                    width: `${phaseWidth}px`
                  }}
                />
              );
            })}
          </div>

          {/* Draggable TODAY Marker */}
          <div
            className={cn(
              "marker absolute w-4 h-8 bg-red-500 rounded-sm shadow-lg border-2 border-white cursor-grab transition-all",
              isDraggingMarker && "ring-2 ring-blue-400 shadow-xl scale-110 cursor-grabbing"
            )}
            style={{ 
              left: markerPosition, 
              top: zoom === "week" || zoom === "day" ? "60px" : "42px",
              transform: "translateX(-50%)" 
            }}
            onMouseDown={handleMarkerStart}
            onTouchStart={handleMarkerStart}
            title="Drag to adjust current date"
          >
            {/* Arrow indicator */}
            <div className="absolute top-[-4px] left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-2 border-r-2 border-b-4 border-transparent border-b-red-500" />
          </div>
        </div>
      </div>

      {/* Current Date Display */}
      <div className="mt-4 text-center">
        <div className="text-lg font-semibold text-slate-900">
          Current Simulated Date: {format(currentDate, "EEEE, MMM d, yyyy")}
        </div>
        <div className="text-sm text-slate-600">
          Day {currentDaysFromStart + 1} of {totalDays} • {isDraggingMarker ? "Dragging..." : "Drag marker to adjust"}
        </div>
      </div>

      {/* Phases with Dynamic Progress */}
      {phases.length > 0 && (
        <div className="mt-6">
          <h4 className="font-semibold text-slate-900 mb-3">Phase Progress</h4>
          <div className="space-y-2">
            {phases.map((phase, i) => {
              const phaseStart = new Date(phase.startDate);
              const phaseEnd = new Date(phase.endDate);
              const isComplete = currentDate >= phaseEnd;
              const hasStarted = currentDate >= phaseStart;
              const phaseProgress = isComplete
                ? 100
                : hasStarted
                ? Math.max(0, Math.round(((currentDate.getTime() - phaseStart.getTime()) / (phaseEnd.getTime() - phaseStart.getTime())) * 100))
                : 0;
              
              const status = isComplete ? "Complete" : hasStarted ? "In Progress" : "Upcoming";
              const badgeVariant = isComplete ? "default" : hasStarted ? "secondary" : "outline";
              
              return (
                <div key={i} className="flex items-center justify-between p-3 bg-white rounded-lg border border-slate-200">
                  <div className="flex items-center space-x-3">
                    <Badge variant="outline" className="w-8 h-8 flex items-center justify-center">{i + 1}</Badge>
                    <div>
                      <div className="font-medium text-slate-900">{phase.name}</div>
                      <div className="text-sm text-slate-600">
                        {format(phaseStart, "MMM d")} - {format(phaseEnd, "MMM d, yyyy")}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="text-right">
                      <div className="font-semibold text-slate-900">{phaseProgress}%</div>
                      <div className="text-xs text-slate-600">progress</div>
                    </div>
                    <Badge variant={badgeVariant}>{status}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}; 