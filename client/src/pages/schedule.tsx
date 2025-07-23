import React, { useState, useMemo, useRef, useCallback } from "react";
import { useParams, Link } from "wouter";
import { useProjectData } from "@/hooks/use-project-data";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Navigation } from "@/components/navigation";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { NetworkDiagramCustom } from "@/components/network-diagram-custom";
import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, GitBranch } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { KeyMilestones } from "@/components/key-milestones";

// Define the types for our views and props
type ScheduleView = 'gantt' | 'cpm' | 'grid' | 'timeline';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
}

// ============================================================================
// Child View Components
// ============================================================================

// CPM Network Diagram View
const CmpView: React.FC<ViewProps> = ({ tasks }) => (
  <div>
    <NetworkDiagramCustom tasks={tasks} />
  </div>
);

// Advanced Gantt Chart View - Reference Implementation Pattern
const GanttView: React.FC<ViewProps> = ({ tasks, project }) => {
  // Dependency management state using reference pattern
  const [showDependencySettings, setShowDependencySettings] = useState(false);
  const [isDragMode, setIsDragMode] = useState(false);
  const [taskDependencies, setTaskDependencies] = useState<Record<number, string>>(
    tasks.reduce((acc, task) => ({ ...acc, [task.id]: task.dependencies || '' }), {})
  );
  
  // Reference implementation drag state
  const [dragState, setDragState] = useState<{
    type: 'new' | 'move_end';
    fromId: number;
    toId?: number;
  } | null>(null);
  const [ghostLine, setGhostLine] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [dragOverTask, setDragOverTask] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  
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
      case 'complete': return 'bg-green-500';
      case 'active': return 'bg-blue-500';
      case 'at-risk': return 'bg-red-500';
      case 'scheduled': return 'bg-gray-400';
      default: return 'bg-gray-300';
    }
  };

  // Reference implementation utility functions
  const getSVGCoordinates = useCallback((e: React.MouseEvent | MouseEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const svgPoint = svgRef.current.createSVGPoint();
    svgPoint.x = e.clientX;
    svgPoint.y = e.clientY;
    const screenCTM = svgRef.current.getScreenCTM();
    if (screenCTM) {
      return svgPoint.matrixTransform(screenCTM.inverse());
    }
    return { x: 0, y: 0 };
  }, []);

  // Handle connection point dragging (reference implementation)
  const handleConnectionDragStart = (fromId: number, side: 'left' | 'right', e: React.MouseEvent) => {
    if (!isDragMode) return;
    e.stopPropagation();
    setDragState({ type: 'new', fromId });
    
    // Calculate start position based on task position
    const taskIndex = tasks.findIndex(t => t.id === fromId);
    if (taskIndex === -1) return;
    
    const taskStart = new Date(tasks[taskIndex].startDate);
    const taskEnd = new Date(tasks[taskIndex].endDate);
    const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
    const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100);
    
    const startPos = {
      x1: left + width, // Right edge
      y1: (taskIndex * 80) + 40, // Center of task row
    };
    const mousePos = getSVGCoordinates(e);
    setGhostLine({ ...startPos, x2: mousePos.x, y2: mousePos.y });
  };

  // Handle arrow dragging from existing dependencies (reference implementation)
  const handleArrowDragStart = (fromId: number, toId: number, e: React.MouseEvent) => {
    if (!isDragMode) return;
    e.stopPropagation();
    setDragState({ type: 'move_end', fromId, toId });
    
    const fromTaskIndex = tasks.findIndex(t => t.id === fromId);
    if (fromTaskIndex === -1) return;
    
    const fromTask = tasks[fromTaskIndex];
    const fromTaskStart = new Date(fromTask.startDate);
    const fromTaskEnd = new Date(fromTask.endDate);
    const fromLeft = Math.max(0, ((fromTaskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
    const fromWidth = Math.min(100 - fromLeft, ((fromTaskEnd.getTime() - fromTaskStart.getTime()) / projectRange) * 100);
    
    const startPos = {
      x1: fromLeft + fromWidth,
      y1: (fromTaskIndex * 80) + 40,
    };
    const mousePos = getSVGCoordinates(e);
    setGhostLine({ ...startPos, x2: mousePos.x, y2: mousePos.y });
  };

  // Handle connection drop (reference implementation)
  const handleConnectionDrop = (toId: number, e: React.MouseEvent) => {
    if (!dragState) return;
    
    const { type, fromId, toId: originalToId } = dragState;
    
    // Prevent creating self-dependencies
    if (fromId === toId) {
      resetDragState();
      return;
    }

    // Get current dependencies
    const currentDeps = taskDependencies[toId] || '';
    const depList = currentDeps ? currentDeps.split(',').map(d => d.trim()).filter(d => d) : [];
    
    // Prevent creating duplicate dependencies
    if (depList.includes(fromId.toString())) {
      resetDragState();
      return;
    }

    if (type === 'new') {
      const newDeps = [...depList, fromId.toString()].join(',');
      setTaskDependencies(prev => ({ ...prev, [toId]: newDeps }));
      console.log(`Added dependency: Task ${fromId} -> Task ${toId}`);
    } else if (type === 'move_end' && originalToId) {
      // Remove old dependency and add new one
      const oldDeps = taskDependencies[originalToId] || '';
      const oldDepList = oldDeps.split(',').map(d => d.trim()).filter(d => d && d !== fromId.toString());
      setTaskDependencies(prev => ({ 
        ...prev, 
        [originalToId]: oldDepList.join(','),
        [toId]: [...depList, fromId.toString()].join(',')
      }));
      console.log(`Moved dependency: Task ${fromId} from ${originalToId} to ${toId}`);
    }
    
    resetDragState();
  };

  // Update ghost line position as mouse moves (reference implementation)
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragState) return;
    const mousePos = getSVGCoordinates(e);
    setGhostLine(prev => (prev ? { ...prev, x2: mousePos.x, y2: mousePos.y } : null));

    // Detect if hovering over a task
    const hoveredTaskIndex = Math.floor((mousePos.y - 40) / 80);
    if (hoveredTaskIndex >= 0 && hoveredTaskIndex < tasks.length) {
      const hoveredTask = tasks[hoveredTaskIndex];
      const taskStart = new Date(hoveredTask.startDate);
      const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
      const taskWidth = Math.min(100 - left, ((new Date(hoveredTask.endDate).getTime() - taskStart.getTime()) / projectRange) * 100);
      
      // Check if mouse is over the task bar area
      if (mousePos.x >= left && mousePos.x <= left + taskWidth) {
        setDragOverTask(hoveredTask.id);
      } else {
        setDragOverTask(null);
      }
    } else {
      setDragOverTask(null);
    }
  }, [dragState, getSVGCoordinates, tasks, projectStart, projectRange]);
  
  // Reset drag state (reference implementation)
  const resetDragState = () => {
    setDragState(null);
    setGhostLine(null);
    setDragOverTask(null);
  };

  // Attach and clean up global mouse listeners for dragging (reference implementation)
  React.useEffect(() => {
    if (dragState) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', resetDragState);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', resetDragState);
    };
  }, [dragState, handleMouseMove]);

  // Handle saving dependencies
  const saveDependencies = async () => {
    try {
      for (const [taskId, dependencies] of Object.entries(taskDependencies)) {
        const response = await fetch(`/api/tasks/${taskId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dependencies })
        });
        if (!response.ok) throw new Error('Failed to update dependencies');
      }
      // Refresh the page data
      window.location.reload();
    } catch (error) {
      console.error('Error saving dependencies:', error);
    }
  };

  return (
    <div className="space-y-4">
      {/* Dependency Settings Dialog */}
      <Dialog open={showDependencySettings} onOpenChange={setShowDependencySettings}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Dependency Settings</DialogTitle>
            <DialogDescription>
              Manage task dependencies. Dependencies define which tasks must be completed before others can start.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {tasks.map(task => (
              <div key={task.id} className="flex items-center space-x-4 p-3 border rounded">
                <div className="w-64">
                  <div className="font-medium">{task.name}</div>
                  <div className="text-sm text-muted-foreground">Task {task.id}</div>
                </div>
                <div className="flex-1">
                  <label className="text-sm font-medium">Depends on tasks:</label>
                  <input
                    type="text"
                    className="w-full mt-1 px-3 py-2 border rounded-md"
                    placeholder="Enter task IDs (e.g., 1,2,3)"
                    value={taskDependencies[task.id] || ''}
                    onChange={(e) => setTaskDependencies(prev => ({ 
                      ...prev, 
                      [task.id]: e.target.value 
                    }))}
                  />
                  <div className="text-xs text-muted-foreground mt-1">
                    Available tasks: {tasks.filter(t => t.id !== task.id).map(t => `${t.id} (${t.name})`).join(', ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setShowDependencySettings(false)}>
              Cancel
            </Button>
            <Button onClick={() => { saveDependencies(); setShowDependencySettings(false); }}>
              Save Dependencies
            </Button>
          </div>
          
          {/* Save Changes Button when dependencies are modified */}
          {JSON.stringify(taskDependencies) !== JSON.stringify(tasks.reduce((acc, task) => ({ ...acc, [task.id]: task.dependencies || '' }), {})) && (
            <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded">
              <div className="flex justify-between items-center">
                <span className="text-sm text-amber-700">You have unsaved dependency changes</span>
                <Button size="sm" onClick={saveDependencies}>Save Changes</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Gantt Header with Dependency Controls */}
      <div className="bg-gray-50 p-4 rounded-lg border">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-lg font-semibold mb-2">Gantt Chart</h3>
            <div className="text-sm text-muted-foreground">
              Project duration: {Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant={isDragMode ? "default" : "outline"}
              size="sm"
              onClick={() => setIsDragMode(!isDragMode)}
              className="flex items-center gap-2"
            >
              <GitBranch className="w-4 h-4" />
              {isDragMode ? "Exit Drag Mode" : "Add Dependencies"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDependencySettings(true)}
              className="flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              Dependency Settings
            </Button>
          </div>
        </div>
        {isDragMode && (
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-sm text-blue-700">
            {dragState 
              ? `Dragging from Task ${dragState.fromId} - hover over target task to drop`
              : "Dependency mode active: Drag from connection points (circles) or existing dependency arrows to create/modify dependencies"
            }
          </div>
        )}
      </div>

      {/* Gantt Chart */}
      <div className="border rounded-lg overflow-hidden">
        {/* Timeline Header */}
        <div className="bg-gray-100 border-b">
          <div className="flex">
            <div className="w-64 p-3 border-r bg-gray-50 font-medium">Task Name</div>
            <div className="flex-1 relative h-12">
              {monthHeaders.map((header, index) => (
                <div 
                  key={index}
                  className="absolute top-0 h-full flex items-center"
                  style={{ left: `${header.position}%` }}
                >
                  <div className="w-px h-full bg-gray-300"></div>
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
                  <div className="absolute -top-1 text-xs font-semibold text-red-600 whitespace-nowrap transform -translate-x-1/2">
                    Today
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Task Rows with Dependencies */}
        <div className="bg-white relative">
          {/* SVG Overlay for Dependency Lines - Reference Implementation */}
          <svg 
            ref={svgRef}
            className="absolute left-64 top-0 z-10" 
            style={{ 
              width: 'calc(100% - 256px)', 
              height: `${tasks.length * 80}px`,
              pointerEvents: isDragMode ? 'auto' : 'none'
            }}
          >            
            {/* Single arrowhead definition (reference implementation) */}
            <defs>
              <marker
                id="arrowhead"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7280" />
              </marker>
            </defs>

            {/* Render dependency lines (reference implementation) */}
            {tasks.map((task, taskIndex) => {
              const currentDeps = taskDependencies[task.id] || task.dependencies || '';
              if (!currentDeps || currentDeps.trim() === '') return null;
              
              const dependencyIds = currentDeps.split(',')
                .map(id => parseInt(id.trim()))
                .filter(id => !isNaN(id));
                
              return dependencyIds.map(depId => {
                const depTaskIndex = tasks.findIndex(t => t.id === depId);
                if (depTaskIndex === -1) return null;
                
                const depTask = tasks[depTaskIndex];
                
                // Calculate positions as percentages
                const fromTaskStart = new Date(depTask.startDate);
                const fromTaskEnd = new Date(depTask.endDate);
                const fromLeft = Math.max(0, ((fromTaskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
                const fromWidth = Math.min(100 - fromLeft, ((fromTaskEnd.getTime() - fromTaskStart.getTime()) / projectRange) * 100);
                
                const toTaskStart = new Date(task.startDate);
                const toLeft = Math.max(0, ((toTaskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
                
                const x1 = fromLeft + fromWidth;
                const y1 = (depTaskIndex * 80) + 40;
                const x2 = toLeft;
                const y2 = (taskIndex * 80) + 40;
                
                // Create curved path like reference implementation
                const pathData = `M ${x1} ${y1} C ${x1 + 10} ${y1} ${x2 - 10} ${y2} ${x2} ${y2}`;
                
                return (
                  <g key={`${depId}-${task.id}`} className="dependency-line">
                    {/* Invisible thicker path for easier clicking */}
                    <path d={pathData} stroke="transparent" strokeWidth="15" fill="none" />
                    {/* Visible dependency line */}
                    <path
                      d={pathData}
                      stroke="#6b7280"
                      strokeWidth="2"
                      strokeDasharray="5, 5"
                      fill="none"
                      markerEnd="url(#arrowhead)"
                    />
                    {/* Draggable handle at the arrowhead */}
                    {isDragMode && (
                      <circle
                        cx={x2}
                        cy={y2}
                        r="8"
                        fill="transparent"
                        className="cursor-move"
                        onMouseDown={(e) => handleArrowDragStart(depId, task.id, e)}
                      />
                    )}
                  </g>
                );
              });
            })}

            {/* Render the "ghost" line when dragging (reference implementation) */}
            {ghostLine && (
              <line
                x1={ghostLine.x1}
                y1={ghostLine.y1}
                x2={ghostLine.x2}
                y2={ghostLine.y2}
                stroke="#3b82f6"
                strokeWidth="2"
                strokeDasharray="5, 5"
                markerEnd="url(#arrowhead)"
                style={{ pointerEvents: 'none' }}
              />
            )}
          </svg>

          {tasks.map((task, index) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
            const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100);
            
            return (
              <div key={task.id} className={`flex border-b border-gray-200 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} relative group`} style={{ minHeight: '80px' }}>
                <div className="w-64 p-4 border-r border-gray-200 flex flex-col justify-center">
                  <div className="font-medium text-sm mb-1 leading-tight">{task.name}</div>
                  <div className="text-xs text-muted-foreground mb-1">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                  <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                    task.status === 'complete' ? 'bg-green-100 text-green-800' :
                    task.status === 'active' ? 'bg-blue-100 text-blue-800' :
                    task.status === 'at-risk' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {task.status}
                  </div>
                </div>
                
                <div className="flex-1 relative flex items-center" style={{ minHeight: '80px' }}>
                  <div 
                    className={`absolute h-6 rounded ${getTaskColor(task.status)} shadow-sm z-20 transition-all duration-200 ${
                      dragOverTask === task.id && dragState && dragState.fromId !== task.id ? 'ring-2 ring-green-400 opacity-100' : 'opacity-80'
                    }`}
                    style={{ left: `${left}%`, width: `${width}%` }}
                    onMouseUp={isDragMode ? (e) => handleConnectionDrop(task.id, e) : undefined}
                  >
                    <div 
                      className={`h-full rounded ${getTaskColor(task.status)}`}
                      style={{ width: `${task.progressPercent || 0}%` }}
                    />
                    
                    {/* Progress text */}
                    {width > 15 && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs text-white font-medium">
                          {task.progressPercent || 0}%
                        </span>
                      </div>
                    )}
                    
                    {/* Connection points (reference implementation style) */}
                    {isDragMode && (
                      <>
                        {/* Connection handle - Right side (start of dependency) */}
                        <div 
                          className="absolute top-1/2 -right-1 w-3 h-3 bg-blue-500 rounded-full border-2 border-white cursor-grab hover:bg-blue-600 transform -translate-y-1/2 z-30 opacity-0 group-hover:opacity-100 transition-opacity"
                          onMouseDown={(e) => handleConnectionDragStart(task.id, 'right', e)}
                        />
                        {/* Drop zone indicator */}
                        {dragOverTask === task.id && dragState && dragState.fromId !== task.id && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-xs text-white font-bold bg-green-600 px-1 rounded">DROP HERE</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Executive High-Level Timeline View - Major Milestones and Phases  
const TimelineView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics }) => {
  const [selectedPhase, setSelectedPhase] = useState<number | null>(null);
  const [showMilestoneDetails, setShowMilestoneDetails] = useState(false);
  
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const today = new Date();
  const projectRange = projectEnd.getTime() - projectStart.getTime();
  const todayPosition = ((today.getTime() - projectStart.getTime()) / projectRange) * 100;

  // Group tasks into major phases for high-level view
  const getProjectPhases = () => {
    const phases = [
      {
        name: "Project Planning & Permits",
        startDate: project.startDate,
        endDate: tasks.find(t => t.name.toLowerCase().includes('permit'))?.endDate || new Date(projectStart.getTime() + (projectRange * 0.15)),
        status: 'complete',
        color: 'bg-green-500',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('permit') || t.name.toLowerCase().includes('planning'))
      },
      {
        name: "Demolition & Site Prep",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.1)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.25)),
        status: 'complete',
        color: 'bg-blue-500',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('demo') || t.name.toLowerCase().includes('site'))
      },
      {
        name: "Structural & MEP Work",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.2)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.7)),
        status: 'active',
        color: 'bg-orange-500',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('structural') || t.name.toLowerCase().includes('mep') || t.name.toLowerCase().includes('electrical') || t.name.toLowerCase().includes('plumbing'))
      },
      {
        name: "Interior Finishes",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.6)),
        endDate: new Date(projectStart.getTime() + (projectRange * 0.95)),
        status: 'scheduled',
        color: 'bg-purple-500',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('interior') || t.name.toLowerCase().includes('finish') || t.name.toLowerCase().includes('paint'))
      },
      {
        name: "Final Inspections & Handover",
        startDate: new Date(projectStart.getTime() + (projectRange * 0.9)),
        endDate: project.endDate,
        status: 'scheduled',
        color: 'bg-gray-500',
        tasks: tasks.filter(t => t.name.toLowerCase().includes('final') || t.name.toLowerCase().includes('inspection') || t.name.toLowerCase().includes('handover'))
      }
    ];
    return phases;
  };

  // Get major milestones
  const getMajorMilestones = () => {
    return [
      {
        name: "Project Kickoff",
        date: project.startDate,
        type: "start",
        icon: "🚀",
        description: "Project initiation and planning phase begins"
      },
      {
        name: "Permits Approved",
        date: new Date(projectStart.getTime() + (projectRange * 0.15)),
        type: "milestone",
        icon: "📋",
        description: "All permits and approvals secured"
      },
      {
        name: "Construction Start",
        date: new Date(projectStart.getTime() + (projectRange * 0.25)),
        type: "milestone",
        icon: "🏗️",
        description: "Physical construction work begins"
      },
      {
        name: "Structure Complete",
        date: new Date(projectStart.getTime() + (projectRange * 0.6)),
        type: "milestone",
        icon: "🏢",
        description: "Structural and MEP work finished"
      },
      {
        name: "Project Completion",
        date: project.endDate,
        type: "end",
        icon: "🎉",
        description: "Final handover and project closure"
      }
    ];
  };

  const phases = getProjectPhases();
  const milestones = getMajorMilestones();

  // Calculate phase progress
  const getPhaseProgress = (phase: any) => {
    if (phase.tasks.length === 0) return 0;
    const totalProgress = phase.tasks.reduce((sum: number, task: any) => sum + (task.progressPercent || 0), 0);
    return Math.round(totalProgress / phase.tasks.length);
  };

  // Generate quarterly markers for executive view
  const generateQuarterlyMarkers = () => {
    const markers = [];
    const quarters = Math.ceil(projectRange / (1000 * 60 * 60 * 24 * 90)); // 90 days per quarter
    
    for (let i = 0; i <= quarters; i++) {
      const markerDate = new Date(projectStart);
      markerDate.setDate(markerDate.getDate() + (i * 90));
      const position = ((markerDate.getTime() - projectStart.getTime()) / projectRange) * 100;
      
      if (position >= 0 && position <= 100) {
        markers.push({
          position,
          label: `Q${i + 1} ${markerDate.getFullYear()}`,
          date: markerDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
        });
      }
    }
    return markers;
  };

  const quarterlyMarkers = generateQuarterlyMarkers();

  return (
    <div className="space-y-6">
      {/* Enhanced Executive Timeline Header */}
      <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 p-6 rounded-lg border shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-xl font-semibold text-gray-800">Executive Project Timeline</h3>
            <div className="text-sm text-muted-foreground">
              High-level view of major phases and milestones • Real-time performance tracking
            </div>
          </div>
          <div className="flex space-x-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowMilestoneDetails(!showMilestoneDetails)}
              className="border-purple-200 hover:border-purple-300"
            >
              <Calendar className="w-4 h-4 mr-1" />
              {showMilestoneDetails ? 'Hide' : 'Show'} Details
            </Button>
          </div>
        </div>
        
        {/* Enhanced Project Overview Stats */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-white p-3 rounded-lg border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Total Duration</div>
            <div className="text-lg font-semibold text-gray-800">{Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days</div>
          </div>
          <div className="bg-white p-3 rounded-lg border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Days Elapsed</div>
            <div className="text-lg font-semibold text-blue-600">{Math.ceil((today.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24))}</div>
          </div>
          <div className="bg-white p-3 rounded-lg border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Days Remaining</div>
            <div className="text-lg font-semibold text-orange-600">{Math.ceil((projectEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))}</div>
          </div>
          <div className="bg-white p-3 rounded-lg border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">Schedule Progress</div>
            <div className="text-lg font-semibold text-green-600">{Math.round(((today.getTime() - projectStart.getTime()) / projectRange) * 100)}%</div>
          </div>
          <div className="bg-white p-3 rounded-lg border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">SPI</div>
            <div className={`text-lg font-semibold ${earnedValueMetrics?.spi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
              {earnedValueMetrics?.spi?.toFixed(2) || '0.00'}
            </div>
          </div>
          <div className="bg-white p-3 rounded-lg border shadow-sm hover:shadow-md transition-shadow">
            <div className="text-xs font-medium text-muted-foreground">CPI</div>
            <div className={`text-lg font-semibold ${earnedValueMetrics?.cpi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
              {earnedValueMetrics?.cpi?.toFixed(2) || '0.00'}
            </div>
          </div>
        </div>
      </div>

      {/* Project Phases Timeline */}
      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="bg-gray-50 border-b p-3">
          <h4 className="font-medium">Project Phases Timeline</h4>
        </div>
        
        <div className="p-4">
          {/* Timeline Scale */}
          <div className="relative mb-8">
            <div className="h-12 bg-gray-100 rounded relative overflow-hidden">
              {quarterlyMarkers.map((marker, index) => (
                <div 
                  key={index}
                  className="absolute top-0 h-full flex items-center"
                  style={{ left: `${marker.position}%` }}
                >
                  <div className="w-px h-full bg-gray-400"></div>
                  <div className="absolute top-1 text-xs font-medium text-gray-700 whitespace-nowrap transform -translate-x-1/2 ml-0.5">
                    {marker.label}
                  </div>
                  <div className="absolute top-6 text-xs text-gray-500 whitespace-nowrap transform -translate-x-1/2 ml-0.5">
                    {marker.date}
                  </div>
                </div>
              ))}
              
              {/* Today marker */}
              {todayPosition >= 0 && todayPosition <= 100 && (
                <div 
                  className="absolute top-0 h-full w-1 bg-red-500 z-10 rounded"
                  style={{ left: `${todayPosition}%` }}
                >
                  <div className="absolute -top-8 text-xs font-bold text-red-600 whitespace-nowrap transform -translate-x-1/2 bg-white px-2 py-1 rounded shadow border">
                    TODAY
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Enhanced Major Project Phases */}
          <div className="space-y-6">
            {phases.map((phase, index) => {
              const phaseStart = new Date(phase.startDate);
              const phaseEnd = new Date(phase.endDate);
              const left = Math.max(0, ((phaseStart.getTime() - projectStart.getTime()) / projectRange) * 100);
              const width = Math.min(100 - left, ((phaseEnd.getTime() - phaseStart.getTime()) / projectRange) * 100);
              const progress = getPhaseProgress(phase);
              const isSelected = selectedPhase === index;
              const phaseRisk = progress < 50 && phase.status === 'active' ? 'high' : 
                               progress < 80 && phase.status === 'active' ? 'medium' : 'low';
              
              return (
                <div key={index} className="relative">
                  <div 
                    className={`flex items-center space-x-4 mb-2 p-3 rounded-lg transition-all duration-200 cursor-pointer hover:bg-gray-50 ${
                      isSelected ? 'bg-blue-50 border-2 border-blue-200' : 'border border-transparent'
                    }`}
                    onClick={() => setSelectedPhase(isSelected ? null : index)}
                  >
                    <div className="w-80">
                      <div className="flex items-center space-x-2">
                        <div className="font-semibold text-sm">{phase.name}</div>
                        {phaseRisk === 'high' && (
                          <AlertCircle className="w-4 h-4 text-red-500" />
                        )}
                        {phaseRisk === 'medium' && (
                          <Clock className="w-4 h-4 text-yellow-500" />
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(phase.startDate)} - {formatDate(phase.endDate)}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center space-x-2">
                        <span>{phase.tasks.length} tasks</span>
                        <span>•</span>
                        <span>{progress}% complete</span>
                        <span>•</span>
                        <span className={`font-medium ${
                          phaseRisk === 'high' ? 'text-red-600' : 
                          phaseRisk === 'medium' ? 'text-yellow-600' : 'text-green-600'
                        }`}>
                          {phaseRisk} risk
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex-1 relative h-14 bg-gray-100 rounded-lg border hover:shadow-sm transition-shadow">
                      <div 
                        className={`absolute h-full rounded-lg ${phase.color} opacity-30 border transition-all duration-200 hover:opacity-40`}
                        style={{ left: `${left}%`, width: `${width}%` }}
                      />
                      <div 
                        className={`absolute h-full rounded-lg ${phase.color} shadow-md transition-all duration-200`}
                        style={{ left: `${left}%`, width: `${width * (progress / 100)}%` }}
                      />
                      
                      {/* Enhanced phase label */}
                      {width > 15 && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-xs font-bold text-white drop-shadow-sm">
                            {progress}%
                          </span>
                        </div>
                      )}
                      
                      {/* Risk indicator overlay */}
                      {phaseRisk === 'high' && (
                        <div className="absolute top-1 right-1">
                          <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                        </div>
                      )}
                    </div>
                    
                    <div className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      phase.status === 'complete' ? 'bg-green-100 text-green-800 border-green-200' :
                      phase.status === 'active' ? 'bg-blue-100 text-blue-800 border-blue-200' :
                      'bg-gray-100 text-gray-800 border-gray-200'
                    }`}>
                      {phase.status.toUpperCase()}
                    </div>
                  </div>
                  
                  {/* Expandable Phase Details */}
                  {isSelected && (
                    <div className="mt-4 ml-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                      <h5 className="font-semibold text-sm mb-3">Phase Details</h5>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <div className="text-xs font-medium text-muted-foreground">Tasks Breakdown</div>
                          <div className="text-sm">
                            Completed: {phase.tasks.filter(t => t.status === 'complete').length}<br/>
                            Active: {phase.tasks.filter(t => t.status === 'active').length}<br/>
                            Pending: {phase.tasks.filter(t => t.status === 'scheduled').length}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-muted-foreground">Budget Status</div>
                          <div className="text-sm">
                            Estimated: {formatCurrency(phase.tasks.reduce((sum, t) => sum + (parseFloat(t.estimatedCost?.toString() || '0') || 0), 0))}<br/>
                            Actual: {formatCurrency(phase.tasks.reduce((sum, t) => sum + (parseFloat(t.actualCost?.toString() || '0') || 0), 0))}<br/>
                            Variance: {((phase.tasks.reduce((sum, t) => sum + (parseFloat(t.actualCost?.toString() || '0') || 0), 0) / 
                                       Math.max(1, phase.tasks.reduce((sum, t) => sum + (parseFloat(t.estimatedCost?.toString() || '0') || 0), 0)) - 1) * 100).toFixed(1)}%
                          </div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-muted-foreground">Critical Tasks</div>
                          <div className="text-sm max-h-16 overflow-y-auto">
                            {phase.tasks.filter(t => t.status === 'active').slice(0, 3).map(task => (
                              <div key={task.id} className="truncate">{task.name}</div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Enhanced Key Project Milestones */}
      <div className="bg-white border rounded-lg overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-gray-50 to-gray-100 border-b p-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-gray-800">Key Project Milestones</h4>
              <p className="text-sm text-muted-foreground mt-1">Track major project phases and completion milestones</p>
            </div>
            <div className="text-xs text-muted-foreground">
              {milestones.filter(m => new Date(m.date) < today).length} of {milestones.length} completed
            </div>
          </div>
        </div>
        
        <div className="p-6">
          {showMilestoneDetails ? (
            <div className="space-y-6">
              {/* Detailed milestone timeline */}
              <div className="relative">
                {milestones.map((milestone, index) => {
                  const milestoneDate = new Date(milestone.date);
                  const position = ((milestoneDate.getTime() - projectStart.getTime()) / projectRange) * 100;
                  const isCompleted = milestoneDate < today;
                  const isCurrent = Math.abs(milestoneDate.getTime() - today.getTime()) < (7 * 24 * 60 * 60 * 1000); // Within 7 days
                  
                  return (
                    <div key={index} className="flex items-center space-x-4 py-4 border-b last:border-b-0">
                      <div className="flex-shrink-0">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg ${
                          isCompleted ? 'bg-green-100 border-2 border-green-300' :
                          isCurrent ? 'bg-blue-100 border-2 border-blue-300 animate-pulse' :
                          'bg-gray-100 border-2 border-gray-300'
                        }`}>
                          {milestone.icon}
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h5 className="font-semibold text-sm">{milestone.name}</h5>
                          <div className={`px-2 py-1 rounded text-xs font-medium ${
                            isCompleted ? 'bg-green-100 text-green-800' :
                            isCurrent ? 'bg-blue-100 text-blue-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {isCompleted ? 'Completed' : isCurrent ? 'Current' : 'Upcoming'}
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{milestone.description}</p>
                        <div className="text-xs text-muted-foreground mt-2">
                          Target: {formatDate(milestone.date)}
                          {isCompleted && (
                            <span className="ml-2 text-green-600">✓ On schedule</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <KeyMilestones 
              tasks={tasks} 
              project={project}
            />
          )}
        </div>
      </div>
      
      {/* Performance Summary Card */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border rounded-lg p-6 shadow-sm">
        <h4 className="font-semibold text-gray-800 mb-4">Timeline Performance Summary</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center">
            <div className={`text-3xl font-bold ${earnedValueMetrics?.spi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
              {earnedValueMetrics?.spi >= 1 ? '🟢' : '🔴'}
            </div>
            <div className="text-sm font-medium mt-2">Schedule Performance</div>
            <div className="text-xs text-muted-foreground">
              SPI: {earnedValueMetrics?.spi?.toFixed(2) || '0.00'} - 
              {earnedValueMetrics?.spi >= 1 ? ' Ahead/On Track' : ' Behind Schedule'}
            </div>
          </div>
          <div className="text-center">
            <div className={`text-3xl font-bold ${earnedValueMetrics?.cpi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
              {earnedValueMetrics?.cpi >= 1 ? '💰' : '⚠️'}
            </div>
            <div className="text-sm font-medium mt-2">Cost Performance</div>
            <div className="text-xs text-muted-foreground">
              CPI: {earnedValueMetrics?.cpi?.toFixed(2) || '0.00'} - 
              {earnedValueMetrics?.cpi >= 1 ? ' Under/On Budget' : ' Over Budget'}
            </div>
          </div>
          <div className="text-center">
            <div className="text-3xl font-bold text-blue-600">📊</div>
            <div className="text-sm font-medium mt-2">Overall Health</div>
            <div className="text-xs text-muted-foreground">
              {((earnedValueMetrics?.spi || 0) + (earnedValueMetrics?.cpi || 0)) / 2 >= 1 ? 
                'Good - Project on track' : 
                'Attention needed - Review required'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Enhanced Editable Grid View (Spreadsheet-like)
const GridView: React.FC<ViewProps> = ({ tasks, project }) => {
  // Core editing state
  const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValues, setEditValues] = useState<{[key: string]: any}>({});
  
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
    'name', 'startDate', 'endDate', 'duration', 'progressPercent', 'status', 'estimatedCost', 'actualCost'
  ]));

  // Hooks
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Available columns configuration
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

  // Enhanced task calculations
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
    const completedTasks = filteredTasks.filter(t => t.status === 'complete').length;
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
      const updatePromises = Array.from(selectedTasks).map(taskId =>
        fetch(`/api/projects/${project.id}/tasks/${taskId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus })
        })
      );
      
      await Promise.all(updatePromises);
      
      // Invalidate queries to refresh data
      await queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/projects', project.id, 'dashboard'] });
      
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
      const updatePromises = Array.from(selectedTasks).map(taskId => {
        const task = enhancedTasks.find(t => t.id === taskId);
        if (!task) return Promise.resolve();
        
        const newStartDate = new Date(task.startDate);
        const newEndDate = new Date(task.endDate);
        newStartDate.setDate(newStartDate.getDate() + daysDelta);
        newEndDate.setDate(newEndDate.getDate() + daysDelta);
        
        return fetch(`/api/projects/${project.id}/tasks/${taskId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            startDate: newStartDate.toISOString(),
            endDate: newEndDate.toISOString()
          })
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
        setFilters({ riskLevel: 'high' });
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
    setEditingCell({ taskId, field });
    setEditValues({ [`${taskId}-${field}`]: currentValue });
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
    return new Date(dateString).toISOString().split('T')[0];
  };

  const renderEditableCell = (task: any, field: string, value: any) => {
    const isEditing = editingCell?.taskId === task.id && editingCell?.field === field;
    const key = `${task.id}-${field}`;

    if (isEditing) {
      if (field === 'status') {
        return (
          <select
            className="w-full px-2 py-1 border rounded text-sm"
            value={editValues[key] || value}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          >
            <option value="scheduled">Scheduled</option>
            <option value="active">Active</option>
            <option value="at-risk">At Risk</option>
            <option value="complete">Complete</option>
          </select>
        );
      } else if (field === 'startDate' || field === 'endDate') {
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
            className="w-full px-2 py-1 border rounded text-sm"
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
            className="w-full px-2 py-1 border rounded text-sm"
            value={editValues[key] || value || 0}
            onChange={(e) => setEditValues({ ...editValues, [key]: e.target.value })}
            onBlur={() => handleCellSave(task.id, field)}
            onKeyDown={(e) => handleKeyPress(e, task.id, field)}
            autoFocus
          />
        );
      } else {
        return (
          <input
            type="text"
            className="w-full px-2 py-1 border rounded text-sm"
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
      if (task.riskLevel === 'high') return 'bg-red-50 hover:bg-red-100';
      if (task.riskLevel === 'medium') return 'bg-yellow-50 hover:bg-yellow-100';
      if (task.status === 'complete') return 'bg-green-50 hover:bg-green-100';
      if (task.daysRemaining < 0) return 'bg-red-100 hover:bg-red-150';
      return 'hover:bg-gray-50';
    };

    // Enhanced display with conditional formatting
    const cellContent = (() => {
      if (field === 'startDate' || field === 'endDate') {
        const isOverdue = field === 'endDate' && task.daysRemaining < 0;
        return (
          <span className={isOverdue ? 'text-red-600 font-semibold' : ''}>
            {formatDate(value)}
          </span>
        );
      } else if (field === 'progressPercent') {
        const progressColor = task.scheduleVariance < -15 ? 'bg-red-500' : 
                             task.scheduleVariance > 10 ? 'bg-green-500' : 'bg-blue-500';
        return (
          <div className="flex items-center space-x-2">
            <div className="w-20 h-3 bg-slate-200 rounded">
              <div 
                className={`h-full rounded ${progressColor}`}
                style={{ width: `${Math.min(100, value || 0)}%` }}
              />
            </div>
            <span className="text-xs font-medium">{value || 0}%</span>
          </div>
        );
      } else if (field === 'status') {
        return (
          <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${
            value === 'complete' ? 'bg-green-100 text-green-800 border-green-200' :
            value === 'active' ? 'bg-blue-100 text-blue-800 border-blue-200' :
            value === 'at-risk' ? 'bg-red-100 text-red-800 border-red-200' :
            'bg-gray-100 text-gray-800 border-gray-200'
          }`}>
            {value}
          </span>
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
                        value < 3 ? 'text-yellow-600 font-semibold' : 'text-gray-700';
        return <span className={dayColor}>{value}</span>;
      } else if (field === 'budgetVariance') {
        const varianceColor = value > 20 ? 'text-red-600 font-bold' :
                             value > 0 ? 'text-yellow-600' :
                             value < -10 ? 'text-green-600' : 'text-gray-700';
        return <span className={varianceColor}>{value.toFixed(1)}%</span>;
      } else if (field === 'scheduleVariance') {
        const scheduleColor = value < -15 ? 'text-red-600 font-bold' :
                             value < -5 ? 'text-yellow-600' :
                             value > 10 ? 'text-green-600' : 'text-gray-700';
        return <span className={scheduleColor}>{value.toFixed(1)} days</span>;
      } else if (field === 'riskLevel') {
        return (
          <span className={`inline-block px-2 py-1 rounded text-xs font-medium border ${
            value === 'high' ? 'bg-red-100 text-red-800 border-red-200' :
            value === 'medium' ? 'bg-yellow-100 text-yellow-800 border-yellow-200' :
            'bg-green-100 text-green-800 border-green-200'
          }`}>
            {value}
          </span>
        );
      } else {
        return value || '';
      }
    })();

    return (
      <div
        className="px-3 py-2 cursor-pointer rounded min-h-[36px] flex items-center transition-colors duration-150"
        onClick={() => handleCellClick(task.id, field, value)}
      >
        {cellContent}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Enhanced Header with Controls */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-6 rounded-lg border">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-xl font-semibold mb-2">Advanced Task Grid</h3>
            <p className="text-sm text-muted-foreground">
              Full-featured project management with filtering, bulk operations, and real-time analytics
            </p>
          </div>
          <div className="flex space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={exportToCSV}
              className="flex items-center space-x-1"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </Button>
            <div className="relative">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowColumnSettings(!showColumnSettings)}
                className="flex items-center space-x-1"
              >
                <Settings className="w-4 h-4" />
                <span>Columns</span>
              </Button>
              
              {showColumnSettings && (
                <div className="absolute right-0 top-10 z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4 w-64">
                  <h4 className="font-semibold mb-3 text-sm">Visible Columns</h4>
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {allColumns.map(column => (
                      <label key={column.key} className="flex items-center space-x-2 text-sm">
                        <input
                          type="checkbox"
                          checked={visibleColumns.has(column.key)}
                          onChange={() => toggleColumnVisibility(column.key)}
                          className="rounded"
                        />
                        <span>{column.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-3 pt-3 border-t">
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
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-4">
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Total Tasks</div>
            <div className="text-lg font-bold text-blue-600">{analytics.totalTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Completed</div>
            <div className="text-lg font-bold text-green-600">{analytics.completedTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">At Risk</div>
            <div className="text-lg font-bold text-red-600">{analytics.atRiskTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Overdue</div>
            <div className="text-lg font-bold text-red-800">{analytics.overdueTasks}</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Est. Budget</div>
            <div className="text-lg font-bold text-gray-700">{formatCurrency(analytics.totalEstimated)}</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Actual Cost</div>
            <div className="text-lg font-bold text-gray-900">{formatCurrency(analytics.totalActual)}</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Avg Progress</div>
            <div className="text-lg font-bold text-blue-700">{analytics.avgProgress.toFixed(0)}%</div>
          </div>
          <div className="bg-white p-3 rounded border shadow-sm">
            <div className="text-xs font-medium text-muted-foreground">Budget Var</div>
            <div className={`text-lg font-bold ${analytics.budgetVariance > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {analytics.budgetVariance.toFixed(1)}%
            </div>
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
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search tasks..."
                className="w-full pl-10 pr-4 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
              className="px-3 py-2 border rounded text-sm w-36"
              value={dateRangeFilter.start}
              onChange={(e) => setDateRangeFilter({...dateRangeFilter, start: e.target.value})}
            />
            <input
              type="date"
              placeholder="End date"
              className="px-3 py-2 border rounded text-sm w-36"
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
          >
            Clear All
          </Button>
        </div>
      </div>

      {/* Enhanced Bulk Actions Panel */}
      {selectedTasks.size > 0 && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <CheckSquare className="w-4 h-4 text-blue-600" />
                <span className="text-sm font-medium text-blue-800">
                  {selectedTasks.size} task{selectedTasks.size !== 1 ? 's' : ''} selected
                </span>
              </div>
              <div className="flex space-x-2">
                <Button 
                  size="sm" 
                  onClick={() => bulkUpdateStatus('complete')}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckSquare className="w-3 h-3" />}
                  <span>Complete</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkUpdateStatus('active')}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Users className="w-3 h-3" />}
                  <span>Active</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(7)}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
                >
                  {bulkOperationLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Calendar className="w-3 h-3" />}
                  <span>+7 Days</span>
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={() => bulkAdjustDates(-7)}
                  disabled={bulkOperationLoading}
                  className="flex items-center space-x-1"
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
      <div className="bg-white border rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1000px]">
            <thead className="bg-gradient-to-r from-gray-50 to-gray-100 border-b-2 border-gray-200">
              <tr>
                <th className="w-12 p-3 sticky left-0 bg-gradient-to-r from-gray-50 to-gray-100 z-10">
                  <button 
                    onClick={handleSelectAll}
                    className="p-1 rounded hover:bg-gray-200 transition-colors"
                  >
                    {selectAll ? <CheckSquare className="w-4 h-4 text-blue-600" /> : <Square className="w-4 h-4" />}
                  </button>
                </th>
                {allColumns.filter(col => visibleColumns.has(col.key)).map((column, index) => (
                  <th
                    key={column.key}
                    className={`text-left p-3 font-semibold border-r cursor-pointer hover:bg-gray-200 transition-colors ${
                      index === 0 ? 'sticky left-12 bg-gradient-to-r from-gray-50 to-gray-100 z-10' : ''
                    }`}
                    onClick={() => handleSort(column.key)}
                  >
                    <div className="flex items-center space-x-1">
                      <span className="text-gray-700">{column.label}</span>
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
                    <tr className="bg-gray-100 border-b">
                      <td colSpan={allColumns.filter(col => visibleColumns.has(col.key)).length + 1} className="p-3 font-semibold text-gray-700">
                        {groupName} ({groupTasks.length} tasks)
                      </td>
                    </tr>
                  )}
                  {groupTasks.map((task: any, index: number) => {
                    const rowColor = task.riskLevel === 'high' ? 'bg-red-50 hover:bg-red-100 border-l-4 border-red-400' :
                                   task.riskLevel === 'medium' ? 'bg-yellow-50 hover:bg-yellow-100 border-l-4 border-yellow-400' :
                                   task.status === 'complete' ? 'bg-green-50 hover:bg-green-100 border-l-4 border-green-400' :
                                   task.daysRemaining < 0 ? 'bg-red-100 hover:bg-red-150 border-l-4 border-red-500' :
                                   'hover:bg-gray-50 border-l-4 border-transparent';
                    
                    return (
                      <tr 
                        key={task.id} 
                        className={`border-b transition-all duration-200 ${rowColor} group ${
                          selectedTasks.has(task.id) ? 'ring-2 ring-blue-200 bg-blue-50' : ''
                        }`}
                      >
                        <td className="p-3 sticky left-0 bg-inherit z-10">
                          <button 
                            onClick={() => handleTaskSelection(task.id)}
                            className="p-1 rounded hover:bg-gray-200 transition-colors"
                          >
                            {selectedTasks.has(task.id) ? 
                              <CheckSquare className="w-4 h-4 text-blue-600" /> : 
                              <Square className="w-4 h-4 group-hover:text-blue-600" />
                            }
                          </button>
                        </td>
                        {allColumns.filter(col => visibleColumns.has(col.key)).map((column, index) => (
                          <td 
                            key={column.key} 
                            className={`border-r p-3 ${
                              index === 0 ? 'sticky left-12 bg-inherit z-10' : ''
                            } ${editingCell?.taskId === task.id && editingCell?.field === column.key ? 'ring-2 ring-blue-300' : ''}`}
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
          <div className="p-8 text-center text-gray-500">
            <p>No tasks match your current filters.</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="mt-2"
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
      <div className="bg-gray-50 p-4 rounded-lg border">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-muted-foreground">
          <div>
            <p className="font-semibold mb-1">Editing:</p>
            <p>Click any cell to edit inline. Press Enter to save, Escape to cancel.</p>
          </div>
          <div>
            <p className="font-semibold mb-1">Selection:</p>
            <p>Use checkboxes to select multiple tasks for bulk operations.</p>
          </div>
          <div>
            <p className="font-semibold mb-1">Filtering:</p>
            <p>Use search, date ranges, and grouping to focus on specific tasks.</p>
          </div>
        </div>
      </div>
      
      {/* Enhanced Status Bar */}
      <div className="bg-gray-50 border rounded-lg p-3">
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
// Main Schedule Page Component
// ============================================================================

export default function Schedule() {
  const params = useParams();
  const projectId = params.id ? parseInt(params.id) : 1;
  const [selectedProjectId, setSelectedProjectId] = useState<number>(projectId);
  const [showAIDialog, setShowAIDialog] = useState(false);

  // Fetch all projects for the dropdown
  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch project data for the selected project
  const { project, tasks, earnedValueMetrics, isLoading, error } = useProjectData(selectedProjectId);
  const [activeView, setActiveView] = useState<ScheduleView>('timeline');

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
    const activeTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
    const parallelActivities = activeTasks.length;

    // Risk Score - based on schedule performance
    const behindScheduleTasks = tasks.filter(t => t.status === 'at-risk').length;
    const riskScore = Math.min(10, (behindScheduleTasks / Math.max(tasks.length, 1)) * 10);

    return { criticalPathLength, totalFloat, parallelActivities, riskScore };
  }, [tasks]);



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
        <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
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
            <div className="flex items-center space-x-4">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="schedule" projectId={selectedProjectId} />
            </div>
            
            {/* Project Selector */}
            <div className="flex items-center space-x-4">
              <Button
                onClick={() => setShowAIDialog(true)}
                className="bg-blue-900 hover:bg-blue-800 text-white shadow-lg px-4 py-2"
              >
                <Bot className="h-4 w-4 mr-2" />
                AI Analysis
              </Button>
              <Select value={selectedProjectId.toString()} onValueChange={(value) => setSelectedProjectId(parseInt(value))}>
                <SelectTrigger className="w-64">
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
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        <div className="space-y-8">
          {/* Page Header */}
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-card-foreground">{project.name}: Schedule Analysis</h1>
            <p className="mt-2 text-lg text-muted-foreground">A unified view of the project timeline, tasks, and dependencies.</p>
            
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

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Critical Path Length</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.criticalPathLength} days</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Total Float</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.totalFloat} days</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Parallel Activities</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.parallelActivities}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">Risk Score</p>
                <p className="mt-1 text-3xl font-semibold text-card-foreground">{scheduleMetrics.riskScore.toFixed(1)}/10</p>
              </CardContent>
            </Card>
          </div>

          {/* View Switcher and Content */}
          <Card>
            <div className="px-6 border-b">
              <nav className="-mb-px flex space-x-6">
                {(['gantt', 'cpm', 'grid', 'timeline'] as ScheduleView[]).map((view) => (
                  <button
                    key={view}
                    onClick={() => setActiveView(view)}
                    className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${
                      activeView === view
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-muted-foreground hover:text-card-foreground hover:border-border'
                    }`}
                  >
                    {view === 'cpm' ? 'Network Diagram' : view}
                  </button>
                ))}
              </nav>
            </div>
            
            <CardContent className="p-6">
              {activeView === 'timeline' && <TimelineView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'grid' && <GridView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'gantt' && <GanttView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
              {activeView === 'cpm' && <CmpView tasks={tasks} project={project} earnedValueMetrics={earnedValueMetrics} />}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="Schedule Analysis"
        analysisButtonText="Schedule Analysis"
        runAIValidation={runScheduleAnalysis}
        runCompleteApplicationAnalysis={runCompleteAppAnalysis}
        showChatButton={false}
      />
    </div>
  );
}