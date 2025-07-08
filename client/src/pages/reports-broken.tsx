import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Download, FileText, Calendar, TrendingUp } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { CashFlowForecast } from "@/components/cash-flow-forecast";
import { useProjectData } from "@/hooks/use-project-data";
import { Navigation } from "@/components/navigation";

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

    // This would integrate with a report generation service
  };

  if (projectsLoading) {
    return <SkeletonLoader />;
  }

  if (dashboardLoading) {
    return <SkeletonLoader />;
  }

  if (!project) {
    return <div className="text-gray-500">No project found</div>;
  }

  return (
    <div className="min-h-screen">
      <header className="bg-white shadow-soft border-b border-gray-200 backdrop-blur-sm bg-white/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="reports" projectId={selectedProject} />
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
              Reports
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Comprehensive project reporting and analytics
            </p>
          </div>
          <div className="mt-4 flex md:mt-0 md:ml-4 space-x-3">
            <Button variant="outline" onClick={() => generateReport('pdf')}>
              <Download className="mr-2 h-4 w-4" />
              Export PDF
            </Button>
            <Button variant="outline" onClick={() => generateReport('excel')}>
              <FileText className="mr-2 h-4 w-4" />
              Export Excel
            </Button>
          </div>
        </div>

        {/* Financial Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Monthly Burn Rate */}
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Monthly Burn Rate</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(earnedValueMetrics?.actualCost / 3 || 0)}
              </div>
              <p className="text-xs text-muted-foreground">
                Average monthly spending
              </p>
            </CardContent>
          </Card>

          {/* Budget Utilization */}
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Budget Utilization</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {project.totalBudget ? Math.round((earnedValueMetrics?.actualCost / parseFloat(project.totalBudget)) * 100) : 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                {formatCurrency(earnedValueMetrics?.actualCost || 0)} of {formatCurrency(parseFloat(project.totalBudget || '0'))} spent
              </p>
            </CardContent>
          </Card>

          {/* Remaining Budget */}
          <Card className="hover:shadow-md transition-shadow cursor-pointer">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Remaining Budget</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCurrency(parseFloat(project.totalBudget || '0') - (earnedValueMetrics?.actualCost || 0))}
              </div>
              <p className="text-xs text-muted-foreground">
                Available project funds
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Project Overview */}
        {project ? (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Project Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="font-medium">Project:</span> {project.name}
                </div>
                <div>
                  <span className="font-medium">Duration:</span> {formatDate(project.startDate)} - {formatDate(project.endDate)}
                </div>
                <div>
                  <span className="font-medium">Location:</span> {project.location}
                </div>
                <div>
                  <span className="font-medium">Total Budget:</span> {formatCurrency(parseFloat(project.totalBudget || '0'))}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}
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
    <div className="min-h-screen">
      {/* Header Navigation */}
      <header className="bg-white shadow-soft border-b border-gray-200 backdrop-blur-sm bg-white/95">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-blue-600 cursor-pointer">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="reports" projectId={selectedProject} />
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



        {/* Cash Flow Forecast */}
        {project && tasks && !dashboardLoading ? (
          <div className="mt-8">
            <CashFlowForecast 
              tasks={tasks}
              projectStartDate={project.startDate}
              projectEndDate={project.endDate}
              projectBudget={parseFloat(project.totalBudget)}
            />
          </div>
        ) : null}
      </main>
    </div>
  );
}