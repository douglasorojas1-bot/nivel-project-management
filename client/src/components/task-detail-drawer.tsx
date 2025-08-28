import React from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Calendar,
  Clock,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Target,
  TrendingUp,
  Users,
  FileText,
  ExternalLink
} from 'lucide-react';

// Updated interface based on user specification
type Status = 'upcoming'|'in-progress'|'late'|'completed';

interface SimpleTask {
  id: string;
  title: string;
  description?: string;
  phase?: string;
  status: Status;
  targetDate: string;       // ISO
  actualDate?: string;      // when completed
  costBudget?: number;
  costSpent?: number;
  progressPercent?: number;
  isTask?: boolean;         // Marker for task vs milestone
}

interface SimpleBlocker {
  description: string;
  owner: string;
  dueDate: string;          // ISO
}

interface TaskDetailDrawerProps {
  milestone: SimpleTask | any | null;  // Keep milestone param name for compatibility
  isOpen: boolean;
  onClose: () => void;
}

// Single-source helpers for task data
const computeVarianceDays = (task: SimpleTask): number => {
  if (!task.actualDate || !task.targetDate) return 0;
  const target = new Date(task.targetDate).getTime();
  const actual = new Date(task.actualDate).getTime();
  return Math.ceil((actual - target) / (1000 * 60 * 60 * 24));
};

const budgetVariance = (task: SimpleTask): number => {
  const spent = task.costSpent ?? 0;
  const budget = task.costBudget ?? 0;
  return spent - budget;
};

const statusDateLabel = (task: SimpleTask): {label: 'Actual'|'Target', value: string} => {
  if (task.actualDate) {
    return {label: 'Actual', value: task.actualDate};
  }
  return {label: 'Target', value: task.targetDate};
};

// Copy rules (plain English)
const formatVariance = (days: number): string => {
  if (days === 0) return 'On time';
  return days > 0 ? `+${days} days late` : `${Math.abs(days)} days early`;
};

const formatBudgetVariance = (variance: number): string => {
  if (variance === 0) return 'On budget';
  const abs = Math.abs(variance);
  return variance > 0 ? `Over budget by $${abs.toLocaleString()}` : `Under budget by $${abs.toLocaleString()}`;
};

// Status normalization
const normalizeStatus = (status: string): Status => {
  if (status === 'completed-on-time' || status === 'completed-late') return 'completed';
  if (status === 'not-started') return 'upcoming';
  return status as Status;
};

// Variance chip formatting with dates
const formatVarianceWithDates = (days: number, actualDate?: string, forecastDate?: string, targetDate?: string): string => {
  const target = targetDate ? formatDate(targetDate) : '';
  
  if (days === 0) return 'On time';
  
  if (days > 0) {
    const actual = actualDate ? formatDate(actualDate) : '';
    return `+${days} days late (Actual: ${actual} · Target: ${target})`;
  } else {
    const forecast = forecastDate ? formatDate(forecastDate) : '';
    return `${days} days early (Forecast: ${forecast} · Target: ${target})`;
  }
};

const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

export default function TaskDetailDrawer({ milestone, isOpen, onClose }: TaskDetailDrawerProps) {
  if (!milestone || !isOpen) {
    return null;
  }

  // Use real task data directly without artificial enhancement  
  const taskData: SimpleTask = {
    id: milestone.id?.toString() || '0',
    title: milestone.title,
    description: milestone.description,
    phase: milestone.phase,
    status: normalizeStatus(milestone.status || 'upcoming'),
    targetDate: milestone.targetDate,
    actualDate: milestone.actualDate,
    costBudget: milestone.costBudget || milestone.totalBudget || 0,
    costSpent: milestone.costSpent || milestone.budgetSpent || 0,
    progressPercent: milestone.progressPercent || 0,
    isTask: true
  };

  const variance = computeVarianceDays(taskData);
  const budgetVar = budgetVariance(taskData);
  const dateInfo = statusDateLabel(taskData);
  
  // Generate task-focused narrative based on real data
  const generateTaskNarrative = (task: SimpleTask): string => {
    const progress = task.progressPercent || 0;
    
    if (task.status === 'completed') {
      return `Task completed with ${progress}% progress. ${variance === 0 ? 'Delivered on schedule.' : variance > 0 ? `Finished ${variance} days late.` : `Completed ${Math.abs(variance)} days early.`}`;
    }
    if (task.status === 'in-progress') {
      return `Task is ${progress}% complete and currently in progress.`;
    }
    if (task.status === 'at-risk') {
      return `Task is at risk with ${progress}% completion. Attention needed.`;
    }
    if (task.status === 'upcoming') {
      return `Task is scheduled to begin. Currently ${progress}% ready.`;
    }
    return `Task status: ${task.status}. Progress: ${progress}%.`;
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-[480px] sm:w-[576px] sm:max-w-[576px] lg:w-[672px] lg:max-w-[672px] overflow-y-auto">
        {/* 1) Header (sticky) */}
        <div className="sticky top-0 bg-background border-b pb-4 mb-6 z-10">
          <SheetHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SheetTitle className="text-xl font-semibold">{taskData.title}</SheetTitle>
                {taskData.phase && (
                  <Badge variant="outline" className="text-xs">{taskData.phase}</Badge>
                )}
                <Badge variant={taskData.status === 'at-risk' ? 'destructive' : 
                              taskData.status === 'completed' ? 'secondary' : 'default'}>
                  {taskData.status === 'upcoming' ? 'Upcoming' :
                   taskData.status === 'in-progress' ? 'In Progress' :
                   taskData.status === 'at-risk' ? 'At Risk' :
                   taskData.status === 'completed' ? 'Completed' : taskData.status}
                </Badge>
              </div>
            </div>
            
            {/* Task narrative based on real data */}
            <p className="text-sm text-muted-foreground mt-2">
              {generateTaskNarrative(taskData)}
            </p>
            
            {/* Progress and status chips */}
            <div className="flex items-center gap-3 mt-3">
              <Badge variant="outline" className="text-xs">
                Progress: {taskData.progressPercent || 0}%
              </Badge>
              <Badge variant="outline" className="text-xs">
                {dateInfo.label}: {formatDate(dateInfo.value)}
              </Badge>
              {variance !== 0 && (
                <Badge variant={variance > 0 ? 'destructive' : 'secondary'} className="text-xs">
                  {formatVariance(variance)}
                </Badge>
              )}
            </div>
            
            {/* Target date line */}
            <div className="text-xs text-muted-foreground mt-2">
              Target: {formatDate(taskData.targetDate)}
            </div>
          </SheetHeader>
        </div>

        <div className="space-y-6">
          {/* 2) Task Progress Visualization */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-sm font-medium mb-3">Task Progress</h3>
            <div className="space-y-3">
              {/* Progress bar */}
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div 
                  className={`h-3 rounded-full transition-all duration-300 ${
                    (taskData.progressPercent || 0) === 100 ? 'bg-green-500' : 
                    (taskData.progressPercent || 0) > 0 ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                  style={{ width: `${Math.max(taskData.progressPercent || 0, 2)}%` }}
                />
              </div>
              <div className="text-xs text-muted-foreground text-center">
                {taskData.progressPercent || 0}% Complete
                {taskData.actualDate ? ` · Completed ${formatDate(taskData.actualDate)}` : ` · Target ${formatDate(taskData.targetDate)}`}
              </div>
            </div>
          </div>

          {/* 3) Budget Information */}
          <div>
            <h3 className="text-sm font-medium mb-3">Task Budget</h3>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Budgeted:</span>
                <span className="text-sm font-medium">${(taskData.costBudget || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Spent:</span>
                <span className="text-sm font-medium">${(taskData.costSpent || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Remaining:</span>
                <span className={`text-sm font-medium ${
                  budgetVar > 0 ? 'text-red-600' : 'text-green-600'
                }`}>
                  ${Math.abs((taskData.costBudget || 0) - (taskData.costSpent || 0)).toLocaleString()}
                </span>
              </div>
              {/* Budget utilization bar */}
              <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                <div 
                  className={`h-2 rounded-full ${budgetVar > 0 ? 'bg-red-500' : 'bg-green-500'}`}
                  style={{ 
                    width: `${Math.min(100, Math.max(0, ((taskData.costSpent || 0) / (taskData.costBudget || 1)) * 100))}%` 
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4) Task Details */}
          <div>
            <h3 className="text-sm font-medium mb-3">Task Details</h3>
            <div className="space-y-2">
              {taskData.description && (
                <div>
                  <span className="text-xs text-muted-foreground">Description:</span>
                  <p className="text-sm mt-1">{taskData.description}</p>
                </div>
              )}
              <div className="text-sm text-muted-foreground">
                Status: <span className="font-medium text-foreground">
                  {taskData.status === 'upcoming' ? 'Scheduled to begin' :
                   taskData.status === 'in-progress' ? 'Currently in progress' :
                   taskData.status === 'at-risk' ? 'Requires attention' :
                   taskData.status === 'completed' ? 'Successfully completed' : taskData.status}
                </span>
              </div>
            </div>
          </div>

          {/* 5) Task Actions */}
          <div className="pt-4 border-t">
            <h3 className="text-sm font-medium mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <Button size="sm" className="w-full" variant="outline">
                <FileText className="mr-2 h-4 w-4" />
                View Task Details
              </Button>
              <Button size="sm" className="w-full" variant="outline">
                <Users className="mr-2 h-4 w-4" />
                Contact Team
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}