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
        
        // Performance-adjusted planned cost calculation
        if (taskStart <= pointDate) {
          if (taskEnd <= pointDate) {
            // Task should be completed by this point
            plannedCumulative += estimatedCost;
          } else {
            // Task is partially through - calculate based on time elapsed
            const totalDuration = taskEnd.getTime() - taskStart.getTime();
            const elapsedDuration = pointDate.getTime() - taskStart.getTime();
            const timeProgress = Math.min(Math.max(elapsedDuration / totalDuration, 0), 1);
            
            // For future projections, adjust based on current performance
            // If we're forecasting beyond current date, account for delays
            const isForecasting = pointDate > currentDate;
            const adjustedProgress = isForecasting ? 
              Math.max(0, timeProgress * 0.43) : // Use SPI=0.43 for future performance
              timeProgress;
            
            plannedCumulative += estimatedCost * adjustedProgress;
          }
        }
        
        // Actual cost calculation - use actual cost field directly for accurate cash flow
        if (taskStart <= pointDate && pointDate <= currentDate) {
          // If task has started and we're past start date, include actual costs
          const taskActualCost = parseFloat(task.actualCost ?? '0');
          actualCumulative += taskActualCost;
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

  // Calculate optimal Y-axis domain for executive visibility
  const yAxisDomain = useMemo(() => {
    const allValues = cashFlowData.flatMap(d => [d.plannedCumulative, d.actualCumulative]);
    const maxValue = Math.max(...allValues);
    const minValue = Math.min(...allValues);
    
    // For executive dashboards, ensure meaningful scale that shows project context
    const projectBudgetNum = typeof totalBudget === 'string' ? parseFloat(totalBudget) : totalBudget;
    const chartMax = Math.max(maxValue, projectBudgetNum * 0.4); // Show at least 40% of budget
    const padding = Math.max(chartMax * 0.1, 25000); // 10% padding or 25k minimum
    
    return [
      0, // Always start from zero for budget context
      Math.ceil((chartMax + padding) / 25000) * 25000 // Round to 25k increments
    ];
  }, [cashFlowData, totalBudget]);

  // Find today's position in the chart data
  const todayMarker = useMemo(() => {
    const today = new Date();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[today.getMonth()]} ${today.getFullYear().toString().slice(-2)}`;
  }, []);
  
  // Calculate current project progress for better Y-axis scaling
  const projectMetrics = useMemo(() => {
    const taskSum = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0);
    const actualSum = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost ?? '0'), 0);
    const plannedToDate = cashFlowData.find(d => d.month === todayMarker)?.plannedCumulative || 0;
    const actualToDate = cashFlowData.find(d => d.month === todayMarker)?.actualCumulative || actualSum;
    
    return {
      totalTaskCost: taskSum,
      totalActualCost: actualSum,
      plannedToDate,
      actualToDate,
      variance: actualToDate - plannedToDate,
      variancePercent: plannedToDate > 0 ? ((actualToDate - plannedToDate) / plannedToDate) * 100 : 0
    };
  }, [tasks, cashFlowData, todayMarker]);
  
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
          className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => setExplanationDialog('burnRate')}
          style={{backgroundColor: '#F9FAFB', borderColor: '#001F3F'}}
          title="Click to see burn rate calculation methodology"
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2" style={{color: '#001F3F'}} />
              <div>
                <p className="text-sm font-medium" style={{color: '#001F3F'}}>Monthly Burn Rate</p>
                <p className="text-xl font-bold" style={{color: '#001F3F'}}>{formatCurrency(monthlyBurnRate)}</p>
                <p className="text-xs text-gray-600 mt-1">Average monthly spending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => setExplanationDialog('utilization')}
          style={{backgroundColor: '#F9FAFB', borderColor: '#001F3F'}}
          title="Click to see budget utilization breakdown"
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <TrendingUp className="h-5 w-5 mr-2" style={{color: '#001F3F'}} />
              <div>
                <p className="text-sm font-medium" style={{color: '#001F3F'}}>Budget Utilization</p>
                <p className="text-xl font-bold" style={{color: '#001F3F'}}>
                  {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
                </p>
                <p className="text-xs text-gray-600 mt-1">Percentage of budget used</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="border shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => setExplanationDialog('remaining')}
          style={{backgroundColor: '#F9FAFB', borderColor: '#001F3F'}}
          title="Click to see remaining budget calculation"
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2" style={{color: '#001F3F'}} />
              <div>
                <p className="text-sm font-medium" style={{color: '#001F3F'}}>Remaining Budget</p>
                <p className="text-xl font-bold" style={{color: '#001F3F'}}>
                  {formatCurrency(Math.max(0, totalBudget - currentActual))}
                </p>
                <p className="text-xs text-gray-600 mt-1">Available for future tasks</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Chart */}
      <Card style={{backgroundColor: '#F3F4F6', borderColor: '#001F3F'}}>
        <CardHeader>
          <CardTitle className="flex items-center" style={{color: '#001F3F'}}>
            <TrendingUp className="mr-2 h-5 w-5" style={{color: '#001F3F'}} />
            Cash Flow Forecast
          </CardTitle>
          <p className="text-sm text-gray-600">
            Executive cash flow analysis - Real-time budget tracking with enhanced variance detection for strategic decision making
          </p>
        </CardHeader>
        <CardContent>
          <div className="h-96 relative">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart 
                data={cashFlowData} 
                margin={{ top: 20, right: 40, left: 40, bottom: 20 }}
              >
                {/* Executive-grade grid */}
                <CartesianGrid 
                  strokeDasharray="2 2" 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeOpacity={0.2}
                />
                
                {/* Professional X-axis */}
                <XAxis 
                  dataKey="month" 
                  tick={{ 
                    fontSize: 11, 
                    fill: "hsl(var(--muted-foreground))",
                    fontWeight: 500 
                  }}
                  interval="preserveStartEnd"
                  axisLine={{ 
                    stroke: "hsl(var(--border))", 
                    strokeWidth: 1 
                  }}
                  tickLine={{ 
                    stroke: "hsl(var(--border))", 
                    strokeWidth: 1 
                  }}
                />
                
                {/* Executive Y-axis */}
                <YAxis 
                  domain={yAxisDomain}
                  tick={{ 
                    fontSize: 11, 
                    fill: "hsl(var(--muted-foreground))",
                    fontWeight: 500 
                  }}
                  tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                  axisLine={{ 
                    stroke: "hsl(var(--border))", 
                    strokeWidth: 1 
                  }}
                  tickLine={{ 
                    stroke: "hsl(var(--border))", 
                    strokeWidth: 1 
                  }}
                />
                
                {/* Executive tooltip */}
                <Tooltip 
                  formatter={(value: number, name: string) => [
                    formatCurrency(value), 
                    name === 'plannedCumulative' ? 'Planned Spend' : 'Actual Spend'
                  ]}
                  labelFormatter={(label) => `Period: ${label}`}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    fontSize: "12px",
                    fontWeight: "500"
                  }}
                />
                
                {/* Executive legend */}
                <Legend 
                  wrapperStyle={{
                    fontSize: "12px",
                    fontWeight: "500",
                    paddingTop: "10px"
                  }}
                />
                
                {/* Executive "Today" reference line */}
                <ReferenceLine 
                  x={todayMarker} 
                  stroke="hsl(var(--warning))" 
                  strokeWidth={3}
                  strokeDasharray="8 4"
                  label={{ 
                    value: "Today", 
                    position: "top",
                    offset: 5,
                    style: { 
                      fill: "hsl(var(--warning))", 
                      fontSize: "12px", 
                      fontWeight: "700",
                      textAnchor: "middle",
                      dominantBaseline: "middle",
                      background: "hsl(var(--card))",
                      padding: "4px 8px",
                      borderRadius: "4px"
                    }
                  }}
                />
                
                {/* Planned spend line - Executive blue gradient */}
                <Line 
                  type="monotone" 
                  dataKey="plannedCumulative" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={4}
                  name="Planned Spend"
                  strokeDasharray="8 4"
                  dot={{ 
                    fill: "hsl(var(--primary))", 
                    strokeWidth: 2, 
                    r: 5,
                    fillOpacity: 0.8 
                  }}
                  activeDot={{ 
                    r: 8, 
                    fill: "hsl(var(--primary))", 
                    strokeWidth: 3,
                    stroke: "hsl(var(--card))"
                  }}
                />
                
                {/* Actual spend line - Executive red gradient */}
                <Line 
                  type="monotone" 
                  dataKey="actualCumulative" 
                  stroke="hsl(var(--destructive))" 
                  strokeWidth={4}
                  name="Actual Spend"
                  dot={{ 
                    fill: "hsl(var(--destructive))", 
                    strokeWidth: 2, 
                    r: 5,
                    fillOpacity: 0.8 
                  }}
                  activeDot={{ 
                    r: 8, 
                    fill: "hsl(var(--destructive))", 
                    strokeWidth: 3,
                    stroke: "hsl(var(--card))"
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          
          {/* Executive Analysis */}
          <div className="mt-6 p-5 bg-muted border border-border rounded-lg">
            <h4 className="font-semibold text-hierarchy-primary mb-3 flex items-center">
              <TrendingUp className="w-4 h-4 mr-2 text-primary" />
              Executive Cash Flow Analysis
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-hierarchy-secondary">
                  <strong className="text-hierarchy-primary">Current Position:</strong>
                  <br />
                  {projectMetrics.variance > 0 ? 
                    <span className="text-red-600 font-medium">Over planned spend</span> : 
                    <span className="text-green-600 font-medium">Under planned spend</span>
                  } by {formatCurrency(Math.abs(projectMetrics.variance))}
                </p>
              </div>
              <div>
                <p className="text-hierarchy-secondary">
                  <strong className="text-hierarchy-primary">Budget Utilization:</strong>
                  <br />
                  <span className="font-medium">
                    {((projectMetrics.totalActualCost / totalBudget) * 100).toFixed(1)}%
                  </span> of {formatCurrency(totalBudget)} total budget
                </p>
              </div>
              <div>
                <p className="text-hierarchy-secondary">
                  <strong className="text-hierarchy-primary">Burn Rate Trend:</strong>
                  <br />
                  <span className="font-medium">
                    {formatCurrency(monthlyBurnRate)}/month
                  </span> average spending rate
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