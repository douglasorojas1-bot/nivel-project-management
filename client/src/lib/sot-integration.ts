/**
 * SINGLE SOURCE OF TRUTH (SOT) INTEGRATION
 * 
 * This file provides integration utilities to ensure ALL components
 * across the entire application use the SOT consistently.
 * 
 * NO component should manage its own state for dynamic data.
 * ALL data flows through the global SOT.
 */

import { useGlobalState } from './global-state';
import { queryClient } from './queryClient';
import { Task, Project, ProgressUpdate } from '@shared/schema';

// ============================================================================
// DATA SYNCHRONIZATION - Between server and SOT
// ============================================================================

const syncDataWithServer = async (projectId: number) => {
  const setLoading = useGlobalState.getState().setLoading;
  const syncWithServer = useGlobalState.getState().syncWithServer;
  
  setLoading(true);
  
  try {
    // Fetch fresh data from server
    const response = await fetch(`/api/projects/${projectId}/dashboard`);
    const data = await response.json();
    
    // Sync with global state
    syncWithServer(data);
    
    console.log('✅ SOT: Data synchronized with server', { 
      projectId,
      taskCount: data.tasks?.length || 0,
      timestamp: new Date()
    });
    
  } catch (error) {
    console.error('❌ SOT: Failed to sync with server', error);
  } finally {
    setLoading(false);
  }
};

// NEW: Load all projects for Projects page
const loadAllProjects = async () => {
  const setLoading = useGlobalState.getState().setLoading;
  const setProjects = useGlobalState.getState().setProjects;
  
  setLoading(true);
  
  try {
    // Fetch all projects from server
    const response = await fetch('/api/projects');
    const projects = await response.json();
    
    // Update global state with all projects
    setProjects(projects);
    
    console.log('✅ SOT: All projects loaded', { 
      projectCount: projects.length,
      timestamp: new Date()
    });
    
    return projects;
    
  } catch (error) {
    console.error('❌ SOT: Failed to load projects', error);
    return [];
  } finally {
    setLoading(false);
  }
};

// ============================================================================
// TASK OPERATIONS - All task operations go through SOT
// ============================================================================

const updateTaskInSOT = async (taskId: number, updates: Partial<Task>) => {
  const updateTask = useGlobalState.getState().updateTask;
  const setUpdating = useGlobalState.getState().setUpdating;
  
  setUpdating(true);
  
  try {
    // Update SOT immediately (optimistic update)
    updateTask(taskId, updates);
    
    // Sync with server
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    
    console.log('✅ SOT: Task updated', { taskId, updates, timestamp: new Date() });
    
  } catch (error) {
    console.error('❌ SOT: Failed to update task', error);
    // TODO: Implement rollback on failure
  } finally {
    setUpdating(false);
  }
};

const updateTaskProgressInSOT = async (taskId: number, progress: number) => {
  const updateTaskProgress = useGlobalState.getState().updateTaskProgress;
  const setUpdating = useGlobalState.getState().setUpdating;
  
  setUpdating(true);
  
  try {
    // Update SOT immediately (optimistic update)
    updateTaskProgress(taskId, progress);
    
    // Sync with server
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ progressPercent: progress })
    });
    
    console.log('✅ SOT: Task progress updated', { taskId, progress, timestamp: new Date() });
    
  } catch (error) {
    console.error('❌ SOT: Failed to update task progress', error);
  } finally {
    setUpdating(false);
  }
};

const updateTaskCostInSOT = async (taskId: number, actualCost: number) => {
  const updateTaskCost = useGlobalState.getState().updateTaskCost;
  const setUpdating = useGlobalState.getState().setUpdating;
  
  setUpdating(true);
  
  try {
    // Update SOT immediately (optimistic update)
    updateTaskCost(taskId, actualCost);
    
    // Sync with server
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualCost: actualCost.toString() })
    });
    
    console.log('✅ SOT: Task cost updated', { taskId, actualCost, timestamp: new Date() });
    
  } catch (error) {
    console.error('❌ SOT: Failed to update task cost', error);
  } finally {
    setUpdating(false);
  }
};

const addTaskToSOT = async (task: Omit<Task, 'id'>) => {
  const addTask = useGlobalState.getState().addTask;
  const setUpdating = useGlobalState.getState().setUpdating;
  
  setUpdating(true);
  
  try {
    // Add to server first
    const response = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task)
    });
    
    const newTask = await response.json();
    
    // Add to SOT
    addTask(newTask);
    
    console.log('✅ SOT: Task added', { taskId: newTask.id, timestamp: new Date() });
    
  } catch (error) {
    console.error('❌ SOT: Failed to add task', error);
  } finally {
    setUpdating(false);
  }
};

// ============================================================================
// PROJECT OPERATIONS - All project operations go through SOT
// ============================================================================

const updateProjectInSOT = async (projectId: number, updates: Partial<Project>) => {
  const updateProject = useGlobalState.getState().updateProject;
  const setUpdating = useGlobalState.getState().setUpdating;
  
  setUpdating(true);
  
  try {
    // Update SOT immediately (optimistic update)
    updateProject(projectId, updates);
    
    // Sync with server
    await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    
    console.log('✅ SOT: Project updated', { projectId, updates, timestamp: new Date() });
    
  } catch (error) {
    console.error('❌ SOT: Failed to update project', error);
  } finally {
    setUpdating(false);
  }
};

// ============================================================================
// PROGRESS UPDATE OPERATIONS - All progress operations go through SOT
// ============================================================================

const addProgressUpdateToSOT = async (update: Omit<ProgressUpdate, 'id'>) => {
  const addProgressUpdate = useGlobalState.getState().addProgressUpdate;
  const setUpdating = useGlobalState.getState().setUpdating;
  
  setUpdating(true);
  
  try {
    // Add to server first
    const response = await fetch('/api/progress-updates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update)
    });
    
    const newUpdate = await response.json();
    
    // Add to SOT
    addProgressUpdate(newUpdate);
    
    console.log('✅ SOT: Progress update added', { updateId: newUpdate.id, timestamp: new Date() });
    
  } catch (error) {
    console.error('❌ SOT: Failed to add progress update', error);
  } finally {
    setUpdating(false);
  }
};

// ============================================================================
// UNIVERSAL REFRESH - Force refresh all data
// ============================================================================

const forceRefreshSOT = async () => {
  const forceRefresh = useGlobalState.getState().forceRefresh;
  const selectedProjectId = useGlobalState.getState().ui.selectedProjectId;
  
  console.log('🔄 SOT: Force refresh triggered', { timestamp: new Date() });
  
  // Refresh from server
  await syncDataWithServer(selectedProjectId);
  
  // Force recalculation
  forceRefresh();
  
  // Invalidate React Query cache
  queryClient.invalidateQueries();
  
  console.log('✅ SOT: Force refresh completed', { timestamp: new Date() });
};

// ============================================================================
// COMPONENT INTEGRATION HELPERS
// ============================================================================

const useSOTTaskData = () => {
  const tasks = useGlobalState(state => state.tasks);
  const taskFilter = useGlobalState(state => state.ui.taskFilter);
  const tradeFilter = useGlobalState(state => state.ui.tradeFilter);
  const selectedTaskId = useGlobalState(state => state.ui.selectedTaskId);
  const earnedValueMetrics = useGlobalState(state => state.earnedValueMetrics);
  const scheduleMetrics = useGlobalState(state => state.scheduleMetrics);
  
  return {
    tasks,
    taskFilter,
    tradeFilter,
    selectedTaskId,
    earnedValueMetrics,
    scheduleMetrics,
    // Actions
    updateTask: updateTaskInSOT,
    updateTaskProgress: updateTaskProgressInSOT,
    updateTaskCost: updateTaskCostInSOT,
    addTask: addTaskToSOT
  };
};

const useSOTProjectData = () => {
  const projects = useGlobalState(state => state.projects);
  const currentProject = useGlobalState(state => state.currentProject);
  const tasks = useGlobalState(state => state.tasks);
  const earnedValueMetrics = useGlobalState(state => state.earnedValueMetrics);
  const scheduleMetrics = useGlobalState(state => state.scheduleMetrics);
  const reportsData = useGlobalState(state => state.reportsData);
  const ui = useGlobalState(state => state.ui);
  
  return {
    projects,
    currentProject,
    tasks,
    earnedValueMetrics,
    scheduleMetrics,
    reportsData,
    ui,
    // Actions
    updateProject: updateProjectInSOT,
    syncData: syncDataWithServer,
    forceRefresh: forceRefreshSOT
  };
};

const useSOTUIState = () => {
  const ui = useGlobalState(state => state.ui);
  const {
    setTaskFilter,
    setTradeFilter,
    setSelectedTask,
    setCurrentPage,
    setDialogOpen,
    setCompactView,
    setDarkMode
  } = useGlobalState(state => state);
  
  return {
    ui,
    setTaskFilter,
    setTradeFilter,
    setSelectedTask,
    setCurrentPage,
    setDialogOpen,
    setCompactView,
    setDarkMode
  };
};

// ============================================================================
// DEBUGGING AND TESTING
// ============================================================================

const testSOTIntegration = () => {
  const state = useGlobalState.getState();
  
  const report = {
    timestamp: new Date(),
    projectsCount: state.projects.length,
    tasksCount: state.tasks.length,
    progressUpdatesCount: state.progressUpdates.length,
    currentProject: state.currentProject?.name || 'None',
    earnedValueMetrics: state.earnedValueMetrics,
    scheduleMetrics: state.scheduleMetrics,
    uiState: state.ui,
    lastUpdateTime: state.ui.lastUpdateTime
  };
  
  console.log('🧪 SOT Integration Test Report:', report);
  
  return report;
};

// ============================================================================
// EXPORT - Single export statement (no duplicates)
// ============================================================================

export {
  syncDataWithServer,
  loadAllProjects,
  updateTaskInSOT,
  updateTaskProgressInSOT,
  updateTaskCostInSOT,
  addTaskToSOT,
  updateProjectInSOT,
  addProgressUpdateToSOT,
  forceRefreshSOT,
  useSOTTaskData,
  useSOTProjectData,
  useSOTUIState,
  testSOTIntegration
};