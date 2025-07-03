import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/lib/earned-value";
import { TrendingUp, TrendingDown, DollarSign } from "lucide-react";

interface CashFlowForecastProps {
  tasks: Task[];
  projectStartDate: Date | string;
  projectEndDate: Date | string;
}

export function CashFlowForecast({ tasks, projectStartDate, projectEndDate }: CashFlowForecastProps) {
  const generateCashFlowData = () => {
    const startDate = new Date(projectStartDate);
    const endDate = new Date(projectEndDate);
    const totalDuration = endDate.getTime() - startDate.getTime();
    const totalPlannedCost = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost), 0);
    const totalActualCost = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0);
    
    const data = [];
    const monthsToShow = Math.ceil(totalDuration / (1000 * 60 * 60 * 24 * 30)); // Convert to months
    
    for (let i = 0; i <= monthsToShow; i++) {
      const currentDate = new Date(startDate.getTime() + (i * 30 * 24 * 60 * 60 * 1000)); // Add 30 days per iteration
      const progress = Math.min(1, (currentDate.getTime() - startDate.getTime()) / totalDuration);
      
      // Calculate planned spending (linear progression)
      const plannedSpending = totalPlannedCost * progress;
      
      // Calculate actual spending based on task progress
      let actualSpending = 0;
      const now = new Date();
      
      if (currentDate <= now) {
        // For past/current dates, use actual data
        actualSpending = tasks.reduce((sum, task) => {
          const taskStart = new Date(task.startDate);
          const taskEnd = new Date(task.endDate);
          
          if (currentDate >= taskStart) {
            const taskProgress = Math.min(1, (currentDate.getTime() - taskStart.getTime()) / (taskEnd.getTime() - taskStart.getTime()));
            const expectedTaskSpending = parseFloat(task.estimatedCost) * taskProgress;
            const actualTaskSpending = parseFloat(task.actualCost || '0');
            
            // Use a blend of expected and actual spending
            return sum + Math.min(expectedTaskSpending, actualTaskSpending);
          }
          return sum;
        }, 0);
      } else {
        // For future dates, project based on current burn rate
        const currentBurnRate = totalActualCost / Math.max(1, (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
        const monthsFromNow = (currentDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24 * 30);
        actualSpending = totalActualCost + (currentBurnRate * monthsFromNow);
      }
      
      data.push({
        month: currentDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        planned: Math.round(plannedSpending),
        actual: Math.round(actualSpending),
        variance: Math.round(actualSpending - plannedSpending)
      });
    }
    
    return data;
  };

  const cashFlowData = generateCashFlowData();
  const currentVariance = cashFlowData[cashFlowData.length - 1]?.variance || 0;
  const burnRate = calculateBurnRate();
  
  function calculateBurnRate() {
    const now = new Date();
    const startDate = new Date(projectStartDate);
    const monthsElapsed = Math.max(1, (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
    const totalActualCost = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0);
    return totalActualCost / monthsElapsed;
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border rounded shadow-lg">
          <p className="font-semibold">{label}</p>
          <p className="text-blue-600">
            Planned: {formatCurrency(payload[0]?.value || 0)}
          </p>
          <p className="text-green-600">
            Actual: {formatCurrency(payload[1]?.value || 0)}
          </p>
          <p className={`font-semibold ${(payload[1]?.value - payload[0]?.value) > 0 ? 'text-red-600' : 'text-green-600'}`}>
            Variance: {formatCurrency((payload[1]?.value - payload[0]?.value) || 0)}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm text-gray-600">Monthly Burn Rate</p>
                <p className="text-xl font-bold">{formatCurrency(burnRate)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              {currentVariance >= 0 ? (
                <TrendingUp className="h-5 w-5 text-red-500" />
              ) : (
                <TrendingDown className="h-5 w-5 text-green-500" />
              )}
              <div>
                <p className="text-sm text-gray-600">Current Variance</p>
                <p className={`text-xl font-bold ${currentVariance >= 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {formatCurrency(Math.abs(currentVariance))} {currentVariance >= 0 ? 'Over' : 'Under'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-500" />
              <div>
                <p className="text-sm text-gray-600">Projected Total Cost</p>
                <p className="text-xl font-bold">
                  {formatCurrency(tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0) + 
                    (burnRate * ((new Date(projectEndDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24 * 30))))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Cash Flow Forecast: Planned vs Actual Spending
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cashFlowData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 12 }}
                />
                <YAxis 
                  tickFormatter={(value) => `$${(value / 1000).toFixed(0)}K`}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="planned" 
                  stroke="#3b82f6" 
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  name="Planned Spending"
                  dot={{ fill: '#3b82f6', strokeWidth: 2, r: 4 }}
                />
                <Line 
                  type="monotone" 
                  dataKey="actual" 
                  stroke="#10b981" 
                  strokeWidth={3}
                  name="Actual Spending"
                  dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-semibold mb-2">Cash Flow Analysis:</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p><strong>Trend Analysis:</strong></p>
                <ul className="list-disc list-inside space-y-1">
                  <li>
                    {currentVariance > 0 
                      ? "Spending is above planned budget - consider cost control measures" 
                      : "Spending is tracking below or on budget"}
                  </li>
                  <li>
                    Current burn rate: {formatCurrency(burnRate)}/month
                  </li>
                </ul>
              </div>
              <div>
                <p><strong>Recommendations:</strong></p>
                <ul className="list-disc list-inside space-y-1">
                  {currentVariance > 0 ? (
                    <>
                      <li>Review high-cost tasks for potential savings</li>
                      <li>Consider timeline adjustments to manage costs</li>
                    </>
                  ) : (
                    <>
                      <li>Current spending is healthy</li>
                      <li>Monitor for any upcoming cost increases</li>
                    </>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}