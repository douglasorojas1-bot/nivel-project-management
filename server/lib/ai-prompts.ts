// This file builds all prompts used in the application.

export function createDashboardValidationPrompt(enrichedData: any): string {
  return `
You are a senior project management consultant analyzing a construction project dashboard for data integrity and visual consistency. Please provide a comprehensive analysis based on the provided data.

PROJECT OVERVIEW:
- Project: ${enrichedData.project.name}
- Budget: $${enrichedData.project.budget?.toLocaleString()}
- Duration: ${enrichedData.project.startDate} to ${enrichedData.project.endDate}
- Current Page: ${enrichedData.currentPage}

FINANCIAL METRICS:
- PV (Planned Value): $${enrichedData.earnedValueMetrics?.pv?.toFixed(2) || '0.00'}
- EV (Earned Value): $${enrichedData.earnedValueMetrics?.ev?.toFixed(2) || '0.00'}
- AC (Actual Cost): $${enrichedData.earnedValueMetrics?.ac?.toFixed(2) || '0.00'}
- SPI (Schedule Performance): ${enrichedData.earnedValueMetrics?.spi?.toFixed(3) || '1.000'}
- CPI (Cost Performance): ${enrichedData.earnedValueMetrics?.cpi?.toFixed(3) || '1.000'}

HEALTH METRICS:
- Percent Complete: ${enrichedData.healthMetrics?.percentComplete?.toFixed(1) || '0.0'}%
- Budget Utilization: ${enrichedData.healthMetrics?.budgetUtilization?.toFixed(1) || '0.0'}%
- Schedule Variance: $${enrichedData.healthMetrics?.scheduleVariance?.toFixed(2) || '0.00'}
- Cost Variance: $${enrichedData.healthMetrics?.costVariance?.toFixed(2) || '0.00'}

SCHEDULE METRICS:
- Critical Path Tasks: ${enrichedData.scheduleMetrics?.criticalPathTasks || '0'}
- Total Float: ${enrichedData.scheduleMetrics?.totalFloat || '0'} days
- Resource Efficiency: ${enrichedData.scheduleMetrics?.resourceEfficiency?.toFixed(1) || '0.0'}%

TASK BREAKDOWN:
${enrichedData.tasks?.map(task => 
  `- ${task.name}: ${task.progress}% complete, $${task.estimatedCost || 0} estimated, $${task.actualCost || 0} actual`
).join('\n') || 'No tasks available'}

Please analyze this data and provide insights on:

1. **Financial Health Assessment**: Are the earned value metrics indicating healthy project performance? Any red flags?

2. **Schedule Performance**: Based on the SPI and schedule variance, is the project on track? What are the implications?

3. **Cost Management**: How is the project performing against budget? Are there cost control issues?

4. **Data Consistency**: Do the metrics appear consistent and mathematically sound across different measurements?

5. **Risk Assessment**: What are the key risks indicated by these metrics?

6. **Recommendations**: What actions should project management take based on this analysis?

Focus on providing actionable insights that would be valuable to project executives and technical teams. Be specific about any concerns and provide concrete recommendations.
`;
}

export function createVisualConsistencyPrompt(projectData: any): string {
  return `
As a UX/UI expert and data visualization specialist, analyze this project dashboard for visual consistency and data presentation quality.

CURRENT CONTEXT:
- Page: ${projectData.currentPage}
- Project: ${projectData.project.name}
- Total Tasks: ${projectData.tasks.length}
- Validation Results: ${projectData.validationResults.length} tests run

VALIDATION TEST OUTCOMES:
${projectData.validationResults.map(result => 
  `${result.component}: ${result.test} - ${result.passed ? 'PASS' : 'FAIL'}`
).join('\n')}

CHART DATA ANALYSIS:
- Cash Flow Chart: Should display ${Math.ceil((new Date(projectData.project.endDate).getTime() - new Date(projectData.project.startDate).getTime()) / (1000 * 60 * 60 * 24 * 30))} months of data
- Gantt Chart: Should display ${projectData.tasks.length} tasks with progress visualization
- Network Diagram: Should show task dependencies and critical path

Please provide analysis on:

1. **Data Visualization Quality**: Are charts accurately representing the underlying data?

2. **Visual Hierarchy**: Is important information properly emphasized?

3. **Cross-Page Consistency**: Are visual elements consistent across Dashboard, Reports, Schedule, and Projects pages?

4. **Color Coding**: Is the color scheme consistent and meaningful across all visualizations?

5. **Layout Consistency**: Are spacing, fonts, and component layouts consistent?

6. **Executive Dashboard Standards**: Does the presentation meet professional standards for executive reporting?

7. **Accessibility**: Are colors, contrasts, and layouts accessible to all users?

Provide specific recommendations for improving the visual consistency and data presentation quality.
`;
}

export function createGeneralQuestionPrompt(projectData: any, userQuestion: string): string {
  console.log('🔍 Prompt Debug:', { 
    hasEVM: !!projectData.earnedValueMetrics,
    evmKeys: projectData.earnedValueMetrics ? Object.keys(projectData.earnedValueMetrics) : []
  });
  const systemPrompt = `You are a construction project management AI assistant. You help analyze project data, budgets, schedules, and earned value metrics to provide insights and recommendations.

You will receive project data and answer questions about:
- Project health and performance
- Budget analysis and cost overruns
- Schedule performance and delays
- Earned value metrics (PV, EV, AC, SPI, CPI)
- Risk assessment and recommendations
- Task status and progress

Provide actionable insights and recommendations specific to construction and real estate projects. Be concise but thorough in your analysis.`;

  const projectSummary = `
Project: ${projectData.project.name}
Location: ${projectData.project.location}
Budget: $${projectData.project.totalBudget}
Timeline: ${projectData.project.startDate} to ${projectData.project.endDate}

Tasks:
${projectData.tasks.map((task: any) => 
  `- ${task.name}: ${task.progressPercent}% complete, $${task.actualCost}/$${task.estimatedCost}, Status: ${task.status}`
).join('\n')}

Earned Value Metrics:
- Planned Value (PV): $${projectData.earnedValueMetrics?.plannedValue || 0}
- Earned Value (EV): $${projectData.earnedValueMetrics?.earnedValue || projectData.earnedValueMetrics?.ev || 0}
- Actual Cost (AC): $${projectData.earnedValueMetrics?.actualCost || projectData.earnedValueMetrics?.ac || 0}
- Schedule Performance Index (SPI): ${projectData.earnedValueMetrics?.schedulePerformanceIndex || projectData.earnedValueMetrics?.spi || 1.0}
- Cost Performance Index (CPI): ${projectData.earnedValueMetrics?.costPerformanceIndex || projectData.earnedValueMetrics?.cpi || 1.0}
- Schedule Variance: $${projectData.earnedValueMetrics?.scheduleVariance || projectData.earnedValueMetrics?.sv || 0}
- Cost Variance: $${projectData.earnedValueMetrics?.costVariance || projectData.earnedValueMetrics?.cv || 0}
`;

  return `${systemPrompt}\n\n${projectSummary}\n\nQuestion: ${userQuestion}`;
}

export function createCompleteApplicationPrompt(comprehensiveData: any): string {
  return `
You are a senior project management consultant and software quality assurance expert analyzing a comprehensive construction project management application. Please provide a detailed analysis covering ALL aspects of the application.

# PROJECT OVERVIEW
- Project: ${comprehensiveData.dashboardData?.project?.name || 'Unknown'}
- Budget: $${comprehensiveData.dashboardData?.project?.totalBudget?.toLocaleString() || 'N/A'}
- Timeline: ${comprehensiveData.dashboardData?.project?.startDate} to ${comprehensiveData.dashboardData?.project?.endDate}
- Current Page: ${comprehensiveData.currentPage}
- Analysis Timestamp: ${comprehensiveData.timestamp}

# DASHBOARD TAB ANALYSIS
## Financial Health Metrics:
- PV (Planned Value): $${comprehensiveData.dashboardData?.earnedValueMetrics?.plannedValue?.toFixed(2) || '0.00'}
- EV (Earned Value): $${comprehensiveData.dashboardData?.earnedValueMetrics?.earnedValue?.toFixed(2) || '0.00'}
- AC (Actual Cost): $${comprehensiveData.dashboardData?.earnedValueMetrics?.actualCost?.toFixed(2) || '0.00'}
- SPI (Schedule Performance): ${comprehensiveData.dashboardData?.earnedValueMetrics?.schedulePerformanceIndex?.toFixed(3) || '1.000'}
- CPI (Cost Performance): ${comprehensiveData.dashboardData?.earnedValueMetrics?.costPerformanceIndex?.toFixed(3) || '1.000'}

## Health Card Analysis:
- Percent Complete: ${comprehensiveData.dashboardData?.healthMetrics?.percentComplete?.toFixed(1) || '0.0'}%
- Budget Utilization: ${comprehensiveData.dashboardData?.healthMetrics?.budgetUtilization?.toFixed(1) || '0.0'}%
- Schedule Variance: $${comprehensiveData.dashboardData?.healthMetrics?.scheduleVariance?.toFixed(2) || '0.00'}
- Cost Variance: $${comprehensiveData.dashboardData?.healthMetrics?.costVariance?.toFixed(2) || '0.00'}

# PROJECTS TAB ANALYSIS
- Total Projects: ${comprehensiveData.projectsData?.projectCount || 0}
- Current Project: ${comprehensiveData.projectsData?.currentProject?.name || 'Unknown'}
- Multi-Project Support: ${comprehensiveData.projectsData?.projectCount > 1 ? 'Available' : 'Single Project'}

# SCHEDULE TAB ANALYSIS
## Critical Path Analysis:
- Critical Path Tasks: ${comprehensiveData.scheduleData?.criticalPath?.length || 0}
- Total Float: ${comprehensiveData.scheduleData?.totalFloat || 0} days
- Resource Efficiency: ${comprehensiveData.scheduleData?.resourceEfficiency?.toFixed(1) || '0.0'}%

## Task Completion Pattern Analysis:
- Low Value Tasks: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.lowValueTasks || 0}
- High Value Tasks: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.highValueTasks || 0}
- Low Value Completion: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.lowValueCompletion?.toFixed(1) || '0.0'}%
- High Value Completion: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.highValueCompletion?.toFixed(1) || '0.0'}%
- Value Completion Bias: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.valueCompletionBias?.toFixed(1) || '0.0'}%
- Chronological Completion Bias: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.chronologicalCompletionBias?.toFixed(1) || '0.0'}%
- Front-Loading Risk: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.frontLoadingRisk || 'LOW'}
- Pattern Warning: ${comprehensiveData.scheduleData?.taskCompletionAnalysis?.completionPatternWarning || 'No warning'}

## Individual Task Analysis:
${comprehensiveData.taskDetails?.map(task => 
  `- ${task.name}: ${task.progressPercent}% complete, Risk: ${task.riskLevel}, SV: ${task.scheduleVariance?.toFixed(1) || '0.0'}%, CV: $${task.costVariance?.toFixed(2) || '0.00'}`
).join('\n') || 'No individual task analysis available'}

# REPORTS TAB ANALYSIS
## Cash Flow Analysis:
- Total Months: ${comprehensiveData.reportsData?.cashFlowData?.totalMonths || 0}
- Planned Spending: $${comprehensiveData.reportsData?.cashFlowData?.plannedSpending?.toLocaleString() || '0'}
- Actual Spending: $${comprehensiveData.reportsData?.cashFlowData?.actualSpending?.toLocaleString() || '0'}
- Projected Total: $${comprehensiveData.reportsData?.cashFlowData?.projectedTotal?.toLocaleString() || '0'}

## Monthly Metrics:
- Months Elapsed: ${comprehensiveData.reportsData?.monthlyMetrics?.monthsElapsed || 0}
- Average Monthly Spend: $${comprehensiveData.reportsData?.monthlyMetrics?.averageMonthlySpend?.toLocaleString() || '0'}
- Tasks Completed This Month: ${comprehensiveData.reportsData?.monthlyMetrics?.tasksCompletedThisMonth || 0}
- Tasks Active This Month: ${comprehensiveData.reportsData?.monthlyMetrics?.tasksActiveThisMonth || 0}

# CROSS-TAB SYNCHRONIZATION ANALYSIS
## Data Consistency Checks:
- Task Count Consistency: ${comprehensiveData.consistencyChecks?.taskCountConsistency ? 'PASS' : 'FAIL'}
- Budget Consistency: ${comprehensiveData.consistencyChecks?.budgetConsistency ? 'PASS' : 'FAIL'}
- Date Consistency: ${comprehensiveData.consistencyChecks?.dateConsistency ? 'PASS' : 'FAIL'}
- Progress Consistency: ${comprehensiveData.consistencyChecks?.progressConsistency ? 'PASS' : 'FAIL'}

# COMPONENT INTERACTION ANALYSIS
## Interactive Elements Testing:
- Health Cards Clickable: ${comprehensiveData.componentTests?.healthCardsClickable ? 'PASS' : 'FAIL'}
- Gantt Chart Interactive: ${comprehensiveData.componentTests?.ganttChartInteractive ? 'PASS' : 'FAIL'}
- Dialogs Responsive: ${comprehensiveData.componentTests?.dialogsResponsive ? 'PASS' : 'FAIL'}
- Navigation Working: ${comprehensiveData.componentTests?.navigationWorking ? 'PASS' : 'FAIL'}

# COMPREHENSIVE ANALYSIS REQUIRED:

Please provide a detailed analysis covering:

## 1. **Multi-Tab Functionality Assessment**
- Analyze data consistency across Dashboard, Projects, Schedule, and Reports tabs
- Identify any discrepancies in task counts, budget figures, or timeline data
- Evaluate navigation and cross-tab synchronization

## 2. **Individual Task Deep-Dive Analysis**
- Assess each task's risk level, schedule variance, and cost variance
- Identify high-risk tasks requiring immediate attention
- Evaluate task dependencies and critical path accuracy

## 3. **Card-by-Card Functionality Review**
- Validate each dashboard card's data accuracy and interactive behavior
- Check health card calculations and trend indicators
- Assess earned value metric presentations

## 4. **Cross-Component Synchronization Validation**
- Verify data consistency between different views (cards, charts, tables)
- Check real-time updates across all components
- Validate calculation accuracy across different interfaces

## 5. **Component Interaction Assessment**
- Test button functionality, dialog responsiveness, and drawer interactions
- Evaluate user experience across different interaction patterns
- Identify any broken or non-functional elements

## 6. **Task Completion Pattern Analysis**
- Analyze task completion bias between low-value and high-value tasks
- Assess whether easy tasks are being prioritized over critical work
- Evaluate chronological completion patterns and front-loading risks
- Identify strategic implications of completion patterns for project success

## 7. **Executive Decision-Making Support**
- Assess the application's effectiveness for executive decision-making
- Evaluate risk communication and actionable insights
- Provide recommendations for improved project management

## 8. **Technical Quality Assessment**
- Evaluate data integrity and calculation accuracy
- Assess professional presentation and visual consistency
- Identify areas for improvement or optimization

Focus on providing actionable insights that would be valuable to both project executives and technical teams. Be specific about any concerns and provide concrete recommendations for improvement.
`;
}