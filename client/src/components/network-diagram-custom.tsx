import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Task } from '@shared/schema';
import { calculateCPM } from '@/lib/cpm-calculations';
import { resolveCPMRequiredFinishDate } from '@/lib/cpm-deadline';
import { calculateTaskStatus } from '@/lib/task-status';
import { AlertTriangle, AlertCircle, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface NetworkDiagramCustomProps {
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  requiredFinishDate?: Date | string | null;
}

interface Position {
  x: number;
  y: number;
}

export function NetworkDiagramCustom({
  tasks,
  onTaskClick,
  requiredFinishDate = null,
}: NetworkDiagramCustomProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [positions, setPositions] = useState<Map<number, Position>>(new Map());
  const resolvedRequiredFinishDate = useMemo(
    () =>
      resolveCPMRequiredFinishDate({
        projectEndDate: requiredFinishDate,
        tasks,
      }),
    [requiredFinishDate, tasks],
  );
  const cpmTasks = useMemo(
    () => calculateCPM(tasks, { requiredFinishDate: resolvedRequiredFinishDate }).tasks,
    [tasks, resolvedRequiredFinishDate],
  );

  const exportAsImage = async () => {
    if (!svgRef.current) return;

    try {
      // Calculate dynamic canvas size based on task positions
      const maxX = Math.max(...Array.from(positions.values()).map(pos => pos.x));
      const maxY = Math.max(...Array.from(positions.values()).map(pos => pos.y));
      
      // Add padding for task boxes (140px width, 120px height) and margins
      const canvasWidth = Math.max(1200, maxX + 200); // Minimum 1200px, add 200px padding
      const canvasHeight = Math.max(600, maxY + 180); // Minimum 600px, add 180px padding
      
      console.log(`Dynamic canvas size: ${canvasWidth}x${canvasHeight} (${tasks.length} tasks)`);
      
      // Get SVG element
      const svg = svgRef.current;
      const svgData = new XMLSerializer().serializeToString(svg);
      
      // Create canvas with high resolution
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Set high resolution (2x for retina displays)
      const scale = 2;
      canvas.width = canvasWidth * scale;
      canvas.height = canvasHeight * scale;
      ctx.scale(scale, scale);

      // Create blob and load image
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      
      const img = new Image();
      img.onload = () => {
        // Fill white background
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        
        // Draw SVG
        ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
        
        // Convert to PNG and download
        canvas.toBlob((blob) => {
          if (blob) {
            const downloadUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.download = `network-diagram-${new Date().toISOString().split('T')[0]}.png`;
            link.href = downloadUrl;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(downloadUrl);
          }
        }, 'image/png');
        
        URL.revokeObjectURL(url);
      };
      
      img.src = url;
    } catch (error) {
      console.error('Error exporting diagram:', error);
    }
  };

  useEffect(() => {
    if (!tasks.length) return;
    
    // Simple layout algorithm - arrange tasks in levels based on dependencies
    const taskMap = new Map(cpmTasks.map(t => [t.id, t]));
    const levels = new Map<number, number>();
    const tasksByLevel = new Map<number, number[]>();
    
    // Assign levels based on dependencies
    cpmTasks.forEach(task => {
      // Parse dependencies - it might be a string or an array
      let deps: number[] = [];
      if (task.dependencies) {
        if (typeof task.dependencies === 'string') {
          deps = task.dependencies.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d));
        } else if (Array.isArray(task.dependencies)) {
          deps = task.dependencies;
        }
      }
      
      if (deps.length === 0) {
        levels.set(task.id, 0);
      } else {
        const maxDepLevel = Math.max(...deps.map(d => levels.get(d) || 0));
        levels.set(task.id, maxDepLevel + 1);
      }
    });

    // Group tasks by level
    cpmTasks.forEach(task => {
      const level = levels.get(task.id) || 0;
      if (!tasksByLevel.has(level)) {
        tasksByLevel.set(level, []);
      }
      tasksByLevel.get(level)!.push(task.id);
    });

    // Calculate positions
    const newPositions = new Map<number, Position>();
    const xSpacing = 280;
    const ySpacing = 150;
    const startX = 50;
    const startY = 50;

    tasksByLevel.forEach((taskIds, level) => {
      taskIds.forEach((taskId, index) => {
        newPositions.set(taskId, {
          x: startX + level * xSpacing,
          y: startY + index * ySpacing
        });
      });
    });

    setPositions(newPositions);
  }, [tasks.length, cpmTasks]);
  const taskMap = new Map(cpmTasks.map(t => [t.id, t]));
  
  // Calculate dynamic SVG dimensions based on task positions
  const maxX = positions.size > 0 ? Math.max(...Array.from(positions.values()).map(pos => pos.x)) : 0;
  const maxY = positions.size > 0 ? Math.max(...Array.from(positions.values()).map(pos => pos.y)) : 0;
  const svgWidth = Math.max(1200, maxX + 200);
  const svgHeight = Math.max(600, maxY + 180);

  const getRiskAnalysis = (task: Task) => {
    const now = new Date();
    const startDate = new Date(task.startDate);
    const endDate = new Date(task.endDate);
    const daysSinceStart = Math.max(0, (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const totalDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    const expectedProgress = Math.min(100, (daysSinceStart / totalDays) * 100);
    const progressGap = expectedProgress - (task.progressPercent || 0);
    
    const actual = parseFloat(task.actualCost || '0');
    const estimated = parseFloat(task.estimatedCost || '0');
    const budgetOverrun = estimated > 0 ? ((actual - estimated) / estimated) * 100 : 0;

    let severity: 'high' | 'medium' | 'low' = 'low';
    let type: 'schedule' | 'budget' = 'schedule';
    
    if (budgetOverrun > 50 || progressGap > 30) {
      severity = 'high';
      type = budgetOverrun > 50 ? 'budget' : 'schedule';
    } else if (budgetOverrun > 20 || progressGap > 15) {
      severity = 'medium';
      type = budgetOverrun > 20 ? 'budget' : 'schedule';
    } else if (budgetOverrun > 5 || progressGap > 5) {
      severity = 'low';
      type = budgetOverrun > 5 ? 'budget' : 'schedule';
    }

    return { severity, type };
  };

  return (
    <div ref={containerRef} className="relative w-full h-[600px] overflow-auto bg-gray-50 dark:bg-gray-900">
      {/* Export Button */}
      <div className="absolute top-4 right-4 z-10">
        <Button
          onClick={exportAsImage}
          variant="outline"
          size="sm"
          className="bg-white dark:bg-gray-800 shadow-md hover:shadow-lg transition-shadow"
        >
          <Download className="w-4 h-4 mr-2" />
          Export Image
        </Button>
      </div>
      
      <svg ref={svgRef} className="absolute inset-0 w-full h-full" style={{ minWidth: `${svgWidth}px`, minHeight: `${svgHeight}px` }}>
        {/* Draw dependency arrows */}
        {cpmTasks.map(task => {
          const taskPos = positions.get(task.id);
          if (!taskPos || !task.dependencies) return null;
          
          // Parse dependencies
          let deps: number[] = [];
          if (typeof task.dependencies === 'string') {
            deps = task.dependencies.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d));
          } else if (Array.isArray(task.dependencies)) {
            deps = task.dependencies;
          }
          
          return deps.map(depId => {
            const depPos = positions.get(depId);
            if (!depPos) return null;

            // Calculate arrow path
            const startX = depPos.x + 140; // Box width is ~140px
            const startY = depPos.y + 60; // Box height center
            const endX = taskPos.x;
            const endY = taskPos.y + 60;
            
            // Create curved path
            const midX = (startX + endX) / 2;
            const path = `M ${startX} ${startY} Q ${midX} ${startY} ${midX} ${endY} T ${endX} ${endY}`;

            return (
              <g key={`${depId}-${task.id}`}>
                <defs>
                  <marker
                    id={`arrowhead-${depId}-${task.id}`}
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="2"
                    orient="auto"
                  >
                    <polygon
                      points="0 0, 6 2, 0 4"
                      fill="#6b7280"
                    />
                  </marker>
                </defs>
                <path
                  d={path}
                  stroke="#6b7280"
                  strokeWidth="1.5"
                  fill="none"
                  strokeDasharray="4,4"
                  markerEnd={`url(#arrowhead-${depId}-${task.id})`}
                />
              </g>
            );
          });
        })}
      </svg>

      {/* Render task boxes */}
      {cpmTasks.map(task => {
        const pos = positions.get(task.id);
        if (!pos) return null;

        const cpmTask = taskMap.get(task.id);
        if (!cpmTask) return null;

        const { severity, type } = getRiskAnalysis(task);
        const borderColor = cpmTask.isCritical ? 'border-red-500' : 
                          cpmTask.float < 5 ? 'border-yellow-500' : 'border-green-500';
        
        return (
          <div
            key={task.id}
            className={`absolute bg-white dark:bg-gray-800 rounded-lg shadow-lg border-2 ${borderColor} cursor-pointer hover:scale-105 transition-transform`}
            style={{ 
              left: `${pos.x}px`, 
              top: `${pos.y}px`,
              width: '140px',
              minHeight: '120px'
            }}
            onClick={() => onTaskClick?.(task)}
          >
            <div className="p-2">
              {/* Header with task ID */}
              <div className="flex items-center gap-1 mb-1">
                <span className="text-xs text-gray-500">•</span>
                <span className="text-xs font-medium">Task {task.id}</span>
              </div>
              
              {/* Task name */}
              <div className="text-sm font-bold text-center mb-1 line-clamp-1">
                {task.name}
              </div>
              
              {/* Progress */}
              <div className="text-xs text-center text-gray-600 dark:text-gray-400 mb-2">
                {task.progressPercent}% Complete
              </div>
              
              {/* CPM Values Grid */}
              <table className="w-full text-xs border-collapse">
                <tbody>
                  <tr className="border-t border-gray-200 dark:border-gray-700">
                    <td className="text-center py-1 border-r border-gray-200 dark:border-gray-700">
                      <div className="text-gray-500 text-[9px]">ES</div>
                      <div className="font-bold">{cpmTask.es}</div>
                    </td>
                    <td className="text-center py-1 border-r border-gray-200 dark:border-gray-700">
                      <div className="text-gray-500 text-[9px]">Duration</div>
                      <div className="font-bold">{cpmTask.duration}d</div>
                    </td>
                    <td className="text-center py-1">
                      <div className="text-gray-500 text-[9px]">EF</div>
                      <div className="font-bold">{cpmTask.ef}</div>
                    </td>
                  </tr>
                  <tr className="border-t border-gray-200 dark:border-gray-700">
                    <td className="text-center py-1 border-r border-gray-200 dark:border-gray-700">
                      <div className="text-gray-500 text-[9px]">LS</div>
                      <div className="font-bold">{cpmTask.ls}</div>
                    </td>
                    <td className="text-center py-1 border-r border-gray-200 dark:border-gray-700">
                      <div className="text-gray-500 text-[9px]">Float</div>
                      <div className="font-bold">{cpmTask.float}</div>
                    </td>
                    <td className="text-center py-1">
                      <div className="text-gray-500 text-[9px]">LF</div>
                      <div className="font-bold">{cpmTask.lf}</div>
                    </td>
                  </tr>
                </tbody>
              </table>
              
              {/* Status */}
              <div className="text-[10px] text-center italic text-gray-500 dark:text-gray-400 mt-1">
                {(() => {
                  const currentStatus = calculateTaskStatus(task, new Date());
                  return currentStatus === 'complete' ? 'Complete' :
                         currentStatus === 'active' ? 'Active' :
                         currentStatus === 'at-risk' ? 'At Risk' : 'Scheduled';
                })()}
              </div>
              
              {/* Risk icon */}
              {severity !== 'low' && (
                <div className="absolute top-1 right-1">
                  {type === 'schedule' ? (
                    <AlertTriangle className={`w-3 h-3 ${severity === 'high' ? 'text-red-500' : 'text-yellow-500'}`} />
                  ) : (
                    <AlertCircle className={`w-3 h-3 ${severity === 'high' ? 'text-red-500' : 'text-yellow-500'}`} />
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}