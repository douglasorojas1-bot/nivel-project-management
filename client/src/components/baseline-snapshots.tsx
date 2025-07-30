import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Plus, TrendingUp, TrendingDown, AlertTriangle, Clock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface Baseline {
  id: string;
  name: string;
  createdAt: string;
  scheduleVariance: number;
  costVariance: number;
  spi: number;
  cpi: number;
  progressPercent: number;
  totalBudget: number;
  isActive: boolean;
}

interface CurrentProject {
  id: number;
  name: string;
  totalBudget: number;
  startDate: string;
  endDate: string;
}

interface BaselineSnapshotsProps {
  baselines: Baseline[];
  currentProject: CurrentProject;
  onRefresh?: () => void;
  onOpenWhatIf?: (scheduleVariance: number, costVariance: number) => void;
}

export function BaselineSnapshots({ baselines, currentProject, onRefresh, onOpenWhatIf }: BaselineSnapshotsProps) {
  const [selectedId, setSelectedId] = useState(baselines[0]?.id || '');
  const [summary, setSummary] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState('');
  const { toast } = useToast();

  // What-If Integration Function
  const openWhatIfWithVariance = (scheduleVariance: number, costVariance: number) => {
    if (onOpenWhatIf) {
      onOpenWhatIf(scheduleVariance, costVariance);
    } else {
      // Fallback: Store variance data and navigate to dashboard (where What-If is available)
      if (typeof window !== 'undefined') {
        localStorage.setItem('whatIfVariance', JSON.stringify({ 
          scheduleVariance, 
          costVariance,
          source: 'baseline-analysis' 
        }));
        window.location.href = '/dashboard';
      }
    }
  };

  // Auto-suggest new baseline creation via AI
  useEffect(() => {
    const checkAutoSuggest = async () => {
      if (!currentProject || !baselines.length) return;
      
      const latestBaseline = baselines.find(b => b.isActive);
      if (!latestBaseline) return;

      // Check if significant variance exists
      const hasSignificantVariance = Math.abs(latestBaseline.scheduleVariance) > 15 || 
                                   Math.abs(latestBaseline.costVariance) > 50000;
      
      if (hasSignificantVariance) {
        setAiSuggestion('Consider creating a new baseline after this significant delay/variance to track recovery progress. Create new after delay?');
      }
    };

    checkAutoSuggest();
  }, [baselines, currentProject]);

  const analyzeVariance = async () => {
    if (!selectedId || !currentProject) return;

    setIsAnalyzing(true);
    try {
      const response = await fetch('/api/ai/analyze-variance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          baselineId: selectedId, 
          project: currentProject,
          currentBaseline: baselines.find(b => b.id === selectedId)
        })
      });
      
      if (!response.ok) throw new Error('Analysis failed');
      
      const data = await response.json();
      setSummary(data.summary);
      toast({
        title: "Analysis Complete",
        description: "Variance analysis has been generated successfully."
      });
    } catch (error) {
      console.error('Variance analysis error:', error);
      toast({
        title: "Analysis Failed",
        description: "Unable to analyze variance. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const createNewBaseline = async () => {
    if (!currentProject) return;

    setIsCreating(true);
    try {
      const response = await fetch('/api/baselines/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: currentProject.id,
          name: `Baseline ${new Date().toLocaleDateString()}`,
          project: currentProject
        })
      });
      
      if (!response.ok) throw new Error('Baseline creation failed');
      
      toast({
        title: "Baseline Created",
        description: "New baseline snapshot has been saved successfully."
      });
      
      // Refresh baselines list
      if (onRefresh) onRefresh();
      setAiSuggestion(''); // Clear suggestion after creation
    } catch (error) {
      console.error('Baseline creation error:', error);
      toast({
        title: "Creation Failed",
        description: "Unable to create baseline. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsCreating(false);
    }
  };

  const selected = baselines.find(b => b.id === selectedId) || {
    id: 'default',
    scheduleVariance: 0,
    costVariance: 0,
    spi: 1.0,
    cpi: 1.0,
    progressPercent: 0,
    name: 'No Baseline Selected',
    createdAt: new Date().toISOString(),
    totalBudget: typeof currentProject?.totalBudget === 'string' ? parseFloat(currentProject.totalBudget) : (currentProject?.totalBudget || 0),
    isActive: false
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
  };

  const getVarianceColor = (variance: number, isSchedule: boolean = false) => {
    if (isSchedule) {
      return variance > 5 ? 'text-green-600' : variance < -5 ? 'text-red-600' : 'text-yellow-600';
    }
    return variance > 10000 ? 'text-green-600' : variance < -10000 ? 'text-red-600' : 'text-yellow-600';
  };

  const getVarianceIcon = (variance: number) => {
    if (variance > 0) return <TrendingUp className="h-4 w-4" />;
    if (variance < 0) return <TrendingDown className="h-4 w-4" />;
    return <AlertTriangle className="h-4 w-4" />;
  };

  // Handle empty baselines with fallback message
  if (!baselines || baselines.length === 0) {
    return (
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-blue-950">Baseline Snapshots</h2>
            <p className="text-sm text-gray-600 mt-1">
              Compare current project performance against historical baselines
            </p>
          </div>
          <Badge variant="outline" className="bg-blue-50 border-blue-200">
            0 Baselines
          </Badge>
        </div>

        <Card>
          <CardContent className="p-8 text-center">
            <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Baseline Snapshots Yet</h3>
            <p className="text-gray-600 mb-6">
              Create your first baseline to track project performance over time and compare variance against historical plans.
            </p>
            <Button 
              onClick={createNewBaseline}
              disabled={isCreating}
              className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200"
              style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
            >
              <Plus className="mr-2 h-4 w-4" />
              {isCreating ? 'Creating...' : 'Create First Baseline'}
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold" style={{color: '#001F3F'}}>Baseline Snapshots</h2>
          <p className="text-sm text-gray-600 mt-1">
            Compare current project performance against historical baselines
          </p>
        </div>
        <Badge variant="outline" style={{backgroundColor: '#F3F4F6', borderColor: '#001F3F', color: '#001F3F'}}>
          {baselines.length} Baseline{baselines.length !== 1 ? 's' : ''}
        </Badge>
      </div>

      {/* AI Auto-Suggestion */}
      {aiSuggestion && (
        <Card style={{borderColor: '#001F3F', backgroundColor: '#F3F4F6'}}>
          <CardContent className="p-6">
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 mt-0.5 flex-shrink-0" style={{color: '#001F3F'}} />
              <div className="flex-1">
                <p className="text-sm font-medium" style={{color: '#001F3F'}}>AI Suggestion</p>
                <p className="text-sm text-gray-700 mt-1">{aiSuggestion}</p>
              </div>
              <Button 
                size="sm" 
                onClick={createNewBaseline}
                disabled={isCreating}
                className="hover:scale-105 transition-all duration-200"
                style={{backgroundColor: '#001F3F', color: '#FFFFFF'}}
              >
                {isCreating ? 'Creating...' : 'Create Baseline'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Baseline Selection Card */}
      <Card className="bg-card shadow-sm" style={{backgroundColor: '#F3F4F6', borderColor: '#001F3F'}}>
        <CardContent className="p-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-gray-700">Baseline Comparison:</span>
              <Select value={selectedId} onValueChange={setSelectedId}>
                <SelectTrigger className="w-[300px]">
                  <SelectValue placeholder="Select Baseline (e.g., Baseline #1 - Original Plan)" />
                </SelectTrigger>
                <SelectContent>
                  {baselines.map((b, index) => (
                    <SelectItem key={b.id} value={b.id}>
                      <div className="flex items-center justify-between w-full">
                        <span>Baseline #{index + 1} ({b.name})</span>
                        <span className="text-xs text-gray-500 ml-2">
                          {formatDate(b.createdAt)}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button 
              onClick={createNewBaseline}
              disabled={isCreating}
              className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
              style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
              title="Create new baseline snapshot to track future progress"
            >
              <Plus className="mr-2 h-4 w-4" />
              {isCreating ? 'Creating...' : 'Set as New Baseline'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Historical Variance Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Variance Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-card p-4 border-l-4 border-l-primary">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Schedule Variance</p>
                  <p className={`text-2xl font-bold ${getVarianceColor(selected.scheduleVariance, true)}`}>
                    {selected.scheduleVariance > 0 ? '+' : ''}{selected.scheduleVariance} days
                  </p>
                </div>
                <div className={getVarianceColor(selected.scheduleVariance, true)}>
                  {getVarianceIcon(selected.scheduleVariance)}
                </div>
              </div>
            </Card>

            <Card className="bg-card p-4 border-l-4 border-l-success">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Cost Variance</p>
                  <p className={`text-2xl font-bold ${getVarianceColor(selected.costVariance)}`}>
                    {selected.costVariance > 0 ? '+' : ''}${selected.costVariance.toLocaleString()}
                  </p>
                </div>
                <div className={getVarianceColor(selected.costVariance)}>
                  {getVarianceIcon(selected.costVariance)}
                </div>
              </div>
            </Card>

            <Card className="bg-card p-4 border-l-4 border-l-primary">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">SPI vs Baseline</p>
                  <p className={`text-2xl font-bold ${selected.spi >= 1.0 ? 'text-success' : 'text-error'}`}>
                    {selected.spi.toFixed(2)}
                  </p>
                </div>
                <div className={selected.spi >= 1.0 ? 'text-success' : 'text-error'}>
                  {selected.spi >= 1.0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                </div>
              </div>
            </Card>

            <Card className="bg-card p-4 border-l-4 border-l-warning">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">CPI vs Baseline</p>
                  <p className={`text-2xl font-bold ${selected.cpi >= 1.0 ? 'text-success' : 'text-error'}`}>
                    {selected.cpi.toFixed(2)}
                  </p>
                </div>
                <div className={selected.cpi >= 1.0 ? 'text-success' : 'text-error'}>
                  {selected.cpi >= 1.0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                </div>
              </div>
            </Card>
          </div>

          {/* AI Analysis */}
          <div className="space-y-4">
            <Button 
              variant="ghost" 
              onClick={analyzeVariance}
              disabled={isAnalyzing || !selectedId}
              className="rounded-full px-6 py-2 border hover:scale-105 transition-all duration-200 font-medium"
              style={{backgroundColor: '#001F3F', color: '#FFFFFF', borderColor: '#001F3F'}}
              title="SPI = EV / PV: Measures schedule efficiency. Generate AI analysis for detailed variance explanation."
            >
              <Sparkles className="mr-2 h-4 w-4" />
              {isAnalyzing ? 'Analyzing...' : 'Analyze Variance with AI'}
            </Button>

            {summary && (
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-4">
                  <h4 className="font-semibold text-blue-900 mb-2">AI Variance Analysis</h4>
                  <p className="text-sm text-blue-800 leading-relaxed">{summary}</p>
                  
                  {/* Critical Integration: What-If Simulation Link */}
                  {selected && (Math.abs(selected.scheduleVariance) > 5 || Math.abs(selected.costVariance) > 10000) && (
                    <div className="mt-4 pt-4 border-t border-blue-200">
                      <Button 
                        variant="ghost" 
                        onClick={() => openWhatIfWithVariance(selected.scheduleVariance, selected.costVariance)}
                        className="rounded-full px-4 py-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 border"
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        Sim fix for this variance
                      </Button>
                      <p className="text-xs text-blue-600 mt-1">
                        Test scenarios to recover from {Math.abs(selected.scheduleVariance)} day delay and ${Math.abs(selected.costVariance).toLocaleString()} variance
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Baseline Details */}
          {selected && (
            <Card className="bg-muted">
              <CardContent className="p-4">
                <h4 className="font-semibold text-foreground mb-3">Baseline Details: {selected.name}</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Created:</span>
                    <div className="font-medium">{formatDate(selected.createdAt)}</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Progress:</span>
                    <div className="font-medium">{selected.progressPercent}%</div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Budget:</span>
                    <div className="font-medium">${selected.totalBudget.toLocaleString()}</div>
                  </div>
                  <div>
                    <span className="text-gray-600">Status:</span>
                    <div className="font-medium">
                      {selected.isActive ? (
                        <Badge className="bg-green-100 text-green-800">Active</Badge>
                      ) : (
                        <Badge variant="secondary">Historical</Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </CardContent>
      </Card>
    </section>
  );
}