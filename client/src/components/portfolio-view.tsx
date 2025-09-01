import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Sparkles, TrendingUp, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { AIAnalysisDialog } from './ai-analysis-dialog';
import { VarianceModal } from './variance-modal';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useState as useReactState } from 'react';

interface ProjectHealth {
  id: number;
  name: string;
  description: string;
  budget: number;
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
  const [showAIDialog, setShowAIDialog] = useState(false);
  const [metricInfo, setMetricInfo] = useState<null | 'totalBudget' | 'avgProgress' | 'avgSPI' | 'highRisk'>(null);
  const [infoProject, setInfoProject] = useState<ProjectHealth | null>(null);
  const { toast } = useToast();

  const generatePortfolioReport = async (): Promise<string> => {
    try {
      const response = await fetch('/api/ai/generate-portfolio-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projects }),
      });
      
      if (!response.ok) throw new Error(`Portfolio report failed: ${response.status}`);
      
      const data = await response.json();
      
      toast({
        title: "Portfolio Report Generated",
        description: "AI analysis completed with what-if scenarios, risk insights, and strategic recommendations",
      });
      
      return data.summary || 'Portfolio report generated successfully';
      
    } catch (error) {
      console.error('Portfolio report error:', error);
      toast({
        title: "Report Generation Failed",
        description: error instanceof Error ? error.message : 'Failed to generate portfolio report',
        variant: "destructive",
      });
      throw error;
    }
  };

  const runPortfolioAnalysis = async (): Promise<string> => {
    const response = await fetch('/api/ai/analyze-portfolio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        pageType: 'portfolio',
        projects: projects.map(p => ({
          id: p.id,
          name: p.name,
          status: p.status,
          budget: p.budget,
          progressPercent: p.progressPercent,
          spi: p.spi,
          cpi: p.cpi,
          scheduleHealth: p.scheduleHealth,
          budgetHealth: p.budgetHealth,
          riskLevel: p.riskLevel
        }))
      }),
    });
    
    if (!response.ok) throw new Error(`Portfolio analysis failed: ${response.status}`);
    const data = await response.json();
    return data.analysis || 'Portfolio analysis completed';
  };

  const runCompletePortfolioAnalysis = async (): Promise<string> => {
    const response = await fetch('/api/ai/validate-complete-application', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        projects,
        analysisType: 'complete-portfolio',
        context: 'multi-project executive view'
      }),
    });
    
    if (!response.ok) throw new Error(`Complete portfolio analysis failed: ${response.status}`);
    const data = await response.json();
    return data.analysis || 'Complete portfolio analysis finished';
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

  return (
    <section className="space-y-6">
      {/* Portfolio Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-blue-950">Multi-Project Portfolio</h2>
          <p className="text-muted-foreground mt-1">
            Executive overview of {projects.length} projects with health indicators
          </p>
        </div>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                onClick={() => setShowAIDialog(true)}
                className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                AI Insights & Report
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Get AI analysis or generate comprehensive reports for your portfolio</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      {/* Portfolio Metrics Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <Card onClick={() => setMetricInfo('totalBudget')} className="bg-white border border-gray-200 border-l-4 border-l-blue-500 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-4">
            <div className="text-sm text-blue-600 font-medium">Total Portfolio</div>
            <div className="text-2xl font-bold text-gray-900">
              ${portfolioMetrics.totalBudget.toLocaleString()}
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
        {projects.map((project) => (
          <Card key={project.id} className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer mb-6">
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
                  <span className="text-gray-600">Budget</span>
                  <span className="font-medium">${project.budget.toLocaleString()}</span>
                </div>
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
                  <a
                    href={`/reports?project=${project.id}`}
                    className="text-blue-600 hover:text-blue-800 text-sm underline"
                  >
                    View History
                  </a>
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
        ))}
      </div>

      {/* AI Analysis Dialog - Enhanced for Portfolio Insights & Reports */}
      <AIAnalysisDialog
        open={showAIDialog}
        onOpenChange={setShowAIDialog}
        title="AI Portfolio Insights & Report"
        analysisButtonText="Portfolio Analysis"
        runAIValidation={runPortfolioAnalysis}
        runCompleteApplicationAnalysis={generatePortfolioReport}
        showChatButton={false}
      >
        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-700">
            <strong>Portfolio Intelligence:</strong> Get AI analysis of {projects.length} projects 
            or generate comprehensive executive reports with what-if scenarios, budget variance analysis, 
            and strategic recommendations for portfolio optimization.
          </p>
        </div>
      </AIAnalysisDialog>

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
                  <div>Why you see this: It’s the total budget of all projects shown.</div>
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
                    Sum(budgets) = {projects.map(p=>`$${p.budget.toLocaleString()}`).join(' + ') || '0'} = <span className="font-semibold">${portfolioMetrics.totalBudget.toLocaleString()}</span>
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

      {/* Project Info Dialog with edit capability */}
      <Dialog open={!!infoProject} onOpenChange={(o)=>!o && setInfoProject(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{infoProject?.name || 'Project Details'}</DialogTitle>
            <DialogDescription>Overview and key contacts. Edit as needed.</DialogDescription>
          </DialogHeader>
          {infoProject && (
            <ProjectInfoEditor project={infoProject} onClose={() => setInfoProject(null)} />
          )}
        </DialogContent>
      </Dialog>

      {/* Removed project field info dialog per request */}
    </section>
  );
}

// Inline editor component for project info
function ProjectInfoEditor({ project, onClose, startInEdit = false }: { project: any; onClose: () => void; startInEdit?: boolean }) {
  const { toast } = useToast();
  const [editing, setEditing] = useReactState(startInEdit);
  const [loading, setLoading] = useReactState(true);
  const [form, setForm] = useReactState({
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
  const [tasks, setTasks] = useReactState<any[]>([]);

  // Load precise project data and tasks
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [pRes, tRes] = await Promise.all([
          fetch(`/api/projects/${project.id}`),
          fetch(`/api/projects/${project.id}/tasks`)
        ]);
        const p = await pRes.json();
        const t = await tRes.json();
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
        setTasks(t.map((task: any) => ({ ...task, _dirty: false })));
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

      // Apply task changes
      for (const task of tasks) {
        if (task._deleted) {
          await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
        } else if (task.id < 0) {
          const newTask = { 
            name: task.name, description: task.description || '',
            startDate: task.startDate, endDate: task.endDate,
            estimatedCost: String(task.estimatedCost || '0'),
            actualCost: String(task.actualCost || '0'),
            progressPercent: task.progressPercent || 0,
            dependencies: task.dependencies || '',
            contractor: task.contractor || '',
            subcontractor: task.subcontractor || ''
          };
          await fetch(`/api/projects/${project.id}/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newTask) });
        } else if (task._dirty) {
          const updates: any = {
            name: task.name,
            description: task.description,
            startDate: task.startDate,
            endDate: task.endDate,
            estimatedCost: String(task.estimatedCost || '0'),
            actualCost: String(task.actualCost || '0'),
            progressPercent: task.progressPercent || 0,
            dependencies: task.dependencies || '',
            contractor: task.contractor || '',
            subcontractor: task.subcontractor || ''
          };
          await fetch(`/api/tasks/${task.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) });
        }
      }
      toast({ title: 'Project updated', description: 'Details were saved successfully.' });
      setEditing(false);
      onClose();
    } catch (e: any) {
      toast({ title: 'Update failed', description: e.message, variant: 'destructive' });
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

      {/* Tasks editor */}
      <div className="pt-2 border-t">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">Tasks</span>
          {editing && (
            <button onClick={() => setTasks(prev => ([{ id: -Date.now(), name: '', description: '', startDate: form.startDate, endDate: form.endDate, estimatedCost: 0, actualCost: 0, progressPercent: 0, contractor: '', subcontractor: '', _dirty: true }, ...prev]))} className="rounded-full px-3 py-1 border text-xs" style={{ backgroundColor: 'rgba(96,165,250,0.15)', borderColor: 'rgba(96,165,250,0.3)', color: '#1e40af' }}>Add Task</button>
          )}
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {tasks.map((t, idx) => (
            <div key={t.id} className={`grid grid-cols-6 gap-2 items-center text-xs ${t._deleted ? 'opacity-50 line-through' : ''}`}>
              <input disabled={!editing || t._deleted} value={t.name || ''} onChange={e=>{ const v=e.target.value; setTasks(arr=>arr.map(x=>x.id===t.id?{...x,name:v,_dirty:true}:x)); }} className="col-span-2 border rounded px-2 py-1 disabled:bg-gray-50" placeholder="Task name" />
              <input disabled={!editing || t._deleted} type="date" value={(t.startDate||'').toString().slice(0,10)} onChange={e=>setTasks(a=>a.map(x=>x.id===t.id?{...x,startDate:e.target.value,_dirty:true}:x))} className="border rounded px-2 py-1 disabled:bg-gray-50" />
              <input disabled={!editing || t._deleted} type="date" value={(t.endDate||'').toString().slice(0,10)} onChange={e=>setTasks(a=>a.map(x=>x.id===t.id?{...x,endDate:e.target.value,_dirty:true}:x))} className="border rounded px-2 py-1 disabled:bg-gray-50" />
              <input disabled={!editing || t._deleted} type="number" step="0.01" value={t.estimatedCost || 0} onChange={e=>setTasks(a=>a.map(x=>x.id===t.id?{...x,estimatedCost:parseFloat(e.target.value),_dirty:true}:x))} className="border rounded px-2 py-1 disabled:bg-gray-50" placeholder="Est. Cost" />
              <input disabled={!editing || t._deleted} value={t.contractor || ''} onChange={e=>setTasks(a=>a.map(x=>x.id===t.id?{...x,contractor:e.target.value,_dirty:true}:x))} className="border rounded px-2 py-1 disabled:bg-gray-50" placeholder="Contractor/Sub" />
              {editing && (
                <div className="col-span-6 flex justify-end gap-2 mt-1">
                  {!t._deleted && <button onClick={()=>setTasks(a=>a.map(x=>x.id===t.id?{...x,_deleted:true}:x))} className="rounded-full px-3 py-1 border" style={{ backgroundColor: 'rgba(239,68,68,0.1)', borderColor: 'rgba(239,68,68,0.3)', color:'#991b1b' }}>Remove</button>}
                  {t._deleted && <button onClick={()=>setTasks(a=>a.map(x=>x.id===t.id?{...x,_deleted:false}:x))} className="rounded-full px-3 py-1 border" style={{ backgroundColor: 'rgba(234,179,8,0.12)', borderColor: 'rgba(234,179,8,0.3)', color:'#92400e' }}>Undo</button>}
                </div>
              )}
            </div>
          ))}
          {tasks.length===0 && (<div className="text-xs text-muted-foreground">No tasks yet.</div>)}
        </div>
      </div>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2">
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
  );
}
