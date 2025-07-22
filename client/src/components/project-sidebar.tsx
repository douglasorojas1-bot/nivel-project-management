import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TriangleAlert, Info, Plus, Receipt, Calendar, FileText, Zap, TrendingUp, Settings, CheckCircle } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { TaskListEfficient } from "./task-list-efficient";
import { RiskAlertsDrawer } from "./risk-alerts-drawer";
import { PortfolioTeaser } from "./portfolio-teaser";
import { AIAnalysisDialog } from "./ai-analysis-dialog";
import { RiskManagementCenter } from "./risk-management-center";
import { usePortfolioData } from "@/hooks/use-portfolio-data";

interface ProjectSidebarProps {
  project: Project;
  tasks: Task[];
  riskCounts: { Critical: number; High: number; Medium: number };
  onAddTask: () => void;
  onLogExpense: () => void;
  onUpdateProgress: () => void;
  onGenerateReport: () => void;
  onFilterByTrade?: (trade: string) => void;
}

export function ProjectSidebar({ project, tasks, riskCounts, onAddTask, onLogExpense, onUpdateProgress, onGenerateReport, onFilterByTrade }: ProjectSidebarProps) {
  const [isRiskDrawerOpen, setIsRiskDrawerOpen] = useState(false);
  const [isAIDialogOpen, setIsAIDialogOpen] = useState(false);
  
  // CENTRALIZED PORTFOLIO DATA - ELIMINATES ALL HARDCODED VALUES
  const { portfolioMetrics, isLoading: portfolioLoading } = usePortfolioData();
  
  const totalSpent = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || "0"), 0);
  const totalBudget = parseFloat(project.totalBudget);
  const remainingBudget = totalBudget - totalSpent;
  const daysRemaining = getDaysRemaining(project.endDate.toString());

  const handleRiskDrawerOpen = () => {
    setIsRiskDrawerOpen(true);
  };

  const handleFilterByTrade = (trade: string) => {
    if (onFilterByTrade) {
      onFilterByTrade(trade);
    }
    setIsRiskDrawerOpen(false);
  };

  // Show loading state if portfolio data isn't ready
  if (portfolioLoading || !portfolioMetrics) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse">
          <div className="h-48 bg-gray-200 rounded-lg"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Risk Management Center - HIGHEST PRIORITY: Critical alerts need immediate attention */}
      <RiskManagementCenter 
        tasks={tasks} 
        riskCounts={riskCounts}
        onOpenDrawer={handleRiskDrawerOpen}
      />

      {/* 2. Portfolio Health Summary - CONTEXT: Overall portfolio performance after seeing risks */}
      <PortfolioTeaser
        totalProjects={portfolioMetrics.totalProjects}
        activeProjects={portfolioMetrics.activeProjects}
        highRiskCount={portfolioMetrics.highRiskCount}
        averageSPI={portfolioMetrics.averageSPI}
        averageCPI={portfolioMetrics.averageCPI}
        averageProgress={portfolioMetrics.averageProgress}
        onAIInsights={() => setIsAIDialogOpen(true)}
        onVarianceModal={(varianceType) => {
          setIsRiskDrawerOpen(true);
        }}
      />

      {/* 3. Project Summary - DETAILS: Current project specifics for informed decisions */}
      <Card className="shadow-soft">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-hierarchy-primary text-base">
            <Info className="h-4 w-4 text-muted-foreground" />
            Project Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between items-center text-sm">
            <span className="text-hierarchy-secondary">Budget Used</span>
            <span className="font-medium text-hierarchy-primary">
              {formatCurrency(totalSpent)} / {formatCurrency(totalBudget)}
            </span>
          </div>
          
          <div className="flex justify-between items-center text-sm">
            <span className="text-hierarchy-secondary">Remaining</span>
            <span className={`font-medium ${remainingBudget >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {formatCurrency(remainingBudget)}
            </span>
          </div>
          
          <div className="flex justify-between items-center text-sm">
            <span className="text-hierarchy-secondary">Days Remaining</span>
            <Badge variant={daysRemaining <= 30 ? "destructive" : "secondary"} className="text-xs">
              {daysRemaining} days
            </Badge>
          </div>
          
          <div className="flex justify-between items-center text-sm">
            <span className="text-hierarchy-secondary">Active Tasks</span>
            <span className="font-medium text-hierarchy-primary">
              {tasks.filter(task => task.status === 'active' || task.status === 'at-risk').length} of {tasks.length}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* 4. Quick Actions - TOOLS: Action buttons at bottom for easy access when needed */}
      <Card className="shadow-soft">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-hierarchy-primary text-base">
            <Zap className="h-4 w-4 text-muted-foreground" />
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={onAddTask} variant="outline" size="sm" className="w-full justify-start">
            <Plus className="mr-2 h-4 w-4" />
            Add Task
          </Button>
          <Button onClick={onLogExpense} variant="outline" size="sm" className="w-full justify-start">
            <Receipt className="mr-2 h-4 w-4" />
            Log Expense
          </Button>
          <Button onClick={onUpdateProgress} variant="outline" size="sm" className="w-full justify-start">
            <TrendingUp className="mr-2 h-4 w-4" />
            Update Progress
          </Button>
          <Button onClick={onGenerateReport} variant="outline" size="sm" className="w-full justify-start">
            <FileText className="mr-2 h-4 w-4" />
            Generate Report
          </Button>
        </CardContent>
      </Card>

      {/* Risk Alerts Drawer */}
      <RiskAlertsDrawer 
        isOpen={isRiskDrawerOpen}
        onOpenChange={setIsRiskDrawerOpen}
        tasks={tasks}
        onFilterByTrade={handleFilterByTrade}
      />

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog
        open={isAIDialogOpen}
        onOpenChange={setIsAIDialogOpen}
        pageType="dashboard"
        project={project}
        tasks={tasks}
      />
    </div>
  );
}