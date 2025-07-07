import { useMemo } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatCurrency } from "@/lib/earned-value";
import { TrendingUp, DollarSign } from "lucide-react";
import { useDashboardState } from "@/lib/dashboard-state";

interface CashFlowForecastProps {
  tasks: Task[];
  projectStartDate: Date | string;
  projectEndDate: Date | string;
}

interface CashFlowDataPoint {
  date: string;
  plannedCumulative: number;
  actualCumulative: number;
  month: string;
}

export function CashFlowForecast({ tasks: propTasks, projectStartDate, projectEndDate }: CashFlowForecastProps) {
  // Use centralized dashboard state for real-time synchronization
  const { tasks: centralizedTasks } = useDashboardState();
  const tasks = centralizedTasks.length > 0 ? centralizedTasks : propTasks;

  const generateCashFlowData = useMemo((): CashFlowDataPoint[] => {
    const startDate = new Date(projectStartDate);
    const endDate = new Date(projectEndDate);
    const currentDate = new Date();
    
    // Generate monthly data points from start to end of project
    const dataPoints: CashFlowDataPoint[] = [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    let currentPoint = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    
    while (currentPoint <= endDate) {
      const monthEnd = new Date(currentPoint.getFullYear(), currentPoint.getMonth() + 1, 0);
      const pointDate = monthEnd > endDate ? endDate : monthEnd;
      
      let plannedCumulative = 0;
      let actualCumulative = 0;
      
      // Calculate cumulative planned and actual costs up to this point
      tasks.forEach(task => {
        const taskStart = new Date(task.startDate);
        const taskEnd = new Date(task.endDate);
        const estimatedCost = parseFloat(task.estimatedCost ?? '0');
        const actualCost = parseFloat(task.actualCost ?? '0');
        
        // Planned cost calculation (time-based)
        if (taskStart <= pointDate) {
          if (taskEnd <= pointDate) {
            // Task should be completed by this point
            plannedCumulative += estimatedCost;
          } else {
            // Task is partially through - calculate based on time elapsed
            const totalDuration = taskEnd.getTime() - taskStart.getTime();
            const elapsedDuration = pointDate.getTime() - taskStart.getTime();
            const timeProgress = Math.min(Math.max(elapsedDuration / totalDuration, 0), 1);
            plannedCumulative += estimatedCost * timeProgress;
          }
        }
        
        // Actual cost calculation (only count if we have actual progress and we're past the current date or task has started)
        if (taskStart <= currentDate && pointDate <= currentDate) {
          const progress = (task.progressPercent ?? 0) / 100;
          actualCumulative += estimatedCost * progress;
        }
      });
      
      dataPoints.push({
        date: pointDate.toISOString().split('T')[0],
        plannedCumulative: Math.round(plannedCumulative),
        actualCumulative: Math.round(actualCumulative),
        month: `${months[currentPoint.getMonth()]} ${currentPoint.getFullYear().toString().slice(-2)}`
      });
      
      currentPoint = new Date(currentPoint.getFullYear(), currentPoint.getMonth() + 1, 1);
    }
    
    return dataPoints;
  }, [tasks, projectStartDate, projectEndDate]);

  const cashFlowData = generateCashFlowData;
  const currentData = cashFlowData[cashFlowData.length - 1];
  const totalBudget = useMemo(() => 
    tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0),
    [tasks]
  );
  
  // Calculate current actual cost for display
  const currentActual = currentData?.actualCumulative || 0;
  
  // Calculate burn rate (monthly average) - memoized for performance
  const monthlyBurnRate = useMemo(() => {
    const monthsElapsed = Math.max(1, (new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    return currentActual / monthsElapsed;
  }, [currentActual, projectStartDate]);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 text-blue-500 mr-2" />
              <div>
                <p className="text-sm font-medium text-gray-600">Monthly Burn Rate</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency(monthlyBurnRate)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <TrendingUp className="h-5 w-5 text-green-500 mr-2" />
              <div>
                <p className="text-sm font-medium text-gray-600">Budget Utilization</p>
                <p className="text-xl font-bold text-gray-900">
                  {((currentActual / totalBudget) * 100).toFixed(1)}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 text-orange-500 mr-2" />
              <div>
                <p className="text-sm font-medium text-gray-600">Remaining Budget</p>
                <p className="text-xl font-bold text-gray-900">
                  {formatCurrency(totalBudget - currentActual)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <TrendingUp className="mr-2 h-5 w-5" />
            Cash Flow Forecast
          </CardTitle>
          <p className="text-sm text-gray-500">
            Planned vs. actual cumulative spend over time - monitor project burn rate and budget performance
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={cashFlowData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 12 }}
                  interval="preserveStartEnd"
                />
                <YAxis 
                  tick={{ fontSize: 12 }}
                  tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                />
                <Tooltip 
                  formatter={(value: number, name: string) => [
                    formatCurrency(value), 
                    name === 'plannedCumulative' ? 'Planned Spend' : 'Actual Spend'
                  ]}
                  labelFormatter={(label) => `Month: ${label}`}
                />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="plannedCumulative" 
                  stroke="#3b82f6" 
                  strokeWidth={3}
                  name="Planned Spend"
                  strokeDasharray="5 5"
                />
                <Line 
                  type="monotone" 
                  dataKey="actualCumulative" 
                  stroke="#ef4444" 
                  strokeWidth={3}
                  name="Actual Spend"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          
          {/* Analysis */}
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium text-gray-900 mb-2">Analysis</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600">
                  <strong>Current Position:</strong> {currentActual > (currentData?.plannedCumulative || 0) ? 'Over' : 'Under'} planned spend by {' '}
                  {formatCurrency(Math.abs(currentActual - (currentData?.plannedCumulative || 0)))}
                </p>
              </div>
              <div>
                <p className="text-gray-600">
                  <strong>Projected Completion:</strong> At current burn rate, estimated completion in {' '}
                  {Math.ceil((totalBudget - currentActual) / monthlyBurnRate)} months
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}