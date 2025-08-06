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

  const getStatusIcon = (status: Milestone['status']) => {
    switch (status) {
      case 'completed-on-time':
        return <CheckCircle className="h-4 w-4 text-green-600 fill-current" />;
      case 'completed-late':
        return <AlertTriangle className="h-4 w-4 text-amber-600 fill-current" />;
      case 'at-risk':
        return <AlertTriangle className="h-4 w-4 text-red-600 fill-current" />;
      case 'upcoming':
        return <Circle className="h-4 w-4 text-slate-400" />;
    }
  };

  const getStatusBadge = (milestone: Milestone) => {
    switch (milestone.status) {
      case 'completed-on-time':
        return <Badge className="bg-green-50 text-green-700 border border-green-200 font-medium text-xs px-3 py-1 rounded-full">Completed On Time</Badge>;
      case 'completed-late':
        return <Badge className="bg-orange-50 text-orange-700 border border-orange-200 font-medium text-xs px-3 py-1 rounded-full">Completed {milestone.delayDays} Days Late</Badge>;
      case 'at-risk':
        return <Badge className="bg-red-50 text-red-700 border border-red-200 font-medium text-xs px-3 py-1 rounded-full">At Risk - Overdue</Badge>;
      case 'upcoming':
        return <Badge className="bg-gray-50 text-gray-600 border border-gray-200 font-medium text-xs px-3 py-1 rounded-full">Upcoming</Badge>;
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

  // Helper function to get left border color accent based on status
  const getLeftBorderColor = (status: Milestone['status']) => {
    switch (status) {
      case 'completed-on-time':
        return 'border-l-green-500';
      case 'completed-late':
        return 'border-l-orange-500';
      case 'at-risk':
        return 'border-l-red-500';
      case 'upcoming':
        return 'border-l-blue-500';
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Professional Timeline Line */}
      <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gray-300"></div>
      
      {/* Milestone Items - McKinsey/BCG Professional Style */}
      <div className="space-y-6">
        {milestones.map((milestone, index) => (
          <div key={milestone.id} className="relative">
            {/* Professional Timeline Icon */}
            <div className="absolute left-3.5 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-white border-2 border-gray-300">
              <div className={`h-5 w-5 rounded-full ${
                milestone.status === 'completed-on-time' ? 'bg-green-500' :
                milestone.status === 'completed-late' ? 'bg-orange-500' :
                milestone.status === 'at-risk' ? 'bg-red-500' : 'bg-blue-500'
              }`}></div>
            </div>
            
            {/* Professional Executive-Level Card */}
            <Card className={`ml-12 bg-white border border-gray-200 border-l-4 ${getLeftBorderColor(milestone.status)} rounded-lg shadow-sm hover:shadow-md transition-all duration-200`}>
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
                      <span className="text-2xl font-bold" style={{color: '#001F3F'}}>
                        {formatCurrency(milestone.budgetSpent)}
                      </span>
                    </div>
                    {/* Professional Progress Rail */}
                    <div className="w-full bg-gray-200 rounded-full h-2 mt-3">
                      <div 
                        className={`h-2 rounded-full transition-all duration-500 ${
                          milestone.status === 'completed-on-time' ? 'bg-green-600' :
                          milestone.status === 'completed-late' ? 'bg-orange-600' :
                          milestone.status === 'at-risk' ? 'bg-red-600' : 'bg-blue-600'
                        }`}
                        style={{ width: `${Math.min(100, getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget))}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
};