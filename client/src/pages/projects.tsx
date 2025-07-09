import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonLoader } from "@/components/ui/skeleton-loader";
import { Plus, Eye, Calendar, MapPin, DollarSign, Edit } from "lucide-react";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate } from "@/lib/date-utils";
import { Project } from "@shared/schema";
import { AddProjectDialog } from "@/components/add-project-dialog";
import { EditProjectDialog } from "@/components/edit-project-dialog";
import { Navigation } from "@/components/navigation";

export default function Projects() {
  const [showAddProjectDialog, setShowAddProjectDialog] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  
  const { data: projects, isLoading } = useQuery({
    queryKey: ['/api/projects'],
  });

  const getProjectStatus = (project: Project) => {
    const now = new Date();
    const start = new Date(project.startDate);
    const end = new Date(project.endDate);
    
    if (now < start) return { status: 'upcoming', color: 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200' };
    if (now > end) return { status: 'completed', color: 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200' };
    return { status: 'active', color: 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200' };
  };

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
            <Button onClick={() => setShowAddProjectDialog(true)} className="shadow-soft">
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
        onOpenChange={setShowAddProjectDialog}
      />
      
      <EditProjectDialog 
        project={editingProject}
        open={!!editingProject}
        onOpenChange={(open) => !open && setEditingProject(null)}
      />
    </div>
  );
}