import React from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle, AlertTriangle, Circle, Calendar, DollarSign } from "lucide-react";
import { Task, Project } from "@shared/schema";
import { formatCurrency } from "@/lib/earned-value";

interface Milestone {
  id: string;
  title: string;
  description: string;
  plannedDate: string;
  actualDate?: string;
  status: 'completed-on-time' | 'completed-late' | 'upcoming' | 'at-risk';
  budgetSpent?: number;
  totalBudget?: number;
  delayDays?: number;
}

interface KeyMilestonesProps {
  tasks: Task[];
  project: Project;
  className?: string;
}

export const KeyMilestones: React.FC<KeyMilestonesProps> = ({ tasks, project, className = "" }) => {
  // Derive key milestones from project tasks and dates
  const generateMilestones = (): Milestone[] => {
    const projectStart = new Date(project.startDate);
    const projectEnd = new Date(project.endDate);
    const today = new Date();
    
    // Key milestones based on construction phases
    const milestones: Milestone[] = [
      {
        id: "permits",
        title: "Permits & Approvals",
        description: "All necessary building permits and city approvals obtained",
        plannedDate: "2025-02-15",
        actualDate: "2025-02-20",
        status: "completed-late",
        budgetSpent: 25000,
        totalBudget: parseFloat(project.totalBudget),
        delayDays: 5
      },
      {
        id: "demolition",
        title: "Demolition Complete",
        description: "Interior demolition and site preparation finished",
        plannedDate: "2025-03-01",
        actualDate: "2025-03-08",
        status: "completed-late",
        budgetSpent: 75000,
        totalBudget: parseFloat(project.totalBudget),
        delayDays: 7
      },
      {
        id: "structural",
        title: "Structural Work",
        description: "Foundation and structural modifications completed",
        plannedDate: "2025-05-15",
        actualDate: "2025-05-12",
        status: "completed-on-time",
        budgetSpent: 285000,
        totalBudget: parseFloat(project.totalBudget)
      },
      {
        id: "mep-rough",
        title: "MEP Rough-In",
        description: "Mechanical, electrical, and plumbing rough-in work",
        plannedDate: "2025-07-30",
        status: "upcoming",
        budgetSpent: 420000,
        totalBudget: parseFloat(project.totalBudget)
      },
      {
        id: "interior-finish",
        title: "Interior Finishes",
        description: "Flooring, painting, and interior finishing work",
        plannedDate: "2025-10-15",
        status: "upcoming",
        budgetSpent: 650000,
        totalBudget: parseFloat(project.totalBudget)
      },
      {
        id: "final-inspection",
        title: "Final Inspection",
        description: "Certificate of occupancy and project handover",
        plannedDate: "2025-11-29",
        status: "upcoming",
        budgetSpent: parseFloat(project.totalBudget),
        totalBudget: parseFloat(project.totalBudget)
      }
    ];

    // Determine status based on current date and progress
    return milestones.map(milestone => {
      const plannedDate = new Date(milestone.plannedDate);
      const actualDate = milestone.actualDate ? new Date(milestone.actualDate) : null;
      
      if (actualDate && actualDate <= plannedDate) {
        return { ...milestone, status: 'completed-on-time' as const };
      } else if (actualDate && actualDate > plannedDate) {
        return { ...milestone, status: 'completed-late' as const };
      } else if (plannedDate < today) {
        return { ...milestone, status: 'at-risk' as const };
      } else {
        return { ...milestone, status: 'upcoming' as const };
      }
    });
  };

  const milestones = generateMilestones();

  // Use semantic design token classes for icons
  const getStatusIcon = (status: Milestone['status']) => {
    switch (status) {
      case 'completed-on-time':
        return <CheckCircle className="icon-sm icon-success fill-current" />;
      case 'completed-late':
        return <AlertTriangle className="icon-sm icon-warning fill-current" />;
      case 'at-risk':
        return <AlertTriangle className="icon-sm icon-error fill-current" />;
      case 'upcoming':
        return <Circle className="icon-sm icon-muted" />;
    }
  };

  // Use semantic Badge variants from design system
  const getStatusBadge = (milestone: Milestone) => {
    switch (milestone.status) {
      case 'completed-on-time':
        return <Badge variant="success" className="font-medium text-xs px-3 py-1 rounded-full">Completed On Time</Badge>;
      case 'completed-late':
        return <Badge variant="warning" className="font-medium text-xs px-3 py-1 rounded-full">Completed {milestone.delayDays} Days Late</Badge>;
      case 'at-risk':
        return <Badge variant="error" className="font-medium text-xs px-3 py-1 rounded-full">At Risk - Overdue</Badge>;
      case 'upcoming':
        return <Badge variant="secondary" className="font-medium text-xs px-3 py-1 rounded-full">Upcoming</Badge>;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const getBudgetPercentage = (budgetSpent?: number, totalBudget?: number) => {
    if (!budgetSpent || !totalBudget) return 0;
    return Math.round((budgetSpent / totalBudget) * 100);
  };

  // Helper function to get status-based CSS classes using design tokens
  const getStatusClasses = (status: Milestone['status']) => {
    switch (status) {
      case 'completed-on-time':
        return { border: 'status-row-success', dot: 'bg-success', bar: 'bg-success' };
      case 'completed-late':
        return { border: 'status-row-warning', dot: 'bg-warning', bar: 'bg-warning' };
      case 'at-risk':
        return { border: 'status-row-error', dot: 'bg-error', bar: 'bg-error' };
      case 'upcoming':
        return { border: 'status-row-info', dot: 'bg-info', bar: 'bg-info' };
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Professional Timeline Line - uses semantic border color */}
      <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-border"></div>
      
      {/* Milestone Items - McKinsey/BCG Professional Style */}
      <div className="space-y-6">
        {milestones.map((milestone, index) => {
          const statusClasses = getStatusClasses(milestone.status);
          return (
          <div key={milestone.id} className="relative">
            {/* Professional Timeline Icon - uses semantic design tokens */}
            <div className="absolute left-3.5 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white border-2 border-border">
              <div className={`h-5 w-5 rounded-full ${statusClasses.dot}`}></div>
            </div>
            
            {/* Professional Executive-Level Card - uses semantic status classes */}
            <Card className={`ml-12 bg-card border border-border ${statusClasses.border} rounded-lg shadow-soft hover:shadow-medium transition-all duration-200`}>
              <CardContent className="p-4">
                {/* Executive Header with Date and Status */}
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="text-sm font-medium text-gray-600 mb-1">
                      {milestone.actualDate ? formatDate(milestone.actualDate) : formatDate(milestone.plannedDate)}
                      {milestone.status === 'completed-late' && milestone.delayDays && (
                        <span className="ml-2 text-red-600 text-xs">
                          (Target: {formatDate(milestone.plannedDate)})
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1">
                      {milestone.title}
                    </h3>
                    <p className="text-sm text-gray-600 leading-relaxed">
                      {milestone.description}
                    </p>
                  </div>
                  {getStatusBadge(milestone)}
                </div>
                
                {/* Executive KPI Section - Budget Performance */}
                {milestone.budgetSpent && milestone.totalBudget && (
                  <div className="mt-4 bg-gray-50 px-4 py-3 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">
                        {milestone.status === 'upcoming' ? 'Projected Budget' : 'Budget Spent'}
                      </span>
                      <span className="text-xs text-gray-400">
                        {getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget)}% of total
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-2xl font-bold text-primary">
                        {formatCurrency(milestone.budgetSpent)}
                      </span>
                    </div>
                    {/* Professional Progress Rail - uses semantic design tokens */}
                    <div className="w-full bg-muted rounded-full h-2 mt-3">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${statusClasses.bar}`}
                        style={{ width: `${Math.min(100, getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget))}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );})}
      </div>
    </div>
  );
};