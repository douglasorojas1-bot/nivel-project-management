/**
 * Test utility to verify Single Source of Truth integration
 * for quick action dialogs
 */

import { dashboardState } from "@/lib/dashboard-state";
import { useProjectStore } from "@/stores/projectStore";

export function testSingleSourceOfTruth() {
  try {
    console.log("🧪 TESTING SINGLE SOURCE OF TRUTH INTEGRATION");
    
    // Test Dashboard State
    const dashboardTasks = dashboardState.getTasks();
    const dashboardMetrics = dashboardState.getMetrics();
    
    console.log("📊 Dashboard State:", {
      taskCount: dashboardTasks.length,
      metrics: dashboardMetrics,
      timestamp: new Date().toISOString()
    });
    
    // Test Zustand Store
    const storeState = useProjectStore.getState();
    
    console.log("🏪 Zustand Store State:", {
      project: storeState.project?.name || "No project",
      taskCount: storeState.tasks.length,
      earnedValueMetrics: storeState.earnedValueMetrics,
      timestamp: new Date().toISOString()
    });
    
    // Test synchronization between states
    const dashboardTaskIds = dashboardTasks.map(t => t.id).sort();
    const storeTaskIds = storeState.tasks.map(t => t.id).sort();
    
    const isTasksSynchronized = JSON.stringify(dashboardTaskIds) === JSON.stringify(storeTaskIds);
    
    console.log("🔄 Synchronization Test:", {
      dashboardTaskCount: dashboardTasks.length,
      storeTaskCount: storeState.tasks.length,
      isTasksSynchronized,
      dashboardTaskIds,
      storeTaskIds,
      timestamp: new Date().toISOString()
    });
    
    // Create summary for UI display
    const testResult = {
      dashboardState: {
        taskCount: dashboardTasks.length,
        metrics: dashboardMetrics
      },
      storeState: {
        taskCount: storeState.tasks.length,
        earnedValueMetrics: storeState.earnedValueMetrics
      },
      synchronized: isTasksSynchronized
    };
    
    console.log("✅ TEST COMPLETED - Check console for detailed results");
    
    return testResult;
    
  } catch (error) {
    console.error("❌ TEST FAILED:", error);
    return {
      error: error.message,
      dashboardState: { taskCount: 0, metrics: null },
      storeState: { taskCount: 0, earnedValueMetrics: null },
      synchronized: false
    };
  }
}

/**
 * Test function to simulate task update and verify state updates
 */
export function testTaskUpdate(taskId: number, updates: any) {
  console.log("🔧 TESTING TASK UPDATE:", { taskId, updates });
  
  // Get initial state
  const initialDashboardTasks = dashboardState.getTasks();
  const initialStoreState = useProjectStore.getState();
  
  console.log("📋 Initial State:", {
    dashboardTaskCount: initialDashboardTasks.length,
    storeTaskCount: initialStoreState.tasks.length,
    timestamp: new Date().toISOString()
  });
  
  // Update dashboard state
  dashboardState.updateTask(taskId, updates);
  
  // Update store state
  useProjectStore.getState().updateTask(taskId, updates);
  
  // Verify updates
  const updatedDashboardTasks = dashboardState.getTasks();
  const updatedStoreState = useProjectStore.getState();
  
  const dashboardTask = updatedDashboardTasks.find(t => t.id === taskId);
  const storeTask = updatedStoreState.tasks.find(t => t.id === taskId);
  
  console.log("✅ Updated State:", {
    dashboardTask: dashboardTask ? { id: dashboardTask.id, ...updates } : "Not found",
    storeTask: storeTask ? { id: storeTask.id, ...updates } : "Not found",
    dashboardMetrics: dashboardState.getMetrics(),
    storeMetrics: updatedStoreState.earnedValueMetrics,
    timestamp: new Date().toISOString()
  });
  
  return {
    dashboardUpdated: !!dashboardTask,
    storeUpdated: !!storeTask,
    synchronized: JSON.stringify(dashboardTask) === JSON.stringify(storeTask)
  };
}