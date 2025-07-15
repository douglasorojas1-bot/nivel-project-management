import { useState, useMemo } from "react";
import { Task } from "@shared/schema";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  TrendingUp, 
  TrendingDown, 
  RotateCcw, 
  Calculator,
  Clock,
  DollarSign,
  Minus,
  Plus
} from "lucide-react";
import { calculateCompleteEarnedValueMetrics, formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";

interface WhatIfDialogProps {
  task: Task;
  allTasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectBudget?: number; // Medium Priority Fix: Dynamic budget support
}

export function WhatIfDialog({ task, allTasks, open, onOpenChange, projectBudget = 875000 }: WhatIfDialogProps) {
  const [dayAdjustment, setDayAdjustment] = useState(0);
  
  // Calculate original metrics
  const originalMetrics = useMemo(() => {
    return calculateCompleteEarnedValueMetrics(allTasks, projectBudget);
  }, [allTasks, projectBudget]);
  
  // Calculate adjusted metrics with modified task
  const adjustedMetrics = useMemo(() => {
    if (dayAdjustment === 0) return originalMetrics;
    
    const adjustedTasks = allTasks.map(t => {
      if (t.id === task.id) {
        const originalEndDate = new Date(t.endDate);
        const adjustedEndDate = new Date(originalEndDate.getTime() + (dayAdjustment * 24 * 60 * 60 * 1000));
        
        // Low Priority Fix: Validate adjust (end >= start)
        const startDate = new Date(t.startDate);
        if (adjustedEndDate < startDate) {
          console.warn('Adjusted end date would be before start date, using start date');
          return {
            ...t,
            endDate: startDate.toISOString().split('T')[0]
          };
        }
        
        return {
          ...t,
          endDate: adjustedEndDate.toISOString().split('T')[0]
        };
      }
      return t;
    });
    
    return calculateCompleteEarnedValueMetrics(adjustedTasks, projectBudget);
  }, [allTasks, task.id, dayAdjustment, originalMetrics, projectBudget]);
  
  const originalEndDate = new Date(task.endDate);
  const adjustedEndDate = new Date(originalEndDate.getTime() + (dayAdjustment * 24 * 60 * 60 * 1000));
  
  const spiChange = adjustedMetrics.schedulePerformanceIndex - originalMetrics.schedulePerformanceIndex;
  const cpiChange = adjustedMetrics.costPerformanceIndex - originalMetrics.costPerformanceIndex;
  
  const resetAdjustment = () => setDayAdjustment(0);
  
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg">
              <Calculator className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="text-lg font-semibold">What-if Analysis</div>
              <div className="text-sm text-gray-600 font-normal">
                Test schedule adjustments for: {task.name}
              </div>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Task Information */}
          <Card className="bg-gray-50">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="font-medium text-gray-900">{task.name}</div>
                  <div className="text-sm text-gray-600">{task.description}</div>
                </div>
                <Badge variant="outline" className="text-xs">
                  {task.progressPercent}% Complete
                </Badge>
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-gray-500">Original End Date</div>
                  <div className="font-medium">{formatDate(task.endDate)}</div>
                </div>
                <div>
                  <div className="text-gray-500">Adjusted End Date</div>
                  <div className="font-medium text-blue-600">{formatDate(adjustedEndDate)}</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Schedule Adjustment Slider */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Schedule Adjustment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDayAdjustment(Math.max(-30, dayAdjustment - 1))}
                  disabled={dayAdjustment <= -30}
                >
                  <Minus className="h-3 w-3" />
                </Button>
                
                <div className="flex-1">
                  <Slider
                    value={[dayAdjustment]}
                    onValueChange={(value) => setDayAdjustment(value[0])}
                    min={-30}
                    max={30}
                    step={1}
                    className="w-full"
                  />
                </div>
                
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDayAdjustment(Math.min(30, dayAdjustment + 1))}
                  disabled={dayAdjustment >= 30}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
              
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  Adjustment: {dayAdjustment > 0 ? '+' : ''}{dayAdjustment} days
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetAdjustment}
                  disabled={dayAdjustment === 0}
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>
          
          {/* Impact Analysis */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Project Impact Analysis
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-6">
                {/* Schedule Performance Index */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-500" />
                    <span className="text-sm font-medium">Schedule Performance</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Original SPI</span>
                    <span className="text-sm font-medium">{originalMetrics.schedulePerformanceIndex.toFixed(3)}</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Adjusted SPI</span>
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-medium">{adjustedMetrics.schedulePerformanceIndex.toFixed(3)}</span>
                      {spiChange !== 0 && (
                        <div className="flex items-center gap-1">
                          {spiChange > 0 ? (
                            <TrendingUp className="h-3 w-3 text-green-500" />
                          ) : (
                            <TrendingDown className="h-3 w-3 text-red-500" />
                          )}
                          <span className={`text-xs ${spiChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {spiChange > 0 ? '+' : ''}{spiChange.toFixed(3)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Cost Performance Index */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-green-500" />
                    <span className="text-sm font-medium">Cost Performance</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Original CPI</span>
                    <span className="text-sm font-medium">{originalMetrics.costPerformanceIndex.toFixed(3)}</span>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Adjusted CPI</span>
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-medium">{adjustedMetrics.costPerformanceIndex.toFixed(3)}</span>
                      {cpiChange !== 0 && (
                        <div className="flex items-center gap-1">
                          {cpiChange > 0 ? (
                            <TrendingUp className="h-3 w-3 text-green-500" />
                          ) : (
                            <TrendingDown className="h-3 w-3 text-red-500" />
                          )}
                          <span className={`text-xs ${cpiChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {cpiChange > 0 ? '+' : ''}{cpiChange.toFixed(3)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              <Separator className="my-4" />
              
              {/* Schedule Variance */}
              <div className="space-y-2">
                <div className="text-sm font-medium">Schedule Variance Impact</div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Original SV</span>
                  <span className="font-medium">{formatCurrency(originalMetrics.scheduleVariance)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Adjusted SV</span>
                  <span className="font-medium">{formatCurrency(adjustedMetrics.scheduleVariance)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Change</span>
                  <span className={`font-medium ${
                    adjustedMetrics.scheduleVariance - originalMetrics.scheduleVariance > 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrency(adjustedMetrics.scheduleVariance - originalMetrics.scheduleVariance)}
                  </span>
                </div>
              </div>
              
              {/* Executive Summary */}
              {dayAdjustment !== 0 && (
                <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                  <div className="text-sm font-medium text-blue-900 mb-1">Executive Summary</div>
                  <div className="text-xs text-blue-800">
                    {dayAdjustment > 0 ? 'Extending' : 'Shortening'} {task.name} by {Math.abs(dayAdjustment)} days would{' '}
                    {spiChange > 0 ? 'improve' : 'worsen'} schedule performance by {Math.abs(spiChange * 100).toFixed(1)}%.
                    {spiChange < -0.05 && ' This could significantly impact project timeline.'}
                    {spiChange > 0.05 && ' This would help improve project schedule performance.'}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}