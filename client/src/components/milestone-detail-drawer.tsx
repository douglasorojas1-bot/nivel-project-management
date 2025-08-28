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

interface SimpleMilestone {
  id: string;
  title: string;
  phaseId?: string;
  status: Status;
  targetDate: string;       // ISO
  forecastDate?: string;    // when not completed
  actualDate?: string;      // when completed
  daysVariance: number;     // + late, - early (one rule everywhere)
  costBudget?: number;
  costCommitted?: number;   // NEW (optional)
  costSpent?: number;
  costExposure?: number;    // NEW (optional, pending COs)
  health: 'healthy'|'concern'|'critical';
  blockers?: SimpleBlocker[];
  risks?: { id: string; name: string; severity: 'low'|'med'|'high'}[];
  predecessors?: { id: string; name: string; status: 'late'|'on-time'; daysVariance?: number }[];
  nextMilestone?: { id: string; title: string; date: string; risk?: 'low'|'med'|'high' };
  lastUpdated?: string;
  lastNote?: string;
  attachment?: { id: string; name: string; url: string } | null;
  phase?: string;
  description?: string;
  budgetSpent?: number; // Backward compatibility
}

interface SimpleBlocker {
  description: string;
  owner: string;
  dueDate: string;          // ISO
}

interface MilestoneDetailDrawerProps {
  milestone: SimpleMilestone | any | null;
  isOpen: boolean;
  onClose: () => void;
}

// Single-source helpers (used by banner & drawer)
const computeVarianceDays = (m: SimpleMilestone): number => {
  return m.daysVariance || 0;
};

const budgetVariance = (m: SimpleMilestone): number => {
  const spent = m.costSpent ?? m.budgetSpent ?? 0;
  const budget = m.costBudget ?? 0;
  return spent - budget;
};

const statusDateLabel = (m: SimpleMilestone): {label: 'Actual'|'Forecast'|'Target', value: string} => {
  if (m.actualDate) {
    return {label: 'Actual', value: m.actualDate};
  }
  if (m.forecastDate) {
    return {label: 'Forecast', value: m.forecastDate};
  }
  return {label: 'Target', value: m.targetDate};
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

export default function MilestoneDetailDrawer({ milestone, isOpen, onClose }: MilestoneDetailDrawerProps) {
  if (!milestone || !isOpen) {
    return null;
  }

  // Convert legacy milestone format to new format if needed
  const normalizedMilestone: SimpleMilestone = {
    id: milestone.id?.toString() || '0',
    title: milestone.title,
    phaseId: milestone.phase,
    status: normalizeStatus(milestone.status || 'upcoming'),
    targetDate: milestone.targetDate,
    forecastDate: milestone.forecastDate,
    actualDate: milestone.actualDate,
    daysVariance: milestone.daysVariance || (() => {
      if (!milestone.actualDate || !milestone.targetDate) return 0;
      const target = new Date(milestone.targetDate).getTime();
      const actual = new Date(milestone.actualDate).getTime();
      return Math.ceil((actual - target) / (1000 * 60 * 60 * 24));
    })(),
    costBudget: milestone.costBudget || (milestone.budgetSpent ? milestone.budgetSpent * 1.2 : 150000),
    costCommitted: milestone.costCommitted,
    costSpent: milestone.costSpent || milestone.budgetSpent || 0,
    costExposure: milestone.costExposure,
    health: milestone.health || (milestone.status?.includes('late') ? 'critical' : 'healthy'),
    blockers: milestone.blockers || [
      // Sample data based on milestone
      ...(milestone.status === 'in-progress' ? [{
        description: 'Electrical re-inspection',
        owner: 'J. Martinez',
        dueDate: '2025-09-01'
      }] : [])
    ],
    risks: milestone.risks || [
      // Sample risks based on milestone status
      ...(milestone.status?.includes('late') || milestone.health === 'critical' ? [{
        id: '1',
        name: 'Schedule delay impact',
        severity: 'high' as const
      }] : [])
    ],
    predecessors: milestone.predecessors || [
      ...(milestone.title.includes('MEP') ? [{
        id: '1',
        name: 'Structural steel',
        status: 'late' as const,
        daysVariance: 3
      }, {
        id: '2', 
        name: 'Concrete core',
        status: 'on-time' as const
      }] : [])
    ],
    nextMilestone: milestone.nextMilestone || (milestone.title.includes('Interior Finishes') ? {
      id: '3',
      title: 'Final Inspection',
      date: '2025-11-01',
      risk: 'med' as const
    } : {
      id: '2',
      title: 'Interior Finishes Complete',
      date: '2025-10-15',
      risk: 'med' as const
    }),
    lastUpdated: milestone.lastUpdated || '2025-08-10',
    lastNote: milestone.lastNote || 'Progress tracking updated.',
    attachment: milestone.attachment || null,
    phase: milestone.phase,
    description: milestone.description
  };

  const variance = computeVarianceDays(normalizedMilestone);
  const budgetVar = budgetVariance(normalizedMilestone);
  const dateInfo = statusDateLabel(normalizedMilestone);
  
  // Generate next action
  const generateNextAction = (m: SimpleMilestone): string => {
    if (m.status === 'upcoming') {
      return 'Schedule punchlist walk-through by Oct 7';
    }
    if (m.status === 'in-progress') {
      return 'Review electrical inspection results by Sept 15';
    }
    if (m.status === 'late') {
      return 'Coordinate recovery plan with site manager';
    }
    return 'Monitor completion and prepare for next phase';
  };
  
  // Generate narrative
  const generateNarrative = (m: SimpleMilestone): string => {
    if (m.status === 'completed' && variance > 0) {
      return `Completed ${variance} days late due to permit reschedule. Forecast finish holds for next phase.`;
    }
    if (m.status === 'completed' && variance === 0) {
      return `Completed on schedule. All dependencies met for next phase.`;
    }
    if (m.status === 'in-progress') {
      return `Currently in progress. Tracking ${variance === 0 ? 'on schedule' : variance > 0 ? `${variance} days behind` : `${Math.abs(variance)} days ahead`}.`;
    }
    if (m.status === 'late') {
      return `Milestone behind schedule. Recovery actions being coordinated.`;
    }
    if (m.status === 'upcoming') {
      return `Scheduled to begin. All prerequisites are being tracked.`;
    }
    return `Status monitoring continues.`;
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="right" className="w-[480px] sm:w-[576px] sm:max-w-[576px] lg:w-[672px] lg:max-w-[672px] overflow-y-auto">
        {/* 1) Header (sticky) */}
        <div className="sticky top-0 bg-background border-b pb-4 mb-6 z-10">
          <SheetHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <SheetTitle className="text-xl font-semibold">{normalizedMilestone.title}</SheetTitle>
                {normalizedMilestone.phase && (
                  <Badge variant="outline" className="text-xs">{normalizedMilestone.phase}</Badge>
                )}
                <Badge variant={normalizedMilestone.status === 'late' || normalizedMilestone.health === 'critical' ? 'destructive' : 
                              normalizedMilestone.status === 'completed' ? 'secondary' : 'default'}>
                  {normalizedMilestone.status === 'upcoming' ? 'Upcoming' :
                   normalizedMilestone.status === 'in-progress' ? 'In Progress' :
                   normalizedMilestone.status === 'late' ? 'Late' :
                   normalizedMilestone.status === 'completed' ? 'Completed' : normalizedMilestone.status}
                </Badge>
              </div>
            </div>
            
            {/* Narrative line */}
            <p className="text-sm text-muted-foreground mt-2">
              {generateNarrative(normalizedMilestone)}
            </p>
            
            {/* Micro-chips with variance and target */}
            <div className="flex items-center gap-3 mt-3">
              <Badge variant={variance > 0 ? 'destructive' : variance < 0 ? 'secondary' : 'outline'} className="text-xs">
                {normalizedMilestone.status === 'upcoming' ? 'Upcoming' :
                 normalizedMilestone.status === 'in-progress' ? 'In Progress' :
                 normalizedMilestone.status === 'late' ? 'Late' :
                 normalizedMilestone.status === 'completed' ? 'Completed' : 'On time'}
                {variance !== 0 && (
                  <span className="ml-1">
                    {formatVarianceWithDates(variance, normalizedMilestone.actualDate, normalizedMilestone.forecastDate, normalizedMilestone.targetDate)}
                  </span>
                )}
              </Badge>
              <Badge variant="outline" className="text-xs">
                {dateInfo.label}: {formatDate(dateInfo.value)}
              </Badge>
            </div>
            
            {/* Target date line */}
            <div className="text-xs text-muted-foreground mt-2">
              Target: {formatDate(normalizedMilestone.targetDate)}
            </div>
          </SheetHeader>
        </div>

        <div className="space-y-6">
          {/* 2) Timeline strip (visual proof) */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-sm font-medium mb-3">Timeline</h3>
            <div className="relative">
              <div className="h-2 bg-gray-200 rounded-full relative overflow-hidden">
                {/* Timeline markers */}
                <div className="absolute top-0 left-1/4 w-1 h-full bg-gray-400" title="Target" />
                {normalizedMilestone.forecastDate && (
                  <div className="absolute top-0 left-1/2 w-1 h-full bg-blue-400" title="Forecast" />
                )}
                {normalizedMilestone.actualDate && (
                  <div className="absolute top-0 right-1/4 w-1 h-full bg-green-600" title="Actual" />
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-2 text-center">
                Target {formatDate(normalizedMilestone.targetDate)}
                {normalizedMilestone.actualDate && ` → Actual ${formatDate(normalizedMilestone.actualDate)} (${formatVariance(variance)})`}
              </div>
            </div>
          </div>

          {/* 3) Budget snapshot (simple, complete) */}
          <div>
            <h3 className="text-sm font-medium mb-3">Budget Snapshot</h3>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Budget:</span>
                <span className="text-sm font-medium">${(normalizedMilestone.costBudget || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Spent:</span>
                <span className="text-sm font-medium">${(normalizedMilestone.costSpent || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Variance:</span>
                <span className={`text-sm font-medium ${
                  budgetVar > 0 ? 'text-red-600' : 'text-green-600'
                }`}>
                  ${Math.abs(budgetVar).toLocaleString()} ({budgetVar > 0 ? 'over' : 'under'} budget)
                </span>
              </div>
              {/* Green progress line */}
              <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                <div 
                  className="bg-green-500 h-2 rounded-full" 
                  style={{ 
                    width: `${Math.min(100, Math.max(0, ((normalizedMilestone.costSpent || 0) / (normalizedMilestone.costBudget || 1)) * 100))}%` 
                  }}
                />
              </div>
            </div>
          </div>

          {/* 4) Risk & blockers */}
          <div>
            <h3 className="text-sm font-medium mb-3">Risk & Blockers</h3>
            {normalizedMilestone.risks && normalizedMilestone.risks.length > 0 ? (
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">Top risks (max 2):</div>
                {normalizedMilestone.risks.slice(0, 2).map((risk) => (
                  <div key={risk.id} className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${
                      risk.severity === 'high' ? 'bg-red-500' :
                      risk.severity === 'med' ? 'bg-yellow-500' : 'bg-green-500'
                    }`} />
                    <span className="text-sm">{risk.name}</span>
                  </div>
                ))}
              </div>
            ) : null}
            
            {normalizedMilestone.blockers && normalizedMilestone.blockers.length > 0 ? (
              <div className="mt-3">
                <div className="text-xs text-muted-foreground mb-2">Blockers (max 3):</div>
                <ul className="space-y-1">
                  {normalizedMilestone.blockers.slice(0, 3).map((blocker, index) => (
                    <li key={index} className="text-sm flex justify-between">
                      <span>• {blocker.description}</span>
                      <span className="text-muted-foreground text-xs">
                        {blocker.owner} • {formatDate(blocker.dueDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            
            {(!normalizedMilestone.risks || normalizedMilestone.risks.length === 0) && 
             (!normalizedMilestone.blockers || normalizedMilestone.blockers.length === 0) && (
              <div className="text-sm text-muted-foreground">No active risks or blockers.</div>
            )}
          </div>

          {/* 5) Dependencies (why this could slip) */}
          <div>
            <h3 className="text-sm font-medium mb-3">Dependencies</h3>
            {normalizedMilestone.predecessors && normalizedMilestone.predecessors.length > 0 ? (
              <div className="space-y-2">
                <div className="text-xs text-muted-foreground">Predecessors (max 2):</div>
                <div className="text-sm">
                  {normalizedMilestone.predecessors.slice(0, 2).map((pred, index) => (
                    <span key={pred.id}>
                      {pred.name} ({pred.status === 'late' ? `late by ${pred.daysVariance}d` : 'on time'})
                      {index < normalizedMilestone.predecessors!.slice(0, 2).length - 1 && ' • '}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            
            {normalizedMilestone.nextMilestone && !normalizedMilestone.nextMilestone.title.includes(normalizedMilestone.title.split(' ')[0]) && (
              <div className="mt-3">
                <div className="text-xs text-muted-foreground">Next milestone:</div>
                <div className="text-sm flex items-center gap-2">
                  <span>{normalizedMilestone.nextMilestone.title}</span>
                  <span className="text-muted-foreground">{formatDate(normalizedMilestone.nextMilestone.date)}</span>
                  {normalizedMilestone.nextMilestone.risk && (
                    <Badge variant={normalizedMilestone.nextMilestone.risk === 'high' ? 'destructive' : 
                                  normalizedMilestone.nextMilestone.risk === 'med' ? 'secondary' : 'outline'} 
                           className="text-xs">
                      {normalizedMilestone.nextMilestone.risk} risk
                    </Badge>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 6) Notes & activity */}
          <div>
            <h3 className="text-sm font-medium mb-3">Notes & Activity</h3>
            <div className="space-y-2">
              <div className="text-sm text-muted-foreground">
                Last update: {formatDate(normalizedMilestone.lastUpdated || '2025-08-10')} by A. Gomez
              </div>
              {normalizedMilestone.lastNote && (
                <div className="text-sm">
                  {normalizedMilestone.lastNote.length > 60 ? 
                   `${normalizedMilestone.lastNote.substring(0, 60)}...` : 
                   normalizedMilestone.lastNote}
                  <button className="text-blue-600 hover:underline ml-2 text-xs">
                    View all updates
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 7) Attachments (optional) */}
          {normalizedMilestone.attachment && (
            <div>
              <h3 className="text-sm font-medium mb-3">Attachments</h3>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span className="text-sm">{normalizedMilestone.attachment.name}</span>
                </div>
                <Button size="sm" variant="outline">
                  Open
                </Button>
              </div>
            </div>
          )}

          {/* 8) Actions (primary → secondary) */}
          <div className="pt-4 border-t">
            {/* Next action line */}
            <p className="text-sm text-muted-foreground mb-3">
              {generateNextAction(normalizedMilestone)}
            </p>
            <div className="flex gap-3">
              <Button size="sm" className="flex-1">
                Create Action
              </Button>
              <Button variant="outline" size="sm" className="flex-1">
                Send Update
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}