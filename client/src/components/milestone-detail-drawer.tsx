import React from 'react';
import { X } from 'lucide-react';

// Improved data model based on feedback
interface SimpleMilestone {
  id: string;
  title: string;
  phase: string;
  status: 'not-started' | 'in-progress' | 'completed' | 'on-hold';
  
  // Date management (ISO format YYYY-MM-DD)
  targetDate: string;
  forecastDate?: string;
  actualDate?: string;
  
  // Budget (source data only - variance is derived)
  costBudget: number;
  costSpent: number;
  
  // Health (derived with optional override)
  healthOverride?: 'healthy' | 'concern' | 'critical';
  
  // Blockers and actions
  blockers: SimpleBlocker[];
  nextActions: ActionItem[];
}

interface SimpleBlocker {
  id: string;
  description: string;
  ownerId: string;
  dueDate: string;
  severity: 'low' | 'medium' | 'high';
}

interface ActionItem {
  id: string;
  action: string;
  urgent: boolean;
  assignedToId?: string;
}

interface MilestoneDetailDrawerProps {
  milestone: SimpleMilestone | null;
  isOpen: boolean;
  onClose: () => void;
}

// Utility functions for derived calculations
const calculateDaysVariance = (milestone: SimpleMilestone): number => {
  const targetDate = new Date(milestone.targetDate);
  const compareDate = milestone.actualDate 
    ? new Date(milestone.actualDate)
    : milestone.forecastDate 
    ? new Date(milestone.forecastDate)
    : new Date();
    
  const diffTime = compareDate.getTime() - targetDate.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const calculateCostVariance = (milestone: SimpleMilestone): number => {
  return milestone.costSpent - milestone.costBudget;
};

const calculateHealth = (milestone: SimpleMilestone): 'healthy' | 'concern' | 'critical' => {
  if (milestone.healthOverride) return milestone.healthOverride;
  
  const daysVariance = calculateDaysVariance(milestone);
  const costVariance = calculateCostVariance(milestone);
  const hasHighSeverityBlockers = milestone.blockers.some(b => b.severity === 'high');
  
  // Critical conditions
  if (daysVariance > 7 || Math.abs(costVariance) > milestone.costBudget * 0.2 || hasHighSeverityBlockers) {
    return 'critical';
  }
  
  // Concern conditions
  if (daysVariance > 2 || Math.abs(costVariance) > milestone.costBudget * 0.1 || milestone.blockers.length > 0) {
    return 'concern';
  }
  
  return 'healthy';
};

const getStatusText = (milestone: SimpleMilestone): string => {
  const daysVariance = calculateDaysVariance(milestone);
  
  if (milestone.status === 'completed') {
    if (daysVariance < 0) return `Completed ${Math.abs(daysVariance)} days early`;
    if (daysVariance > 0) return `Completed ${daysVariance} days late`;
    return 'Completed on time';
  }
  
  if (daysVariance < -2) return `Ahead of schedule by ${Math.abs(daysVariance)} days`;
  if (daysVariance > 7) return `Behind schedule by ${daysVariance} days`;
  if (daysVariance > 2) return `Running ${daysVariance} days late`;
  
  return 'On track';
};

const getCostStatusText = (milestone: SimpleMilestone): string => {
  const costVariance = calculateCostVariance(milestone);
  
  if (Math.abs(costVariance) < milestone.costBudget * 0.05) return 'On budget';
  if (costVariance > 0) return `$${Math.abs(costVariance).toLocaleString()} over budget`;
  return `$${Math.abs(costVariance).toLocaleString()} under budget`;
};

const getDisplayDate = (milestone: SimpleMilestone): { date: string; label: string } => {
  if (milestone.status === 'completed' && milestone.actualDate) {
    return { date: milestone.actualDate, label: 'COMPLETED' };
  }
  
  if (milestone.forecastDate && milestone.status !== 'completed') {
    return { date: milestone.forecastDate, label: 'FORECAST' };
  }
  
  return { date: milestone.targetDate, label: 'TARGET' };
};

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatDate = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
};

export const MilestoneDetailDrawer: React.FC<MilestoneDetailDrawerProps> = ({
  milestone,
  isOpen,
  onClose
}) => {
  console.log('MilestoneDetailDrawer render:', { milestone, isOpen });
  if (!isOpen || !milestone) {
    console.log('Drawer not rendering - isOpen:', isOpen, 'milestone:', milestone);
    return null;
  }

  const health = calculateHealth(milestone);
  const displayDate = getDisplayDate(milestone);
  const statusText = getStatusText(milestone);
  const costStatusText = getCostStatusText(milestone);

  const getHealthColor = () => {
    switch (health) {
      case 'healthy': return 'text-green-600 bg-green-100 border-green-200';
      case 'concern': return 'text-yellow-600 bg-yellow-100 border-yellow-200';
      case 'critical': return 'text-red-600 bg-red-100 border-red-200';
      default: return 'text-gray-600 bg-gray-100 border-gray-200';
    }
  };

  const getHealthIcon = () => {
    switch (health) {
      case 'healthy': return '🟢';
      case 'concern': return '🟡';
      case 'critical': return '🔴';
      default: return '⚪';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black bg-opacity-50"
        onClick={onClose}
      />
      
      {/* Drawer */}
      <div className="ml-auto w-full max-w-md bg-white shadow-xl flex flex-col h-full animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className={`p-6 border-b ${getHealthColor()}`}>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl">{getHealthIcon()}</span>
                <h2 className="text-xl font-bold">{milestone.title}</h2>
              </div>
              <p className="text-sm opacity-90">{statusText}</p>
              <p className="text-xs opacity-75 mt-1">{milestone.phase}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-white hover:bg-opacity-20 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Big Numbers */}
          <div className="p-6 space-y-6">
            {/* Date */}
            <div>
              <div className="text-sm font-medium text-gray-600 mb-1">{displayDate.label} DATE</div>
              <div className="text-3xl font-bold text-gray-900">
                {formatDate(displayDate.date)}
              </div>
            </div>
            
            {/* Budget */}
            <div>
              <div className="text-sm font-medium text-gray-600 mb-1">BUDGET STATUS</div>
              <div className="text-2xl font-bold text-gray-900">
                {formatCurrency(milestone.costSpent)} of {formatCurrency(milestone.costBudget)}
              </div>
              <div className="text-sm text-gray-600 mt-1">{costStatusText}</div>
            </div>
          </div>

          {/* Issues Section */}
          {milestone.blockers.length > 0 && (
            <div className="p-6 bg-red-50 border-t border-red-100">
              <h3 className="font-semibold text-red-800 mb-3 flex items-center gap-2">
                ⚠️ NEEDS ATTENTION
              </h3>
              <div className="space-y-2">
                {milestone.blockers.map((blocker) => (
                  <div key={blocker.id} className="text-sm text-red-700">
                    <div className="font-medium">• {blocker.description}</div>
                    <div className="text-xs text-red-600 ml-2">
                      Due: {formatDate(blocker.dueDate)} | {blocker.severity.toUpperCase()} priority
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Next Actions */}
          {milestone.nextActions.length > 0 && (
            <div className="p-6 border-t border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                📋 NEXT STEPS
              </h3>
              <div className="space-y-2">
                {milestone.nextActions.map((action) => (
                  <div key={action.id} className={`text-sm ${action.urgent ? 'text-red-700 font-medium' : 'text-gray-700'}`}>
                    <span className={action.urgent ? '🚨' : '•'}>{action.action}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MilestoneDetailDrawer;