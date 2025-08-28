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
  TrendingUp,
  FileText,
  Eye
} from 'lucide-react';

interface ProjectProgressTask {
  id: string;
  title: string;
  description?: string;
  phase?: string;
  status: string;
  targetDate: string;
  actualDate?: string;
  costBudget?: number;
  costSpent?: number;
  progressPercent?: number;
  progressNarrative?: string;
  nextStep?: string;
  lastNote?: string;
}

interface ProjectProgressDrawerProps {
  task: ProjectProgressTask | null;
  isOpen: boolean;
  onClose: () => void;
}

const formatDate = (dateStr: string): string => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const getStatusColor = (status: string): string => {
  switch (status) {
    case 'completed-on-time':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'completed-late':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'active':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'overdue':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'at-risk':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'upcoming':
      return 'bg-blue-100 text-blue-700 border-blue-200';
    case 'planned':
      return 'bg-gray-100 text-gray-700 border-gray-200';
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200';
  }
};

const getStatusLabel = (status: string): string => {
  switch (status) {
    case 'completed-on-time':
      return 'Completed';
    case 'completed-late':
      return 'Completed Late';
    case 'active':
      return 'Active';
    case 'overdue':
      return 'Overdue';
    case 'at-risk':
      return 'At Risk';
    case 'upcoming':
      return 'Upcoming';
    case 'planned':
      return 'Planned';
    default:
      return 'Scheduled';
  }
};

export default function ProjectProgressDrawer({ task, isOpen, onClose }: ProjectProgressDrawerProps) {
  if (!task || !isOpen) {
    return null;
  }

  const progress = task.progressPercent || 0;
  const budgetUtilization = task.costBudget ? (task.costSpent || 0) / task.costBudget * 100 : 0;
  const isOverBudget = (task.costSpent || 0) > (task.costBudget || 0);

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-[480px] sm:w-[576px] sm:max-w-[576px] lg:w-[672px] lg:max-w-[672px] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-background border-b pb-4 mb-6 z-10">
          <SheetHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SheetTitle className="text-xl font-semibold">{task.title}</SheetTitle>
                {task.phase && (
                  <Badge variant="outline" className="text-xs rounded-full">{task.phase}</Badge>
                )}
                <Badge className={`text-xs rounded-full border ${getStatusColor(task.status)}`}>
                  {getStatusLabel(task.status)}
                </Badge>
              </div>
            </div>
            
            {/* Progress narrative */}
            <p className="text-sm text-muted-foreground mt-2">
              {task.progressNarrative || task.description || 'Task progress overview'}
            </p>
            
            {/* Progress and status chips */}
            <div className="flex items-center gap-3 mt-3">
              <Badge variant="outline" className="text-xs rounded-full">
                Progress: {progress}%
              </Badge>
              <Badge variant="outline" className="text-xs rounded-full">
                Target: {formatDate(task.targetDate)}
              </Badge>
              {task.actualDate && (
                <Badge variant="outline" className="text-xs rounded-full">
                  Completed: {formatDate(task.actualDate)}
                </Badge>
              )}
            </div>
          </SheetHeader>
        </div>

        <div className="space-y-6">
          {/* Progress Visualization */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-sm font-medium mb-3">Task Progress</h3>
            <div className="space-y-3">
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div 
                  className={`h-3 rounded-full transition-all duration-300 ${
                    progress === 100 ? 'bg-green-500' : 
                    progress > 0 ? 'bg-blue-500' : 'bg-gray-300'
                  }`}
                  style={{ width: `${Math.max(progress, 2)}%` }}
                />
              </div>
              <div className="text-xs text-muted-foreground text-center">
                {progress}% Complete
                {task.actualDate ? ` · Completed ${formatDate(task.actualDate)}` : ` · Target ${formatDate(task.targetDate)}`}
              </div>
            </div>
          </div>

          {/* Budget Information */}
          <div>
            <h3 className="text-sm font-medium mb-3">Budget Overview</h3>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Budgeted:</span>
                <span className="text-sm font-medium">{formatCurrency(task.costBudget || 0)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Spent:</span>
                <span className="text-sm font-medium">{formatCurrency(task.costSpent || 0)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Remaining:</span>
                <span className={`text-sm font-medium ${isOverBudget ? 'text-red-600' : 'text-green-600'}`}>
                  {formatCurrency(Math.abs((task.costBudget || 0) - (task.costSpent || 0)))}
                  {isOverBudget ? ' (over budget)' : ''}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                <div 
                  className={`h-2 rounded-full ${isOverBudget ? 'bg-red-500' : 'bg-green-500'}`}
                  style={{ width: `${Math.min(100, budgetUtilization)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Task Status & Next Steps */}
          <div>
            <h3 className="text-sm font-medium mb-3">Status & Next Steps</h3>
            <div className="space-y-2">
              <div className="text-sm">
                <span className="text-muted-foreground">Status: </span>
                <span className="font-medium">{getStatusLabel(task.status)}</span>
              </div>
              {task.nextStep && (
                <div className="text-sm">
                  <span className="text-muted-foreground">Next Step: </span>
                  <span>{task.nextStep}</span>
                </div>
              )}
              {task.lastNote && (
                <div className="text-sm p-3 bg-blue-50 rounded-lg border-l-2 border-blue-200">
                  {task.lastNote}
                </div>
              )}
            </div>
          </div>

          {/* Project Progress Actions */}
          <div className="pt-4 border-t">
            <h3 className="text-sm font-medium mb-3">Progress Actions</h3>
            <div className="space-y-2">
              <Button size="sm" className="w-full rounded-full" variant="outline">
                <Eye className="mr-2 h-4 w-4" />
                View in Schedule
              </Button>
              <Button size="sm" className="w-full rounded-full" variant="outline">
                <TrendingUp className="mr-2 h-4 w-4" />
                Track Progress
              </Button>
              <Button size="sm" className="w-full rounded-full" variant="outline">
                <FileText className="mr-2 h-4 w-4" />
                View Task Details
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
