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
- Overall Progress: ${enrichedData.healthMetrics?.overallProgress?.toFixed(1) || '0.0'}%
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
${projectData.tasks.map(task => 
  `- ${task.name}: ${task.progressPercent}% complete, $${task.actualCost}/$${task.estimatedCost}, Status: ${task.status}`
).join('\n')}

Earned Value Metrics:
- Planned Value (PV): $${projectData.earnedValueMetrics.plannedValue}
- Earned Value (EV): $${projectData.earnedValueMetrics.earnedValue}
- Actual Cost (AC): $${projectData.earnedValueMetrics.actualCost}
- Schedule Performance Index (SPI): ${projectData.earnedValueMetrics.schedulePerformanceIndex}
- Cost Performance Index (CPI): ${projectData.earnedValueMetrics.costPerformanceIndex}
- Schedule Variance: $${projectData.earnedValueMetrics.scheduleVariance}
- Cost Variance: $${projectData.earnedValueMetrics.costVariance}
`;

  return `${systemPrompt}\n\n${projectSummary}\n\nQuestion: ${userQuestion}`;
}