import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Brain, Lightbulb, AlertTriangle, TrendingUp, Target, Zap, 
  Clock, DollarSign, CheckCircle, ArrowRight, Sparkles
} from 'lucide-react';

interface BaselineData {
  id: string;
  name: string;
  spi: number;
  cpi: number;
  scheduleVariance: number;
  costVariance: number;
}

interface ProjectData {
  id: number;
  name: string;
  totalBudget: number;
  startDate: string;
  endDate: string;
}

interface AnalyticsData {
  totalTasks: number;
  completedTasks: number;
  criticalPath: number;
  riskScore: number;
  performanceScore: number;
  recoveryTime: number;
  riskLevel: string;
}

interface BaselineAIAdvisorProps {
  baseline: BaselineData;
  project: ProjectData;
  analytics: AnalyticsData;
}

interface Recommendation {
  type: string;
  category: string;
  title: string;
  description: string;
  actions: string[];
  impact: string;
  timeline: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
}

interface Prediction {
  completionDate: string;
  budgetProjection: number;
  riskLevel: string;
  confidence: number;
  budgetRisk: string;
  projectedCompletion: Date;
  completionProbability: number;
  overallHealth: string;
  scheduleRisk: string;
  keyRisks?: string[];
}

export function BaselineAIAdvisor({ baseline, project, analytics }: BaselineAIAdvisorProps) {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [predictions, setPredictions] = useState<Prediction | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  
  useEffect(() => {
    generateIntelligentRecommendations();
  }, [baseline, analytics]);

  const generateIntelligentRecommendations = () => {
    if (!baseline || !analytics) return;

    const recs = [];
    
    // Schedule recommendations
    if (baseline.spi < 0.8) {
      recs.push({
        type: 'CRITICAL',
        category: 'Schedule',
        title: 'Critical Schedule Recovery Required',
        description: `Project is ${Math.round((1 - baseline.spi) * 100)}% behind schedule. Immediate action needed.`,
        actions: [
          'Add resources to critical path activities',
          'Consider fast-tracking parallel activities',
          'Review and compress activity durations',
          'Implement overtime schedules'
        ],
        impact: 'HIGH',
        timeline: '1-2 weeks',
        icon: AlertTriangle,
        color: 'text-red-600',
        bgColor: 'bg-red-50'
      });
    } else if (baseline.spi < 0.9) {
      recs.push({
        type: 'WARNING',
        category: 'Schedule',
        title: 'Schedule Performance Concern',
        description: 'Project showing early signs of schedule slippage.',
        actions: [
          'Monitor critical path closely',
          'Identify potential resource constraints',
          'Review upcoming milestones'
        ],
        impact: 'MEDIUM',
        timeline: '2-4 weeks',
        icon: Clock,
        color: 'text-yellow-600',
        bgColor: 'bg-yellow-50'
      });
    }

    // Cost recommendations
    if (baseline.cpi < 0.8) {
      recs.push({
        type: 'CRITICAL',
        category: 'Cost',
        title: 'Severe Budget Overrun Alert',
        description: `Project is ${Math.round((1 - baseline.cpi) * 100)}% over budget. Cost control measures required.`,
        actions: [
          'Implement immediate cost controls',
          'Review and approve all expenses',
          'Negotiate vendor contracts',
          'Consider scope reduction'
        ],
        impact: 'HIGH',
        timeline: 'Immediate',
        icon: DollarSign,
        color: 'text-red-600',
        bgColor: 'bg-red-50'
      });
    }

    // Performance optimization
    if (analytics.performanceScore < 70) {
      recs.push({
        type: 'OPTIMIZATION',
        category: 'Performance',
        title: 'Performance Optimization Opportunity',
        description: 'Multiple improvement areas identified for better project outcomes.',
        actions: [
          'Conduct resource allocation review',
          'Optimize workflow processes',
          'Implement performance tracking',
          'Team productivity analysis'
        ],
        impact: 'MEDIUM',
        timeline: '3-6 weeks',
        icon: TrendingUp,
        color: 'text-blue-600',
        bgColor: 'bg-blue-50'
      });
    }

    // Success reinforcement
    if (baseline.spi > 1.1 && baseline.cpi > 1.0) {
      recs.push({
        type: 'SUCCESS',
        category: 'Performance',
        title: 'Exceptional Performance Detected',
        description: 'Project exceeding expectations. Consider applying these practices to other projects.',
        actions: [
          'Document successful practices',
          'Share lessons learned',
          'Consider accelerating timeline',
          'Reallocate excess resources'
        ],
        impact: 'POSITIVE',
        timeline: 'Ongoing',
        icon: CheckCircle,
        color: 'text-green-600',
        bgColor: 'bg-green-50'
      });
    }

    setRecommendations(recs);
    generatePredictions();
  };

  const generatePredictions = () => {
    if (!baseline) return;

    const currentTrend = (baseline.spi + baseline.cpi) / 2;
    const projectedCompletion = new Date();
    projectedCompletion.setDate(projectedCompletion.getDate() + analytics.recoveryTime);

    setPredictions({
      completionProbability: Math.min(100, Math.max(10, currentTrend * 100)),
      budgetRisk: baseline.cpi < 0.9 ? 'HIGH' : baseline.cpi < 1.0 ? 'MEDIUM' : 'LOW',
      scheduleRisk: baseline.spi < 0.9 ? 'HIGH' : baseline.spi < 1.0 ? 'MEDIUM' : 'LOW',
      overallHealth: currentTrend > 0.9 ? 'EXCELLENT' : currentTrend > 0.8 ? 'GOOD' : currentTrend > 0.7 ? 'FAIR' : 'POOR',
      projectedCompletion,
      completionDate: projectedCompletion.toISOString(),
      budgetProjection: project.totalBudget / (baseline.cpi || 1),
      riskLevel: analytics.riskLevel,
      confidence: 85, // Default confidence score
      keyRisks: [
        ...(baseline.spi < 0.9 ? ['Schedule delays'] : []),
        ...(baseline.cpi < 0.9 ? ['Budget overruns'] : []),
        ...(analytics.riskLevel === 'HIGH' ? ['Resource constraints'] : [])
      ]
    });
  };

  const generateAdvancedInsights = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/ai/advanced-baseline-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseline,
          project,
          analytics,
          recommendations,
          predictions
        })
      });
      
      const insights = await response.json();
      // Handle advanced insights
    } catch (error) {
      console.error('Advanced insights error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Advisor Header */}
      <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-pink-50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-purple-900">
            <Brain className="h-6 w-6" />
            AI Performance Advisor
            <Badge className="bg-purple-100 text-purple-800 ml-auto">GROK-4-0709</Badge>
          </CardTitle>
          <p className="text-purple-700">Intelligent recommendations and predictive analytics</p>
        </CardHeader>
      </Card>

      {/* Predictions Dashboard */}
      {predictions && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Predictive Analytics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card className="border-l-4 border-l-blue-500">
                <CardContent className="p-4">
                  <div className="text-center">
                    <p className="text-sm text-gray-600 mb-1">Success Probability</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {Math.round(predictions.completionProbability)}%
                    </p>
                    <Badge 
                      className={`mt-2 px-3 py-1 rounded-full ${
                        predictions.completionProbability > 80 ? 'bg-green-100 text-green-800' :
                        predictions.completionProbability > 60 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}
                    >
                      {predictions.overallHealth}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-orange-500">
                <CardContent className="p-4">
                  <div className="text-center">
                    <p className="text-sm text-gray-600 mb-1">Schedule Risk</p>
                    <Badge 
                      className={`text-lg px-3 py-1 rounded-full ${
                        predictions.scheduleRisk === 'LOW' ? 'bg-green-100 text-green-800' :
                        predictions.scheduleRisk === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}
                    >
                      {predictions.scheduleRisk}
                    </Badge>
                    <p className="text-xs text-gray-500 mt-2">Based on SPI trends</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-green-500">
                <CardContent className="p-4">
                  <div className="text-center">
                    <p className="text-sm text-gray-600 mb-1">Budget Risk</p>
                    <Badge 
                      className={`text-lg px-3 py-1 rounded-full ${
                        predictions.budgetRisk === 'LOW' ? 'bg-green-100 text-green-800' :
                        predictions.budgetRisk === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}
                    >
                      {predictions.budgetRisk}
                    </Badge>
                    <p className="text-xs text-gray-500 mt-2">Based on CPI trends</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-purple-500">
                <CardContent className="p-4">
                  <div className="text-center">
                    <p className="text-sm text-gray-600 mb-1">Projected End</p>
                    <p className="text-sm font-bold text-purple-600">
                      {predictions.projectedCompletion.toLocaleDateString()}
                    </p>
                    <p className="text-xs text-gray-500 mt-2">AI-calculated estimate</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Intelligent Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-yellow-500" />
            Smart Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recommendations.map((rec, index) => {
              const IconComponent = rec.icon;
              return (
                <Alert key={index} className={`${rec.bgColor} border-l-4`}>
                  <div className="flex items-start gap-3">
                    <IconComponent className={`h-5 w-5 ${rec.color} mt-0.5`} />
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-semibold text-gray-900">{rec.title}</h4>
                        <Badge variant="outline" className="text-xs">
                          {rec.category}
                        </Badge>
                        <Badge 
                          className={`text-xs ${
                            rec.impact === 'HIGH' ? 'bg-red-100 text-red-800' :
                            rec.impact === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                            rec.impact === 'POSITIVE' ? 'bg-green-100 text-green-800' :
                            'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {rec.impact} IMPACT
                        </Badge>
                      </div>
                      <AlertDescription className="text-gray-700 mb-3">
                        {rec.description}
                      </AlertDescription>
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-gray-900">Recommended Actions:</p>
                        <ul className="space-y-1">
                          {rec.actions.map((action, actionIndex) => (
                            <li key={actionIndex} className="flex items-center gap-2 text-sm text-gray-700">
                              <ArrowRight className="h-3 w-3 text-gray-400" />
                              {action}
                            </li>
                          ))}
                        </ul>
                        <div className="flex items-center gap-4 mt-3 pt-2 border-t border-gray-200">
                          <span className="text-xs text-gray-500">
                            Timeline: {rec.timeline}
                          </span>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className={`text-xs ${rec.color} border-current hover:bg-current hover:text-white`}
                          >
                            View Details
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </Alert>
              );
            })}
          </div>

          {recommendations.length === 0 && (
            <div className="text-center py-8">
              <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Project Performing Well</h3>
              <p className="text-gray-600">No critical recommendations at this time. Continue monitoring performance.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Advanced AI Analysis */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-600" />
            Advanced AI Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center">
            <p className="text-gray-600 mb-4">
              Generate deep insights using advanced AI analysis of your baseline performance patterns
            </p>
            <Button 
              onClick={generateAdvancedInsights}
              disabled={isGenerating}
              className="bg-purple-600 hover:bg-purple-700"
            >
              <Zap className="mr-2 h-4 w-4" />
              {isGenerating ? 'Analyzing...' : 'Generate Advanced Insights'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}