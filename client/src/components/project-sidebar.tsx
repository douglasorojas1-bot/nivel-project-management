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
import { Project, Task } from "@shared/schema";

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
      <Card className="card-depth overflow-hidden border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="bg-gradient-to-br from-green-50/50 to-emerald-100/50 dark:from-green-800/30 dark:to-emerald-900/30 border-b border-green-200/50 dark:border-green-700/50">
          <CardTitle className="text-lg text-hierarchy-primary flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-br from-green-600 to-emerald-700 rounded-xl shadow-sm flex items-center justify-center">
                <Info className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-green-900 dark:text-green-100">Project Summary</div>
                <div className="text-xs text-green-600 dark:text-green-300 font-normal">Budget & Timeline</div>
              </div>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex justify-between items-center p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
              <span className="text-sm font-medium text-hierarchy-secondary">Budget Used</span>
              <span className="font-semibold text-hierarchy-primary">
                {formatCurrency(totalSpent)} / {formatCurrency(totalBudget)}
              </span>
            </div>
            
            <div className="flex justify-between items-center p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
              <span className="text-sm font-medium text-hierarchy-secondary">Remaining</span>
              <span className={`font-semibold ${remainingBudget >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(remainingBudget)}
              </span>
            </div>
            
            <div className="flex justify-between items-center p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
              <span className="text-sm font-medium text-hierarchy-secondary">Days Remaining</span>
              <Badge variant={daysRemaining <= 30 ? "destructive" : "secondary"} className="text-xs">
                {daysRemaining} days
              </Badge>
            </div>
            
            <div className="flex justify-between items-center p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
              <span className="text-sm font-medium text-hierarchy-secondary">Active Tasks</span>
              <span className="font-semibold text-hierarchy-primary">
                {tasks.filter(task => task.status === 'active' || task.status === 'at-risk').length} of {tasks.length}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 4. Quick Actions - TOOLS: Action buttons at bottom for easy access when needed */}
      <Card className="card-depth overflow-hidden border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="bg-gradient-to-br from-purple-50/50 to-violet-100/50 dark:from-purple-800/30 dark:to-violet-900/30 border-b border-purple-200/50 dark:border-purple-700/50">
          <CardTitle className="text-lg text-hierarchy-primary flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-br from-purple-600 to-violet-700 rounded-xl shadow-sm flex items-center justify-center">
                <Zap className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-purple-900 dark:text-purple-100">Quick Actions</div>
                <div className="text-xs text-purple-600 dark:text-purple-300 font-normal">Project Tools</div>
              </div>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 space-y-3">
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
        open={isRiskDrawerOpen}
        onOpenChange={setIsRiskDrawerOpen}
        tasks={tasks}
        projectEndDate={project.endDate}
        onFilterByTrade={handleFilterByTrade}
      />

      {/* AI Analysis Dialog */}
      <AIAnalysisDialog
        open={isAIDialogOpen}
        onOpenChange={setIsAIDialogOpen}
        title="AI Dashboard Analysis"
        analysisButtonText="Dashboard Analysis"
        runAIValidation={async () => "Dashboard analysis completed"}
        runCompleteApplicationAnalysis={async () => "Complete application analysis completed"}
        showChatButton={true}
      />
    </div>
  );
}