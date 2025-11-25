import { useState, useEffect } from "react";
import { Task, Project } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  // ELIMINATE ALL HARDCODED VALUES - Use centralized portfolio data
  const { portfolioMetrics, isLoading: portfolioLoading } = usePortfolioData();
  const pm = portfolioMetrics || {
    totalProjects: 0,
    activeProjects: 0,
    highRiskCount: 0,
    averageSPI: 1,
    averageCPI: 1,
    averageProgress: 0,
    totalBudget: 0,
    projects: []
  };
  
  const totalSpent = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || "0"), 0);
  const totalBudget = parseFloat(project.totalBudget);
  const remainingBudget = totalBudget - totalSpent;
  const daysRemaining = getDaysRemaining(project.endDate.toString());
  
  // Removed legacy effects that tried to imperatively set portfolio metrics. Use hook data instead.
  
  // Log sidebar calculations for verification
  console.log('📋 Project Sidebar - Budget Sync:', {
    projectBudget: totalBudget,
    totalSpent: totalSpent,
    remainingBudget: remainingBudget,
    budgetUtilization: ((totalSpent / totalBudget) * 100).toFixed(1) + '%'
  });



  // Generate risk alerts
  const alerts = [];
  
  // Check for schedule delays
  const atRiskTasks = tasks.filter(task => task.status === 'at-risk');
  if (atRiskTasks.length > 0) {
    alerts.push({
      type: 'error',
      icon: TriangleAlert,
      title: 'Schedule Delay',
      message: `${atRiskTasks.length} activity(ies) behind schedule`,
    });
  }

  // Check for upcoming tasks
  const upcomingTasks = tasks.filter(task => task.status === 'scheduled');
  if (upcomingTasks.length > 0) {
    alerts.push({
      type: 'info',
      icon: Info,
      title: 'Upcoming Activities',
      message: `${upcomingTasks.length} activity(ies) scheduled to start`,
    });
  }

  return (
    <div className="space-y-6">
      {/* Risk Management Center */}
      <RiskManagementCenter 
        tasks={tasks} 
        riskCounts={riskCounts}
        onOpenDrawer={() => setIsRiskDrawerOpen(true)} 
      />

      {/* Project Summary */}
      <Card className="card-depth overflow-hidden border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-t-lg">
          <CardTitle className="text-lg text-hierarchy-primary flex items-center gap-2">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            Project Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-hierarchy-secondary">Total Budget</span>
              <span className="font-medium text-hierarchy-primary">{formatCurrency(totalBudget)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-hierarchy-secondary">Spent</span>
              <span className="font-medium text-hierarchy-primary">{formatCurrency(totalSpent)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-hierarchy-secondary">Remaining</span>
              <span className="font-medium text-success">{formatCurrency(remainingBudget)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-hierarchy-secondary">Days Left</span>
              <span className="font-medium text-hierarchy-primary">{daysRemaining} days</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card className="card-depth">
        <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-t-lg">
          <CardTitle className="text-lg text-hierarchy-primary flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            Quick Actions
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="space-y-4">
            {/* Primary Action */}
            <div className="relative">
              <Button 
                onClick={onAddTask} 
                className="w-full h-12 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-medium shadow-lg transition-all duration-200 transform hover:scale-[1.02]"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center">
                    <Plus className="mr-3 h-5 w-5" />
                    Add New Activity
                  </div>
                  <Badge variant="secondary" className="bg-white/20 text-white text-xs">
                    Primary
                  </Badge>
                </div>
              </Button>
            </div>
            
            {/* Secondary Actions */}
            <div className="grid grid-cols-1 gap-3">
              {/* Log Expense */}
              <div className="relative group">
                <Button 
                  onClick={onLogExpense} 
                  variant="outline" 
                  className="w-full h-11 justify-start border-2 hover:border-green-200 hover:bg-green-50 dark:hover:bg-green-900/20 transition-all duration-200 group-hover:shadow-md"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-green-100 dark:bg-green-900/40 rounded-lg flex items-center justify-center mr-3">
                        <Receipt className="h-4 w-4 text-green-600 dark:text-green-400" />
                      </div>
                      <div className="text-left">
                        <div className="font-medium">Log Expense</div>
                        <div className="text-xs text-muted-foreground">Track costs</div>
                      </div>
                    </div>
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Button>
              </div>

              {/* Update Progress */}
              <div className="relative group">
                <Button 
                  onClick={onUpdateProgress} 
                  variant="outline" 
                  className="w-full h-11 justify-start border-2 hover:border-orange-200 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-all duration-200 group-hover:shadow-md"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-orange-100 dark:bg-orange-900/40 rounded-lg flex items-center justify-center mr-3">
                        <Calendar className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                      </div>
                      <div className="text-left">
                        <div className="font-medium">Update Progress</div>
                        <div className="text-xs text-muted-foreground">Track completion</div>
                      </div>
                    </div>
                    <CheckCircle className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Button>
              </div>

              {/* Generate Report */}
              <div className="relative group">
                <Button 
                  onClick={onGenerateReport} 
                  variant="outline" 
                  className="w-full h-11 justify-start border-2 hover:border-blue-200 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all duration-200 group-hover:shadow-md"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center">
                      <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/40 rounded-lg flex items-center justify-center mr-3">
                        <FileText className="h-4 w-4 text-blue-950 dark:text-blue-400" />
                      </div>
                      <div className="text-left">
                        <div className="font-medium">Generate Report</div>
                        <div className="text-xs text-muted-foreground">Export data</div>
                      </div>
                    </div>
                    <Settings className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Portfolio Teaser - Enhanced Interactive Metrics */}
      <PortfolioTeaser 
        totalProjects={pm.totalProjects}
        activeProjects={pm.activeProjects}
        highRiskCount={pm.highRiskCount}
        averageSPI={pm.averageSPI}
        averageCPI={pm.averageCPI}
        averageProgress={pm.averageProgress}
        onAIInsights={() => {
          // Open AI analysis dialog for portfolio insights
          setIsAIDialogOpen(true);
        }}
        onQuickSim={(simType) => {
          // Open AI analysis dialog with simulation focus
          console.log('🚀 Quick Simulation:', simType);
          setIsAIDialogOpen(true);
        }}
      />
      
      {/* Risk Alerts Drawer */}
      <RiskAlertsDrawer 
        tasks={tasks}
        projectEndDate={project.endDate}
        open={isRiskDrawerOpen}
        onOpenChange={setIsRiskDrawerOpen}
        onFilterByTrade={onFilterByTrade}
      />

      {/* AI Analysis Dialog for Portfolio Insights */}
      <AIAnalysisDialog
        title="Portfolio AI Analysis"
        open={isAIDialogOpen}
        onOpenChange={setIsAIDialogOpen}
        analysisButtonText="Portfolio Analysis"
        showChatButton={true}
        runAIValidation={async () => {
          const response = await fetch('/api/ai/analyze-portfolio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              portfolioMetrics: portfolioMetrics || {},
              projects: [
                { id: 1, name: 'Brooklyn Heights Renovation', spi: portfolioMetrics?.averageSPI ?? 1, cpi: portfolioMetrics?.averageCPI ?? 1 },
                { id: 2, name: 'Manhattan Office Complex', spi: 1.1, cpi: 1.05 }
              ]
            })
          });
          if (!response.ok) throw new Error('Portfolio analysis failed');
          const data = await response.json();
          return data.analysis || 'Analysis completed successfully';
        }}
        runCompleteApplicationAnalysis={async () => {
          const response = await fetch('/api/ai/generate-portfolio-report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              portfolioMetrics: portfolioMetrics || {},
              includeWhatIfScenarios: true,
              focusArea: 'performance-improvement'
            })
          });
          if (!response.ok) throw new Error('Portfolio report generation failed');
          const data = await response.json();
          return data.report || 'Portfolio report generated successfully';
        }}
        onChatClick={() => {
          // Could implement AI chat functionality here
          console.log('AI Chat clicked for portfolio insights');
        }}
      />
    </div>
  );
}
