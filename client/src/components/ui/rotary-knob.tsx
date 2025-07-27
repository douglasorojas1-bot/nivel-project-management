"use client";

import React, { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils"; // Shadcn utility for classNames

interface RotaryKnobProps {
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  className?: string;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  min,
  max,
  value,
  onChange,
  step = 1,
  className,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const knobRef = useRef<HTMLDivElement>(null);
  const center = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const prevAngle = useRef<number>(0);

  const getAngle = (event: MouseEvent | TouchEvent) => {
    const rect = knobRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    center.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    const clientX = 'touches' in event ? event.touches[0].clientX : event.clientX;
    const clientY = 'touches' in event ? event.touches[0].clientY : event.clientY;
    const dx = clientX - center.current.x;
    const dy = clientY - center.current.y;
    return Math.atan2(dy, dx) * (180 / Math.PI); // Angle in degrees
  };

  const handleStart = (event: React.MouseEvent | React.TouchEvent) => {
    event.preventDefault();
    setIsDragging(true);
    prevAngle.current = getAngle(event.nativeEvent as MouseEvent | TouchEvent);
  };

  const handleMove = (event: MouseEvent | TouchEvent) => {
    if (!isDragging) return;
    const currentAngle = getAngle(event);
    let deltaAngle = currentAngle - prevAngle.current;
    if (deltaAngle > 180) deltaAngle -= 360; // Handle wrap-around
    if (deltaAngle < -180) deltaAngle += 360;
    const deltaValue = (deltaAngle / 360) * (max - min); // Map full rotation to full range
    const newValue = Math.min(max, Math.max(min, value + deltaValue));
    onChange(Math.round(newValue / step) * step); // Snap to step
    prevAngle.current = currentAngle;
  };

  const handleEnd = () => {
    setIsDragging(false);
  };

  const handleWheel = (event: WheelEvent) => {
    event.preventDefault();
    const delta = event.deltaY > 0 ? -step : step;
    onChange(Math.min(max, Math.max(min, value + delta)));
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMove);
      window.addEventListener("mouseup", handleEnd);
      window.addEventListener("touchmove", handleMove);
      window.addEventListener("touchend", handleEnd);
      return () => {
        window.removeEventListener("mousemove", handleMove);
        window.removeEventListener("mouseup", handleEnd);
        window.removeEventListener("touchmove", handleMove);
        window.removeEventListener("touchend", handleEnd);
      };
    }
  }, [isDragging, value]);

  useEffect(() => {
    const knob = knobRef.current;
    if (knob) knob.addEventListener("wheel", handleWheel);
    return () => {
      if (knob) knob.removeEventListener("wheel", handleWheel);
    };
  }, [value]);

  const position = (value - min) / (max - min); // 0 to 1
  const angle = position * 270 - 135; // -135 to 135 degrees for watch-like arc

  return (
    <div
      ref={knobRef}
      className={cn(
        "relative w-16 h-16 rounded-full bg-gray-200 border-2 border-[#001F3F] cursor-pointer select-none",
        isDragging && "ring-2 ring-[#001F3F] shadow-lg",
        className
      )}
      onMouseDown={handleStart}
      onTouchStart={handleStart}
      style={{ touchAction: 'none' }}
    >
      {/* Indicator line */}
      <div
        className="absolute top-1/2 left-1/2 w-1/2 h-0.5 bg-[#001F3F] origin-left transition-transform"
        style={{ transform: `translate(-50%, -50%) rotate(${angle}deg)` }}
      />
      {/* Center dot */}
      <div className="absolute top-1/2 left-1/2 w-2 h-2 rounded-full bg-[#001F3F] transform -translate-x-1/2 -translate-y-1/2" />
      
      {/* Tick marks around the knob */}
      {[...Array(8)].map((_, i) => {
        const tickAngle = (i * 45) - 135; // 8 ticks around the arc
        return (
          <div
            key={i}
            className="absolute w-px h-2 bg-gray-400"
            style={{
              top: '10%',
              left: '50%',
              transformOrigin: '0 200%',
              transform: `translateX(-50%) rotate(${tickAngle}deg)`
            }}
          />
        );
      })}
    </div>
  );
}; 