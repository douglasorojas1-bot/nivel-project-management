import { useState, useEffect, Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'wouter';
import { Download, TrendingUp, Activity, AlertTriangle, CheckCircle2, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';

function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  const [showPerformanceDashboard, setShowPerformanceDashboard] = useState(false);

  // Basic project query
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

  // Sample metrics for display
  const spi = 0.95;
  const cpi = 1.02;
  const scheduleVariance = -5000;
  const costVariance = 2000;
  const earnedValue = 450000;
  const earnedValuePercentage = 65;

  // Calculate risk level
  const getRiskLevel = () => {
    if (spi < 0.8 || cpi < 0.8) return { level: 'CRITICAL', color: 'red', indicators: ['High risk'] };
    if (spi < 0.95 || cpi < 0.95) return { level: 'HIGH', color: 'orange', indicators: ['Moderate risk'] };
    return { level: 'LOW', color: 'green', indicators: ['Low risk'] };
  };

  const riskLevel = getRiskLevel();

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
            </div>
            <div className="flex items-center space-x-4">
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        {/* Page Header with Export */}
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
              <div className="h-4 w-px bg-border"></div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Project:</span>
                <Select value={selectedProject.toString()} onValueChange={(value) => setSelectedProject(parseInt(value))}>
                  <SelectTrigger className="w-[280px] h-9">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">
                      Active Projects
                    </div>
                    {((projects as any) || [])?.map((proj: any) => (
                      <SelectItem key={proj.id} value={proj.id.toString()} className="py-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-primary" />
                          <span>{proj.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export Report
            </Button>
            <Button 
              variant={showPerformanceDashboard ? "default" : "outline"} 
              size="sm" 
              className="flex items-center gap-2"
              onClick={() => setShowPerformanceDashboard(!showPerformanceDashboard)}
            >
              <Activity className="h-4 w-4" />
              {showPerformanceDashboard ? 'Show Standard View' : 'Performance Intelligence'}
            </Button>
          </div>
        </div>

        {/* Performance Dashboard */}
        {showPerformanceDashboard && (
          <div className="mb-8">
            <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
              <div className="p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Executive Performance Dashboard</h3>
                  <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">
                    Real-time Metrics
                  </span>
                </div>
                <div className="w-full h-px bg-gray-200 mb-4"></div>

                {/* KPI Cards Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Schedule Performance - Blue Accent */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-blue-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Schedule Performance</span>
                      <span className="text-xs bg-blue-100 px-2 py-1 rounded-full text-blue-700 font-medium">
                        SPI: {spi.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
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

                  {/* Cost Performance - Teal Accent */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-teal-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Cost Performance</span>
                      <span className="text-xs bg-teal-100 px-2 py-1 rounded-full text-teal-700 font-medium">
                        CPI: {cpi.toFixed(2)}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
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

                  {/* Project Progress - Purple Accent */}
                  <div className="bg-white border border-gray-200 border-l-4 border-l-violet-500 p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Project Progress</span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {earnedValuePercentage}% Complete
                    </div>
                    <div className="text-xs text-gray-500">
                      EV: {earnedValue ? Math.round(earnedValue).toLocaleString() : '0'} of {project?.totalBudget ? parseInt(project.totalBudget).toLocaleString() : '0'}
                    </div>
                  </div>

                  {/* Risk Level - Conditional Color */}
                  <div className={`bg-white border border-gray-200 border-l-4 ${
                    riskLevel.level === 'CRITICAL' ? 'border-l-red-500' :
                    riskLevel.level === 'HIGH' ? 'border-l-orange-500' :
                    'border-l-green-500'
                  } p-4 rounded-lg shadow-sm min-h-[6rem] flex flex-col cursor-pointer transition-all duration-200 hover:shadow-md hover:scale-105`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-gray-600">Risk Level</span>
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                        riskLevel.level === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                        riskLevel.level === 'HIGH' ? 'bg-orange-100 text-orange-700' :
                        'bg-green-100 text-green-700'
                      }`}>
                        {riskLevel.level}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {riskLevel.level}
                    </div>
                    <div className="text-xs text-gray-500">
                      {riskLevel.indicators.join(' • ')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Report Sections */}
        {!showPerformanceDashboard ? (
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Cash Flow Forecast</h3>
                    <p className="text-sm text-gray-600">Executive cash flow analysis with real-time budget tracking</p>
                  </div>
                </div>
                <span className="text-xs bg-blue-100 px-3 py-1 rounded-full text-blue-700 font-medium">
                  Live Data
                </span>
              </div>
            </div>
            <div className="p-4">
              <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-gray-500">Cash Flow Forecast Chart would be displayed here</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-lg shadow-sm mb-6">
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-100 rounded-lg">
                    <Activity className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Performance Intelligence Dashboard</h3>
                    <p className="text-sm text-gray-600">Advanced analytics with trends and forecasting insights</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs bg-purple-100 px-3 py-1 rounded-full text-purple-700 font-medium">
                    Automated analytics
                  </span>
                </div>
              </div>
            </div>
            <div className="p-4">
              <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                <p className="text-gray-500">Performance Intelligence Chart would be displayed here</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default Reports;