import { useMemo, useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine, Area, AreaChart, BarChart, Bar } from "recharts";
import { formatCurrency } from "@/lib/earned-value";
import { TrendingUp, DollarSign, ChevronDown, ChevronUp, BarChart3 } from "lucide-react";
import { useDashboardState } from "@/lib/dashboard-state";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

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
  monthlyPlanned: number;
  monthlyActual: number;
  variance: number;
}

export function CashFlowForecast({ tasks: propTasks, projectStartDate, projectEndDate, projectBudget }: CashFlowForecastProps) {
  // Use centralized dashboard state for real-time synchronization with all dashboard changes
  const { tasks: centralizedTasks } = useDashboardState();
  // Always prioritize centralized tasks for real-time updates, fallback to props if empty
  const tasks = centralizedTasks.length > 0 ? centralizedTasks : propTasks;
  
  // State for managing explanation dialogs and monthly chart visibility
  const [explanationDialog, setExplanationDialog] = useState<'burnRate' | 'utilization' | 'remaining' | null>(null);
  const [showMonthlyChart, setShowMonthlyChart] = useState(false);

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
      
      // Calculate monthly spend for granular analysis
      const prevPlanned = dataPoints.length > 0 ? dataPoints[dataPoints.length - 1].plannedCumulative : 0;
      const prevActual = dataPoints.length > 0 ? dataPoints[dataPoints.length - 1].actualCumulative : 0;
      const monthlyPlanned = Math.round(plannedCumulative) - prevPlanned;
      const monthlyActual = Math.round(actualCumulative) - prevActual;
      const variance = Math.round(actualCumulative) - Math.round(plannedCumulative);

      // Create consistent month label that represents the period ending at pointDate
      const monthLabel = `${months[currentPoint.getMonth()]} ${currentPoint.getFullYear().toString().slice(-2)}`;
      
      dataPoints.push({
        date: pointDate.toISOString().split('T')[0],
        plannedCumulative: Math.round(plannedCumulative),
        actualCumulative: Math.round(actualCumulative),
        month: monthLabel,
        monthlyPlanned,
        monthlyActual,
        variance
      });
      
      // Debug logging for current month to verify labeling
      if (currentPoint.getMonth() === new Date().getMonth() && currentPoint.getFullYear() === new Date().getFullYear()) {
        console.log('📅 CURRENT MONTH DATA POINT - DETAILED:', {
          currentPointMonth: currentPoint.getMonth(),
          currentPointYear: currentPoint.getFullYear(),
          pointDate: pointDate.toDateString(),
          monthLabel: monthLabel,
          todayMonth: new Date().getMonth(),
          todayYear: new Date().getFullYear(),
          todayDate: new Date().toDateString()
        });
      }
      
      // Debug: Log data point creation to verify month labeling
      if (currentPoint.getMonth() === new Date().getMonth()) {
        console.log('📅 CURRENT MONTH DATA POINT:', {
          currentPointMonth: currentPoint.getMonth(),
          currentPointYear: currentPoint.getFullYear(),
          monthLabel: `${months[currentPoint.getMonth()]} ${currentPoint.getFullYear().toString().slice(-2)}`,
          todayMonth: new Date().getMonth(),
          todayYear: new Date().getFullYear()
        });
      }
      
      currentPoint = new Date(currentPoint.getFullYear(), currentPoint.getMonth() + 1, 1);
    }
    
    return dataPoints;
  }, [tasks, projectStartDate, projectEndDate]);

  // Find today's position in the chart data - FIXED: Match exact data point format
  const todayMarker = useMemo(() => {
    const today = new Date(); // Use actual current date
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    // Match the exact format used in data generation: month-end approach
    // Find the data point that represents the current month
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    
    // The data points use this exact format, so we need to match it
    const marker = `${months[currentMonth]} ${currentYear.toString().slice(-2)}`;
    
    console.log('🔍 TODAY MARKER DEBUG - COMPREHENSIVE FIX:', {
      todayDate: today.toDateString(),
      todayISO: today.toISOString(),
      currentDay: today.getDate(),
      currentMonth: currentMonth,
      currentYear: currentYear,
      monthName: months[currentMonth],
      yearShort: currentYear.toString().slice(-2),
      calculatedMarker: marker,
      dataPointsPreview: cashFlowData?.slice(0, 3)?.map(d => d.month) || []
    });
    return marker;
  }, []);

  const cashFlowData = generateCashFlowData;
  const currentData = cashFlowData[cashFlowData.length - 1];
  
  // DEBUG: Log cashflow data to understand the month values
  console.log('🔍 CASH FLOW DATA DEBUG:', {
    dataPoints: cashFlowData.map(d => d.month),
    todayMarkerLookup: todayMarker,
    matchFound: cashFlowData.some(d => d.month === todayMarker)
  });
  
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
    <div>
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card 
          className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => setExplanationDialog('burnRate')}
          title="Click to see burn rate calculation methodology"
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">Monthly Burn Rate</p>
                <p className="text-xl font-bold text-blue-600">{formatCurrency(monthlyBurnRate)}</p>
                <p className="text-xs text-gray-600 mt-1">Average monthly spending</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => setExplanationDialog('utilization')}
          title="Click to see budget utilization breakdown"
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <TrendingUp className="h-5 w-5 mr-2 text-teal-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">Budget Utilization</p>
                <p className="text-xl font-bold text-teal-600">
                  {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
                </p>
                <p className="text-xs text-gray-600 mt-1">Percentage of budget used</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md hover:scale-105 transition-all duration-200 cursor-pointer"
          onClick={() => setExplanationDialog('remaining')}
          title="Click to see remaining budget calculation"
        >
          <CardContent className="p-4">
            <div className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2 text-violet-600" />
              <div>
                <p className="text-sm font-medium text-gray-900">Remaining Budget</p>
                <p className="text-xl font-bold text-violet-600">
                  {formatCurrency(Math.max(0, totalBudget - currentActual))}
                </p>
                <p className="text-xs text-gray-600 mt-1">Available for future tasks</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cash Flow Chart - Direct rendering without duplicate card wrapper */}
      <div>
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-gray-900 flex items-center">
            <TrendingUp className="mr-2 h-5 w-5 text-blue-600" />
            Cash Flow Forecast
          </h3>
          <p className="text-sm text-gray-600">
            Executive cash flow analysis - Real-time budget tracking with enhanced variance detection for strategic decision making
          </p>
        </div>
        <div>
          {/* Enhanced Chart with Variance Analysis */}
          <div className="h-96 relative">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart 
                data={cashFlowData} 
                margin={{ top: 30, right: 120, left: 60, bottom: 60 }}
              >
                {/* Executive-grade grid */}
                <CartesianGrid 
                  strokeDasharray="2 2" 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeOpacity={0.2}
                />
                
                {/* Enhanced X-axis with Date Label */}
                <XAxis 
                  dataKey="month" 
                  label={{ 
                    value: 'Date', 
                    position: 'insideBottom', 
                    offset: -5,
                    style: { textAnchor: 'middle', fontSize: '12px', fontWeight: '600', fill: '#374151' }
                  }}
                  tick={{ 
                    fontSize: 10, 
                    fill: "#6B7280",
                    fontWeight: 500 
                  }}
                  interval={1} // Show every other month to reduce crowding
                  axisLine={{ 
                    stroke: "#D1D5DB", 
                    strokeWidth: 1 
                  }}
                  tickLine={{ 
                    stroke: "#D1D5DB", 
                    strokeWidth: 1 
                  }}
                />
                
                {/* Enhanced Y-axis with Cash Flow Label */}
                <YAxis 
                  domain={yAxisDomain}
                  label={{ 
                    value: 'Cash Flow ($k)', 
                    angle: -90, 
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: '12px', fontWeight: '600', fill: '#374151' }
                  }}
                  tick={{ 
                    fontSize: 10, 
                    fill: "#6B7280",
                    fontWeight: 500 
                  }}
                  tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                  axisLine={{ 
                    stroke: "#D1D5DB", 
                    strokeWidth: 1 
                  }}
                  tickLine={{ 
                    stroke: "#D1D5DB", 
                    strokeWidth: 1 
                  }}
                />
                
                {/* Enhanced Interactive Tooltip with Delta */}
                <Tooltip 
                  formatter={(value: number, name: string, props) => {
                    const dataPoint = props.payload;
                    if (name === 'plannedCumulative') {
                      return [formatCurrency(value), 'Planned Spend'];
                    } else if (name === 'actualCumulative') {
                      const delta = dataPoint.variance;
                      const deltaText = delta < 0 ? `(${formatCurrency(Math.abs(delta))} under)` : `(+${formatCurrency(delta)} over)`;
                      return [formatCurrency(value), `Actual Spend ${deltaText}`];
                    }
                    return [formatCurrency(value), name];
                  }}
                  labelFormatter={(label) => `${label} Cumulative Spend`}
                  contentStyle={{
                    backgroundColor: "white",
                    border: "1px solid #E5E7EB",
                    borderRadius: "8px",
                    boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                    fontSize: "12px",
                    fontWeight: "500",
                    padding: "8px 12px"
                  }}
                />
                
                {/* Top-Right Legend */}
                <Legend 
                  verticalAlign="top"
                  height={25}
                  iconType="line"
                  wrapperStyle={{
                    fontSize: "11px",
                    fontWeight: "500",
                    paddingTop: "0px",
                    paddingRight: "20px",
                    textAlign: "right"
                  }}
                />
                
                {/* Enhanced "Today" Marker with Orange Accent */}
                <ReferenceLine 
                  x={todayMarker} 
                  stroke="#F97316" 
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  label={{ 
                    value: "Today", 
                    position: "top",
                    offset: 8,
                    style: { 
                      fill: "#F97316", 
                      fontSize: "11px", 
                      fontWeight: "700",
                      textAnchor: "middle",
                      dominantBaseline: "middle"
                    }
                  }}
                />
                
                {/* Note: Variance highlighting through tooltips and annotations */}
                
                {/* Planned Spend Line - Dashed with 70% Opacity */}
                <Line 
                  type="monotone" 
                  dataKey="plannedCumulative" 
                  stroke="#3B82F6" 
                  strokeWidth={2}
                  strokeOpacity={0.7}
                  name="Planned Spend"
                  strokeDasharray="6 3"
                  dot={{ 
                    fill: "#3B82F6", 
                    strokeWidth: 1, 
                    r: 3,
                    fillOpacity: 0.7 
                  }}
                  activeDot={{ 
                    r: 6, 
                    fill: "#3B82F6", 
                    strokeWidth: 2,
                    stroke: "white",
                    fillOpacity: 0.9
                  }}
                />
                
                {/* Actual Spend Line - Solid and Thicker */}
                <Line 
                  type="monotone" 
                  dataKey="actualCumulative" 
                  stroke="#EF4444" 
                  strokeWidth={3}
                  name="Actual Spend"
                  dot={{ 
                    fill: "#EF4444", 
                    strokeWidth: 2, 
                    r: 4,
                    fillOpacity: 1 
                  }}
                  activeDot={{ 
                    r: 7, 
                    fill: "#EF4444", 
                    strokeWidth: 3,
                    stroke: "white"
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          
          {/* Collapsible Monthly Analysis Button */}
          <div className="mt-6">
            <Button
              onClick={() => setShowMonthlyChart(!showMonthlyChart)}
              variant="outline"
              className="w-full rounded-full px-6 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium shadow-sm flex items-center justify-center gap-2"
            >
              <BarChart3 className="w-4 h-4" />
              {showMonthlyChart ? 'Hide' : 'Show'} Monthly Spend Analysis
              {showMonthlyChart ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
          
          {/* Collapsible Monthly Analysis Chart - Much Larger When Visible */}
          {showMonthlyChart && (
            <div className="h-80 mt-4">
              <h5 className="text-sm font-medium text-gray-700 mb-3 flex items-center">
                <DollarSign className="w-4 h-4 mr-1 text-blue-600" />
                Monthly Spend Breakdown - Variance Analysis
              </h5>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={cashFlowData} 
                margin={{ top: 20, right: 30, left: 50, bottom: 40 }}
              >
                <CartesianGrid strokeDasharray="2 2" stroke="#E5E7EB" strokeOpacity={0.5} />
                <XAxis 
                  dataKey="month" 
                  tick={{ fontSize: 11, fill: "#6B7280", fontWeight: 500 }}
                  interval={0}
                  axisLine={{ stroke: "#D1D5DB" }}
                  tickLine={{ stroke: "#D1D5DB" }}
                  angle={-45}
                  textAnchor="end"
                  height={60}
                />
                <YAxis 
                  tick={{ fontSize: 11, fill: "#6B7280", fontWeight: 500 }}
                  tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                  axisLine={{ stroke: "#D1D5DB" }}
                  tickLine={{ stroke: "#D1D5DB" }}
                  label={{ 
                    value: 'Monthly Spend ($k)', 
                    angle: -90, 
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: '12px', fontWeight: '600', fill: '#374151' }
                  }}
                />
                <Tooltip 
                  formatter={(value: number, name: string) => {
                    const displayName = name === 'monthlyPlanned' ? 'Planned Monthly' : 'Actual Monthly';
                    return [formatCurrency(value), displayName];
                  }}
                  labelFormatter={(label) => `${label} - Monthly Analysis`}
                  contentStyle={{
                    backgroundColor: "white",
                    border: "1px solid #E5E7EB",
                    borderRadius: "8px",
                    fontSize: "12px",
                    fontWeight: "500",
                    padding: "8px 12px"
                  }}
                />
                <Bar 
                  dataKey="monthlyPlanned" 
                  fill="#3B82F6" 
                  fillOpacity={0.6}
                  name="monthlyPlanned"
                  radius={[3, 3, 0, 0]}
                />
                <Bar 
                  dataKey="monthlyActual" 
                  fill="#EF4444" 
                  name="monthlyActual"
                  radius={[3, 3, 0, 0]}
                />
                <Legend 
                  formatter={(value) => value === 'monthlyPlanned' ? 'Planned Monthly' : 'Actual Monthly'}
                  wrapperStyle={{
                    fontSize: "12px",
                    fontWeight: "500",
                    paddingTop: "10px"
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
            </div>
          )}
          
          {/* Executive Analysis - White Card */}
          <div className="mt-6 p-5 bg-white border border-gray-200 rounded-lg shadow-sm">
            <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
              <TrendingUp className="w-4 h-4 mr-2 text-blue-600" />
              Executive Cash Flow Analysis
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-gray-600">
                  <strong className="text-gray-900">Current Position:</strong>
                  <br />
                  {projectMetrics.variance > 0 ? 
                    <span className="text-red-600 font-medium">Over planned spend</span> : 
                    <span className="text-green-600 font-medium">Under planned spend</span>
                  } by {formatCurrency(Math.abs(projectMetrics.variance))}
                  {/* Directional Annotation */}
                  {projectMetrics.variance < 0 && (
                    <span className="text-xs text-gray-500 block mt-1">
                      ↓ ${Math.abs(projectMetrics.variance / 1000).toFixed(0)}k under planned
                    </span>
                  )}
                </p>
              </div>
              <div>
                <p className="text-gray-600">
                  <strong className="text-gray-900">Budget Utilization:</strong>
                  <br />
                  <span className="font-medium">
                    {((projectMetrics.totalActualCost / totalBudget) * 100).toFixed(1)}%
                  </span> of {formatCurrency(totalBudget)} total budget
                </p>
              </div>
              <div>
                <p className="text-gray-600">
                  <strong className="text-gray-900">Burn Rate Trend:</strong>
                  <br />
                  <span className="font-medium">
                    {formatCurrency(monthlyBurnRate)}/month
                  </span> average spending rate
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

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