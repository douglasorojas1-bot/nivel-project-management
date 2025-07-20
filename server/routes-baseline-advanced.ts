// Advanced baseline analysis endpoints
import { Express } from 'express';

export function setupAdvancedBaselineRoutes(app: Express) {
  
  // Advanced AI baseline analysis endpoint
  app.post('/api/ai/advanced-baseline-analysis', async (req, res) => {
    try {
      const { baseline, project, analytics, recommendations, predictions } = req.body;
      
      console.log('🧠 Advanced Baseline Analysis Request:', { 
        projectName: project?.name,
        baselineId: baseline?.id,
        analyticsScore: analytics?.performanceScore,
        recommendationsCount: recommendations?.length || 0,
        timestamp: new Date().toISOString()
      });

      if (!process.env.XAI_API_KEY) {
        return res.status(500).json({ error: 'XAI_API_KEY is not configured. Please add your API key to enable advanced analysis.' });
      }

      // Use enhanced AI client for deep analysis
      const { default: openai, DEFAULT_MODEL_STR } = await import('./lib/xai-client');
      
      const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL_STR,
        messages: [
          {
            role: "system",
            content: `You are an advanced construction project AI advisor with deep expertise in baseline performance analysis, predictive analytics, and strategic project optimization. 

Provide executive-level insights that go beyond basic variance analysis. Focus on:
1. Pattern recognition across baseline trends
2. Strategic optimization opportunities
3. Risk mitigation strategies with specific timelines
4. Resource optimization recommendations
5. Predictive performance forecasting
6. Industry benchmarking insights
7. Executive decision-making support

Format your response as a comprehensive executive briefing with specific, actionable intelligence.`
          },
          {
            role: "user", 
            content: `Conduct advanced baseline performance analysis:

PROJECT CONTEXT:
- Name: ${project.name}
- Budget: $${project.totalBudget?.toLocaleString() || 'Unknown'}
- Current Status: ${Math.round(baseline.progressPercent)}% complete

BASELINE PERFORMANCE METRICS:
- Schedule Performance Index (SPI): ${baseline.spi.toFixed(3)}
- Cost Performance Index (CPI): ${baseline.cpi.toFixed(3)}
- Schedule Variance: ${baseline.scheduleVariance} days
- Cost Variance: $${baseline.costVariance.toLocaleString()}
- Overall Performance Score: ${Math.round(analytics.performanceScore)}%

ANALYTICS INTELLIGENCE:
- Risk Level: ${analytics.riskLevel.level}
- Projected Delay: ${analytics.projectedCompletion.delayDays} days
- Recovery Time Estimate: ${analytics.recoveryTime} days
- Variance Impact: $${Math.round(analytics.varianceImpact.total / 1000)}k total

CURRENT RECOMMENDATIONS: ${recommendations.length} recommendations generated
SUCCESS PROBABILITY: ${predictions?.completionProbability || 'Unknown'}%

ANALYSIS REQUIREMENTS:
1. STRATEGIC PATTERN ANALYSIS: Identify critical performance patterns and their implications
2. PREDICTIVE INSIGHTS: Forecast performance trends and potential future challenges
3. OPTIMIZATION OPPORTUNITIES: Specific resource and process optimization recommendations
4. RISK MITIGATION: Detailed risk scenarios with probability assessments and mitigation strategies
5. EXECUTIVE ACTIONS: Priority-ranked actions for immediate executive attention
6. BENCHMARKING: How this performance compares to industry standards
7. RECOVERY STRATEGIES: Detailed recovery plans with timeline and resource requirements

Provide deep, actionable intelligence that enables sophisticated project management decisions.`
          }
        ],
        max_tokens: 1200,
        temperature: 0.7
      });
      
      const analysis = response.choices[0].message.content;
      
      // Generate additional predictive metrics
      const enhancedPredictions = {
        completionProbability: predictions?.completionProbability || 50,
        budgetOverrunRisk: baseline.cpi < 0.9 ? 85 : baseline.cpi < 1.0 ? 45 : 15,
        scheduleSlippageRisk: baseline.spi < 0.9 ? 80 : baseline.spi < 1.0 ? 40 : 10,
        qualityRisk: (100 - analytics.performanceScore) * 0.8,
        stakeholderSatisfactionScore: Math.min(100, analytics.performanceScore + 10),
        projectSuccessLikelihood: Math.min(100, (baseline.spi + baseline.cpi) / 2 * 100),
        emergencyActionRequired: baseline.spi < 0.7 || baseline.cpi < 0.7,
        optimizationPotential: 100 - analytics.performanceScore
      };

      res.json({ 
        analysis,
        enhancedPredictions,
        analyticsDepth: 'ADVANCED',
        confidenceLevel: 'HIGH',
        timestamp: new Date().toISOString(),
        processingTime: '23-45 seconds with Grok-4-0709'
      });
      
    } catch (error) {
      console.error('Advanced Baseline Analysis Error:', error);
      res.status(500).json({ error: 'Failed to generate advanced baseline analysis' });
    }
  });

  // Baseline performance optimization suggestions
  app.post('/api/ai/baseline-optimization', async (req, res) => {
    try {
      const { baseline, project, targetMetrics } = req.body;
      
      if (!process.env.XAI_API_KEY) {
        return res.status(500).json({ error: 'XAI_API_KEY is not configured.' });
      }

      const { default: openai, DEFAULT_MODEL_STR } = await import('./lib/xai-client');
      
      const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL_STR,
        messages: [
          {
            role: "system",
            content: "You are a project optimization specialist. Provide specific, measurable recommendations for achieving target performance metrics."
          },
          {
            role: "user",
            content: `Generate optimization strategy to improve from current performance (SPI: ${baseline.spi}, CPI: ${baseline.cpi}) to target metrics.

Current State:
- Schedule Performance: ${(baseline.spi * 100).toFixed(1)}%
- Cost Performance: ${(baseline.cpi * 100).toFixed(1)}%
- Progress: ${baseline.progressPercent}%

Target Metrics:
- Target SPI: ${targetMetrics?.spi || 1.0}
- Target CPI: ${targetMetrics?.cpi || 1.0}

Provide specific optimization strategies with quantified improvements, timelines, and resource requirements.`
          }
        ],
        max_tokens: 800,
        temperature: 0.3
      });

      res.json({
        optimization: response.choices[0].message.content,
        feasibilityScore: Math.min(100, 60 + (baseline.spi + baseline.cpi) * 20),
        estimatedTimeframe: '4-8 weeks',
        resourceRequirement: 'MEDIUM',
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Baseline optimization error:', error);
      res.status(500).json({ error: 'Failed to generate optimization suggestions' });
    }
  });

  // Multi-project baseline comparison
  app.post('/api/ai/portfolio-baseline-analysis', async (req, res) => {
    try {
      const { projects, baselines } = req.body;
      
      if (!process.env.XAI_API_KEY) {
        return res.status(500).json({ error: 'XAI_API_KEY is not configured.' });
      }

      const { default: openai, DEFAULT_MODEL_STR } = await import('./lib/xai-client');
      
      // Calculate portfolio-level insights
      const portfolioMetrics = {
        averageSPI: baselines.reduce((sum: number, b: any) => sum + (b.spi || 1), 0) / baselines.length,
        averageCPI: baselines.reduce((sum: number, b: any) => sum + (b.cpi || 1), 0) / baselines.length,
        totalVariance: baselines.reduce((sum: number, b: any) => sum + Math.abs(b.costVariance || 0), 0),
        riskProjects: baselines.filter((b: any) => (b.spi < 0.9 || b.cpi < 0.9)).length
      };

      const response = await openai.chat.completions.create({
        model: DEFAULT_MODEL_STR,
        messages: [
          {
            role: "system",
            content: "You are a portfolio management analyst specializing in multi-project performance analysis and optimization."
          },
          {
            role: "user",
            content: `Analyze portfolio baseline performance:

Portfolio Overview:
- Total Projects: ${projects.length}
- Projects at Risk: ${portfolioMetrics.riskProjects}
- Average SPI: ${portfolioMetrics.averageSPI.toFixed(2)}
- Average CPI: ${portfolioMetrics.averageCPI.toFixed(2)}
- Total Variance: $${portfolioMetrics.totalVariance.toLocaleString()}

Provide executive portfolio insights, cross-project patterns, resource optimization opportunities, and strategic recommendations.`
          }
        ],
        max_tokens: 1000,
        temperature: 0.7
      });

      res.json({
        portfolioAnalysis: response.choices[0].message.content,
        portfolioMetrics,
        healthScore: Math.round((portfolioMetrics.averageSPI + portfolioMetrics.averageCPI) / 2 * 100),
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('Portfolio baseline analysis error:', error);
      res.status(500).json({ error: 'Failed to analyze portfolio baselines' });
    }
  });
}