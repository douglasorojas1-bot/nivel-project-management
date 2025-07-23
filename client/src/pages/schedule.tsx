import React, { useState, useMemo } from "react";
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
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp } from "lucide-react";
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

// Advanced Gantt Chart View - Simplified Implementation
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
      {/* Enhanced Gantt Header */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-6 rounded-lg border border-blue-200 shadow-sm">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold text-gray-800 mb-2 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              Project Gantt Chart
            </h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="bg-white rounded px-3 py-2 shadow-sm">
                <div className="font-medium text-gray-700">Duration</div>
                <div className="text-blue-600 font-semibold">{Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days</div>
              </div>
              <div className="bg-white rounded px-3 py-2 shadow-sm">
                <div className="font-medium text-gray-700">Progress</div>
                <div className="text-green-600 font-semibold">
                  {Math.round(tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length)}%
                </div>
              </div>
              <div className="bg-white rounded px-3 py-2 shadow-sm">
                <div className="font-medium text-gray-700">Tasks</div>
                <div className="text-purple-600 font-semibold">{tasks.length} total</div>
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            <div className="text-right">
              <div className="text-xs font-medium text-gray-600 mb-1">Legend</div>
              <div className="flex gap-2 text-xs">
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-green-500 rounded"></div>
                  <span>Complete</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-blue-500 rounded"></div>
                  <span>Active</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-red-500 rounded"></div>
                  <span>At Risk</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-gray-400 rounded"></div>
                  <span>Scheduled</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Gantt Chart */}
      <div className="border rounded-lg overflow-hidden">
        {/* Enhanced Timeline Header */}
        <div className="bg-gradient-to-r from-gray-100 to-gray-50 border-b-2 border-gray-200">
          <div className="flex">
            <div className="w-80 p-4 border-r-2 border-gray-200 bg-gray-50">
              <div className="font-semibold text-sm text-gray-700">Task Information</div>
              <div className="text-xs text-muted-foreground mt-1">
                Name • Dates • Duration • Budget • Status
              </div>
            </div>
            <div className="flex-1 relative h-16">
              {/* Month grid lines */}
              {monthHeaders.map((header, index) => (
                <div 
                  key={index}
                  className="absolute top-0 h-full"
                  style={{ left: `${header.position}%` }}
                >
                  <div className="w-px h-full bg-gray-300"></div>
                  <div className="absolute top-2 text-xs font-medium text-gray-700 whitespace-nowrap ml-2 bg-white px-2 py-1 rounded shadow-sm">
                    {header.label}
                  </div>
                </div>
              ))}
              
              {/* Today line with enhanced styling */}
              {todayPosition >= 0 && todayPosition <= 100 && (
                <div 
                  className="absolute top-0 h-full z-20"
                  style={{ left: `${todayPosition}%` }}
                >
                  <div className="w-0.5 h-full bg-red-500 shadow-lg"></div>
                  <div className="absolute -top-1 bg-red-500 text-white px-2 py-1 rounded text-xs font-semibold whitespace-nowrap transform -translate-x-1/2 shadow-lg">
                    TODAY • {today.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </div>
                </div>
              )}
              
              {/* Timeline scale markers */}
              <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-blue-100 via-green-100 to-orange-100 opacity-30"></div>
            </div>
          </div>
        </div>

        {/* Task Rows */}
        <div className="bg-white relative">
          {tasks.map((task, index) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const left = Math.max(0, ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100);
            const width = Math.min(100 - left, ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100);
            
            // Calculate task duration and days remaining
            const taskDuration = Math.ceil((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24));
            const daysElapsed = Math.max(0, Math.ceil((today.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24)));
            const daysRemaining = Math.max(0, Math.ceil((taskEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));
            
            // Calculate if task is on schedule, ahead, or behind
            const expectedProgress = task.status === 'complete' ? 100 : Math.min(100, (daysElapsed / taskDuration) * 100);
            const actualProgress = task.progressPercent || 0;
            const scheduleVariance = actualProgress - expectedProgress;
            
            // Enhanced status determination
            const getTaskStatus = () => {
              if (task.status === 'complete') return { text: 'Complete', color: 'bg-green-100 text-green-800' };
              if (today > taskEnd && actualProgress < 100) return { text: `${daysRemaining} days overdue`, color: 'bg-red-100 text-red-800' };
              if (scheduleVariance < -10) return { text: 'Behind Schedule', color: 'bg-red-100 text-red-800' };
              if (scheduleVariance > 10) return { text: 'Ahead of Schedule', color: 'bg-green-100 text-green-800' };
              if (task.status === 'active') return { text: `${daysRemaining} days left`, color: 'bg-blue-100 text-blue-800' };
              return { text: task.status, color: 'bg-gray-100 text-gray-800' };
            };
            
            const statusInfo = getTaskStatus();
            
            return (
              <div key={task.id} className={`flex border-b border-gray-200 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'} relative hover:bg-blue-50 transition-colors duration-200`} style={{ minHeight: '80px' }}>
                <div className="w-80 p-4 border-r border-gray-200 flex flex-col justify-center">
                  <div className="font-medium text-sm mb-1 leading-tight">{task.name}</div>
                  <div className="text-xs text-muted-foreground mb-1 grid grid-cols-2 gap-2">
                    <div>Start: {formatDate(task.startDate)}</div>
                    <div>End: {formatDate(task.endDate)}</div>
                    <div>Duration: {taskDuration} days</div>
                    <div>Progress: {actualProgress}%</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${statusInfo.color}`}>
                      {statusInfo.text}
                    </div>
                    {task.estimatedCost && (
                      <div className="text-xs text-muted-foreground">
                        {formatCurrency(parseFloat(task.estimatedCost.toString()))}
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="flex-1 relative flex items-center" style={{ minHeight: '80px' }}>
                  {/* Task bar container with enhanced styling */}
                  <div 
                    className="absolute h-8 rounded-lg border border-gray-300 bg-gray-100 shadow-sm z-10"
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    {/* Progress fill with gradient */}
                    <div 
                      className={`h-full rounded-lg shadow-inner transition-all duration-500 ${getTaskColor(task.status)}`}
                      style={{ 
                        width: `${task.progressPercent || 0}%`,
                        background: task.status === 'complete' ? 'linear-gradient(90deg, #10b981, #059669)' :
                                   task.status === 'active' ? 'linear-gradient(90deg, #3b82f6, #2563eb)' :
                                   task.status === 'at-risk' ? 'linear-gradient(90deg, #ef4444, #dc2626)' :
                                   'linear-gradient(90deg, #6b7280, #4b5563)'
                      }}
                    />
                    
                    {/* Progress percentage display */}
                    {width > 10 && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-xs font-semibold text-white drop-shadow-sm">
                          {task.progressPercent || 0}%
                        </span>
                      </div>
                    )}
                    
                    {/* Schedule variance indicator */}
                    {Math.abs(scheduleVariance) > 5 && (
                      <div className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
                        scheduleVariance > 0 ? 'bg-green-500' : 'bg-red-500'
                      }`} title={`${scheduleVariance > 0 ? 'Ahead' : 'Behind'} by ${Math.abs(scheduleVariance).toFixed(1)}%`} />
                    )}
                  </div>
                  
                  {/* Buffer time visualization for non-critical tasks */}
                  {task.status !== 'complete' && width < 90 && (
                    <div 
                      className="absolute h-2 bg-yellow-200 rounded opacity-50 z-5"
                      style={{ 
                        left: `${left + width}%`, 
                        width: `${Math.min(10, 100 - left - width)}%`,
                        top: '50%',
                        transform: 'translateY(-50%)'
                      }}
                      title="Available buffer time"
                    />
                  )}
                  
                  {/* Task information on hover */}
                  <div className="absolute inset-0 opacity-0 hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                    <div className="absolute top-2 left-2 bg-white rounded px-2 py-1 shadow-lg border text-xs">
                      <div className="font-medium">{task.name}</div>
                      <div className="text-muted-foreground">
                        {formatDate(task.startDate)} → {formatDate(task.endDate)}
                      </div>
                      <div className="text-muted-foreground">
                        {taskDuration} days • {actualProgress}% complete
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Enhanced Gantt Footer with Summary */}
        <div className="bg-gradient-to-r from-gray-50 to-blue-50 border-t-2 border-gray-200 p-4">
          <div className="grid grid-cols-4 gap-4">
            <div className="bg-white rounded-lg p-3 shadow-sm">
              <div className="text-xs font-medium text-gray-600 mb-1">Completed Tasks</div>
              <div className="text-lg font-bold text-green-600">
                {tasks.filter(t => t.status === 'complete').length} / {tasks.length}
              </div>
              <div className="text-xs text-muted-foreground">
                {Math.round((tasks.filter(t => t.status === 'complete').length / tasks.length) * 100)}% complete
              </div>
            </div>
            
            <div className="bg-white rounded-lg p-3 shadow-sm">
              <div className="text-xs font-medium text-gray-600 mb-1">Active Tasks</div>
              <div className="text-lg font-bold text-blue-600">
                {tasks.filter(t => t.status === 'active').length}
              </div>
              <div className="text-xs text-muted-foreground">
                Currently in progress
              </div>
            </div>
            
            <div className="bg-white rounded-lg p-3 shadow-sm">
              <div className="text-xs font-medium text-gray-600 mb-1">At-Risk Tasks</div>
              <div className="text-lg font-bold text-red-600">
                {tasks.filter(t => t.status === 'at-risk').length}
              </div>
              <div className="text-xs text-muted-foreground">
                Require attention
              </div>
            </div>
            
            <div className="bg-white rounded-lg p-3 shadow-sm">
              <div className="text-xs font-medium text-gray-600 mb-1">Project Health</div>
              <div className={`text-lg font-bold ${
                tasks.filter(t => t.status === 'at-risk').length === 0 ? 'text-green-600' :
                tasks.filter(t => t.status === 'at-risk').length <= 2 ? 'text-yellow-600' :
                'text-red-600'
              }`}>
                {tasks.filter(t => t.status === 'at-risk').length === 0 ? 'Excellent' :
                 tasks.filter(t => t.status === 'at-risk').length <= 2 ? 'Good' : 'Needs Attention'}
              </div>
              <div className="text-xs text-muted-foreground">
                Overall status
              </div>
            </div>
          </div>
          
          {/* Additional Legend and Notes */}
          <div className="mt-4 border-t pt-4">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-medium text-gray-700 mb-2">Visual Indicators:</div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-green-500 rounded-full border border-white"></div>
                    <span>Green dot: Task ahead of schedule</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-red-500 rounded-full border border-white"></div>
                    <span>Red dot: Task behind schedule</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-2 bg-yellow-200 rounded opacity-50"></div>
                    <span>Yellow bar: Available buffer time</span>
                  </div>
                </div>
              </div>
              <div>
                <div className="font-medium text-gray-700 mb-2">Task Information:</div>
                <div className="space-y-1">
                  <div>• Hover over task bars for detailed information</div>
                  <div>• Progress bars show completion percentage</div>
                  <div>• Status badges indicate current task state</div>
                  <div>• Red "Today" line shows current progress point</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Executive High-Level Timeline View - Major Project Phases Only
const TimelineView: React.FC<ViewProps> = ({ tasks, project, earnedValueMetrics }) => {
  const [selectedPhase, setSelectedPhase] = useState<number | null>(null);
  
  const projectStart = new Date(project.startDate);
  const projectEnd = new Date(project.endDate);
  const today = new Date();
  const projectRange = projectEnd.getTime() - projectStart.getTime();
  const todayPosition = ((today.getTime() - projectStart.getTime()) / projectRange) * 100;

  // Executive-level project phases (not individual tasks)
  const getProjectPhases = () => {
    const phases = [
      {
        id: 1,
        name: "Q1 2025: Planning & Permits",
        period: "Jan - Mar 2025",
        startDate: project.startDate,
        endDate: new Date(2025, 2, 31), // End of March
        status: 'complete',
        progress: 100,
        budget: 75000,
        spent: 68000,
        keyMilestone: "All permits approved",
        riskLevel: 'low'
      },
      {
        id: 2,
        name: "Q2 2025: Demolition & Structural",
        period: "Apr - Jun 2025", 
        startDate: new Date(2025, 3, 1), // April 1
        endDate: new Date(2025, 5, 30), // End of June
        status: 'complete',
        progress: 100,
        budget: 200000,
        spent: 185000,
        keyMilestone: "Structural work complete",
        riskLevel: 'low'
      },
      {
        id: 3,
        name: "Q3 2025: MEP & Interior Systems",
        period: "Jul - Sep 2025",
        startDate: new Date(2025, 6, 1), // July 1
        endDate: new Date(2025, 8, 30), // End of September
        status: 'active',
        progress: 45,
        budget: 350000,
        spent: 220000,
        keyMilestone: "MEP rough-in complete",
        riskLevel: 'high'
      },
      {
        id: 4,
        name: "Q4 2025: Finishes & Closeout",
        period: "Oct - Nov 2025",
        startDate: new Date(2025, 9, 1), // October 1
        endDate: new Date(2025, 10, 29), // End of November
        status: 'scheduled',
        progress: 0,
        budget: 250000,
        spent: 0,
        keyMilestone: "Final inspection & handover",
        riskLevel: 'medium'
      }
    ];
    return phases;
  };

  const phases = getProjectPhases();

  return (
    <div className="space-y-6">
      {/* Executive Dashboard */}
      <div className="grid grid-cols-6 gap-4">
        <div className="bg-white rounded-lg p-4 shadow border">
          <div className="text-sm font-medium text-gray-600">Project Duration</div>
          <div className="text-2xl font-bold text-blue-600">{Math.ceil(projectRange / (1000 * 60 * 60 * 24))} days</div>
        </div>
        <div className="bg-white rounded-lg p-4 shadow border">
          <div className="text-sm font-medium text-gray-600">Overall Progress</div>
          <div className="text-2xl font-bold text-green-600">
            {Math.round(phases.reduce((sum, phase) => sum + phase.progress, 0) / phases.length)}%
          </div>
        </div>
        <div className="bg-white rounded-lg p-4 shadow border">
          <div className="text-sm font-medium text-gray-600">SPI</div>
          <div className={`text-2xl font-bold ${earnedValueMetrics.spi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
            {earnedValueMetrics.spi.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-lg p-4 shadow border">
          <div className="text-sm font-medium text-gray-600">CPI</div>
          <div className={`text-2xl font-bold ${earnedValueMetrics.cpi >= 1 ? 'text-green-600' : 'text-red-600'}`}>
            {earnedValueMetrics.cpi.toFixed(2)}
          </div>
        </div>
        <div className="bg-white rounded-lg p-4 shadow border">
          <div className="text-sm font-medium text-gray-600">Risk Level</div>
          <div className="text-2xl font-bold text-yellow-600">
            {phases.filter(p => p.riskLevel === 'high').length > 0 ? 'High' :
             phases.filter(p => p.riskLevel === 'medium').length > 0 ? 'Medium' : 'Low'}
          </div>
        </div>
        <div className="bg-white rounded-lg p-4 shadow border">
          <div className="text-sm font-medium text-gray-600">Risk Assessment</div>
          <div className="text-2xl font-bold text-orange-600">
            {phases.filter(p => p.status === 'active' && p.riskLevel === 'high').length > 0 ? 'Critical' :
             phases.filter(p => p.status === 'active' && p.riskLevel === 'medium').length > 0 ? 'Monitor' : 'Good'}
          </div>
        </div>
      </div>

      {/* Quarterly Phase Timeline */}
      <div className="bg-white rounded-lg border shadow-sm overflow-hidden">
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 border-b">
          <h3 className="text-lg font-semibold text-gray-800">Executive Project Timeline</h3>
          <div className="text-sm text-muted-foreground">Quarterly phases and major milestones overview</div>
        </div>
        
        <div className="p-6">
          {/* Timeline scale header */}
          <div className="relative h-12 mb-6 bg-gray-50 rounded">
            <div className="flex justify-between items-center h-full px-4">
              <div className="text-sm font-medium">Q1 2025</div>
              <div className="text-sm font-medium">Q2 2025</div>
              <div className="text-sm font-medium">Q3 2025</div>
              <div className="text-sm font-medium">Q4 2025</div>
            </div>
            {/* Today indicator */}
            {todayPosition >= 0 && todayPosition <= 100 && (
              <div 
                className="absolute top-0 h-full w-0.5 bg-red-500 z-10"
                style={{ left: `${todayPosition}%` }}
              >
                <div className="absolute -top-2 bg-red-500 text-white px-1 py-0.5 rounded text-xs font-semibold whitespace-nowrap transform -translate-x-1/2">
                  TODAY
                </div>
              </div>
            )}
          </div>

          {phases.map((phase, index) => {
            const phaseStart = new Date(phase.startDate);
            const phaseEnd = new Date(phase.endDate);
            const left = Math.max(0, ((phaseStart.getTime() - projectStart.getTime()) / projectRange) * 100);
            const width = Math.min(100 - left, ((phaseEnd.getTime() - phaseStart.getTime()) / projectRange) * 100);
            
            return (
              <div key={phase.id} className="mb-8 last:mb-0">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-semibold text-lg text-gray-800">{phase.name}</h4>
                    <div className="text-sm text-muted-foreground">{phase.period}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-lg font-bold ${
                      phase.status === 'complete' ? 'text-green-600' :
                      phase.status === 'active' ? 'text-blue-600' :
                      'text-gray-600'
                    }`}>
                      {phase.progress}% Complete
                    </div>
                    <div className="text-sm text-muted-foreground">
                      Budget: {formatCurrency(phase.spent)} / {formatCurrency(phase.budget)}
                    </div>
                  </div>
                </div>
                
                {/* Phase Timeline Bar */}
                <div className="relative mb-3">
                  <div className="h-10 bg-gray-100 rounded-lg relative" style={{ marginLeft: `${left}%`, width: `${width}%` }}>
                    <div 
                      className={`h-full rounded-lg transition-all duration-500 ${
                        phase.status === 'complete' ? 'bg-gradient-to-r from-green-500 to-green-600' :
                        phase.status === 'active' ? 'bg-gradient-to-r from-blue-500 to-blue-600' :
                        'bg-gradient-to-r from-gray-300 to-gray-400'
                      } shadow-inner`}
                      style={{ width: `${phase.progress}%` }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-sm font-bold text-white drop-shadow-sm">
                        {phase.progress}%
                      </span>
                    </div>
                    
                    {/* Risk indicator */}
                    {phase.riskLevel === 'high' && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white animate-pulse"></div>
                    )}
                    {phase.riskLevel === 'medium' && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-yellow-500 rounded-full border-2 border-white"></div>
                    )}
                  </div>
                </div>
                
                <div className="text-sm text-muted-foreground bg-gray-50 p-3 rounded">
                  <strong>Key Milestone:</strong> {phase.keyMilestone}
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Performance Summary */}
        <div className="bg-gradient-to-r from-gray-50 to-blue-50 border-t p-4">
          <div className="text-sm font-semibold text-gray-700 mb-2">Executive Performance Summary</div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-1">
              <div>• Schedule: {earnedValueMetrics.spi < 0.9 ? 'Behind schedule' : earnedValueMetrics.spi > 1.1 ? 'Ahead of schedule' : 'On schedule'}</div>
              <div>• Budget: {earnedValueMetrics.cpi < 0.9 ? 'Over budget' : earnedValueMetrics.cpi > 1.1 ? 'Under budget' : 'On budget'}</div>
            </div>
            <div className="space-y-1">
              <div>• {phases.filter(p => p.status === 'complete').length} of {phases.length} phases completed</div>
              <div>• Current phase: {phases.find(p => p.status === 'active')?.name.split(':')[1] || 'None'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Main Schedule Page Component
// ============================================================================

const SchedulePage = () => {
  const { id } = useParams<{ id: string }>();
  const projectId = parseInt(id || '1', 10);
  
  const [selectedView, setSelectedView] = useState<ScheduleView>('timeline');
  const [aiAnalysisOpen, setAiAnalysisOpen] = useState(false);
  
  const { project, isLoading, error } = useProjectData(projectId);
  
  // Debug logging
  console.log('Schedule Debug:', { projectId, project: !!project, isLoading, error });
  
  if (isLoading) {
    return <SkeletonLoader />;
  }
  
  if (!project) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900">Project not found</h2>
          <p className="text-gray-600 mt-2">The requested project could not be loaded.</p>
          <Link href="/projects">
            <Button variant="outline" className="mt-4">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Projects
            </Button>
          </Link>
        </div>
      </div>
    );
  }
  
  const earnedValueMetrics = {
    spi: project.spi || 0.40,
    cpi: project.cpi || 0.64
  };

  const renderView = () => {
    const viewProps = {
      tasks: project.tasks || [],
      project,
      earnedValueMetrics
    };

    switch (selectedView) {
      case 'timeline':
        return <TimelineView {...viewProps} />;
      case 'gantt':
        return <GanttView {...viewProps} />;
      case 'cpm':
        return <CmpView {...viewProps} />;
      default:
        return <TimelineView {...viewProps} />;
    }
  };

  return (
    <div>
      <Navigation />
      <div className="mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            <Link href="/dashboard">
              <Button variant="outline" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Project Schedule</h1>
              <p className="text-gray-600">{project.name}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <Button
              variant="outline"
              onClick={() => setAiAnalysisOpen(true)}
              className="text-purple-600 border-purple-200 hover:border-purple-300"
            >
              <Bot className="w-4 h-4 mr-2" />
              AI Analysis
            </Button>
          </div>
        </div>

        {/* View Selector */}
        <div className="mb-6">
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg w-fit">
            <Button
              variant={selectedView === 'timeline' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setSelectedView('timeline')}
            >
              Executive Timeline
            </Button>
            <Button
              variant={selectedView === 'gantt' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setSelectedView('gantt')}
            >
              Gantt Chart
            </Button>
            <Button
              variant={selectedView === 'cmp' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setSelectedView('cpm')}
            >
              Network Diagram
            </Button>
          </div>
        </div>

        {/* Content Area */}
        {renderView()}

        {/* AI Analysis Dialog */}
        <AIAnalysisDialog
          isOpen={aiAnalysisOpen}
          onClose={() => setAiAnalysisOpen(false)}
          pageData={{
            page: "Schedule",
            projectId: project.id,
            projectName: project.name,
            totalBudget: project.totalBudget,
            tasks: project.tasks || [],
            earnedValueMetrics
          }}
        />
      </div>
    </div>
  );
};

export default SchedulePage;
