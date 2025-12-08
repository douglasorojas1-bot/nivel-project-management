import { useState, forwardRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, TrendingUp, TrendingDown, CheckCircle2 } from 'lucide-react';

interface VarianceModalProps {
  projectName: string;
  healthType: 'schedule' | 'budget';
  healthStatus: 'red' | 'yellow' | 'green';
  spi: number;
  cpi: number;
  budget: number;
  progressPercent: number;
  children: React.ReactNode;
}

export const VarianceModal = forwardRef<HTMLDivElement, VarianceModalProps>(function VarianceModal({
  projectName,
  healthType,
  healthStatus,
  spi,
  cpi,
  budget,
  progressPercent,
  children
}, ref) {
  const [open, setOpen] = useState(false);

  const getVarianceAnalysis = () => {
    if (healthType === 'schedule') {
      const scheduleVariance = spi - 1.0;
      const percentBehind = Math.abs(scheduleVariance) * 100;
      
      return {
        title: 'Schedule Performance Analysis',
        metric: `SPI: ${spi.toFixed(2)}`,
        variance: scheduleVariance,
        impact: scheduleVariance < 0 ? 
          `Project is ${percentBehind.toFixed(1)}% behind schedule` :
          `Project is ${percentBehind.toFixed(1)}% ahead of schedule`,
        recommendation: scheduleVariance < -0.3 ? 
          'Critical: Immediate action required. Consider fast-tracking activities, adding resources, or revising timeline.' :
          scheduleVariance < -0.1 ?
          'Moderate: Monitor closely. Review task dependencies and resource allocation.' :
          'Good: Continue current execution plan. Monitor for potential issues.',
        color: scheduleVariance < -0.3 ? 'red' : scheduleVariance < -0.1 ? 'yellow' : 'green'
      };
    } else {
      const costVariance = cpi - 1.0;
      const percentOverBudget = Math.abs(costVariance) * 100;
      const projectedOverrun = budget * Math.abs(costVariance);
      
      return {
        title: 'Budget Performance Analysis', 
        metric: `CPI: ${cpi.toFixed(2)}`,
        variance: costVariance,
        impact: costVariance < 0 ?
          `Project is ${percentOverBudget.toFixed(1)}% over budget (Est. $${projectedOverrun.toLocaleString()} overrun)` :
          `Project is ${percentOverBudget.toFixed(1)}% under budget (Est. $${projectedOverrun.toLocaleString()} savings)`,
        recommendation: costVariance < -0.3 ?
          'Critical: Major budget overrun risk. Review scope, negotiate with vendors, or secure additional funding.' :
          costVariance < -0.1 ?
          'Moderate: Cost overrun detected. Review expenses and optimize resource utilization.' :
          'Good: Budget performance on track. Continue monitoring cost efficiency.',
        color: costVariance < -0.3 ? 'red' : costVariance < -0.1 ? 'yellow' : 'green'
      };
    }
  };

  const analysis = getVarianceAnalysis();
  
  const getIcon = (color: string) => {
    switch (color) {
      case 'red': return <AlertTriangle className="h-5 w-5 text-red-600" />;
      case 'yellow': return <TrendingDown className="h-5 w-5 text-yellow-600" />;
      case 'green': return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      default: return <TrendingUp className="h-5 w-5 text-blue-600" />;
    }
  };

  const getBadgeVariant = (color: string) => {
    switch (color) {
      case 'red': return 'destructive';
      case 'yellow': return 'secondary';
      case 'green': return 'default';
      default: return 'outline';
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <div ref={ref}>
          {children}
        </div>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            {getIcon(analysis.color)}
            {analysis.title} - {projectName}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Performance Metric */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center justify-between">
                Current Performance
                <Badge variant={getBadgeVariant(analysis.color)}>
                  {analysis.metric}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 mb-2">{analysis.impact}</p>
              <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Project Progress:</span>
                    <div className="font-semibold">{progressPercent}%</div>
                  </div>
                  <div>
                    <span className="text-gray-600">Budget:</span>
                    <div className="font-semibold">${budget.toLocaleString()}</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Variance Impact */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Variance Impact</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <span className="font-medium">Variance from Baseline:</span>
                  <span className={`font-bold ${
                    analysis.variance < -0.1 ? 'text-red-600' : 
                    analysis.variance < 0.1 ? 'text-yellow-600' : 'text-green-600'
                  }`}>
                    {analysis.variance > 0 ? '+' : ''}{(analysis.variance * 100).toFixed(1)}%
                  </span>
                </div>
                
                {healthType === 'budget' && (
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <span className="font-medium">Projected Final Cost:</span>
                    <span className="font-bold text-yellow-700">
                      ${(budget / cpi).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Recommendations */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Executive Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed">{analysis.recommendation}</p>
              
              {analysis.color === 'red' && (
                <div className="mt-3 p-3 bg-red-50 border-l-4 border-red-400 rounded">
                  <p className="text-sm text-red-700 font-medium">
                    <strong>Action Required:</strong> This variance requires immediate attention 
                    and may impact project success if not addressed promptly.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
});