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
      margin: 0.75in;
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
      padding: 15px;
      color: #333333;
      line-height: 1.4;
      background: #ffffff;
    }
    
    .page-header {
      background: white;
      color: #333333;
      padding: 20px;
      margin: -15px -15px 20px -15px;
      text-align: center;
      position: relative;
      border-bottom: 1px solid #e5e5e5;
    }
    
    .logo-section {
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 20px;
    }
    
    .logo {
      background: #f8f9fa;
      color: #333333;
      padding: 8px 16px;
      border-radius: 2px;
      font-size: 20px;
      font-weight: bold;
      margin-right: 15px;
      border: 1px solid #e5e5e5;
      letter-spacing: 0.3px;
    }
    
    .export-info {
      background: white;
      padding: 12px;
      border-radius: 2px;
      margin-top: 15px;
      text-align: left;
      border: 1px solid #e5e5e5;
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
      margin-bottom: 25px;
      page-break-inside: avoid;
    }
    
    .section-title {
      font-size: 18px;
      font-weight: bold;
      color: #1e3a8a;
      margin-bottom: 15px;
      padding-bottom: 8px;
      border-bottom: 2px solid #1e3a8a;
    }
    
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 15px;
      margin-bottom: 25px;
    }
    
    .metric-card {
      border: 1px solid #e5e5e5;
      padding: 16px;
      border-radius: 2px;
      background: white;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    }
    
    .metric-title {
      font-size: 14px;
      font-weight: 600;
      color: #666666;
      margin-bottom: 10px;
    }
    
    .metric-value {
      font-size: 24px;
      font-weight: bold;
      color: #1e3a8a;
      margin-bottom: 6px;
    }
    
    .metric-detail {
      font-size: 12px;
      color: #777777;
      margin: 6px 0;
      line-height: 1.3;
    }
    
    .evm-section {
      background: #fafafa;
      padding: 20px;
      border-radius: 2px;
      border: 1px solid #e5e5e5;
      margin: 20px 0;
    }
    
    .evm-title {
      font-size: 18px;
      font-weight: bold;
      color: #333333;
      margin-bottom: 15px;
      text-align: center;
    }
    
    .evm-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
    }
    
    .evm-metric {
      text-align: center;
      padding: 12px;
      background: white;
      border-radius: 2px;
      border: 1px solid #e5e5e5;
    }
    
    .evm-label {
      font-size: 10px;
      color: #666666;
      font-weight: bold;
      margin-bottom: 6px;
    }
    
    .evm-value {
      font-size: 18px;
      font-weight: bold;
      color: #1e3a8a;
    }
    
    .table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
      font-size: 11px;
    }
    
    .table th {
      background: #f8f9fa;
      border: 1px solid #e5e5e5;
      padding: 10px 8px;
      text-align: left;
      font-weight: bold;
      color: #333333;
      font-size: 10px;
    }
    
    .table td {
      border: 1px solid #e5e5e5;
      padding: 8px 8px;
      vertical-align: top;
      color: #333333;
    }
    
    .table tbody tr:nth-child(even) {
      background-color: #fafafa;
    }
    
    .status-complete {
      color: #333333;
      font-weight: bold;
      background: #f8f9fa;
      padding: 5px 10px;
      border-radius: 2px;
      font-size: 11px;
      border: 1px solid #e5e5e5;
    }
    
    .status-active {
      color: #333333;
      font-weight: bold;
      background: #f8f9fa;
      padding: 5px 10px;
      border-radius: 2px;
      font-size: 11px;
      border: 1px solid #cccccc;
    }
    
    .status-at-risk {
      color: #333333;
      font-weight: bold;
      background: #f8f9fa;
      padding: 5px 10px;
      border-radius: 2px;
      font-size: 11px;
      border: 1px solid #999999;
    }
    
    .status-scheduled {
      color: #666666;
      font-weight: normal;
      background: white;
      padding: 5px 10px;
      border-radius: 2px;
      font-size: 11px;
      border: 1px solid #e5e5e5;
    }
    
    .progress-bar {
      width: 100%;
      height: 8px;
      background: #e5e5e5;
      border-radius: 1px;
      overflow: hidden;
    }
    
    .progress-fill {
      height: 100%;
      background: #1e3a8a;
      transition: width 0.3s ease;
    }
    
    .risk-high { color: #333333; font-weight: bold; }
    .risk-medium { color: #666666; font-weight: bold; }
    .risk-low { color: #999999; font-weight: bold; }
    
    .variance-positive { color: #333333; font-weight: bold; }
    .variance-negative { color: #333333; font-weight: bold; }
    
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      font-size: 12px;
      color: #6b7280;
      text-align: center;
    }
    
    .recommendations {
      background: #fafafa;
      border: 1px solid #e5e5e5;
      border-radius: 2px;
      padding: 16px;
      margin: 20px 0;
    }
    
    .recommendation-title {
      color: #333333;
      font-weight: bold;
      margin-bottom: 12px;
      font-size: 16px;
    }
    
    .recommendation-list {
      margin: 0;
      padding-left: 15px;
    }
    
    .recommendation-list li {
      margin-bottom: 8px;
      color: #666666;
      font-weight: normal;
      line-height: 1.4;
      font-size: 12px;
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