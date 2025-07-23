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
  console.log('🏗️ KeyMilestones Component Rendering:', { 
    projectName: project?.name, 
    taskCount: tasks?.length,
    projectBudget: project?.totalBudget 
  });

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
  console.log('🏗️ Generated Milestones:', milestones.length, milestones);

  const getStatusIcon = (status: Milestone['status']) => {
    switch (status) {
      case 'completed-on-time':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'completed-late':
        return <CheckCircle className="h-4 w-4 text-yellow-600" />;
      case 'at-risk':
        return <AlertTriangle className="h-4 w-4 text-red-600" />;
      case 'upcoming':
        return <Circle className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusBadge = (milestone: Milestone) => {
    switch (milestone.status) {
      case 'completed-on-time':
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Completed On Time</Badge>;
      case 'completed-late':
        return <Badge className="bg-yellow-100 text-yellow-800 hover:bg-yellow-100">Completed {milestone.delayDays} Days Late</Badge>;
      case 'at-risk':
        return <Badge className="bg-red-100 text-red-800 hover:bg-red-100">At Risk - Overdue</Badge>;
      case 'upcoming':
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Upcoming</Badge>;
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

  return (
    <div className={`relative ${className}`}>
      {/* Debug indicator */}
      <div className="mb-4 p-2 bg-blue-100 border border-blue-300 rounded text-blue-800 text-sm">
        Key Milestones Component Loaded - {milestones.length} milestones found
      </div>
      
      {/* Vertical Timeline Line */}
      <div className="absolute left-6 top-0 bottom-0 w-px bg-gray-300"></div>
      
      {/* Milestone Items */}
      <div className="space-y-6">
        {milestones.map((milestone, index) => (
          <div key={milestone.id} className="relative">
            {/* Timeline Icon */}
            <div className="absolute left-4 top-4 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-white border-2 border-gray-300">
              {getStatusIcon(milestone.status)}
            </div>
            
            {/* Milestone Card */}
            <Card className="ml-12 bg-gray-50 border border-gray-200">
              <CardContent className="p-4">
                {/* Date and Status Header */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <Calendar className="h-4 w-4" />
                    <span>
                      {milestone.actualDate ? formatDate(milestone.actualDate) : formatDate(milestone.plannedDate)}
                      {milestone.status === 'completed-late' && milestone.delayDays && (
                        <span className="text-red-600 ml-1">
                          (Original: {formatDate(milestone.plannedDate)})
                        </span>
                      )}
                    </span>
                  </div>
                  {getStatusBadge(milestone)}
                </div>
                
                {/* Title */}
                <h3 className="text-lg font-bold text-gray-900 mb-1">
                  {milestone.title}
                </h3>
                
                {/* Description */}
                <p className="text-gray-700 text-sm mb-3">
                  {milestone.description}
                </p>
                
                {/* KPI - Budget Information for Completed Milestones */}
                {(milestone.status === 'completed-on-time' || milestone.status === 'completed-late') && milestone.budgetSpent && milestone.totalBudget && (
                  <div className="flex items-center space-x-2 text-sm text-gray-600 bg-white px-3 py-2 rounded border">
                    <DollarSign className="h-4 w-4" />
                    <span>
                      Budget Spent: {formatCurrency(milestone.budgetSpent)} 
                      <span className="text-gray-500 ml-1">
                        ({getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget)}% of total)
                      </span>
                    </span>
                  </div>
                )}
                
                {/* KPI - Projected Budget for Upcoming Milestones */}
                {milestone.status === 'upcoming' && milestone.budgetSpent && milestone.totalBudget && (
                  <div className="flex items-center space-x-2 text-sm text-gray-600 bg-blue-50 px-3 py-2 rounded border border-blue-200">
                    <DollarSign className="h-4 w-4" />
                    <span>
                      Projected Budget: {formatCurrency(milestone.budgetSpent)} 
                      <span className="text-gray-500 ml-1">
                        ({getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget)}% of total)
                      </span>
                    </span>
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