import React from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { 
  Clock,
  AlertTriangle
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
  predecessors?: Array<{ id: number; title: string; status: string; targetDate: string }>;
  successors?: Array<{ id: number; title: string; status: string; targetDate: string }>;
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
    case 'complete':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'completed-on-time':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'completed-late':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'in-progress':
    case 'active':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'overdue':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'at-risk':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'scheduled':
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
    case 'complete':
      return 'Completed';
    case 'completed-on-time':
      return 'Completed';
    case 'completed-late':
      return 'Completed Late';
    case 'in-progress':
    case 'active':
      return 'In Progress';
    case 'overdue':
      return 'Overdue';
    case 'at-risk':
      return 'At Risk';
    case 'scheduled':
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
    // Scoped wrapper ensures any overlay/position overrides only affect this drawer
    <div className="task-detail-drawer">
      <Sheet open={isOpen} onOpenChange={onClose}>
        {/*
          Positioning + width adjustments (Schedule page only):
          - Center horizontally with left-1/2 translate-x
          - Set fixed content width with responsive max width
          - Use top spacing and max height instead of full-height side sheet
          This avoids affecting other sheets (e.g., Dashboard) since it's scoped here.
        */}
        <SheetContent
          side="right"
          className="drawer-content
            left-auto right-4 md:right-6 top-0 bottom-0 translate-x-0
            w-[621px] sm:w-[694px] md:w-[752px] max-w-[96vw] sm:max-w-none md:max-w-none lg:max-w-none
            h-screen max-h-screen
            rounded-none md:rounded-xl overflow-y-auto shadow-xl border
            pt-8 pr-12
          "
        >
        {/* Header */}
        <div className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-4 pr-16" style={{borderBottom: '2px solid #3b82f6'}}>
          <SheetHeader>
            <div className="flex items-center gap-3">
              <SheetTitle className="text-xl font-semibold">{task.title}</SheetTitle>
              {task.phase && (
                <Badge variant="outline" className="text-xs rounded-full">{task.phase}</Badge>
              )}
              <Badge className={`text-xs rounded-full border ${getStatusColor(task.status)}`}>
                {getStatusLabel(task.status)}
              </Badge>
            </div>
            
            {/* Progress narrative */}
            <p className="text-sm text-muted-foreground mt-2">
              {task.progressNarrative || task.description || 'Activity progress overview'}
            </p>
            
            {/* Professional status indicators */}
            <div className="flex items-center gap-2 mt-3">
              <Badge variant="outline" className="text-xs rounded-full border-gray-300">
                {progress}% Complete
              </Badge>
              <Badge variant="outline" className="text-xs rounded-full border-gray-300">
                {task.actualDate ? `Done: ${formatDate(task.actualDate)}` : `Due: ${formatDate(task.targetDate)}`}
              </Badge>
            </div>
          </SheetHeader>
        </div>

        <div className="space-y-6 pb-4 h-full">
          {/* Slim Progress Overview */}
          <div className="border border-gray-200 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-700">Progress</h3>
              <div className="text-lg font-semibold text-gray-800">{progress}%</div>
            </div>
            
            {/* Slim Progress Bar */}
            <div className="w-full bg-gray-100 rounded-full h-1.5 mb-2">
              <div 
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  progress === 100 ? 'bg-green-500' : 
                  progress >= 75 ? 'bg-blue-500' :
                  progress >= 50 ? 'bg-blue-400' :
                  progress > 0 ? 'bg-blue-300' : 'bg-gray-300'
                }`}
                style={{ width: `${Math.max(progress, 2)}%` }}
              />
            </div>
            
            <div className="text-xs text-gray-500 text-center">
              {task.actualDate ? `Completed: ${formatDate(task.actualDate)}` : `Target: ${formatDate(task.targetDate)}`}
            </div>
          </div>

          {/* Slim Budget Analysis */}
          <div className="border border-gray-200 p-3 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-700">Budget</h3>
              <div className={`text-sm font-medium ${isOverBudget ? 'text-red-600' : 'text-gray-600'}`}>
                {budgetUtilization.toFixed(1)}% used
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Budgeted:</span>
                <span className="font-medium text-gray-800">{formatCurrency(task.costBudget || 0)}</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">Spent:</span>
                <span className={`font-medium ${isOverBudget ? 'text-red-600' : 'text-gray-800'}`}>
                  {formatCurrency(task.costSpent || 0)}
                </span>
              </div>
              
              {/* Slim Budget Bar */}
              <div className="w-full bg-gray-100 rounded-full h-1.5">
                <div 
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    isOverBudget ? 'bg-red-500' : 
                    budgetUtilization >= 80 ? 'bg-orange-400' :
                    'bg-blue-500'
                  }`}
                  style={{ width: `${Math.min(100, budgetUtilization)}%` }}
                />
              </div>
              
              <div className="text-xs text-gray-500 text-center">
                {isOverBudget ? 'Over budget: ' : 'Remaining: '}
                <span className={isOverBudget ? 'text-red-600 font-medium' : 'text-gray-700'}>
                  {formatCurrency(Math.abs((task.costBudget || 0) - (task.costSpent || 0)))}
                </span>
              </div>
            </div>
          </div>

          {/* Dynamic Status & Alerts */}
          <div>
            <h3 className="text-sm font-medium mb-3 text-gray-700">Status & Actions</h3>
            <div className="space-y-3">
              {/* Dynamic Status Display */}
              <div className={`p-3 rounded-lg border-l-4 ${
                task.status === 'overdue' ? 'bg-red-50 border-red-500' :
                task.status === 'at-risk' ? 'bg-orange-50 border-orange-500' :
                task.status === 'active' ? 'bg-blue-50 border-blue-500' :
                task.status === 'completed-on-time' ? 'bg-green-50 border-green-500' :
                'bg-gray-50 border-gray-300'
              }`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Current Status</span>
                  <Badge className={`text-xs rounded-full ${getStatusColor(task.status)}`}>
                    {getStatusLabel(task.status)}
                  </Badge>
                </div>
                
                {/* Alert Messages for Critical Statuses */}
                {task.status === 'overdue' && (
                  <div className="mt-2 text-sm text-red-700 font-medium flex items-center">
                    <AlertTriangle className="mr-1.5 h-4 w-4 text-red-600" />
                    ALERT: Activity is past deadline and requires immediate attention
                  </div>
                )}
                
                {task.status === 'at-risk' && (
                  <div className="mt-2 text-sm text-orange-700 font-medium flex items-center">
                    <Clock className="mr-1.5 h-4 w-4 text-orange-600" />
                    WARNING: Deadline approaching within 7 days
                  </div>
                )}
              </div>
              
              {/* Next Step with Dynamic Styling */}
              {task.nextStep && (
                <div className={`p-3 rounded-lg ${
                  task.status === 'overdue' ? 'bg-red-50 border border-red-200' :
                  task.status === 'at-risk' ? 'bg-orange-50 border border-orange-200' :
                  'bg-blue-50 border border-blue-200'
                }`}>
                  <div className="text-xs text-gray-500 uppercase tracking-wide mb-1">Recommended Action</div>
                  <div className={`text-sm font-medium ${
                    task.status === 'overdue' ? 'text-red-700' :
                    task.status === 'at-risk' ? 'text-orange-700' :
                    'text-blue-700'
                  }`}>
                    {task.nextStep}
                  </div>
                </div>
              )}
              
              {/* Progress Note */}
              {task.lastNote && (
                <div className="text-sm p-2 bg-white rounded border border-gray-200">
                  <span className="text-xs text-gray-500 uppercase tracking-wide">Latest Update</span>
                  <div className="mt-1 text-gray-700">{task.lastNote}</div>
                </div>
              )}
            </div>
          </div>

          {/* Dependencies (Project Progress tab only) */}
          {(task.predecessors?.length || task.successors?.length) && (
            <div className="border border-gray-200 p-3 rounded-lg">
              <h3 className="text-sm font-medium text-gray-700 mb-3">Dependencies</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Predecessors */}
                {task.predecessors?.length ? (
                  <div>
                    <div className="text-xs font-semibold text-gray-600 mb-2">Predecessors</div>
                    <div className="space-y-2">
                      {task.predecessors.map((p) => (
                        <div key={`pred-${p.id}`} className="flex items-center justify-between text-sm p-2 bg-white rounded border border-gray-200">
                          <div className="truncate">
                            <div className="truncate text-gray-800" title={p.title}>{p.title}</div>
                            <div className="text-xs text-gray-500">Due: {formatDate(p.targetDate)}</div>
                          </div>
                          <Badge className={`text-xs ml-2 ${getStatusColor(p.status)}`}>{getStatusLabel(p.status)}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
                {/* Successors */}
                {task.successors?.length ? (
                  <div>
                    <div className="text-xs font-semibold text-gray-600 mb-2">Successors</div>
                    <div className="space-y-2">
                      {task.successors.map((s) => (
                        <div key={`succ-${s.id}`} className="flex items-center justify-between text-sm p-2 bg-white rounded border border-gray-200">
                          <div className="truncate">
                            <div className="truncate text-gray-800" title={s.title}>{s.title}</div>
                            <div className="text-xs text-gray-500">Due: {formatDate(s.targetDate)}</div>
                          </div>
                          <Badge className={`text-xs ml-2 ${getStatusColor(s.status)}`}>{getStatusLabel(s.status)}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
