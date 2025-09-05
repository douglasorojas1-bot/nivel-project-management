import { useState, useEffect, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { 
  TrendingUp, 
  CheckCircle2, 
  Download, 
  FileText, 
  AlertTriangle 
} from 'lucide-react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import Navigation from '@/components/navigation';
import { ThemeToggle } from '@/components/theme-toggle';

export function Reports() {
  const [selectedProject, setSelectedProject] = useState(1);
  const [showPerformanceDashboard, setShowPerformanceDashboard] = useState(true);

  // Sample project query
  const { data: projects } = useQuery({
    queryKey: ['/api/projects'],
    enabled: true
  });

  const { data: project } = useQuery({
    queryKey: ['/api/projects', selectedProject],
    enabled: !!selectedProject
  });

  const { data: tasks } = useQuery({
    queryKey: ['/api/tasks', selectedProject],
    enabled: !!selectedProject
  });

  // Basic calculations
  const spi = 0.95;
  const cpi = 1.02;
  const scheduleVariance = -5000;
  const costVariance = 2000;
  const earnedValue = 450000;
  const earnedValuePercentage = 65;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">Astrolabe</h1>
              </Link>
              <Navigation />
            </div>
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Page Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Project Analytics & Reports</h1>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Link href="/dashboard/1" className="hover:text-foreground transition-colors">
                  Dashboard
                </Link>
                <span>/</span>
                <span className="text-foreground font-medium">Reports</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export Report
            </Button>
          </div>
        </div>

        {/* Performance Dashboard */}
        {showPerformanceDashboard && (
          <div className="mb-8">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Executive Performance Dashboard
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Schedule Performance */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Schedule Performance</span>
                      <span className="text-xs bg-blue-100 px-2 py-1 rounded-full text-blue-700 font-medium">
                        SPI: {spi.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-foreground mb-1">
                      {spi >= 0.95 ? 'On Track' : spi >= 0.8 ? 'At Risk' : 'Critical Delay'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {scheduleVariance > 0 ? 
                        `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} ahead` : 
                        scheduleVariance < 0 ? 
                        `$${Math.round(Math.abs(scheduleVariance)).toLocaleString()} behind` : 
                        'on schedule'
                      }
                    </div>
                  </div>

                  {/* Cost Performance */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                      <span className="text-xs bg-teal-100 px-2 py-1 rounded-full text-teal-700 font-medium">
                        CPI: {cpi.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-foreground mb-1">
                      {cpi >= 0.95 ? 'On Budget' : cpi >= 0.8 ? 'Over Budget' : 'Critical Overrun'}
                    </div>
                    <div className="text-xs text-gray-500">
                      {costVariance > 0 ? 
                        `$${Math.round(Math.abs(costVariance)).toLocaleString()} under budget` : 
                        costVariance < 0 ? 
                        `$${Math.round(Math.abs(costVariance)).toLocaleString()} over budget` : 
                        'on budget'
                      }
                    </div>
                  </div>

                  {/* Project Progress */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-violet-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Project Progress</span>
                    </div>
                    <div className="text-lg font-bold text-foreground mb-1">
                      {earnedValuePercentage}% Complete
                    </div>
                    <div className="text-xs text-gray-500">
                      EV: {earnedValue ? Math.round(earnedValue).toLocaleString() : '0'} of {(project as any)?.totalBudget ? parseInt((project as any).totalBudget).toLocaleString() : '0'}
                    </div>
                  </div>

                  {/* Risk Level */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-green-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Risk Level</span>
                      <span className="text-xs px-2 py-1 rounded-full font-medium bg-green-100 text-green-700">
                        LOW
                      </span>
                    </div>
                    <div className="text-lg font-bold text-foreground mb-1">
                      LOW
                    </div>
                    <div className="text-xs text-gray-500">
                      Schedule: 95% • Cost: 102%
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Placeholder for other report sections */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Cash Flow Forecast</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-gray-500">Chart component would go here</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Performance Trends</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-gray-500">Trends chart would go here</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
