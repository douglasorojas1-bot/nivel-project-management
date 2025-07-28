// Enhanced Reporting and Export Service
// Lightweight implementation for generating various report formats

import { Task, Project } from '@shared/schema';

export interface ReportData {
  project: Project;
  tasks: Task[];
  earnedValueMetrics: any;
  reportDate: string;
  reportType: 'executive' | 'detailed' | 'financial' | 'timeline';
}

export interface ExportOptions {
  format: 'csv' | 'pdf' | 'json';
  reportType: 'executive' | 'detailed' | 'financial' | 'timeline';
  includeCharts?: boolean;
  dateRange?: { start: string; end: string };
}

class ExportService {
  
  // Generate CSV format report
  async generateCSV(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics } = data;
    
    let csv = '';
    
    // Project Summary Section
    csv += `Project Report - ${project.name}\n`;
    csv += `Generated: ${new Date().toLocaleDateString()}\n\n`;
    
    // Executive Summary
    csv += `Executive Summary\n`;
    csv += `Budget,${project.totalBudget}\n`;
    csv += `Planned Value,${earnedValueMetrics?.plannedValue || 0}\n`;
    csv += `Earned Value,${earnedValueMetrics?.earnedValue || 0}\n`;
    csv += `Actual Cost,${earnedValueMetrics?.actualCost || 0}\n`;
    csv += `Schedule Performance Index,${earnedValueMetrics?.spi || 0}\n`;
    csv += `Cost Performance Index,${earnedValueMetrics?.cpi || 0}\n\n`;
    
    // Tasks Detail Section
    csv += `Task Details\n`;
    csv += `Task Name,Status,Start Date,End Date,Progress,Estimated Cost,Actual Cost,Budget Variance\n`;
    
    tasks.forEach(task => {
      const estimatedCost = parseFloat(task.estimatedCost || '0');
      const actualCost = parseFloat(task.actualCost || '0');
      const variance = ((actualCost - estimatedCost) / estimatedCost * 100).toFixed(1);
      
      csv += `"${task.name}",${task.status},${task.startDate},${task.endDate},${task.progressPercent}%,"$${estimatedCost.toLocaleString()}","$${actualCost.toLocaleString()}",${variance}%\n`;
    });
    
    return csv;
  }
  
  // Generate comprehensive JSON report
  async generateJSON(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics, reportDate, reportType } = data;
    
    const report = {
      metadata: {
        generatedAt: new Date().toISOString(),
        reportDate,
        reportType,
        projectId: project.id,
        projectName: project.name
      },
      executive: {
        budget: parseFloat(project.totalBudget || '0'),
        plannedValue: earnedValueMetrics?.plannedValue || 0,
        earnedValue: earnedValueMetrics?.earnedValue || 0,
        actualCost: earnedValueMetrics?.actualCost || 0,
        scheduleVariance: (earnedValueMetrics?.earnedValue || 0) - (earnedValueMetrics?.plannedValue || 0),
        costVariance: (earnedValueMetrics?.earnedValue || 0) - (earnedValueMetrics?.actualCost || 0),
        spi: earnedValueMetrics?.spi || 0,
        cpi: earnedValueMetrics?.cpi || 0
      },
      tasks: tasks.map(task => ({
        id: task.id,
        name: task.name,
        status: task.status,
        progress: task.progressPercent,
        startDate: task.startDate,
        endDate: task.endDate,
        estimatedCost: parseFloat(task.estimatedCost || '0'),
        actualCost: parseFloat(task.actualCost || '0'),
        budgetVariance: {
          amount: parseFloat(task.actualCost || '0') - parseFloat(task.estimatedCost || '0'),
          percentage: ((parseFloat(task.actualCost || '0') - parseFloat(task.estimatedCost || '0')) / parseFloat(task.estimatedCost || '1') * 100)
        },
        riskLevel: this.calculateTaskRisk(task)
      })),
      summary: {
        totalTasks: tasks.length,
        completedTasks: tasks.filter(t => t.status === 'complete').length,
        activeTasks: tasks.filter(t => t.status === 'active').length,
        atRiskTasks: tasks.filter(t => t.status === 'at-risk').length,
        overallProgress: tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length
      }
    };
    
    return JSON.stringify(report, null, 2);
  }
  
  // Generate comprehensive PDF-ready HTML content with Project Rojas branding
  async generatePDFContent(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics, reportType } = data;
    
    const currentDate = new Date();
    const exportDate = currentDate.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    const exportTime = currentDate.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit', 
      timeZoneName: 'short' 
    });

    const overallProgress = tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'complete').length;
    const activeTasks = tasks.filter(t => t.status === 'active').length;
    const atRiskTasks = tasks.filter(t => t.status === 'at-risk').length;
    const scheduledTasks = tasks.filter(t => t.status === 'scheduled').length;
    
    // Calculate budget metrics
    const totalBudget = parseFloat(project.totalBudget || '0');
    const totalEstimated = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0);
    const totalActual = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0);
    const budgetUtilization = totalBudget > 0 ? (totalActual / totalBudget * 100) : 0;
    const budgetRemaining = totalBudget - totalActual;
    
    // Calculate project duration
    const startDate = new Date(project.startDate);
    const endDate = new Date(project.endDate);
    const totalDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const elapsedDays = Math.ceil((currentDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const progressDays = Math.max(0, elapsedDays);
    const timeProgress = totalDays > 0 ? (progressDays / totalDays * 100) : 0;

    // EVM Calculations
    const plannedValue = earnedValueMetrics?.plannedValue || 0;
    const earnedValue = earnedValueMetrics?.earnedValue || 0;
    const actualCost = earnedValueMetrics?.actualCost || totalActual;
    const scheduleVariance = earnedValue - plannedValue;
    const costVariance = earnedValue - actualCost;
    const spi = earnedValueMetrics?.spi || (plannedValue > 0 ? earnedValue / plannedValue : 0);
    const cpi = earnedValueMetrics?.cpi || (actualCost > 0 ? earnedValue / actualCost : 0);
    
    return `
<!DOCTYPE html>
<html>
<head>
  <title>Project Report - ${project.name}</title>
  <meta charset="UTF-8">
  <style>
    @page {
      margin: 1in;
      size: A4;
    }
    
    @media print {
      body {
        margin: 0 !important;
        padding: 20px !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      
      .page-header {
        margin: -20px -20px 30px -20px !important;
        page-break-inside: avoid !important;
      }
      
      .section {
        page-break-inside: avoid !important;
      }
    }
    
    body { 
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
      margin: 0; 
      padding: 20px;
      color: #2c3e50;
      line-height: 1.6;
      background: #ffffff;
    }
    
    .page-header {
      background: #24477f;
      color: white;
      padding: 30px;
      margin: -20px -20px 30px -20px;
      text-align: center;
      position: relative;
      border-bottom: 3px solid #1E3A8A;
    }
    
    .logo-section {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 20px;
    }
    
    .logo {
      background: white;
      color: #24477f;
      padding: 12px 24px;
      border-radius: 4px;
      font-size: 24px;
      font-weight: bold;
      margin-right: 20px;
      border: 2px solid #94A3B8;
      letter-spacing: 0.5px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    
    .export-info {
      background: rgba(255, 255, 255, 0.15);
      padding: 18px;
      border-radius: 6px;
      margin-top: 20px;
      text-align: left;
      border: 1px solid rgba(255, 255, 255, 0.3);
      backdrop-filter: blur(10px);
    }
    
    .project-title {
      font-size: 32px;
      font-weight: bold;
      margin: 0;
      text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.3);
    }
    
    .report-subtitle {
      font-size: 18px;
      margin: 5px 0 0 0;
      opacity: 0.9;
    }
    
    .section {
      margin-bottom: 35px;
      page-break-inside: avoid;
    }
    
    .section-title {
      font-size: 22px;
      font-weight: bold;
      color: #1E3A8A;
      margin-bottom: 20px;
      padding-bottom: 10px;
      border-bottom: 2px solid #24477f;
      position: relative;
    }
    
    .section-title::after {
      content: '';
      position: absolute;
      bottom: -2px;
      left: 0;
      width: 50px;
      height: 2px;
      background: #B45309;
    }
    
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 24px;
      margin-bottom: 35px;
    }
    
    .metric-card {
      border: 1px solid #94A3B8;
      padding: 24px;
      border-radius: 6px;
      background: white;
      box-shadow: 0 2px 8px rgba(36, 71, 127, 0.08);
      border-left: 4px solid #24477f;
    }
    
    .metric-title {
      font-size: 16px;
      font-weight: 600;
      color: #374151;
      margin-bottom: 14px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .metric-value {
      font-size: 28px;
      font-weight: bold;
      color: #1E3A8A;
      margin-bottom: 8px;
    }
    
    .metric-detail {
      font-size: 14px;
      color: #64748b;
      margin: 8px 0;
      line-height: 1.4;
    }
    
    .evm-section {
      background: linear-gradient(to bottom, #f8fafc 0%, #f1f5f9 100%);
      padding: 30px;
      border-radius: 8px;
      border: 2px solid #94A3B8;
      margin: 30px 0;
      box-shadow: 0 4px 12px rgba(36, 71, 127, 0.1);
    }
    
    .evm-title {
      font-size: 22px;
      font-weight: bold;
      color: #1E3A8A;
      margin-bottom: 20px;
      text-align: center;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    
    .evm-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
    }
    
    .evm-metric {
      text-align: center;
      padding: 18px;
      background: white;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      border-left: 3px solid #005eb8;
    }
    
    .evm-label {
      font-size: 11px;
      color: #475569;
      font-weight: bold;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .evm-value {
      font-size: 20px;
      font-weight: bold;
      color: #1E3A8A;
    }
    
    .table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 15px;
      font-size: 13px;
    }
    
    .table th {
      background: linear-gradient(to bottom, #1E3A8A, #24477f);
      border: 1px solid #1E3A8A;
      padding: 14px 10px;
      text-align: left;
      font-weight: bold;
      color: white;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .table td {
      border: 1px solid #cbd5e1;
      padding: 12px 10px;
      vertical-align: top;
      color: #334155;
    }
    
    .table tbody tr:nth-child(even) {
      background-color: #f8fafc;
    }
    
    .table tbody tr:hover {
      background-color: #f1f5f9;
    }
    
    .status-complete {
      color: white;
      font-weight: bold;
      background: #059669;
      padding: 5px 10px;
      border-radius: 4px;
      font-size: 11px;
      border: 1px solid #047857;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    
    .status-active {
      color: white;
      font-weight: bold;
      background: #005eb8;
      padding: 5px 10px;
      border-radius: 4px;
      font-size: 11px;
      border: 1px solid #1d4ed8;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    
    .status-at-risk {
      color: white;
      font-weight: bold;
      background: #dc2626;
      padding: 5px 10px;
      border-radius: 4px;
      font-size: 11px;
      border: 1px solid #b91c1c;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    
    .status-scheduled {
      color: #374151;
      font-weight: bold;
      background: #f1f5f9;
      padding: 5px 10px;
      border-radius: 4px;
      font-size: 11px;
      border: 1px solid #94A3B8;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    
    .progress-bar {
      width: 100%;
      height: 10px;
      background: #e2e8f0;
      border-radius: 5px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
    }
    
    .progress-fill {
      height: 100%;
      background: linear-gradient(to right, #005eb8, #24477f);
      transition: width 0.3s ease;
      box-shadow: inset 0 1px 2px rgba(0,0,0,0.1);
    }
    
    .risk-high { color: #dc2626; font-weight: bold; }
    .risk-medium { color: #d97706; font-weight: bold; }
    .risk-low { color: #059669; font-weight: bold; }
    
    .variance-positive { color: #059669; font-weight: bold; }
    .variance-negative { color: #dc2626; font-weight: bold; }
    
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      font-size: 12px;
      color: #6b7280;
      text-align: center;
    }
    
    .recommendations {
      background: linear-gradient(to bottom, #fef3c7, #fde68a);
      border: 2px solid #B45309;
      border-radius: 8px;
      padding: 24px;
      margin: 25px 0;
      box-shadow: 0 3px 8px rgba(180, 83, 9, 0.15);
    }
    
    .recommendation-title {
      color: #92400e;
      font-weight: bold;
      margin-bottom: 15px;
      font-size: 18px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    
    .recommendation-list {
      margin: 0;
      padding-left: 20px;
    }
    
    .recommendation-list li {
      margin-bottom: 12px;
      color: #78350f;
      font-weight: 500;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="page-header">
    <div class="logo-section">
      <div class="logo">PROJECT ROJAS</div>
      <div>
        <h1 class="project-title">${project.name}</h1>
        <p class="report-subtitle">${reportType.charAt(0).toUpperCase() + reportType.slice(1)} Report</p>
      </div>
    </div>
    
    <div class="export-info">
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px;">
        <div>
          <strong>Export Date:</strong> ${exportDate}<br>
          <strong>Export Time:</strong> ${exportTime}<br>
          <strong>Report Type:</strong> ${reportType.charAt(0).toUpperCase() + reportType.slice(1)}
        </div>
        <div>
          <strong>Project Location:</strong> ${project.location || 'Not specified'}<br>
          <strong>Project Duration:</strong> ${totalDays} days<br>
          <strong>Time Elapsed:</strong> ${Math.min(progressDays, totalDays)} days (${Math.min(timeProgress, 100).toFixed(1)}%)
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <h2 class="section-title">Executive Dashboard</h2>
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-title">Budget Performance</div>
        <div class="metric-value">$${totalBudget.toLocaleString()}</div>
        <div class="metric-detail">Total Project Budget</div>
        <div class="metric-detail">Spent: $${totalActual.toLocaleString()} (${budgetUtilization.toFixed(1)}%)</div>
        <div class="metric-detail">Remaining: $${budgetRemaining.toLocaleString()}</div>
      </div>
      
      <div class="metric-card">
        <div class="metric-title">Schedule Performance</div>
        <div class="metric-value">${overallProgress.toFixed(1)}%</div>
        <div class="metric-detail">Overall Progress</div>
        <div class="metric-detail">Completed: ${completedTasks}/${tasks.length} tasks</div>
        <div class="metric-detail">Time Progress: ${Math.min(timeProgress, 100).toFixed(1)}%</div>
      </div>
      
      <div class="metric-card">
        <div class="metric-title">Risk Assessment</div>
        <div class="metric-value risk-${atRiskTasks > 2 ? 'high' : atRiskTasks > 0 ? 'medium' : 'low'}">${atRiskTasks > 2 ? 'HIGH' : atRiskTasks > 0 ? 'MEDIUM' : 'LOW'}</div>
        <div class="metric-detail">At-Risk Tasks: ${atRiskTasks}</div>
        <div class="metric-detail">Active Tasks: ${activeTasks}</div>
        <div class="metric-detail">Scheduled Tasks: ${scheduledTasks}</div>
      </div>
      
      <div class="metric-card">
        <div class="metric-title">Project Timeline</div>
        <div class="metric-value">${totalDays} days</div>
        <div class="metric-detail">Start: ${startDate.toLocaleDateString()}</div>
        <div class="metric-detail">End: ${endDate.toLocaleDateString()}</div>
        <div class="metric-detail">Days Elapsed: ${Math.min(progressDays, totalDays)} / ${totalDays}</div>
      </div>
    </div>
  </div>

  <div class="evm-section">
    <div class="evm-title">Earned Value Management Analysis</div>
    <div class="evm-metrics">
      <div class="evm-metric">
        <div class="evm-label">PLANNED VALUE (PV)</div>
        <div class="evm-value">$${plannedValue.toLocaleString()}</div>
      </div>
      <div class="evm-metric">
        <div class="evm-label">EARNED VALUE (EV)</div>
        <div class="evm-value">$${earnedValue.toLocaleString()}</div>
      </div>
      <div class="evm-metric">
        <div class="evm-label">ACTUAL COST (AC)</div>
        <div class="evm-value">$${actualCost.toLocaleString()}</div>
      </div>
      <div class="evm-metric">
        <div class="evm-label">SCHEDULE VARIANCE</div>
        <div class="evm-value variance-${scheduleVariance >= 0 ? 'positive' : 'negative'}">$${scheduleVariance.toLocaleString()}</div>
      </div>
      <div class="evm-metric">
        <div class="evm-label">COST VARIANCE</div>
        <div class="evm-value variance-${costVariance >= 0 ? 'positive' : 'negative'}">$${costVariance.toLocaleString()}</div>
      </div>
      <div class="evm-metric">
        <div class="evm-label">SCHEDULE PERF. INDEX</div>
        <div class="evm-value">${spi.toFixed(3)}</div>
      </div>
      <div class="evm-metric">
        <div class="evm-label">COST PERF. INDEX</div>
        <div class="evm-value">${cpi.toFixed(3)}</div>
      </div>
    </div>
  </div>

  <div class="section">
    <h2 class="section-title">Detailed Task Analysis</h2>
    <table class="table">
      <thead>
        <tr>
          <th style="width: 25%;">Task Name</th>
          <th style="width: 12%;">Status</th>
          <th style="width: 8%;">Progress</th>
          <th style="width: 12%;">Start Date</th>
          <th style="width: 12%;">End Date</th>
          <th style="width: 12%;">Est. Cost</th>
          <th style="width: 12%;">Actual Cost</th>
          <th style="width: 7%;">Variance</th>
        </tr>
      </thead>
      <tbody>
        ${tasks.map(task => {
          const estimatedCost = parseFloat(task.estimatedCost || '0');
          const actualCost = parseFloat(task.actualCost || '0');
          const variance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost * 100).toFixed(1) : '0';
          const taskRisk = this.calculateTaskRisk(task);
          
          return `
            <tr>
              <td>
                <strong>${task.name}</strong>
                <div style="font-size: 11px; color: #6b7280; margin-top: 4px;">
                  ${task.description || 'No description available'}
                </div>
              </td>
              <td><span class="status-${task.status}">${task.status.toUpperCase()}</span></td>
              <td>
                <div style="margin-bottom: 4px;">${task.progressPercent}%</div>
                <div class="progress-bar">
                  <div class="progress-fill" style="width: ${task.progressPercent}%;"></div>
                </div>
              </td>
              <td>${new Date(task.startDate).toLocaleDateString()}</td>
              <td>${new Date(task.endDate).toLocaleDateString()}</td>
              <td>$${estimatedCost.toLocaleString()}</td>
              <td>$${actualCost.toLocaleString()}</td>
              <td class="variance-${parseFloat(variance) >= 0 ? 'negative' : 'positive'}">${variance}%</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
  </div>

  ${atRiskTasks > 0 || spi < 0.9 || cpi < 0.9 ? `
  <div class="recommendations">
    <div class="recommendation-title">Strategic Recommendations</div>
    <ul class="recommendation-list">
      ${atRiskTasks > 0 ? `<li><strong>Risk Mitigation:</strong> ${atRiskTasks} task${atRiskTasks > 1 ? 's are' : ' is'} at risk. Consider resource reallocation or timeline adjustments.</li>` : ''}
      ${spi < 0.9 ? `<li><strong>Schedule Recovery:</strong> SPI of ${spi.toFixed(3)} indicates schedule delays. Implement fast-tracking or crashing techniques.</li>` : ''}
      ${cpi < 0.9 ? `<li><strong>Cost Control:</strong> CPI of ${cpi.toFixed(3)} shows cost overruns. Review budget allocations and spending patterns.</li>` : ''}
      ${budgetUtilization > 80 ? `<li><strong>Budget Alert:</strong> ${budgetUtilization.toFixed(1)}% of budget utilized. Monitor remaining costs closely.</li>` : ''}
      ${overallProgress < timeProgress - 10 ? `<li><strong>Performance Gap:</strong> Work completion (${overallProgress.toFixed(1)}%) is behind time progress (${timeProgress.toFixed(1)}%).</li>` : ''}
    </ul>
  </div>
  ` : ''}

  <div class="footer">
    <p><strong>Project Rojas</strong> - Advanced Construction Project Management Platform</p>
    <p>Report generated on ${exportDate} at ${exportTime} | Confidential & Proprietary</p>
    <p>This report contains ${tasks.length} tasks with ${completedTasks} completed, ${activeTasks} active, ${atRiskTasks} at-risk, and ${scheduledTasks} scheduled.</p>
  </div>
</body>
</html>`;
  }
  
  // Calculate task risk level for reporting
  private calculateTaskRisk(task: Task): 'low' | 'medium' | 'high' | 'critical' {
    const progress = task.progressPercent || 0;
    const estimatedCost = parseFloat(task.estimatedCost || '0');
    const actualCost = parseFloat(task.actualCost || '0');
    const costVariance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost * 100) : 0;
    
    if (costVariance > 30 || (task.status === 'at-risk' && progress < 50)) return 'critical';
    if (costVariance > 20 || task.status === 'at-risk') return 'high';
    if (costVariance > 15 || progress < 80) return 'medium';
    return 'low';
  }
  
  // Download file helper
  downloadFile(content: string, filename: string, mimeType: string = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }
  
  // Main export function
  async exportReport(data: ReportData, options: ExportOptions): Promise<void> {
    const { format, reportType } = options;
    const timestamp = new Date().toISOString().split('T')[0];
    const filename = `${data.project.name}_${reportType}_report_${timestamp}`;
    
    try {
      switch (format) {
        case 'csv':
          const csvContent = await this.generateCSV(data);
          this.downloadFile(csvContent, `${filename}.csv`, 'text/csv');
          break;
          
        case 'json':
          const jsonContent = await this.generateJSON(data);
          this.downloadFile(jsonContent, `${filename}.json`, 'application/json');
          break;
          
        case 'pdf':
          const htmlContent = await this.generatePDFContent(data);
          // For now, open in new window for printing to PDF
          const printWindow = window.open('', '_blank');
          if (printWindow) {
            printWindow.document.write(htmlContent);
            printWindow.document.close();
            setTimeout(() => printWindow.print(), 500);
          }
          break;
          
        default:
          throw new Error(`Unsupported format: ${format}`);
      }
    } catch (error) {
      console.error('Export failed:', error);
      throw error;
    }
  }
}

export const exportService = new ExportService();