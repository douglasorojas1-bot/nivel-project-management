import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Bot, 
  BarChart3, 
  Zap, 
  Loader2, 
  CheckCircle2, 
  AlertTriangle, 
  AlertCircle, 
  Clock, 
  FileText, 
  Download,
  RefreshCw,
  Settings,
  TrendingUp,
  DollarSign,
  Calendar,
  Users
} from 'lucide-react';

interface EnhancedAIAnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectData: any;
  currentPage: string;
}

interface AnalysisScope {
  id: string;
  label: string;
  description: string;
  category: 'financial' | 'schedule' | 'technical' | 'quality';
  enabled: boolean;
}

interface AnalysisResult {
  id: string;
  title: string;
  category: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  status: 'completed' | 'in-progress' | 'pending' | 'failed';
  findings: string[];
  recommendations: string[];
  evidence: string[];
  timestamp: Date;
}

export function EnhancedAIAnalysisDialog({ 
  open, 
  onOpenChange, 
  projectData, 
  currentPage 
}: EnhancedAIAnalysisDialogProps) {
  const [activeTab, setActiveTab] = useState('scope');
  const [analysisScopes, setAnalysisScopes] = useState<AnalysisScope[]>([
    {
      id: 'financial',
      label: 'Financial Analysis',
      description: 'EVM metrics, budget tracking, cost variance analysis',
      category: 'financial',
      enabled: true
    },
    {
      id: 'schedule',
      label: 'Schedule Analysis',
      description: 'Critical path, timeline compliance, resource allocation',
      category: 'schedule',
      enabled: true
    },
    {
      id: 'data-consistency',
      label: 'Data Consistency',
      description: 'Cross-component synchronization, calculation accuracy',
      category: 'technical',
      enabled: true
    },
    {
      id: 'visual-consistency',
      label: 'Visual Consistency',
      description: 'UI/UX analysis, layout consistency, accessibility',
      category: 'quality',
      enabled: false
    },
    {
      id: 'risk-assessment',
      label: 'Risk Assessment',
      description: 'Project risks, performance indicators, early warnings',
      category: 'financial',
      enabled: true
    },
    {
      id: 'component-testing',
      label: 'Component Testing',
      description: 'Interactive elements, button functionality, dialog responsiveness',
      category: 'technical',
      enabled: false
    }
  ]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [currentAnalysisStep, setCurrentAnalysisStep] = useState('');
  const [analysisResults, setAnalysisResults] = useState<AnalysisResult[]>([]);
  const [analysisStartTime, setAnalysisStartTime] = useState<Date | null>(null);
  const [analysisEndTime, setAnalysisEndTime] = useState<Date | null>(null);

  const handleScopeToggle = (scopeId: string) => {
    setAnalysisScopes(prev => 
      prev.map(scope => 
        scope.id === scopeId 
          ? { ...scope, enabled: !scope.enabled }
          : scope
      )
    );
  };

  const runEnhancedAnalysis = async () => {
    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setAnalysisStartTime(new Date());
    setAnalysisResults([]);
    setActiveTab('progress');

    const enabledScopes = analysisScopes.filter(scope => scope.enabled);
    const totalSteps = enabledScopes.length;

    try {
      for (let i = 0; i < enabledScopes.length; i++) {
        const scope = enabledScopes[i];
        setCurrentAnalysisStep(`Analyzing ${scope.label.toLowerCase()}...`);
        setAnalysisProgress(((i + 1) / totalSteps) * 100);

        // Simulate analysis time for different components
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

        // Call appropriate analysis endpoint based on scope
        const result = await performScopedAnalysis(scope, projectData, currentPage);
        setAnalysisResults(prev => [...prev, result]);
      }

      setAnalysisEndTime(new Date());
      setCurrentAnalysisStep('Analysis complete');
      setActiveTab('results');
    } catch (error) {
      console.error('Enhanced AI Analysis Error:', error);
      setCurrentAnalysisStep('Analysis failed');
      setAnalysisResults(prev => [...prev, {
        id: 'error',
        title: 'Analysis Error',
        category: 'system',
        severity: 'critical',
        status: 'failed',
        findings: ['Analysis encountered an error and could not complete'],
        recommendations: ['Check API configuration and try again'],
        evidence: [error.message || 'Unknown error'],
        timestamp: new Date()
      }]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const performScopedAnalysis = async (scope: AnalysisScope, projectData: any, currentPage: string): Promise<AnalysisResult> => {
    // Simulate different analysis types
    const endpoints = {
      'financial': '/api/ai/validate-dashboard',
      'schedule': '/api/ai/validate-dashboard',
      'data-consistency': '/api/ai/validate-dashboard',
      'visual-consistency': '/api/ai/validate-complete-application',
      'risk-assessment': '/api/ai/validate-dashboard',
      'component-testing': '/api/ai/validate-complete-application'
    };

    const endpoint = endpoints[scope.id] || '/api/ai/validate-dashboard';
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        projectId: projectData?.project?.id || 1,
        currentPage,
        analysisScope: scope.id,
        project: projectData?.project,
        tasks: projectData?.tasks,
        earnedValueMetrics: projectData?.earnedValueMetrics
      }),
    });

    if (!response.ok) {
      throw new Error(`${scope.label} analysis failed`);
    }

    const data = await response.json();
    
    // Parse the analysis response and structure it
    return {
      id: scope.id,
      title: scope.label,
      category: scope.category,
      severity: scope.id === 'financial' ? 'high' : 'medium',
      status: 'completed',
      findings: parseAnalysisFindings(data.analysis, scope.id),
      recommendations: parseAnalysisRecommendations(data.analysis, scope.id),
      evidence: parseAnalysisEvidence(data.analysis, scope.id),
      timestamp: new Date()
    };
  };

  const parseAnalysisFindings = (analysis: string, scopeId: string): string[] => {
    // Extract findings from AI analysis text
    const findings = [];
    if (analysis.includes('behind schedule')) findings.push('Project is behind schedule');
    if (analysis.includes('over budget')) findings.push('Project is over budget');
    if (analysis.includes('SPI')) findings.push('Schedule Performance Index indicates delays');
    if (analysis.includes('CPI')) findings.push('Cost Performance Index shows budget concerns');
    return findings.length > 0 ? findings : ['Analysis completed successfully'];
  };

  const parseAnalysisRecommendations = (analysis: string, scopeId: string): string[] => {
    // Extract recommendations from AI analysis text
    const recommendations = [];
    if (analysis.includes('accelerate')) recommendations.push('Consider accelerating critical path tasks');
    if (analysis.includes('cost control')) recommendations.push('Implement stricter cost control measures');
    if (analysis.includes('resource')) recommendations.push('Review resource allocation and utilization');
    return recommendations.length > 0 ? recommendations : ['Continue monitoring project metrics'];
  };

  const parseAnalysisEvidence = (analysis: string, scopeId: string): string[] => {
    // Extract evidence from AI analysis text
    const evidence = [];
    if (analysis.includes('SPI:')) evidence.push('Schedule Performance Index calculated from EVM data');
    if (analysis.includes('CPI:')) evidence.push('Cost Performance Index derived from actual costs');
    if (analysis.includes('$')) evidence.push('Financial metrics extracted from project budget data');
    return evidence.length > 0 ? evidence : ['Analysis based on current project data'];
  };

  const generateAnalysisReport = () => {
    const report = {
      projectName: projectData?.project?.name || 'Unknown Project',
      analysisDate: new Date().toISOString(),
      currentPage,
      duration: analysisEndTime && analysisStartTime 
        ? `${((analysisEndTime.getTime() - analysisStartTime.getTime()) / 1000).toFixed(1)}s`
        : 'Unknown',
      scopesAnalyzed: analysisScopes.filter(s => s.enabled).length,
      totalFindings: analysisResults.reduce((sum, r) => sum + r.findings.length, 0),
      totalRecommendations: analysisResults.reduce((sum, r) => sum + r.recommendations.length, 0),
      results: analysisResults
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-analysis-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical': return <AlertTriangle className="h-4 w-4" />;
      case 'high': return <AlertCircle className="h-4 w-4" />;
      case 'medium': return <Clock className="h-4 w-4" />;
      case 'low': return <CheckCircle2 className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'financial': return <DollarSign className="h-4 w-4" />;
      case 'schedule': return <Calendar className="h-4 w-4" />;
      case 'technical': return <Settings className="h-4 w-4" />;
      case 'quality': return <TrendingUp className="h-4 w-4" />;
      default: return <FileText className="h-4 w-4" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-purple-600" />
            Enhanced AI Analysis - {currentPage.charAt(0).toUpperCase() + currentPage.slice(1)}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="scope">Analysis Scope</TabsTrigger>
            <TabsTrigger value="progress" disabled={!isAnalyzing && analysisResults.length === 0}>
              Progress
            </TabsTrigger>
            <TabsTrigger value="results" disabled={analysisResults.length === 0}>
              Results
            </TabsTrigger>
            <TabsTrigger value="report" disabled={analysisResults.length === 0}>
              Report
            </TabsTrigger>
          </TabsList>

          <TabsContent value="scope" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Configure Analysis Scope
                </CardTitle>
                <CardDescription>
                  Select the areas you want to analyze. More comprehensive analysis will take longer.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {analysisScopes.map(scope => (
                    <div key={scope.id} className="flex items-start space-x-3 p-4 border rounded-lg">
                      <Checkbox
                        id={scope.id}
                        checked={scope.enabled}
                        onCheckedChange={() => handleScopeToggle(scope.id)}
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          {getCategoryIcon(scope.category)}
                          <label htmlFor={scope.id} className="text-sm font-medium cursor-pointer">
                            {scope.label}
                          </label>
                        </div>
                        <p className="text-xs text-gray-600">{scope.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 flex justify-between items-center">
                  <p className="text-sm text-gray-600">
                    {analysisScopes.filter(s => s.enabled).length} of {analysisScopes.length} scopes selected
                  </p>
                  <Button 
                    onClick={runEnhancedAnalysis}
                    disabled={isAnalyzing || analysisScopes.filter(s => s.enabled).length === 0}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    <Zap className="h-4 w-4 mr-2" />
                    Start Enhanced Analysis
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="progress" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Loader2 className={`h-5 w-5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                  Analysis Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Overall Progress</span>
                    <span>{Math.round(analysisProgress)}%</span>
                  </div>
                  <Progress value={analysisProgress} className="w-full" />
                </div>
                
                <div className="text-sm text-gray-600">
                  {currentAnalysisStep}
                </div>

                {analysisStartTime && (
                  <div className="text-xs text-gray-500">
                    Started: {analysisStartTime.toLocaleTimeString()}
                    {analysisEndTime && ` • Completed: ${analysisEndTime.toLocaleTimeString()}`}
                  </div>
                )}

                {analysisResults.map(result => (
                  <div key={result.id} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                    <span>{result.title} - Completed</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="results" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <FileText className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-2xl font-bold">{analysisResults.length}</p>
                      <p className="text-xs text-gray-600">Areas Analyzed</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-600" />
                    <div>
                      <p className="text-2xl font-bold">
                        {analysisResults.filter(r => r.severity === 'critical' || r.severity === 'high').length}
                      </p>
                      <p className="text-xs text-gray-600">Critical Issues</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="text-2xl font-bold">
                        {analysisResults.reduce((sum, r) => sum + r.recommendations.length, 0)}
                      </p>
                      <p className="text-xs text-gray-600">Recommendations</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-4">
              {analysisResults.map(result => (
                <Card key={result.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getCategoryIcon(result.category)}
                        {result.title}
                      </div>
                      <Badge className={getSeverityColor(result.severity)}>
                        {getSeverityIcon(result.severity)}
                        {result.severity.toUpperCase()}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Tabs defaultValue="findings" className="w-full">
                      <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="findings">Findings ({result.findings.length})</TabsTrigger>
                        <TabsTrigger value="recommendations">Recommendations ({result.recommendations.length})</TabsTrigger>
                        <TabsTrigger value="evidence">Evidence ({result.evidence.length})</TabsTrigger>
                      </TabsList>
                      
                      <TabsContent value="findings" className="space-y-2">
                        {result.findings.map((finding, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0" />
                            <p className="text-sm">{finding}</p>
                          </div>
                        ))}
                      </TabsContent>
                      
                      <TabsContent value="recommendations" className="space-y-2">
                        {result.recommendations.map((rec, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <div className="w-2 h-2 bg-green-500 rounded-full mt-2 flex-shrink-0" />
                            <p className="text-sm">{rec}</p>
                          </div>
                        ))}
                      </TabsContent>
                      
                      <TabsContent value="evidence" className="space-y-2">
                        {result.evidence.map((evidence, idx) => (
                          <div key={idx} className="flex items-start gap-2">
                            <div className="w-2 h-2 bg-gray-500 rounded-full mt-2 flex-shrink-0" />
                            <p className="text-sm">{evidence}</p>
                          </div>
                        ))}
                      </TabsContent>
                    </Tabs>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="report" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Analysis Report
                </CardTitle>
                <CardDescription>
                  Comprehensive analysis report with detailed findings and recommendations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 rounded-lg">
                    <div>
                      <p className="text-sm font-medium">Project</p>
                      <p className="text-sm text-gray-600">{projectData?.project?.name || 'Unknown'}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Analysis Date</p>
                      <p className="text-sm text-gray-600">{new Date().toLocaleDateString()}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Duration</p>
                      <p className="text-sm text-gray-600">
                        {analysisEndTime && analysisStartTime 
                          ? `${((analysisEndTime.getTime() - analysisStartTime.getTime()) / 1000).toFixed(1)}s`
                          : 'Unknown'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium">Scopes Analyzed</p>
                      <p className="text-sm text-gray-600">{analysisScopes.filter(s => s.enabled).length}</p>
                    </div>
                  </div>

                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      This analysis report contains {analysisResults.reduce((sum, r) => sum + r.findings.length, 0)} findings 
                      and {analysisResults.reduce((sum, r) => sum + r.recommendations.length, 0)} recommendations 
                      across {analysisResults.length} analysis areas.
                    </AlertDescription>
                  </Alert>

                  <div className="flex gap-2">
                    <Button onClick={generateAnalysisReport} variant="outline">
                      <Download className="h-4 w-4 mr-2" />
                      Download Report (JSON)
                    </Button>
                    <Button onClick={runEnhancedAnalysis} variant="outline">
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Re-run Analysis
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}