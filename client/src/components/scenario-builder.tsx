// Enhanced with multi-sliders, generative AI, predictive (weather API stub), mini-visual.
import { useState, useEffect, useRef, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, CloudRain, TrendingUp, AlertTriangle, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Task } from '@shared/schema';
import { useProjectStore } from '@/stores/projectStore';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { differenceInCalendarDays } from 'date-fns';
import { toNumber } from '@/lib/utils';

interface ScenarioBuilderProps {
  open: boolean;
  onClose: () => void;
  task: Task;
  earnedValueMetrics?: {
    schedulePerformanceIndex: number;
    costPerformanceIndex: number;
    scheduleVariance: number;
    costVariance: number;
  };
}

interface ScenarioOption {
  desc: string;
  spiChange: number;
  cpiChange: number;
  costImpact: number;
  timeImpact: number;
}

interface ScenarioImpacts {
  spi: number;
  cpi: number;
  sv: number;
  cv: number;
  newEndDate: string;
  totalCostImpact: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const coerceMetric = (value: unknown, fallback: number): number => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    return toNumber(value, fallback);
  }
  return fallback;
};

const resolveDate = (value: string | Date): Date => {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

export function ScenarioBuilder({ task, earnedValueMetrics }: Omit<ScenarioBuilderProps, 'open' | 'onClose'>) {
  const [durationAdj, setDurationAdj] = useState(0);
  const [costAdj, setCostAdj] = useState(0);
  const [weatherImpact, setWeatherImpact] = useState(0); // Predictive tweak
  const [summary, setSummary] = useState('');
  const [genOptions, setGenOptions] = useState<ScenarioOption[]>([]); // Generative
  const [isExplaining, setIsExplaining] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isWeatherLoading, setIsWeatherLoading] = useState(false);
  const [promptValue, setPromptValue] = useState('');

  const { toast } = useToast();
  const { addAuditLog } = useProjectStore();

  const baseMetrics = useMemo(() => {
    const spi = clamp(
      coerceMetric(
        (earnedValueMetrics as any)?.schedulePerformanceIndex ?? (earnedValueMetrics as any)?.spi,
        1
      ),
      0.1,
      3
    );
    const cpi = clamp(
      coerceMetric(
        (earnedValueMetrics as any)?.costPerformanceIndex ?? (earnedValueMetrics as any)?.cpi,
        1
      ),
      0.1,
      3
    );
    const sv = coerceMetric(
      (earnedValueMetrics as any)?.scheduleVariance ?? (earnedValueMetrics as any)?.sv,
      0
    );
    const cv = coerceMetric(
      (earnedValueMetrics as any)?.costVariance ?? (earnedValueMetrics as any)?.cv,
      0
    );
    return { spi, cpi, sv, cv };
  }, [earnedValueMetrics]);

  // NEW: Dynamic Scenario Management
  const queryClient = useQueryClient();
  
  // Load existing scenarios for this task
  const { data: savedScenarios = [] } = useQuery({
    queryKey: ['/api/tasks', task.id, 'scenarios'],
    queryFn: () => fetch(`/api/tasks/${task.id}/scenarios`).then(res => res.json()),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });

  // Mutation for saving scenarios
  const saveScenarioMutation = useMutation({
    mutationFn: async (scenarioData: {
      name: string;
      description?: string;
      parameters: any;
      results: any;
    }) => {
      const response = await fetch(`/api/tasks/${task.id}/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...scenarioData,
          projectId: task.projectId,
          taskId: task.id,
          parameters: JSON.stringify(scenarioData.parameters),
          results: JSON.stringify(scenarioData.results),
        }),
      });
      if (!response.ok) throw new Error('Failed to save scenario');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks', task.id, 'scenarios'] });
      toast({
        title: "Scenario Saved",
        description: "Scenario analysis has been saved successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to save scenario",
        variant: "destructive"
      });
    }
  });

  // Mutation for deleting scenarios
  const deleteScenarioMutation = useMutation({
    mutationFn: async (scenarioId: number) => {
      const response = await fetch(`/api/scenarios/${scenarioId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete scenario');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/tasks', task.id, 'scenarios'] });
      toast({
        title: "Scenario Deleted",
        description: "Scenario has been deleted successfully"
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete scenario",
        variant: "destructive"
      });
    }
  });

  // CRITICAL FIX: AbortController for cleanup
  const abortControllerRef = useRef<AbortController | null>(null);
  const invalidRangeWarnedRef = useRef(false);

  // Reset values when task changes AND cleanup async operations
  useEffect(() => {
    // Cancel any in-flight requests
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Reset state
    setDurationAdj(0);
    setCostAdj(0);
    setWeatherImpact(0);
    setSummary('');
    setGenOptions([]);
    setPromptValue('');
    setIsExplaining(false);
    setIsGenerating(false);
    setIsWeatherLoading(false);
  }, [task.id]);

  useEffect(() => {
    const startDate = resolveDate(task.startDate as any);
    const endDate = resolveDate(task.endDate as any);

    if (endDate < startDate) {
      if (!invalidRangeWarnedRef.current) {
        toast({
          title: 'Invalid task dates detected',
          description:
            'The task end date occurs before the start date. The scenario analysis will normalize the range, but please review the schedule data.',
          variant: 'destructive'
        });
        invalidRangeWarnedRef.current = true;
      }
    } else {
      invalidRangeWarnedRef.current = false;
    }
  }, [task.startDate, task.endDate, toast]);

  // CRITICAL FIX: Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Mock metrics; replace with EVM calcs
  const calculateImpacts = (): ScenarioImpacts => {
    const { spi: baseSPI, cpi: baseCPI, sv: baseSV, cv: baseCV } = baseMetrics;

    const startDate = resolveDate(task.startDate as any);
    const endDate = resolveDate(task.endDate as any);
    const invertedRange = endDate < startDate;
    const [rangeStart, rangeEnd] = invertedRange ? [endDate, startDate] : [startDate, endDate];
    const durationDays = differenceInCalendarDays(rangeEnd, rangeStart);
    const plannedDuration = Math.max(1, durationDays || 1);

    const totalDurationDelta = durationAdj + weatherImpact;
    const rawScheduleRatio = plannedDuration > 0 ? totalDurationDelta / plannedDuration : 0;
    const scheduleRatio = clamp(Number.isFinite(rawScheduleRatio) ? rawScheduleRatio : 0, -0.9, 1.5);

    const plannedCost = toNumber(task.estimatedCost as any, 0);
    const actualCost = toNumber(task.actualCost as any, 0);
    const baselineCost = actualCost > 0 ? actualCost : plannedCost;
    const scheduleCostBase = plannedCost > 0 ? plannedCost : baselineCost;

    const rawCostRatio = baselineCost > 0 ? costAdj / baselineCost : 0;
    const costRatio = clamp(Number.isFinite(rawCostRatio) ? rawCostRatio : 0, -0.9, 1.5);

    const denominatorSPI = 1 + scheduleRatio;
    const denominatorCPI = 1 + costRatio;

    const newSPI = clamp(baseSPI / (denominatorSPI <= 0 ? 0.1 : denominatorSPI), 0.1, 3);
    const newCPI = clamp(baseCPI / (denominatorCPI <= 0 ? 0.1 : denominatorCPI), 0.1, 3);

    const newSV = baseSV - scheduleRatio * scheduleCostBase;
    const newCV = baseCV - costAdj;

    const baseEndDate = invertedRange ? rangeEnd : endDate;
    const newEndDate = new Date(baseEndDate);
    newEndDate.setDate(newEndDate.getDate() + totalDurationDelta);

    const delayCostImpact = scheduleRatio > 0 ? scheduleRatio * scheduleCostBase : 0;

    return {
      spi: newSPI,
      cpi: newCPI,
      sv: newSV,
      cv: newCV,
      newEndDate: newEndDate.toISOString().split('T')[0],
      totalCostImpact: costAdj + delayCostImpact
    };
  };

  const impacts = calculateImpacts();

  // NEW: Enhanced save scenario function
  const handleSaveScenario = async () => {
    const scenarioName = `${task.name} - Scenario ${new Date().toLocaleDateString()}`;
    const scenarioParams = {
      durationAdj,
      costAdj,
      weatherImpact,
      baseSPI: baseMetrics.spi,
      baseCPI: baseMetrics.cpi,
      timestamp: new Date().toISOString()
    };

    await saveScenarioMutation.mutateAsync({
      name: scenarioName,
      description: summary || `Analysis with ${durationAdj} day duration change, $${costAdj} cost impact, ${weatherImpact} weather days`,
      parameters: scenarioParams,
      results: impacts
    });

    // Log to audit trail
    addAuditLog({
      date: new Date().toLocaleDateString(),
      userInitials: 'CU',
      userName: 'Current User',
      userRole: 'Manager',
      action: 'create',
      change: `Created scenario analysis for ${task.name}`,
      targetType: 'task',
      targetId: task.id.toString(),
      targetName: task.name
    });
  };

  // Load saved scenario
  const loadScenario = (scenario: any) => {
    try {
      const params = JSON.parse(scenario.parameters);
      setDurationAdj(params.durationAdj || 0);
      setCostAdj(params.costAdj || 0);
      setWeatherImpact(params.weatherImpact || 0);
      setSummary(scenario.description || '');
      
      toast({
        title: "Scenario Loaded",
        description: `Loaded scenario: ${scenario.name}`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load scenario",
        variant: "destructive"
      });
    }
  };

  const explain = async () => {
    // CRITICAL FIX: Prevent concurrent requests
    if (isExplaining) return;
    
    // CRITICAL FIX: Create new AbortController for this request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    
    setIsExplaining(true);
    try {
      const res = await fetch('/api/ai/explain-impact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortControllerRef.current.signal, // CRITICAL FIX: Add abort signal
        body: JSON.stringify({ 
          task: {
            name: task.name,
            description: task.description,
            progressPercent: task.progressPercent,
            estimatedCost: task.estimatedCost,
            actualCost: task.actualCost,
            endDate: task.endDate
          },
          durationAdj, 
          costAdj, 
          weatherImpact,
          currentMetrics: earnedValueMetrics,
          calculatedImpacts: impacts
        }),
      });
      
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      
      const data = await res.json();
      
      // CRITICAL FIX: Check if component is still mounted before setting state
      if (!abortControllerRef.current?.signal.aborted) {
        setSummary(data.explanation);
      }
      
      // Add audit log for scenario analysis
      addAuditLog({
        date: new Date().toLocaleDateString(),
        userInitials: 'JD',
        userName: 'John Doe',
        userRole: 'Manager',
        action: 'simulate',
        change: `Ran what-if analysis: ${durationAdj > 0 ? '+' : ''}${durationAdj} days, ${costAdj >= 0 ? '+' : ''}$${Math.abs(costAdj).toLocaleString()} cost adjustment${weatherImpact > 0 ? `, +${weatherImpact} days weather impact` : ''}`,
        targetType: 'task',
        targetId: task.id.toString(),
        targetName: task.name,
        isAnomaly: Math.abs(durationAdj) > 20 || Math.abs(costAdj) > 50000,
        anomalyReason: Math.abs(durationAdj) > 20 || Math.abs(costAdj) > 50000 ? 'Extreme scenario parameters detected' : undefined
      });
      
      if (!abortControllerRef.current?.signal.aborted) {
        toast({
          title: "Analysis Complete",
          description: "AI impact explanation generated successfully",
        });
      }
    } catch (error) {
      // CRITICAL FIX: Don't show error for aborted requests
      if (error instanceof Error && error.name === 'AbortError') {
        return; // Request was cancelled, don't show error
      }
      
      console.error('Explain impact error:', error);
      if (!abortControllerRef.current?.signal.aborted) {
        toast({
          title: "Analysis Error",
          description: "Failed to generate impact explanation. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      // CRITICAL FIX: Only update state if component is still mounted
      if (!abortControllerRef.current?.signal.aborted) {
        setIsExplaining(false);
      }
    }
  };

  const generateOptions = async (prompt: string) => {
    if (!prompt.trim() || isGenerating) return;
    
    // CRITICAL FIX: Create new AbortController for this request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    
    setIsGenerating(true);
    try {
      const res = await fetch('/api/ai/generate-scenarios', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: abortControllerRef.current.signal, // CRITICAL FIX: Add abort signal
        body: JSON.stringify({ 
          prompt,
          task: {
            name: task.name,
            description: task.description,
            progressPercent: task.progressPercent,
            estimatedCost: task.estimatedCost,
            actualCost: task.actualCost
          },
          currentMetrics: earnedValueMetrics
        })
      });
      
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }
      
      const data = await res.json();
      
      // CRITICAL FIX: Check if component is still mounted
      if (!abortControllerRef.current?.signal.aborted) {
        setGenOptions(data.options || []);
        toast({
          title: "Scenarios Generated",
          description: `Generated ${data.options?.length || 0} scenario options`,
        });
      }
    } catch (error) {
      // CRITICAL FIX: Don't show error for aborted requests
      if (error instanceof Error && error.name === 'AbortError') {
        return;
      }
      
      console.error('Generate scenarios error:', error);
      if (!abortControllerRef.current?.signal.aborted) {
        toast({
          title: "Generation Error",
          description: "Failed to generate scenario options. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      // CRITICAL FIX: Only update state if component is still mounted
      if (!abortControllerRef.current?.signal.aborted) {
        setIsGenerating(false);
      }
    }
  };

  // Enhanced Weather Prediction for Construction Projects
  const fetchWeatherImpact = async () => {
    // CRITICAL FIX: Prevent concurrent requests
    if (isWeatherLoading) return;
    
    setIsWeatherLoading(true);
    try {
      // CRITICAL FIX: Create AbortController for timeout cancellation
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();
      
      // Simulate realistic weather prediction for construction
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(resolve, 1000);
        abortControllerRef.current?.signal.addEventListener('abort', () => {
          clearTimeout(timeout);
          reject(new Error('AbortError'));
        });
      });
      
      // Get current month to apply seasonal factors
      const taskDate = new Date(task.endDate);
      const month = taskDate.getMonth(); // 0-11
      
      // Construction-specific weather impact factors
      const weatherFactors = {
        rain: { probability: 0.3, impactDays: 2 },
        heavyRain: { probability: 0.1, impactDays: 5 },
        snow: { probability: month >= 10 || month <= 2 ? 0.2 : 0, impactDays: 7 },
        extremeTemp: { probability: (month >= 5 && month <= 7) ? 0.15 : 0.1, impactDays: 3 },
        wind: { probability: 0.2, impactDays: 1 }
      };
      
      // Calculate cumulative weather impact
      let totalImpact = 0;
      let weatherConditions: string[] = [];
      
      Object.entries(weatherFactors).forEach(([condition, factor]) => {
        if (Math.random() < factor.probability) {
          totalImpact += factor.impactDays;
          weatherConditions.push(condition);
        }
      });
      
      // Apply seasonal adjustment
      const seasonalMultiplier = month >= 10 || month <= 2 ? 1.3 : // Winter
                               month >= 5 && month <= 7 ? 1.2 : // Summer
                               1.0; // Spring/Fall
      
      totalImpact = Math.round(totalImpact * seasonalMultiplier);
      totalImpact = Math.max(0, Math.min(30, totalImpact)); // Cap at 0-30 days
      
      // CRITICAL FIX: Check if component is still mounted
      if (!abortControllerRef.current?.signal.aborted) {
        setWeatherImpact(totalImpact);
        
        const conditionsText = weatherConditions.length > 0 
          ? `Weather conditions: ${weatherConditions.join(', ')}`
          : "Favorable weather conditions";
        
        toast({
          title: "Weather Prediction Updated",
          description: `${totalImpact} days potential delay. ${conditionsText}`,
          variant: totalImpact > 10 ? "destructive" : "default",
        });
      }
    } catch (error) {
      // CRITICAL FIX: Don't show error for aborted requests
      if (error instanceof Error && error.message === 'AbortError') {
        return;
      }
      
      console.error('Weather prediction error:', error);
      if (!abortControllerRef.current?.signal.aborted) {
        toast({
          title: "Weather Prediction Error",
          description: "Failed to calculate weather impact",
          variant: "destructive",
        });
      }
    } finally {
      // CRITICAL FIX: Only update state if component is still mounted
      if (!abortControllerRef.current?.signal.aborted) {
        setIsWeatherLoading(false);
      }
    }
  };

  // Digital Twin: Simple visual (use Chart.js for mini-Gantt in prod)
  const renderMiniGantt = () => {
    const totalAdjustment = durationAdj + weatherImpact;
    const barColor = totalAdjustment > 0 ? 'bg-red-400' : totalAdjustment < 0 ? 'bg-green-400' : 'bg-blue-400';
    const barWidth = Math.max(20, Math.min(80, 50 + totalAdjustment)); // Visual representation
    
    return (
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-600 mb-2">Schedule Preview:</p>
        <div className="relative h-6 bg-gray-200 rounded">
          <div 
            className={`h-full rounded ${barColor} transition-all duration-300`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <p className="text-xs text-gray-500 mt-1">
          Adjusted timeline: {totalAdjustment > 0 ? '+' : ''}{totalAdjustment} days
        </p>
      </div>
    );
  };

  const applyScenarioOption = (option: ScenarioOption) => {
    // Apply the suggested changes from AI
    setDurationAdj(option.timeImpact);
    setCostAdj(option.costImpact);
    
    toast({
      title: "Scenario Applied",
      description: option.desc,
    });
  };

const getIndexColor = (value: number) => {
  if (!Number.isFinite(value)) {
    return 'text-gray-500';
  }
  if (value >= 1) {
    return 'text-green-600';
  }
  if (value >= 0.9) {
    return 'text-amber-600';
  }
  return 'text-red-600';
};

const getVarianceColor = (value: number) => {
  if (!Number.isFinite(value)) {
    return 'text-gray-500';
  }
  if (value > 0) {
    return 'text-green-600';
  }
  if (value < 0) {
    return 'text-red-600';
  }
  return 'text-gray-600';
};

const formatVariance = (value: number) => {
  if (!Number.isFinite(value) || value === 0) {
    return '$0';
  }
  const formatted = Math.abs(value).toLocaleString();
  const sign = value > 0 ? '+' : '-';
  return `${sign}$${formatted}`;
};

  return (
    <div className="space-y-4">
      <div className="text-sm text-gray-600">
        Test adjustments for: <strong>{task.name}</strong>
      </div>

      {/* NEW: Saved Scenarios Section */}
      {savedScenarios.length > 0 && (
        <Card>
          <CardContent className="pt-4">
            <h4 className="text-lg font-semibold mb-3">📚 Saved Scenarios</h4>
            <div className="grid gap-2 max-h-32 overflow-y-auto">
              {savedScenarios.map((scenario: any) => (
                <div key={scenario.id} className="flex items-center justify-between p-2 border rounded hover:bg-gray-50">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{scenario.name}</p>
                    <p className="text-xs text-gray-500">{scenario.description}</p>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => loadScenario(scenario)}
                      className="text-xs"
                    >
                      Load
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteScenarioMutation.mutate(scenario.id)}
                      className="text-xs text-red-600 hover:text-red-700"
                      disabled={deleteScenarioMutation.isPending}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      <div className="space-y-6">
          {/* Current Status */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-sm">
                  {task.progressPercent}% Complete
                </Badge>
                <div className="text-sm text-gray-600">
                  Current End: {new Date(task.endDate).toLocaleDateString()}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Controls Section */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Scenario Controls</h3>
              
              {/* Duration Adjustment */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Duration Adjustment</label>
                  <span className="text-sm text-blue-600">
                    {durationAdj > 0 ? '+' : ''}{durationAdj} days
                  </span>
                </div>
                <Slider 
                  value={[durationAdj]} 
                  min={-30} 
                  max={30} 
                  step={1}
                  onValueChange={([v]) => setDurationAdj(v)}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>-30 days (faster)</span>
                  <span>+30 days (slower)</span>
                </div>
              </div>

              {/* Cost Adjustment */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Cost Adjustment</label>
                  <span className="text-sm text-blue-600">
                    {costAdj > 0 ? '+' : ''}${costAdj.toLocaleString()}
                  </span>
                </div>
                <Slider 
                  value={[costAdj]} 
                  min={-10000} 
                  max={10000} 
                  step={100}
                  onValueChange={([v]) => setCostAdj(v)}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>-$10k (savings)</span>
                  <span>+$10k (overrun)</span>
                </div>
              </div>

              {/* Weather Impact - Hidden for now */}
              {false && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={fetchWeatherImpact}
                    disabled={isWeatherLoading}
                    className="flex items-center"
                  >
                    {isWeatherLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <CloudRain className="mr-2 h-4 w-4" />
                    )}
                    Add Weather Prediction
                  </Button>
                  {weatherImpact > 0 && (
                    <span className="text-sm text-orange-600">
                      +{weatherImpact} days delay
                    </span>
                  )}
                </div>
                {weatherImpact > 0 && (
                  <p className="text-xs text-gray-600 bg-orange-50 p-2 rounded">
                    Weather Impact: +{weatherImpact} days (e.g., heat/rain delays)
                  </p>
                )}
              </div>
              )}

              {/* Digital Twin Preview */}
              <div>
                <h4 className="text-sm font-medium mb-2">Schedule Preview</h4>
                {renderMiniGantt()}
              </div>
            </div>

            {/* Impacts Section */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Calculated Impacts</h3>
              
              <div className="grid grid-cols-2 gap-3">
                <Card>
                  <CardContent className="pt-3">
                    <div className="text-center">
                      <TrendingUp className="h-5 w-5 mx-auto mb-1 text-blue-600" />
                      <p className="text-xs text-gray-600">SPI</p>
                      <p className={`text-sm font-semibold ${getIndexColor(impacts.spi)}`}>
                        {impacts.spi.toFixed(3)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="pt-3">
                    <div className="text-center">
                      <TrendingUp className="h-5 w-5 mx-auto mb-1 text-green-600" />
                      <p className="text-xs text-gray-600">CPI</p>
                      <p className={`text-sm font-semibold ${getIndexColor(impacts.cpi)}`}>
                        {impacts.cpi.toFixed(3)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="pt-3">
                    <div className="text-center">
                      <AlertTriangle className="h-5 w-5 mx-auto mb-1 text-orange-600" />
                      <p className="text-xs text-gray-600">Schedule Variance</p>
                      <p className={`text-sm font-semibold ${getVarianceColor(impacts.sv)}`}>
                        {formatVariance(impacts.sv)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="pt-3">
                    <div className="text-center">
                      <AlertTriangle className="h-5 w-5 mx-auto mb-1 text-red-600" />
                      <p className="text-xs text-gray-600">Cost Variance</p>
                      <p className={`text-sm font-semibold ${getVarianceColor(impacts.cv)}`}>
                        {formatVariance(impacts.cv)}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardContent className="pt-3">
                  <p className="text-sm"><strong>New End Date:</strong> {impacts.newEndDate}</p>
                  <p className="text-sm">
                    <strong>Total Cost Impact:</strong> {formatVariance(impacts.totalCostImpact)}
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* AI Generation Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">AI-Powered Scenario Generation</h3>
            
            <div className="flex gap-2">
              <Input 
                placeholder="Prompt: e.g., 'Low-budget fix', 'Eco-friendly solution', 'Fast-track option'"
                value={promptValue}
                onChange={(e) => setPromptValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    generateOptions(promptValue);
                  }
                }}
                className="flex-1"
              />
              <Button 
                onClick={() => generateOptions(promptValue)}
                disabled={isGenerating || !promptValue.trim()}
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Generate
              </Button>
            </div>

            {genOptions.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Generated Scenarios:</h4>
                {genOptions.map((opt, i) => (
                  <Card key={i} className="cursor-pointer hover:bg-gray-50 transition-colors">
                    <CardContent className="pt-3" onClick={() => applyScenarioOption(opt)}>
                      <p className="text-sm font-medium">{opt.desc}</p>
                      <div className="flex gap-4 text-xs text-gray-600 mt-1">
                        <span>SPI Change: {opt.spiChange > 0 ? '+' : ''}{opt.spiChange}</span>
                        <span>CPI Change: {opt.cpiChange > 0 ? '+' : ''}{opt.cpiChange}</span>
                        <span>Time: {opt.timeImpact > 0 ? '+' : ''}{opt.timeImpact} days</span>
                        <span>Cost: ${opt.costImpact.toLocaleString()}</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* AI Explanation Section */}
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button 
                onClick={explain}
                disabled={isExplaining}
                className="flex items-center"
              >
                {isExplaining ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                Explain Impact
              </Button>
              <Button 
                onClick={handleSaveScenario} 
                disabled={saveScenarioMutation.isPending} 
                variant="default"
                className="flex items-center"
              >
                {saveScenarioMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  "💾"
                )}
                Save Scenario
              </Button>
            </div>
            
            {summary && (
              <Card>
                <CardContent className="pt-4">
                  <h4 className="text-sm font-medium mb-2">AI Analysis:</h4>
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{summary}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
    </div>
  );
}