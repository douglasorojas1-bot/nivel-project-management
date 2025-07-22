import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Network, 
  BarChart3, 
  AlertTriangle, 
  Activity, 
  Zap, 
  Users, 
  AlertCircle,
  Bot 
} from "lucide-react";
import { Task } from "@shared/schema";
import { useProjectData } from "@/hooks/use-project-data";
import { AIAnalysisDialog } from "./ai-analysis-dialog";

interface EngineeringViewCleanProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
  projectId: number;
  onAnalyze?: (question: string) => Promise<string>;
  prepareData?: () => Promise<any>;
}

export function EngineeringViewClean({ 
  open, 
  onOpenChange, 
  tasks, 
  projectId,
  onAnalyze,
  prepareData 
}: EngineeringViewCleanProps) {
  const { earnedValueMetrics } = useProjectData(projectId);

  // Calculate project timeline
  const allDates = tasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
  const projectStart = allDates.length > 0 ? new Date(Math.min(...allDates.map(d => d.getTime()))) : new Date('2025-01-14');
  const projectEnd = allDates.length > 0 ? new Date(Math.max(...allDates.map(d => d.getTime()))) : new Date('2025-08-29');
  const projectDuration = (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24);

  // Calculate metrics
  const metrics = useMemo(() => {
    // Critical path calculation
    const criticalPathTasks = tasks.filter(task => {
      const taskEnd = new Date(task.endDate);
      const dependentTasks = tasks.filter(t => {
        const deps = t.dependencies ? t.dependencies.split(',').map(d => d.trim()) : [];
        return deps.includes(task.id.toString()) && new Date(t.startDate) < taskEnd;
      });
      return dependentTasks.length > 0 || task.status === 'at-risk';
    });

    // Calculate critical path duration
    const criticalDates = criticalPathTasks.flatMap(t => [new Date(t.startDate), new Date(t.endDate)]);
    const criticalStart = criticalDates.length > 0 ? new Date(Math.min(...criticalDates.map(d => d.getTime()))) : projectStart;
    const criticalEnd = criticalDates.length > 0 ? new Date(Math.max(...criticalDates.map(d => d.getTime()))) : projectEnd;
    const criticalPathLength = (criticalEnd.getTime() - criticalStart.getTime()) / (1000 * 60 * 60 * 24);

    // Total float calculation
    const totalFloat = tasks.reduce((total, task) => {
      const taskEnd = new Date(task.endDate);
      const dependentTasks = tasks.filter(t => {
        const deps = t.dependencies ? t.dependencies.split(',').map(d => d.trim()) : [];
        return deps.includes(task.id.toString());
      });
      const float = dependentTasks.length === 0 ? 5 : 0; // Simple float calculation
      return total + float;
    }, 0);

    // Resource efficiency (based on SPI and CPI)
    const spi = (earnedValueMetrics as any)?.spi || 0.43;
    const cpi = (earnedValueMetrics as any)?.cpi || 0.64;
    const resourceEfficiency = Math.round(spi * Math.min(cpi, 1.0) * 100);

    // Compression potential
    const averageFloat = totalFloat / tasks.length;
    const compressionPotential = (averageFloat / projectDuration) * 100;

    // Active/parallel tasks
    const activeTasks = tasks.filter(t => t.status === 'in-progress').length;

    // Risk score based on performance
    const riskScore = (1 - spi) * 10 + (1 - Math.min(cpi, 1.0)) * 5;

    return {
      criticalPathLength: Math.round(criticalPathLength),
      totalFloat: Math.round(totalFloat),
      resourceEfficiency,
      compressionPotential: Math.round(compressionPotential),
      activeTasks,
      totalTasks: tasks.length,
      riskScore: riskScore.toFixed(1),
      criticalPathTasks: criticalPathTasks.length
    };
  }, [tasks, projectDuration, earnedValueMetrics, projectStart, projectEnd]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl h-[90vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-xl">
            <Network className="h-6 w-6 text-blue-600" />
            Deep dive into project timeline, dependencies, and critical path.
            <div className="ml-auto flex items-center gap-2">
              <Button
                onClick={() => {}}
                className="bg-blue-900 hover:bg-blue-800 text-white shadow-lg px-4 py-2"
              >
                <Bot className="h-4 w-4 mr-2" />
                AI Analysis
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Top Metrics Cards Row - 6 colored cards as shown in screenshot */}
          <div className="grid grid-cols-6 gap-4">
            {/* Critical Path Card - Blue */}
            <div className="p-4 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 text-white text-center">
              <div className="flex items-center justify-center mb-2">
                <BarChart3 className="h-5 w-5" />
              </div>
              <p className="text-xs opacity-90">Critical Path</p>
              <p className="text-xl font-bold">{metrics.criticalPathLength} days</p>
            </div>

            {/* Total Float Card - Red */}
            <div className="p-4 rounded-lg bg-gradient-to-br from-red-500 to-red-600 text-white text-center">
              <div className="flex items-center justify-center mb-2">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <p className="text-xs opacity-90">Total Float</p>
              <p className="text-xl font-bold">{metrics.totalFloat} days</p>
            </div>

            {/* Resource Efficiency Card - Yellow */}
            <div className="p-4 rounded-lg bg-gradient-to-br from-yellow-500 to-yellow-600 text-white text-center">
              <div className="flex items-center justify-center mb-2">
                <Activity className="h-5 w-5" />
              </div>
              <p className="text-xs opacity-90">Resource Efficiency</p>
              <p className="text-xl font-bold">{metrics.resourceEfficiency}%</p>
            </div>

            {/* Compression Potential Card - Green */}
            <div className="p-4 rounded-lg bg-gradient-to-br from-green-500 to-green-600 text-white text-center">
              <div className="flex items-center justify-center mb-2">
                <Zap className="h-5 w-5" />
              </div>
              <p className="text-xs opacity-90">Compression Potential</p>
              <p className="text-xl font-bold">{Math.round(metrics.compressionPotential)} days</p>
            </div>

            {/* Parallel Activities Card - Purple */}
            <div className="p-4 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 text-white text-center">
              <div className="flex items-center justify-center mb-2">
                <Users className="h-5 w-5" />
              </div>
              <p className="text-xs opacity-90">Parallel Activities</p>
              <p className="text-xl font-bold">{metrics.activeTasks} / {metrics.totalTasks}</p>
            </div>

            {/* Schedule Risk Card - Pink */}
            <div className="p-4 rounded-lg bg-gradient-to-br from-pink-500 to-pink-600 text-white text-center">
              <div className="flex items-center justify-center mb-2">
                <AlertCircle className="h-5 w-5" />
              </div>
              <p className="text-xs opacity-90">Schedule Risk</p>
              <p className="text-xl font-bold">
                {parseFloat(metrics.riskScore) >= 7 ? 'High' : parseFloat(metrics.riskScore) >= 4 ? 'Medium' : 'Low'}
              </p>
            </div>
          </div>

          {/* Main Content Grid - Two Columns as shown in screenshot */}
          <div className="grid grid-cols-2 gap-6 h-96">
            {/* Left Column - Network Diagram */}
            <Card className="p-6">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <Network className="h-5 w-5 text-blue-600" />
                  Project Network Diagram (CPM)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center text-muted-foreground py-8 border-2 border-dashed border-gray-200 rounded-lg h-64 flex items-center justify-center">
                  <div>
                    <p className="text-lg mb-4">Interactive CPM Diagram Canvas</p>
                    <div className="flex items-center justify-center gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                        <span>Critical Path: {metrics.criticalPathTasks} tasks</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                        <span>Near Critical: 1 task</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <span>Normal Float: {tasks.length - metrics.criticalPathTasks - 1} tasks</span>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right Column - Schedule Analysis & Insights */}
            <Card className="p-6">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg font-semibold">Schedule Analysis & Insights</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* AI Key Findings */}
                <div>
                  <h4 className="font-medium text-sm mb-2">AI Key Findings</h4>
                  <div className="text-sm text-muted-foreground bg-blue-50 p-3 rounded-lg">
                    <p>
                      The project is currently on its critical path with zero float, 
                      indicating a high risk of delay. The 'Structural Work' task is 
                      only 35% complete but is a key dependency for all 
                      subsequent work.
                    </p>
                  </div>
                </div>

                {/* Schedule Statistics */}
                <div>
                  <h4 className="font-medium text-sm mb-3">Schedule Statistics</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Project Duration</span>
                      <span className="font-medium">{Math.round(projectDuration)} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Critical Path Duration</span>
                      <span className="font-medium">{metrics.criticalPathLength} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Schedule Efficiency</span>
                      <span className="font-medium">{Math.round((metrics.criticalPathLength / projectDuration) * 100)}%</span>
                    </div>
                  </div>
                </div>

                {/* Optimization Opportunities */}
                <div>
                  <h4 className="font-medium text-sm mb-3">Optimization Opportunities</h4>
                  <div className="space-y-2">
                    <div className="bg-yellow-50 p-3 rounded-lg">
                      <p className="font-medium text-sm text-yellow-800">Fast-Tracking</p>
                      <p className="text-xs text-yellow-700 mt-1">
                        Consider running 'MEP Installation' and 'Interior Finishes' 
                        in parallel to potentially recover 15-20 days on the 
                        schedule. This will increase risk and resource strain.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}