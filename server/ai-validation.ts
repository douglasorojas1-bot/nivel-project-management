import Anthropic from '@anthropic-ai/sdk';

/*
The newest Anthropic model is "claude-sonnet-4-20250514", not "claude-3-7-sonnet-20250219", "claude-3-5-sonnet-20241022" nor "claude-3-sonnet-20240229". 
If the user doesn't specify a model, always prefer using "claude-sonnet-4-20250514" as it is the latest model.
*/
const DEFAULT_MODEL_STR = "claude-sonnet-4-20250514";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface ProjectAnalysisData {
  project: any;
  tasks: any[];
  currentPage: string;
  earnedValueMetrics: any;
  healthMetrics: any;
  scheduleMetrics: any;
  validationResults: any[];
  timestamp: string;
}

export async function analyzeProjectData(
  enrichedData: any
): Promise<string> {
  console.log('🔍 Debug: AI Analysis Data Structure:', JSON.stringify(enrichedData, null, 2));
  
  // Build dynamic prompt with actual project data
  const analysisPrompt = `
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

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 2000,
      messages: [
        { role: 'user', content: analysisPrompt }
      ]
    });

    return response.content[0].text;
  } catch (error) {
    console.error('Claude AI Analysis Error:', error);
    return `AI Analysis Error: ${error.message}. Please check your API configuration and try again.`;
  }
}

export async function analyzeVisualConsistency(
  projectData: ProjectAnalysisData
): Promise<string> {
  const visualAnalysisPrompt = `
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

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 1500,
      messages: [
        { role: 'user', content: visualAnalysisPrompt }
      ]
    });

    return response.content[0].text;
  } catch (error) {
    console.error('Claude Visual Analysis Error:', error);
    return `Visual Analysis Error: ${error.message}. Please check your API configuration and try again.`;
  }
}