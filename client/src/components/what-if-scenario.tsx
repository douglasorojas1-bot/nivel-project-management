import { useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { calculateEarnedValue, formatCurrency, getProjectStatus } from "@/lib/earned-value";
import { Settings, RotateCcw, TrendingUp, TrendingDown, DollarSign, Clock } from "lucide-react";

interface WhatIfScenarioProps {
  tasks: Task[];
  projectEndDate: Date | string;
}

export function WhatIfScenario({ tasks, projectEndDate }: WhatIfScenarioProps) {
  const [timeAdjustment, setTimeAdjustment] = useState(0); // in days
  const [budgetAdjustment, setBudgetAdjustment] = useState(0); // in percentage
  const [costAdjustment, setCostAdjustment] = useState(0); // in percentage

  // Calculate original metrics
  const originalMetrics = calculateEarnedValue(tasks);
  const originalStatus = getProjectStatus(originalMetrics.schedulePerformanceIndex, originalMetrics.costPerformanceIndex);

  // Apply what-if adjustments
  const getAdjustedTasks = () => {
    return tasks.map(task => {
      const adjustedTask = { ...task };
      
      // Apply time adjustment
      if (timeAdjustment !== 0) {
        const endDate = new Date(task.endDate);
        endDate.setDate(endDate.getDate() + timeAdjustment);
        adjustedTask.endDate = endDate;
      }
      
      // Apply budget adjustment
      if (budgetAdjustment !== 0) {
        const originalCost = parseFloat(task.estimatedCost);
        const adjustedCost = originalCost * (1 + budgetAdjustment / 100);
        adjustedTask.estimatedCost = adjustedCost.toString();
      }

      // Apply cost adjustment (simulating actual cost changes)
      if (costAdjustment !== 0) {
        const originalActual = parseFloat(task.actualCost || '0');
        const adjustedActual = originalActual * (1 + costAdjustment / 100);
        adjustedTask.actualCost = adjustedActual.toString();
      }
      
      return adjustedTask;
    });
  };

  const adjustedTasks = getAdjustedTasks();
  const adjustedMetrics = calculateEarnedValue(adjustedTasks);
  const adjustedStatus = getProjectStatus(adjustedMetrics.schedulePerformanceIndex, adjustedMetrics.costPerformanceIndex);

  const resetAll = () => {
    setTimeAdjustment(0);
    setBudgetAdjustment(0);
    setCostAdjustment(0);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'on-track': return 'bg-green-100 text-green-800';
      case 'at-risk': return 'bg-yellow-100 text-yellow-800';
      case 'critical': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getChangeIcon = (original: number, adjusted: number) => {
    if (adjusted > original) {
      return <TrendingUp className="h-4 w-4 text-green-500" />;
    } else if (adjusted < original) {
      return <TrendingDown className="h-4 w-4 text-red-500" />;
    }
    return null;
  };

  const formatChange = (original: number, adjusted: number, isPercentage = false) => {
    const change = adjusted - original;
    const changePercent = ((change / Math.abs(original)) * 100);
    const prefix = change >= 0 ? '+' : '';
    
    if (isPercentage) {
      return `${prefix}${change.toFixed(3)}`;
    } else {
      return `${prefix}${formatCurrency(change)} (${prefix}${changePercent.toFixed(1)}%)`;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          What-If Scenario Analysis
        </CardTitle>
        <p className="text-sm text-gray-600">
          Adjust parameters to see how changes affect project performance metrics
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-3">
            <label className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Timeline Adjustment
            </label>
            <div className="space-y-2">
              <Slider
                value={[timeAdjustment]}
                onValueChange={(value) => setTimeAdjustment(value[0])}
                min={-30}
                max={30}
                step={1}
                className="w-full"
              />
              <div className="text-sm text-gray-600">
                {timeAdjustment === 0 ? 'No change' : `${timeAdjustment > 0 ? '+' : ''}${timeAdjustment} days`}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Budget Adjustment
            </label>
            <div className="space-y-2">
              <Slider
                value={[budgetAdjustment]}
                onValueChange={(value) => setBudgetAdjustment(value[0])}
                min={-20}
                max={20}
                step={1}
                className="w-full"
              />
              <div className="text-sm text-gray-600">
                {budgetAdjustment === 0 ? 'No change' : `${budgetAdjustment > 0 ? '+' : ''}${budgetAdjustment}%`}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Cost Performance
            </label>
            <div className="space-y-2">
              <Slider
                value={[costAdjustment]}
                onValueChange={(value) => setCostAdjustment(value[0])}
                min={-15}
                max={25}
                step={1}
                className="w-full"
              />
              <div className="text-sm text-gray-600">
                {costAdjustment === 0 ? 'No change' : `${costAdjustment > 0 ? '+' : ''}${costAdjustment}% costs`}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <Button onClick={resetAll} variant="outline" size="sm">
            <RotateCcw className="h-4 w-4 mr-1" />
            Reset All
          </Button>
        </div>

        {/* Results Comparison */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Impact Analysis</h3>
          
          {/* Status Comparison */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600 mb-2">Current Status</p>
              <Badge className={getStatusColor(originalStatus)}>
                {originalStatus.toUpperCase()}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-2">Projected Status</p>
              <Badge className={getStatusColor(adjustedStatus)}>
                {adjustedStatus.toUpperCase()}
              </Badge>
              {originalStatus !== adjustedStatus && (
                <span className="ml-2 text-xs">
                  {adjustedStatus === 'on-track' ? '✅ Improved' : 
                   adjustedStatus === 'critical' ? '⚠️ Worsened' : '🔄 Changed'}
                </span>
              )}
            </div>
          </div>

          {/* Metrics Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Schedule Performance Index</span>
                  {getChangeIcon(originalMetrics.schedulePerformanceIndex, adjustedMetrics.schedulePerformanceIndex)}
                </div>
                <div className="text-xl font-bold">
                  {adjustedMetrics.schedulePerformanceIndex.toFixed(3)}
                </div>
                <div className="text-sm text-gray-600">
                  Was: {originalMetrics.schedulePerformanceIndex.toFixed(3)}
                </div>
                {timeAdjustment !== 0 && (
                  <div className="text-xs text-blue-600">
                    Change: {formatChange(originalMetrics.schedulePerformanceIndex, adjustedMetrics.schedulePerformanceIndex, true)}
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Cost Performance Index</span>
                  {getChangeIcon(originalMetrics.costPerformanceIndex, adjustedMetrics.costPerformanceIndex)}
                </div>
                <div className="text-xl font-bold">
                  {adjustedMetrics.costPerformanceIndex.toFixed(3)}
                </div>
                <div className="text-sm text-gray-600">
                  Was: {originalMetrics.costPerformanceIndex.toFixed(3)}
                </div>
                {(budgetAdjustment !== 0 || costAdjustment !== 0) && (
                  <div className="text-xs text-blue-600">
                    Change: {formatChange(originalMetrics.costPerformanceIndex, adjustedMetrics.costPerformanceIndex, true)}
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Schedule Variance</span>
                  {getChangeIcon(originalMetrics.scheduleVariance, adjustedMetrics.scheduleVariance)}
                </div>
                <div className="text-xl font-bold">
                  {formatCurrency(adjustedMetrics.scheduleVariance)}
                </div>
                <div className="text-sm text-gray-600">
                  Was: {formatCurrency(originalMetrics.scheduleVariance)}
                </div>
                {timeAdjustment !== 0 && (
                  <div className="text-xs text-blue-600">
                    Change: {formatChange(originalMetrics.scheduleVariance, adjustedMetrics.scheduleVariance)}
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Cost Variance</span>
                  {getChangeIcon(originalMetrics.costVariance, adjustedMetrics.costVariance)}
                </div>
                <div className="text-xl font-bold">
                  {formatCurrency(adjustedMetrics.costVariance)}
                </div>
                <div className="text-sm text-gray-600">
                  Was: {formatCurrency(originalMetrics.costVariance)}
                </div>
                {(budgetAdjustment !== 0 || costAdjustment !== 0) && (
                  <div className="text-xs text-blue-600">
                    Change: {formatChange(originalMetrics.costVariance, adjustedMetrics.costVariance)}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Insights */}
          <div className="p-4 bg-blue-50 rounded-lg">
            <h4 className="font-semibold mb-2">Key Insights:</h4>
            <ul className="text-sm space-y-1">
              {timeAdjustment > 0 && (
                <li>• Adding {timeAdjustment} days could improve schedule performance by allowing more time for completion</li>
              )}
              {timeAdjustment < 0 && (
                <li>• Shortening timeline by {Math.abs(timeAdjustment)} days will put additional pressure on schedule performance</li>
              )}
              {budgetAdjustment > 0 && (
                <li>• Increasing budget by {budgetAdjustment}% provides more resources but may impact project ROI</li>
              )}
              {budgetAdjustment < 0 && (
                <li>• Reducing budget by {Math.abs(budgetAdjustment)}% will require cost optimization strategies</li>
              )}
              {costAdjustment !== 0 && (
                <li>• {costAdjustment > 0 ? 'Higher' : 'Lower'} actual costs would {costAdjustment > 0 ? 'negatively' : 'positively'} impact cost performance</li>
              )}
              {timeAdjustment === 0 && budgetAdjustment === 0 && costAdjustment === 0 && (
                <li>• Adjust the sliders above to explore different scenarios and their impact on project metrics</li>
              )}
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}