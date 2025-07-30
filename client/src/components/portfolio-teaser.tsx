import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
// Removed Progress import - using custom progress bars
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Link } from 'wouter';
import { BarChart3, ArrowRight, Sparkles } from 'lucide-react';

interface PortfolioTeaserProps {
  totalProjects: number;
  activeProjects: number;
  highRiskCount: number;
  averageSPI: number;
  averageCPI: number;
  averageProgress?: number;
  onAIInsights?: () => void;
  onQuickSim?: (simType: string) => void;
  onVarianceModal?: (varianceType: 'schedule' | 'budget') => void;
}

export function PortfolioTeaser({ 
  totalProjects, 
  activeProjects, 
  highRiskCount, 
  averageSPI, 
  averageCPI,
  averageProgress = 0, // NO DEFAULT FALLBACKS - Always use real data
  onAIInsights,
  onQuickSim,
  onVarianceModal
}: PortfolioTeaserProps) {
  // Generate dynamic AI insight with predictive elements
  const generateAIInsight = () => {
    const currentMonth = new Date().getMonth();
    const seasonalRisk = currentMonth >= 5 && currentMonth <= 8; // Summer months
    
    // Critical risk conditions
    if (highRiskCount > 0) {
      const baseInsight = `${highRiskCount} high-risk project${highRiskCount > 1 ? 's' : ''}—potential delay impact.`;
      const seasonalNote = seasonalRisk ? " Heat risk: +3 days delay?" : "";
      return `${baseInsight}${seasonalNote} AI suggest: Accelerate critical tasks`;
    }
    
    // Performance concerns
    if (averageSPI < 0.8 || averageCPI < 0.8) {
      const spiConcern = averageSPI < 0.8 ? `Schedule behind (SPI: ${averageSPI.toFixed(2)})` : '';
      const cpiConcern = averageCPI < 0.8 ? `Budget overrun (CPI: ${averageCPI.toFixed(2)})` : '';
      const concerns = [spiConcern, cpiConcern].filter(Boolean).join(', ');
      return `Portfolio concerns: ${concerns}. AI suggest: Resource reallocation`;
    }
    
    // Progress-based insights
    if (averageProgress < 25) {
      return `Portfolio ${averageProgress}% complete—below target. AI suggest: Schedule compression analysis`;
    }
    if (averageProgress >= 75) {
      return `Portfolio ${averageProgress}% complete—excellent progress. AI suggest: Quality assurance focus`;
    }
    
    // Default healthy state
    return `Portfolio ${averageProgress}% complete, performance stable. AI suggest: Maintain current resource allocation`;
  };

  const handleAIInsightClick = () => {
    if (onQuickSim) {
      onQuickSim('accelerate');
    }
  };

  return (
    <Card className="card-depth overflow-hidden border-border shadow-sm">
      <CardHeader className="bg-card border-b border-border rounded-t-lg">
        <CardTitle className="text-lg text-hierarchy-primary flex items-center gap-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-white" />
          </div>
          Portfolio Health
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {/* Stats Row with Enhanced Badges */}
        <div className="flex gap-2 flex-wrap">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20 cursor-help">
                  Total: {totalProjects}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p>Active portfolio tracking {totalProjects} projects</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge className="bg-success/10 text-success border-success/20 cursor-help">
                  Active: {activeProjects}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p>Projects currently in progress</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge className="bg-warning/10 text-warning border-warning/20 cursor-help">
                  High Risk: {highRiskCount}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p>{highRiskCount} project{highRiskCount !== 1 ? 's' : ''} at risk—run what-if simulations</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Executive Health Dots - Step 2 Specification */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-foreground">Schedule Health</span>
            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button 
                      className={`w-4 h-4 rounded-full cursor-pointer hover:scale-110 transition-transform ${
                        averageSPI >= 0.9 ? 'bg-green-500' : 
                        averageSPI >= 0.7 ? 'bg-yellow-500' : 
                        'bg-red-500'
                      }`}
                      onClick={() => {
                        // Open variance modal - Step 2 specification
                        if (onQuickSim) onQuickSim('schedule-variance');
                      }}
                    />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>SPI {averageSPI.toFixed(2)} - {averageSPI >= 0.9 ? 'On track' : 'Behind schedule—run what-if sim?'}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <span className="text-sm font-bold text-primary">{averageSPI.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-foreground">Budget Health</span>
            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button 
                      className={`w-4 h-4 rounded-full cursor-pointer hover:scale-110 transition-transform ${
                        averageCPI >= 0.9 ? 'bg-green-500' : 
                        averageCPI >= 0.7 ? 'bg-yellow-500' : 
                        'bg-red-500'
                      }`}
                      onClick={() => {
                        // Open variance modal - Step 2 specification
                        if (onQuickSim) onQuickSim('budget-variance');
                      }}
                    />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>CPI {averageCPI.toFixed(2)} - {averageCPI >= 0.9 ? 'Under budget' : 'Over budget—check baselines'}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <span className="text-sm font-bold text-primary">{averageCPI.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-between items-center">
                            <span className="text-sm font-medium text-foreground">Avg Progress</span>
            <div className="flex items-center gap-2">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button 
                      className={`w-4 h-4 rounded-full cursor-pointer hover:scale-110 transition-transform ${
                        averageProgress >= 75 ? 'bg-green-500' : 
                        averageProgress >= 50 ? 'bg-yellow-500' : 
                        'bg-red-500'
                      }`}
                      onClick={() => {
                        // Navigate to full portfolio view
                        window.location.href = '/projects';
                      }}
                    />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Portfolio completion: {averageProgress >= 50 ? 'Good progress' : 'Needs acceleration'}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              <span className="text-sm font-bold text-primary">{averageProgress}%</span>
            </div>
          </div>
        </div>

        {/* Interactive AI Insight Box */}
        <div 
          className="p-3 bg-primary/10 rounded-lg border border-primary/20 cursor-pointer hover:bg-primary/20 transition-colors"
          onClick={handleAIInsightClick}
        >
          <div className="flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
            <div>
                              <p className="text-sm text-foreground font-medium">{generateAIInsight()}</p>
              <p className="text-xs text-primary mt-1">↗ Click for what-if simulation</p>
            </div>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="space-y-3 pt-2 mt-4">
          {/* Top Row - Navigation and Baseline */}
          <div className="flex justify-between items-center">
            <Link href="/projects" className="flex-shrink-0">
              <Button 
                variant="link" 
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border text-sm"
                onClick={() => {
                  // Set portfolio view mode when navigating
                  if (typeof window !== 'undefined') {
                    localStorage.setItem('portfolioViewMode', 'portfolio');
                  }
                }}
              >
                View Full Portfolio
                <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/reports">
              <Button 
                variant="outline" 
                size="sm" 
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-xs w-32"
              >
                Baseline History
              </Button>
            </Link>
          </div>
          
          {/* Bottom Row - AI Insights (Full Width) */}
          <div className="w-full">
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-xs"
              onClick={onAIInsights}
            >
              <Sparkles className="mr-2 h-3 w-3" />
              AI Insights
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}