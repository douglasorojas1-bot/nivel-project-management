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
  onAIInsights?: () => void;
}

export function PortfolioTeaser({ 
  totalProjects, 
  activeProjects, 
  highRiskCount, 
  averageSPI, 
  averageCPI,
  onAIInsights
}: PortfolioTeaserProps) {
  // Generate AI insight based on portfolio health
  const generateAIInsight = () => {
    if (highRiskCount > 0) {
      return `${highRiskCount} high-risk—potential delay impact. AI suggest: Accelerate critical tasks`;
    }
    if (averageSPI < 0.8 || averageCPI < 0.8) {
      return "Portfolio performance concerns detected. AI suggest: Resource reallocation";
    }
    return "Portfolio health stable. AI suggest: Maintain current resource allocation";
  };

  return (
    <Card className="w-full max-w-[320px] border-2 border-blue-200 hover:border-blue-300 transition-colors">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg text-blue-950">
          <BarChart3 className="h-5 w-5" />
          Portfolio Health
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stats Row with Badges */}
        <div className="flex gap-2 flex-wrap">
          <Badge variant="secondary" className="bg-blue-100 text-blue-900 border-blue-200">
            Total: {totalProjects}
          </Badge>
          <Badge variant="secondary" className="bg-green-100 text-green-900 border-green-200">
            Active: {activeProjects}
          </Badge>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge variant="secondary" className="bg-orange-100 text-orange-900 border-orange-200 cursor-help">
                  High Risk: {highRiskCount}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p>{highRiskCount} project{highRiskCount !== 1 ? 's' : ''} at risk—simulate fixes</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* Performance Bars */}
        <div className="space-y-3">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="cursor-help">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-gray-700">Schedule (SPI)</span>
                    <span className="text-sm font-bold text-blue-900">{averageSPI.toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all ${
                        averageSPI >= 0.9 ? 'bg-green-500' : 
                        averageSPI >= 0.7 ? 'bg-yellow-500' : 
                        'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(averageSPI * 100, 100)}%` }}
                    />
                  </div>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{averageSPI >= 0.9 ? 'On track' : 'Behind—run what-if?'}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="cursor-help">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-sm font-medium text-gray-700">Cost (CPI)</span>
                    <span className="text-sm font-bold text-blue-900">{averageCPI.toFixed(2)}</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full transition-all ${
                        averageCPI >= 0.9 ? 'bg-green-500' : 
                        averageCPI >= 0.7 ? 'bg-yellow-500' : 
                        'bg-red-500'
                      }`}
                      style={{ width: `${Math.min(averageCPI * 100, 100)}%` }}
                    />
                  </div>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{averageCPI >= 0.9 ? 'Under budget' : 'Overrun—check baselines'}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {/* AI Insight Box */}
        <div className="p-3 bg-gray-100 rounded-lg border">
          <div className="flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-purple-600 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-gray-700">{generateAIInsight()}</p>
          </div>
        </div>

        {/* Actions Footer */}
        <div className="flex justify-between items-center pt-2">
          <Link href="/projects">
            <Button 
              variant="link" 
              className="text-blue-700 hover:text-blue-950 p-0 h-auto font-medium"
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
          <Button 
            variant="outline" 
            size="sm" 
            className="text-blue-950 border-blue-200 hover:border-blue-300 hover:bg-blue-50"
            onClick={onAIInsights}
          >
            <Sparkles className="mr-1 h-4 w-4" />
            AI Insights
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}