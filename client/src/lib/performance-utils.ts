import { useEffect, useMemo, useState } from 'react';
import { debounce } from 'lodash';

/**
 * Performance utilities for optimizing expensive calculations
 */

/**
 * Hook to debounce expensive calculations
 * @param calculationFn - The expensive calculation function
 * @param dependencies - Array of dependencies that trigger recalculation
 * @param delay - Debounce delay in milliseconds (default: 300)
 * @returns {any} The debounced calculation result
 */
export const useDebouncedCalculation = <T>(
  calculationFn: () => T,
  dependencies: any[],
  delay: number = 300
): T => {
  const [result, setResult] = useState<T>(() => calculationFn());

  useEffect(() => {
    const run = debounce(() => {
      setResult(calculationFn());
    }, delay);
    run();
    return () => {
      run.cancel();
    };
  }, [delay, calculationFn, ...dependencies]);

  return result;
};

/**
 * Performance monitoring utility for tracking slow operations
 * @param operation - Function to monitor
 * @param operationName - Name for logging
 * @returns {Promise<T>} The result of the operation
 */
export const monitorPerformance = async <T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<T> => {
  const startTime = performance.now();
  
  try {
    const result = await operation();
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    if (duration > 100) { // Log operations taking more than 100ms
      console.warn(`Slow operation detected: ${operationName} took ${duration.toFixed(2)}ms`);
    }
    
    return result;
  } catch (error) {
    const endTime = performance.now();
    const duration = endTime - startTime;
    console.error(`Operation failed: ${operationName} failed after ${duration.toFixed(2)}ms`, error);
    throw error;
  }
};

/**
 * Utility to batch multiple API calls for better performance
 * @param apiCalls - Array of API call functions
 * @param batchSize - Number of concurrent calls (default: 3)
 * @returns {Promise<T[]>} Array of results
 */
export const batchApiCalls = async <T>(
  apiCalls: (() => Promise<T>)[],
  batchSize: number = 3
): Promise<T[]> => {
  const results: T[] = [];
  
  for (let i = 0; i < apiCalls.length; i += batchSize) {
    const batch = apiCalls.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(batch.map(call => call()));
    
    batchResults.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else {
        console.error(`API call ${i + index} failed:`, result.reason);
        throw result.reason;
      }
    });
  }
  
  return results;
};

/**
 * Memory-efficient array processing for large datasets
 * @param array - Array to process
 * @param processor - Function to process each item
 * @param chunkSize - Size of processing chunks (default: 100)
 * @returns {Promise<T[]>} Processed array
 */
export const processArrayInChunks = async <T, U>(
  array: T[],
  processor: (item: T) => U,
  chunkSize: number = 100
): Promise<U[]> => {
  const results: U[] = [];
  
  for (let i = 0; i < array.length; i += chunkSize) {
    const chunk = array.slice(i, i + chunkSize);
    const chunkResults = chunk.map(processor);
    results.push(...chunkResults);
    
    // Allow other tasks to run between chunks
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  
  return results;
};