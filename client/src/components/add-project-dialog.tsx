import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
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

  // Seed one empty task row when opening to make the section discoverable
  useEffect(() => {
    if (open && tasks.length === 0) {
      setTasks([{ name: '', description: '', startDate: formData.startDate, endDate: formData.endDate, estimatedCost: '', actualCost: '', progressPercent: 0, contractor: '', subcontractor: '' }]);
    }
  }, [open]);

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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        {/* Header Section */}
        <div className="p-6 border-b bg-white">
          <DrawerHeader>
            <DrawerTitle className="text-lg font-semibold tracking-tight">Create New Project</DrawerTitle>
          </DrawerHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-20">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Project Information Section */}
          <Card className="shadow-sm border-gray-200">
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-gray-900">Project Information</CardTitle>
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
          <Card className="shadow-sm border-gray-200">
            <CardHeader>
              <CardTitle className="text-sm font-semibold text-gray-900">Schedule & Budget</CardTitle>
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
          <Card className="shadow-sm border-gray-200">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-gray-900">Tasks</CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTasks(prev => ([...prev, { name: '', description: '', startDate: formData.startDate, endDate: formData.endDate, estimatedCost: '', actualCost: '', progressPercent: 0, contractor: '' }]))}
                  className="rounded-md px-3 py-1 text-xs border-gray-300"
                >
                  Add Task
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Column headers */}
              <div className="grid grid-cols-12 gap-2 text-[11px] text-gray-600">
                <div className="col-span-3">Task Name</div>
                <div className="col-span-2">Start</div>
                <div className="col-span-2">End</div>
                <div className="col-span-2">Est. Budget</div>
                <div className="col-span-2">Contractor</div>
                <div className="col-span-1 text-right">Actions</div>
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {tasks.map((t, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                    <Input value={t.name} onChange={e=>{ const v=e.target.value; setTasks(a=>a.map((x,i)=>i===idx?{...x,name:v}:x)); }} placeholder="Task name" className="col-span-3" />
                    <Input type="date" value={t.startDate} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,startDate:e.target.value}:x))} className="col-span-2" />
                    <Input type="date" value={t.endDate} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,endDate:e.target.value}:x))} className="col-span-2" />
                    <Input type="number" step="0.01" value={t.estimatedCost} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,estimatedCost:e.target.value}:x))} placeholder="0.00" className="col-span-2" />
                    <Input value={t.contractor} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,contractor:e.target.value}:x))} placeholder="Company" className="col-span-2" />
                    <div className="col-span-1 flex justify-end">
                      <Button type="button" variant="outline" size="sm" className="px-2 py-1 text-[11px] border-gray-300" onClick={() => setTasks(a=>a.filter((_,i)=>i!==idx))}>Remove</Button>
                    </div>
                    <div className="col-span-12">
                      <Input value={t.description} onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,description:e.target.value}:x))} placeholder="Description (optional)" />
                    </div>
                  </div>
                ))}
                {tasks.length===0 && (<div className="text-xs text-muted-foreground">Add at least one task to continue.</div>)}
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <Card className="shadow-sm border-gray-200">
            <CardContent className="pt-6">
              <div className="flex justify-end space-x-3">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => onOpenChange(false)}
                  disabled={createProjectMutation.isPending}
                  className="rounded-md px-4 py-2 border-gray-300"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createProjectMutation.isPending}
                  className="rounded-md px-4 py-2 border-gray-300"
                >
                  {createProjectMutation.isPending ? "Creating..." : "Create Project"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
