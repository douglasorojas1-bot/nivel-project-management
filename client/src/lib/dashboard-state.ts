/**
 * Centralized Dashboard State Management
 * Single source of truth for all task data and reactive updates
 */

import { Task } from "@shared/schema";
import { calculateCompleteEarnedValueMetrics } from "./earned-value";

type DashboardUpdateListener = () => void;

class DashboardState {
  private tasks: Task[] = [];
  private listeners: Set<DashboardUpdateListener> = new Set();
  
  // Set tasks data (single source of truth)
  setTasks(newTasks: Task[]) {
    console.log('📊 Dashboard State: Tasks updated', newTasks.map(t => ({ name: t.name, progress: t.progressPercent })));
    this.tasks = [...newTasks];
    this.notifyListeners();
  }
  
  // Get current tasks data
  getTasks(): Task[] {
    return [...this.tasks];
  }
  
  // Update a specific task
  updateTask(taskId: number, updates: Partial<Task>) {
    console.log('🔄 Dashboard State: Updating task', taskId, updates);
    this.tasks = this.tasks.map(task => 
      task.id === taskId ? { ...task, ...updates } : task
    );
    this.notifyListeners();
  }
  
  // Get fresh calculated metrics
  getMetrics() {
    return calculateCompleteEarnedValueMetrics(this.tasks);
  }
  
  // Subscribe to state changes
  subscribe(listener: DashboardUpdateListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  
  // Notify all components of state changes
  private notifyListeners() {
    console.log('🔔 Dashboard State: Notifying', this.listeners.size, 'listeners of state change');
    this.listeners.forEach(listener => listener());
  }
  
  // Force complete dashboard refresh
  forceRefresh() {
    console.log('🔄 Dashboard State: Force refresh triggered');
    this.notifyListeners();
  }
}

// Global dashboard state instance
export const dashboardState = new DashboardState();

// Hook for React components to subscribe to state changes
import { useState, useEffect } from 'react';

export function useDashboardState() {
  const [, forceUpdate] = useState({});
  
  useEffect(() => {
    const unsubscribe = dashboardState.subscribe(() => {
      console.log('⚡ Component reacting to dashboard state change');
      forceUpdate({});
    });
    
    return unsubscribe;
  }, []);
  
  return {
    tasks: dashboardState.getTasks(),
    metrics: dashboardState.getMetrics(),
    updateTask: dashboardState.updateTask.bind(dashboardState),
    setTasks: dashboardState.setTasks.bind(dashboardState),
    forceRefresh: dashboardState.forceRefresh.bind(dashboardState)
  };
}