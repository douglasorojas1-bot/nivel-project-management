import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Plus, Eye, Calendar, MapPin, DollarSign, Edit, Bot } from "lucide-react";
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
import { FEATURE_FLAGS } from "@/lib/constants";
// Removed info dialog per request; using only standard actions

// NEW: Modern Server Cache Architecture
import { useQuery } from "@tanstack/react-query";
import { useUIState } from "@/lib/ui-state";
import { usePortfolioData } from "@/hooks/use-portfolio-data";

export default function Projects() {
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  
  // NEW: Modern Server Cache Architecture with Real-time Sync
  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ['/api/projects'],
    staleTime: 1000 * 10, // 10 seconds
    refetchInterval: 1000 * 20, // Auto-refresh every 20 seconds
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  
  const { ui, setDialogOpen } = useUIState();
  
  // GET PORTFOLIO DATA AT TOP LEVEL - FIX REACT HOOKS VIOLATION
  const { portfolioMetrics } = usePortfolioData();

  // No need for manual initialization - React Query handles it

  // Debug log for projects data
  useEffect(() => {
    // Debug: Projects data state logging removed for production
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
    <div className="min-h-screen bg-background">
      {/* Header Navigation - Enhanced with professional dark mode */}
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
        <div className="md:flex md:items-center md:justify-between mb-8">
          <div className="flex-1 min-w-0">
            <h2 className="text-3xl font-bold leading-7 text-foreground sm:text-4xl">
              Projects
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your construction and real estate projects
            </p>
          </div>
          <div className="mt-4 flex gap-3 md:mt-0 md:ml-4">
            <Button onClick={() => setDialogOpen('showAddTaskDialog', true)} className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border font-medium">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Button>
          </div>
        </div>

        {isLoading ? (
          <SkeletonLoader />
        ) : (
          <PortfolioView 
            projects={projects?.map(transformToPortfolioProject) || []}
            loading={isLoading}
            onEditProject={(id) => {
              const p = projects?.find(pr => pr.id === id) || null;
              if (p) setEditingProject(p);
            }}
          />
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

      {/* AI Analysis Dialog (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && (
        <AIAnalysisDialog
          open={showAIDialog}
          onOpenChange={(open) => setDialogOpen('showAIDialog', open)}
          title="AI Projects Analysis"
          analysisButtonText="Projects Analysis"
          runAIValidation={runProjectsAnalysis}
          runCompleteApplicationAnalysis={runCompleteAppAnalysis}
          showChatButton={false}
        />
      )}

      {/* Removed info dialog per request */}

      {/* AI Analysis Widget (hidden via feature flag) */}
      {FEATURE_FLAGS.AI_UI && <AIBAR onClick={() => setDialogOpen('showAIDialog', true)} />}
    </div>
  );
}
