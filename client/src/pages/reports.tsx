import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, FileText, Calendar, TrendingUp, AlertTriangle } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { CashFlowForecast } from "@/components/cash-flow-forecast";
import { useProjectData } from "@/hooks/use-project-data";

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  
  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ['/api/projects'],
  });

  // Use centralized data hook for complete synchronization
  const {
    project,
    tasks,
    isLoading: dashboardLoading,
    earnedValueMetrics
  } = useProjectData(selectedProject);

  const generateReport = (format: 'pdf' | 'excel') => {
    console.log(`Generating ${format.toUpperCase()} report for project ${selectedProject}`);
    // This would integrate with a report generation service
  };

  if (projectsLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="bg-white shadow-sm border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16">
              <div className="flex items-center">
                <Link href="/">
                  <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectSync</h1>
                </Link>
                <nav className="hidden md:ml-8 md:flex md:space-x-8">
                  <Link href="/">
                    <a className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                      Dashboard
                    </a>
                  </Link>
                  <Link href="/projects">
                    <a className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                      Projects
                    </a>
                  </Link>
                  <a href="#" className="text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium">
                    Reports
                  </a>
                </nav>
              </div>
              <div className="flex items-center space-x-4">
                <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                  <span className="text-white text-sm font-medium">JD</span>
                </div>
              </div>
            </div>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Skeleton className="h-32 w-full mb-8" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </main>
      </div>
    );
  }

  // Metrics are now calculated in the centralized hook

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Navigation */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectSync</h1>
              </Link>
              <nav className="hidden md:ml-8 md:flex md:space-x-8">
                <Link href="/" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                  Dashboard
                </Link>
                <Link href="/projects" className="text-gray-500 hover:text-gray-700 px-1 pb-4 text-sm font-medium">
                  Projects
                </Link>
                <span className="text-blue-600 border-b-2 border-blue-600 px-1 pb-4 text-sm font-medium">
                  Reports
                </span>
              </nav>
            </div>
            <div className="flex items-center space-x-4">
              <div className="h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center">
                <span className="text-white text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="md:flex md:items-center md:justify-between mb-8">
          <div className="flex-1 min-w-0">
            <h2 className="text-3xl font-bold leading-7 text-gray-900 sm:text-4xl">
              Project Reports
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Generate detailed reports for project tracking and stakeholder updates
            </p>
          </div>
          <div className="mt-4 flex space-x-3 md:mt-0 md:ml-4">
            <Button variant="outline" onClick={() => generateReport('excel')}>
              <FileText className="mr-2 h-4 w-4" />
              Excel Report
            </Button>
            <Button onClick={() => generateReport('pdf')}>
              <Download className="mr-2 h-4 w-4" />
              PDF Report
            </Button>
          </div>
        </div>

        {/* Project Selection */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Select Project</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {Array.isArray(projects) && projects.map((proj: any) => (
                <div
                  key={proj.id}
                  className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                    selectedProject === proj.id 
                      ? 'border-blue-500 bg-blue-50' 
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedProject(proj.id)}
                >
                  <h3 className="font-medium text-gray-900">{proj.name}</h3>
                  <p className="text-sm text-gray-500 mt-1">{proj.location}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {dashboardLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : project ? (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center">
                <FileText className="mr-2 h-5 w-5" />
                Project Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
                  <p className="text-gray-600">{project.description}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Start Date</dt>
                    <dd className="text-sm text-gray-900">{formatDate(project.startDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">End Date</dt>
                    <dd className="text-sm text-gray-900">{formatDate(project.endDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Total Budget</dt>
                    <dd className="text-sm text-gray-900">{formatCurrency(parseFloat(project.totalBudget))}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500">Location</dt>
                    <dd className="text-sm text-gray-900">{project.location}</dd>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Performance Metrics Cards */}
        {project && tasks && earnedValueMetrics && !dashboardLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* Planned Value Card */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                  <Calendar className="mr-2 h-4 w-4" />
                  Planned Value (PV)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {formatCurrency(earnedValueMetrics.plannedValue || 0)}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Budget for scheduled work
                </p>
              </CardContent>
            </Card>

            {/* Earned Value Card */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Earned Value (EV)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(earnedValueMetrics.earnedValue || 0)}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Value of completed work
                </p>
              </CardContent>
            </Card>

            {/* Actual Cost Card */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                  <span className="mr-2">💰</span>
                  Actual Cost (AC)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {formatCurrency(earnedValueMetrics.actualCost || 0)}
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Actual money spent
                </p>
              </CardContent>
            </Card>

            {/* Performance Index Card */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600 flex items-center">
                  <AlertTriangle className="mr-2 h-4 w-4" />
                  Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">SPI:</span>
                    <span className={`text-sm font-semibold ${(earnedValueMetrics.schedulePerformanceIndex || 0) >= 0.9 ? 'text-green-600' : 'text-red-600'}`}>
                      {(earnedValueMetrics.schedulePerformanceIndex || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">CPI:</span>
                    <span className={`text-sm font-semibold ${(earnedValueMetrics.costPerformanceIndex || 0) >= 0.9 ? 'text-green-600' : 'text-red-600'}`}>
                      {(earnedValueMetrics.costPerformanceIndex || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}

        {/* Cash Flow Forecast */}
        {project && tasks && !dashboardLoading ? (
          <div className="mt-8">
            <CashFlowForecast 
              tasks={tasks}
              projectStartDate={project.startDate}
              projectEndDate={project.endDate}
            />
          </div>
        ) : null}
      </main>
    </div>
  );
}