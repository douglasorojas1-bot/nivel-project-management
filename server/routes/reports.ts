// Enhanced Reporting API Routes
// Lightweight server-side report generation endpoints

import { Request, Response } from 'express';
import { storage } from '../storage';

// Generate comprehensive report data
export async function generateReportData(req: Request, res: Response) {
  try {
    const { projectId } = req.params;
    const { reportType = 'executive', format = 'json' } = req.query;
    
    console.log(`📊 Generating ${reportType} report for project ${projectId} in ${format} format`);
    
    // Get project data
    const project = await storage.getProject(parseInt(projectId));
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    
    // Get tasks data
    const tasks = await storage.getTasksByProject(parseInt(projectId));
    
    // Calculate enhanced metrics
    const reportData = {
      metadata: {
        generatedAt: new Date().toISOString(),
        projectId: parseInt(projectId),
        projectName: project.name,
        reportType,
        format
      },
      
      project: {
        ...project,
        totalBudget: parseFloat(project.totalBudget || '0'),
        duration: {
          start: project.startDate,
          end: project.endDate,
          totalDays: Math.ceil((new Date(project.endDate).getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24))
        }
      },
      
      tasks: tasks.map(task => ({
        ...task,
        estimatedCost: parseFloat(task.estimatedCost || '0'),
        actualCost: parseFloat(task.actualCost || '0'),
        budgetVariance: {
          amount: parseFloat(task.actualCost || '0') - parseFloat(task.estimatedCost || '0'),
          percentage: parseFloat(task.estimatedCost || '0') > 0 
            ? ((parseFloat(task.actualCost || '0') - parseFloat(task.estimatedCost || '0')) / parseFloat(task.estimatedCost || '0') * 100)
            : 0
        },
        duration: {
          planned: Math.ceil((new Date(task.endDate).getTime() - new Date(task.startDate).getTime()) / (1000 * 60 * 60 * 24)),
          elapsed: Math.ceil((new Date().getTime() - new Date(task.startDate).getTime()) / (1000 * 60 * 60 * 24))
        }
      })),
      
      summary: {
        totalTasks: tasks.length,
        completedTasks: tasks.filter(t => t.status === 'complete').length,
        activeTasks: tasks.filter(t => t.status === 'active').length,
        atRiskTasks: tasks.filter(t => t.status === 'at-risk').length,
        scheduledTasks: tasks.filter(t => t.status === 'scheduled').length,
        
        budget: {
          total: parseFloat(project.totalBudget || '0'),
          estimated: tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0),
          actual: tasks.reduce((sum, task) => sum + parseFloat(task.actualCost || '0'), 0),
          variance: tasks.reduce((sum, task) => {
            const estimated = parseFloat(task.estimatedCost || '0');
            const actual = parseFloat(task.actualCost || '0');
            return sum + (actual - estimated);
          }, 0)
        },
        
        progress: {
          overall: tasks.reduce((sum, task) => sum + (task.progressPercent || 0), 0) / tasks.length,
          weighted: tasks.reduce((sum, task) => {
            const cost = parseFloat(task.estimatedCost || '0');
            const progress = task.progressPercent || 0;
            return sum + (cost * progress / 100);
          }, 0) / tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost || '0'), 0) * 100
        },
        
        timeline: {
          startDate: project.startDate,
          endDate: project.endDate,
          currentDate: new Date().toISOString().split('T')[0],
          daysElapsed: Math.ceil((new Date().getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24)),
          daysRemaining: Math.ceil((new Date(project.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
        }
      }
    };
    
    // Log report generation
    console.log(`📈 Report generated successfully:`, {
      tasks: reportData.tasks.length,
      budget: reportData.summary.budget.total,
      progress: reportData.summary.progress.overall.toFixed(1) + '%',
      type: reportType
    });
    
    res.json(reportData);
    
  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({ 
      error: 'Failed to generate report',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

// Get report templates and configurations
export async function getReportTemplates(req: Request, res: Response) {
  try {
    const templates = [
      {
        id: 'executive',
        name: 'Executive Summary',
        description: 'High-level overview for stakeholders',
        fields: ['project_overview', 'budget_summary', 'schedule_status', 'risk_assessment'],
        formats: ['pdf', 'json']
      },
      {
        id: 'detailed',
        name: 'Detailed Analysis',
        description: 'Comprehensive task and cost breakdown',
        fields: ['all_tasks', 'cost_analysis', 'timeline_details', 'variance_analysis'],
        formats: ['csv', 'json', 'pdf']
      },
      {
        id: 'financial',
        name: 'Financial Report',
        description: 'Budget and cost analysis focus',
        fields: ['budget_breakdown', 'cost_variances', 'cash_flow', 'financial_metrics'],
        formats: ['csv', 'pdf']
      },
      {
        id: 'timeline',
        name: 'Timeline Report',
        description: 'Schedule and milestone tracking',
        fields: ['schedule_analysis', 'milestones', 'critical_path', 'dependencies'],
        formats: ['pdf', 'json']
      }
    ];
    
    res.json({ templates });
    
  } catch (error) {
    console.error('Template fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch report templates' });
  }
}