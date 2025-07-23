import React, { useState, useMemo } from "react";
import { useParams } from "wouter";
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
import { ArrowLeft, Bot, Calendar, Clock, DollarSign } from "lucide-react";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Link } from "wouter";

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

// Advanced Gantt Chart View - Fixed Implementation
const GanttView: React.FC<ViewProps> = ({ tasks, project }) => {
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

  return (
    <div className="space-y-4">
      {/* Gantt Header */}
      <div className="bg-gray-50 p-4 rounded-lg border">
        <h3 className="text-lg font-semibold mb-2">Gantt Chart</h3>
        <div className="text-sm text-muted-foreground">
          Project duration: {Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days
        </div>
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

        {/* Task Rows */}
        <div className="bg-white">
          {tasks.map((task, index) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
            const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100);
            
            return (
              <div key={task.id} className={`flex border-b ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                <div className="w-64 p-3 border-r">
                  <div className="font-medium text-sm truncate">{task.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                  <div className={`inline-block px-2 py-1 rounded text-xs font-medium mt-1 ${
                    task.status === 'complete' ? 'bg-green-100 text-green-800' :
                    task.status === 'active' ? 'bg-blue-100 text-blue-800' :
                    task.status === 'at-risk' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {task.status}
                  </div>
                </div>
                
                <div className="flex-1 relative h-16 flex items-center">
                  <div 
                    className={`absolute h-6 rounded ${getTaskColor(task.status)} opacity-80 shadow-sm`}
                    style={{ left: `${left}%`, width: `${width}%` }}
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

// Enhanced Professional Timeline View with Date Controls
const TimelineView: React.FC<ViewProps> = ({ tasks, project }) => {
  const [timelineStart, setTimelineStart] = useState(new Date(project.startDate));
  const [timelineEnd, setTimelineEnd] = useState(new Date(project.endDate));
  const [zoomLevel, setZoomLevel] = useState(1);
  
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const today = new Date();
  
  // Use timeline range instead of project range for better control
  const timelineRange = timelineEnd.getTime() - timelineStart.getTime();
  const todayPosition = ((today.getTime() - timelineStart.getTime()) / timelineRange) * 100;

  // Zoom controls
  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev * 1.5, 4));
    const center = timelineStart.getTime() + timelineRange / 2;
    const newRange = timelineRange / 1.5;
    setTimelineStart(new Date(center - newRange / 2));
    setTimelineEnd(new Date(center + newRange / 2));
  };

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev / 1.5, 0.5));
    const center = timelineStart.getTime() + timelineRange / 2;
    const newRange = timelineRange * 1.5;
    const newStart = Math.max(projectStart.getTime(), center - newRange / 2);
    const newEnd = Math.min(projectEnd.getTime(), center + newRange / 2);
    setTimelineStart(new Date(newStart));
    setTimelineEnd(new Date(newEnd));
  };

  const resetTimelineView = () => {
    setTimelineStart(new Date(project.startDate));
    setTimelineEnd(new Date(project.endDate));
    setZoomLevel(1);
  };

  const goToToday = () => {
    const todayTime = today.getTime();
    const windowSize = timelineRange;
    const newStart = Math.max(projectStart.getTime(), todayTime - windowSize / 2);
    const newEnd = Math.min(projectEnd.getTime(), todayTime + windowSize / 2);
    setTimelineStart(new Date(newStart));
    setTimelineEnd(new Date(newEnd));
  };
  
  // Generate adaptive timeline scale markers based on zoom level
  const generateTimelineMarkers = () => {
    const markers = [];
    const timelineDays = timelineRange / (1000 * 60 * 60 * 24);
    
    // Determine marker interval based on timeline range
    let intervalType = 'month';
    let intervalCount = 1;
    
    if (timelineDays <= 30) {
      intervalType = 'week';
      intervalCount = 1;
    } else if (timelineDays <= 90) {
      intervalType = 'month';
      intervalCount = 1;
    } else if (timelineDays <= 365) {
      intervalType = 'month';
      intervalCount = 2;
    } else {
      intervalType = 'month';
      intervalCount = 3;
    }
    
    let markerDate = new Date(timelineStart);
    let iteration = 0;
    
    while (markerDate <= timelineEnd && iteration < 50) { // Safety limit
      const position = ((markerDate.getTime() - timelineStart.getTime()) / timelineRange) * 100;
      
      if (position >= 0 && position <= 100) {
        markers.push({
          position,
          label: intervalType === 'week' 
            ? markerDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            : markerDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
          isToday: Math.abs(markerDate.getTime() - today.getTime()) < (1000 * 60 * 60 * 24 * 7)
        });
      }
      
      // Advance marker date
      if (intervalType === 'week') {
        markerDate.setDate(markerDate.getDate() + 7);
      } else {
        markerDate.setMonth(markerDate.getMonth() + intervalCount);
      }
      iteration++;
    }
    
    return markers;
  };

  const timelineMarkers = generateTimelineMarkers();

  const getTaskColor = (status: string) => {
    switch (status) {
      case 'complete': return 'bg-green-500';
      case 'active': return 'bg-blue-500';
      case 'at-risk': return 'bg-red-500';
      case 'scheduled': return 'bg-gray-400';
      default: return 'bg-gray-300';
    }
  };

  return (
    <div className="space-y-6">
      {/* Timeline Header with Controls */}
      <div className="bg-gray-50 p-4 rounded-lg border">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="text-lg font-semibold mb-2">Interactive Project Timeline</h3>
            <div className="text-sm text-muted-foreground">
              Viewing: {formatDate(timelineStart)} to {formatDate(timelineEnd)} 
              ({Math.ceil(timelineRange / (1000 * 60 * 60 * 24))} days)
            </div>
          </div>
          
          {/* Timeline Controls */}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleZoomIn} disabled={zoomLevel >= 4}>
              Zoom In
            </Button>
            <Button variant="outline" size="sm" onClick={handleZoomOut} disabled={zoomLevel <= 0.5}>
              Zoom Out
            </Button>
            <Button variant="outline" size="sm" onClick={goToToday}>
              Go to Today
            </Button>
            <Button variant="outline" size="sm" onClick={resetTimelineView}>
              Reset View
            </Button>
          </div>
        </div>
        
        {/* Date Range Inputs */}
        <div className="flex gap-4 items-center text-sm">
          <div className="flex items-center gap-2">
            <label className="font-medium">Start:</label>
            <input
              type="date"
              value={timelineStart.toISOString().split('T')[0]}
              min={projectStart.toISOString().split('T')[0]}
              max={projectEnd.toISOString().split('T')[0]}
              onChange={(e) => setTimelineStart(new Date(e.target.value))}
              className="border rounded px-2 py-1"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="font-medium">End:</label>
            <input
              type="date"
              value={timelineEnd.toISOString().split('T')[0]}
              min={projectStart.toISOString().split('T')[0]}
              max={projectEnd.toISOString().split('T')[0]}
              onChange={(e) => setTimelineEnd(new Date(e.target.value))}
              className="border rounded px-2 py-1"
            />
          </div>
          <div className="text-muted-foreground">
            Zoom: {(zoomLevel * 100).toFixed(0)}%
          </div>
        </div>
      </div>

      {/* Timeline Scale */}
      <div className="relative">
        <div className="h-8 bg-gray-100 rounded relative overflow-hidden">
          {timelineMarkers.map((marker, index) => (
            <div 
              key={index}
              className="absolute top-0 h-full flex items-center"
              style={{ left: `${marker.position}%` }}
            >
              <div className="w-px h-full bg-gray-300"></div>
              <div className="absolute top-1 text-xs text-gray-600 whitespace-nowrap transform -translate-x-1/2 ml-0.5">
                {marker.label}
              </div>
            </div>
          ))}
          
          {/* Today marker */}
          {todayPosition >= 0 && todayPosition <= 100 && (
            <div 
              className="absolute top-0 h-full w-0.5 bg-red-500 z-10"
              style={{ left: `${todayPosition}%` }}
            >
              <div className="absolute -top-6 text-xs font-semibold text-red-600 whitespace-nowrap transform -translate-x-1/2">
                Today
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Task Rows */}
      <div className="space-y-3">
        {tasks.map(task => {
          const taskStart = new Date(task.startDate);
          const taskEnd = new Date(task.endDate);
          const left = Math.max(0, ((taskStart.getTime() - timelineStart.getTime()) / timelineRange) * 100);
          const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / timelineRange) * 100);
          
          // Only show tasks that are visible in current timeline range
          if (left > 100 || (left + width) < 0) return null;
          
          return (
            <div key={task.id} className="flex items-center space-x-4">
              <div className="w-64 text-sm">
                <div className="font-medium truncate">{task.name}</div>
                <div className="text-xs text-muted-foreground">
                  {formatDate(task.startDate)} - {formatDate(task.endDate)}
                </div>
              </div>
              
              <div className="flex-1 relative h-8 bg-gray-100 rounded">
                <div 
                  className={`absolute h-full rounded ${getTaskColor(task.status)} opacity-80`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                >
                  <div 
                    className={`h-full rounded ${getTaskColor(task.status)}`}
                    style={{ width: `${task.progressPercent || 0}%` }}
                  />
                  
                  {/* Task label inside bar */}
                  {width > 10 && (
                    <div className="absolute inset-0 flex items-center px-2">
                      <span className="text-xs text-white font-medium truncate">
                        {task.progressPercent || 0}%
                      </span>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="w-20 text-xs text-right">
                <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                  task.status === 'complete' ? 'bg-green-100 text-green-800' :
                  task.status === 'active' ? 'bg-blue-100 text-blue-800' :
                  task.status === 'at-risk' ? 'bg-red-100 text-red-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {task.status}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center space-x-6 text-xs text-muted-foreground">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-2 bg-green-500 rounded"></div>
          <span>Complete</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-2 bg-blue-500 rounded"></div>
          <span>Active</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-2 bg-red-500 rounded"></div>
          <span>At Risk</span>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-4 h-2 bg-gray-400 rounded"></div>
          <span>Scheduled</span>
        </div>
      </div>
    </div>
  );
};

// Editable Grid View (Spreadsheet-like)
const GridView: React.FC<ViewProps> = ({ tasks, project }) => {
  const [editingCell, setEditingCell] = useState<{taskId: number, field: string} | null>(null);
  const [editValues, setEditValues] = useState<{[key: string]: any}>({});

  const handleCellClick = (taskId: number, field: string, currentValue: any) => {
    setEditingCell({ taskId, field });
    setEditValues({ [`${taskId}-${field}`]: currentValue });
  };

  const handleCellSave = async (taskId: number, field: string) => {
    const key = `${taskId}-${field}`;
    const newValue = editValues[key];
    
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
      
      // Success - cell will automatically refresh on next render
      console.log('Task updated successfully');
      
    } catch (error) {
      console.error('Error updating task:', error);
      alert('Failed to update task. Please try again.');
    }
    
    setEditingCell(null);
    setEditValues({});
  };

  const handleKeyPress = (e: React.KeyboardEvent, taskId: number, field: string) => {
    if (e.key === 'Enter') {
      handleCellSave(taskId, field);
    } else if (e.key === 'Escape') {
      setEditingCell(null);
      setEditValues({});
    }
  };

  const formatDateForInput = (dateString: string) => {
    return new Date(dateString).toISOString().split('T')[0];
  };

  const renderEditableCell = (task: Task, field: string, value: any) => {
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

    // Non-editing display
    const cellContent = (() => {
      if (field === 'startDate' || field === 'endDate') {
        return formatDate(value);
      } else if (field === 'progressPercent') {
        return (
          <div className="flex items-center space-x-2">
            <div className="w-16 h-2 bg-slate-200 rounded">
              <div 
                className="h-full bg-blue-500 rounded"
                style={{ width: `${value || 0}%` }}
              />
            </div>
            <span className="text-xs">{value || 0}%</span>
          </div>
        );
      } else if (field === 'status') {
        return (
          <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
            value === 'complete' ? 'bg-green-100 text-green-800' :
            value === 'active' ? 'bg-blue-100 text-blue-800' :
            value === 'at-risk' ? 'bg-red-100 text-red-800' :
            'bg-gray-100 text-gray-800'
          }`}>
            {value}
          </span>
        );
      } else if (field === 'estimatedCost' || field === 'actualCost') {
        return formatCurrency(value || 0);
      } else {
        return value || '';
      }
    })();

    return (
      <div
        className="px-2 py-1 cursor-pointer hover:bg-blue-50 rounded min-h-[32px] flex items-center"
        onClick={() => handleCellClick(task.id, field, value)}
      >
        {cellContent}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 p-4 rounded-lg border">
        <h3 className="text-lg font-semibold mb-2">Editable Task Grid</h3>
        <p className="text-sm text-muted-foreground">
          Click any cell to edit. Press Enter to save, Escape to cancel.
        </p>
      </div>

      <div className="overflow-x-auto border rounded-lg">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="text-left py-3 px-4 font-medium border-r">Task Name</th>
              <th className="text-left py-3 px-4 font-medium border-r">Start Date</th>
              <th className="text-left py-3 px-4 font-medium border-r">End Date</th>
              <th className="text-left py-3 px-4 font-medium border-r">Progress %</th>
              <th className="text-left py-3 px-4 font-medium border-r">Status</th>
              <th className="text-left py-3 px-4 font-medium border-r">Est. Cost</th>
              <th className="text-left py-3 px-4 font-medium">Actual Cost</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task, index) => (
              <tr key={task.id} className={`border-b hover:bg-gray-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
                <td className="border-r">
                  {renderEditableCell(task, 'name', task.name)}
                </td>
                <td className="border-r">
                  {renderEditableCell(task, 'startDate', task.startDate)}
                </td>
                <td className="border-r">
                  {renderEditableCell(task, 'endDate', task.endDate)}
                </td>
                <td className="border-r">
                  {renderEditableCell(task, 'progressPercent', task.progressPercent)}
                </td>
                <td className="border-r">
                  {renderEditableCell(task, 'status', task.status)}
                </td>
                <td className="border-r">
                  {renderEditableCell(task, 'estimatedCost', task.estimatedCost)}
                </td>
                <td>
                  {renderEditableCell(task, 'actualCost', task.actualCost)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-muted-foreground">
        <p><strong>Tip:</strong> Click any cell to edit inline. Changes are saved automatically when you press Enter or click away.</p>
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
  const [activeView, setActiveView] = useState<ScheduleView>('gantt');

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