import React, { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";
import { useProjectStore } from "@/stores/projectStore";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { GanttChartDetailed } from "@/components/gantt-chart-detailed";
import { calculateCPM } from "@/lib/cpm-calculations";
import { ArrowLeft, Bot, Calendar, Clock, DollarSign, Filter, Download, Settings, Search, ChevronDown, ChevronUp, CheckSquare, Square, Trash2, Edit3, Copy, Eye, EyeOff, Loader2, AlertCircle, Users, TrendingUp, TrendingDown, GitBranch, ArrowRight, BarChart3, Calculator, Activity, AlertTriangle, ChevronRight, ChevronLeft, PanelLeftClose, PanelLeftOpen, Grid3x3, Layout, Info, CheckCircle2, Play, Target, Check, Zap, LayoutGrid, Grid3X3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Calendar as UiCalendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { AIBAR } from "@/components/frigade-ai-widget";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { KeyMilestones } from "@/components/key-milestones";
import { calculateTaskStatus, calculateEnhancedTaskMetrics, getStatusBadgeVariant } from '@/lib/task-status';


// Define the types for our views and props
type ScheduleView = 'timeline2' | 'split3' | 'calendar';

interface ViewProps {
  tasks: Task[];
  project: Project;
  earnedValueMetrics: any;
  updateTask?: (taskId: number, updates: Partial<Task>) => Promise<void>;
  headerless?: boolean;
  gridId?: string;
  openScheduleCardDialog?: (card: 'plannedDuration' | 'daysInProgress' | 'atRiskTasks' | 'daysRemaining') => void;
  openDetailCardDialog?: (card: 'totalTasks' | 'completedTasks' | 'atRiskTasks' | 'overdueTasks' | 'estBudget' | 'actualCost' | 'avgProgress' | 'budgetVariance') => void;
  openMetricDialog?: (metric: 'criticalPath' | 'totalFloat' | 'parallelActivities' | 'riskScore') => void;
}

// ============================================================================
// Child View Components  
// ============================================================================

// Advanced Gantt Chart View - Simplified Implementation
const GanttView: React.FC<ViewProps> = ({ tasks, project, headerless = false, gridId = "default" }) => {
  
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
          month: headerDate.toLocaleDateString('en-US', { month: 'short' }),
          year: headerDate.getFullYear(),
          position: position
        });
      }
    }
    return headers;
  };

  const monthHeaders = generateMonthHeaders();

  return (
    <div className="h-full">
      {!headerless && (
        <div className="px-6 py-4 border-b border-gray-200 bg-white">
          <h2 className="text-lg font-semibold text-gray-900">Gantt Chart</h2>
        </div>
      )}
      
      <div className="h-full overflow-auto">
        {/* Time scale header */}
        <div className="bg-gray-50 border-b sticky top-0 z-10" style={{ minWidth: '800px' }}>
          <div className="flex">
            <div className="w-80 px-4 py-2 border-r border-gray-200 bg-gray-50 font-medium">
              Task Name
            </div>
            <div className="flex-1 relative">
              <div className="flex">
                {monthHeaders.map((header, index) => (
                  <div 
                    key={index}
                    className="border-r border-gray-200 px-2 py-2 text-xs font-medium text-gray-600"
                    style={{ 
                      position: 'absolute',
                      left: `${header.position}%`,
                      minWidth: '60px'
                    }}
                  >
                    {header.month} {header.year}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Task rows */}
        <div style={{ minWidth: '800px' }}>
          {tasks.map((task) => {
            const taskStart = new Date(task.startDate);
            const taskEnd = new Date(task.endDate);
            const taskStartPosition = ((taskStart.getTime() - projectStart.getTime()) / projectRange) * 100;
            const taskWidth = ((taskEnd.getTime() - taskStart.getTime()) / projectRange) * 100;
            const status = calculateTaskStatus(task, today);
            
            return (
              <div key={task.id} className="flex border-b border-gray-200 hover:bg-gray-50">
                <div className="w-80 px-4 py-3 border-r border-gray-200">
                  <div className="font-medium text-sm">{task.name}</div>
                  <div className="text-xs text-gray-500">
                    {formatDate(task.startDate)} - {formatDate(task.endDate)}
                  </div>
                </div>
                <div className="flex-1 relative h-12">
                  {/* Task bar */}
                  <div
                    className={`absolute top-2 h-8 rounded ${
                      status === 'complete' ? 'bg-green-500' :
                      status === 'active' ? 'bg-blue-500' :
                      status === 'at-risk' ? 'bg-red-500' :
                      'bg-gray-400'
                    }`}
                    style={{
                      left: `${Math.max(0, taskStartPosition)}%`,
                      width: `${Math.max(1, taskWidth)}%`,
                      minWidth: '2px'
                    }}
                  >
                    <div className="px-2 py-1 text-xs text-white font-medium truncate">
                      {task.progressPercent || 0}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Today line */}
        {todayPosition >= 0 && todayPosition <= 100 && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-600 pointer-events-none z-20"
            style={{ left: `calc(320px + ${todayPosition}%)` }}
          >
            <div className="absolute -top-2 -left-8 bg-red-600 text-white text-xs px-1 py-0.5 rounded">
              Today
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Timeline2View - Simple implementation
const Timeline2View: React.FC<ViewProps> = ({ tasks, project }) => {
  return (
    <div className="p-6">
      <div className="text-center">
        <h3 className="text-lg font-semibold mb-2">Timeline View</h3>
        <p className="text-gray-600">Timeline view is being rebuilt. Please use the Gantt Chart view for now.</p>
      </div>
    </div>
  );
};

// Split3View - Simple implementation  
const Split3View: React.FC<ViewProps> = ({ tasks, project }) => {
  return (
    <div className="p-6">
      <div className="text-center">
        <h3 className="text-lg font-semibold mb-2">Split View</h3>
        <p className="text-gray-600">Split view is being rebuilt. Please use the Gantt Chart view for now.</p>
      </div>
    </div>
  );
};

// CalendarView - Simple implementation
const CalendarView: React.FC<ViewProps> = ({ tasks, project }) => {
  return (
    <div className="p-6">
      <div className="text-center">
        <h3 className="text-lg font-semibold mb-2">Calendar View</h3>
        <p className="text-gray-600">Calendar view is being rebuilt. Please use the Gantt Chart view for now.</p>
      </div>
    </div>
  );
};

// Main Schedule Component
export default function Schedule() {
  const { id } = useParams<{ id?: string }>();
  const projectId = parseInt(id || '1');
  const [currentView, setCurrentView] = useState<ScheduleView>('timeline2');

  const {
    project: currentProject,
    tasks,
    earnedValueMetrics,
    isLoading,
    error
  } = useUnifiedProjectData(projectId);

  if (isLoading) {
    return (
      <div className="flex h-screen bg-gray-50">
        <Navigation />
        <div className="flex-1 flex items-center justify-center">
          <SkeletonLoader />
        </div>
      </div>
    );
  }

  if (error || !currentProject) {
    return (
      <div className="flex h-screen bg-gray-50">
        <Navigation />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Project</h2>
            <p className="text-gray-600">Unable to load project data. Please try again.</p>
          </div>
        </div>
      </div>
    );
  }

  const viewComponents = {
    timeline2: Timeline2View,
    split3: Split3View,
    calendar: CalendarView,
  };

  const ViewComponent = viewComponents[currentView] || GanttView;

  return (
    <div className="flex h-screen bg-gray-50">
      <Navigation />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Link href="/projects" className="mr-4">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Projects
                </Button>
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">{currentProject.name}</h1>
            </div>
            <div className="flex items-center space-x-4">
              <Select value={currentView} onValueChange={(value: ScheduleView) => setCurrentView(value)}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="timeline2">Gantt Chart</SelectItem>
                  <SelectItem value="split3">Split View</SelectItem>
                  <SelectItem value="calendar">Calendar</SelectItem>
                </SelectContent>
              </Select>
              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-hidden">
          <ViewComponent
            tasks={tasks}
            project={currentProject}
            earnedValueMetrics={earnedValueMetrics}
          />
        </div>
      </div>
    </div>
  );
}