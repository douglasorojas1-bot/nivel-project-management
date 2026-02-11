import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { STORAGE_KEYS } from "@/lib/constants";
import { Project } from "@shared/schema";
import { Building2, Calendar, MapPin, DollarSign, FileText, Link2, ArrowRight, Trash2 } from "lucide-react";

interface EditProjectDialogProps {
  project: Project | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditProjectDialog({ project, open, onOpenChange }: EditProjectDialogProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startDate: '',
    endDate: '',
    totalBudget: '',
    location: '',
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Populate form when project changes
  useEffect(() => {
    if (project) {
      setFormData({
        name: project.name || '',
        description: project.description || '',
        startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
        endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
        totalBudget: project.totalBudget || '',
        location: project.location || '',
      });
    }
  }, [project]);

  const updateProjectMutation = useMutation({
    mutationFn: async (projectData: Partial<Project>) => {
      const response = await apiRequest(
        'PATCH',
        `/api/projects/${project?.id}`,
        projectData
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${project?.id}/dashboard`] });
      toast({
        title: "Project Updated",
        description: "Project updated successfully",
        variant: "success",
      });
      onOpenChange(false);
    },
    onError: (error: any) => {
      const message = error?.message ?? "Unable to update project";
      toast({
        title: "Update Failed",
        description: `Update Failed: ${message}`,
        variant: "destructive",
      });
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async () => {
      if (!project?.id) {
        throw new Error("Project not found");
      }
      const response = await apiRequest("DELETE", `/api/projects/${project.id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${project?.id}/dashboard`] });
      try {
        const selected = window.localStorage.getItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
        if (selected && Number.parseInt(selected, 10) === project?.id) {
          window.localStorage.removeItem(STORAGE_KEYS.SELECTED_PROJECT_ID);
        }
      } catch (error) {
        console.warn("Failed to clear selected project cache after delete:", error);
      }
      toast({
        title: "Project Deleted",
        description: "Project deleted successfully",
        variant: "success",
      });
      onOpenChange(false);
    },
    onError: (error: any) => {
      const message = error?.message ?? "Unable to delete project";
      toast({
        title: "Delete Failed",
        description: `Delete Failed: ${message}`,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.startDate || !formData.endDate || !formData.totalBudget) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    updateProjectMutation.mutate({
      name: formData.name,
      description: formData.description || '',
      startDate: new Date(formData.startDate),
      endDate: new Date(formData.endDate),
      totalBudget: formData.totalBudget,
      location: formData.location || '',
    });
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleDeleteProject = () => {
    if (!project) return;
    const confirmed = window.confirm(
      `Delete "${project.name}"? This action cannot be undone and will remove all associated project data.`,
    );
    if (!confirmed) return;
    deleteProjectMutation.mutate();
  };

  const getProjectStatus = () => {
    if (!project) return { label: "Unknown", color: "bg-gray-100 text-gray-800" };
    
    const now = new Date();
    const startDate = new Date(project.startDate);
    const endDate = new Date(project.endDate);
    
    if (now < startDate) {
      return { label: "Scheduled", color: "bg-blue-100 text-blue-800" };
    } else if (now > endDate) {
      return { label: "Completed", color: "bg-green-100 text-green-800" };
    } else {
      return { label: "Active", color: "bg-yellow-100 text-yellow-800" };
    }
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(parseFloat(amount) || 0);
  };

  const status = getProjectStatus();

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        {/* Sticky Header */}
        <div
          className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-6 pr-16"
          style={{ borderBottom: "2px solid #3b82f6" }}
        >
          <DrawerHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <DrawerTitle className="text-xl font-semibold">Edit Project</DrawerTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Update project details, schedule, and budget
                  </p>
                </div>
              </div>
              <Badge className={`${status.color} text-xs`}>{status.label}</Badge>
            </div>
          </DrawerHeader>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 pb-20">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Project Information Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-blue-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Project Information</h3>
              </div>

              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-sm font-medium">
                    Project Name <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    placeholder="e.g., Brooklyn Heights Renovation"
                    required
                    className="font-medium rounded-full"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description" className="text-sm font-medium flex items-center gap-2">
                    <FileText className="w-4 h-4 text-muted-foreground" />
                    Description <span className="text-muted-foreground">(Optional)</span>
                  </Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Provide project overview, scope, or special requirements..."
                    rows={3}
                    className="resize-none h-20 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    Location <span className="text-muted-foreground">(Optional)</span>
                  </Label>
                  <Input
                    id="location"
                    value={formData.location}
                    onChange={(e) => handleInputChange('location', e.target.value)}
                    placeholder="e.g., Brooklyn Heights, Manhattan Midtown"
                    className="rounded-full"
                  />
                </div>
              </div>
            </div>

            {/* Schedule & Budget Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-green-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Schedule & Budget</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate" className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    Start Date <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => handleInputChange('startDate', e.target.value)}
                    required
                    className="rounded-full"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate" className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    End Date <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => handleInputChange('endDate', e.target.value)}
                    required
                    className="rounded-full"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="totalBudget" className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-muted-foreground" />
                  Total Budget <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    id="totalBudget"
                    type="number"
                    step="0.01"
                    value={formData.totalBudget}
                    onChange={(e) => handleInputChange('totalBudget', e.target.value)}
                    placeholder="0.00"
                    required
                    className="pl-8 rounded-full"
                  />
                  <DollarSign className="absolute left-2.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                </div>
                {formData.totalBudget && (
                  <div className="text-xs text-muted-foreground">
                    Budget: {formatCurrency(formData.totalBudget)}
                  </div>
                )}
              </div>
            </div>

            {/* Activities & Dependencies Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <div className="h-1 w-8 bg-amber-500 rounded"></div>
                <h3 className="text-sm font-semibold text-foreground">Activities & Dependencies</h3>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <div className="flex items-start gap-2 mb-3">
                  <Link2 className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-amber-800">
                    Manage activities, set predecessor relationships, and view the critical path from the project's Schedule page.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full border-amber-300 hover:bg-amber-100 text-amber-800"
                  onClick={() => {
                    onOpenChange(false);
                    window.location.href = '/schedule';
                  }}
                >
                  Go to Schedule
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </form>
        </div>

        {/* Sticky Footer */}
        <div className="sticky bottom-0 bg-background border-t pt-4 pb-6 px-6 mt-auto">
          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="outline"
              onClick={handleDeleteProject}
              disabled={updateProjectMutation.isPending || deleteProjectMutation.isPending}
              className="px-6 rounded-full text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              {deleteProjectMutation.isPending ? "Deleting..." : "Delete Project"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={updateProjectMutation.isPending || deleteProjectMutation.isPending}
              className="px-6 rounded-full"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={updateProjectMutation.isPending || deleteProjectMutation.isPending}
              className="px-6 rounded-full bg-primary hover:bg-primary/90"
            >
              {updateProjectMutation.isPending ? "Updating..." : "Update Project"}
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
