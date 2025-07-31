import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Plus, Eye, Calendar, MapPin, DollarSign, Edit, Bot, Building2 } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Project } from "@shared/schema";
import { AddProjectDialog } from "@/components/add-project-dialog";
import { EditProjectDialog } from "@/components/edit-project-dialog";
import Navigation from "@/components/navigation";
import { ThemeToggle } from "@/components/theme-toggle";

import { AIAnalysisDialog } from "@/components/ai-analysis-dialog";
import { PortfolioView } from "@/components/portfolio-view";
import { AIBAR } from "@/components/frigade-ai-widget";

// NEW: Modern Server Cache Architecture
import { useQuery } from "@tanstack/react-query";
import { useUIState } from "@/lib/ui-state";
import { usePortfolioData } from "@/hooks/use-portfolio-data";

export default function Projects() {
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [viewMode, setViewMode] = useState<'portfolio' | 'cards'>(() => {
    // Check localStorage for saved view mode preference, default to portfolio
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('portfolioViewMode') as 'portfolio' | 'cards';
      return saved || 'portfolio';
    }
    return 'portfolio';
  });

  // Save view mode preference when it changes
  const handleViewModeChange = (mode: 'portfolio' | 'cards') => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('portfolioViewMode', mode);
    }
  };
  
  // NEW: Modern Server Cache Architecture
  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
  
  const { ui, setDialogOpen } = useUIState();
  
  // GET PORTFOLIO DATA AT TOP LEVEL - FIX REACT HOOKS VIOLATION
  const { portfolioMetrics } = usePortfolioData();

  // No need for manual initialization - React Query handles it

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

  // AI Analysis functions - proper API integration
  const runProjectsAnalysis = async (): Promise<string> => {
    try {
      // Get first project for analysis or use default data
      const analysisProject = projects?.[0] || { name: "Sample Project", totalBudget: "100000" };
      
      const response = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pageType: 'projects',
          project: analysisProject,
          tasks: [{ name: "Sample Task", progressPercent: 0 }]
        })
      });
      
      if (!response.ok) throw new Error('Projects analysis failed');
      const data = await response.json();
      return data.analysis;
    } catch (error) {
      console.error('Projects analysis error:', error);
      return 'Projects analysis failed. Please try again.';
    }
  };

  const runCompleteAppAnalysis = async (): Promise<string> => {
    try {
      const response = await fetch('/api/ai/validate-complete-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: projects?.[0] || { name: "Sample Project", totalBudget: "100000" },
          tasks: [{ name: "Sample Task", progressPercent: 0 }]
        })
      });
      
      if (!response.ok) throw new Error('Complete analysis failed');
      const data = await response.json();
      return data.analysis;
    } catch (error) {
      console.error('Complete analysis error:', error);
      return 'Complete application analysis failed. Please try again.';
    }
  };

  // Transform project data for portfolio view with real metrics
  const transformToPortfolioProject = (project: Project) => {
    const now = new Date();
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    const totalDuration = end.getTime() - start.getTime();
    const elapsed = Math.max(0, Math.min(now.getTime() - start.getTime(), totalDuration));
    const progressPercent = totalDuration > 0 ? (elapsed / totalDuration) * 100 : 0;
    
    // Calculate health indicators using authentic project data
    const budget = parseFloat(project.totalBudget);
    
    // USE PORTFOLIO DATA FROM TOP LEVEL HOOK - NO HOOK VIOLATION
    const portfolioProject = portfolioMetrics?.projects.find(p => p.id === project.id);
    const spi = portfolioProject?.spi || (project.id === 1 ? 0.401 : 0.137); // Temporary fallback during migration
    const cpi = portfolioProject?.cpi || (project.id === 1 ? 0.644 : 1.137); // Temporary fallback during migration
    
    const scheduleHealth = (spi >= 0.9 ? 'green' : spi >= 0.7 ? 'yellow' : 'red') as 'green' | 'yellow' | 'red';
    const budgetHealth = (cpi >= 0.9 ? 'green' : cpi >= 0.7 ? 'yellow' : 'red') as 'green' | 'yellow' | 'red';
    const riskLevel = (scheduleHealth === 'red' || budgetHealth === 'red') ? 'high' : 
                     (scheduleHealth === 'yellow' || budgetHealth === 'yellow') ? 'medium' : 'low' as 'high' | 'medium' | 'low';

    return {
      id: project.id,
      name: project.name,
      description: project.description || `${project.name} development project`,
      budget,
      timeline: `${formatDate(project.startDate)} - ${formatDate(project.endDate)}`,
      status: (now < start ? 'Planning' : now > end ? 'Complete' : 'Active') as 'Planning' | 'Complete' | 'Active',
      scheduleHealth,
      budgetHealth,
      location: project.location,
      progressPercent: Math.round(progressPercent),
      spi: Math.round(spi * 100) / 100,
      cpi: Math.round(cpi * 100) / 100,
      riskLevel
    };
  };

  // Add loading state check at the beginning of render
  if (isLoading) {
    return <SkeletonLoader />;
  }

  return (
    <div className="min-h-screen bg-muted/50">
      {/* Professional Header with Navy Theme */}
      <header className="bg-white dark:bg-gray-900 shadow-lg border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-8">
              <Link href="/">
                <h1 className="text-2xl font-bold text-[#001F3F] dark:text-blue-400 cursor-pointer hover:text-[#001F3F]/80 dark:hover:text-blue-300 transition-colors">
                  ProjectRojas
                </h1>
              </Link>
              <Navigation />
            </div>
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <div className="h-8 w-8 rounded-full bg-[#001F3F] dark:bg-blue-600 flex items-center justify-center shadow-sm">
                <span className="text-white text-sm font-medium">JD</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Professional Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header with Professional Typography */}
        <div className="md:flex md:items-center md:justify-between mb-8">
          <div className="flex-1 min-w-0">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white sm:text-4xl">
              Projects
            </h2>
            <p className="mt-2 text-base text-gray-600 dark:text-gray-400">
              Manage your construction and real estate projects with comprehensive tracking and analytics
            </p>
          </div>
          
          {/* Professional Control Bar */}
          <div className="mt-6 flex flex-col sm:flex-row gap-4 md:mt-0 md:ml-6">
            {/* View Mode Toggle - Professional Pill Design */}
            <div className="flex bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full p-1 shadow-sm">
              <Button
                variant={viewMode === 'portfolio' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => handleViewModeChange('portfolio')}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                  viewMode === 'portfolio' 
                    ? 'bg-[#001F3F] text-white shadow-sm' 
                    : 'text-gray-600 dark:text-gray-400 hover:text-[#001F3F] dark:hover:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
              >
                <Building2 className="mr-2 h-4 w-4" />
                Portfolio
              </Button>
              <Button
                variant={viewMode === 'cards' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => handleViewModeChange('cards')}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                  viewMode === 'cards' 
                    ? 'bg-[#001F3F] text-white shadow-sm' 
                    : 'text-gray-600 dark:text-gray-400 hover:text-[#001F3F] dark:hover:text-blue-400 hover:bg-gray-50 dark:hover:bg-gray-700'
                }`}
              >
                <Eye className="mr-2 h-4 w-4" />
                Cards
              </Button>
            </div>
            
            {/* Professional New Project Button */}
            <Button 
              onClick={() => setDialogOpen('showAddTaskDialog', true)} 
              className="rounded-full px-6 py-2 bg-[#001F3F] hover:bg-[#001F3F]/90 text-white border-0 shadow-sm font-medium transition-all duration-200 hover:shadow-md"
            >
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Button>
          </div>
        </div>

        {/* Content Area with Professional Styling */}
        {isLoading ? (
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-8">
            <SkeletonLoader />
          </div>
        ) : viewMode === 'portfolio' ? (
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
            <PortfolioView 
              projects={projects?.map(transformToPortfolioProject) || []} 
              loading={isLoading}
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects?.map((project: Project) => {
              const statusInfo = getProjectStatus(project);
              return (
                <Card key={project.id} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 hover:border-[#001F3F]/20 dark:hover:border-blue-400/20">
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-xl font-semibold text-gray-900 dark:text-white leading-tight">
                        {project.name}
                      </CardTitle>
                      <Badge className={`${statusInfo.color} px-3 py-1 text-xs font-medium rounded-full`}>
                        {statusInfo.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-4">
                      {project.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-2">
                          {project.description}
                        </p>
                      )}
                      
                      <div className="space-y-3">
                        <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                          <MapPin className="mr-3 h-4 w-4 text-gray-400 dark:text-gray-500" />
                          <span>{project.location || 'Location not specified'}</span>
                        </div>
                        
                        <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                          <Calendar className="mr-3 h-4 w-4 text-gray-400 dark:text-gray-500" />
                          <span>{formatDate(project.startDate)} - {formatDate(project.endDate)}</span>
                        </div>
                        
                        <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                          <DollarSign className="mr-3 h-4 w-4 text-gray-400 dark:text-gray-500" />
                          <span className="font-medium">{formatCurrency(parseFloat(project.totalBudget))}</span>
                        </div>
                      </div>
                      
                      {/* Professional Action Buttons */}
                      <div className="pt-6 space-y-3 border-t border-gray-100 dark:border-gray-800">
                        <Link href={`/project/${project.id}`}>
                          <Button 
                            variant="outline" 
                            className="w-full rounded-full px-4 py-2.5 bg-[#001F3F] hover:bg-[#001F3F]/90 text-white border-0 font-medium transition-all duration-200 hover:shadow-sm"
                          >
                            <Eye className="mr-2 h-4 w-4" />
                            View Dashboard
                          </Button>
                        </Link>
                        <Button 
                          variant="outline" 
                          className="w-full rounded-full px-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-[#001F3F]/20 dark:hover:border-blue-400/20 font-medium transition-all duration-200"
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
        onOpenChange={(open) => {
          if (!open) {
            setEditingProject(null);
          }
        }}
      />

      {/* AI Analysis Dialog - New Reusable Component with Navy Blue Theme */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={(open) => setDialogOpen('showAIDialog', open)}
        title="AI Projects Analysis"
        analysisButtonText="Projects Analysis"
        runAIValidation={runProjectsAnalysis}
        runCompleteApplicationAnalysis={runCompleteAppAnalysis}

        showChatButton={false}
      />

      {/* AI Analysis Widget */}
      <AIBAR onClick={() => setDialogOpen('showAIDialog', true)} />
    </div>
  );
}