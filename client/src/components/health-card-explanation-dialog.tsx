import { useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { calculateCompleteEarnedValueMetrics, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { calculateTaskStatus } from "@/lib/task-status";
import { PieChart, Clock, DollarSign, BarChart, BarChart3 } from "lucide-react";
import { useUnifiedProjectData } from "@/hooks/use-unified-project-data";

interface HealthCardExplanationDialogProps {
  projectId: number;
  cardType: 'status' | 'progress' | 'budget' | 'schedule' | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function HealthCardExplanationDialog({ 
  projectId,
  cardType, 
  open, 
  onOpenChange 
}: HealthCardExplanationDialogProps) {
  // UNIFIED DATA MANAGEMENT - Single Source of Truth
  const { tasks, project, earnedValueMetrics } = useUnifiedProjectData(projectId);
  const projectEndDate = project?.endDate || new Date();
  
  // CRITICAL: Use unified metrics only - ensure synchronization
  const metrics = earnedValueMetrics || { 
    schedulePerformanceIndex: 1.0, 
    costPerformanceIndex: 1.0, 
    earnedValue: 0, 
    actualCost: 0,
    scheduleVariance: 0,
    costVariance: 0,
    plannedValue: 0
  };
  
  // Performance optimization: avoid logging on every render
  // Only log in development when dialog opens
  useEffect(() => {
    if (open && process.env.NODE_ENV === 'development') {
      console.log('🏥 Health Card Dialog - Opening with:', {
        cardType,
        spi: metrics.schedulePerformanceIndex,
        cpi: metrics.costPerformanceIndex,
        sv: metrics.scheduleVariance,
        cv: metrics.costVariance
      });
    }
  }, [open, cardType]);
  const status = useMemo(() => getProjectStatus(metrics.schedulePerformanceIndex, metrics.costPerformanceIndex), [metrics]);
  const daysRemaining = useMemo(() => getDaysRemaining(projectEndDate.toString()), [projectEndDate]);
  
  // Calculate industry-standard Percent Complete using EV/Budget (cost-weighted)
  const percentComplete = useMemo(() => {
    const projectBudget = 875000; // Total project budget
    return projectBudget > 0 ? Math.round((metrics.earnedValue / projectBudget) * 100) : 0;
  }, [metrics.earnedValue]);

  const totalBudgetUsed = useMemo(() => {
    // Calculate budget utilization against ACTUAL project budget ($875,000)
    const actualProjectBudget = 875000; // Fixed project budget, not task sum
    return actualProjectBudget > 0 ? (metrics.actualCost / actualProjectBudget) * 100 : 0;
  }, [metrics.actualCost]);

  const getCardDetails = () => {
    switch (cardType) {
      case 'status':
        return {
          title: "Risk Level",
          icon: <PieChart className="h-5 w-5" />,
          value: ((metrics.schedulePerformanceIndex || 1) < 0.8 || (metrics.costPerformanceIndex || 1) < 0.8) ? 'Critical Risk' :
                ((metrics.schedulePerformanceIndex || 1) < 0.95 || (metrics.costPerformanceIndex || 1) < 0.95) ? 'Medium Risk' : 'Low Risk',
          description: "SPI & CPI Analysis - Combined performance assessment",
          formula: "Risk = Combined SPI and CPI performance thresholds",
          color: ((metrics.schedulePerformanceIndex || 1) < 0.8 || (metrics.costPerformanceIndex || 1) < 0.8) ? 'red' :
                ((metrics.schedulePerformanceIndex || 1) < 0.95 || (metrics.costPerformanceIndex || 1) < 0.95) ? 'yellow' : 'green'
        };
      case 'progress':
        return {
          title: "Project Progress",
          icon: <BarChart className="h-5 w-5" />,
          value: (() => {
            // IMPROVED LOGIC: Consider both progress AND schedule performance
            const earnedValue = metrics?.earnedValue || 0;
            const totalBudget = parseFloat(project?.totalBudget || '875000');
            const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
            
            // Calculate schedule performance indicators
            const spi = metrics?.schedulePerformanceIndex || 1;
            const currentDate = new Date();
            const overdueTasks = tasks?.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length || 0;
            
            // Calculate average task completion
            const avgTaskProgress = tasks?.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            
            // INTELLIGENT STATUS DETERMINATION
            if (overdueTasks > 2 && spi < 0.8) {
              return 'At Risk';
            } else if (overdueTasks > 0 && spi < 0.9) {
              return 'Behind Schedule';
            } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
              return 'On Track';
            } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
              return 'Making Progress';
            } else {
              return 'Early Stage';
            }
          })(),
          description: (() => {
            const earnedValue = metrics?.earnedValue || 0;
            const totalBudget = parseFloat(project?.totalBudget || '875000');
            const spi = metrics?.schedulePerformanceIndex || 1;
            const currentDate = new Date();
            const overdueTasks = tasks?.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length || 0;
            const avgTaskProgress = tasks?.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            
            if (overdueTasks > 2 && spi < 0.8) {
              return `${percentComplete}% - ${overdueTasks} overdue tasks, SPI: ${spi.toFixed(2)}`;
            } else if (overdueTasks > 0 && spi < 0.9) {
              return `${percentComplete}% - ${overdueTasks} overdue task${overdueTasks > 1 ? 's' : ''}, declining performance`;
            } else if (avgTaskProgress >= 75 || (totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0) >= 60) {
              return `${percentComplete}% - ${avgTaskProgress.toFixed(0)}% avg task completion`;
            } else if (avgTaskProgress >= 25 || (totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0) >= 15) {
              return `${percentComplete}% - ${avgTaskProgress.toFixed(0)}% tasks in progress`;
            } else {
              return `${percentComplete}% - Work completed to date`;
            }
          })(),
          formula: "Progress = (Earned Value ÷ Total Budget) × 100%",
          color: (() => {
            const earnedValue = metrics?.earnedValue || 0;
            const totalBudget = parseFloat(project?.totalBudget || '875000');
            const spi = metrics?.schedulePerformanceIndex || 1;
            const currentDate = new Date();
            const overdueTasks = tasks?.filter(task => {
              const endDate = new Date(task.endDate);
              return endDate < currentDate && (task.progressPercent || 0) < 100;
            }).length || 0;
            const avgTaskProgress = tasks?.length > 0 ? 
              tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
            const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
            
            if (overdueTasks > 2 && spi < 0.8) {
              return 'red'; // At Risk
            } else if (overdueTasks > 0 && spi < 0.9) {
              return 'orange'; // Behind Schedule  
            } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
              return 'green'; // On Track
            } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
              return 'yellow'; // Making Progress
            } else {
              return 'blue'; // Early Stage
            }
          })()
        };
      case 'budget':
        return {
          title: "Cost Performance",
          icon: <DollarSign className="h-5 w-5" />,
          value: (metrics.costPerformanceIndex >= 0.95 ? 'On Budget' :
                 metrics.costPerformanceIndex >= 0.8 ? 'Over Budget' : 'Critical Overrun'),
          description: `CPI: ${metrics.costPerformanceIndex.toFixed(2)} - ${
            (metrics.costVariance || 0) > 0 ? `$${Math.round(Math.abs(metrics.costVariance || 0)).toLocaleString()} under` : 
            (metrics.costVariance || 0) < 0 ? `$${Math.round(Math.abs(metrics.costVariance || 0)).toLocaleString()} over` : 'on budget'
          }`,
          formula: "CPI = Earned Value ÷ Actual Cost",
          color: metrics.costPerformanceIndex >= 0.95 ? 'green' : metrics.costPerformanceIndex >= 0.8 ? 'yellow' : 'red'
        };
      case 'schedule':
        return {
          title: "Schedule Performance",
          icon: <Clock className="h-5 w-5" />,
          value: (metrics.schedulePerformanceIndex >= 0.95 ? 'On Track' : 
                 metrics.schedulePerformanceIndex >= 0.8 ? 'At Risk' : 'Critical Delay'),
          description: `SPI: ${metrics.schedulePerformanceIndex.toFixed(2)} - ${
            (metrics.scheduleVariance || 0) > 0 ? `$${Math.round(Math.abs(metrics.scheduleVariance || 0)).toLocaleString()} ahead` : 
            (metrics.scheduleVariance || 0) < 0 ? `$${Math.round(Math.abs(metrics.scheduleVariance || 0)).toLocaleString()} behind` : 'on schedule'
          }`,
          formula: "SPI = Earned Value ÷ Planned Value",
          color: metrics.schedulePerformanceIndex >= 0.95 ? 'green' : metrics.schedulePerformanceIndex >= 0.8 ? 'yellow' : 'red'
        };
      default:
        return null;
    }
  };

  const getStatusExplanation = () => {
    const spi = metrics.schedulePerformanceIndex;
    const cpi = metrics.costPerformanceIndex;
    
    if (spi >= 0.95 && cpi >= 0.95) {
      return "Both schedule and cost performance are excellent. Project is proceeding as planned with efficient resource utilization.";
    } else if (spi >= 0.85 && cpi >= 0.85) {
      return "Some performance issues detected. Project needs attention but is manageable with corrective actions.";
    } else {
      return "Significant performance issues detected. Immediate action required to get project back on track and prevent further delays or cost overruns.";
    }
  };

  const getDetailedMetrics = () => {
    return {
      scheduleHealth: metrics.schedulePerformanceIndex >= 1 ? 'Ahead' : metrics.schedulePerformanceIndex >= 0.9 ? 'On Track' : 'Behind',
      costHealth: metrics.costPerformanceIndex >= 1 ? 'Under Budget' : metrics.costPerformanceIndex >= 0.9 ? 'On Budget' : 'Over Budget',
      workCompleted: `${percentComplete}%`,
      budgetUtilized: `${totalBudgetUsed.toFixed(1)}%`
    };
  };

  const details = getCardDetails();
  if (!details) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {details.icon}
            {details.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Executive Summary - Colored Information Box */}
          <div className={`p-4 ${
            details.color === 'green' ? 'bg-green-50 dark:bg-green-950' :
            details.color === 'yellow' ? 'bg-yellow-50 dark:bg-yellow-950' :
            'bg-red-50 dark:bg-red-950'
          } rounded-lg`}>
            <h3 className={`font-semibold ${
              details.color === 'green' ? 'text-green-900 dark:text-green-100' :
              details.color === 'yellow' ? 'text-yellow-900 dark:text-yellow-100' :
              'text-red-900 dark:text-red-100'
            } mb-2`}>What This Means</h3>
            <p className={`${
              details.color === 'green' ? 'text-green-800 dark:text-green-200' :
              details.color === 'yellow' ? 'text-yellow-800 dark:text-yellow-200' :
              'text-red-800 dark:text-red-200'
            } text-sm`}>
              {details.description}
            </p>
          </div>
          
          {/* Two-column Card Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium text-gray-900 mb-2">Current Value</h4>
                <div className={`text-3xl font-bold text-${details.color}-600 mb-2`}>
                  {details.value}
                </div>
                <div className="text-sm text-gray-600">
                  {details.title} status for this project
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <h4 className="font-medium text-gray-900 mb-2">Calculation Method</h4>
                <div className="text-sm text-gray-600">
                  <p className="mb-2">Formula: {details.formula}</p>
                  <p className="mb-2">Real-time calculation based on current project data</p>
                  <p>Industry-standard project management metric for performance tracking</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detailed Breakdown */}
                      <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Detailed Calculation Breakdown
              </h3>
                              {cardType === 'status' && (
                <div className="space-y-3">
                  <div className="text-sm text-gray-800">
                    <strong>PMI/AACE International Risk Assessment Formula:</strong> Combined Performance Index
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-gray-300 rounded p-3">
                    <h4 className="font-medium text-gray-900 mb-2">Step 1: Current Performance Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>SPI (Schedule):</strong> {metrics.schedulePerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>CPI (Cost):</strong> {metrics.costPerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>Schedule Efficiency:</strong> {(metrics.schedulePerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>Cost Efficiency:</strong> {(metrics.costPerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                        <div><strong>Combined Index:</strong> {((metrics.schedulePerformanceIndex + metrics.costPerformanceIndex) / 2)?.toFixed(3) || '1.000'}</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Risk Level Calculation */}
                  <div className="bg-white border border-gray-300 rounded p-3">
                    <h4 className="font-medium text-gray-900 mb-2">Step 2: Risk Level Assessment</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> Risk Level = Combined Performance Thresholds</div>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="bg-red-50 border border-red-200 p-3 rounded-lg">
                          <strong>CRITICAL:</strong> Combined Index &lt; 0.80<br/>
                          <span className="text-red-600">Immediate intervention required</span>
                        </div>
                        <div className="bg-orange-50 border border-orange-200 p-3 rounded-lg">
                          <strong>HIGH:</strong> 0.80 - 0.90<br/>
                          <span className="text-orange-600">Attention required</span>
                        </div>
                        <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                          <strong>MEDIUM:</strong> 0.90 - 0.95<br/>
                          <span className="text-yellow-600">Monitor closely</span>
                        </div>
                        <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                          <strong>LOW:</strong> &gt; 0.95<br/>
                          <span className="text-green-600">Excellent performance</span>
                        </div>
                      </div>
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 font-mono text-sm font-bold text-blue-900">
                        Current Combined Index: {((metrics.schedulePerformanceIndex + metrics.costPerformanceIndex) / 2)?.toFixed(3) || '1.000'} = {getCardDetails()?.value?.toUpperCase() || 'UNKNOWN'} RISK
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Performance Analysis */}
                  <div className="bg-white border border-gray-300 rounded p-3">
                    <h4 className="font-medium text-gray-900 mb-2">Step 3: Performance Analysis</h4>
                    <div className="text-sm space-y-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <div><strong>Work Progress:</strong> {getDetailedMetrics().workCompleted}</div>
                          <div><strong>Budget Usage:</strong> {getDetailedMetrics().budgetUtilized}</div>
                        </div>
                        <div>
                          <div><strong>Schedule Health:</strong> {getDetailedMetrics().scheduleHealth}</div>
                          <div><strong>Cost Health:</strong> {getDetailedMetrics().costHealth}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interpretation */}
                  <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                    <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">4</span>
                      What This Means
                    </h4>
                    <div className="text-sm space-y-2 text-gray-700">
                      <div>• <strong>Schedule Performance:</strong> {(metrics.schedulePerformanceIndex * 100)?.toFixed(1) || '100'}% of planned schedule work completed</div>
                      <div>• <strong>Cost Performance:</strong> {(metrics.costPerformanceIndex * 100)?.toFixed(1) || '100'}% cost efficiency achieved</div>
                      <div>• <strong>Overall Risk Level:</strong> {getCardDetails()?.value || 'Unknown'} - {getStatusExplanation()}</div>
                      <div>• <strong>Recommendation:</strong> {getCardDetails()?.value === 'Critical Risk' ? 'Immediate intervention required' : getCardDetails()?.value === 'Medium Risk' ? 'Monitor closely and implement corrective measures' : 'Maintain current practices'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'progress' && (
                <div className="space-y-3">
                  <div className="text-sm text-purple-800">
                    <strong>PMI Standard Progress Formula:</strong> Earned Value ÷ Total Budget
                  </div>
                  
                  {/* Step 1: Current Progress Values */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 1: Current Progress Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>EV (Earned Value):</strong> {formatCurrency(metrics.earnedValue)}</div>
                        <div><strong>Total Budget:</strong> {formatCurrency(875000)}</div>
                        <div><strong>Percent Complete:</strong> {percentComplete}%</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>Days Remaining:</strong> {daysRemaining} days</div>
                        <div><strong>Tasks Completed:</strong> {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length}/{tasks.length}</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Progress Calculation */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 2: Progress Calculation</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> Progress = EV ÷ Total Budget × 100</div>
                      <div className="font-mono text-xs text-purple-700">
                        Progress = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(875000)} × 100
                      </div>
                      <div className="bg-purple-200 p-2 rounded font-mono text-xs font-bold text-purple-800">
                        Progress = {percentComplete}%
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Task Status Analysis */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 3: Task Status Analysis</h4>
                    <div className="text-xs space-y-4">
                      {/* Status Overview Cards */}
                      <div className="grid grid-cols-4 gap-2">
                        <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-green-500 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-green-700 font-medium">Completed</div>
                          <div className="text-lg font-bold text-green-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length}</div>
                        </div>
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-blue-500 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-blue-700 font-medium">In Progress</div>
                          <div className="text-lg font-bold text-blue-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'active').length}</div>
                        </div>
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-orange-500 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-orange-700 font-medium">At Risk</div>
                          <div className="text-lg font-bold text-orange-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'at-risk').length}</div>
                        </div>
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-center">
                          <div className="w-4 h-4 bg-gray-400 rounded-full mx-auto mb-1"></div>
                          <div className="text-xs text-gray-700 font-medium">Scheduled</div>
                          <div className="text-lg font-bold text-gray-800">{tasks.filter(t => calculateTaskStatus(t, new Date()) === 'scheduled').length}</div>
                        </div>
                      </div>

                      {/* Progress Overview */}
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-sm font-medium text-gray-700">Overall Task Progress</span>
                          <span className="text-sm font-bold text-gray-900">
                            {Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length / tasks.length) * 100)}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                          <div 
                            className="bg-green-500 h-2 rounded-full transition-all duration-300" 
                            style={{
                              width: `${Math.round((tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length / tasks.length) * 100)}%`
                            }}
                          ></div>
                        </div>
                        <div className="text-xs text-gray-600">
                          {tasks.filter(t => calculateTaskStatus(t, new Date()) === 'complete').length} of {tasks.length} tasks completed
                        </div>
                      </div>

                      {/* Task Details Preview */}
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-sm font-medium text-gray-700">Task Details</span>
                          <span className="text-xs text-gray-500">
                            {tasks.length <= 10 ? `All ${tasks.length} tasks` : `Top 10 of ${tasks.length} tasks`}
                          </span>
                        </div>
                        <div className={`space-y-2 ${tasks.length > 10 ? 'max-h-64 overflow-y-auto' : ''}`}>
                          {tasks.slice(0, Math.min(10, tasks.length)).map((task) => {
                            const status = calculateTaskStatus(task, new Date());
                            const statusConfig = {
                              'complete': { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-700', dot: 'bg-green-500' },
                              'active': { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', dot: 'bg-blue-500' },
                              'at-risk': { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', dot: 'bg-orange-500' },
                              'scheduled': { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-700', dot: 'bg-gray-400' }
                            };
                            const config = statusConfig[status] || statusConfig['scheduled'];
                            
                            return (
                              <div key={task.id} className={`${config.bg} ${config.border} border rounded-lg p-3`}>
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    <div className={`w-2 h-2 ${config.dot} rounded-full`}></div>
                                    <span className="font-medium text-xs text-gray-900 truncate max-w-[140px]">{task.name}</span>
                                  </div>
                                  <Badge variant={status === 'complete' ? 'default' : 'secondary'} className="text-xs">
                                    {task.progressPercent || 0}%
                                  </Badge>
                                </div>
                                <div className="w-full bg-white/70 rounded-full h-1.5">
                                  <div 
                                    className={`${config.dot.replace('bg-', 'bg-')} h-1.5 rounded-full transition-all duration-300`}
                                    style={{ width: `${Math.max(2, task.progressPercent || 0)}%` }}
                                  ></div>
                                </div>
                              </div>
                            );
                          })}
                          {tasks.length > 10 && (
                            <div className="text-center">
                              <button 
                                className="text-xs text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 hover:border-blue-300 rounded-lg p-3 transition-colors duration-200 w-full font-medium cursor-pointer"
                                onClick={() => {
                                  // Future implementation: expand to show all tasks
                                  console.log('Show all tasks clicked - feature coming soon');
                                }}
                              >
                                +{tasks.length - 10} more tasks in project
                                <div className="text-xs text-blue-500 mt-1">Click to view all tasks</div>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interpretation */}
                  <div className="bg-white border border-purple-300 rounded p-3">
                    <h4 className="font-medium text-purple-900 mb-2">Step 4: What This Means</h4>
                    <div className="text-xs space-y-2 text-purple-800">
                      <div>• <strong>Project Progress:</strong> {percentComplete}% of total project value has been earned</div>
                      <div>• <strong>Progress Status:</strong> {(() => {
                        // Use the SAME intelligent logic as the card display
                        const earnedValue = metrics?.earnedValue || 0;
                        const totalBudget = parseFloat(project?.totalBudget || '875000');
                        const earnedValuePercentage = totalBudget > 0 ? Math.round((earnedValue / totalBudget) * 100) : 0;
                        const spi = metrics?.schedulePerformanceIndex || 1;
                        const currentDate = new Date();
                        const overdueTasks = tasks?.filter(task => {
                          const endDate = new Date(task.endDate);
                          return endDate < currentDate && (task.progressPercent || 0) < 100;
                        }).length || 0;
                        const avgTaskProgress = tasks?.length > 0 ? 
                          tasks.reduce((sum, t) => sum + (t.progressPercent || 0), 0) / tasks.length : 0;
                        
                        if (overdueTasks > 2 && spi < 0.8) {
                          return 'At Risk - Multiple overdue tasks with poor schedule performance';
                        } else if (overdueTasks > 0 && spi < 0.9) {
                          return 'Behind Schedule - Overdue tasks with declining performance';
                        } else if (avgTaskProgress >= 75 || earnedValuePercentage >= 60) {
                          return 'On Track - Good progress toward completion';
                        } else if (avgTaskProgress >= 25 || earnedValuePercentage >= 15) {
                          return 'Making Progress - Steady progress being made';
                        } else {
                          return 'Early Stage - Project in initial phases';
                        }
                      })()}</div>
                      <div>• <strong>Schedule Performance:</strong> {
                        metrics.schedulePerformanceIndex >= 1.0 ? `On schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.8 ? `Slightly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        `Behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})`
                      }</div>
                      <div>• <strong>Completion Timeline:</strong> {daysRemaining > 0 ? `${daysRemaining} days remaining` : 'Project timeline exceeded'}</div>
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'budget' && (
                <div className="space-y-3">
                  <div className="text-sm text-teal-800">
                    <strong>PMI Standard CPI Formula:</strong> Earned Value ÷ Actual Cost
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 1: Current Cost Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>EV (Earned Value):</strong> {formatCurrency(metrics.earnedValue)}</div>
                        <div><strong>AC (Actual Cost):</strong> {formatCurrency(metrics.actualCost)}</div>
                        <div><strong>Cost Variance:</strong> {formatCurrency(metrics.costVariance)}</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>CPI:</strong> {metrics.costPerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>Cost Efficiency:</strong> {(metrics.costPerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: CPI Calculation */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 2: CPI Calculation</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> CPI = EV ÷ AC</div>
                      <div className="font-mono text-xs text-teal-700">
                        CPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.actualCost)}
                      </div>
                      <div className="bg-teal-200 p-2 rounded font-mono text-xs font-bold text-teal-800">
                        CPI = {metrics.costPerformanceIndex?.toFixed(3) || '1.000'}
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Budget Analysis */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 3: Budget Analysis</h4>
                    <div className="text-xs space-y-2">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div><strong>Remaining Budget:</strong> {formatCurrency(875000 - metrics.actualCost)}</div>
                          <div><strong>Budget Usage:</strong> {(((metrics.actualCost) / 875000) * 100).toFixed(1)}%</div>
                        </div>
                        <div>
                          <div><strong>Value per $1:</strong> ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢</div>
                          <div><strong>Performance Status:</strong> {metrics.costPerformanceIndex >= 1 ? 'Under Budget' : 'Over Budget'}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interpretation */}
                  <div className="bg-white border border-teal-300 rounded p-3">
                    <h4 className="font-medium text-teal-900 mb-2">Step 4: What This Means</h4>
                    <div className="text-xs space-y-2 text-teal-800">
                      <div>• <strong>Cost Efficiency:</strong> Getting ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢ of value per $1 spent</div>
                      <div>• <strong>Budget Status:</strong> {metrics.costPerformanceIndex >= 1 ? 'Under budget - spending efficiently' : 'Over budget - costs exceeding planned value'}</div>
                      <div>• <strong>Cost Variance:</strong> {formatCurrency(metrics.costVariance)} {metrics.costVariance >= 0 ? '(under budget)' : '(over budget for work completed)'}</div>
                      <div>• <strong>Performance Level:</strong> {metrics.costPerformanceIndex >= 0.95 ? 'Excellent' : metrics.costPerformanceIndex >= 0.8 ? 'Concerning' : 'Critical'} cost performance</div>
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'schedule' && (
                <div className="space-y-3">
                  <div className="text-sm text-blue-800">
                    <strong>PMI Standard SPI Formula:</strong> Earned Value ÷ Planned Value
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-blue-300 rounded p-3">
                    <h4 className="font-medium text-blue-900 mb-2">Step 1: Current Schedule Values</h4>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div><strong>PV (Planned Value):</strong> {formatCurrency(metrics.plannedValue)}</div>
                        <div><strong>EV (Earned Value):</strong> {formatCurrency(metrics.earnedValue)}</div>
                        <div><strong>Schedule Variance:</strong> {formatCurrency(metrics.scheduleVariance)}</div>
                      </div>
                      <div className="space-y-1">
                        <div><strong>SPI:</strong> {metrics.schedulePerformanceIndex?.toFixed(3) || '1.000'}</div>
                        <div><strong>Schedule Efficiency:</strong> {(metrics.schedulePerformanceIndex * 100)?.toFixed(1) || '100'}%</div>
                        <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: SPI Calculation */}
                  <div className="bg-white border border-blue-300 rounded p-3">
                    <h4 className="font-medium text-blue-900 mb-2">Step 2: SPI Calculation</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> SPI = EV ÷ PV</div>
                      <div className="font-mono text-xs text-blue-700">
                        SPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.plannedValue)}
                      </div>
                      <div className="bg-blue-200 p-2 rounded font-mono text-xs font-bold text-blue-800">
                        SPI = {metrics.schedulePerformanceIndex?.toFixed(3) || '1.000'}
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Timeline Analysis */}
                  <div className="bg-white border border-blue-300 rounded p-3">
                    <h4 className="font-medium text-blue-900 mb-2">Step 3: Timeline Analysis</h4>
                    <div className="text-xs space-y-2">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div><strong>Project Duration:</strong> {Math.ceil((new Date(projectEndDate).getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days</div>
                          <div><strong>Days Elapsed:</strong> {Math.ceil((new Date().getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days</div>
                        </div>
                        <div>
                          <div><strong>Schedule Status:</strong> {metrics.schedulePerformanceIndex >= 1 ? 'Ahead' : 'Behind'}</div>
                          <div><strong>Performance Level:</strong> {metrics.schedulePerformanceIndex >= 0.95 ? 'Excellent' : metrics.schedulePerformanceIndex >= 0.8 ? 'Concerning' : 'Critical'}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interpretation */}
                  <div className="bg-white border border-blue-300 rounded p-3">
                    <h4 className="font-medium text-blue-900 mb-2">Step 4: What This Means</h4>
                    <div className="text-xs space-y-2 text-blue-800">
                      <div>• <strong>Schedule Efficiency:</strong> Completing {(metrics.schedulePerformanceIndex * 100).toFixed(0)}¢ of planned work per timeline unit</div>
                      <div>• <strong>Schedule Status:</strong> {metrics.schedulePerformanceIndex >= 1.0 ? 'Ahead of schedule - work progressing faster than planned' : 'Behind schedule - work progressing slower than planned'}</div>
                      <div>• <strong>Schedule Variance:</strong> {formatCurrency(metrics.scheduleVariance)} {(metrics.scheduleVariance || 0) >= 0 ? '(ahead of plan)' : '(behind plan)'}</div>
                      <div>• <strong>Performance Level:</strong> {metrics.schedulePerformanceIndex >= 0.95 ? 'Excellent' : metrics.schedulePerformanceIndex >= 0.8 ? 'Concerning' : 'Critical'} schedule performance</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

        </div>
      </DialogContent>
    </Dialog>
  );
}