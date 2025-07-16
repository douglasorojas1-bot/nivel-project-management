// Centralized AI service functions using the clean architecture
import openai, { DEFAULT_MODEL_STR } from './xai-client';
import { createDashboardValidationPrompt, createVisualConsistencyPrompt, createGeneralQuestionPrompt, createCompleteApplicationPrompt } from './ai-prompts';

export async function analyzeProjectWithQuestion(projectData: any, question: string, conversationHistory?: any[]): Promise<string> {
  if (!process.env.XAI_API_KEY) {
    throw new Error('XAI_API_KEY is not configured. Please add your API key to enable AI analysis.');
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
    console.log('🤖 Calling Grok API for question analysis with model:', DEFAULT_MODEL_STR);
    
    // Add timeout to Grok API call
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Grok API timeout')), 25000); // 25 seconds
    });

    const apiCall = openai.chat.completions.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 1024,
      messages: messages
    });

    const response = await Promise.race([apiCall, timeoutPromise]);

    console.log('✅ Grok API response received successfully');
    return response.choices[0].message.content || 'No response received';
  } catch (error) {
    console.error('Error calling Grok API:', error);
    if (error.message.includes('timeout')) {
      throw new Error('AI analysis timed out. Please try again.');
    }
    throw new Error('Failed to analyze project data. Please try again.');
  }
}

export async function validateDashboard(enrichedData: any): Promise<string> {
  if (!process.env.XAI_API_KEY) {
    throw new Error('XAI_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompt = createDashboardValidationPrompt(enrichedData);

  try {
    console.log('🤖 Calling Grok API with model:', DEFAULT_MODEL_STR);
    
    // Add timeout to Grok API call
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Grok API timeout')), 25000); // 25 seconds
    });

    const apiCall = openai.chat.completions.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }]
    });

    const response = await Promise.race([apiCall, timeoutPromise]);

    console.log('✅ Grok API response received successfully');
    return response.choices[0].message.content || 'No response received';
  } catch (error) {
    console.error('Grok AI Analysis Error:', error);
    if (error.message.includes('timeout')) {
      throw new Error('AI analysis timed out. Please try again.');
    }
    throw new Error(`AI Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}

export async function validateCompleteApplication(comprehensiveData: any): Promise<string> {
  if (!process.env.XAI_API_KEY) {
    throw new Error('XAI_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompt = createCompleteApplicationPrompt(comprehensiveData);

  try {
    const response = await openai.chat.completions.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 4000, // Increased for comprehensive analysis
      messages: [{ role: 'user', content: prompt }]
    });

    return response.choices[0].message.content || 'No response received';
  } catch (error) {
    console.error('Grok AI Complete Analysis Error:', error);
    throw new Error(`AI Complete Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}

export async function analyzeVisualConsistency(projectData: any): Promise<string> {
  if (!process.env.XAI_API_KEY) {
    throw new Error('XAI_API_KEY is not configured. Please add your API key to enable AI analysis.');
  }

  const prompt = createVisualConsistencyPrompt(projectData);

  try {
    const response = await openai.chat.completions.create({
      model: DEFAULT_MODEL_STR,
      max_tokens: 1500,
      messages: [{ role: 'user', content: prompt }]
    });

    return response.choices[0].message.content || 'No response received';
  } catch (error) {
    console.error('Grok Visual Analysis Error:', error);
    throw new Error(`Visual Analysis Error: ${error.message}. Please check your API configuration and try again.`);
  }
}