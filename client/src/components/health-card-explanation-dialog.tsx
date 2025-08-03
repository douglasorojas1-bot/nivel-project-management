import { useMemo, useEffect } from "react";
import { Task } from "@shared/schema";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { calculateCompleteEarnedValueMetrics, getProjectStatus, formatCurrency } from "@/lib/earned-value";
import { getDaysRemaining } from "@/lib/date-utils";
import { calculateTaskStatus } from "@/lib/task-status";
import { PieChart, Clock, DollarSign, BarChart } from "lucide-react";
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
            const percentage = percentComplete;
            return percentage >= 75 ? 'On Track' : percentage >= 50 ? 'Making Progress' : 'Early Stage';
          })(),
          description: `${percentComplete}% - Work completed to date`,
          formula: "Progress = (Earned Value ÷ Total Budget) × 100%",
          color: percentComplete >= 75 ? 'green' : percentComplete >= 50 ? 'yellow' : 'red'
        };
      case 'budget':
        return {
          title: "Cost Performance",
          icon: <DollarSign className="h-5 w-5" />,
          value: (metrics.costPerformanceIndex >= 0.95 ? 'On Budget' :
                 metrics.costPerformanceIndex >= 0.8 ? 'Over Budget' : 'Critical Overrun'),
          description: `CPI: ${metrics.costPerformanceIndex.toFixed(2)} - ${
            (metrics.costVariance || 0) > 0 ? `$${Math.abs(metrics.costVariance || 0).toLocaleString()} under` : 
            (metrics.costVariance || 0) < 0 ? `$${Math.abs(metrics.costVariance || 0).toLocaleString()} over` : 'on budget'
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
            (metrics.scheduleVariance || 0) > 0 ? `$${Math.abs(metrics.scheduleVariance || 0).toLocaleString()} ahead` : 
            (metrics.scheduleVariance || 0) < 0 ? `$${Math.abs(metrics.scheduleVariance || 0).toLocaleString()} behind` : 'on schedule'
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
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h3 className="font-semibold text-yellow-900 mb-2">📊 Detailed Calculation Breakdown</h3>
              {cardType === 'status' && (
                <div className="space-y-3">
                  <div className="text-sm text-yellow-800">
                    <strong>PMI/AACE International Risk Assessment Formula:</strong> Combined Performance Index
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 1: Current Performance Values</h4>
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
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 2: Risk Level Assessment</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> Risk Level = Combined Performance Thresholds</div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-red-50 p-2 rounded">
                          <strong>CRITICAL:</strong> Combined Index &lt; 0.80<br/>
                          <span className="text-red-600">Immediate intervention required</span>
                        </div>
                        <div className="bg-orange-50 p-2 rounded">
                          <strong>HIGH:</strong> 0.80 - 0.90<br/>
                          <span className="text-orange-600">Attention required</span>
                        </div>
                        <div className="bg-yellow-50 p-2 rounded">
                          <strong>MEDIUM:</strong> 0.90 - 0.95<br/>
                          <span className="text-yellow-600">Monitor closely</span>
                        </div>
                        <div className="bg-green-50 p-2 rounded">
                          <strong>LOW:</strong> &gt; 0.95<br/>
                          <span className="text-green-600">Excellent performance</span>
                        </div>
                      </div>
                      <div className="bg-blue-50 p-2 rounded font-mono text-xs font-bold">
                        Current Combined Index: {((metrics.schedulePerformanceIndex + metrics.costPerformanceIndex) / 2)?.toFixed(3) || '1.000'} = {getCardDetails()?.value?.toUpperCase() || 'UNKNOWN'} RISK
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Performance Analysis */}
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 3: Performance Analysis</h4>
                    <div className="text-xs space-y-2">
                      <div className="grid grid-cols-2 gap-3">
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
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 4: What This Means</h4>
                    <div className="text-xs space-y-2 text-yellow-800">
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
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-sm text-muted-foreground">Percent Complete</div>
                      <div className="text-lg font-bold">{percentComplete}%</div>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">Days Remaining</div>
                      <div className="text-lg font-bold">{daysRemaining} days</div>
                    </div>
                  </div>
                  {tasks.map((task) => (
                    <div key={task.id} className="border border-border rounded p-3">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium">{task.name}</span>
                        <Badge variant={calculateTaskStatus(task, new Date()) === 'complete' ? 'default' : 'secondary'}>
                          {task.progressPercent}%
                        </Badge>
                      </div>
                      <Progress value={task.progressPercent ?? 0} className="h-2" />
                    </div>
                  ))}
                  <div className="mt-4 p-3 bg-muted rounded">
                    <div className="text-sm">
                      <strong>Percent Complete Calculation:</strong> Industry-standard EV/Budget = {percentComplete}%
                      <br />
                      <span className="text-muted-foreground">({formatCurrency(metrics.earnedValue)} earned value ÷ {formatCurrency(875000)} total budget)</span>
                    </div>
                    <div className="text-sm mt-2">
                      <strong>Schedule Performance Status:</strong> {
                        metrics.schedulePerformanceIndex >= 1.0 ? `On schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.8 ? `Slightly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        metrics.schedulePerformanceIndex >= 0.5 ? `Significantly behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})` :
                        `CRITICAL - Severely behind schedule (SPI: ${metrics.schedulePerformanceIndex.toFixed(2)})`
                      }
                    </div>
                    <div className="text-sm mt-1 text-destructive">
                      <strong>⚠️ Schedule Variance:</strong> {formatCurrency(metrics.scheduleVariance)} - Project is {Math.abs(metrics.scheduleVariance / 1000).toFixed(0)}k behind planned work
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'budget' && (
                <div className="space-y-3">
                  <div className="text-sm text-yellow-800">
                    <strong>PMI Standard CPI Formula:</strong> Earned Value ÷ Actual Cost
                  </div>
                  
                  {/* Step 1: Input Values */}
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 1: Current Cost Values</h4>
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
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 2: CPI Calculation</h4>
                    <div className="text-xs space-y-2">
                      <div><strong>Formula:</strong> CPI = EV ÷ AC</div>
                      <div className="bg-gray-50 p-2 rounded font-mono text-xs">
                        CPI = {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.actualCost)}
                      </div>
                      <div className="bg-blue-50 p-2 rounded font-mono text-xs font-bold">
                        CPI = {metrics.costPerformanceIndex?.toFixed(3) || '1.000'}
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Budget Analysis */}
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 3: Budget Analysis</h4>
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
                  <div className="bg-white border border-yellow-300 rounded p-3">
                    <h4 className="font-medium text-yellow-900 mb-2">Step 4: What This Means</h4>
                    <div className="text-xs space-y-2 text-yellow-800">
                      <div>• <strong>Cost Efficiency:</strong> Getting ${(metrics.costPerformanceIndex * 100).toFixed(0)}¢ of value per $1 spent</div>
                      <div>• <strong>Budget Status:</strong> {metrics.costPerformanceIndex >= 1 ? 'Under budget - spending efficiently' : 'Over budget - costs exceeding planned value'}</div>
                      <div>• <strong>Cost Variance:</strong> {formatCurrency(metrics.costVariance)} {metrics.costVariance >= 0 ? '(under budget)' : '(over budget for work completed)'}</div>
                      <div>• <strong>Performance Level:</strong> {metrics.costPerformanceIndex >= 0.95 ? 'Excellent' : metrics.costPerformanceIndex >= 0.8 ? 'Concerning' : 'Critical'} cost performance</div>
                    </div>
                  </div>
                </div>
              )}

              {cardType === 'schedule' && (
                <div className="space-y-6">
                  {/* Schedule Performance Summary */}
                  <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <div className="text-lg font-bold text-blue-800 dark:text-blue-200 mb-2">
                      SPI: {metrics.schedulePerformanceIndex.toFixed(2)} - {
                        (metrics.scheduleVariance || 0) > 0 ? `$${Math.abs(metrics.scheduleVariance || 0).toLocaleString()} ahead` : 
                        (metrics.scheduleVariance || 0) < 0 ? `$${Math.abs(metrics.scheduleVariance || 0).toLocaleString()} behind` : 'on schedule'
                      }
                    </div>
                    <div className="text-sm text-blue-700 dark:text-blue-300">
                      Schedule Performance Index measures efficiency of work completion against planned timeline.
                    </div>
                  </div>

                  {/* Step-by-Step Calculation */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Step-by-Step Calculation:</div>
                    
                    <div className="bg-muted/50 p-3 rounded border-l-4 border-blue-500">
                      <div className="text-sm font-medium mb-1">Step 1: Planned Value (PV)</div>
                      <div className="text-lg font-mono">{formatCurrency(metrics.plannedValue)}</div>
                      <div className="text-xs text-muted-foreground">Value of work scheduled to be completed by now</div>
                    </div>

                    <div className="bg-muted/50 p-3 rounded border-l-4 border-purple-500">
                      <div className="text-sm font-medium mb-1">Step 2: Earned Value (EV)</div>
                      <div className="text-lg font-mono">{formatCurrency(metrics.earnedValue)}</div>
                      <div className="text-xs text-muted-foreground">Value of work actually completed to date</div>
                    </div>

                    <div className="bg-muted/50 p-3 rounded border-l-4 border-green-500">
                      <div className="text-sm font-medium mb-1">Step 3: Calculate SPI</div>
                      <div className="text-lg font-mono">
                        {formatCurrency(metrics.earnedValue)} ÷ {formatCurrency(metrics.plannedValue)} = {metrics.schedulePerformanceIndex.toFixed(2)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Schedule Performance Index - efficiency ratio of work completion
                      </div>
                    </div>
                  </div>

                  {/* Timeline Breakdown */}
                  <div className="space-y-3">
                    <div className="text-base font-semibold">Timeline Breakdown:</div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-green-50 dark:bg-green-950/20 p-3 rounded">
                        <div className="text-sm text-green-700 dark:text-green-300">Project Duration</div>
                        <div className="text-xl font-bold text-green-800 dark:text-green-200">
                          {Math.ceil((new Date(projectEndDate).getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days
                        </div>
                        <div className="text-sm text-green-600 dark:text-green-400">Total project length</div>
                      </div>
                      <div className="bg-orange-50 dark:bg-orange-950/20 p-3 rounded">
                        <div className="text-sm text-orange-700 dark:text-orange-300">Days Elapsed</div>
                        <div className="text-xl font-bold text-orange-800 dark:text-orange-200">
                          {Math.ceil((new Date().getTime() - new Date(project?.startDate || new Date()).getTime()) / (1000 * 60 * 60 * 24))} days
                        </div>
                        <div className="text-sm text-orange-600 dark:text-orange-400">Time already passed</div>
                      </div>
                    </div>
                  </div>



                  {/* Explanation */}
                  <div className="bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                    <div className="text-sm">
                      <div className="font-medium text-yellow-900 dark:text-yellow-100 mb-2">What This Means:</div>
                      <ul className="space-y-1 text-yellow-800 dark:text-yellow-200 text-sm">
                        <li>• SPI of {metrics.schedulePerformanceIndex.toFixed(2)} means you're completing ${(metrics.schedulePerformanceIndex * 100).toFixed(0)}¢ of planned work per timeline unit</li>
                        <li>• {metrics.schedulePerformanceIndex >= 1.0 ? 'Ahead of schedule' : 'Behind schedule'} - {metrics.schedulePerformanceIndex >= 1.0 ? 'work progressing faster than planned' : 'work progressing slower than planned'}</li>
                        <li>• Schedule variance: {formatCurrency(metrics.scheduleVariance)} {(metrics.scheduleVariance || 0) >= 0 ? '(ahead of plan)' : '(behind plan)'}</li>
                        <li>• Values above 1.0 indicate efficient timeline performance, below 1.0 indicates schedule delays</li>
                      </ul>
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