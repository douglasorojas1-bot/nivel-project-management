import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Plus, Eye, Calendar, MapPin, DollarSign, Edit, Bot, Loader2, BarChart3, Zap } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Project } from "@shared/schema";
import { AddProjectDialog } from "@/components/add-project-dialog";
import { EditProjectDialog } from "@/components/edit-project-dialog";
import { Navigation } from "@/components/navigation";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// NEW: Import comprehensive SOT system
import { 
  useSOTProjectData, 
  useSOTUIState, 
  syncDataWithServer, 
  loadAllProjects, 
  testSOTIntegration 
} from "@/lib/sot-integration";

export default function Projects() {
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  
  // NEW: Use comprehensive SOT system for ALL data and UI state
  const {
    projects,
    currentProject,
    tasks,
    earnedValueMetrics,
    scheduleMetrics,
    reportsData,
    ui,
    isLoading,
    lastUpdateTime,
    syncData,
    forceRefresh
  } = useSOTProjectData();

  const {
    ui: uiState,
    setDialogOpen,
    setCurrentPage
  } = useSOTUIState();

  // Initialize with server data
  useEffect(() => {
    console.log('🔍 Projects page loading - calling loadAllProjects()');
    loadAllProjects(); // Load all projects for Projects page
    setCurrentPage('projects');
  }, []);

  // Debug log for projects data
  useEffect(() => {
    console.log('📋 Projects data state:', {
      projects: projects || [],
      projectCount: projects?.length || 0,
      isLoading,
      timestamp: new Date()
    });
  }, [projects, isLoading]);

  // Derived state from SOT
  const showAddProjectDialog = ui.showAddTaskDialog; // Reuse dialog state for projects
  const showAIDialog = ui.showAIDialog;

  const getProjectStatus = (project: Project) => {
    const now = new Date();
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    
    if (now < start) return { status: 'upcoming', color: 'bg-primary/10 text-primary border-primary/20' };
    if (now > end) return { status: 'completed', color: 'bg-success/10 text-success border-success/20' };
    return { status: 'active', color: 'bg-warning/10 text-warning border-warning/20' };
  };

  // AI Analysis Functions
  const runAIValidation = async () => {
    setAiLoading(true);
    setDialogOpen('showAIDialog', true);
    setAiAnalysis("");
    
    try {
      // First fetch the project data needed for analysis
      const projectResponse = await fetch('/api/projects/1/dashboard');
      if (!projectResponse.ok) {
        throw new Error('Failed to fetch project data');
      }
      const projectData = await projectResponse.json();
      
      const response = await fetch('/api/ai/validate-dashboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: 1,
          currentPage: 'projects',
          project: projectData.project,
          tasks: projectData.tasks,
          earnedValueMetrics: projectData.earnedValueMetrics
        }),
      });
      
      if (!response.ok) {
        throw new Error('AI validation failed');
      }
      
      const data = await response.json();
      setAiAnalysis(data.analysis);
    } catch (error) {
      console.error('AI validation error:', error);
      setAiAnalysis("AI validation failed. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const runCompleteApplicationAnalysis = async () => {
    setAiLoading(true);
    setDialogOpen('showAIDialog', true);
    setAiAnalysis("");
    
    console.log('🔍 Complete Application Analysis - Starting from Projects page...');
    
    try {
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId: 1,
          currentPage: 'projects'
        }),
      });
      
      if (!response.ok) {
        throw new Error('Complete application analysis failed');
      }
      
      const data = await response.json();
      setAiAnalysis(data.analysis);
    } catch (error) {
      console.error('Complete application analysis error:', error);
      setAiAnalysis("Complete application analysis failed. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  // Add loading state check at the beginning of render
  if (isLoading) {
    return <SkeletonLoader />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header Navigation - Enhanced with professional dark mode */}
      <header className="bg-card shadow-medium border-b border-border backdrop-blur-sm">
        <div className="max-w-none mx-12 sm:mx-16 lg:mx-18">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link href="/">
                <h1 className="text-2xl font-bold text-primary cursor-pointer hover:text-primary/90 transition-colors">ProjectRojas</h1>
              </Link>
              <Navigation currentPage="projects" projectId={1} />
            </div>
            <div className="flex items-center space-x-4">
              <Button
                onClick={runCompleteApplicationAnalysis}
                className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg px-4 py-2"
                disabled={aiLoading}
              >
                {aiLoading ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Bot className="h-4 w-4 mr-2" />
                )}
                AI Analysis
              </Button>
              <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center shadow-soft">
                <span className="text-primary-foreground text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-none mx-12 sm:mx-16 lg:mx-18 py-8">
        <div className="md:flex md:items-center md:justify-between mb-8">
          <div className="flex-1 min-w-0">
            <h2 className="text-3xl font-bold leading-7 text-foreground sm:text-4xl">
              Projects
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your construction and real estate projects
            </p>
          </div>
          <div className="mt-4 flex md:mt-0 md:ml-4">
            <Button onClick={() => setDialogOpen('showAddTaskDialog', true)} className="shadow-soft">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Button>
          </div>
        </div>

        {isLoading ? (
          <SkeletonLoader />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects?.map((project: Project) => {
              const statusInfo = getProjectStatus(project);
              return (
                <Card key={project.id} className="card-depth shadow-medium border-border transition-all duration-300">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg text-hierarchy-primary">{project.name}</CardTitle>
                      <Badge className={statusInfo.color}>
                        {statusInfo.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {project.description && (
                        <p className="text-sm text-hierarchy-secondary line-clamp-2">
                          {project.description}
                        </p>
                      )}
                      
                      <div className="flex items-center text-sm text-hierarchy-secondary">
                        <MapPin className="mr-2 h-4 w-4" />
                        {project.location || 'Location not specified'}
                      </div>
                      
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Calendar className="mr-2 h-4 w-4" />
                        {formatDate(project.startDate)} - {formatDate(project.endDate)}
                      </div>
                      
                      <div className="flex items-center text-sm text-muted-foreground">
                        <DollarSign className="mr-2 h-4 w-4" />
                        Budget: {formatCurrency(parseFloat(project.totalBudget))}
                      </div>
                      
                      <div className="pt-4 space-y-2">
                        <Link href={`/project/${project.id}`}>
                          <Button variant="outline" className="w-full btn-secondary-dark">
                            <Eye className="mr-2 h-4 w-4" />
                            View Dashboard
                          </Button>
                        </Link>
                        <Button 
                          variant="ghost" 
                          className="w-full btn-secondary-dark" 
                          onClick={() => setEditingProject(project)}
                        >
                          <Edit className="mr-2 h-4 w-4" />
                          Edit Project
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
      
      <AddProjectDialog 
        open={showAddProjectDialog}
        onOpenChange={(open) => setDialogOpen('showAddTaskDialog', open)}
      />
      
      <EditProjectDialog 
        project={editingProject}
        open={!!editingProject}
        onOpenChange={(open) => !open && setEditingProject(null)}
      />

      {/* AI Analysis Dialog */}
      <Dialog open={showAIDialog} onOpenChange={(open) => setDialogOpen('showAIDialog', open)}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <Bot className="h-5 w-5 mr-2 text-purple-600" />
              AI Project Analysis
            </DialogTitle>
            <div className="flex gap-3 mt-3">
              <Button
                onClick={runAIValidation}
                disabled={aiLoading}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-purple-200 hover:border-purple-300"
              >
                <BarChart3 className="w-4 h-4" />
                Projects Analysis
              </Button>
              <Button
                onClick={runCompleteApplicationAnalysis}
                disabled={aiLoading}
                size="sm"
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white"
              >
                <Zap className="w-4 h-4" />
                Complete App Analysis
              </Button>
            </div>
          </DialogHeader>
          <div className="p-6">
            {aiLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
                <span className="ml-3 text-lg">Claude AI is analyzing your project...</span>
              </div>
            ) : (
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-sm bg-gray-50 p-4 rounded-lg text-gray-900 dark:text-gray-100 font-medium">
                  {aiAnalysis || "Click an analysis button to start comprehensive project validation"}
                </pre>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}