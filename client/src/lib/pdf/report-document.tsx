import React from 'react';
import {
  Document,
  Page,
  View,
  Text,
  StyleSheet,
  Svg,
  Line as SvgLine,
  Rect as SvgRect,
  Path as SvgPath,
  Text as SvgText,
  Circle as SvgCircle,
} from '@react-pdf/renderer';

import type { ReportData } from '../export-service';
import type { Task } from '@shared/schema';
import { getTaskStatus } from '@/lib/task-status';

const PAGE_HORIZONTAL_PADDING = 40;
const CONTENT_WIDTH = 515;

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 36,
    paddingLeft: PAGE_HORIZONTAL_PADDING,
    paddingRight: PAGE_HORIZONTAL_PADDING,
    backgroundColor: '#f6f8fb',
    fontFamily: 'Helvetica',
    color: '#0f172a',
  },
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 28,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 24,
    shadowColor: '#0f172a',
    shadowOpacity: 0.05,
    shadowRadius: 12,
  },
  heroBadge: {
    fontSize: 9,
    textTransform: 'uppercase',
    letterSpacing: 1.6,
    color: '#ffffff',
    backgroundColor: '#1d4ed8',
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 10,
  },
  heroRow: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: 700,
    color: '#0f172a',
  },
  heroSubtitle: {
    fontSize: 12,
    color: '#475569',
    marginTop: 6,
  },
  heroTimestamp: {
    fontSize: 10,
    color: '#64748b',
    textAlign: 'right',
    lineHeight: 1.4,
  },
  section: {
    marginBottom: 18,
    padding: 20,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOpacity: 0.03,
    shadowRadius: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 700,
    marginBottom: 6,
    color: '#0f172a',
  },
  sectionSubtitle: {
    fontSize: 10,
    color: '#94a3b8',
    marginBottom: 12,
  },
  paragraph: {
    fontSize: 10,
    color: '#374151',
    lineHeight: 1.5,
    marginBottom: 6,
  },
  scorecardStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  scorecardCard: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#c7d2fe',
    backgroundColor: '#f8fafc',
    shadowColor: '#1d4ed8',
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  scorecardBadge: {
    fontSize: 8,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    color: '#0f172a',
    marginBottom: 6,
  },
  scorecardTitle: {
    fontSize: 18,
    fontWeight: 700,
    color: '#0f172a',
    marginBottom: 4,
  },
  scorecardMetric: {
    fontSize: 11,
    fontWeight: 600,
    color: '#334155',
    marginBottom: 2,
  },
  scorecardDetail: {
    fontSize: 10,
    color: '#64748b',
  },
  financialTable: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    overflow: 'hidden',
  },
  financialRow: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: '#ffffff',
  },
  financialRowLabel: {
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: '#94a3b8',
  },
  financialRowValue: {
    fontSize: 12,
    fontWeight: 600,
    color: '#0f172a',
  },
  financialDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
  },
  chartRow: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8,
  },
  chartPanel: {
    width: '50%',
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  chartPanelInner: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    padding: 10,
  },
  chartPanelTitle: {
    fontSize: 10,
    fontWeight: 600,
    marginBottom: 8,
    color: '#0f172a',
  },
  chartCaption: {
    fontSize: 8,
    color: '#94a3b8',
    marginTop: 6,
    textAlign: 'center',
  },
  listItem: {
    display: 'flex',
    flexDirection: 'row',
    marginBottom: 8,
  },
  listNumber: {
    fontSize: 10,
    fontWeight: 700,
    color: '#1d4ed8',
    marginRight: 8,
  },
  listText: {
    fontSize: 10,
    color: '#374151',
    flex: 1,
    lineHeight: 1.4,
  },
  table: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    overflow: 'hidden',
  },
  tableHeader: {
    display: 'flex',
    flexDirection: 'row',
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  tableRow: {
    display: 'flex',
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  headerCell: {
    fontSize: 9,
    fontWeight: 600,
    color: '#0f172a',
  },
  tableCell: {
    fontSize: 9,
    color: '#374151',
  },
  pill: {
    fontSize: 8,
    fontWeight: 600,
    textTransform: 'uppercase',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  riskCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fee2e2',
    backgroundColor: '#fef2f2',
    padding: 14,
    marginTop: 8,
  },
  riskCardText: {
    fontSize: 10,
    color: '#7f1d1d',
    lineHeight: 1.4,
  },
  footerNote: {
    fontSize: 8,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 16,
  },
});

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const percentFormatter = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 0,
});

const formatCurrency = (value: number) => currencyFormatter.format(value || 0);
const formatPercent = (value: number) => percentFormatter.format(Number.isFinite(value) ? value : 0);

const parseNumber = (input: unknown): number => {
  if (typeof input === 'number') return input;
  if (typeof input === 'string') {
    const parsed = parseFloat(input);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const safeDateLabel = (value?: string | Date | null): string => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const daysFromToday = (value?: string | Date | null): number => {
  if (!value) return 0;
  const target = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(target.getTime())) return 0;
  const now = new Date();
  const diff = target.getTime() - now.getTime();
  return Math.round(diff / (1000 * 60 * 60 * 24));
};

const formatOverdueLabel = (value?: string | Date | null): string => {
  const days = daysFromToday(value);
  if (days === 0) return 'Due today';
  return days < 0 ? `${Math.abs(days)} days overdue` : `${days} days remaining`;
};

const classifyIndex = (value: number) => {
  const safe = Number.isFinite(value) ? value : 1;
  if (safe >= 1.05) return { label: 'Ahead', backgroundColor: '#dcfce7', textColor: '#065f46' };
  if (safe >= 0.95) return { label: 'On Track', backgroundColor: '#e0f2fe', textColor: '#075985' };
  if (safe >= 0.85) return { label: 'Watch', backgroundColor: '#fef3c7', textColor: '#92400e' };
  return { label: 'Critical', backgroundColor: '#fee2e2', textColor: '#b91c1c' };
};

const riskTone = (atRisk: number, total: number) => {
  if (!total) return { label: 'Stable', backgroundColor: '#dcfce7', textColor: '#065f46' };
  const ratio = atRisk / total;
  if (ratio >= 0.4) return { label: 'Critical', backgroundColor: '#fee2e2', textColor: '#b91c1c' };
  if (ratio >= 0.25) return { label: 'Elevated', backgroundColor: '#fef3c7', textColor: '#b45309' };
  if (ratio >= 0.1) return { label: 'Watch', backgroundColor: '#e0f2fe', textColor: '#0369a1' };
  return { label: 'Stable', backgroundColor: '#dcfce7', textColor: '#0f766e' };
};

interface CashFlowPoint {
  label: string;
  planned: number;
  actual: number;
}

const buildCashFlowSeries = (tasks: Task[]): CashFlowPoint[] => {
  if (!tasks.length) return [];
  const sorted = [...tasks].sort((a, b) => {
    const aDate = new Date(a.endDate || a.startDate || Date.now()).getTime();
    const bDate = new Date(b.endDate || b.startDate || Date.now()).getTime();
    return aDate - bDate;
  });

  let plannedRunning = 0;
  let actualRunning = 0;

  const points = sorted.map((task) => {
    plannedRunning += parseNumber(task.estimatedCost);
    actualRunning += parseNumber(task.actualCost);
    const label = safeDateLabel(task.endDate || task.startDate);
    return {
      label: label || `Activity ${task.id}`,
      planned: plannedRunning,
      actual: actualRunning,
    };
  });

  return points;
};

const buildProgressBreakdown = (tasks: Task[]) => {
  const counts = {
    complete: 0,
    active: 0,
    atRisk: 0,
    scheduled: 0,
  };

  tasks.forEach((task) => {
    const normalizedStatus = ((task as any).dynamicStatus ?? task.status) as string | undefined;
    switch (normalizedStatus) {
      case 'complete':
        counts.complete += 1;
        break;
      case 'active':
        counts.active += 1;
        break;
      case 'at-risk':
        counts.atRisk += 1;
        break;
      default:
        counts.scheduled += 1;
        break;
    }
  });

  return counts;
};

interface LineChartProps {
  series: CashFlowPoint[];
  width?: number;
  height?: number;
}

const LineChart: React.FC<LineChartProps> = ({ series, width = CONTENT_WIDTH / 2 - 16, height = 170 }) => {
  if (!series.length) {
    return <Text style={styles.chartCaption}>Not enough data to render cash flow trend.</Text>;
  }

  const chartWidth = Math.min(width, CONTENT_WIDTH);
  const margin = 24;
  const innerWidth = chartWidth - margin * 2;
  const innerHeight = height - margin * 2;
  const maxValue = Math.max(
    ...series.flatMap((point) => [point.planned ?? 0, point.actual ?? 0]),
    1
  );

  const coordinates = series.map((point, index) => {
    const x = margin + (innerWidth * index) / Math.max(1, series.length - 1);
    const plannedY = height - margin - innerHeight * (point.planned / maxValue);
    const actualY = height - margin - innerHeight * (point.actual / maxValue);
    return { x, plannedY, actualY, label: point.label, actual: point.actual };
  });

  const plannedPath = coordinates
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x.toFixed(2)} ${coord.plannedY.toFixed(2)}`)
    .join(' ');

  const actualPath = coordinates
    .map((coord, index) => `${index === 0 ? 'M' : 'L'} ${coord.x.toFixed(2)} ${coord.actualY.toFixed(2)}`)
    .join(' ');

  const plannedAreaPath = `${plannedPath} L ${coordinates[coordinates.length - 1]?.x.toFixed(2) ?? margin} ${(
    height - margin
  ).toFixed(2)} L ${coordinates[0]?.x.toFixed(2) ?? margin} ${(height - margin).toFixed(2)} Z`;

  const actualAreaPath = `${actualPath} L ${coordinates[coordinates.length - 1]?.x.toFixed(2) ?? margin} ${(
    height - margin
  ).toFixed(2)} L ${coordinates[0]?.x.toFixed(2) ?? margin} ${(height - margin).toFixed(2)} Z`;

  const horizontalGrid = [0.25, 0.5, 0.75, 1];
  const lastCoordinate = coordinates[coordinates.length - 1];
  const lastPoint = series[series.length - 1];
  const calloutWidth = 120;
  const lastLabelX = Math.min((lastCoordinate?.x ?? chartWidth - margin) + 6, chartWidth - calloutWidth - 6);

  return (
    <Svg width={chartWidth} height={height} style={{ alignSelf: 'center' }}>
      <SvgRect x={0} y={0} width={chartWidth} height={height} fill="#ffffff" stroke="#e2e8f0" strokeWidth={1} rx={10} ry={10} />
      {horizontalGrid.map((ratio, idx) => (
        <SvgLine
          key={`grid-${idx}`}
          x1={margin}
          x2={chartWidth - margin}
          y1={margin + innerHeight * ratio}
          y2={margin + innerHeight * ratio}
          stroke="#e5e7eb"
          strokeWidth={0.8}
        />
      ))}
      <SvgLine x1={margin} x2={margin} y1={margin / 1.2} y2={height - margin} stroke="#94a3b8" strokeWidth={1} />
      <SvgLine x1={margin} x2={chartWidth - margin / 2} y1={height - margin} y2={height - margin} stroke="#94a3b8" strokeWidth={1} />
      <SvgPath d={plannedAreaPath} fill="rgba(59,130,246,0.08)" stroke="none" />
      <SvgPath d={actualAreaPath} fill="rgba(249,115,22,0.08)" stroke="none" />
      <SvgPath d={plannedPath} stroke="#1d4ed8" strokeWidth={2} fill="none" />
      <SvgPath d={actualPath} stroke="#fb923c" strokeWidth={2} fill="none" />
      {coordinates.map((coord, index) => (
        <SvgCircle key={`dot-${index}`} cx={coord.x} cy={coord.actualY} r={2.2} fill="#f97316" />
      ))}
      {series.map((point, index) => {
        const x = margin + (innerWidth * index) / Math.max(1, series.length - 1);
        return (
          <SvgText key={`label-${index}`} x={x} y={height - margin + 14} style={{ fontSize: 7 }} fill="#64748b" textAnchor="middle">
            {point.label}
          </SvgText>
        );
      })}
      {[1, 0.75, 0.5, 0.25].map((ratio, index) => (
        <SvgText
          key={`value-${index}`}
          x={margin - 4}
          y={margin + innerHeight * (1 - ratio) + 4}
          style={{ fontSize: 7 }}
          fill="#64748b"
          textAnchor="end"
        >
          {currencyFormatter.format(maxValue * ratio)}
        </SvgText>
      ))}
      {lastCoordinate && (
        <>
          <SvgRect
            x={lastLabelX}
            y={margin}
            width={calloutWidth}
            height={32}
            rx={6}
            ry={6}
            fill="#0f172a"
            opacity={0.92}
          />
          <SvgText x={lastLabelX + 8} y={margin + 10} style={{ fontSize: 8 }} fill="#cbd5f5">
            Actual Spend
          </SvgText>
          <SvgText x={lastLabelX + 8} y={margin + 22} style={{ fontSize: 11, fontWeight: 600 }} fill="#f8fafc">
            {currencyFormatter.format(lastPoint.actual)}
          </SvgText>
        </>
      )}
    </Svg>
  );
};

interface ProgressBarProps {
  counts: ReturnType<typeof buildProgressBreakdown>;
  total: number;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ counts, total }) => {
  if (!total) {
    return <Text style={styles.chartCaption}>No scheduled activities available.</Text>;
  }

  const segments = [
    { label: 'Completed', value: counts.complete, color: '#22c55e' },
    { label: 'Active', value: counts.active, color: '#3b82f6' },
    { label: 'At Risk', value: counts.atRisk, color: '#f97316' },
    { label: 'Upcoming', value: counts.scheduled, color: '#cbd5f5' },
  ].filter((segment) => segment.value > 0);

  let runningX = 0;
  return (
    <View>
      <Svg width={CONTENT_WIDTH / 2 - 16} height={60}>
        <SvgRect x={0} y={20} width={CONTENT_WIDTH / 2 - 16} height={18} fill="#e2e8f0" rx={10} ry={10} />
        {segments.map((segment, idx) => {
          const width = (segment.value / total) * (CONTENT_WIDTH / 2 - 16);
          const rect = (
            <SvgRect
              key={segment.label}
              x={runningX}
              y={20}
              width={width}
              height={18}
              fill={segment.color}
              rx={idx === 0 ? 10 : 0}
              ry={idx === segments.length - 1 ? 10 : 0}
            />
          );
          runningX += width;
          return rect;
        })}
      </Svg>
      <View style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
        {segments.map((segment) => (
          <View key={segment.label} style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', marginRight: 12 }}>
            <View style={{ width: 8, height: 8, backgroundColor: segment.color, borderRadius: 2, marginRight: 4 }} />
            <Text style={{ fontSize: 8, color: '#475569' }}>
              {segment.label}: {Math.round((segment.value / total) * 100)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
};

const statusColor = (status?: string) => {
  switch (status) {
    case 'complete':
      return { background: '#dcfce7', text: '#166534', label: 'Complete' };
    case 'active':
      return { background: '#dbeafe', text: '#1d4ed8', label: 'Active' };
    case 'at-risk':
      return { background: '#fee2e2', text: '#b91c1c', label: 'At Risk' };
    case 'overdue':
      return { background: '#ffe4e6', text: '#be123c', label: 'Overdue' };
    default:
      return { background: '#e2e8f0', text: '#475569', label: 'Scheduled' };
  }
};

interface ReportDocumentProps {
  data: ReportData;
}

export const ReportDocument: React.FC<ReportDocumentProps> = ({ data }) => {
  const { project, tasks = [], earnedValueMetrics, reportType, currentApprovedBudget } = data;
  const reportGeneratedAt = new Date(data.reportDate || new Date().toISOString());
  const tasksWithDynamicStatus = tasks.map((task) => ({
    ...task,
    dynamicStatus: getTaskStatus(task, reportGeneratedAt),
  }));
  const totalTasks = tasksWithDynamicStatus.length || 1;
  const completedTasks = tasksWithDynamicStatus.filter((task) => (task as any).dynamicStatus === 'complete').length;
  const activeTasks = tasksWithDynamicStatus.filter((task) => (task as any).dynamicStatus === 'active').length;
  const atRiskTasks = tasksWithDynamicStatus.filter((task) => (task as any).dynamicStatus === 'at-risk').length;
  const scheduledTasks = totalTasks - completedTasks - activeTasks - atRiskTasks;
  const overallProgress = totalTasks ? tasksWithDynamicStatus.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / totalTasks / 100 : 0;
  // Use CO-adjusted budget for accurate BAC
  const totalBudget = currentApprovedBudget ?? parseNumber(project.totalBudget);
  const totalEstimated = tasksWithDynamicStatus.reduce((sum, task) => sum + parseNumber(task.estimatedCost), 0);
  const totalActual = tasksWithDynamicStatus.reduce((sum, task) => sum + parseNumber(task.actualCost), 0);
  const budgetVarianceValue = totalActual - totalEstimated;
  const budgetVariancePct = totalEstimated > 0 ? budgetVarianceValue / totalEstimated : 0;
  const plannedValue = parseNumber((earnedValueMetrics as any)?.plannedValue ?? totalEstimated);
  const earnedValue = parseNumber((earnedValueMetrics as any)?.earnedValue ?? totalActual);
  const scheduleVariance = parseNumber((earnedValueMetrics as any)?.scheduleVariance);
  const scheduleVariancePct = totalBudget > 0 ? scheduleVariance / totalBudget : 0;
  const costVariance = parseNumber((earnedValueMetrics as any)?.costVariance ?? budgetVarianceValue);
  const spiValue = Number.isFinite(earnedValueMetrics?.spi) ? earnedValueMetrics.spi : 1;
  const cpiValue = Number.isFinite(earnedValueMetrics?.cpi) ? earnedValueMetrics.cpi : 1;

  const reportTimestampLabel = `${reportGeneratedAt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })} • ${reportGeneratedAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;

  const executiveSummary = [
    `Project is ${formatPercent(overallProgress)} complete, with ${completedTasks} of ${totalTasks} work packages delivered and ${activeTasks} currently in execution.`,
    `Schedule performance index (SPI) is ${spiValue.toFixed(2)} and cost performance index (CPI) is ${cpiValue.toFixed(2)}. Current schedule variance is ${formatCurrency(scheduleVariance)} (${formatPercent(scheduleVariancePct)}).`,
    `Actual spend sits at ${formatCurrency(totalActual)} against ${formatCurrency(totalBudget)} budgeted, resulting in a ${budgetVarianceValue >= 0 ? 'positive' : 'negative'} variance of ${formatCurrency(
      budgetVarianceValue
    )} (${formatPercent(budgetVariancePct)}).`,
    `Timeline: ${safeDateLabel(project.startDate)} → ${safeDateLabel(project.endDate)}. Risk posture: ${riskTone(atRiskTasks, totalTasks).label}.`,
  ];

  const scorecards = [
    {
      label: 'Schedule',
      status: classifyIndex(spiValue).label,
      statusTone: classifyIndex(spiValue),
      metric: `SPI ${spiValue.toFixed(2)}`,
      detail: `Variance ${formatCurrency(scheduleVariance)}`,
    },
    {
      label: 'Cost',
      status: classifyIndex(cpiValue).label === 'Ahead' ? 'Efficient' : classifyIndex(cpiValue).label,
      statusTone: classifyIndex(cpiValue),
      metric: `CPI ${cpiValue.toFixed(2)}`,
      detail: `Spend ${formatCurrency(totalActual)} of ${formatCurrency(totalBudget)}`,
    },
    {
      label: 'Progress',
      status: `${Math.round(overallProgress * 100)}% complete`,
      statusTone: { backgroundColor: '#e0e7ff', textColor: '#312e81' },
      metric: `${completedTasks} / ${totalTasks} activities`,
      detail: `${scheduledTasks} upcoming • ${activeTasks} active`,
    },
    {
      label: 'Risk',
      status: riskTone(atRiskTasks, totalTasks).label,
      statusTone: riskTone(atRiskTasks, totalTasks),
      metric: `${atRiskTasks || 0} open items`,
      detail: atRiskTasks ? 'Executive attention recommended' : 'No critical blockers',
    },
  ];

  const scorecardDecor: Record<string, { background: string; border: string; badge: string }> = {
    Schedule: { background: '#eef2ff', border: '#c7d2fe', badge: '#3730a3' },
    Cost: { background: '#fef2f2', border: '#fecaca', badge: '#9f1239' },
    Progress: { background: '#f5f3ff', border: '#ddd6fe', badge: '#6d28d9' },
    Risk: { background: '#fff7ed', border: '#fed7aa', badge: '#b45309' },
  };

  const financialSnapshot = [
    { label: 'Budget at Completion', value: formatCurrency(totalBudget) },
    { label: 'Actual Spend to Date', value: formatCurrency(totalActual) },
    { label: 'Planned Value', value: formatCurrency(plannedValue) },
    { label: 'Earned Value', value: formatCurrency(earnedValue) },
    { label: 'Schedule Variance', value: `${formatCurrency(scheduleVariance)} (${formatPercent(scheduleVariancePct)})` },
    { label: 'Cost Variance', value: `${formatCurrency(costVariance)} (${formatPercent(budgetVariancePct)})` },
  ];

  const cashFlowSeries = buildCashFlowSeries(tasksWithDynamicStatus);
  const progressBreakdown = buildProgressBreakdown(tasksWithDynamicStatus);

  const milestoneTasks = [...tasksWithDynamicStatus]
    .sort((a, b) => {
      const aDate = new Date(a.startDate || a.endDate || Date.now()).getTime();
      const bDate = new Date(b.startDate || b.endDate || Date.now()).getTime();
      return aDate - bDate;
    })
    .slice(0, 4);

  const watchlistTasks = tasksWithDynamicStatus
    .filter((task) => (task as any).dynamicStatus === 'at-risk' || (task.status as any) === 'overdue')
    .sort((a, b) => parseNumber(b.actualCost) - parseNumber(a.actualCost))
    .slice(0, 6);

  const fallbackWatchlist = watchlistTasks.length ? watchlistTasks : tasksWithDynamicStatus.slice(0, 6);

  const keyActions = [
    `Schedule: ${atRiskTasks ? 'Reconfirm critical path owners and compress decision cycles within 48 hours.' : 'Continue weekly cadence on path-to-green activities.'}`,
    `Cost: Align forecast-to-complete with finance and lock updated approvals for any scope deltas above ${formatCurrency(50000)}.`,
    `Momentum: ${activeTasks} packages in-flight. Sequence dependencies to keep materials and crews utilized.`,
    `Risk: ${atRiskTasks ? 'Immediate executive intervention recommended on highlighted risks.' : 'No critical watchpoints this cycle.'}`,
  ];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.heroCard}>
          <Text style={styles.heroBadge}>Nivel Executive Report</Text>
          <View style={styles.heroRow}>
            <View>
              <Text style={styles.heroTitle}>{project.name}</Text>
              <Text style={styles.heroSubtitle}>Executive performance report</Text>
            </View>
            <Text style={styles.heroTimestamp}>
              Generated {reportTimestampLabel}
              {'\n'}Report Type: {reportType.charAt(0).toUpperCase() + reportType.slice(1)}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Executive Overview</Text>
          {executiveSummary.map((line, index) => (
            <Text key={`summary-${index}`} style={styles.paragraph}>
              {line}
            </Text>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Key Performance Scorecard</Text>
          <Text style={styles.sectionSubtitle}>High-level indicators for the current reporting cycle</Text>
          <View style={styles.scorecardStack}>
            {scorecards.map((card) => {
              const accent =
                scorecardDecor[card.label] || { background: '#f8fafc', border: '#e2e8f0', badge: '#0f172a' };
              return (
                <View
                  key={card.label}
                  style={[
                    styles.scorecardCard,
                    { backgroundColor: accent.background, borderColor: accent.border },
                  ]}
                >
                  <Text style={[styles.scorecardBadge, { color: accent.badge }]}>{card.label}</Text>
                  <Text style={styles.scorecardTitle}>{card.status}</Text>
                  <Text style={[styles.scorecardMetric, { color: card.statusTone.textColor }]}>{card.metric}</Text>
                  <Text style={styles.scorecardDetail}>{card.detail}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Financial Snapshot</Text>
          <Text style={styles.sectionSubtitle}>Budget position and earned value signals</Text>
          <View style={styles.financialTable}>
            {financialSnapshot.map((item, index) => (
              <React.Fragment key={item.label}>
                <View style={styles.financialRow}>
                  <Text style={styles.financialRowLabel}>{item.label}</Text>
                  <Text style={styles.financialRowValue}>{item.value}</Text>
                </View>
                {index < financialSnapshot.length - 1 && <View style={styles.financialDivider} />}
              </React.Fragment>
            ))}
          </View>
        </View>
      </Page>

      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance Intelligence</Text>
          <Text style={styles.sectionSubtitle}>Charts refresh with every export; click any chart in the report to access PNG/PDF options.</Text>
          <View style={styles.chartRow}>
            <View style={styles.chartPanel}>
              <View style={styles.chartPanelInner}>
                <Text style={styles.chartPanelTitle}>Cash Flow Forecast</Text>
                <LineChart series={cashFlowSeries} />
                <Text style={styles.chartCaption}>Cumulative planned vs. actual spend across milestones</Text>
              </View>
            </View>
            <View style={styles.chartPanel}>
              <View style={styles.chartPanelInner}>
                <Text style={styles.chartPanelTitle}>Workload Distribution</Text>
                <ProgressBar counts={progressBreakdown} total={totalTasks} />
                <Text style={styles.chartCaption}>Portfolio mix of completed, active, at-risk, and upcoming activities</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Priority Actions</Text>
          {keyActions.map((action, index) => (
            <View key={`action-${index}`} style={styles.listItem}>
              <Text style={styles.listNumber}>{index + 1}.</Text>
              <Text style={styles.listText}>{action}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Upcoming Milestones</Text>
          <Text style={styles.sectionSubtitle}>Next commitments with current status and progress</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <View style={{ flex: 2 }}>
                <Text style={styles.headerCell}>Milestone</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Status</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Window</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Progress</Text>
              </View>
            </View>
            {milestoneTasks.length ? (
              milestoneTasks.map((task, index) => {
                const status = statusColor((task as any).dynamicStatus ?? task.status);
                return (
                  <View key={task.id ?? index} style={styles.tableRow}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tableCell}>{task.name}</Text>
                      <Text style={[styles.tableCell, { color: '#94a3b8', marginTop: 2 }]}>{formatOverdueLabel(task.endDate || task.startDate)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pill, { backgroundColor: status.background, color: status.text }]}>{status.label}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>
                        {safeDateLabel(task.startDate)} → {safeDateLabel(task.endDate)}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>{formatPercent((task.progressPercent || 0) / 100)}</Text>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.tableRow}>
                <Text style={styles.tableCell}>No scheduled milestones in this period.</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Risk Outlook</Text>
          <Text style={styles.sectionSubtitle}>Current level: {riskTone(atRiskTasks, totalTasks).label}</Text>
          <View style={styles.riskCard}>
            <Text style={styles.riskCardText}>
              Watchpoints: Costs trending {budgetVarianceValue > 0 ? 'above' : 'below'} plan by {formatCurrency(Math.abs(budgetVarianceValue))}. Tighten approvals and align forecast-to-complete with finance.
              Reconfirm stakeholders on {atRiskTasks || 0} flagged workstreams to prevent downstream slippage.
            </Text>
          </View>
        </View>
      </Page>

      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Critical Activity Watchlist</Text>
          <Text style={styles.sectionSubtitle}>At-risk workstreams prioritized by exposure</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <View style={{ flex: 2 }}>
                <Text style={styles.headerCell}>Activity</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Status</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Progress</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Target Finish</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Cost (Var)</Text>
              </View>
            </View>
            {fallbackWatchlist.length ? (
              fallbackWatchlist.map((task, index) => {
                const variance = parseNumber(task.actualCost) - parseNumber(task.estimatedCost);
                const status = statusColor((task as any).dynamicStatus ?? task.status);
                return (
                  <View key={task.id ?? index} style={styles.tableRow}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tableCell}>{task.name}</Text>
                      <Text style={[styles.tableCell, { color: '#94a3b8', marginTop: 2 }]}>{formatOverdueLabel(task.endDate || task.startDate)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pill, { backgroundColor: status.background, color: status.text }]}>{status.label}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>{formatPercent((task.progressPercent || 0) / 100)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>{safeDateLabel(task.endDate || task.startDate)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>{formatCurrency(parseNumber(task.actualCost))}</Text>
                      <Text style={[styles.tableCell, { color: variance >= 0 ? '#b91c1c' : '#0f766e' }]}>
                        Var {formatCurrency(variance)}
                      </Text>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.tableRow}>
                <Text style={styles.tableCell}>No critical activities identified.</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Program Guidance</Text>
          <View style={styles.listItem}>
            <Text style={styles.listNumber}>1.</Text>
            <Text style={styles.listText}>Align resources on at-risk activities and validate dependency readiness within the next 48 hours.</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={styles.listNumber}>2.</Text>
            <Text style={styles.listText}>Review spend trajectory and update forecast-to-complete to maintain visibility of overruns early.</Text>
          </View>
          <View style={styles.listItem}>
            <Text style={styles.listNumber}>3.</Text>
            <Text style={styles.listText}>Communicate timeline adjustments to stakeholders if schedule variance exceeds 10% of plan.</Text>
          </View>
        </View>

        <Text style={styles.footerNote}>Prepared with Nivel Performance Intelligence • {reportTimestampLabel}</Text>
      </Page>
    </Document>
  );
};
