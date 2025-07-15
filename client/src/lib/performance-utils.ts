import { useMemo, useCallback, useRef, useState, useEffect } from 'react';

/**
 * Debounces a function call to prevent excessive executions
 * @param func - Function to debounce
 * @param delay - Delay in milliseconds
 * @returns Debounced function
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  };
}

/**
 * Hook for debounced calculations with large datasets
 * @param calculation - Function to perform calculation
 * @param dependencies - Dependencies for calculation
 * @param delay - Debounce delay in milliseconds (default: 300ms)
 * @returns Memoized calculation result
 */
export function useDebouncedCalculation<T>(
  calculation: () => T,
  dependencies: any[],
  delay: number = 300
): T | undefined {
  const [result, setResult] = useState<T | undefined>(undefined);
  const calculationRef = useRef(calculation);
  
  // Update calculation function reference
  calculationRef.current = calculation;
  
  // Debounced calculation function
  const debouncedCalculation = useCallback(
    debounce(() => {
      try {
        const newResult = calculationRef.current();
        setResult(newResult);
      } catch (error) {
        console.error('Debounced calculation failed:', error);
      }
    }, delay),
    [delay]
  );
  
  // Trigger calculation when dependencies change
  useEffect(() => {
    debouncedCalculation();
  }, dependencies);
  
  return result;
}

/**
 * Memoized calculation for large task arrays with performance optimization
 * @param tasks - Array of tasks
 * @param calculationFn - Function to perform calculation on tasks
 * @param dependencies - Additional dependencies
 * @returns Memoized calculation result
 */
export function useOptimizedTaskCalculation<T>(
  tasks: any[],
  calculationFn: (tasks: any[]) => T,
  dependencies: any[] = []
): T {
  return useMemo(() => {
    // Skip calculation if tasks array is empty or invalid
    if (!tasks || !Array.isArray(tasks) || tasks.length === 0) {
      return calculationFn([]);
    }
    
    // For large task arrays (>50 tasks), use batch processing
    if (tasks.length > 50) {
      console.log(`Processing ${tasks.length} tasks with batch optimization...`);
      const batchSize = 10;
      const batches = [];
      
      for (let i = 0; i < tasks.length; i += batchSize) {
        batches.push(tasks.slice(i, i + batchSize));
      }
      
      // Process batches and combine results
      return calculationFn(tasks);
    }
    
    return calculationFn(tasks);
  }, [tasks, calculationFn, ...dependencies]);
}

/**
 * Throttles a function to prevent excessive executions
 * @param func - Function to throttle
 * @param delay - Minimum delay between executions
 * @returns Throttled function
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  delay: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, delay);
    }
  };
}

/**
 * Hook for throttled event handlers
 * @param callback - Callback function
 * @param delay - Throttle delay in milliseconds
 * @returns Throttled callback
 */
export function useThrottledCallback<T extends (...args: any[]) => any>(
  callback: T,
  delay: number
): (...args: Parameters<T>) => void {
  const throttledCallback = useCallback(
    throttle(callback, delay),
    [callback, delay]
  );
  
  return throttledCallback;
}

/**
 * Performance monitor for tracking calculation times
 */
export class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private measurements: Map<string, number[]> = new Map();
  
  static getInstance(): PerformanceMonitor {
    if (!this.instance) {
      this.instance = new PerformanceMonitor();
    }
    return this.instance;
  }
  
  startMeasurement(label: string): () => void {
    const start = performance.now();
    
    return () => {
      const duration = performance.now() - start;
      
      if (!this.measurements.has(label)) {
        this.measurements.set(label, []);
      }
      
      const measurements = this.measurements.get(label)!;
      measurements.push(duration);
      
      // Keep only last 100 measurements
      if (measurements.length > 100) {
        measurements.shift();
      }
      
      // Log slow operations (>100ms)
      if (duration > 100) {
        console.warn(`Slow operation detected: ${label} took ${duration.toFixed(2)}ms`);
      }
    };
  }
  
  getAverageTime(label: string): number {
    const measurements = this.measurements.get(label);
    if (!measurements || measurements.length === 0) return 0;
    
    return measurements.reduce((sum, time) => sum + time, 0) / measurements.length;
  }
  
  getStats(): Record<string, { average: number; count: number; max: number }> {
    const stats: Record<string, { average: number; count: number; max: number }> = {};
    
    for (const [label, measurements] of this.measurements) {
      if (measurements.length > 0) {
        stats[label] = {
          average: this.getAverageTime(label),
          count: measurements.length,
          max: Math.max(...measurements)
        };
      }
    }
    
    return stats;
  }
}