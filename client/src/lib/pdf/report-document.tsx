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
} from '@react-pdf/renderer';

import type { ReportData } from '../export-service';
import type { Task } from '@shared/schema';

const PAGE_HORIZONTAL_PADDING = 40;
const CONTENT_WIDTH = 515;

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 36,
    paddingLeft: PAGE_HORIZONTAL_PADDING,
    paddingRight: PAGE_HORIZONTAL_PADDING,
    backgroundColor: '#f8fafc',
    fontFamily: 'Helvetica',
    color: '#1f2937',
  },
  header: {
    marginBottom: 24,
  },
  brandRow: {
    display: 'flex',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  brand: {
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 12,
    color: '#4b5563',
  },
  section: {
    marginBottom: 18,
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 600,
    marginBottom: 10,
  },
  summaryGrid: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  summaryCard: {
    flexGrow: 1,
    minWidth: 120,
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    backgroundColor: '#f9fafb',
    marginRight: 12,
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 9,
    textTransform: 'uppercase',
    color: '#6b7280',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 2,
  },
  summaryFootnote: {
    fontSize: 9,
    color: '#6b7280',
  },
  chartContainer: {
    marginTop: 8,
  },
  chartCaption: {
    fontSize: 9,
    color: '#6b7280',
    textAlign: 'center',
    marginTop: 6,
  },
  chartPlaceholder: {
    fontSize: 10,
    textAlign: 'center',
    color: '#9ca3af',
  },
  twoColumn: {
    display: 'flex',
    flexDirection: 'row',
  },
  column: {
    flex: 1,
    paddingRight: 8,
  },
  listItem: {
    display: 'flex',
    flexDirection: 'row',
    marginBottom: 6,
    alignItems: 'flex-start',
  },
  bullet: {
    fontSize: 10,
    color: '#2563eb',
    marginRight: 4,
  },
  listText: {
    fontSize: 10,
    color: '#1f2937',
  },
  table: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 4,
  },
  tableHeader: {
    display: 'flex',
    flexDirection: 'row',
    backgroundColor: '#e0f2fe',
    paddingTop: 6,
    paddingBottom: 6,
    paddingLeft: 8,
    paddingRight: 8,
  },
  headerCell: {
    fontSize: 9,
    fontWeight: 600,
    color: '#1f2937',
  },
  tableRow: {
    display: 'flex',
    flexDirection: 'row',
    paddingTop: 5,
    paddingBottom: 5,
    paddingLeft: 8,
    paddingRight: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  tableCell: {
    fontSize: 9,
    color: '#1f2937',
  },
  footerNote: {
    fontSize: 8,
    color: '#9ca3af',
    textAlign: 'right',
    marginTop: 8,
  },
  pill: {
    fontSize: 8,
    fontWeight: 600,
    textTransform: 'uppercase',
    color: '#ffffff',
    paddingVertical: 2,
    paddingHorizontal: 4,
    borderRadius: 3,
    alignSelf: 'flex-start',
  },
  legendContainer: {
    marginTop: 6,
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  legendItem: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    marginBottom: 4,
  },
  legendSwatch: {
    width: 8,
    height: 8,
    marginRight: 4,
  },
  legendLabel: {
    fontSize: 9,
    color: '#4b5563',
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
const formatPercent = (value: number) => percentFormatter.format(value || 0);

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
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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
      label: label || `Task ${task.id}`,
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
    switch (task.status) {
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

const LineChart: React.FC<LineChartProps> = ({ series, width = 520, height = 180 }) => {
  if (!series.length) {
    return <Text style={styles.chartPlaceholder}>Not enough data to render cash flow trend.</Text>;
  }

  const chartWidth = Math.min(width, CONTENT_WIDTH);
  const margin = 28;
  const innerWidth = width - margin * 2;
  const innerHeight = height - margin * 2;
  const maxValue = Math.max(
    ...series.flatMap((point) => [point.planned ?? 0, point.actual ?? 0]),
    1
  );

  const plannedPath = series
    .map((point, index) => {
      const x = margin + (innerWidth * index) / Math.max(1, series.length - 1);
      const plannedY = height - margin - innerHeight * (point.planned / maxValue);
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${plannedY.toFixed(2)}`;
    })
    .join(' ');

  const actualPath = series
    .map((point, index) => {
      const x = margin + (innerWidth * index) / Math.max(1, series.length - 1);
      const actualY = height - margin - innerHeight * (point.actual / maxValue);
      return `${index === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${actualY.toFixed(2)}`;
    })
    .join(' ');

  const horizontalGrid = [0.25, 0.5, 0.75, 1];

  return (
    <Svg width={chartWidth} height={height} style={{ alignSelf: 'center' }}>
      <SvgRect x={0} y={0} width={chartWidth} height={height} fill="#ffffff" stroke="#e5e7eb" strokeWidth={1} />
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
      <SvgLine x1={margin} x2={margin} y1={margin / 2} y2={height - margin} stroke="#1f2937" strokeWidth={1.2} />
      <SvgLine x1={margin} x2={chartWidth - margin / 2} y1={height - margin} y2={height - margin} stroke="#1f2937" strokeWidth={1.2} />
      <SvgPath d={plannedPath} stroke="#3b82f6" strokeWidth={2} fill="none" />
      <SvgPath d={actualPath} stroke="#f97316" strokeWidth={2} fill="none" />
      {series.map((point, index) => {
        const x = margin + (innerWidth * index) / Math.max(1, series.length - 1);
        return (
          <SvgText
            key={`label-${index}`}
            x={x}
            y={height - margin + 14}
            style={{ fontSize: 8 }}
            fill="#4b5563"
            textAnchor="middle"
          >
            {point.label}
          </SvgText>
        );
      })}
      {[1, 0.75, 0.5, 0.25].map((ratio, index) => (
        <SvgText
          key={`value-${index}`}
          x={margin - 6}
          y={margin + innerHeight * (1 - ratio) + 4}
          style={{ fontSize: 8 }}
          fill="#4b5563"
          textAnchor="end"
        >
          {currencyFormatter.format(maxValue * ratio)}
        </SvgText>
      ))}
    </Svg>
  );
};

interface ProgressBarProps {
  counts: ReturnType<typeof buildProgressBreakdown>;
  total: number;
}

const ProgressBar: React.FC<ProgressBarProps> = ({ counts, total }) => {
  if (!total) {
    return <Text style={styles.chartPlaceholder}>No scheduled tasks available.</Text>;
  }

  const segments = [
    { label: 'Completed', value: counts.complete, color: '#10b981' },
    { label: 'Active', value: counts.active, color: '#3b82f6' },
    { label: 'At Risk', value: counts.atRisk, color: '#f97316' },
    { label: 'Upcoming', value: counts.scheduled, color: '#9ca3af' },
  ].filter((segment) => segment.value > 0);

  let offset = 0;

  return (
    <View>
      <Svg width={CONTENT_WIDTH} height={40}>
        <SvgRect x={0} y={12} width={CONTENT_WIDTH} height={16} fill="#e2e8f0" rx={8} ry={8} />
        {segments.map((segment, idx) => {
          const width = (segment.value / total) * CONTENT_WIDTH;
          const rect = (
            <SvgRect
              key={segment.label}
              x={offset}
              y={12}
              width={width}
              height={16}
              fill={segment.color}
              rx={idx === 0 ? 8 : 0}
              ry={idx === segments.length - 1 ? 8 : 0}
            />
          );
          offset += width;
          return rect;
        })}
      </Svg>
      <View style={styles.legendContainer}>
        {segments.map((segment) => (
          <View key={segment.label} style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: segment.color }]} />
            <Text style={styles.legendLabel}>
              {segment.label}: {segment.value} ({formatPercent(segment.value / total)})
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
      return '#10b981';
    case 'active':
      return '#3b82f6';
    case 'at-risk':
      return '#f97316';
    case 'overdue':
      return '#ef4444';
    default:
      return '#94a3b8';
  }
};

interface ReportDocumentProps {
  data: ReportData;
}

export const ReportDocument: React.FC<ReportDocumentProps> = ({ data }) => {
  const { project, tasks = [], earnedValueMetrics, reportType } = data;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((task) => task.status === 'complete').length;
  const activeTasks = tasks.filter((task) => task.status === 'active').length;
  const atRiskTasks = tasks.filter((task) => task.status === 'at-risk').length;
  const scheduledTasks = totalTasks - completedTasks - activeTasks - atRiskTasks;
  const overallProgress = totalTasks
    ? tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / totalTasks / 100
    : 0;
  const totalBudget = parseNumber(project.totalBudget);
  const totalEstimated = tasks.reduce((sum, task) => sum + parseNumber(task.estimatedCost), 0);
  const totalActual = tasks.reduce((sum, task) => sum + parseNumber(task.actualCost), 0);
  const budgetUtilization = totalBudget > 0 ? totalActual / totalBudget : 0;
  const budgetVariance = totalEstimated > 0 ? (totalActual - totalEstimated) / totalEstimated : 0;
  const cashFlowSeries = buildCashFlowSeries(tasks);
  const progressBreakdown = buildProgressBreakdown(tasks);
  const reportGeneratedAt = new Date(data.reportDate || new Date().toISOString());

  const topRisks = [...tasks]
    .filter((task) => task.status === 'at-risk')
    .sort((a, b) => parseNumber(b.actualCost) - parseNumber(a.actualCost))
    .slice(0, 5);

  const highlightedTasks = [...tasks].sort((a, b) => {
    const aDate = new Date(a.endDate || a.startDate || Date.now()).getTime();
    const bDate = new Date(b.endDate || b.startDate || Date.now()).getTime();
    return aDate - bDate;
  }).slice(0, 12);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>Nivel</Text>
            <Text style={styles.subtitle}>{reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report</Text>
          </View>
          <Text style={styles.title}>{project.name}</Text>
          <Text style={styles.subtitle}>
            Generated {reportGeneratedAt.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            {' • '} {reportGeneratedAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Executive Summary</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Overall Progress</Text>
              <Text style={styles.summaryValue}>{formatPercent(overallProgress)}</Text>
              <Text style={styles.summaryFootnote}>{completedTasks} of {totalTasks} tasks completed</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Schedule Performance</Text>
              <Text style={styles.summaryValue}>
                {earnedValueMetrics?.spi ? formatPercent(earnedValueMetrics.spi) : formatPercent(overallProgress)}
              </Text>
              <Text style={styles.summaryFootnote}>SPI {earnedValueMetrics?.spi?.toFixed(2) ?? 'n/a'}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Cost Performance</Text>
              <Text style={styles.summaryValue}>
                {earnedValueMetrics?.cpi ? formatPercent(earnedValueMetrics.cpi) : formatPercent(1 - budgetVariance)}
              </Text>
              <Text style={styles.summaryFootnote}>CPI {earnedValueMetrics?.cpi?.toFixed(2) ?? 'n/a'}</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Budget Utilization</Text>
              <Text style={styles.summaryValue}>{formatPercent(budgetUtilization)}</Text>
              <Text style={styles.summaryFootnote}>
                {formatCurrency(totalActual)} spent / {formatCurrency(totalBudget)} budgeted
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.section, styles.chartContainer]}>
          <Text style={styles.sectionTitle}>Cash Flow Forecast</Text>
          <View style={{ alignItems: 'center' }}>
            <LineChart series={cashFlowSeries} width={CONTENT_WIDTH} />
          </View>
          <Text style={styles.chartCaption}>Cumulative planned vs. actual spend across project milestones</Text>
        </View>

        <View style={[styles.section, styles.chartContainer]}>
          <Text style={styles.sectionTitle}>Task Status Distribution</Text>
          <View style={{ alignItems: 'center' }}>
            <ProgressBar counts={progressBreakdown} total={totalTasks} />
          </View>
        </View>

        <View style={[styles.section, styles.twoColumn]}>
          <View style={[styles.column, { paddingRight: 8 }]}>
            <Text style={styles.sectionTitle}>Risk Focus</Text>
            {topRisks.length ? (
              topRisks.map((task) => (
                <View key={task.id} style={styles.listItem}>
                  <Text style={styles.bullet}>•</Text>
                  <View>
                    <Text style={styles.listText}>{task.name}</Text>
                    <Text style={[styles.listText, { color: '#6b7280' }]}>Due {safeDateLabel(task.endDate || task.startDate)}</Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.chartPlaceholder}>No active risk items identified.</Text>
            )}
          </View>
          <View style={[styles.column, { paddingRight: 0, paddingLeft: 8 }]}>
            <Text style={styles.sectionTitle}>Key Insights</Text>
            <View style={styles.listItem}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.listText}>
                Critical path monitoring recommended — {atRiskTasks} task{atRiskTasks === 1 ? '' : 's'} flagged at risk.
              </Text>
            </View>
            <View style={styles.listItem}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.listText}>
                Budget variance currently {formatPercent(budgetVariance)} with {formatCurrency(totalActual - totalEstimated)} variance vs. plan.
              </Text>
            </View>
            <View style={styles.listItem}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.listText}>
                Active workload: {activeTasks} tasks in progress, {scheduledTasks} upcoming milestones.
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.footerNote}>Generated by Nivel Performance Intelligence</Text>
      </Page>

      <Page size="A4" style={styles.page}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Task Detail Snapshot</Text>
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <View style={{ flex: 2 }}>
                <Text style={styles.headerCell}>Task</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Status</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Progress</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerCell}>Budget</Text>
              </View>
            </View>
            {highlightedTasks.length ? (
              highlightedTasks.map((task, index) => {
                const variance = parseNumber(task.actualCost) - parseNumber(task.estimatedCost);
                return (
                  <View key={task.id ?? index} style={styles.tableRow}>
                    <View style={{ flex: 2 }}>
                      <Text style={styles.tableCell}>{task.name}</Text>
                      <Text style={[styles.tableCell, { color: '#6b7280', marginTop: 2 }]}>Due {safeDateLabel(task.endDate || task.startDate)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pill, { backgroundColor: statusColor(task.status) }]}>{task.status?.replace('-', ' ') ?? 'scheduled'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>{formatPercent((task.progressPercent || 0) / 100)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tableCell}>{formatCurrency(parseNumber(task.actualCost))}</Text>
                      <Text style={[styles.tableCell, { color: variance >= 0 ? '#ef4444' : '#10b981' }]}>Var {formatCurrency(variance)}</Text>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.tableRow}>
                <Text style={styles.chartPlaceholder}>No tasks available.</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Program Guidance</Text>
          <View style={styles.listItem}>
            <Text style={styles.bullet}>1.</Text>
            <Text style={styles.listText}>
              Align resources on at-risk activities and validate dependency readiness within the next 48 hours.
            </Text>
          </View>
          <View style={styles.listItem}>
            <Text style={styles.bullet}>2.</Text>
            <Text style={styles.listText}>
              Review spend trajectory and update forecast-to-complete to maintain visibility of overruns early.
            </Text>
          </View>
          <View style={styles.listItem}>
            <Text style={styles.bullet}>3.</Text>
            <Text style={styles.listText}>
              Communicate timeline adjustments to stakeholders when schedule variance exceeds 10% of plan.
            </Text>
          </View>
        </View>

        <Text style={styles.footerNote}>Confidential — Prepared for executive review</Text>
      </Page>
    </Document>
  );
};

