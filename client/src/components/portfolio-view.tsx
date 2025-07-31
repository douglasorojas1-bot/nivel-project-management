import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Sparkles, TrendingUp, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { AIAnalysisDialog } from './ai-analysis-dialog';
import { VarianceModal } from './variance-modal';

interface ProjectHealth {
  id: number;
  name: string;
  description: string;
  budget: number;
  timeline: string;
  status: 'Active' | 'Complete' | 'Planning';
  scheduleHealth: 'red' | 'yellow' | 'green';
  budgetHealth: 'red' | 'yellow' | 'green';
  location?: string;
  progressPercent: number;
  spi: number;
  cpi: number;
  riskLevel: 'low' | 'medium' | 'high';
}

interface PortfolioViewProps {
  projects: ProjectHealth[];
  loading?: boolean;
}

const getHealthColor = (health: 'red' | 'yellow' | 'green') => {
  switch (health) {
    case 'red': return 'bg-red-500';
    case 'yellow': return 'bg-yellow-500';
    case 'green': return 'bg-green-500';
    default: return 'bg-gray-400';
  }
};

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Active': return 'default';
    case 'Complete': return 'secondary';
    case 'Planning': return 'outline';
    default: return 'secondary';
  }
};

const getRiskIcon = (riskLevel: 'low' | 'medium' | 'high') => {
  switch (riskLevel) {
    case 'high': return <AlertTriangle className="h-4 w-4 text-red-600" />;
    case 'medium': return <TrendingUp className="h-4 w-4 text-yellow-600" />;
    case 'low': return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    default: return null;
  }
};

export function PortfolioView({ projects, loading = false }: PortfolioViewProps) {
  const [showAIDialog, setShowAIDialog] = useState(false);
  const { toast } = useToast();

  const generatePortfolioReport = async (): Promise<string> => {
    try {
      const response = await fetch('/api/ai/generate-portfolio-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projects }),
      });
      
      if (!response.ok) throw new Error(`Portfolio report failed: ${response.status}`);
      
      const data = await response.json();
      
      toast({
        title: "Portfolio Report Generated",
        description: "AI analysis completed with what-if scenarios, risk insights, and strategic recommendations",
      });
      
      return data.summary || 'Portfolio report generated successfully';
      
    } catch (error) {
      console.error('Portfolio report error:', error);
      toast({
        title: "Report Generation Failed",
        description: error instanceof Error ? error.message : 'Failed to generate portfolio report',
        variant: "destructive",
      });
      throw error;
    }
  };

  const runPortfolioAnalysis = async (): Promise<string> => {
    const response = await fetch('/api/ai/analyze-portfolio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        pageType: 'portfolio',
        projects: projects.map(p => ({
          id: p.id,
          name: p.name,
          status: p.status,
          budget: p.budget,
          progressPercent: p.progressPercent,
          spi: p.spi,
          cpi: p.cpi,
          scheduleHealth: p.scheduleHealth,
          budgetHealth: p.budgetHealth,
          riskLevel: p.riskLevel
        }))
      }),
    });
    
    if (!response.ok) throw new Error(`Portfolio analysis failed: ${response.status}`);
    const data = await response.json();
    return data.analysis || 'Portfolio analysis completed';
  };

  const runCompletePortfolioAnalysis = async (): Promise<string> => {
    const response = await fetch('/api/ai/validate-complete-application', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        projects,
        analysisType: 'complete-portfolio',
        context: 'multi-project executive view'
      }),
    });
    
    if (!response.ok) throw new Error(`Complete portfolio analysis failed: ${response.status}`);
    const data = await response.json();
    return data.analysis || 'Complete portfolio analysis finished';
  };

  // Calculate portfolio aggregates
  const portfolioMetrics = {
    totalBudget: projects.reduce((sum, p) => sum + p.budget, 0),
    averageProgress: projects.reduce((sum, p) => sum + p.progressPercent, 0) / (projects.length || 1),
    averageSPI: projects.reduce((sum, p) => sum + p.spi, 0) / (projects.length || 1),
    averageCPI: projects.reduce((sum, p) => sum + p.cpi, 0) / (projects.length || 1),
    highRiskCount: projects.filter(p => p.riskLevel === 'high').length,
    activeProjects: projects.filter(p => p.status === 'Active').length,
    completedProjects: projects.filter(p => p.status === 'Complete').length,
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          <span className="text-lg">Loading portfolio data...</span>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {/* Portfolio Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-blue-950">Multi-Project Portfolio</h2>
          <p className="text-muted-foreground mt-1">
            Executive overview of {projects.length} projects with health indicators
          </p>
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                onClick={() => setShowAIDialog(true)}
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                AI Insights & Report
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Get AI analysis or generate comprehensive reports for your portfolio</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      {/* Portfolio Metrics Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200">
          <CardContent className="p-4">
            <div className="text-sm text-blue-600 font-medium">Total Portfolio</div>
            <div className="text-2xl font-bold text-gray-900">
              ${portfolioMetrics.totalBudget.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200">
          <CardContent className="p-4">
            <div className="text-sm text-teal-600 font-medium">Avg Progress</div>
            <div className="text-2xl font-bold text-gray-900">
              {portfolioMetrics.averageProgress.toFixed(1)}%
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200">
          <CardContent className="p-4">
            <div className="text-sm text-violet-600 font-medium">Avg SPI</div>
            <div className="text-2xl font-bold text-gray-900">
              {portfolioMetrics.averageSPI.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200">
          <CardContent className="p-4">
            <div className="text-sm text-orange-600 font-medium">High Risk</div>
            <div className="text-2xl font-bold text-gray-900">
              {portfolioMetrics.highRiskCount} projects
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Project Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((project) => (
          <Card key={project.id} className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer mb-6">
            <CardHeader className="flex flex-row justify-between items-start pb-3 p-4">
              <div className="flex-1">
                <CardTitle className="text-lg font-semibold text-gray-900 mb-1">{project.name}</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant={getStatusVariant(project.status)}>{project.status}</Badge>
                  {getRiskIcon(project.riskLevel)}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-0">
              <p className="text-sm text-gray-600 line-clamp-2">{project.description}</p>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Budget:</span>
                  <span className="font-medium">${project.budget.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Progress:</span>
                  <span className="font-medium">{project.progressPercent}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Timeline:</span>
                  <span className="font-medium">{project.timeline}</span>
                </div>
                {project.location && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-medium">{project.location}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Baseline:</span>
                  <a 
                    href={`/reports?project=${project.id}`}
                    className="text-blue-600 hover:text-blue-800 text-sm underline"
                  >
                    View History
                  </a>
                </div>
              </div>

              {/* Health Indicators with Clickable Variance Modals */}
              <div className="flex justify-between items-center pt-2 border-t">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">Schedule:</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <VarianceModal
                          projectName={project.name}
                          healthType="schedule"
                          healthStatus={project.scheduleHealth}
                          spi={project.spi}
                          cpi={project.cpi}
                          budget={project.budget}
                          progressPercent={project.progressPercent}
                        >
                          <div className={`w-3 h-3 rounded-full cursor-pointer hover:scale-110 transition-transform ${getHealthColor(project.scheduleHealth)}`} />
                        </VarianceModal>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>SPI: {project.spi.toFixed(2)} = {project.spi >= 1.0 ? 'On/ahead of schedule' : 'Behind schedule'}</p>
                        <p className="text-xs opacity-75">Click for detailed variance analysis</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <span className="text-xs text-gray-500">SPI: {project.spi.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">Budget:</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <VarianceModal
                          projectName={project.name}
                          healthType="budget"
                          healthStatus={project.budgetHealth}
                          spi={project.spi}
                          cpi={project.cpi}
                          budget={project.budget}
                          progressPercent={project.progressPercent}
                        >
                          <div className={`w-3 h-3 rounded-full cursor-pointer hover:scale-110 transition-transform ${getHealthColor(project.budgetHealth)}`} />
                        </VarianceModal>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>CPI: {project.cpi.toFixed(2)} = {project.cpi >= 1.0 ? 'Under/on budget' : 'Over budget'}</p>
                        <p className="text-xs opacity-75">Click for detailed variance analysis</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <span className="text-xs text-gray-500">CPI: {project.cpi.toFixed(2)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* AI Analysis Dialog - Enhanced for Portfolio Insights & Reports */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="AI Portfolio Insights & Report"
        analysisButtonText="Portfolio Analysis"
        runAIValidation={runPortfolioAnalysis}
        runCompleteApplicationAnalysis={generatePortfolioReport}
        showChatButton={false}
      >
        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-700">
            <strong>Portfolio Intelligence:</strong> Get AI analysis of {projects.length} projects 
            or generate comprehensive executive reports with what-if scenarios, budget variance analysis, 
            and strategic recommendations for portfolio optimization.
          </p>
        </div>
      </AIAnalysisDialog>
    </section>
  );
}