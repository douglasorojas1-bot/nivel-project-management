import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { InsertProject } from "@shared/schema";
import { Building2, Calendar, MapPin, DollarSign, FileText, Plus, Settings } from "lucide-react";

interface AddProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddProjectDialog({ open, onOpenChange }: AddProjectDialogProps) {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startDate: '',
    endDate: '',
    totalBudget: '',
    location: '',
    client: ''
  });
  const [tasks, setTasks] = useState<any[]>([]);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createProjectMutation = useMutation({
    mutationFn: async (projectData: InsertProject) => {
      const response = await apiRequest(
        'POST',
        '/api/projects',
        projectData
      );
      return response.json();
    },
    onSuccess: async (created: any) => {
      try {
        // Attach client field if provided
        if (formData.client) {
          await apiRequest('PATCH', `/api/projects/${created.id}`, { client: formData.client });
        }
        // Create tasks if provided
        for (const t of tasks) {
          const payload = {
            name: t.name,
            description: t.description || '',
            startDate: t.startDate,
            endDate: t.endDate,
            estimatedCost: String(t.estimatedCost || '0'),
            actualCost: String(t.actualCost || '0'),
            progressPercent: t.progressPercent || 0,
            contractor: t.contractor || '',
            subcontractor: t.subcontractor || ''
          };
          await apiRequest('POST', `/api/projects/${created.id}/tasks`, payload);
        }
      } catch (e) {
        console.error('Post-create actions failed', e);
      }
      queryClient.invalidateQueries({ queryKey: ['/api/projects'] });
      toast({
        title: "Success",
        description: "Project created successfully",
      });
      setFormData({
        name: '',
        description: '',
        startDate: '',
        endDate: '',
        totalBudget: '',
        location: '',
        client: ''
      });
      setTasks([]);
      onOpenChange(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to create project",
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

    createProjectMutation.mutate({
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

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(parseFloat(amount) || 0);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        {/* Header Section */}
        <div className="bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 rounded-lg p-6 mb-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 text-xl">
              <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <div>
                <span>Create New Project</span>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className="bg-green-100 text-green-800 text-xs">New Project</Badge>
                  <span className="text-sm text-muted-foreground">Project Management</span>
                </div>
              </div>
            </DialogTitle>
          </DialogHeader>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Project Information Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Project Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium">Project Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="Enter project name"
                  required
                  className="font-medium"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-medium flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  Description
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Project description"
                  rows={3}
                  className="resize-none"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Location
                </Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => handleInputChange('location', e.target.value)}
                  placeholder="Project location"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="client" className="text-sm font-medium">Client</Label>
                <Input
                  id="client"
                  value={formData.client}
                  onChange={(e) => handleInputChange('client', e.target.value)}
                  placeholder="Client name"
                />
              </div>
            </CardContent>
          </Card>

          {/* Schedule & Budget Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Schedule & Budget
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startDate" className="text-sm font-medium">Start Date *</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => handleInputChange('startDate', e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endDate" className="text-sm font-medium">End Date *</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => handleInputChange('endDate', e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="totalBudget" className="text-sm font-medium flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  Total Budget *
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
                    className="pl-8"
                  />
                  <DollarSign className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                </div>
                {formData.totalBudget && (
                  <div className="text-sm text-muted-foreground">
                    Budget: {formatCurrency(formData.totalBudget)}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Tasks Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                Tasks (optional)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={() => setTasks(prev => ([...prev, { name: '', description: '', startDate: formData.startDate, endDate: formData.endDate, estimatedCost: '', actualCost: '', progressPercent: 0, contractor: '', subcontractor: '' }]))} className="rounded-full px-3 py-1 text-xs">Add Task</Button>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {tasks.map((t, idx) => (
                  <div key={idx} className="grid grid-cols-6 gap-2 text-xs items-center">
                    <Input value={t.name} onChange={e=>{ const v=e.target.value; setTasks(a=>a.map((x,i)=>i===idx?{...x,name:v}:x)); }} placeholder="Task name" className="col-span-2" />
                    <Input type="date" value={t.startDate} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,startDate:e.target.value}:x))} />
                    <Input type="date" value={t.endDate} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,endDate:e.target.value}:x))} />
                    <Input type="number" step="0.01" value={t.estimatedCost} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,estimatedCost:e.target.value}:x))} placeholder="Est. $" />
                    <Input value={t.contractor} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,contractor:e.target.value}:x))} placeholder="Contractor/Sub" />
                    <div className="col-span-6 flex gap-2">
                      <Input value={t.subcontractor} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,subcontractor:e.target.value}:x))} placeholder="Subcontractor (optional)" />
                      <Input value={t.description} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,description:e.target.value}:x))} placeholder="Description (optional)" />
                      <Button type="button" variant="ghost" size="sm" onClick={() => setTasks(a=>a.filter((_,i)=>i!==idx))}>Remove</Button>
                    </div>
                  </div>
                ))}
                {tasks.length===0 && (<div className="text-xs text-muted-foreground">No tasks added.</div>)}
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex justify-end space-x-3">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                  disabled={createProjectMutation.isPending}
                  className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createProjectMutation.isPending}
                  className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
                >
                  {createProjectMutation.isPending ? "Creating..." : "Create Project"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </DialogContent>
    </Dialog>
  );
}
