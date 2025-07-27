import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { calculateCompleteEarnedValueMetrics, formatCurrency } from "@/lib/earned-value";
import { TriangleAlert, CheckCircle, TrendingUp, Info } from "lucide-react";

interface EarnedValueDashboardProps {
  tasks: Task[];
}

export function EarnedValueDashboardStatic({ tasks }: EarnedValueDashboardProps) {
  const metrics = calculateCompleteEarnedValueMetrics(tasks);

  const maxValue = Math.max(metrics.plannedValue, metrics.earnedValue, metrics.actualCost);
  const pvProgress = maxValue > 0 ? (metrics.plannedValue / maxValue) * 100 : 0;
  const evProgress = maxValue > 0 ? (metrics.earnedValue / maxValue) * 100 : 0;
  const acProgress = maxValue > 0 ? (metrics.actualCost / maxValue) * 100 : 0;

  return (
    <TooltipProvider>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <TrendingUp className="mr-2 h-5 w-5" />
            Earned Value Analysis
          </CardTitle>
          <p className="text-sm text-muted-foreground">Integrated project performance tracking - compares planned work, completed work, and actual costs to predict project health</p>
        </CardHeader>
        <CardContent>
          {/* EV Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            {/* Planned Value Card */}
            <div className="text-center p-4 border border-gray-200 rounded-lg bg-gradient-to-br from-blue-50 to-blue-100 hover:shadow-lg transition-all duration-300">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-gray-600">Planned Value (PV)</span>
                    <Info className="h-3 w-3 text-gray-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The authorized budget for work scheduled to be completed by a specific date. This is what you planned to spend by now.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-bold text-blue-600 mt-2">
                {formatCurrency(metrics.plannedValue)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Progress</span>
                  <span>{Math.round(pvProgress)}%</span>
                </div>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div 
                    className="bg-blue-500 h-2 rounded-full"
                    style={{ width: `${pvProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Earned Value Card */}
            <div className="text-center p-4 border border-gray-200 rounded-lg bg-gradient-to-br from-green-50 to-green-100 hover:shadow-lg transition-all duration-300">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-gray-600">Earned Value (EV)</span>
                    <Info className="h-3 w-3 text-gray-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The authorized budget for work actually completed by a specific date. This represents the value of work you've finished so far.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-bold text-green-600 mt-2">
                {formatCurrency(metrics.earnedValue)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Progress</span>
                  <span>{Math.round(evProgress)}%</span>
                </div>
                <div className="w-full bg-green-200 rounded-full h-2">
                  <div 
                    className="bg-green-500 h-2 rounded-full"
                    style={{ width: `${evProgress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Actual Cost Card */}
            <div className="text-center p-4 border border-gray-200 rounded-lg bg-gradient-to-br from-red-50 to-red-100 hover:shadow-lg transition-all duration-300">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center justify-center space-x-1 cursor-help">
                    <span className="text-sm font-medium text-gray-600">Actual Cost (AC)</span>
                    <Info className="h-3 w-3 text-gray-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="max-w-xs">The actual cost incurred for work completed by a specific date. This is what you've actually spent so far on the project.</p>
                </TooltipContent>
              </Tooltip>
              <div className="text-2xl font-bold text-red-600 mt-2">
                {formatCurrency(metrics.actualCost)}
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                  <span>Progress</span>
                  <span>{Math.round(acProgress)}%</span>
                </div>
                <div className="w-full bg-red-200 rounded-full h-2">
                  <div 
                    className="bg-red-500 h-2 rounded-full"
                    style={{ width: `${acProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Performance Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Schedule Performance Index */}
            <div className={`p-4 border rounded-lg hover:shadow-lg ${
              metrics.schedulePerformanceIndex < 0.9 
                ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200' 
                : 'bg-gradient-to-br from-green-50 to-green-100 border-green-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  {metrics.schedulePerformanceIndex < 0.9 ? (
                    <TriangleAlert className="text-red-500 mr-2 h-5 w-5" />
                  ) : (
                    <CheckCircle className="text-green-500 mr-2 h-5 w-5" />
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center space-x-1 cursor-help">
                        <span className={`text-sm font-medium ${
                          metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                        }`}>
                          Schedule Performance Index
                        </span>
                        <Info className="h-3 w-3 text-gray-400" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">SPI = EV / PV. Shows schedule efficiency. 1.0 = on schedule, above 1.0 = ahead of schedule, below 1.0 = behind schedule.</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="relative w-12 h-12">
                  <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 40 40">
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className={metrics.schedulePerformanceIndex < 0.9 ? 'text-red-200' : 'text-green-200'}
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      className={metrics.schedulePerformanceIndex < 0.9 ? 'text-red-500' : 'text-green-500'}
                      strokeDasharray={`${Math.min(metrics.schedulePerformanceIndex * 100, 100)} 100`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className={`text-xs font-bold ${
                      metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                    }`}>
                      {Math.round(metrics.schedulePerformanceIndex * 100)}%
                    </span>
                  </div>
                </div>
              </div>
              <div className={`mt-2 text-2xl font-bold ${
                metrics.schedulePerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
              }`}>
                {metrics.schedulePerformanceIndex.toFixed(2)}
              </div>
              <div className="text-xs text-gray-600">
                {metrics.schedulePerformanceIndex < 0.9 ? 'Behind schedule' : 'On or ahead of schedule'}
              </div>
            </div>

            {/* Cost Performance Index */}
            <div className={`p-4 border rounded-lg hover:shadow-lg ${
              metrics.costPerformanceIndex < 0.9 
                ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200' 
                : 'bg-gradient-to-br from-green-50 to-green-100 border-green-200'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  {metrics.costPerformanceIndex < 0.9 ? (
                    <TriangleAlert className="text-red-500 mr-2 h-5 w-5" />
                  ) : (
                    <CheckCircle className="text-green-500 mr-2 h-5 w-5" />
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center space-x-1 cursor-help">
                        <span className={`text-sm font-medium ${
                          metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                        }`}>
                          Cost Performance Index
                        </span>
                        <Info className="h-3 w-3 text-gray-400" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="max-w-xs">CPI = EV / AC. Shows cost efficiency. 1.0 = on budget, above 1.0 = under budget, below 1.0 = over budget.</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <div className="relative w-12 h-12">
                  <svg className="w-12 h-12 transform -rotate-90" viewBox="0 0 40 40">
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className={metrics.costPerformanceIndex < 0.9 ? 'text-red-200' : 'text-green-200'}
                    />
                    <circle
                      cx="20"
                      cy="20"
                      r="16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      className={metrics.costPerformanceIndex < 0.9 ? 'text-red-500' : 'text-green-500'}
                      strokeDasharray={`${Math.min(metrics.costPerformanceIndex * 100, 100)} 100`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className={`text-xs font-bold ${
                      metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
                    }`}>
                      {Math.round(metrics.costPerformanceIndex * 100)}%
                    </span>
                  </div>
                </div>
              </div>
              <div className={`mt-2 text-2xl font-bold ${
                metrics.costPerformanceIndex < 0.9 ? 'text-red-700' : 'text-green-700'
              }`}>
                {metrics.costPerformanceIndex.toFixed(2)}
              </div>
              <div className="text-xs text-gray-600">
                {metrics.costPerformanceIndex < 0.9 ? 'Over budget' : 'Under or on budget'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}