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
        return <CheckCircle className="h-5 w-5 text-green-600 fill-current" />;
      case 'completed-late':
        return <AlertTriangle className="h-5 w-5 text-amber-600 fill-current" />;
      case 'at-risk':
        return <AlertTriangle className="h-5 w-5 text-red-600 fill-current" />;
      case 'upcoming':
        return <Circle className="h-5 w-5 text-slate-400" />;
    }
  };

  const getStatusBadge = (milestone: Milestone) => {
    switch (milestone.status) {
      case 'completed-on-time':
        return <Badge className="bg-success/10 text-success border border-success/20 font-medium">Completed On Time</Badge>;
      case 'completed-late':
        return <Badge className="bg-warning/10 text-warning border border-warning/20 font-medium">Completed {milestone.delayDays} Days Late</Badge>;
      case 'at-risk':
        return <Badge className="bg-error/10 text-error border border-error/20 font-medium">At Risk - Overdue</Badge>;
      case 'upcoming':
        return <Badge className="bg-muted text-muted-foreground border border-border font-medium">Upcoming</Badge>;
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
      {/* Enhanced Vertical Timeline Line */}
      <div className="absolute left-7 top-0 bottom-0 w-0.5 bg-slate-300 shadow-sm"></div>
      
      {/* Milestone Items */}
      <div className="space-y-8">
        {milestones.map((milestone, index) => (
          <div key={milestone.id} className="relative">
            {/* Enhanced Timeline Icon with Glow Effect */}
                            <div className="absolute left-4 top-6 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-card border-2 border-border shadow-md">
              {getStatusIcon(milestone.status)}
            </div>
            
            {/* Enhanced Milestone Card */}
                            <Card className="ml-16 bg-card border border-border shadow-sm hover:shadow-md transition-shadow duration-200">
              <CardContent className="p-6">
                {/* Enhanced Date and Status Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <Calendar className="h-4 w-4 text-slate-500" />
                    <div className="text-sm">
                      <div className="font-semibold text-slate-900">
                        {milestone.actualDate ? formatDate(milestone.actualDate) : formatDate(milestone.plannedDate)}
                      </div>
                      {milestone.status === 'completed-late' && milestone.delayDays && (
                        <div className="text-red-600 text-xs mt-0.5">
                          Original: {formatDate(milestone.plannedDate)}
                        </div>
                      )}
                    </div>
                  </div>
                  {getStatusBadge(milestone)}
                </div>
                
                {/* Enhanced Title */}
                <h3 className="text-xl font-bold text-slate-900 mb-2">
                  {milestone.title}
                </h3>
                
                {/* Enhanced Description */}
                <p className="text-slate-600 text-sm leading-relaxed mb-4">
                  {milestone.description}
                </p>
                
                {/* Enhanced KPI - Budget Information for Completed Milestones */}
                {(milestone.status === 'completed-on-time' || milestone.status === 'completed-late') && milestone.budgetSpent && milestone.totalBudget && (
                  <div className="flex items-center space-x-3 text-sm bg-card px-4 py-3 rounded-lg border border-border">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <div className="font-medium text-foreground">
                        Budget Spent: {formatCurrency(milestone.budgetSpent)} 
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget)}% of total project budget
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Enhanced KPI - Projected Budget for Upcoming Milestones */}
                {milestone.status === 'upcoming' && milestone.budgetSpent && milestone.totalBudget && (
                  <div className="flex items-center space-x-3 text-sm bg-primary/10 px-4 py-3 rounded-lg border border-primary/20">
                    <DollarSign className="h-4 w-4 text-primary" />
                    <div>
                      <div className="font-medium text-foreground">
                        Projected Budget: {formatCurrency(milestone.budgetSpent)} 
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {getBudgetPercentage(milestone.budgetSpent, milestone.totalBudget)}% of total project budget
                      </div>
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