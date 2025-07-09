import { useState, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { CashFlowSkeleton } from "@/components/ui/component-skeletons";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, FileText, Calendar, TrendingUp, ChevronLeft, CheckCircle2 } from "lucide-react";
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
  
  // Log reports page data synchronization
  console.log('📊 Reports Page - Data Sync Check:', {
    projectBudget: parseFloat(project?.totalBudget || '0'),
    tasksCount: tasks.length,
    earnedValueMetrics: earnedValueMetrics
  });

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
    return <div className="text-muted-foreground">No project found</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="reports" projectId={selectedProject} />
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
        {/* Top Bar with Project Selector */}
        <div className="flex items-center justify-between mb-6">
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
                <SelectTrigger className="w-[280px] h-9 form-input-dark">
                  <SelectValue placeholder="Select a project" />
                </SelectTrigger>
                <SelectContent>
                  <div className="px-2 py-1.5 text-xs text-muted-foreground uppercase tracking-wider border-b border-border">
                    Active Projects
                  </div>
                  {projects?.map((proj: any) => (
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
          <div className="flex items-center gap-3">
            <Button variant="outline" className="btn-secondary-dark" onClick={() => generateReport('pdf')}>
              <Download className="mr-2 h-4 w-4" />
              Export PDF
            </Button>
            <Button variant="outline" className="btn-secondary-dark" onClick={() => generateReport('excel')}>
              <FileText className="mr-2 h-4 w-4" />
              Export Excel
            </Button>
          </div>
        </div>

        {/* Page Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Project Reports</h1>
          <p className="text-muted-foreground">
            Comprehensive reporting and analytics for {project?.name || 'selected project'}
          </p>
        </div>



        {/* Project Overview */}
        {project ? (
          <Card className="mb-8 shadow-medium border-border">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-card-foreground">
                <FileText className="h-5 w-5" />
                Project Overview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Project:</span> {project.name}
                </div>
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Duration:</span> {formatDate(project.startDate)} - {formatDate(project.endDate)}
                </div>
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Location:</span> {project.location}
                </div>
                <div className="text-muted-foreground">
                  <span className="font-medium text-card-foreground">Total Budget:</span> {formatCurrency(parseFloat(project.totalBudget || '0'))}
                </div>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Cash Flow Forecast */}
        {project && tasks ? (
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