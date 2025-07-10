import { useMemo, useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from "recharts";
import { formatCurrency } from "@/lib/earned-value";
import { TrendingUp, DollarSign } from "lucide-react";
import { useDashboardState } from "@/lib/dashboard-state";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CashFlowForecastProps {
  tasks: Task[];
  projectStartDate: Date | string;
  projectEndDate: Date | string;
  projectBudget?: number;
}

interface CashFlowDataPoint {
  date: string;
  plannedCumulative: number;
  actualCumulative: number;
  month: string;
}

export function CashFlowForecast({ tasks: propTasks, projectStartDate, projectEndDate, projectBudget }: CashFlowForecastProps) {
  // Use centralized dashboard state for real-time synchronization with all dashboard changes
  const { tasks: centralizedTasks } = useDashboardState();
  // Always prioritize centralized tasks for real-time updates, fallback to props if empty
  const tasks = centralizedTasks.length > 0 ? centralizedTasks : propTasks;
  
  // State for managing explanation dialogs
  const [explanationDialog, setExplanationDialog] = useState<'burnRate' | 'utilization' | 'remaining' | null>(null);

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
  // Use project's official budget ($875,000) consistently
  const totalBudget = useMemo(() => 
    projectBudget || 875000, // Always use actual project budget, not task sum
    [projectBudget]
  );

  // Calculate optimal Y-axis domain for better divergence visibility
  const yAxisDomain = useMemo(() => {
    const allValues = cashFlowData.flatMap(d => [d.plannedCumulative, d.actualCumulative]);
    const maxValue = Math.max(...allValues);
    const minValue = Math.min(...allValues);
    const range = maxValue - minValue;
    
    // Add 15% padding and ensure we show meaningful divergence
    const padding = Math.max(range * 0.15, 10000); // Minimum 10k padding
    return [
      Math.max(0, Math.floor((minValue - padding) / 10000) * 10000),
      Math.ceil((maxValue + padding) / 10000) * 10000
    ];
  }, [cashFlowData]);

  // Find today's position in the chart data
  const todayMarker = useMemo(() => {
    const today = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[today.getMonth()]} ${today.getFullYear().toString().slice(-2)}`;
  }, []);
  
  // Calculate current actual cost for display (updates with task actual cost changes)
  const currentActual = useMemo(() => {
    const actualSum = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost ?? '0'), 0);
    console.log('💰 Cash Flow - Real-time Actual Cost Update:', {
      actualCost: actualSum,
      taskCount: tasks.length,
      budgetUtilization: ((actualSum / totalBudget) * 100).toFixed(1) + '%'
    });
    return currentData?.actualCumulative || actualSum;
  }, [currentData, tasks, totalBudget]);
  
  // Calculate burn rate (monthly average) - updates with task changes from dashboard
  const monthlyBurnRate = useMemo(() => {
    const monthsElapsed = Math.max(1, (new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    return currentActual / monthsElapsed;
  }, [currentActual, projectStartDate]);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card 
          className="border border-border shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => setExplanationDialog('burnRate')}
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 text-primary mr-2" />
              <div>
                <p className="text-sm font-medium text-hierarchy-secondary">Monthly Burn Rate</p>
                <p className="text-xl font-bold text-hierarchy-primary">{formatCurrency(monthlyBurnRate)}</p>
                <p className="text-xs text-muted-foreground mt-1">Average monthly spending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="border border-border shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => setExplanationDialog('utilization')}
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <TrendingUp className="h-5 w-5 text-success mr-2" />
              <div>
                <p className="text-sm font-medium text-hierarchy-secondary">Budget Utilization</p>
                <p className="text-xl font-bold text-hierarchy-primary">
                  {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">Percentage of budget used</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="border border-border shadow-sm hover:shadow-md transition-shadow cursor-pointer"
          onClick={() => setExplanationDialog('remaining')}
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 text-warning mr-2" />
              <div>
                <p className="text-sm font-medium text-hierarchy-secondary">Remaining Budget</p>
                <p className="text-xl font-bold text-hierarchy-primary">
                  {formatCurrency(Math.max(0, totalBudget - currentActual))}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Available for future tasks</p>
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
          <p className="text-sm text-muted-foreground">
            Planned vs. actual cumulative spend over time - enhanced Y-axis scaling shows burn-rate divergence earlier for finance teams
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
                  domain={yAxisDomain}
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
                
                {/* Today reference line */}
                <ReferenceLine 
                  x={todayMarker} 
                  stroke="#6b7280" 
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  label={{ 
                    value: "Today", 
                    position: "top",
                    style: { 
                      fill: "#6b7280", 
                      fontSize: "12px", 
                      fontWeight: "600"
                    }
                  }}
                />
                
                <Line 
                  type="monotone" 
                  dataKey="plannedCumulative" 
                  stroke="#3b82f6" 
                  strokeWidth={3}
                  name="Planned Spend"
                  strokeDasharray="5 5"
                  dot={{ fill: "#3b82f6", strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6, stroke: "#3b82f6", strokeWidth: 2 }}
                />
                <Line 
                  type="monotone" 
                  dataKey="actualCumulative" 
                  stroke="#ef4444" 
                  strokeWidth={3}
                  name="Actual Spend"
                  dot={{ fill: "#ef4444", strokeWidth: 2, r: 4 }}
                  activeDot={{ r: 6, stroke: "#ef4444", strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          
          {/* Analysis */}
          <div className="mt-4 p-4 bg-secondary/50 border border-border rounded-lg">
            <h4 className="font-medium text-hierarchy-primary mb-2">Analysis</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-hierarchy-secondary">
                  <strong>Current Position:</strong> {currentActual > (currentData?.plannedCumulative || 0) ? 'Over' : 'Under'} planned spend by {' '}
                  {formatCurrency(Math.abs(currentActual - (currentData?.plannedCumulative || 0)))}
                </p>
              </div>
              <div>
                <p className="text-hierarchy-secondary">
                  <strong>Projected Completion:</strong> At current burn rate, estimated completion in {' '}
                  {Math.ceil((totalBudget - currentActual) / monthlyBurnRate)} months
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Explanation Dialogs */}
      <Dialog open={explanationDialog === 'burnRate'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <DollarSign className="mr-2 h-5 w-5 text-primary" />
              Monthly Burn Rate
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-hierarchy-secondary">
              The monthly burn rate shows how much money your project spends on average each month.
            </p>
            <div className="bg-primary/10 border border-primary/20 p-3 rounded-md">
              <p className="text-sm font-medium text-primary">Current Rate: {formatCurrency(monthlyBurnRate)}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {formatCurrency(currentActual)} spent ÷ {Math.max(1, Math.round((new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44)))} months elapsed
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Use this metric to forecast future spending and identify if you're spending faster or slower than planned.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={explanationDialog === 'utilization'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <TrendingUp className="mr-2 h-5 w-5 text-success" />
              Budget Utilization
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-hierarchy-secondary">
              Budget utilization shows what percentage of your total project budget has been spent.
            </p>
            <div className="bg-success/10 border border-success/20 p-3 rounded-md">
              <p className="text-sm font-medium text-success">
                Current: {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {formatCurrency(currentActual)} spent of {formatCurrency(totalBudget)} total budget
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Compare this percentage to your project completion percentage to assess cost efficiency.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={explanationDialog === 'remaining'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <DollarSign className="mr-2 h-5 w-5 text-warning" />
              Remaining Budget
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-hierarchy-secondary">
              The remaining budget shows how much money is left to complete your project.
            </p>
            <div className="bg-warning/10 border border-warning/20 p-3 rounded-md">
              <p className="text-sm font-medium text-warning">
                Remaining: {formatCurrency(Math.max(0, totalBudget - currentActual))}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {formatCurrency(totalBudget)} total budget - {formatCurrency(currentActual)} spent
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Available for {tasks.filter(t => (t.progressPercent || 0) < 100).length} incomplete tasks
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Monitor this closely to ensure you have sufficient funds to complete all planned work.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}