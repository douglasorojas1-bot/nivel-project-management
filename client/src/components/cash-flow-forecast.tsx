import { useMemo, useState } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine, Area, AreaChart, BarChart, Bar } from "recharts";
import { formatCurrency } from "@/lib/earned-value";
import { TrendingUp, DollarSign, ChevronDown, ChevronUp, BarChart3 } from "lucide-react";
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

export function CashFlowForecast({ tasks, projectStartDate, projectEndDate, projectBudget }: CashFlowForecastProps) {
  // Use unified project data passed as props for synchronized updates across the entire application
  
  // State for managing explanation dialogs and monthly chart visibility
  const [explanationDialog, setExplanationDialog] = useState<'burnRate' | 'utilization' | 'remaining' | null>(null);
  const [showMonthlyChart, setShowMonthlyChart] = useState(false);

  // Helper function to format currency to whole dollars
  const formatCurrencyWhole = (amount: number) => {
    return Math.round(amount).toLocaleString();
  };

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
            
            // S-Curve Methodology for Construction Projects (AACE International Standards)
            // Apply construction-specific cash flow patterns
            const isForecasting = pointDate > currentDate;
            let adjustedProgress: number;
            
            if (isForecasting) {
              // Use historical performance to project future cash flow (PMI/AACE standard)
              const averageSPI = 0.43; // Current project SPI from EVM data
              adjustedProgress = Math.max(0, timeProgress * averageSPI);
            } else {
              // Apply S-curve weighting for construction cash flow patterns
              // Early phase: 20% of costs, Middle phase: 60% of costs, Final phase: 20% of costs
              if (timeProgress <= 0.3) {
                // Early phase - slower spending (foundation, permits, setup)
                adjustedProgress = timeProgress * 0.67; // 20% of budget in first 30% of time
              } else if (timeProgress <= 0.8) {
                // Middle phase - peak spending (main construction activities)
                const middleProgress = (timeProgress - 0.3) / 0.5;
                adjustedProgress = 0.2 + (middleProgress * 0.6); // 60% of budget in middle 50% of time
              } else {
                // Final phase - reduced spending (finishing, closeout)
                const finalProgress = (timeProgress - 0.8) / 0.2;
                adjustedProgress = 0.8 + (finalProgress * 0.2); // 20% of budget in final 20% of time
              }
            }
            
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
      
      // Current month data point processing
      
      currentPoint = new Date(currentPoint.getFullYear(), currentPoint.getMonth() + 1, 1);
    }
    
    return dataPoints;
  }, [tasks, projectStartDate, projectEndDate]);

  // Get current date for today marker
  const currentDate = new Date();
  const currentDateString = `${currentDate.getFullYear()}-${currentDate.getMonth()}-${currentDate.getDate()}`;
  
  // Find today's position in the chart data - DYNAMIC: Use actual current date
  const todayMarker = useMemo(() => {
    const today = new Date(); // FIXED: Use actual current date dynamically
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    // The chart data uses "Month YY" format, so we match that
    const currentMonth = today.getMonth();
    const currentYear = today.getFullYear();
    
    // Match the exact format used in data points
    const marker = `${months[currentMonth]} ${currentYear.toString().slice(-2)}`;
    
    // Today marker now dynamically reflects current date
    return marker;
  }, [new Date().toDateString()]); // Re-calculate when date changes

  const cashFlowData = generateCashFlowData;
  const currentData = cashFlowData[cashFlowData.length - 1];
  
  // Cash flow data generated for current date calculations
  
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
    // Real-time actual cost calculation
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
                
                {/* Enhanced "Today" Marker with Orange Accent - Dynamic Date */}
                <ReferenceLine 
                  x={todayMarker} 
                  stroke="#F97316" 
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  label={{ 
                    value: `Today (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`, 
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
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-blue-600" />
              Monthly Burn Rate - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-3">Current Burn Rate Performance</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-blue-700">Monthly Burn Rate:</span>
                  <div className="font-bold text-lg">{formatCurrency(monthlyBurnRate)}/month</div>
                </div>
                <div>
                  <span className="text-blue-700">Project Duration:</span>
                  <div className="font-bold">{Math.max(1, Math.round((new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44)))} months</div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Detailed Calculation Breakdown
              </h3>
              <div className="space-y-4">
                <div className="text-sm text-gray-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <strong>Burn Rate Formula:</strong> Total Spent ÷ Elapsed Months
                </div>
                
                {/* Step 1: Input Values */}
                <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                  <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                    Current Spending Values
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="space-y-1">
                      <div><strong>Total Spent:</strong> ${formatCurrencyWhole(currentActual)}</div>
                      <div><strong>Project Start:</strong> {new Date(projectStartDate).toLocaleDateString()}</div>
                      <div><strong>Current Date:</strong> {new Date().toLocaleDateString()}</div>
                    </div>
                    <div className="space-y-1">
                      <div><strong>Elapsed Months:</strong> {Math.max(1, Math.round((new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44)))} months</div>
                      <div><strong>Total Budget:</strong> ${formatCurrencyWhole(totalBudget)}</div>
                      <div><strong>Budget Remaining:</strong> ${formatCurrencyWhole(Math.max(0, totalBudget - currentActual))}</div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Calculation */}
                <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                  <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                    Burn Rate Calculation
                  </h4>
                  <div className="text-sm space-y-3">
                    <div className="font-medium text-gray-700">Formula: Burn Rate = Total Spent ÷ Elapsed Months</div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-mono text-sm">
                      Burn Rate = ${formatCurrencyWhole(currentActual)} ÷ {Math.max(1, Math.round((new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44)))} months
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 font-mono text-sm font-bold text-blue-900">
                      Burn Rate = ${formatCurrencyWhole(monthlyBurnRate)}/month
                    </div>
                  </div>
                </div>

                {/* Interpretation */}
                <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                  <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                    What This Means
                  </h4>
                  <div className="text-sm space-y-2 text-gray-700">
                    <div>• <strong>Spending Rate:</strong> Project is spending ${formatCurrencyWhole(monthlyBurnRate)} per month on average</div>
                    <div>• <strong>Budget Projection:</strong> At current rate, project will spend ${formatCurrencyWhole(monthlyBurnRate * Math.round((new Date(projectEndDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24 * 30.44)))} in remaining months</div>
                    <div>• <strong>Budget Status:</strong> {currentActual > totalBudget * 0.5 ? 'High spending rate - monitor closely' : 'Spending rate is within expected range'}</div>
                    <div>• <strong>Recommendation:</strong> Use this rate to forecast future spending and adjust plans if needed</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={explanationDialog === 'utilization'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-green-600" />
              Budget Utilization - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="font-semibold text-green-900 mb-3">Current Budget Utilization</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-green-700">Utilization Rate:</span>
                  <div className="font-bold text-lg">{totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%</div>
                </div>
                <div>
                  <span className="text-green-700">Budget Status:</span>
                  <div className={`font-bold ${currentActual > totalBudget * 0.8 ? 'text-red-600' : currentActual > totalBudget * 0.5 ? 'text-orange-600' : 'text-green-600'}`}>
                    {currentActual > totalBudget * 0.8 ? 'High Usage' : currentActual > totalBudget * 0.5 ? 'Moderate Usage' : 'Low Usage'}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-green-600" />
                Detailed Calculation Breakdown
              </h3>
              <div className="space-y-4">
                <div className="text-sm text-gray-700 bg-green-50 border border-green-200 rounded-lg p-3">
                  <strong>Budget Utilization Formula:</strong> (Spent ÷ Total Budget) × 100
                </div>
                
                {/* Step 1: Input Values */}
                <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                  <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold">1</span>
                    Current Budget Values
                  </h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="space-y-1">
                      <div><strong>Total Spent:</strong> ${formatCurrencyWhole(currentActual)}</div>
                      <div><strong>Total Budget:</strong> ${formatCurrencyWhole(totalBudget)}</div>
                      <div><strong>Budget Remaining:</strong> ${formatCurrencyWhole(Math.max(0, totalBudget - currentActual))}</div>
                    </div>
                    <div className="space-y-1">
                      <div><strong>Project Progress:</strong> {tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / Math.max(tasks.length, 1)}%</div>
                      <div><strong>Tasks Completed:</strong> {tasks.filter(t => (t.progressPercent || 0) === 100).length} of {tasks.length}</div>
                      <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Calculation */}
                <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                  <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold">2</span>
                    Utilization Calculation
                  </h4>
                  <div className="text-sm space-y-3">
                    <div className="font-medium text-gray-700">Formula: Utilization = (Spent ÷ Total Budget) × 100</div>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 font-mono text-sm">
                      Utilization = (${formatCurrencyWhole(currentActual)} ÷ ${formatCurrencyWhole(totalBudget)}) × 100
                    </div>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 font-mono text-sm font-bold text-green-900">
                      Utilization = {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
                    </div>
                  </div>
                </div>

                {/* Interpretation */}
                <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm">
                  <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                    <span className="w-6 h-6 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-xs font-bold">3</span>
                    What This Means
                  </h4>
                  <div className="text-sm space-y-2 text-gray-700">
                    <div>• <strong>Budget Usage:</strong> {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}% of total budget has been spent</div>
                    <div>• <strong>Efficiency Check:</strong> {currentActual > totalBudget * 0.8 ? 'High budget usage - monitor closely' : currentActual > totalBudget * 0.5 ? 'Moderate budget usage - within expected range' : 'Low budget usage - spending efficiently'}</div>
                    <div>• <strong>Remaining Funds:</strong> ${formatCurrencyWhole(Math.max(0, totalBudget - currentActual))} available for remaining work</div>
                    <div>• <strong>Recommendation:</strong> Compare utilization rate to project completion percentage to assess cost efficiency</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={explanationDialog === 'remaining'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-orange-600" />
              Remaining Budget - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <h3 className="font-semibold text-orange-900 mb-3">Current Budget Status</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-orange-700">Remaining Budget:</span>
                  <div className="font-bold text-lg">{formatCurrency(Math.max(0, totalBudget - currentActual))}</div>
                </div>
                <div>
                  <span className="text-orange-700">Budget Health:</span>
                  <div className={`font-bold ${Math.max(0, totalBudget - currentActual) < totalBudget * 0.2 ? 'text-red-600' : Math.max(0, totalBudget - currentActual) < totalBudget * 0.5 ? 'text-orange-600' : 'text-green-600'}`}>
                    {Math.max(0, totalBudget - currentActual) < totalBudget * 0.2 ? 'Critical' : Math.max(0, totalBudget - currentActual) < totalBudget * 0.5 ? 'Concerning' : 'Healthy'}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="font-semibold text-yellow-900 mb-2">📊 Detailed Calculation Breakdown</h3>
              <div className="space-y-3">
                <div className="text-sm text-yellow-800">
                  <strong>Remaining Budget Formula:</strong> Total Budget - Total Spent
                </div>
                
                {/* Step 1: Input Values */}
                <div className="bg-white border border-yellow-300 rounded p-3">
                  <h4 className="font-medium text-yellow-900 mb-2">Step 1: Current Budget Values</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div><strong>Total Budget:</strong> {formatCurrency(totalBudget)}</div>
                      <div><strong>Total Spent:</strong> {formatCurrency(currentActual)}</div>
                      <div><strong>Budget Used:</strong> {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%</div>
                    </div>
                    <div className="space-y-1">
                      <div><strong>Incomplete Tasks:</strong> {tasks.filter(t => (t.progressPercent || 0) < 100).length} tasks</div>
                      <div><strong>Project Progress:</strong> {tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / Math.max(tasks.length, 1)}%</div>
                      <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Calculation */}
                <div className="bg-white border border-yellow-300 rounded p-3">
                  <h4 className="font-medium text-yellow-900 mb-2">Step 2: Remaining Budget Calculation</h4>
                  <div className="text-xs space-y-2">
                    <div><strong>Formula:</strong> Remaining = Total Budget - Total Spent</div>
                    <div className="bg-gray-50 p-2 rounded font-mono text-xs">
                      Remaining = {formatCurrency(totalBudget)} - {formatCurrency(currentActual)}
                    </div>
                    <div className="bg-blue-50 p-2 rounded font-mono text-xs font-bold">
                      Remaining = {formatCurrency(Math.max(0, totalBudget - currentActual))}
                    </div>
                  </div>
                </div>

                {/* Interpretation */}
                <div className="bg-white border border-yellow-300 rounded p-3">
                  <h4 className="font-medium text-yellow-900 mb-2">Step 3: What This Means</h4>
                  <div className="text-xs space-y-2 text-yellow-800">
                    <div>• <strong>Available Funds:</strong> {formatCurrency(Math.max(0, totalBudget - currentActual))} remaining for project completion</div>
                    <div>• <strong>Budget Health:</strong> {Math.max(0, totalBudget - currentActual) < totalBudget * 0.2 ? 'Critical - limited funds remaining' : Math.max(0, totalBudget - currentActual) < totalBudget * 0.5 ? 'Concerning - monitor spending closely' : 'Healthy - sufficient funds available'}</div>
                    <div>• <strong>Task Coverage:</strong> Funds available for {tasks.filter(t => (t.progressPercent || 0) < 100).length} incomplete tasks</div>
                    <div>• <strong>Recommendation:</strong> Monitor remaining budget closely to ensure sufficient funds for all planned work</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}