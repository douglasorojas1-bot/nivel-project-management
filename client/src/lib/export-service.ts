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
  
  // Generate executive PDF-ready HTML content
  async generatePDFContent(data: ReportData): Promise<string> {
    const { project, tasks, earnedValueMetrics } = data;
    
    const overallProgress = tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'complete').length;
    const atRiskTasks = tasks.filter(t => t.status === 'at-risk').length;
    
    return `
<!DOCTYPE html>
<html>
<head>
  <title>Project Report - ${project.name}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; }
    .header { border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 20px; }
    .section { margin-bottom: 25px; }
    .metrics { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; }
    .metric-card { border: 1px solid #e5e7eb; padding: 15px; border-radius: 5px; }
    .table { width: 100%; border-collapse: collapse; }
    .table th, .table td { border: 1px solid #e5e7eb; padding: 8px; text-align: left; }
    .table th { background-color: #f9fafb; }
    .status-complete { color: #059669; font-weight: bold; }
    .status-active { color: #2563eb; font-weight: bold; }
    .status-at-risk { color: #dc2626; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Project Report: ${project.name}</h1>
    <p>Generated: ${new Date().toLocaleDateString()} | Location: ${project.location || 'N/A'}</p>
  </div>
  
  <div class="section">
    <h2>Executive Summary</h2>
    <div class="metrics">
      <div class="metric-card">
        <h3>Budget Performance</h3>
        <p>Total Budget: $${parseFloat(project.totalBudget || '0').toLocaleString()}</p>
        <p>Actual Cost: $${(earnedValueMetrics?.actualCost || 0).toLocaleString()}</p>
        <p>CPI: ${(earnedValueMetrics?.cpi || 0).toFixed(2)}</p>
      </div>
      <div class="metric-card">
        <h3>Schedule Performance</h3>
        <p>Overall Progress: ${overallProgress.toFixed(1)}%</p>
        <p>Completed Tasks: ${completedTasks}/${tasks.length}</p>
        <p>SPI: ${(earnedValueMetrics?.spi || 0).toFixed(2)}</p>
      </div>
      <div class="metric-card">
        <h3>Risk Assessment</h3>
        <p>At-Risk Tasks: ${atRiskTasks}</p>
        <p>Risk Level: ${atRiskTasks > 2 ? 'High' : atRiskTasks > 0 ? 'Medium' : 'Low'}</p>
      </div>
      <div class="metric-card">
        <h3>Timeline</h3>
        <p>Start: ${new Date(project.startDate).toLocaleDateString()}</p>
        <p>End: ${new Date(project.endDate).toLocaleDateString()}</p>
      </div>
    </div>
  </div>
  
  <div class="section">
    <h2>Task Details</h2>
    <table class="table">
      <thead>
        <tr>
          <th>Task Name</th>
          <th>Status</th>
          <th>Progress</th>
          <th>Estimated Cost</th>
          <th>Actual Cost</th>
          <th>Variance</th>
        </tr>
      </thead>
      <tbody>
        ${tasks.map(task => {
          const estimatedCost = parseFloat(task.estimatedCost || '0');
          const actualCost = parseFloat(task.actualCost || '0');
          const variance = estimatedCost > 0 ? ((actualCost - estimatedCost) / estimatedCost * 100).toFixed(1) : '0';
          
          return `
            <tr>
              <td>${task.name}</td>
              <td class="status-${task.status}">${task.status}</td>
              <td>${task.progressPercent}%</td>
              <td>$${estimatedCost.toLocaleString()}</td>
              <td>$${actualCost.toLocaleString()}</td>
              <td>${variance}%</td>
            </tr>
          `;
        }).join('')}
      </tbody>
    </table>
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