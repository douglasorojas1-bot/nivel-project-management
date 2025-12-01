"use client";

import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import React from "react";

interface ConfidenceBandsTooltipProps {
  currentLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  percentComplete: number;
  baselineCount: number;
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
}

export function ConfidenceBandsTooltip({ 
  currentLevel, 
  percentComplete, 
  baselineCount,
  side = "top", 
  className 
}: ConfidenceBandsTooltipProps) {
  // Calculate what's needed for next level
  const getNextLevelInfo = () => {
    if (currentLevel === 'HIGH') {
      return null; // Already at highest
    }
    
    if (currentLevel === 'LOW') {
      const needProgress = Math.max(0, 15 - percentComplete);
      const needBaselines = Math.max(0, 2 - baselineCount);
      const parts = [];
      if (needProgress > 0) parts.push(`+${Math.ceil(needProgress)}% progress`);
      if (needBaselines > 0) parts.push(`+${needBaselines} snapshot${needBaselines > 1 ? 's' : ''}`);
      return { target: 'MEDIUM', needed: parts.join(' & ') };
    }
    
    // MEDIUM -> HIGH
    const needProgress = Math.max(0, 25 - percentComplete);
    const needBaselines = Math.max(0, 3 - baselineCount);
    const parts = [];
    if (needProgress > 0) parts.push(`+${Math.ceil(needProgress)}% progress`);
    if (needBaselines > 0) parts.push(`+${needBaselines} snapshot${needBaselines > 1 ? 's' : ''}`);
    return { target: 'HIGH', needed: parts.join(' & ') };
  };

  const nextLevel = getNextLevelInfo();

  return (
    <TooltipProvider>
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>
          <button
            type="button"
            aria-label="View confidence bands"
            className={
              "inline-flex items-center justify-center h-4 w-4 rounded-full text-current opacity-60 hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-opacity " +
              (className ?? "")
            }
          >
            <Info className="h-3 w-3" />
          </button>
        </TooltipTrigger>
        <TooltipContent side={side} className="p-0 w-72">
          <div className="text-xs">
            {/* Header */}
            <div className="px-3 py-2 border-b bg-muted/50 font-medium text-foreground">
              Confidence Bands
            </div>
            
            {/* Bands table */}
            <div className="px-3 py-2 space-y-1.5">
              {/* HIGH */}
              <div className={`flex items-center gap-2 px-2 py-1 rounded ${
                currentLevel === 'HIGH' ? 'bg-green-100 dark:bg-green-900/30' : ''
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  currentLevel === 'HIGH' ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'
                }`} />
                <span className={`font-medium w-14 ${
                  currentLevel === 'HIGH' ? 'text-green-700 dark:text-green-400' : 'text-muted-foreground'
                }`}>HIGH</span>
                <span className="text-muted-foreground flex-1">≥25% + ≥3 snapshots</span>
                <span className="text-muted-foreground">±15%</span>
              </div>
              
              {/* MEDIUM */}
              <div className={`flex items-center gap-2 px-2 py-1 rounded ${
                currentLevel === 'MEDIUM' ? 'bg-blue-100 dark:bg-blue-900/30' : ''
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  currentLevel === 'MEDIUM' ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gray-600'
                }`} />
                <span className={`font-medium w-14 ${
                  currentLevel === 'MEDIUM' ? 'text-blue-700 dark:text-blue-400' : 'text-muted-foreground'
                }`}>MEDIUM</span>
                <span className="text-muted-foreground flex-1">≥15% + ≥2 snapshots</span>
                <span className="text-muted-foreground">±25%</span>
              </div>
              
              {/* LOW */}
              <div className={`flex items-center gap-2 px-2 py-1 rounded ${
                currentLevel === 'LOW' ? 'bg-amber-100 dark:bg-amber-900/30' : ''
              }`}>
                <span className={`w-2 h-2 rounded-full ${
                  currentLevel === 'LOW' ? 'bg-amber-500' : 'bg-gray-300 dark:bg-gray-600'
                }`} />
                <span className={`font-medium w-14 ${
                  currentLevel === 'LOW' ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground'
                }`}>LOW</span>
                <span className="text-muted-foreground flex-1">Below thresholds</span>
                <span className="text-muted-foreground">±40%</span>
              </div>
            </div>
            
            {/* Current status */}
            <div className="px-3 py-2 border-t bg-muted/30 space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>Current:</span>
                <span className="font-mono">{Math.round(percentComplete)}% complete, {baselineCount} snapshot{baselineCount !== 1 ? 's' : ''}</span>
              </div>
              {nextLevel && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Next level:</span>
                  <span className={`font-medium ${
                    nextLevel.target === 'HIGH' ? 'text-green-600' : 'text-blue-600'
                  }`}>
                    {nextLevel.needed} → {nextLevel.target}
                  </span>
                </div>
              )}
              {!nextLevel && (
                <div className="text-green-600 font-medium text-center">
                  ✓ Maximum confidence achieved
                </div>
              )}
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export default ConfidenceBandsTooltip;

