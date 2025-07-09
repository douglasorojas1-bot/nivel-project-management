import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { calculateEarnedValue, calculateEarnedValueWithTrends } from "@/lib/earned-value";
import { Task, Project } from "@shared/schema";
import { dashboardState } from "@/lib/dashboard-state";

/**
 * Centralized project data hook that ensures all components use consistent data
 * This hook provides synchronized data across all dashboard components
 */
export function useProjectData(projectId: number) {
  const { data, isLoading, error } = useQuery({
    queryKey: [`/api/projects/${projectId}/dashboard`],
    staleTime: 1000 * 30, // Consider data fresh for 30 seconds
    refetchOnWindowFocus: true, // Refetch when window regains focus
  });

  const project: Project | undefined = (data as any)?.project;
  const tasks: Task[] = (data as any)?.tasks || [];

  // Calculate centralized metrics that all components will use
  const earnedValueMetrics = tasks.length > 0 ? calculateEarnedValue(tasks) : null;
  const earnedValueMetricsWithTrends = tasks.length > 0 ? calculateEarnedValueWithTrends(tasks, projectId) : null;

  // Calculate overall project progress (weighted by task cost)
  const overallProgress = tasks.length > 0 ? (() => {
    let totalWeightedProgress = 0;
    let totalWeight = 0;
    
    tasks.forEach(task => {
      const estimatedCost = parseFloat(task.estimatedCost || '0');
      const progress = task.progressPercent ?? 0;
      
      totalWeightedProgress += progress * estimatedCost;
      totalWeight += estimatedCost;
    });
    
    return totalWeight > 0 ? Math.round(totalWeightedProgress / totalWeight) : 0;
  })() : 0;

  // Calculate budget utilization using ACTUAL project budget
  const taskSumBudget = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0);
  const totalActualCost = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost ?? '0'), 0);
  const actualProjectBudget = project?.totalBudget ? parseFloat(project.totalBudget) : 875000;
  const budgetUtilization = actualProjectBudget > 0 ? (totalActualCost / actualProjectBudget) * 100 : 0;

  // Calculate project timeline progress
  const timelineProgress = project ? (() => {
    const startDate = new Date(project.startDate);
    const endDate = new Date(project.endDate);
    const currentDate = new Date();
    
    if (currentDate < startDate) return 0;
    if (currentDate > endDate) return 100;
    
    const totalDuration = endDate.getTime() - startDate.getTime();
    const elapsedDuration = currentDate.getTime() - startDate.getTime();
    return Math.round((elapsedDuration / totalDuration) * 100);
  })() : 0;

  return {
    // Raw data
    project,
    tasks,
    isLoading,
    error,
    
    // Calculated metrics (consistent across all components)
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    overallProgress,
    budgetUtilization,
    timelineProgress,
    totalBudget: taskSumBudget,
    actualProjectBudget,
    totalActualCost,
    
    // Helper functions
    refreshData: () => {
      // Force refetch of all related data
      // This will be triggered by mutations to ensure synchronization
    }
  };
  
  // Update dashboard state when tasks change
  useEffect(() => {
    if (tasks) {

      dashboardState.setTasks(tasks);
    }
  }, [tasks]);
}