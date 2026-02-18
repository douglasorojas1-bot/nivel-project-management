import { useEffect, useMemo } from 'react';
import { SkeletonLoader } from '@/components/ui/skeleton-loader';
import { DEFAULT_VALUES } from '@/lib/constants';
import { useUnifiedProjectData } from '@/hooks/use-unified-project-data';
import { getTaskStatus } from '@/lib/task-status';
import { centsToMoney, parseMoneyToCents } from '@shared/money-utils';
import {
  computeCostPerformanceIndex,
  computeSchedulePerformanceIndex,
  describeSchedulePerformance,
  explainSchedulePerformance,
} from '../lib/earned-value-performance';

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
  return centsToMoney(parseMoneyToCents(input));
};

const parseExportParams = () => {
  if (typeof window === 'undefined') {
    return {
      projectId: DEFAULT_VALUES.PROJECT_ID,
      reportType: 'executive',
    };
  }

  const params = new URLSearchParams(window.location.search);
  const projectParam = params.get('project');
  const reportType = params.get('reportType') || 'executive';

  const projectId = projectParam && Number.isFinite(Number(projectParam))
    ? Number(projectParam)
    : DEFAULT_VALUES.PROJECT_ID;

  return { projectId, reportType };
};

const msPerDay = 1000 * 60 * 60 * 24;

const parseDate = (value?: string | Date | null) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (value?: string | Date | null) => {
  const date = parseDate(value);
  if (!date) return 'Not set';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const statusClass = (status?: string) => {
  switch (status) {
    case 'active':
      return 'pill-active';
    case 'at-risk':
      return 'pill-risk';
    case 'complete':
      return 'pill-complete';
    default:
      return 'pill-scheduled';
  }
};

const ReportsExportPage = () => {
  const { projectId, reportType } = parseExportParams();
  const {
    project,
    tasks = [],
    earnedValueMetrics,
    currentApprovedBudget,
    isLoading: projectLoading,
  } = useUnifiedProjectData(projectId);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__EXPORT_READY = false;
    }
    document.body.classList.add('reports-export-body');
    return () => {
      document.body.classList.remove('reports-export-body');
      if (typeof window !== 'undefined' && (window as any).__EXPORT_READY !== undefined) {
        delete (window as any).__EXPORT_READY;
      }
    };
  }, []);

  useEffect(() => {
    if (!projectLoading && project && typeof window !== 'undefined') {
      (window as any).__EXPORT_READY = true;
    }
  }, [projectLoading, project]);

  const metrics = useMemo(() => {
    if (!project) {
      return null;
    }

    // Use CO-adjusted budget for accurate BAC
    const totalBudget = currentApprovedBudget > 0 ? currentApprovedBudget : parseNumber(project.totalBudget);
    const totalActual = tasks.reduce((sum, task) => sum + parseNumber(task.actualCost), 0);
    const totalEstimated = tasks.reduce((sum, task) => sum + parseNumber(task.estimatedCost), 0);
    const budgetUtilisation = totalBudget > 0 ? totalActual / totalBudget : 0;

    const earnedValue = earnedValueMetrics?.earnedValue ?? totalActual;
    const plannedValue = earnedValueMetrics?.plannedValue ?? totalEstimated;
    const scheduleVariance = earnedValue - plannedValue;
    const computedSpiResult = computeSchedulePerformanceIndex(earnedValue, plannedValue);
    const computedSpi = computedSpiResult.index;
    const computedCpi = computeCostPerformanceIndex(earnedValue, totalActual).index;
    const spi = earnedValueMetrics?.spi ?? computedSpi;
    const spiState = earnedValueMetrics?.schedulePerformanceState ?? computedSpiResult.state;
    const spiLabel = describeSchedulePerformance(spi, spiState);
    const spiExplanation = explainSchedulePerformance(spi, spiState);
    const cpi = earnedValueMetrics?.cpi ?? computedCpi;
    const costVariance = earnedValue - totalActual;

    const now = new Date();
    const tasksWithDynamicStatus = tasks.map((task) => ({
      task,
      dynamicStatus: getTaskStatus(task, now),
    }));
    const totalTasks = tasksWithDynamicStatus.length;
    const completedTasks = tasksWithDynamicStatus.filter(({ dynamicStatus }) => dynamicStatus === 'complete').length;
    const atRiskTasks = tasksWithDynamicStatus.filter(({ dynamicStatus }) => dynamicStatus === 'at-risk').length;
    const progressPercent = totalTasks
      ? Math.round(tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / totalTasks)
      : 0;

    const scheduleInsight = spi >= 1
      ? 'Schedule tracking within tolerance. Maintain the current cadence and dependency reviews.'
      : 'Schedule compression required. Reconfirm critical path owners and fast-track decisions this week.';
    const costInsight = cpi >= 1
      ? 'Costs remain on plan. Continue monitoring procurement lead times and change requests.'
      : 'Costs trending high. Tighten scope approvals and align forecast-to-complete with finance.';
    const momentumInsight = progressPercent >= 60
      ? 'Overall momentum is healthy. Protect critical resources and sustain cross-team visibility.'
      : 'Delivery momentum is light. Re-sequence activities and allocate coverage to unblock downstream work.';

    let riskLevel: 'Low' | 'Moderate' | 'High' | 'Critical' = 'Moderate';
    if (spi < 0.9 || cpi < 0.9 || atRiskTasks / Math.max(totalTasks, 1) > 0.3) {
      riskLevel = 'High';
    }
    if (spi < 0.85 || cpi < 0.85) {
      riskLevel = 'Critical';
    }
    if (spi >= 1 && cpi >= 1 && atRiskTasks === 0) {
      riskLevel = 'Low';
    }

    const riskNarrative =
      riskLevel === 'Low'
        ? 'Delivery risk is low. Continue regular governance cadence and maintain momentum.'
        : riskLevel === 'Moderate'
          ? 'Risk posture is manageable. Keep an eye on emerging schedule or cost pressures.'
          : riskLevel === 'High'
            ? 'Escalated attention required. Align stakeholders on recovery plan within the week.'
            : 'Critical delivery risk. Immediate executive intervention recommended to stabilise the plan.';

    const atRiskEntries = tasksWithDynamicStatus
      .map(({ task, dynamicStatus }) => {
        const endDate = parseDate(task.endDate || task.startDate || project.endDate);
        const daysRemaining = endDate ? Math.round((endDate.getTime() - now.getTime()) / msPerDay) : null;
        const variance = parseNumber(task.actualCost) - parseNumber(task.estimatedCost);
        return { task, dynamicStatus, endDate, daysRemaining, variance };
      })
      .filter(({ dynamicStatus }) => dynamicStatus === 'at-risk')
      .sort((a, b) => {
        const aTime = a.endDate ? a.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.endDate ? b.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 8);

    const upcomingMilestones = tasksWithDynamicStatus
      .map(({ task, dynamicStatus }) => {
        const endDate = parseDate(task.endDate || task.startDate || project.endDate);
        const daysRemaining = endDate ? Math.round((endDate.getTime() - now.getTime()) / msPerDay) : null;
        return { task, dynamicStatus, endDate, daysRemaining };
      })
      .filter(({ dynamicStatus }) => dynamicStatus !== 'complete')
      .sort((a, b) => {
        const aTime = a.endDate ? a.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.endDate ? b.endDate.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 8);

    return {
      totalBudget,
      totalActual,
      totalEstimated,
      budgetUtilisation,
      earnedValue,
      plannedValue,
      scheduleVariance,
      costVariance,
      spi,
      spiLabel,
      spiExplanation,
      cpi,
      totalTasks,
      completedTasks,
      atRiskTasks,
      progressPercent,
      scheduleInsight,
      costInsight,
      momentumInsight,
      riskLevel,
      riskNarrative,
      atRiskEntries,
      upcomingMilestones,
    };
  }, [project, tasks, earnedValueMetrics]);

  if (projectLoading || !project || !metrics) {
    return <SkeletonLoader />;
  }

  const now = new Date();
  const generatedDate = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const generatedTime = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
  const sanitizedReportType = reportType.charAt(0).toUpperCase() + reportType.slice(1);

  const financialRows = [
    { label: 'Budget at Completion', value: formatCurrency(metrics.totalBudget) },
    { label: 'Actual Spend to Date', value: formatCurrency(metrics.totalActual) },
    { label: 'Earned Value', value: formatCurrency(metrics.earnedValue) },
    { label: 'Planned Value', value: formatCurrency(metrics.plannedValue) },
    { label: 'Schedule Variance', value: `${formatCurrency(metrics.scheduleVariance)} (${formatPercent(metrics.spi - 1)})` },
    { label: 'Cost Variance', value: `${formatCurrency(metrics.costVariance)} (${formatPercent(metrics.cpi - 1)})` },
    { label: 'Budget Utilisation', value: formatPercent(metrics.budgetUtilisation) },
    { label: 'Activities Complete', value: `${metrics.completedTasks} of ${metrics.totalTasks} (${Math.round((metrics.completedTasks / Math.max(metrics.totalTasks, 1)) * 100)}%)` },
  ];

  const actionItems = [
    { title: 'Schedule', detail: metrics.scheduleInsight },
    { title: 'Cost', detail: metrics.costInsight },
    { title: 'Momentum', detail: metrics.momentumInsight },
    { title: 'Risk', detail: metrics.riskNarrative },
  ];

  return (
    <>
      <style>{`
        body.reports-export-body {
          background: #f1f5f9;
          margin: 0;
          padding: 0;
          font-family: 'Inter', sans-serif;
          color: #0f172a;
        }
        .export-shell {
          max-width: 760px;
          margin: 0 auto;
          padding: 42px 48px;
          background: #ffffff;
          border-radius: 20px;
          box-shadow: 0 40px 80px -60px rgba(15,23,42,0.4);
        }
        .export-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 28px;
        }
        .export-header h1 {
          margin: 0 0 6px;
          font-size: 30px;
        }
        .export-header p {
          margin: 0;
          color: #64748b;
          font-size: 13px;
        }
        .badge {
          display: inline-flex;
          background: #1d4ed8;
          color: #fff;
          padding: 7px 15px;
          border-radius: 999px;
          font-size: 11px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          margin-bottom: 12px;
        }
        .section {
          margin-bottom: 32px;
        }
        .section h2 {
          font-size: 18px;
          margin-bottom: 12px;
        }
        .section p {
          margin: 6px 0;
          font-size: 13px;
          color: #475569;
          line-height: 1.6;
        }
        .kpi-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
        }
        .kpi-card {
          border-radius: 16px;
          border: 1px solid #e2e8f0;
          background: #eff6ff;
          padding: 18px;
        }
        .kpi-card:nth-child(2) { background: #ecfdf5; }
        .kpi-card:nth-child(3) { background: #f5f3ff; }
        .kpi-card:nth-child(4) { background: #fff7ed; }
        .kpi-card h3 {
          margin: 0 0 8px;
          font-size: 13px;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #64748b;
        }
        .kpi-card p {
          margin: 0;
          font-size: 22px;
          font-weight: 600;
          color: #0f172a;
        }
        .kpi-meta {
          font-size: 12px;
          color: #64748b;
          margin-top: 4px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          border-radius: 14px;
          overflow: hidden;
          font-size: 12px;
        }
        thead {
          background: rgba(15, 23, 42, 0.05);
        }
        th, td {
          padding: 10px 12px;
          border-bottom: 1px solid rgba(148,163,184,0.25);
        }
        tbody tr:nth-child(even) {
          background: rgba(249,250,251,0.6);
        }
        .status-pill {
          display: inline-flex;
          align-items: center;
          padding: 3px 8px;
          border-radius: 999px;
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          font-weight: 600;
        }
        .pill-active { background: rgba(37,99,235,0.18); color: #1d4ed8; }
        .pill-risk { background: rgba(249,115,22,0.18); color: #c2410c; }
        .pill-complete { background: rgba(16,185,129,0.18); color: #047857; }
        .pill-scheduled { background: rgba(148,163,184,0.16); color: #475569; }
        ul.action-list {
          padding-left: 18px;
          margin: 0;
        }
        ul.action-list li {
          margin-bottom: 10px;
          font-size: 12.5px;
          color: #1f2937;
        }
      `}</style>
      <div className="export-shell">
        <div className="badge">Nivel Executive Report</div>
        <div className="export-header">
          <div>
            <h1>{project.name}</h1>
            <p>{sanitizedReportType} performance report</p>
          </div>
          <div>
            <p>Generated {generatedDate}</p>
            <p>{generatedTime}</p>
          </div>
        </div>

        <div className="section">
          <h2>Executive Overview</h2>
          <p>
            Project is {metrics.progressPercent}% complete with {metrics.completedTasks} of {metrics.totalTasks || 0} activities delivered.
            Schedule performance is {metrics.spiLabel} and cost performance index (CPI) is {metrics.cpi.toFixed(2)}.
          </p>
          <p>{metrics.scheduleInsight}</p>
          <p>{metrics.spiExplanation}</p>
        </div>

        <div className="section">
          <h2>Key Performance Scorecard</h2>
          <div className="kpi-grid">
            <div className="kpi-card">
              <h3>Schedule</h3>
              <p>{metrics.spiLabel}</p>
              <div className="kpi-meta">Variance {formatCurrency(metrics.scheduleVariance)}</div>
            </div>
            <div className="kpi-card">
              <h3>Cost</h3>
              <p>{metrics.cpi.toFixed(2)}</p>
              <div className="kpi-meta">Variance {formatCurrency(metrics.costVariance)}</div>
            </div>
            <div className="kpi-card">
              <h3>Progress</h3>
              <p>{metrics.progressPercent}%</p>
              <div className="kpi-meta">{metrics.completedTasks} activities complete</div>
            </div>
            <div className="kpi-card">
              <h3>Risk</h3>
              <p>{metrics.riskLevel}</p>
              <div className="kpi-meta">{metrics.momentumInsight}</div>
            </div>
          </div>
        </div>

        <div className="section">
          <h2>Financial Snapshot</h2>
          <table>
            <tbody>
              {financialRows.map(({ label, value }) => (
                <tr key={label}>
                  <td style={{ width: '55%' }}>{label}</td>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="section">
          <h2>Priority Actions</h2>
          <ul className="action-list">
            {actionItems.map((item) => (
              <li key={item.title}>
                <strong>{item.title}:</strong> {item.detail}
              </li>
            ))}
          </ul>
        </div>

        <div className="section">
          <h2>Upcoming Milestones</h2>
          <table>
            <thead>
              <tr>
                <th style={{ width: '36%' }}>Milestone</th>
                <th style={{ width: '15%' }}>Status</th>
                <th style={{ width: '18%' }}>Start</th>
                <th style={{ width: '18%' }}>Finish</th>
                <th style={{ width: '13%' }}>Progress</th>
              </tr>
            </thead>
            <tbody>
              {metrics.upcomingMilestones.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: '#64748b' }}>
                    No upcoming milestones scheduled.
                  </td>
                </tr>
              ) : (
                metrics.upcomingMilestones.map(({ task, dynamicStatus, daysRemaining }) => (
                  <tr key={task.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{task.name}</div>
                      <div style={{ color: '#64748b', fontSize: '11px' }}>
                        {typeof daysRemaining === 'number'
                          ? daysRemaining >= 0
                            ? `${daysRemaining} days remaining`
                            : `${Math.abs(daysRemaining)} days overdue`
                          : 'Date pending'}
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill ${statusClass(dynamicStatus)}`}>
                        {dynamicStatus.replace('-', ' ')}
                      </span>
                    </td>
                    <td>{formatDate(task.startDate)}</td>
                    <td>{formatDate(task.endDate || task.startDate)}</td>
                    <td>{(task.progressPercent ?? 0).toFixed(0)}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="section">
          <h2>Risk Outlook</h2>
          <p><strong>Current Level:</strong> {metrics.riskLevel}</p>
          <p>{metrics.riskNarrative}</p>
          <p><strong>Watchpoints:</strong> {metrics.costInsight}</p>
        </div>

        <div className="section">
          <h2>Critical Activity Watchlist</h2>
          <table>
            <thead>
              <tr>
                <th style={{ width: '34%' }}>Activity</th>
                <th style={{ width: '15%' }}>Status</th>
                <th style={{ width: '12%' }}>Progress</th>
                <th style={{ width: '18%' }}>Target Finish</th>
                <th style={{ width: '21%' }}>Cost (Var)</th>
              </tr>
            </thead>
            <tbody>
              {metrics.atRiskEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: '#64748b' }}>
                    No critical activities in this period.
                  </td>
                </tr>
              ) : (
                metrics.atRiskEntries.map(({ task, dynamicStatus, daysRemaining, variance }) => (
                  <tr key={task.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{task.name}</div>
                      <div style={{ color: '#64748b', fontSize: '11px' }}>
                        {typeof daysRemaining === 'number'
                          ? daysRemaining >= 0
                            ? `${daysRemaining} days remaining`
                            : `${Math.abs(daysRemaining)} days overdue`
                          : 'Date pending'}
                      </div>
                    </td>
                    <td>
                      <span className={`status-pill ${statusClass(dynamicStatus)}`}>
                        {dynamicStatus.replace('-', ' ')}
                      </span>
                    </td>
                    <td>{(task.progressPercent ?? 0).toFixed(0)}%</td>
                    <td>{formatDate(task.endDate || task.startDate)}</td>
                    <td>{formatCurrency(parseNumber(task.actualCost))} ({formatCurrency(variance)})</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};

export default ReportsExportPage;
