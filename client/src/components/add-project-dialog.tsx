import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { InsertProjectInput, projectBaseSchema } from "@shared/schema";
import { Building2, Calendar as CalendarIcon, MapPin, DollarSign, Plus, Info, Link2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { saveProjectId } from "@/lib/project-validation";

const PHASE_OPTIONS = ["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"] as const;

// Task schema for inline task creation
const taskSchema = z.object({
  name: z.string().min(1, "Activity name is required"),
  description: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  estimatedCost: z.string().optional(),
  contractor: z.string().optional(),
  subcontractor: z.string().optional(),
  phase: z.enum(["Planning", "Demolition", "Structural", "MEP", "Finishes", "Other"]).default("Other"),
});

/**
 * Form schema that EXTENDS the shared insertProjectSchema.
 * insertProjectSchema is a ZodEffects, so unwrap with innerType() before extending.
 */
const addProjectFormSchema = projectBaseSchema
  .extend({
    // Override to make optional in form (auto-generated from address fields if empty)
    description: z.string().max(1000, "Description too long").optional(),
    location: z.string().max(255, "Location too long").optional(),
    // UI-specific fields not in the shared schema
    address: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    zipCode: z.string().optional(),
    client: z.string().optional(),
    tasks: z.array(taskSchema).optional(),
  })
  .refine((data: any) => {
    if (!data.endDate || !data.startDate) return true;
    return data.endDate > data.startDate;
  }, {
    message: "End date must be after start date",
    path: ["endDate"],
  });

type TaskFormValue = z.infer<typeof taskSchema>;
type AddProjectFormValues = z.infer<typeof addProjectFormSchema> & {
  description?: string;
  location?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  client?: string;
  tasks: TaskFormValue[];
};

interface AddProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AddProjectDialog({ open, onOpenChange }: AddProjectDialogProps) {
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const form = useForm<AddProjectFormValues>({
    resolver: zodResolver(addProjectFormSchema),
    defaultValues: {
      name: "",
      description: "",
      location: "",
      address: "",
      city: "",
      state: "",
      zipCode: "",
      client: "",
      startDate: undefined,
      endDate: undefined,
      totalBudget: "",
      tasks: [] as TaskFormValue[],
    },
  });

  const { fields, append, remove } = useFieldArray<AddProjectFormValues, "tasks">({
    control: form.control,
    name: "tasks",
  });

  // Seed one empty task row when opening to make the section discoverable
  useEffect(() => {
    if (open && fields.length === 0) {
      append({
        name: "",
        description: "",
        startDate: "",
        endDate: "",
        estimatedCost: "",
        contractor: "",
        subcontractor: "",
        phase: "Other",
      });
    }
  }, [open, fields.length, append]);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      form.reset();
    }
  }, [open, form]);

  const createProjectMutation = useMutation({
    mutationFn: async (projectData: InsertProjectInput) => {
      const response = await apiRequest("POST", "/api/projects", projectData);

      if (!response.ok) {
        const errorData = await response.json();
        console.error("API Error Response:", errorData);
        throw new Error(
          errorData.details
            ? errorData.details.map((d: any) => `${d.field}: ${d.message}`).join(", ")
            : errorData.error || "Unknown error"
        );
      }

      return response.json();
    },
    onSuccess: async (created: any, variables: InsertProjectInput) => {
      try {
        // Attach client field if provided
        const formValues = form.getValues();
        const clientName =
          typeof formValues.client === "string" ? formValues.client.trim() : "";
        if (clientName) {
          await apiRequest("PATCH", `/api/projects/${created.id}`, { client: clientName });
        }
        // Create tasks in one request to avoid sequential roundtrips
        const tasks: TaskFormValue[] = (formValues.tasks ?? []) as TaskFormValue[];
        const batchTasks = tasks
          .filter((t) => t.name.trim().length > 0)
          .map((t) => ({
            name: t.name,
            description: t.description || "",
            startDate:
              t.startDate ||
              format(formValues.startDate ?? new Date(), "yyyy-MM-dd"),
            endDate:
              t.endDate ||
              format(formValues.endDate ?? new Date(), "yyyy-MM-dd"),
            estimatedCost: String(t.estimatedCost || "0"),
            actualCost: "0",
            progressPercent: 0,
            contractor: t.contractor || "",
            subcontractor: t.subcontractor || "",
            phase: t.phase || "Other",
          }));

        if (batchTasks.length > 0) {
          await apiRequest("POST", `/api/projects/${created.id}/tasks/batch`, {
            tasks: batchTasks,
          });
        }
      } catch (e) {
        console.error("Post-create actions failed", e);
      }
      await queryClient.invalidateQueries({
        predicate: (query) => {
          const head = query.queryKey[0];
          return typeof head === "string" && head.startsWith("/api/projects");
        },
      });
      await queryClient.refetchQueries({
        predicate: (query) => {
          const head = query.queryKey[0];
          return typeof head === "string" && head.startsWith("/api/projects");
        },
        type: "active",
      });
      saveProjectId(created.id);
      toast({
        title: "Project Created",
        description: "Project created successfully",
        variant: "success",
      });
      form.reset();
      onOpenChange(false);
      navigate(`/schedule/${created.id}`);
    },
    onError: (error: any) => {
      console.error("Project creation error:", error);
      let errorMessage = "Failed to create project";
      if (error?.message) {
        errorMessage = error.message;
      }
      toast({
        title: "Update Failed",
        description: `Update Failed: ${errorMessage}`,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: AddProjectFormValues) => {
    // Build description from location fields if main description is empty
    let finalDescription = data.description || "";
    if (!finalDescription.trim()) {
      const locationParts = [data.address, data.city, data.state, data.zipCode].filter(Boolean);
      finalDescription =
        locationParts.length > 0
          ? `Project located at ${locationParts.join(", ")}`
          : "Construction/Real estate project";
    }

    // Build location from location field or address components
    let finalLocation = data.location || "";
    if (!finalLocation.trim()) {
      const locationParts = [data.address, data.city, data.state].filter(Boolean);
      finalLocation = locationParts.length > 0 ? locationParts.join(", ") : "TBD";
    }

    const projectData = {
      name: data.name,
      description: finalDescription,
      startDate: format(data.startDate, "yyyy-MM-dd"),
      endDate: format(data.endDate, "yyyy-MM-dd"),
      totalBudget: data.totalBudget,
      location: finalLocation,
    } as InsertProjectInput;

    console.log("Sending project data:", projectData);
    createProjectMutation.mutate(projectData);
  };

  // Calculate project duration
  const watchStartDate = form.watch("startDate");
  const watchEndDate = form.watch("endDate");

  const getProjectDuration = () => {
    if (watchStartDate && watchEndDate) {
      const diffTime = Math.abs(watchEndDate.getTime() - watchStartDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    }
    return 0;
  };

  const formatCurrency = (amount: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(parseFloat(amount) || 0);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
        {/* Enhanced Header Section */}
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
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Basic Information Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-blue-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Basic Information</h3>
                </div>

                <div className="space-y-3">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          Project Name
                          <span className="text-red-500">*</span>
                          <Info className="h-3 w-3 text-muted-foreground" />
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Brooklyn Heights Renovation, Manhattan Office Complex"
                            className="mt-1 rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">
                          Description <span className="text-muted-foreground">(Optional)</span>
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Provide project overview, scope, or special requirements..."
                            className="resize-none h-20 text-sm mt-1"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          Auto-generated from location if left empty
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          Project Site Location
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Brooklyn Heights, Manhattan Midtown"
                            className="mt-1 rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          High-level site location or area name
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Address Details Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-green-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Address Details</h3>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Street Address</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="123 Main Street"
                            className="rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">City</FormLabel>
                          <FormControl>
                          <Input
                            placeholder="New York"
                            className="rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">State</FormLabel>
                          <FormControl>
                          <Input
                            placeholder="NY"
                            className="rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="zipCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-sm font-medium">ZIP Code</FormLabel>
                          <FormControl>
                          <Input
                            placeholder="10001"
                            className="rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="client"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium">Client Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., ABC Construction Company"
                            className="mt-1 rounded-full"
                            {...field}
                            value={field.value ?? ""}
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          Optional - client or company name for this project
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* Schedule & Budget Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-1 w-8 bg-purple-500 rounded"></div>
                  <h3 className="text-sm font-semibold text-foreground">Schedule & Budget</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                          Start Date
                          <span className="text-red-500">*</span>
                        </FormLabel>
                        <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full justify-start text-left font-normal rounded-full",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {field.value ? format(field.value, "MMM dd, yyyy") : <span>Pick a date</span>}
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={(date) => {
                                field.onChange(date);
                                setStartDateOpen(false);
                              }}
                              disabled={(date) => date < new Date("1900-01-01")}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-sm font-medium flex items-center gap-2">
                          <CalendarIcon className="w-4 h-4" />
                          End Date *
                        </FormLabel>
                        <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  "w-full justify-start text-left font-normal rounded-full",
                                  !field.value && "text-muted-foreground"
                                )}
                              >
                                <CalendarIcon className="mr-2 h-4 w-4" />
                                {field.value ? format(field.value, "MMM dd, yyyy") : <span>Pick a date</span>}
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={(date) => {
                                field.onChange(date);
                                setEndDateOpen(false);
                              }}
                              disabled={(date) =>
                                date < new Date("1900-01-01") ||
                                (watchStartDate ? date < watchStartDate : false)
                              }
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="totalBudget"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-medium flex items-center gap-2">
                        <DollarSign className="w-4 h-4" />
                        Total Budget *
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            className="pl-8 rounded-full"
                            {...field}
                          />
                          <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        </div>
                      </FormControl>
                      {field.value && (
                        <FormDescription className="text-sm mt-1">
                          Budget: {formatCurrency(field.value)}
                        </FormDescription>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* Enhanced Tasks Section */}
              <div className="border border-gray-200 p-4 rounded-lg">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-medium text-gray-700">Project Activities</h3>
                    {fields.length > 0 && (
                      <p className="text-xs text-gray-500 mt-1">
                        {fields.length} activity{fields.length !== 1 ? "ies" : "y"} added
                      </p>
                    )}
                    {fields.length > 0 && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mt-2 flex items-start gap-2">
                        <Link2 className="h-3.5 w-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-blue-700">
                          After creating your project, set task dependencies (predecessors) from the Schedule page to enable CPM scheduling and critical path analysis.
                        </p>
                      </div>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      append({
                        name: "",
                        description: "",
                        startDate: watchStartDate ? format(watchStartDate, "yyyy-MM-dd") : "",
                        endDate: watchEndDate ? format(watchEndDate, "yyyy-MM-dd") : "",
                        estimatedCost: "",
                        contractor: "",
                        subcontractor: "",
                        phase: "Other",
                      })
                    }
                    className="rounded-full px-4 py-2 text-xs border-gray-300 hover:bg-gray-50"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add Activity
                  </Button>
                </div>
                <div className="space-y-3">
                  {fields.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <div className="text-sm mb-2">No activities added yet</div>
                      <div className="text-xs">Activities help organize project phases and track progress</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {/* Task Summary for many tasks */}
                      {fields.length > 3 && (
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                          <div className="flex items-center justify-between">
                            <div className="text-sm font-medium text-blue-700">{fields.length} Activities Added</div>
                            <div className="text-xs text-blue-600">
                              {fields.filter((t) => form.watch(`tasks.${fields.indexOf(t)}.name`)?.trim()).length} named
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="max-h-80 overflow-y-auto space-y-2 pr-2">
                        {fields.map((field, idx) => (
                          <div key={field.id} className="bg-white border border-gray-200 rounded-lg p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-medium text-gray-500">Activity {idx + 1}</div>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="rounded-full px-2 py-1 text-xs border-gray-300 h-6"
                                onClick={() => remove(idx)}
                              >
                                ×
                              </Button>
                            </div>
                            <FormField
                              control={form.control}
                              name={`tasks.${idx}.name`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormControl>
                                    <Input
                                      placeholder="Activity name"
                                      className="font-medium rounded-full text-sm"
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <FormField
                                control={form.control}
                                name={`tasks.${idx}.startDate`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        type="date"
                                        className="rounded-full text-xs"
                                        placeholder="Start date"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name={`tasks.${idx}.endDate`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        type="date"
                                        className="rounded-full text-xs"
                                        placeholder="End date"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <FormField
                                control={form.control}
                                name={`tasks.${idx}.estimatedCost`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        type="number"
                                        step="0.01"
                                        placeholder="Budget"
                                        className="rounded-full text-xs"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name={`tasks.${idx}.contractor`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        placeholder="Contractor"
                                        className="rounded-full text-xs"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <FormField
                                control={form.control}
                                name={`tasks.${idx}.subcontractor`}
                                render={({ field }) => (
                                  <FormItem>
                                    <FormControl>
                                      <Input
                                        placeholder="Subcontractor"
                                        className="rounded-full text-xs"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                              <FormField
                                control={form.control}
                                name={`tasks.${idx}.phase`}
                                render={({ field }) => (
                                  <FormItem>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                      <FormControl>
                                        <SelectTrigger className="rounded-full text-xs h-9">
                                          <SelectValue placeholder="Trade / Phase" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent align="end">
                                        {PHASE_OPTIONS.map((phase) => (
                                          <SelectItem key={phase} value={phase} className="text-xs">
                                            {phase}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>
                            <FormField
                              control={form.control}
                              name={`tasks.${idx}.description`}
                              render={({ field }) => (
                                <FormItem>
                                  <FormControl>
                                    <Input
                                      placeholder="Description (optional)"
                                      className="rounded-full text-xs"
                                      {...field}
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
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
                      backgroundColor: "rgba(96, 165, 250, 0.15)",
                      borderColor: "rgba(96, 165, 250, 0.3)",
                      color: "#1e40af",
                    }}
                  >
                    {createProjectMutation.isPending ? "Creating..." : "Create Project"}
                  </Button>
                </div>
              </div>
            </form>
          </Form>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
