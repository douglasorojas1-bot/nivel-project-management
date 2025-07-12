// Centralized AI service functions using the clean architecture
import anthropic, { DEFAULT_MODEL_STR } from './anthropic-client';
import { createDashboardValidationPrompt, createVisualConsistencyPrompt, createGeneralQuestionPrompt, createCompleteApplicationPrompt } from './ai-prompts';

export async function analyzeProjectWithQuestion(projectData: any, question: string, conversationHistory?: any[]): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  // Build conversation messages
  const messages: any[] = [];
  
  // Add conversation history if provided
  if (conversationHistory && conversationHistory.length > 0) {
    conversationHistory.forEach(msg => {
      messages.push({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
      });
    });
  }
  
  // Add current question with project context
  const prompt = createGeneralQuestionPrompt(projectData, question);
  messages.push({ role: 'user', content: prompt });

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 1024,
      messages: messages
    });

    const content = response.content[0];
    if ('text' in content) {
      return content.text;
    }
    throw new Error('Unexpected response format from AI service');
  } catch (error) {
    console.error('Error calling Anthropic API:', error);
    throw new Error('Failed to analyze project data. Please try again.');
  }
}

export async function validateDashboard(enrichedData: any): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompt = createDashboardValidationPrompt(enrichedData);

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    });

    const content = response.content[0];
    if ('text' in content) {
      return content.text;
    }
    throw new Error('Unexpected response format from AI service');
  } catch (error) {
    console.error('Claude AI Analysis Error:', error);
    throw new Error(`AI Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}

export async function validateCompleteApplication(comprehensiveData: any): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompt = createCompleteApplicationPrompt(comprehensiveData);

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 4000, // Increased for comprehensive analysis
      messages: [{ role: 'user', content: prompt }]
    });

    const content = response.content[0];
    if ('text' in content) {
      return content.text;
    }
    throw new Error('Unexpected response format from AI service');
  } catch (error) {
    console.error('Claude AI Complete Analysis Error:', error);
    throw new Error(`AI Complete Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}

export async function analyzeVisualConsistency(projectData: any): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompt = createVisualConsistencyPrompt(projectData);

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    });

    const content = response.content[0];
    if ('text' in content) {
      return content.text;
    }
    throw new Error('Unexpected response format from AI service');
  } catch (error) {
    console.error('Claude Visual Analysis Error:', error);
    throw new Error(`Visual Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}

export async function performScopedAnalysis(analysisScope: string, projectData: any): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompts = {
    financial: createFinancialAnalysisPrompt(projectData),
    schedule: createScheduleAnalysisPrompt(projectData),
    'data-consistency': createDataConsistencyPrompt(projectData),
    'visual-consistency': createVisualConsistencyPrompt(projectData),
    'risk-assessment': createRiskAssessmentPrompt(projectData),
    'component-testing': createComponentTestingPrompt(projectData)
  };

  const prompt = prompts[analysisScope] || createDashboardValidationPrompt(projectData);

  try {
    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    });

    const content = response.content[0];
    if ('text' in content) {
      return content.text;
    }
    throw new Error('Unexpected response format from AI service');
  } catch (error) {
    console.error(`Claude ${analysisScope} Analysis Error:`, error);
    throw new Error(`${analysisScope} Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}