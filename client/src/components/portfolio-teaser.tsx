import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Link } from 'wouter';
import { Building2, ArrowRight, ExternalLink } from 'lucide-react';

interface PortfolioTeaserProps {
  totalProjects: number;
  activeProjects: number;
  highRiskCount: number;
  averageSPI: number;
  averageCPI: number;
}

const getHealthColor = (value: number, isPerformanceIndex = false) => {
  if (isPerformanceIndex) {
    return value >= 0.9 ? 'bg-green-500' : value >= 0.7 ? 'bg-yellow-500' : 'bg-red-500';
  }
  return value === 0 ? 'bg-green-500' : value <= 2 ? 'bg-yellow-500' : 'bg-red-500';
};

export function PortfolioTeaser({ 
  totalProjects, 
  activeProjects, 
  highRiskCount, 
  averageSPI, 
  averageCPI 
}: PortfolioTeaserProps) {
  return (
    <Card className="border-2 border-blue-200 hover:border-blue-300 transition-colors">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg text-blue-950">
          <Building2 className="h-5 w-5" />
          Portfolio Health
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Enhanced Portfolio Metrics */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="bg-blue-50 p-3 rounded-lg">
            <span className="text-gray-600 text-xs">Total Projects</span>
            <div className="font-bold text-blue-900 text-xl">{totalProjects}</div>
          </div>
          <div className="bg-green-50 p-3 rounded-lg">
            <span className="text-gray-600 text-xs">Active Projects</span>
            <div className="font-bold text-green-900 text-xl">{activeProjects}</div>
          </div>
        </div>

        {/* Enhanced Health Indicators with Performance Cards */}
        <div className="space-y-3">
          <TooltipProvider>
            <div className="bg-white border rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">Schedule Performance</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-2 cursor-help">
                      <div className={`w-4 h-4 rounded-full ${getHealthColor(averageSPI, true)}`} />
                      <span className="text-lg font-bold text-blue-900">{averageSPI.toFixed(2)}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{averageSPI >= 1.0 ? 'On or ahead of schedule' : 'Behind schedule'}</p>
                    <p className="text-xs opacity-75">SPI = Earned Value ÷ Planned Value</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full ${averageSPI >= 1.0 ? 'bg-green-500' : averageSPI >= 0.7 ? 'bg-yellow-500' : 'bg-red-500'}`}
                  style={{ width: `${Math.min(averageSPI * 100, 100)}%` }}
                />
              </div>
            </div>
          </TooltipProvider>

          <TooltipProvider>
            <div className="bg-white border rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">Cost Performance</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-2 cursor-help">
                      <div className={`w-4 h-4 rounded-full ${getHealthColor(averageCPI, true)}`} />
                      <span className="text-lg font-bold text-blue-900">{averageCPI.toFixed(2)}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{averageCPI >= 1.0 ? 'Under or on budget' : 'Over budget'}</p>
                    <p className="text-xs opacity-75">CPI = Earned Value ÷ Actual Cost</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full ${averageCPI >= 1.0 ? 'bg-green-500' : averageCPI >= 0.7 ? 'bg-yellow-500' : 'bg-red-500'}`}
                  style={{ width: `${Math.min(averageCPI * 100, 100)}%` }}
                />
              </div>
            </div>
          </TooltipProvider>

          <TooltipProvider>
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-orange-800">High Risk Projects</span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-2 cursor-help">
                      <div className={`w-4 h-4 rounded-full ${getHealthColor(highRiskCount)}`} />
                      <span className="text-lg font-bold text-orange-900">{highRiskCount}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Projects with SPI &lt; 0.7 or CPI &lt; 0.7</p>
                    <p className="text-xs opacity-75">Requiring executive attention</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="text-xs text-orange-600 mt-1">
                {highRiskCount > 0 ? 'Immediate attention required' : 'All projects on track'}
              </div>
            </div>
          </TooltipProvider>
        </div>

        {/* Interactive Buttons */}
        <div className="space-y-2">
          <Link href="/projects">
            <Button 
              variant="outline" 
              className="w-full border-blue-200 hover:border-blue-300 text-blue-950"
              onClick={() => {
                // Set portfolio view mode when navigating
                if (typeof window !== 'undefined') {
                  localStorage.setItem('portfolioViewMode', 'portfolio');
                }
              }}
            >
              View Full Portfolio
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link href="/project/1">
            <Button 
              variant="ghost" 
              size="sm"
              className="w-full text-xs text-blue-700 hover:text-blue-950 hover:bg-blue-50"
            >
              View Dashboard (Detailed EVM)
              <ExternalLink className="ml-2 h-3 w-3" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}