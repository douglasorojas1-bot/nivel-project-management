import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { InsertProjectInput } from "@shared/schema";
import { Building2, Calendar as CalendarIcon, MapPin, DollarSign, FileText, Plus, Settings, ChevronDown, Info, AlertCircle, X } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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
    address: '',
    city: '',
    state: '',
    zipCode: '',
    client: ''
  });
  
  const [validationErrors, setValidationErrors] = useState<{[key: string]: string}>({});
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [tasks, setTasks] = useState<any[]>([]);
  const phaseOptions = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"];

  // Seed one empty task row when opening to make the section discoverable
  useEffect(() => {
    if (open && tasks.length === 0) {
      setTasks([{
        name: '',
        description: '',
        startDate: formData.startDate,
        endDate: formData.endDate,
        estimatedCost: '',
        actualCost: '',
        progressPercent: 0,
        contractor: '',
        subcontractor: '',
        phase: 'Other'
      }]);
    }
  }, [open]);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Form validation
  const validateForm = () => {
    const errors: {[key: string]: string} = {};
    
    if (!formData.name.trim()) {
      errors.name = 'Project name is required';
    }
    
    if (!formData.startDate) {
      errors.startDate = 'Start date is required';
    }
    
    if (!formData.endDate) {
      errors.endDate = 'End date is required';
    }
    
    if (formData.startDate && formData.endDate && new Date(formData.startDate) >= new Date(formData.endDate)) {
      errors.endDate = 'End date must be after start date';
    }
    
    if (!formData.totalBudget || parseFloat(formData.totalBudget) <= 0) {
      errors.totalBudget = 'Budget must be greater than 0';
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const createProjectMutation = useMutation({
    mutationFn: async (projectData: InsertProjectInput) => {
      const response = await apiRequest(
        'POST',
        '/api/projects',
        projectData
      );
      
      if (!response.ok) {
        const errorData = await response.json();
        console.error('API Error Response:', errorData);
        throw new Error(errorData.details ? 
          errorData.details.map((d: any) => `${d.field}: ${d.message}`).join(', ') :
          errorData.error || 'Unknown error'
        );
      }
      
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
            subcontractor: t.subcontractor || '',
            phase: t.phase || 'Other'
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
        address: '',
        city: '',
        state: '',
        zipCode: '',
        client: ''
      });
      setTasks([]);
      onOpenChange(false);
    },
    onError: (error: any) => {
      console.error('Project creation error:', error);
      let errorMessage = "Failed to create project";
      if (error?.message) {
        errorMessage = error.message;
      }
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      toast({
        title: "Validation Error",
        description: "Please fix the errors before creating the project",
        variant: "destructive",
      });
      return;
    }

    // Build description from location fields if main description is empty
    let finalDescription = formData.description;
    if (!finalDescription.trim()) {
      const locationParts = [formData.address, formData.city, formData.state, formData.zipCode].filter(Boolean);
      finalDescription = locationParts.length > 0 
        ? `Project located at ${locationParts.join(', ')}`
        : 'Construction/Real estate project';
    }

    // Build location from location field or address components
    let finalLocation = formData.location;
    if (!finalLocation.trim()) {
      const locationParts = [formData.address, formData.city, formData.state].filter(Boolean);
      finalLocation = locationParts.length > 0 
        ? locationParts.join(', ')
        : 'TBD';
    }

    const projectData = {
      name: formData.name,
      description: finalDescription,
      startDate: formData.startDate,
      endDate: formData.endDate,
      totalBudget: formData.totalBudget,
      location: finalLocation,
    };
    
    console.log('Sending project data:', projectData);
    createProjectMutation.mutate(projectData);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear validation error when user starts typing
    if (validationErrors[field]) {
      setValidationErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Calculate project duration
  const getProjectDuration = () => {
    if (formData.startDate && formData.endDate) {
      const start = new Date(formData.startDate);
      const end = new Date(formData.endDate);
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    }
    return 0;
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
        {/* Enhanced Header Section */}
        <div className="sticky top-0 bg-background pb-4 mb-6 z-10 pt-6 pl-6 pr-16" style={{borderBottom: '2px solid #3b82f6'}}>
          <DrawerHeader className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <DrawerTitle className="text-xl font-semibold">Create New Project</DrawerTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Set up a new construction or real estate project with comprehensive planning
                  </p>
                </div>
              </div>
              <Badge variant="outline" className="text-xs">
                New Project
              </Badge>
            </div>
          </DrawerHeader>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-20">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-1 w-8 bg-blue-500 rounded"></div>
              <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
            </div>
            
            <div className="space-y-3">
              <div>
                <Label htmlFor="name" className="text-sm font-medium flex items-center gap-2">
                  Project Name 
                  <span className="text-red-500">*</span>
                  <Info className="h-3 w-3 text-muted-foreground" />
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="e.g., Brooklyn Heights Renovation, Manhattan Office Complex"
                  className={`mt-1 rounded-full ${validationErrors.name ? 'border-red-500 focus:border-red-500' : ''}`}
                />
                {validationErrors.name && (
                  <div className="flex items-center gap-1 mt-1 text-sm text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {validationErrors.name}
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="description" className="text-sm font-medium">
                  Description <span className="text-muted-foreground">(Optional)</span>
                </Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  placeholder="Provide project overview, scope, or special requirements..."
                  className="resize-none h-20 text-sm mt-1"
                />
                <div className="text-xs text-muted-foreground mt-1">
                  Auto-generated from location if left empty
                </div>
              </div>

              <div>
                <Label htmlFor="location" className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  Project Site Location
                </Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => handleInputChange('location', e.target.value)}
                  placeholder="e.g., Brooklyn Heights, Manhattan Midtown"
                  className="mt-1 rounded-full"
                />
                <div className="text-xs text-muted-foreground mt-1">
                  High-level site location or area name
                </div>
              </div>
            </div>
          </div>

          {/* Address Details Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-1 w-8 bg-green-500 rounded"></div>
              <h3 className="text-sm font-semibold text-foreground">Address Details</h3>
            </div>
            
            <div className="grid grid-cols-1 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-sm font-medium">Street Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => handleInputChange('address', e.target.value)}
                    placeholder="123 Main Street"
                    className="rounded-full"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-2">
                    <Label htmlFor="city" className="text-sm font-medium">City</Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e) => handleInputChange('city', e.target.value)}
                      placeholder="New York"
                      className="rounded-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state" className="text-sm font-medium">State</Label>
                    <Input
                      id="state"
                      value={formData.state}
                      onChange={(e) => handleInputChange('state', e.target.value)}
                      placeholder="NY"
                      className="rounded-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="zipCode" className="text-sm font-medium">ZIP Code</Label>
                    <Input
                      id="zipCode"
                      value={formData.zipCode}
                      onChange={(e) => handleInputChange('zipCode', e.target.value)}
                      placeholder="10001"
                      className="rounded-full"
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="client" className="text-sm font-medium">Client Name</Label>
                  <Input
                    id="client"
                    value={formData.client}
                    onChange={(e) => handleInputChange('client', e.target.value)}
                    placeholder="e.g., ABC Construction Company"
                    className="mt-1 rounded-full"
                  />
                  <div className="text-xs text-muted-foreground">
                    Optional - client or company name for this project
                  </div>
                </div>
            </div>
          </div>

          {/* Schedule & Budget Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="h-1 w-8 bg-purple-500 rounded"></div>
              <h3 className="text-sm font-semibold text-foreground">Schedule & Budget</h3>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate" className="text-sm font-medium flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  Start Date 
                  <span className="text-red-500">*</span>
                </Label>
                <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal rounded-full",
                        !formData.startDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.startDate ? (
                        format(new Date(formData.startDate), "MMM dd, yyyy")
                      ) : (
                        <span>Pick a date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.startDate ? new Date(formData.startDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          handleInputChange('startDate', format(date, 'yyyy-MM-dd'));
                          setStartDateOpen(false);
                        }
                      }}
                      disabled={(date) => date < new Date("1900-01-01")}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="endDate" className="text-sm font-medium flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4" />
                  End Date *
                </Label>
                <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal rounded-full",
                        !formData.endDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.endDate ? (
                        format(new Date(formData.endDate), "MMM dd, yyyy")
                      ) : (
                        <span>Pick a date</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.endDate ? new Date(formData.endDate) : undefined}
                      onSelect={(date) => {
                        if (date) {
                          handleInputChange('endDate', format(date, 'yyyy-MM-dd'));
                          setEndDateOpen(false);
                        }
                      }}
                      disabled={(date) => 
                        date < new Date("1900-01-01") || 
                        (formData.startDate ? date < new Date(formData.startDate) : false)
                      }
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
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
                  className="pl-8 rounded-full"
                />
                <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
              {formData.totalBudget && (
                <div className="text-sm text-muted-foreground mt-1">
                  Budget: {formatCurrency(formData.totalBudget)}
                </div>
              )}
            </div>
          </div>

          {/* Enhanced Tasks Section */}
          <div className="border border-gray-200 p-4 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-medium text-gray-700">Project Tasks</h3>
                {tasks.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1">{tasks.length} task{tasks.length !== 1 ? 's' : ''} added</p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTasks(prev => ([
                  ...prev,
                  {
                    name: '',
                    description: '',
                    startDate: formData.startDate,
                    endDate: formData.endDate,
                    estimatedCost: '',
                    actualCost: '',
                    progressPercent: 0,
                    contractor: '',
                    subcontractor: '',
                    phase: 'Other'
                  }
                ]))}
                className="rounded-full px-4 py-2 text-xs border-gray-300 hover:bg-gray-50"
              >
                <Plus className="w-3 h-3 mr-1" />
                Add Task
              </Button>
            </div>
            <div className="space-y-3">
              {tasks.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <div className="text-sm mb-2">No tasks added yet</div>
                  <div className="text-xs">Tasks help organize project phases and track progress</div>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Task Summary for many tasks */}
                  {tasks.length > 3 && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-medium text-blue-700">
                          {tasks.length} Tasks Added
                        </div>
                        <div className="text-xs text-blue-600">
                          {tasks.filter(t => t.name.trim()).length} named
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="max-h-80 overflow-y-auto space-y-2 pr-2">
                    {tasks.map((t, idx) => (
                      <div key={idx} className="bg-white border border-gray-200 rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-medium text-gray-500">Task {idx + 1}</div>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            className="rounded-full px-2 py-1 text-xs border-gray-300 h-6" 
                            onClick={() => setTasks(a=>a.filter((_,i)=>i!==idx))}
                          >
                            ×
                          </Button>
                        </div>
                        <Input 
                          value={t.name} 
                          onChange={e=>{ const v=e.target.value; setTasks(a=>a.map((x,i)=>i===idx?{...x,name:v}:x)); }} 
                          placeholder="Task name"
                          className="font-medium rounded-full text-sm"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Input 
                            type="date" 
                            value={t.startDate} 
                            onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,startDate:e.target.value}:x))} 
                            className="rounded-full text-xs"
                            placeholder="Start date"
                          />
                          <Input 
                            type="date" 
                            value={t.endDate} 
                            onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,endDate:e.target.value}:x))} 
                            className="rounded-full text-xs"
                            placeholder="End date"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Input 
                            type="number" 
                            step="0.01" 
                            value={t.estimatedCost} 
                            onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,estimatedCost:e.target.value}:x))} 
                            placeholder="Budget" 
                            className="rounded-full text-xs"
                          />
                          <Input 
                            value={t.contractor} 
                            onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,contractor:e.target.value}:x))} 
                            placeholder="Contractor" 
                            className="rounded-full text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            value={t.subcontractor}
                            onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,subcontractor:e.target.value}:x))}
                            placeholder="Subcontractor"
                            className="rounded-full text-xs"
                          />
                          <Select
                            value={t.phase || "Other"}
                            onValueChange={(value) => setTasks(a => a.map((x,i)=>i===idx?{...x,phase:value}:x))}
                          >
                            <SelectTrigger className="rounded-full text-xs h-9">
                              <SelectValue placeholder="Trade / Phase" />
                            </SelectTrigger>
                            <SelectContent align="end">
                              {phaseOptions.map((phase) => (
                                <SelectItem key={phase} value={phase} className="text-xs">
                                  {phase}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <Input 
                          value={t.description} 
                          onChange={e=>setTasks(a=>a.map((x,i)=>i===idx?{...x,description:e.target.value}:x))} 
                          placeholder="Description (optional)" 
                          className="rounded-full text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons - Pill shaped */}
          <div className="border border-gray-200 p-4 rounded-lg">
            <div className="flex justify-end space-x-3">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => onOpenChange(false)}
                disabled={createProjectMutation.isPending}
                className="rounded-full px-6 py-2 border-gray-300 hover:bg-gray-50"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={createProjectMutation.isPending}
                className="rounded-full px-6 py-2" 
                style={{
                  backgroundColor: 'rgba(96, 165, 250, 0.15)',
                  borderColor: 'rgba(96, 165, 250, 0.3)',
                  color: '#1e40af'
                }}
              >
                {createProjectMutation.isPending ? "Creating..." : "Create Project"}
              </Button>
            </div>
          </div>
        </form>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
