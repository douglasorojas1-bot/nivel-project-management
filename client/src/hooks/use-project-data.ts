import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { calculateEarnedValueWithTrends, calculateCompleteEarnedValueMetrics } from "@/lib/earned-value";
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

  // Canonical source is server EVM from /dashboard.
  // Client calculation is a degraded fallback for temporary/offline gaps.
  const serverMetrics = (data as any)?.earnedValueMetrics;
  const hasServerEvm = Boolean(serverMetrics);
  const earnedValueMetrics = serverMetrics ? {
    plannedValue: serverMetrics.pv,
    earnedValue: serverMetrics.ev,
    actualCost: serverMetrics.ac,
    scheduleVariance: serverMetrics.sv,
    costVariance: serverMetrics.cv,
    schedulePerformanceIndex: serverMetrics.spi,
    schedulePerformanceState: serverMetrics.schedulePerformanceState ?? "computed",
    schedulePerformanceIndexRaw: serverMetrics.schedulePerformanceIndexRaw ?? null,
    costPerformanceIndex: serverMetrics.cpi,
    costPerformanceState: serverMetrics.costPerformanceState ?? "computed",
    costPerformanceIndexRaw: serverMetrics.costPerformanceIndexRaw ?? null,
  } : (tasks.length > 0 ? calculateCompleteEarnedValueMetrics(tasks) : null);
  const earnedValueMetricsWithTrends = tasks.length > 0
    ? calculateEarnedValueWithTrends(tasks, projectId)
    : null;
  const evmComputationMode: "server_canonical" | "client_fallback" = hasServerEvm
    ? "server_canonical"
    : "client_fallback";

  // Calculate industry-standard Percent Complete using EV/Budget (cost-weighted)
  const percentComplete = tasks.length > 0 && earnedValueMetrics ? (() => {
    const totalProjectBudget = project?.totalBudget ? parseFloat(project.totalBudget) : 0;
    return totalProjectBudget > 0 ? Math.round((earnedValueMetrics.earnedValue / totalProjectBudget) * 100) : 0;
  })() : 0;

  // Calculate budget utilization using ACTUAL project budget
  const taskSumBudget = tasks.reduce((sum, task) => sum + parseFloat(task.estimatedCost ?? '0'), 0);
  const totalActualCost = tasks.reduce((sum, task) => sum + parseFloat(task.actualCost ?? '0'), 0);
  const actualProjectBudget = project?.totalBudget ? parseFloat(project.totalBudget) : 0;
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

  // Update dashboard state when tasks change
  useEffect(() => {
    if (tasks) {
      dashboardState.setTasks(tasks);
    }
  }, [tasks]);

  return {
    // Raw data
    project,
    tasks,
    isLoading,
    error,
    
    // Calculated metrics (consistent across all components)
    earnedValueMetrics,
    earnedValueMetricsWithTrends,
    evmComputationMode,
    percentComplete,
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
}