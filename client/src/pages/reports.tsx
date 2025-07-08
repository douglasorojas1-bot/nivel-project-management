import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText, Calendar, TrendingUp, ChevronLeft } from "lucide-react";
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
        {/* Project Selection Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard/1">
                <Button variant="ghost" size="sm" className="text-gray-600 hover:text-gray-900">
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Back to Dashboard
                </Button>
              </Link>
              <div className="h-6 w-px bg-gray-300"></div>
              <div className="flex items-center gap-3">
                <span className="text-lg font-semibold text-gray-900">Project Reports:</span>
                <Select value={selectedProject.toString()} onValueChange={(value) => setSelectedProject(parseInt(value))}>
                  <SelectTrigger className="w-[300px] h-10 border-2 border-blue-200 bg-blue-50 hover:bg-blue-100 focus:border-blue-500">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects?.map((proj: any) => (
                      <SelectItem key={proj.id} value={proj.id.toString()}>
                        {proj.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex space-x-3">
              <Button variant="outline" className="bg-[#2094f3] text-[#ffffff]" onClick={() => generateReport('pdf')}>
                <Download className="mr-2 h-4 w-4" />
                Export PDF
              </Button>
              <Button variant="outline" className="bg-[#e3fcec]" onClick={() => generateReport('excel')}>
                <FileText className="mr-2 h-4 w-4" />
                Export Excel
              </Button>
            </div>
          </div>
        </div>

        {/* Reports Title */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold leading-7 text-gray-900 sm:text-4xl">
            Reports
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Comprehensive project reporting and analytics for {project?.name}
          </p>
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