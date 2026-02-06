import { useState, useEffect } from 'react';
import { Link } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { TrendingUp, AlertTriangle, CheckCircle2, Loader2, FlaskConical, X } from 'lucide-react';
import { VarianceModal } from './variance-modal';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { useState as useReactState } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

const DEMO_PROJECT_NAME = "Complete Test Project";

interface ProjectHealth {
  id: number;
  name: string;
  description: string;
  budget: number;
  originalBudget?: number;
  approvedChangeOrders?: number;
  timeline: string;
  status: 'Active' | 'Complete' | 'Planning';
  scheduleHealth: 'red' | 'yellow' | 'green';
  budgetHealth: 'red' | 'yellow' | 'green';
  location?: string;
  progressPercent: number;
  spi: number;
  cpi: number;
  riskLevel: 'low' | 'medium' | 'high';
}

interface PortfolioViewProps {
  projects: ProjectHealth[];
  loading?: boolean;
  onEditProject?: (projectId: number) => void;
}

const formatCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return '$0';
  return `$${Math.round(value).toLocaleString()}`;
};

const getHealthColor = (health: 'red' | 'yellow' | 'green') => {
  switch (health) {
    case 'red': return 'bg-red-500';
    case 'yellow': return 'bg-yellow-500';
    case 'green': return 'bg-green-500';
    default: return 'bg-gray-400';
  }
};

const getStatusVariant = (status: string) => {
  switch (status) {
    case 'Active': return 'default';
    case 'Complete': return 'secondary';
    case 'Planning': return 'outline';
    default: return 'secondary';
  }
};

const getRiskIcon = (riskLevel: 'low' | 'medium' | 'high') => {
  switch (riskLevel) {
    case 'high': return <AlertTriangle className="h-4 w-4 text-red-600" />;
    case 'medium': return <TrendingUp className="h-4 w-4 text-yellow-600" />;
    case 'low': return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    default: return null;
  }
};

export function PortfolioView({ projects, loading = false, onEditProject }: PortfolioViewProps) {
  const [metricInfo, setMetricInfo] = useState<null | 'totalBudget' | 'avgProgress' | 'avgSPI' | 'highRisk'>(null);
  const [infoProject, setInfoProject] = useState<ProjectHealth | null>(null);
  const [dismissingDemo, setDismissingDemo] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleDismissDemo = async (projectId: number) => {
    setDismissingDemo(true);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Sample project removed",
        description: "You're all set to create your own projects.",
      });
    } catch {
      toast({
        title: "Could not remove sample project",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setDismissingDemo(false);
    }
  };

  // Calculate portfolio aggregates
  const portfolioMetrics = {
    totalBudget: projects.reduce((sum, p) => sum + p.budget, 0),
    averageProgress: projects.reduce((sum, p) => sum + p.progressPercent, 0) / (projects.length || 1),
    averageSPI: projects.reduce((sum, p) => sum + p.spi, 0) / (projects.length || 1),
    averageCPI: projects.reduce((sum, p) => sum + p.cpi, 0) / (projects.length || 1),
    highRiskCount: projects.filter(p => p.riskLevel === 'high').length,
    activeProjects: projects.filter(p => p.status === 'Active').length,
    completedProjects: projects.filter(p => p.status === 'Complete').length,
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
          <span className="text-lg">Loading portfolio data...</span>
        </div>
      </div>
    );
  }

  if (projects.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No projects to display.
        </CardContent>
      </Card>
    );
  }

  return (
    <section className="space-y-6">
      {/* Portfolio Header */}
      <div>
        <h2 className="text-2xl font-bold text-blue-950">Multi-Project Portfolio</h2>
        <p className="text-muted-foreground mt-1">
          Executive overview of {projects.length} projects with health indicators
        </p>
      </div>

      {/* Portfolio Metrics Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card onClick={() => setMetricInfo('totalBudget')} className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-4">
            <div className="text-sm text-blue-600 font-medium">Total Portfolio (BAC)</div>
            <div className="text-2xl font-bold text-gray-900">
              {formatCurrency(portfolioMetrics.totalBudget)}
            </div>
          </CardContent>
        </Card>
        <Card onClick={() => setMetricInfo('avgProgress')} className="bg-white border border-gray-200 border-l-4 border-l-teal-500 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-4">
            <div className="text-sm text-teal-600 font-medium">Avg Progress</div>
            <div className="text-2xl font-bold text-gray-900">
              {portfolioMetrics.averageProgress.toFixed(1)}%
            </div>
          </CardContent>
        </Card>
        <Card onClick={() => setMetricInfo('avgSPI')} className="bg-white border border-gray-200 border-l-4 border-l-violet-500 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-4">
            <div className="text-sm text-violet-600 font-medium">Avg SPI</div>
            <div className="text-2xl font-bold text-gray-900">
              {portfolioMetrics.averageSPI.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card onClick={() => setMetricInfo('highRisk')} className="bg-white border border-gray-200 border-l-4 border-l-orange-500 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-4">
            <div className="text-sm text-orange-600 font-medium">High Risk</div>
            <div className="text-2xl font-bold text-gray-900">
              {portfolioMetrics.highRiskCount} projects
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Project Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((project) => {
          const isDemo = project.name === DEMO_PROJECT_NAME;
          return (
          <Card key={project.id} className={`bg-white border rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer mb-6 ${isDemo ? 'border-blue-300 ring-1 ring-blue-200' : 'border-gray-200'}`}>
            {/* Demo project banner */}
            {isDemo && (
              <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-blue-50 border-b border-blue-200 rounded-t-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <FlaskConical className="h-4 w-4 text-blue-600 shrink-0" />
                  <span className="text-xs font-medium text-blue-800 truncate">
                    Sample project — explore Nivel with real data
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDismissDemo(project.id);
                  }}
                  disabled={dismissingDemo}
                  className="flex items-center gap-1 shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100 border border-blue-300 transition-colors disabled:opacity-50"
                >
                  {dismissingDemo ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <X className="h-3 w-3" />
                  )}
                  Dismiss
                </button>
              </div>
            )}
            <CardHeader className="flex flex-row justify-between items-start pb-3 p-4">
              <div className="flex-1">
                <CardTitle className="text-lg font-semibold text-gray-900 mb-1">{project.name}</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant={getStatusVariant(project.status)}>{project.status}</Badge>
                  {getRiskIcon(project.riskLevel)}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-4 pt-0">
              <p className="text-sm text-gray-600 line-clamp-2">{project.description}</p>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Current Approved Budget (BAC)</span>
                  <span className="font-semibold">{formatCurrency(project.budget)}</span>
                </div>
                {project.approvedChangeOrders ? (
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Original + COs</span>
                    <span className="font-medium">
                      {formatCurrency(project.originalBudget ?? project.budget)} {project.approvedChangeOrders >= 0 ? '+' : '–'} {formatCurrency(Math.abs(project.approvedChangeOrders))}
                    </span>
                  </div>
                ) : (
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Original Budget</span>
                    <span className="font-medium">{formatCurrency(project.originalBudget ?? project.budget)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Progress</span>
                  <span className="font-medium">{project.progressPercent}%</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-600">Timeline</span>
                  <span className="font-medium">{project.timeline}</span>
                </div>
                {project.location && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Location:</span>
                    <span className="font-medium">{project.location}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Baseline:</span>
                  <Link
                    href={`/reports?project=${project.id}`}
                    className="text-blue-600 hover:text-blue-800 text-sm underline"
                  >
                    View History
                  </Link>
                </div>
                {/* Removed extra lone View Dashboard button to avoid duplication */}
              </div>

              {/* Health Indicators with Clickable Variance Modals */}
              <div className="flex justify-between items-center pt-2 border-t">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">Schedule:</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <VarianceModal
                          projectName={project.name}
                          healthType="schedule"
                          healthStatus={project.scheduleHealth}
                          spi={project.spi}
                          cpi={project.cpi}
                          budget={project.budget}
                          progressPercent={project.progressPercent}
                        >
                          <div className={`w-3 h-3 rounded-full cursor-pointer hover:scale-110 transition-transform ${getHealthColor(project.scheduleHealth)}`} />
                        </VarianceModal>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>SPI: {project.spi.toFixed(2)} = {project.spi >= 1.0 ? 'On/ahead of schedule' : 'Behind schedule'}</p>
                        <p className="text-xs opacity-75">Click for detailed variance analysis</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <span className="text-xs text-gray-500">SPI: {project.spi.toFixed(2)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">Budget:</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <VarianceModal
                          projectName={project.name}
                          healthType="budget"
                          healthStatus={project.budgetHealth}
                          spi={project.spi}
                          cpi={project.cpi}
                          budget={project.budget}
                          progressPercent={project.progressPercent}
                        >
                          <div className={`w-3 h-3 rounded-full cursor-pointer hover:scale-110 transition-transform ${getHealthColor(project.budgetHealth)}`} />
                        </VarianceModal>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>CPI: {project.cpi.toFixed(2)} = {project.cpi >= 1.0 ? 'Under/on budget' : 'Over budget'}</p>
                        <p className="text-xs opacity-75">Click for detailed variance analysis</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                  <span className="text-xs text-gray-500">CPI: {project.cpi.toFixed(2)}</span>
                </div>
              </div>

              {/* Actions row: View Dashboard, Edit (merged with Info) */}
              <div className="flex items-center justify-end gap-2 pt-3">
                <a href={`/project/${project.id}`}>
                  <button
                    className="rounded-full px-3 py-1.5 border text-xs font-medium hover:bg-opacity-70 transition-colors"
                    style={{
                      backgroundColor: 'rgba(96, 165, 250, 0.15)',
                      borderColor: 'rgba(96, 165, 250, 0.3)',
                      color: '#1e40af'
                    }}
                  >
                    View Dashboard
                  </button>
                </a>
                <button
                  className="rounded-full px-3 py-1.5 border text-xs font-medium hover:bg-opacity-70 transition-colors"
                  style={{
                    backgroundColor: 'rgba(96, 165, 250, 0.15)',
                    borderColor: 'rgba(96, 165, 250, 0.3)',
                    color: '#1e40af'
                  }}
                  onClick={() => { setInfoProject(project); /* start in edit mode flag updated below */ }}
                >
                  Edit Project
                </button>
              </div>
            </CardContent>
          </Card>
          );
        })}
      </div>

      {/* Metric Info Dialog */}
      <Dialog open={metricInfo !== null} onOpenChange={(o) => !o && setMetricInfo(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {metricInfo === 'totalBudget' && 'Total Portfolio Budget'}
              {metricInfo === 'avgProgress' && 'Average Progress'}
              {metricInfo === 'avgSPI' && 'Average SPI'}
              {metricInfo === 'highRisk' && 'High-Risk Projects'}
            </DialogTitle>
            <DialogDescription>
              {metricInfo === 'totalBudget' && (
                <div className="space-y-1">
                  <div>Why you see this: It’s the sum of every project’s Current Approved Budget (original contract + approved change orders).</div>
                  <div className="text-xs text-muted-foreground">Projects counted: {projects.length}. Largest budgets: {
                    projects
                      .slice()
                      .sort((a,b)=>b.budget-a.budget)
                      .slice(0,2)
                      .map(p=>p.name)
                      .join(', ') || 'n/a'}.
                  </div>
                  <div className="mt-2 p-2 bg-gray-50 border rounded text-xs">
                    <div className="font-medium mb-1">Calculation</div>
                    Sum(BACs) = {projects.map(p=>formatCurrency(p.budget)).join(' + ') || '0'} = <span className="font-semibold">{formatCurrency(portfolioMetrics.totalBudget)}</span>
                  </div>
                </div>
              )}
              {metricInfo === 'avgProgress' && (
                <div className="space-y-1">
                  <div>Why you see this: It’s the average completion % across projects.</div>
                  <div className="text-xs text-muted-foreground">Range: {
                    (()=>{
                      if (projects.length===0) return 'n/a';
                      const vals = projects.map(p=>p.progressPercent);
                      return `${Math.min(...vals)}% – ${Math.max(...vals)}%`;
                    })()
                  }.</div>
                  <div className="mt-2 p-2 bg-gray-50 border rounded text-xs">
                    <div className="font-medium mb-1">Calculation</div>
                    Avg(progress) = ({projects.map(p=>`${p.progressPercent}%`).join(' + ')}) / {projects.length || 1} = <span className="font-semibold">{portfolioMetrics.averageProgress.toFixed(1)}%</span>
                  </div>
                </div>
              )}
              {metricInfo === 'avgSPI' && (
                <div className="space-y-1">
                  <div>Why you see this: It’s the average SPI (schedule efficiency) across projects.</div>
                  <div className="text-xs text-muted-foreground">On/ahead of schedule: {projects.filter(p=>p.spi>=1.0).length}. Behind schedule: {projects.filter(p=>p.spi<1.0).length}.</div>
                  <div className="mt-2 p-2 bg-gray-50 border rounded text-xs">
                    <div className="font-medium mb-1">Calculation</div>
                    Avg(SPI) = ({projects.map(p=>p.spi.toFixed(2)).join(' + ')}) / {projects.length || 1} = <span className="font-semibold">{portfolioMetrics.averageSPI.toFixed(2)}</span>
                  </div>
                </div>
              )}
              {metricInfo === 'highRisk' && (
                <div className="space-y-1">
                  <div>Why you see this: Projects flagged as high risk based on schedule/cost signals.</div>
                  <div className="text-xs text-muted-foreground">High-risk examples: {
                    (()=>{
                      const names = projects.filter(p=>p.riskLevel==='high').slice(0,3).map(p=>p.name);
                      return names.length? names.join(', '): 'none';
                    })()
                  }.</div>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      {/* Project Info Drawer with edit capability */}
      <Drawer open={!!infoProject} onOpenChange={(o)=>!o && setInfoProject(null)}>
        <DrawerContent className="max-w-[820px] ml-auto h-[100dvh] flex flex-col">
          <DrawerHeader>
            <DrawerTitle>{infoProject?.name || 'Project Details'}</DrawerTitle>
            <DrawerDescription>Overview and key properties. Edit as needed.</DrawerDescription>
          </DrawerHeader>
          <div className="flex-1 overflow-y-auto px-6 pb-20">
            {infoProject && (
              <ProjectInfoEditor project={infoProject} onClose={() => setInfoProject(null)} />
            )}
          </div>
        </DrawerContent>
      </Drawer>

      {/* Removed project field info dialog per request */}
    </section>
  );
}

// Inline editor component for project info
function ProjectInfoEditor({ project, onClose, startInEdit = false }: { project: any; onClose: () => void; startInEdit?: boolean }) {
  const { toast } = useToast();
  const [editing, setEditing] = useReactState(startInEdit);
  const [loading, setLoading] = useReactState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useReactState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useReactState('');
  const [deleting, setDeleting] = useReactState(false);
  const [form, setForm] = useReactState({
    name: project.name || '',
    location: project.location || '',
    description: project.description || '',
    client: (project.client as string) || '',
    projectManager: (project.projectManager as string) || '',
    notes: (project.notes as string) || '',
    totalBudget: (project.originalBudget ?? project.budget)?.toString() || '',
    startDate: '',
    endDate: ''
  });
  // No inline task editing in drawer per UX; link out to Dashboard tasks

  // Load precise project data (schedule, budget). Tasks not edited here.
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const pRes = await fetch(`/api/projects/${project.id}`);
        const p = await pRes.json();
        if (!mounted) return;
        setForm(prev => ({
          ...prev,
          name: p.name || prev.name,
          location: p.location || prev.location,
          description: p.description || prev.description,
          totalBudget: p.totalBudget?.toString() || prev.totalBudget,
          startDate: p.startDate ? new Date(p.startDate).toISOString().split('T')[0] : prev.startDate,
          endDate: p.endDate ? new Date(p.endDate).toISOString().split('T')[0] : prev.endDate
        }));
      } catch (e) {
        console.error('Failed to load project/tasks', e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [project.id]);

  const onChange = (key: keyof typeof form, value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const handleDiscard = () => {
    setForm({
      name: project.name || '',
      location: project.location || '',
      description: project.description || '',
      client: (project.client as string) || '',
      projectManager: (project.projectManager as string) || '',
      notes: (project.notes as string) || '',
      totalBudget: project.budget?.toString() || '',
      startDate: '',
      endDate: ''
    });
    setEditing(false);
  };

  const handleSave = async () => {
    try {
      const payload: any = {
        name: form.name,
        location: form.location,
        description: form.description,
        client: form.client,
        projectManager: form.projectManager,
        notes: form.notes,
        totalBudget: form.totalBudget,
        startDate: form.startDate,
        endDate: form.endDate
      };
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to update project');

      toast({ title: 'Project updated', description: 'Details were saved successfully.', variant: 'success' });
      setEditing(false);
      onClose();
    } catch (e: any) {
      const message = e?.message ?? 'Unable to update project';
      toast({ title: 'Update Failed', description: `Update Failed: ${message}`, variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    if (deleteConfirmText !== 'DELETE PROJECT') {
      toast({ title: 'Confirmation required', description: 'Please type DELETE PROJECT to confirm deletion.', variant: 'destructive' });
      return;
    }
    
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to delete project');
      }

      toast({ title: 'Project deleted', description: `${project.name} has been permanently deleted.` });
      setShowDeleteConfirm(false);
      onClose();
      // Trigger a refresh of the projects list
      window.location.reload();
    } catch (e: any) {
      toast({ title: 'Delete failed', description: e.message, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-3">
      {loading ? (
        <div className="text-sm text-muted-foreground">Loading project details…</div>
      ) : (
      <div className="grid grid-cols-2 gap-3 text-sm">
        <label className="space-y-1 col-span-2">
          <span className="text-gray-600">Name</span>
          <input disabled={!editing} value={form.name} onChange={e=>onChange('name', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1">
          <span className="text-gray-600">Location</span>
          <input disabled={!editing} value={form.location} onChange={e=>onChange('location', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1">
          <span className="text-gray-600">Project Manager</span>
          <input disabled={!editing} value={form.projectManager} onChange={e=>onChange('projectManager', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1 col-span-2">
          <span className="text-gray-600">Client</span>
          <input disabled={!editing} value={form.client} onChange={e=>onChange('client', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1 col-span-2">
          <span className="text-gray-600">Description / Notes</span>
          <textarea disabled={!editing} value={form.description} onChange={e=>onChange('description', e.target.value)} rows={3} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1 col-span-2">
          <span className="text-gray-600">Additional Notes</span>
          <textarea disabled={!editing} value={form.notes} onChange={e=>onChange('notes', e.target.value)} rows={2} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1">
          <span className="text-gray-600">Start Date</span>
          <input disabled={!editing} type="date" value={form.startDate} onChange={e=>onChange('startDate', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1">
          <span className="text-gray-600">End Date</span>
          <input disabled={!editing} type="date" value={form.endDate} onChange={e=>onChange('endDate', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
        <label className="space-y-1 col-span-2">
          <span className="text-gray-600">Total Budget</span>
          <input disabled={!editing} type="number" step="0.01" value={form.totalBudget} onChange={e=>onChange('totalBudget', e.target.value)} className="w-full border rounded px-2 py-1 disabled:bg-gray-50" />
        </label>
      </div>
      )}

      {/* Tasks CTA */}
      <div className="pt-3 border-t">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Activities</span>
          <a href={`/project/${project.id}`}>
            <button className="rounded-full px-4 py-1.5 border text-xs font-medium" style={{ backgroundColor: 'rgba(96,165,250,0.15)', borderColor: 'rgba(96,165,250,0.3)', color: '#1e40af' }}>View Activities</button>
          </a>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2">
        <button 
          onClick={() => setShowDeleteConfirm(true)} 
          className="rounded-full px-4 py-1.5 border text-xs font-medium" 
          style={{ backgroundColor: 'rgba(239,68,68,0.1)', borderColor: 'rgba(239,68,68,0.3)', color: '#991b1b' }}
          data-testid="button-delete-project"
        >
          Delete Project
        </button>
        <div className="flex items-center gap-2">
          {!editing ? (
            <button onClick={()=>setEditing(true)} className="rounded-full px-4 py-1.5 border text-xs font-medium" style={{ backgroundColor: 'rgba(96,165,250,0.15)', borderColor: 'rgba(96,165,250,0.3)', color: '#1e40af' }}>Edit</button>
          ) : (
            <>
              <button onClick={handleDiscard} className="rounded-full px-4 py-1.5 border text-xs font-medium" style={{ backgroundColor: 'rgba(239,68,68,0.1)', borderColor: 'rgba(239,68,68,0.3)', color: '#991b1b' }}>Discard</button>
              <button onClick={handleSave} className="rounded-full px-4 py-1.5 border text-xs font-medium" style={{ backgroundColor: 'rgba(34,197,94,0.12)', borderColor: 'rgba(34,197,94,0.3)', color: '#166534' }}>Save</button>
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={(o) => { if (!o) { setShowDeleteConfirm(false); setDeleteConfirmText(''); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-700">Delete Project</DialogTitle>
            <DialogDescription className="space-y-4">
              <p className="text-sm text-gray-700">
                You are about to permanently delete <strong>{project.name}</strong>. This action cannot be undone.
              </p>
              <p className="text-sm text-gray-700">
                All associated tasks, progress updates, change orders, and other data will be permanently removed.
              </p>
              <div className="space-y-2 pt-2">
                <label className="block text-sm font-medium text-gray-700">
                  Type <span className="font-mono bg-gray-100 px-1 rounded">DELETE PROJECT</span> to confirm:
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE PROJECT"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  data-testid="input-delete-confirm"
                  autoComplete="off"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  onClick={() => { setShowDeleteConfirm(false); setDeleteConfirmText(''); }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                  data-testid="button-cancel-delete"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleteConfirmText !== 'DELETE PROJECT' || deleting}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="button-confirm-delete"
                >
                  {deleting ? 'Deleting...' : 'Delete Project'}
                </button>
              </div>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </div>
  );
}
