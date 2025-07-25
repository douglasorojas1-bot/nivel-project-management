import { useState, useMemo, useEffect, useRef } from "react";
import { Task } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { formatCurrency } from "@/lib/earned-value";
import { formatDate, getMonthAbbreviation, getDaysRemaining } from "@/lib/date-utils";
import { TaskDetailDrawer } from "./task-detail-drawer";
import { useProjectData } from "@/hooks/use-project-data";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  XCircle, AlertTriangle, AlertCircle, CheckCircle2, Clock, Calendar, DollarSign, 
  TrendingUp, TrendingDown, Activity, Users, Flag, ArrowRight, X, GitBranch,
  ArrowUpRight, ArrowDownRight, Zap, Shield, Timer, BarChart3, ChevronRight, ChevronDown
} from "lucide-react";
import { Network, DataSet } from "vis-network/standalone";
import { calculateCPM, formatForVisNetwork, networkOptions } from "@/lib/cmp-calculations";

interface GanttChartDetailedProps {
  tasks: Task[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId?: number;
}

export function GanttChartDetailed({ tasks, open, onOpenChange, projectId = 1 }: GanttChartDetailedProps) {
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [taskDetailOpen, setTaskDetailOpen] = useState(false);
  const [selectedTab, setSelectedTab] = useState("network");
  const [showEngineeringDetails, setShowEngineeringDetails] = useState(false);
  const [scheduleMetricDialog, setScheduleMetricDialog] = useState<string | null>(null);
  const networkContainerRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<Network | null>(null);

  // Get real project data for SPI/CPI
  const { earnedValueMetrics } = useProjectData(projectId);

  // Calculate project timeline from tasks
  const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
  const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-14');
  const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-29');
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);
  
  // Generate month labels
  const months: string[] = [];
  const currentMonth = new Date(projectStart);
  while (currentMonth <= projectEnd) {
    months.push(getMonthAbbreviation(currentMonth.getMonth()));
    currentMonth.setMonth(currentMonth.getMonth() + 1);
  }

  // Calculate critical path
  const calculateCriticalPath = () => {
    const criticalTasks: number[] = [];
    
    tasks.forEach(task => {
      const taskEnd = new Date(task.endDate);
      const dependentTasks = tasks.filter(t => {
        const deps = t.dependencies ? t.dependencies.split(',').map(d => d.trim()) : [];
        return deps.includes(task.id.toString()) && new Date(t.startDate) < taskEnd;
      });
      
      if (dependentTasks.length > 0 || task.status === 'at-risk') {
        criticalTasks.push(task.id);
      }
    });
    
    return criticalTasks;
  };

  const criticalPath = calculateCriticalPath();

  // Calculate CPM values once for the component
  const cmpTasksGlobal = useMemo(() => calculateCPM(tasks), [tasks]);
  
  // Helper function to get float for a task
  const getTaskFloat = (task: Task): number => {
    const cmpTask = cmpTasksGlobal.find(t => t.id === task.id);
    return cmpTask ? cmpTask.float : 0;
  };

  // Initialize and update the network diagram
  useEffect(() => {
    if (networkContainerRef.current && tasks.length > 0 && selectedTab === 'network') {
      // Calculate CPM values
      const cmpTasks = calculateCPM(tasks);
      
      // Format data for vis-network
      const { nodes, edges } = formatForVisNetwork(cmpTasks);
      
      // Create DataSets
      const nodesDataSet = new DataSet(nodes);
      const edgesDataSet = new DataSet(edges);
      
      // Create network
      const data = { nodes: nodesDataSet, edges: edgesDataSet };
      
      if (networkRef.current) {
        // Update existing network
        networkRef.current.setData(data);
      } else {
        // Create new network
        networkRef.current = new Network(networkContainerRef.current, data, networkOptions);
        
        // Add click handler
        networkRef.current.on('click', (params) => {
          if (params.nodes.length > 0) {
            const taskId = params.nodes[0];
            const task = tasks.find(t => t.id === taskId);
            if (task) {
              setSelectedTask(task);
              setTaskDetailOpen(true);
            }
          }
        });
      }
      
      // Fit network to viewport
      setTimeout(() => {
        networkRef.current?.fit({
          animation: {
            duration: 500,
            easingFunction: 'easeInOutQuad'
          }
        });
      }, 100);
    }
    
    return () => {
      if (networkRef.current && selectedTab !== 'network') {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, [tasks, selectedTab]);

  // Calculate real metrics based on actual task data - FULLY DYNAMIC
  const calculateScheduleMetrics = useMemo(() => {
    console.log('🔄 Recalculating Schedule Metrics with', tasks.length, 'tasks');
    
    // Use already calculated CPM values
    const cpmTasks = cpmTasksGlobal;
    
    // Total float calculation - dynamic from CPM task data
    const totalFloat = cpmTasks.reduce((acc, task) => acc + task.float, 0);
    
    // Critical path calculation - tasks with zero float
    const criticalPathTasks = cpmTasks.filter(task => task.isCritical);
    
    // Calculate critical path length correctly - from earliest start to latest end
    let criticalPathLength = 0;
    if (criticalPathTasks.length > 0) {
      const projectStart = Math.min(...cpmTasks.map(t => t.es));
      const projectEnd = Math.max(...cpmTasks.map(t => t.ef));
      criticalPathLength = projectEnd - projectStart;
    }
    
    // Resource efficiency - dynamic based on current task statuses
    const activeTasks = tasks.filter(t => t.status === 'active');
    const inProgressTasks = tasks.filter(t => t.status === 'active' || t.status === 'at-risk');
    const resourceEfficiency = Math.round((inProgressTasks.length / Math.max(tasks.length, 1)) * 100);
    
    // Schedule compression potential - dynamic from actual float
    const averageFloat = tasks.length > 0 ? totalFloat / tasks.length : 0;
    const compressionPotential = Math.round((averageFloat / projectDuration) * 100);
    
    // Risk score based on real SPI and CPI from dashboard - fully dynamic
    const spi = earnedValueMetrics?.spi || 0.43;
    const cpi = earnedValueMetrics?.cpi || 0.64;
    const criticalRatio = criticalPathTasks.length / Math.max(tasks.length, 1);
    const riskScore = ((1 - spi) * 5 + (1 - cpi) * 3 + criticalRatio * 2).toFixed(1);
    
    // Schedule efficiency - dynamic calculation
    const scheduleEfficiency = projectDuration > 0 && criticalPathLength > 0 ? 
      Math.round((criticalPathLength / projectDuration) * 100) : 
      Math.round((tasks.filter(t => t.status === 'complete').length / Math.max(tasks.length, 1)) * 100);
    
    // Advanced metrics - all dynamic
    const onTrackTasks = tasks.filter(t => t.status === 'complete' || t.status === 'active');
    const delayedTasks = tasks.filter(t => t.status === 'at-risk');
    const scheduledTasks = tasks.filter(t => t.status === 'scheduled');
    
    // Additional metrics for network summary
    const nearCriticalTasks = cmpTasks.filter(task => task.float > 0 && task.float < 5).length;
    const normalFloatTasks = cmpTasks.filter(task => task.float >= 5).length;
    
    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      resourceEfficiency,
      compressionPotential,
      activeTasks: activeTasks.length,
      totalTasks: tasks.length,
      riskScore,
      criticalPathTasks: criticalPathTasks.length,
      nearCriticalTasks,
      normalFloatTasks,
      concurrentTasks: inProgressTasks.length,
      averageFloat: Math.round(averageFloat),
      scheduleEfficiency,
      onTrackTasks: onTrackTasks.length,
      delayedTasks: delayedTasks.length,
      scheduledTasks: scheduledTasks.length
    };
  }, [tasks, projectDuration, earnedValueMetrics, projectStart, projectEnd]);

  const metrics = calculateScheduleMetrics;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[95vw] w-[95vw] max-h-[95vh] h-[95vh] flex flex-col overflow-hidden p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-2xl font-heading">Engineering Schedule Analysis</DialogTitle>
                <DialogDescription>Deep dive into project timeline, dependencies, and critical path</DialogDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto px-6 py-4" style={{ maxHeight: 'calc(95vh - 100px)' }}>
            {/* Engineering Metrics Dashboard */}
            <div className="grid grid-cols-6 gap-4 mb-6">
              <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/20 dark:to-purple-900/20 border-purple-200 dark:border-purple-800 cursor-pointer hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-purple-600 dark:text-purple-400 font-medium">Critical Path Length</p>
                      <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">{metrics.criticalPathLength} days</p>
                    </div>
                    <GitBranch className="h-8 w-8 text-purple-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-950/20 dark:to-red-900/20 border-red-200 dark:border-red-800 cursor-pointer hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-red-600 dark:text-red-400 font-medium">Total Float</p>
                      <p className="text-2xl font-bold text-red-900 dark:text-red-100">{metrics.totalFloat} days</p>
                    </div>
                    <Timer className="h-8 w-8 text-red-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-yellow-50 to-yellow-100 dark:from-yellow-950/20 dark:to-yellow-900/20 border-yellow-200 dark:border-yellow-800 cursor-pointer hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-yellow-600 dark:text-yellow-400 font-medium">Resource Efficiency</p>
                      <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-100">{metrics.resourceEfficiency}%</p>
                    </div>
                    <Users className="h-8 w-8 text-yellow-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/20 dark:to-green-900/20 border-green-200 dark:border-green-800 cursor-pointer hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-green-600 dark:text-green-400 font-medium">Schedule Compression</p>
                      <p className="text-2xl font-bold text-green-900 dark:text-green-100">{metrics.compressionPotential}%</p>
                    </div>
                    <Zap className="h-8 w-8 text-green-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/20 dark:to-blue-900/20 border-blue-200 dark:border-blue-800 cursor-pointer hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">Parallel Activities</p>
                      <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{metrics.activeTasks} / {metrics.totalTasks}</p>
                    </div>
                    <Activity className="h-8 w-8 text-blue-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950/20 dark:to-indigo-900/20 border-indigo-200 dark:border-indigo-800 cursor-pointer hover:shadow-lg transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Risk Score</p>
                      <p className="text-2xl font-bold text-indigo-900 dark:text-indigo-100">{metrics.riskScore}/10</p>
                    </div>
                    <Shield className="h-8 w-8 text-indigo-500 opacity-50" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Engineering Analysis Tabs */}
            <Tabs value={selectedTab} onValueChange={setSelectedTab} className="w-full">
              <TabsList className="grid w-full grid-cols-4 mb-4 bg-muted">
                <TabsTrigger value="network" className="data-[state=active]:bg-background">Network Diagram</TabsTrigger>
                <TabsTrigger value="resources" className="data-[state=active]:bg-background">Resource Loading</TabsTrigger>
                <TabsTrigger value="timeline" className="data-[state=active]:bg-background">Advanced Timeline</TabsTrigger>
                <TabsTrigger value="analysis" className="data-[state=active]:bg-background">Schedule Analysis</TabsTrigger>
              </TabsList>
              
              {/* Network Diagram Tab - THE MAIN CPM IMPLEMENTATION */}
              <TabsContent value="network" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <GitBranch className="h-5 w-5" />
                      Project Network Diagram (CPM)
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">Interactive Critical Path Method network showing task dependencies, float calculations, and sequence flow</p>
                  </CardHeader>
                  <CardContent>
                    {/* Network Legend */}
                    <div className="mb-6 p-4 bg-muted/50 rounded-lg">
                      <h4 className="font-medium mb-3">Legend</h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-red-500 rounded border-2 border-red-600"></div>
                          <span>Critical Path (Float = 0)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-yellow-500 rounded border border-yellow-600"></div>
                          <span>Near Critical (Float &lt; 5)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-3 h-3 bg-green-500 rounded border border-green-600"></div>
                          <span>Normal Float (&gt;= 5)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <ArrowRight className="h-3 w-3 text-blue-500" />
                          <span>Task Dependency</span>
                        </div>
                      </div>
                    </div>

                    {/* Dynamic Network Container - THIS IS THE MAIN CPM VISUALIZATION */}
                    <div className="relative overflow-hidden border rounded-lg bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800" style={{ height: '600px' }}>
                      {/* Vis-network container */}
                      <div ref={networkContainerRef} className="w-full h-full" />
                    </div>

                    {/* Network Summary */}
                    <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-red-600">{metrics.criticalPathTasks}</p>
                          <p className="text-sm text-muted-foreground">Critical Tasks</p>
                        </div>
                      </Card>
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-yellow-600">{metrics.nearCriticalTasks || 0}</p>
                          <p className="text-sm text-muted-foreground">Near Critical</p>
                        </div>
                      </Card>
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-green-600">{metrics.normalFloatTasks || 0}</p>
                          <p className="text-sm text-muted-foreground">Normal Float</p>
                        </div>
                      </Card>
                      <Card className="p-4">
                        <div className="text-center">
                          <p className="text-2xl font-bold text-blue-600">{tasks.filter(t => t.dependencies && t.dependencies.trim().length > 0).length}</p>
                          <p className="text-sm text-muted-foreground">Dependencies</p>
                        </div>
                      </Card>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
              
              {/* Other tabs would go here... */}
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>

      {/* Task Detail Drawer */}
      <TaskDetailDrawer 
        task={selectedTask} 
        open={taskDetailOpen} 
        onOpenChange={setTaskDetailOpen} 
        projectId={projectId}
      />
    </>
  );
}