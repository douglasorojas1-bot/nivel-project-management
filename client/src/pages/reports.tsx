import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, FileText, Calendar, TrendingUp, AlertTriangle } from "lucide-react";
import { calculateEarnedValue, formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { CashFlowForecast } from "@/components/cash-flow-forecast";
import { WhatIfScenario } from "@/components/what-if-scenario";

export default function Reports() {
  const [selectedProject, setSelectedProject] = useState<number>(1);
  
  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ['/api/projects'],
  });

  const { data: dashboardData, isLoading: dashboardLoading } = useQuery({
    queryKey: [`/api/projects/${selectedProject}/dashboard`],
    enabled: !!selectedProject,
  });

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

  const metrics = dashboardData?.tasks ? calculateEarnedValue(dashboardData.tasks) : null;
  const project = dashboardData?.project;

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
              {projects?.map((proj: any) => (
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
        ) : project && metrics ? (
          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="summary">Project Summary</TabsTrigger>
              <TabsTrigger value="cashflow">Cash Flow</TabsTrigger>
              <TabsTrigger value="whatif">What-If Analysis</TabsTrigger>
              <TabsTrigger value="exports">Export Reports</TabsTrigger>
            </TabsList>
            
            <TabsContent value="summary" className="mt-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Project Summary */}
            <Card>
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

            {/* Financial Performance */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <TrendingUp className="mr-2 h-5 w-5" />
                  Financial Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="p-3 bg-blue-50 rounded-lg">
                      <div className="text-sm font-medium text-gray-500">Planned Value</div>
                      <div className="text-lg font-semibold text-blue-600">
                        {formatCurrency(metrics.plannedValue)}
                      </div>
                    </div>
                    <div className="p-3 bg-green-50 rounded-lg">
                      <div className="text-sm font-medium text-gray-500">Earned Value</div>
                      <div className="text-lg font-semibold text-green-600">
                        {formatCurrency(metrics.earnedValue)}
                      </div>
                    </div>
                    <div className="p-3 bg-red-50 rounded-lg">
                      <div className="text-sm font-medium text-gray-500">Actual Cost</div>
                      <div className="text-lg font-semibold text-red-600">
                        {formatCurrency(metrics.actualCost)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 border rounded-lg">
                      <div className="text-sm font-medium text-gray-500">Schedule Performance</div>
                      <div className={`text-lg font-semibold ${
                        metrics.schedulePerformanceIndex >= 0.9 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {metrics.schedulePerformanceIndex.toFixed(2)}
                      </div>
                      <div className="text-xs text-gray-500">
                        {metrics.scheduleVariance >= 0 ? 'Ahead of' : 'Behind'} schedule
                      </div>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <div className="text-sm font-medium text-gray-500">Cost Performance</div>
                      <div className={`text-lg font-semibold ${
                        metrics.costPerformanceIndex >= 0.9 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {metrics.costPerformanceIndex.toFixed(2)}
                      </div>
                      <div className="text-xs text-gray-500">
                        {metrics.costVariance >= 0 ? 'Under' : 'Over'} budget
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
              </div>
            </TabsContent>
            
            <TabsContent value="cashflow" className="mt-6">
              <CashFlowForecast 
                tasks={dashboardData.tasks} 
                projectStartDate={project.startDate}
                projectEndDate={project.endDate}
              />
            </TabsContent>
            
            <TabsContent value="whatif" className="mt-6">
              <WhatIfScenario 
                tasks={dashboardData.tasks}
                projectEndDate={project.endDate}
              />
            </TabsContent>
            
            <TabsContent value="exports" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>Export Options</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Button variant="outline" onClick={() => generateReport('excel')} className="h-20">
                      <div className="text-center">
                        <FileText className="h-6 w-6 mx-auto mb-2" />
                        <div>Excel Report</div>
                        <div className="text-xs text-gray-500">Detailed data analysis</div>
                      </div>
                    </Button>
                    <Button onClick={() => generateReport('pdf')} className="h-20">
                      <div className="text-center">
                        <Download className="h-6 w-6 mx-auto mb-2" />
                        <div>PDF Report</div>
                        <div className="text-xs text-gray-200">Executive summary</div>
                      </div>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        ) : null}
      </main>
    </div>
  );
}