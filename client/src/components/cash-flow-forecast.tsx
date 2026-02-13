import { useMemo, useRef, useState, useEffect } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart, BarChart, Bar, LabelList, Customized } from "recharts";
import { formatCurrency, calculateCompleteEarnedValueMetrics } from "@/lib/earned-value";
import { TrendingUp, Banknote, ChevronDown, ChevronUp, BarChart3 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChartExportWrapper } from "@/components/chart-export-wrapper";

interface CashFlowForecastProps {
  tasks: Task[];
  projectStartDate: Date | string;
  projectEndDate: Date | string;
  projectBudget?: number;
  aggregatedMonthly?: Array<{ key: string; plannedCumulative: number; actualCumulative: number }>;
  earnedValueMetrics?: {
    plannedValue: number;
    earnedValue: number;
    actualCost: number;
    scheduleVariance: number;
    costVariance: number;
    schedulePerformanceIndex: number;
    costPerformanceIndex: number;
  } | null;
}

interface CashFlowDataPoint {
  date: string;
  plannedCumulative: number;
  actualCumulative: number;
  eacProjection: number; // EAC-based projection line to match budget forecast card
  month: string;
  monthlyPlanned: number;
  monthlyActual: number;
  variance: number; // cumulative variance (Actual to date − Planned to date)
  monthlyVariance?: number; // monthly variance (Actual − Planned)
  monthlyVariancePercent?: number; // (monthlyVariance ÷ monthlyPlanned) × 100
}

export function CashFlowForecast({ tasks, projectStartDate, projectEndDate, projectBudget, aggregatedMonthly, earnedValueMetrics }: CashFlowForecastProps) {
  // Use unified project data passed as props for synchronized updates across the entire application
  
  // State for managing explanation dialogs and monthly chart visibility
  const [explanationDialog, setExplanationDialog] = useState<'burnRate' | 'utilization' | 'remaining' | null>(null);
  const [showMonthlyChart, setShowMonthlyChart] = useState(false);

  const InlineSvgLegend = ({
    items,
    x = 20,
    y = 12,
    gap = 180,
  }: {
    items: Array<{ label: string; color: string; type?: 'line' | 'bar'; dashArray?: string }>;
    x?: number;
    y?: number;
    gap?: number;
  }) => (
    <g transform={`translate(${x}, ${y})`}>
      {items.map((item, index) => (
        <g key={`${item.label}-${index}`} transform={`translate(${index * gap}, 0)`}>
          {item.type === 'bar' ? (
            <rect x={0} y={-4} width={18} height={6} rx={2} fill={item.color} />
          ) : (
            <line
              x1={0}
              y1={0}
              x2={26}
              y2={0}
              stroke={item.color}
              strokeWidth={item.type === 'line' ? 3 : 2}
              strokeDasharray={item.dashArray}
            />
          )}
          <text x={32} y={4} fill="#374151" fontSize={11} fontWeight="600">
            {item.label}
          </text>
        </g>
      ))}
    </g>
  );

  // Prefer server-provided EVM metrics; fallback to local calculation
  const evm = useMemo(() => {
    return earnedValueMetrics ?? calculateCompleteEarnedValueMetrics(tasks);
  }, [earnedValueMetrics, tasks]);

  // Calculate EAC using same method as Budget Forecast card for consistency
  const eacForecast = useMemo(() => {
    const AC = evm.actualCost || 0;
    const EV = evm.earnedValue || 0;
    const BAC = projectBudget || 0;
    const CPI = evm.costPerformanceIndex || 1.0;
    // PMI Standard: EAC = AC + ((BAC - EV) / CPI)
    return AC + ((BAC - EV) / Math.max(CPI, 0.1));
  }, [evm, projectBudget]);

  // Helper function to format currency to whole dollars
  const formatCurrencyWhole = (amount: number) => {
    return Math.round(amount).toLocaleString();
  };

  const generateCashFlowData = useMemo((): CashFlowDataPoint[] => {
    // Prefer aggregated server series if provided
    if (aggregatedMonthly && aggregatedMonthly.length > 0) {
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const now = new Date();
      const interim = aggregatedMonthly.map((p, idx, arr) => {
        const [yy, mm] = p.key.split('-');
        const y = parseInt(yy, 10);
        const m = parseInt(mm, 10) - 1;
        const month = `${months[m]} ${String(y).slice(-2)}`;
        const prev = idx > 0 ? arr[idx - 1] : null;
        const plannedCumulative = Math.round(Number(p.plannedCumulative));
        const actualCumulative = Math.round(Number(p.actualCumulative));
        const monthlyPlanned = plannedCumulative - Math.round(Number(prev?.plannedCumulative ?? 0));
        const monthlyActual = actualCumulative - Math.round(Number(prev?.actualCumulative ?? 0));
        const variance = actualCumulative - plannedCumulative;
        const monthlyVariance = monthlyActual - monthlyPlanned;
        const monthlyVariancePercent = monthlyPlanned > 0 ? (monthlyVariance / monthlyPlanned) * 100 : 0;
        const monthEndDate = new Date(y, m + 1, 0);
        return {
          date: `${y}-${String(m + 1).padStart(2, '0')}-01`,
          plannedCumulative,
          actualCumulative,
          eacProjection: 0,
          month,
          monthlyPlanned,
          monthlyActual,
          variance,
          monthlyVariance,
          monthlyVariancePercent,
          monthEndDate
        } as CashFlowDataPoint & { monthEndDate: Date };
      });

      const lastPastIndexCandidate = interim.reduce((latest, point, idx) => {
        return point.monthEndDate <= now ? idx : latest;
      }, -1);
      const lastPastIndex = lastPastIndexCandidate;
      const latestActualEntry = lastPastIndex >= 0 ? interim[lastPastIndex] : null;
      const actualAtCurrent = latestActualEntry?.actualCumulative ?? 0;
      const remaining = Math.max(0, Math.round(eacForecast) - Math.round(actualAtCurrent));
      const weights: number[] = interim.map((p) => (p.monthlyPlanned > 0 ? p.monthlyPlanned : 1));
      let sumW = 0;
      for (let i = 0; i < weights.length; i++) {
        if (i > lastPastIndex) {
          sumW += weights[i];
        }
      }
      let cumW = 0;
      return interim.map((p, idx) => {
        const { monthEndDate: _monthEndDate, ...rest } = p;
        if (idx > lastPastIndex) {
          cumW += weights[idx] || 1;
        }
        const eacProjection = idx <= lastPastIndex
          ? rest.actualCumulative
          : Math.round(actualAtCurrent + (remaining * (cumW / Math.max(1, sumW))));
        return { ...rest, eacProjection };
      });
    }
    const startDate = new Date(projectStartDate);
    const endDate = new Date(projectEndDate);
    const currentDate = new Date();

    // First pass: compute planned/actual monthly cumulatives without EAC projection
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const interim: Array<Omit<CashFlowDataPoint, 'eacProjection'>> = [] as any;

    let currentPoint = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    while (currentPoint <= endDate) {
      const monthEnd = new Date(currentPoint.getFullYear(), currentPoint.getMonth() + 1, 0);
      const pointDate = monthEnd > endDate ? endDate : monthEnd;

      let plannedCumulative = 0;
      let actualCumulative = 0;

      // Calculate cumulative planned and actual up to this point
      tasks.forEach(task => {
        const taskStart = new Date(task.startDate);
        const taskEnd = new Date(task.endDate);
        const estimatedCost = parseFloat(task.estimatedCost ?? '0');

        if (taskStart <= pointDate) {
          if (taskEnd <= pointDate) {
            plannedCumulative += estimatedCost;
          } else {
            const totalDuration = taskEnd.getTime() - taskStart.getTime();
            const elapsedDuration = pointDate.getTime() - taskStart.getTime();
            const timeProgress = Math.min(Math.max(elapsedDuration / totalDuration, 0), 1);
            const isForecasting = pointDate > currentDate;
            let adjustedProgress: number;
            if (isForecasting) {
              const averageSPI = evm.schedulePerformanceIndex || 1.0;
              adjustedProgress = Math.max(0, timeProgress * averageSPI);
            } else {
              if (timeProgress <= 0.3) {
                adjustedProgress = timeProgress * 0.67;
              } else if (timeProgress <= 0.8) {
                const middleProgress = (timeProgress - 0.3) / 0.5;
                adjustedProgress = 0.2 + (middleProgress * 0.6);
              } else {
                const finalProgress = (timeProgress - 0.8) / 0.2;
                adjustedProgress = 0.8 + (finalProgress * 0.2);
              }
            }
            plannedCumulative += estimatedCost * adjustedProgress;
          }
        }

        // Actuals to date
        if (taskStart <= pointDate && pointDate <= currentDate) {
          actualCumulative += parseFloat(task.actualCost ?? '0');
        }
      });

      const prevPlanned = interim.length > 0 ? interim[interim.length - 1].plannedCumulative : 0;
      const prevActual = interim.length > 0 ? interim[interim.length - 1].actualCumulative : 0;
      const monthlyPlanned = Math.round(plannedCumulative) - prevPlanned;
      const monthlyActual = Math.round(actualCumulative) - prevActual;
      const variance = Math.round(actualCumulative) - Math.round(plannedCumulative);
      const monthlyVariance = monthlyActual - monthlyPlanned;
      const monthlyVariancePercent = monthlyPlanned > 0 ? (monthlyVariance / monthlyPlanned) * 100 : 0;
      const monthLabel = `${months[currentPoint.getMonth()]} ${currentPoint.getFullYear().toString().slice(-2)}`;

      interim.push({
        date: pointDate.toISOString().split('T')[0],
        plannedCumulative: Math.round(plannedCumulative),
        actualCumulative: Math.round(actualCumulative),
        month: monthLabel,
        monthlyPlanned,
        monthlyActual,
        variance,
        monthlyVariance,
        monthlyVariancePercent
      });

      currentPoint = new Date(currentPoint.getFullYear(), currentPoint.getMonth() + 1, 1);
    }

    // Second pass: compute EAC-based projection by distributing remaining over future months by planned weights
    const futureStartIndex = interim.findIndex((p) => new Date(p.date) > currentDate);
    let lastPastIndex = futureStartIndex === -1 ? interim.length - 1 : futureStartIndex - 1;
    if (lastPastIndex < -1) {
      lastPastIndex = -1;
    }
    const actualAtCurrent = lastPastIndex >= 0 ? interim[lastPastIndex].actualCumulative : 0;
    const hasFutureMonths = futureStartIndex !== -1 && futureStartIndex < interim.length;
    const remaining = Math.max(0, Math.round(eacForecast) - Math.round(actualAtCurrent));

    let weights: number[] = interim.map((p, idx) => {
      if (!hasFutureMonths) return 0;
      if (idx < futureStartIndex) return 0;
      const weight = Math.max(0, p.monthlyPlanned);
      return weight > 0 ? weight : 1;
    });

    let sumW = hasFutureMonths ? weights.reduce((sum, value) => sum + value, 0) : 0;
    if (hasFutureMonths && sumW === 0) {
      const futureCount = interim.length - futureStartIndex;
      weights = weights.map((value, idx) => (idx >= futureStartIndex ? 1 : 0));
      sumW = Math.max(1, futureCount);
    }

    let cumW = 0;
    const result: CashFlowDataPoint[] = interim.map((p, idx) => {
      if (!hasFutureMonths || sumW === 0) {
        const projection =
          lastPastIndex >= 0 && idx > lastPastIndex ? actualAtCurrent : p.actualCumulative;
        return { ...p, eacProjection: projection } as CashFlowDataPoint;
      }

      if (idx <= lastPastIndex) {
        return { ...p, eacProjection: p.actualCumulative } as CashFlowDataPoint;
      }

      cumW += weights[idx];
      const share = sumW > 0 ? cumW / sumW : 0;
      const eacProjection = Math.round(actualAtCurrent + remaining * share);
      return { ...p, eacProjection } as CashFlowDataPoint;
    });

    return result;
  }, [tasks, projectStartDate, projectEndDate, eacForecast]);

  // Get current date for today marker
  const currentDate = new Date();
  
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
  const lastCashIndex = cashFlowData.length - 1;
  const formatCompactCurrency = (value: number) => {
    if (!Number.isFinite(value)) return '$0';
    if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
    if (Math.abs(value) >= 1_000) return `$${Math.round(value / 1000)}k`;
    return formatCurrency(value);
  };
  const renderLineEndLabel = (color: string, dy: number) => (props: any) => {
    const { index, x, y, value } = props || {};
    if (
      lastCashIndex < 0 ||
      typeof index !== 'number' ||
      index !== lastCashIndex ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof value !== 'number'
    ) {
      return null;
    }
    return (
      <text x={x + 10} y={y + dy} fill={color} fontSize={11} fontWeight="600">
        {formatCompactCurrency(value)}
      </text>
    );
  };
  const renderMonthlyEndLabel = (color: string, dy: number, dx: number = 0) => (props: any) => {
    const { index, x, y, value } = props || {};
    if (
      lastCashIndex < 0 ||
      typeof index !== 'number' ||
      index !== lastCashIndex ||
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof value !== 'number'
    ) {
      return null;
    }
    return (
      <text x={x + dx} y={y + dy} fill={color} fontSize={11} fontWeight="600" textAnchor={dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle'}>
        {formatCompactCurrency(value)}
      </text>
    );
  };
  
  // Use project's official budget consistently
  const totalBudget = useMemo(() => 
    projectBudget || 0, // Always use actual project budget, not task sum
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
  
  // Calculate current project progress for executive analysis / legend labels
  const projectMetrics = useMemo(() => {
    const latestPoint = currentData ?? cashFlowData[cashFlowData.length - 1];
    const plannedToDate = latestPoint?.plannedCumulative ?? 0;
    const chartActual = latestPoint?.actualCumulative ?? 0;
    const totalTaskCost = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0);
    const taskActualSum = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost ?? '0'), 0);
    const actualToDate = Math.max(chartActual, taskActualSum);

    return {
      totalTaskCost,
      totalActualCost: actualToDate,
      plannedToDate,
      actualToDate,
      variance: actualToDate - plannedToDate,
      variancePercent: plannedToDate > 0 ? ((actualToDate - plannedToDate) / plannedToDate) * 100 : 0
    };
  }, [cashFlowData, currentData, tasks]);

  // Calculate current actual cost for display (updates with latest chart aggregate)
  const currentActual = useMemo(() => {
    if (projectMetrics.totalActualCost && projectMetrics.totalActualCost > 0) {
      return projectMetrics.totalActualCost;
    }
    return tasks.reduce((sum, task) => sum + parseFloat(task.actualCost ?? '0'), 0);
  }, [projectMetrics.totalActualCost, tasks]);
  
  // Calculate burn rate (monthly average) - updates with task changes from dashboard
  const monthlyBurnRate = useMemo(() => {
    const monthsElapsed = Math.max(1, (new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    return currentActual / monthsElapsed;
  }, [currentActual, projectStartDate]);
  const elapsedMonths = useMemo(
    () => Math.max(1, (new Date().getTime() - new Date(projectStartDate).getTime()) / (1000 * 60 * 60 * 24 * 30.44)),
    [projectStartDate]
  );
  const elapsedMonthsLabel = useMemo(() => `${elapsedMonths.toFixed(1)} months`, [elapsedMonths]);
  const budgetHealth = useMemo(() => {
    const BAC = totalBudget;
    if (!(BAC > 0)) {
      return {
        label: "Unavailable",
        tone: "text-gray-600",
        detail: "Waiting for approved budget.",
      };
    }
    const remaining = Math.max(0, BAC - currentActual);
    const remainingRatio = remaining / BAC;
    const runwayMonths = monthlyBurnRate > 0 ? remaining / monthlyBurnRate : Number.POSITIVE_INFINITY;
    const cpi = Number.isFinite(evm.costPerformanceIndex) ? evm.costPerformanceIndex : 1;
    const spi = Number.isFinite(evm.schedulePerformanceIndex) ? evm.schedulePerformanceIndex : 1;
    const vac = BAC - eacForecast;
    const vacRatio = vac / BAC;

    const critical =
      remaining <= 0 ||
      vacRatio <= -0.1 ||
      cpi < 0.85 ||
      runwayMonths < 2;
    const concerning =
      vacRatio < 0 ||
      remainingRatio < 0.2 ||
      cpi < 0.95 ||
      spi < 0.9 ||
      runwayMonths < 4;

    if (critical) {
      return {
        label: "Critical",
        tone: "text-red-600",
        detail: "Runway and forecast indicate immediate budget risk.",
      };
    }
    if (concerning) {
      return {
        label: "Concerning",
        tone: "text-orange-600",
        detail: "Trend controls needed to avoid overrun.",
      };
    }
    return {
      label: "Healthy",
      tone: "text-green-600",
      detail: "Budget runway and efficiency are within target band.",
    };
  }, [totalBudget, currentActual, monthlyBurnRate, evm.costPerformanceIndex, evm.schedulePerformanceIndex, eacForecast]);

  const executiveSummaryHtml = useMemo(() => {
    const variance = projectMetrics.variance;
    const varianceDirection = variance > 0 ? 'Over planned spend' : variance < 0 ? 'Under planned spend' : 'On planned spend';
    const varianceLabel = formatCurrency(Math.abs(variance));
    const varianceDetail = variance === 0
      ? 'No variance vs plan'
      : `${variance > 0 ? '↑' : '↓'} $${Math.abs(variance / 1000).toFixed(0)}k ${variance > 0 ? 'over' : 'under'} planned`;
    const utilizationPercent = totalBudget > 0 ? (projectMetrics.totalActualCost / totalBudget) * 100 : 0;
    const utilizationDetail = totalBudget > 0
      ? `${utilizationPercent.toFixed(1)}% of ${formatCurrency(totalBudget)} total budget`
      : 'No approved budget baseline yet';
    const burnRateDetail = `${formatCurrency(monthlyBurnRate)}/month average spending rate`;

    const escape = (value: string) =>
      value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    return `
      <section class="exec-card">
        <h4>Executive Cash Flow Analysis</h4>
        <div class="exec-card__grid">
          <div class="exec-card__item">
            <div class="exec-card__label">Current Position</div>
            <div class="exec-card__value ${variance > 0 ? 'exec-card__value--negative' : 'exec-card__value--positive'}">${escape(varianceDirection)}${variance === 0 ? '' : ` by ${escape(varianceLabel)}`}</div>
            <div class="exec-card__detail">${escape(varianceDetail)}</div>
          </div>
          <div class="exec-card__item">
            <div class="exec-card__label">Budget Utilization</div>
            <div class="exec-card__value">${escape(utilizationPercent.toFixed(1))}%</div>
            <div class="exec-card__detail">${escape(utilizationDetail)}</div>
          </div>
          <div class="exec-card__item">
            <div class="exec-card__label">Burn Rate Trend</div>
            <div class="exec-card__value">${escape(formatCurrency(monthlyBurnRate))}/month</div>
            <div class="exec-card__detail">${escape(burnRateDetail)}</div>
          </div>
        </div>
      </section>
    `;
  }, [projectMetrics, totalBudget, monthlyBurnRate]);

  const executiveCashFlowSummary = useMemo(() => {
    const variance = projectMetrics.variance;
    const varianceDirection = variance > 0 ? "Over planned spend" : variance < 0 ? "Under planned spend" : "On planned spend";
    const varianceDetail = variance === 0
      ? "No variance vs plan"
      : `${variance > 0 ? "↑" : "↓"} $${Math.abs(variance / 1000).toFixed(0)}k ${variance > 0 ? "over" : "under"} planned`;
    const utilizationPercent = totalBudget > 0 ? (projectMetrics.totalActualCost / totalBudget) * 100 : 0;
    const utilizationDetail = totalBudget > 0
      ? `${utilizationPercent.toFixed(1)}% of ${formatCurrency(totalBudget)} total budget`
      : "No approved budget baseline yet";
    const burnRateDetail = `${formatCurrency(monthlyBurnRate)}/month average spending rate`;
    return {
      variance,
      varianceDirection,
      varianceLabel: formatCurrency(Math.abs(variance)),
      varianceDetail,
      utilizationDetail,
      burnRateDetail,
    };
  }, [monthlyBurnRate, projectMetrics.totalActualCost, projectMetrics.variance, totalBudget]);

  // Elegant horizontal scroll width for monthly bar chart (no visible scrollbar)
  const monthlyChartWidth = useMemo(() => {
    const count = cashFlowData.length || 1;
    const baseWidth = count * 72;
    
    // If bars would be too narrow (less than 50px per month), force wider chart for scrolling
    if (baseWidth > window.innerWidth * 0.9 || count >= 14) {
      return baseWidth; // Force horizontal scrolling when too many months
    }
    
    // Otherwise match the container width (same as chart above)
    return '100%';
  }, [cashFlowData.length]);

  // Drag-to-pan support (elegant horizontal panning without scrollbars)
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const onMouseDown = (e: MouseEvent) => {
      isDraggingRef.current = true;
      startXRef.current = e.clientX;
      startScrollLeftRef.current = el.scrollLeft;
      el.classList.add('cursor-grabbing');
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - startXRef.current;
      el.scrollLeft = startScrollLeftRef.current - dx;
    };
    const endDrag = () => {
      isDraggingRef.current = false;
      el.classList.remove('cursor-grabbing');
    };
    const onWheel = (e: WheelEvent) => {
      // Convert vertical wheel motion to horizontal pan for usability
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        el.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    };

    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', endDrag);
    el.addEventListener('mouseleave', endDrag);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', endDrag);
      el.removeEventListener('mouseleave', endDrag);
      el.removeEventListener('wheel', onWheel as any);
    };
  }, [scrollerRef.current]);

  return (
    <div>
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Monthly Burn Rate - Blue Accent */}
        <div 
          className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
          onClick={() => setExplanationDialog('burnRate')}
          title="Click to see burn rate calculation methodology"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-gray-600">Monthly Burn Rate</p>
            <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full">{elapsedMonthsLabel}</span>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-lg font-bold text-foreground">{formatCurrency(monthlyBurnRate)}</p>
              </div>
          <p className="text-xs text-gray-500 mt-1">Average monthly spending</p>
            </div>
        
        {/* Budget Utilization - Teal Accent */}
        <div 
          className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
          onClick={() => setExplanationDialog('utilization')}
          title="Click to see budget utilization breakdown"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-gray-600">Budget Utilization</p>
            <span className="text-xs bg-teal-50 text-teal-700 border border-teal-200 px-3 py-1 rounded-full">
              {formatCurrency(currentActual)} spent
            </span>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-lg font-bold text-foreground">
                  {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
                </p>
              </div>
          <p className="text-xs text-gray-500 mt-1">Percentage of budget used</p>
            </div>
        
        {/* Remaining Budget - Purple Accent */}
        <div 
          className="bg-white border border-gray-200 border-l-4 border-l-purple-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105"
          onClick={() => setExplanationDialog('remaining')}
          title="Click to see remaining budget calculation"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-gray-600">Remaining Budget</p>
            <span className="text-xs bg-purple-50 text-purple-700 border border-purple-200 px-3 py-1 rounded-full">
              {(() => {
                const remaining = Math.max(0, totalBudget - currentActual);
                const remainingPercent = totalBudget > 0 ? ((remaining / totalBudget) * 100).toFixed(0) : '0';
                return `${remainingPercent}% left`;
              })()
              }
            </span>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-lg font-bold text-foreground">
                  {formatCurrency(Math.max(0, totalBudget - currentActual))}
                </p>
              </div>
          <p className="text-xs text-gray-500 mt-1">Available for future activities</p>
            </div>
      </div>

      {/* Cash Flow Chart - Direct rendering without duplicate card wrapper */}
      <div>
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-foreground flex items-center">
            <TrendingUp className="mr-2 h-5 w-5 text-blue-600" />
            Cash Flow Forecast
          </h3>
          <p className="text-sm text-gray-600">
            Executive cash flow analysis - Comparing S-Curve construction methodology with EAC budget forecast (matches Budget Forecast card)
          </p>
          <div className="mt-2 text-xs text-gray-500 bg-blue-50 p-2 rounded border">
            <span className="font-medium text-blue-700">Chart Legend:</span> S-Curve (blue dashed) uses construction-specific spending patterns. 
            Budget Forecast (purple dashed) uses PMI standard EAC calculation matching the Budget Forecast card: <span className="font-mono">${Math.round(eacForecast/1000)}k projected</span>
          </div>
        </div>
        <div>
          {/* Enhanced Chart with Variance Analysis */}
          {cashFlowData.length === 0 ? (
            <div className="border border-gray-200 bg-gray-50 text-gray-700 text-sm rounded px-3 py-2">No cash flow data yet. Add activities and costs to see the forecast.</div>
          ) : (
          <div className="h-96 relative">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart 
                data={cashFlowData} 
                margin={{ top: 55, right: 120, left: 60, bottom: 60 }}
              >
                <Customized
                  component={
                    <InlineSvgLegend
                      x={20}
                      y={-25}
                      items={[
                        { label: 'Planned (S-Curve)', color: '#3B82F6', type: 'line', dashArray: '6 3' },
                        { label: 'Budget Forecast (EAC)', color: '#8B5CF6', type: 'line', dashArray: '4 6' },
                        { label: 'Actual Spend', color: '#EF4444', type: 'line' },
                      ]}
                    />
                  }
                />
                {/* Executive-grade grid */}
                <CartesianGrid 
                  strokeDasharray="2 2" 
                  stroke="hsl(var(--muted-foreground))" 
                  strokeOpacity={0.2}
                />
                
                {/* Enhanced X-axis with Date Label */}
                <XAxis 
                  dataKey="month" 
                  padding={{ left: 0, right: 0 }}
                  label={{ 
                    value: 'Date', 
                    position: 'insideBottom', 
                    offset: -5,
                    style: { textAnchor: 'middle', fontSize: '12px', fontWeight: '600', fill: '#374151' }
                  }}
                  tick={{ 
                    fontSize: 11, 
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
                  width={70}
                  tickCount={6}
                  label={{ 
                    value: 'Cash Flow ($k)', 
                    angle: -90, 
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: '12px', fontWeight: '600', fill: '#374151' }
                  }}
                  tick={{ 
                    fontSize: 11, 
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
                      return [formatCurrency(value), 'Planned Spend (S-Curve)'];
                    } else if (name === 'actualCumulative') {
                      const delta = dataPoint.variance;
                      const deltaText = delta < 0 ? `(${formatCurrency(Math.abs(delta))} under)` : `(+${formatCurrency(delta)} over)`;
                      return [formatCurrency(value), `Actual Spend ${deltaText}`];
                    } else if (name === 'eacProjection') {
                      return [formatCurrency(value), 'Budget Forecast (EAC)'];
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
                  name="Planned (S-Curve)"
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
                >
                  <LabelList content={renderLineEndLabel('#3B82F6', -8)} />
                </Line>
                
                {/* EAC Forecast Line - Matches Budget Forecast Card */}
                <Line 
                  type="monotone" 
                  dataKey="eacProjection" 
                  stroke="#8B5CF6" 
                  strokeWidth={2}
                  strokeOpacity={0.8}
                  name="Budget Forecast (EAC)"
                  strokeDasharray="4 6"
                  dot={{ 
                    fill: "#8B5CF6", 
                    strokeWidth: 1, 
                    r: 2,
                    fillOpacity: 0.8 
                  }}
                  activeDot={{ 
                    r: 5, 
                    fill: "#8B5CF6", 
                    strokeWidth: 2,
                    stroke: "white",
                    fillOpacity: 0.9
                  }}
                >
                  <LabelList content={renderLineEndLabel('#8B5CF6', 0)} />
                </Line>
                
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
                >
                  <LabelList content={renderLineEndLabel('#EF4444', 14)} />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
          )}
          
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

          <ChartExportWrapper
            chartId="monthly-spend-variance"
            title="Monthly Spend Breakdown + Executive Analysis"
            subtitle="Variance analysis and executive roll-up"
            orientation="portrait"
            className="block space-y-4"
            appendHtml={executiveSummaryHtml}
          >
            {/* Collapsible Monthly Analysis Chart - Much Larger When Visible */}
            {showMonthlyChart && (
              <div className="mt-4">
                <h5 className="text-base font-semibold text-foreground mb-3 flex items-center">
                  <Banknote className="w-4 h-4 mr-1 text-blue-600" />
                  Monthly Spend Breakdown - Variance Analysis
                </h5>
              {/* Horizontal scroll wrapper with hidden scrollbar */}
              <div className="relative">
                <div
                  ref={scrollerRef}
                  className="overflow-x-auto select-none cursor-grab"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  <div id="cash-flow-monthly-chart" data-export-chart="Monthly Spend Breakdown" className="h-[28rem]" style={{ width: monthlyChartWidth }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart 
                        data={cashFlowData} 
                        margin={{ top: 60, right: 120, left: 60, bottom: 60 }}
                      >
                        <Customized
                          component={
                            <InlineSvgLegend
                              x={70}
                              y={-25}
                              gap={190}
                              items={[
                                { label: 'Planned Monthly', color: '#3B82F6', type: 'bar' },
                                { label: 'Actual Monthly', color: '#EF4444', type: 'bar' },
                              ]}
                            />
                          }
                        />
                        <CartesianGrid strokeDasharray="2 2" stroke="#E5E7EB" strokeOpacity={0.5} />
                        <XAxis 
                          dataKey="month" 
                          padding={{ left: 0, right: 0 }}
                          tick={{ fontSize: 11, fill: "#6B7280", fontWeight: 500 }}
                          interval={1}
                          axisLine={{ stroke: "#D1D5DB" }}
                          tickLine={{ stroke: "#D1D5DB" }}
                          height={36}
                        />
                        <YAxis 
                          width={70}
                          tickCount={6}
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
                          formatter={(value: number, name: string, props) => {
                            const payload = (props as any)?.payload ?? {};
                            if (name === 'monthlyActual') {
                              const mv = typeof payload.monthlyVariance === 'number' ? payload.monthlyVariance : 0;
                              const mvPct = typeof payload.monthlyVariancePercent === 'number' ? payload.monthlyVariancePercent : 0;
                              const varText = mv === 0
                                ? '(= plan)'
                                : mv > 0
                                  ? `(+${formatCurrency(mv)} / +${mvPct.toFixed(1)}% over plan)`
                                  : `(${formatCurrency(Math.abs(mv))} / ${mvPct.toFixed(1)}% under plan)`;
                              return [formatCurrency(value), `Actual Monthly ${varText}`];
                            }
                            if (name === 'monthlyPlanned') {
                              return [formatCurrency(value), 'Planned Monthly'];
                            }
                            return [formatCurrency(value), name];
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
                        >
                          <LabelList content={renderMonthlyEndLabel('#1d4ed8', -8, 20)} />
                        </Bar>
                        <Bar 
                          dataKey="monthlyActual" 
                          fill="#EF4444" 
                          name="monthlyActual"
                          radius={[3, 3, 0, 0]}
                        >
                          <LabelList content={renderMonthlyEndLabel('#dc2626', 18, 20)} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                {/* Removed edge fade overlays to ensure exact visual alignment with the chart above */}
              </div>
              </div>
            )}
            
            {/* Executive Analysis - White Card */}
            <div className="mt-6 p-5 bg-white border border-gray-200 rounded-lg shadow-sm">
              <h4 className="font-semibold text-foreground mb-3 flex items-center">
                <TrendingUp className="w-4 h-4 mr-2 text-blue-600" />
                Executive Cash Flow Analysis
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-base">
                <div>
                  <p className="text-gray-600">
                    <strong className="text-foreground">Current Position:</strong>
                    <br />
                    {projectMetrics.variance > 0 ? (
                      <span className="text-red-600 font-medium">{executiveCashFlowSummary.varianceDirection}</span>
                    ) : (
                      <span className="text-green-600 font-medium">{executiveCashFlowSummary.varianceDirection}</span>
                    )}{executiveCashFlowSummary.variance === 0 ? "" : ` by ${executiveCashFlowSummary.varianceLabel}`}
                    {/* Directional Annotation */}
                    {executiveCashFlowSummary.variance !== 0 && (
                      <span className="text-xs text-gray-500 block mt-1">
                        {executiveCashFlowSummary.varianceDetail}
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">
                    <strong className="text-foreground">Budget Utilization:</strong>
                    <br />
                    <span className="font-medium">{executiveCashFlowSummary.utilizationDetail}</span>
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">
                    <strong className="text-foreground">Burn Rate Trend:</strong>
                    <br />
                    <span className="font-medium">{executiveCashFlowSummary.burnRateDetail}</span>
                  </p>
                </div>
              </div>
            </div>
          </ChartExportWrapper>
        </div>
      </div>

      {/* Explanation Dialogs */}
      <Dialog open={explanationDialog === 'burnRate'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-blue-600" />
              Monthly Burn Rate - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-3">Current Burn Rate Performance</h3>
              <div className="grid grid-cols-2 gap-4 text-base">
                <div>
                  <span className="text-blue-700">Monthly Burn Rate:</span>
                  <div className="font-bold text-lg">{formatCurrency(monthlyBurnRate)}/month</div>
                </div>
                <div>
                  <span className="text-blue-700">Project Duration:</span>
                  <div className="font-bold">{elapsedMonthsLabel}</div>
                </div>
              </div>
            </div>

            {/* What This Means (separate box) */}
            <div className="bg-blue-100/60 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-2">What This Means</h3>
              <div className="text-xs space-y-2 text-blue-900">
                {(() => {
                  const remaining = Math.max(0, totalBudget - currentActual);
                  const monthsRunway = monthlyBurnRate > 0 ? remaining / monthlyBurnRate : Infinity;
                  return (
                    <>
                      <div>• <strong>Runway:</strong> {Number.isFinite(monthsRunway) ? `${monthsRunway.toFixed(1)} months` : 'N/A'} at the current burn rate</div>
                      <div>• <strong>Remaining Budget:</strong> ${formatCurrencyWhole(remaining)}</div>
                      <div>• <strong>Action:</strong> {Number.isFinite(monthsRunway) && monthsRunway < 3 ? 'Tight runway — consider pacing spend or scope review' : 'Burn rate looks sustainable for now'}</div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Detailed Calculation Breakdown
              </h3>
              <div className="space-y-4">
                <div className="text-sm text-blue-800">
                  <strong>Burn Rate Formula:</strong> Total Spent ÷ Elapsed Months
                </div>
                
                {/* Step 1: Input Values */}
                <div className="bg-white border border-blue-300 rounded p-3">
                  <h4 className="font-medium text-blue-900 mb-2">Step 1: Current Spending Values</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div><strong>Total Spent:</strong> ${formatCurrencyWhole(currentActual)}</div>
                      <div><strong>Project Start:</strong> {new Date(projectStartDate).toLocaleDateString()}</div>
                      <div><strong>Current Date:</strong> {new Date().toLocaleDateString()}</div>
                    </div>
                    <div className="space-y-1">
                      <div><strong>Elapsed Months:</strong> {elapsedMonthsLabel}</div>
                      <div><strong>Total Budget:</strong> ${formatCurrencyWhole(totalBudget)}</div>
                      <div><strong>Budget Remaining:</strong> ${formatCurrencyWhole(Math.max(0, totalBudget - currentActual))}</div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Calculation */}
                <div className="bg-white border border-blue-300 rounded p-3">
                  <h4 className="font-medium text-blue-900 mb-2">Step 2: Burn Rate Calculation</h4>
                  <div className="text-xs space-y-2">
                    <div><strong>Formula:</strong> Burn Rate = Total Spent ÷ Elapsed Months</div>
                    <div className="font-mono text-xs text-blue-700">
                      Burn Rate = ${formatCurrencyWhole(currentActual)} ÷ {elapsedMonthsLabel}
                    </div>
                    <div className="bg-blue-200 p-2 rounded font-mono text-xs font-bold text-blue-800">
                      Burn Rate = ${formatCurrencyWhole(monthlyBurnRate)}/month
                    </div>
                  </div>
                </div>

                {/* Interpretation moved: place after Current Value section inside its card instead of here */}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={explanationDialog === 'utilization'} onOpenChange={() => setExplanationDialog(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-teal-600" />
              Budget Utilization - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-foreground mb-3">Current Budget Utilization</h3>
              <div className="grid grid-cols-2 gap-4 text-base">
                <div>
                  <span className="text-gray-700">Utilization Rate:</span>
                  <div className="font-bold text-lg">{totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%</div>
                </div>
                <div>
                  <span className="text-gray-700">Budget Status:</span>
                  <div className={`font-bold ${budgetHealth.tone}`}>{budgetHealth.label}</div>
                </div>
              </div>
            </div>

            {/* What This Means (separate box) */}
            <div className="bg-gray-100 border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-foreground mb-2">What This Means</h3>
              <div className="text-xs space-y-2 text-gray-800">
                {(() => {
                  const util = totalBudget > 0 ? (currentActual / totalBudget) * 100 : 0;
                  const remaining = Math.max(0, totalBudget - currentActual);
                  return (
                    <>
                      <div>• <strong>Usage:</strong> {util.toFixed(1)}% of budget consumed</div>
                      <div>• <strong>Remaining:</strong> ${formatCurrencyWhole(remaining)} ({totalBudget > 0 ? ((remaining / totalBudget) * 100).toFixed(0) : '0'}%)</div>
                      <div>• <strong>Action:</strong> {util >= 80 ? 'Approaching limit — tighten controls' : util >= 50 ? 'Monitor spend vs. plan' : 'Healthy buffer available'}</div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-gray-600" />
                Detailed Calculation Breakdown
              </h3>
              <div className="space-y-4">
                <div className="text-sm text-gray-700 bg-gray-50 border border-gray-200 rounded-lg p-3">
                  <strong>Budget Utilization Formula:</strong> (Spent ÷ Total Budget) × 100
                </div>
                
                {/* Step 1: Input Values */}
                <div className="bg-white border border-teal-300 rounded p-3">
                  <h4 className="font-medium text-teal-900 mb-2">Step 1: Current Budget Values</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div><strong>Total Spent:</strong> ${formatCurrencyWhole(currentActual)}</div>
                      <div><strong>Total Budget:</strong> ${formatCurrencyWhole(totalBudget)}</div>
                      <div><strong>Budget Remaining:</strong> ${formatCurrencyWhole(Math.max(0, totalBudget - currentActual))}</div>
                    </div>
                    <div className="space-y-1">
                      <div><strong>Project Progress:</strong> {tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / Math.max(tasks.length, 1)}%</div>
                      <div><strong>Activities Completed:</strong> {tasks.filter(t => (t.progressPercent || 0) === 100).length} of {tasks.length}</div>
                      <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Calculation */}
                <div className="bg-white border border-teal-300 rounded p-3">
                  <h4 className="font-medium text-teal-900 mb-2">Step 2: Utilization Calculation</h4>
                  <div className="text-xs space-y-2">
                    <div><strong>Formula:</strong> Utilization = (Spent ÷ Total Budget) × 100</div>
                    <div className="font-mono text-xs text-teal-700">
                      Utilization = (${formatCurrencyWhole(currentActual)} ÷ ${formatCurrencyWhole(totalBudget)}) × 100
                    </div>
                    <div className="bg-teal-200 p-2 rounded font-mono text-xs font-bold text-teal-800">
                      Utilization = {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%
                    </div>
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
              <Banknote className="h-5 w-5 text-purple-600" />
              Remaining Budget - Detailed Analysis
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-foreground mb-3">Current Budget Status</h3>
              <div className="grid grid-cols-2 gap-4 text-base">
                <div>
                  <span className="text-gray-700">Remaining Budget:</span>
                  <div className="font-bold text-lg">{formatCurrency(Math.max(0, totalBudget - currentActual))}</div>
                </div>
                <div>
                  <span className="text-gray-700">Budget Health:</span>
                  <div className={`font-bold ${budgetHealth.tone}`}>{budgetHealth.label}</div>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-2">{budgetHealth.detail}</p>
            </div>

            {/* What This Means (separate box) */}
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
              <h3 className="font-semibold text-purple-900 mb-2">What This Means</h3>
              <div className="text-xs space-y-2 text-purple-900">
                {(() => {
                  const remaining = Math.max(0, totalBudget - currentActual);
                  const util = totalBudget > 0 ? (currentActual / totalBudget) * 100 : 0;
                  const monthsRunway = monthlyBurnRate > 0 ? remaining / monthlyBurnRate : Infinity;
                  return (
                    <>
                      <div>• <strong>Runway:</strong> {Number.isFinite(monthsRunway) ? `${monthsRunway.toFixed(1)} months` : 'N/A'} at current burn</div>
                      <div>• <strong>Budget Used:</strong> {util.toFixed(1)}% • <strong>Budget Left:</strong> {totalBudget > 0 ? ((remaining / totalBudget) * 100).toFixed(1) : '0.0'}%</div>
                      <div>• <strong>Action:</strong> {budgetHealth.label === 'Critical' ? 'Critical — prepare contingency or scope change' : budgetHealth.label === 'Concerning' ? 'Watch spend and prioritize' : 'On track'}</div>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h3 className="font-semibold text-foreground mb-2">📊 Detailed Calculation Breakdown</h3>
          <div className="space-y-3">
                <div className="text-sm text-purple-800">
                  <strong>Remaining Budget Formula:</strong> Total Budget - Total Spent
                </div>
                
                {/* Step 1: Input Values */}
                <div className="bg-white border border-purple-300 rounded p-3">
                  <h4 className="font-medium text-purple-900 mb-2">Step 1: Current Budget Values</h4>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <div><strong>Total Budget:</strong> {formatCurrency(totalBudget)}</div>
                      <div><strong>Total Spent:</strong> {formatCurrency(currentActual)}</div>
                      <div><strong>Budget Used:</strong> {totalBudget > 0 ? ((currentActual / totalBudget) * 100).toFixed(1) : '0.0'}%</div>
                    </div>
                    <div className="space-y-1">
                      <div><strong>Incomplete Activities:</strong> {tasks.filter(t => (t.progressPercent || 0) < 100).length} activities</div>
                      <div><strong>Project Progress:</strong> {tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / Math.max(tasks.length, 1)}%</div>
                      <div><strong>Assessment Date:</strong> {new Date().toLocaleDateString()}</div>
                    </div>
                  </div>
                </div>

                {/* Step 2: Calculation */}
                <div className="bg-white border border-purple-300 rounded p-3">
                  <h4 className="font-medium text-purple-900 mb-2">Step 2: Remaining Budget Calculation</h4>
                  <div className="text-xs space-y-2">
                    <div><strong>Formula:</strong> Remaining = Total Budget - Total Spent</div>
                    <div className="font-mono text-xs text-purple-700">
                      Remaining = {formatCurrency(totalBudget)} - {formatCurrency(currentActual)}
                    </div>
                    <div className="bg-purple-200 p-2 rounded font-mono text-xs font-bold text-purple-800">
                      Remaining = {formatCurrency(Math.max(0, totalBudget - currentActual))}
                    </div>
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
