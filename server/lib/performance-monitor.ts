/**
 * PERFORMANCE MONITORING & OPTIMIZATION SYSTEM
 * Addresses missing performance tracking, memory monitoring, and bottleneck detection
 */

import { Request, Response, NextFunction } from 'express';
import { performance } from 'perf_hooks';

// Performance Metrics Store
interface PerformanceMetric {
  endpoint: string;
  method: string;
  duration: number;
  memoryUsage: NodeJS.MemoryUsage;
  timestamp: number;
  statusCode: number;
  userAgent?: string;
  ip?: string;
}

interface SystemMetrics {
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
  cpuUsage: NodeJS.CpuUsage;
  activeConnections: number;
  totalRequests: number;
  errorRate: number;
  averageResponseTime: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private readonly maxMetrics = 1000; // Keep last 1000 metrics
  private totalRequests = 0;
  private totalErrors = 0;
  private activeConnections = 0;
  private startTime = Date.now();
  private lastCleanup = Date.now();

  // Add performance metric
  addMetric(metric: PerformanceMetric) {
    this.metrics.push(metric);
    this.totalRequests++;
    
    if (metric.statusCode >= 400) {
      this.totalErrors++;
    }
    
    // Cleanup old metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }
    
    // Periodic cleanup every 5 minutes
    const now = Date.now();
    if (now - this.lastCleanup > 300000) {
      this.cleanup();
      this.lastCleanup = now;
    }
  }

  // Get system metrics
  getSystemMetrics(): SystemMetrics {
    const now = Date.now();
    const recentMetrics = this.metrics.filter(m => now - m.timestamp < 300000); // Last 5 minutes
    
    const averageResponseTime = recentMetrics.length > 0
      ? recentMetrics.reduce((sum, m) => sum + m.duration, 0) / recentMetrics.length
      : 0;
    
    const errorRate = this.totalRequests > 0 
      ? (this.totalErrors / this.totalRequests) * 100 
      : 0;

    return {
      uptime: (now - this.startTime) / 1000,
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      activeConnections: this.activeConnections,
      totalRequests: this.totalRequests,
      errorRate,
      averageResponseTime
    };
  }

  // Get endpoint performance stats
  getEndpointStats(endpoint?: string) {
    let filteredMetrics = this.metrics;
    
    if (endpoint) {
      filteredMetrics = this.metrics.filter(m => m.endpoint === endpoint);
    }
    
    if (filteredMetrics.length === 0) {
      return null;
    }
    
    const durations = filteredMetrics.map(m => m.duration);
    const sortedDurations = durations.sort((a, b) => a - b);
    
    return {
      count: filteredMetrics.length,
      averageResponseTime: durations.reduce((sum, d) => sum + d, 0) / durations.length,
      medianResponseTime: sortedDurations[Math.floor(sortedDurations.length / 2)],
      p95ResponseTime: sortedDurations[Math.floor(sortedDurations.length * 0.95)],
      p99ResponseTime: sortedDurations[Math.floor(sortedDurations.length * 0.99)],
      maxResponseTime: Math.max(...durations),
      minResponseTime: Math.min(...durations),
      errorRate: (filteredMetrics.filter(m => m.statusCode >= 400).length / filteredMetrics.length) * 100
    };
  }

  // Get slow endpoints (> 1000ms)
  getSlowEndpoints(threshold = 1000) {
    const endpointMap = new Map<string, PerformanceMetric[]>();
    
    // Group by endpoint
    this.metrics.forEach(metric => {
      const key = `${metric.method} ${metric.endpoint}`;
      if (!endpointMap.has(key)) {
        endpointMap.set(key, []);
      }
      endpointMap.get(key)!.push(metric);
    });
    
    const slowEndpoints = [];
    
    for (const [endpoint, metrics] of endpointMap) {
      const avgDuration = metrics.reduce((sum, m) => sum + m.duration, 0) / metrics.length;
      if (avgDuration > threshold) {
        slowEndpoints.push({
          endpoint,
          averageResponseTime: avgDuration,
          requestCount: metrics.length,
          slowestRequest: Math.max(...metrics.map(m => m.duration))
        });
      }
    }
    
    return slowEndpoints.sort((a, b) => b.averageResponseTime - a.averageResponseTime);
  }

  // Memory leak detection
  detectMemoryLeaks(): { hasLeak: boolean; trend: 'increasing' | 'stable' | 'decreasing'; details: any } {
    if (this.metrics.length < 10) {
      return { hasLeak: false, trend: 'stable', details: 'Insufficient data' };
    }
    
    const recentMetrics = this.metrics.slice(-10);
    const memoryUsages = recentMetrics.map(m => m.memoryUsage.heapUsed);
    
    // Calculate trend
    let increasing = 0;
    for (let i = 1; i < memoryUsages.length; i++) {
      if (memoryUsages[i] > memoryUsages[i - 1]) {
        increasing++;
      }
    }
    
    const trendRatio = increasing / (memoryUsages.length - 1);
    let trend: 'increasing' | 'stable' | 'decreasing' = 'stable';
    
    if (trendRatio > 0.7) {
      trend = 'increasing';
    } else if (trendRatio < 0.3) {
      trend = 'decreasing';
    }
    
    const currentMemory = memoryUsages[memoryUsages.length - 1];
    const initialMemory = memoryUsages[0];
    const memoryIncrease = ((currentMemory - initialMemory) / initialMemory) * 100;
    
    return {
      hasLeak: trend === 'increasing' && memoryIncrease > 50, // 50% increase
      trend,
      details: {
        memoryIncrease: `${memoryIncrease.toFixed(2)}%`,
        currentHeapUsed: `${(currentMemory / 1024 / 1024).toFixed(2)} MB`,
        trendRatio: trendRatio.toFixed(2)
      }
    };
  }
  
  // Cleanup old metrics
  private cleanup() {
    const tenMinutesAgo = Date.now() - 600000; // 10 minutes
    this.metrics = this.metrics.filter(m => m.timestamp > tenMinutesAgo);
  }

  // Connection tracking
  incrementConnections() {
    this.activeConnections++;
  }

  decrementConnections() {
    this.activeConnections = Math.max(0, this.activeConnections - 1);
  }

  // Reset stats
  reset() {
    this.metrics = [];
    this.totalRequests = 0;
    this.totalErrors = 0;
    this.startTime = Date.now();
  }
}

// Global performance monitor instance
export const performanceMonitor = new PerformanceMonitor();

// Performance tracking middleware
export const performanceMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = performance.now();
  const startMemory = process.memoryUsage();
  
  performanceMonitor.incrementConnections();

  res.on('finish', () => {
    const endTime = performance.now();
    const duration = endTime - startTime;
    const endMemory = process.memoryUsage();

    performanceMonitor.addMetric({
      endpoint: req.route?.path || req.path,
      method: req.method,
      duration,
      memoryUsage: endMemory,
      timestamp: Date.now(),
      statusCode: res.statusCode,
      userAgent: req.get('User-Agent'),
      ip: req.ip
    });

    performanceMonitor.decrementConnections();

    // Log slow requests
    if (duration > 1000) {
      console.warn(`🐌 SLOW REQUEST: ${req.method} ${req.originalUrl} took ${duration.toFixed(2)}ms`);
    }

    // Log memory spikes
    const memoryDiff = endMemory.heapUsed - startMemory.heapUsed;
    if (memoryDiff > 10 * 1024 * 1024) { // 10MB increase
      console.warn(`📈 MEMORY SPIKE: ${req.method} ${req.originalUrl} used ${(memoryDiff / 1024 / 1024).toFixed(2)}MB`);
    }
  });

  next();
};

// Performance metrics endpoint
export const performanceMetricsHandler = (req: Request, res: Response) => {
  const { endpoint } = req.query;
  
  const systemMetrics = performanceMonitor.getSystemMetrics();
  const endpointStats = performanceMonitor.getEndpointStats(endpoint as string);
  const slowEndpoints = performanceMonitor.getSlowEndpoints();
  const memoryLeakCheck = performanceMonitor.detectMemoryLeaks();

  res.json({
    system: systemMetrics,
    endpoint: endpointStats,
    slowEndpoints,
    memoryLeak: memoryLeakCheck,
    timestamp: new Date().toISOString()
  });
};

// React component performance tracking
export const trackComponentRender = (componentName: string, renderTime: number) => {
  if (renderTime > 100) { // Log slow component renders (>100ms)
    console.warn(`🐌 SLOW COMPONENT RENDER: ${componentName} took ${renderTime.toFixed(2)}ms`);
  }
};

// Memory usage monitoring for large operations
export const withMemoryTracking = async <T>(
  operation: () => Promise<T>,
  operationName: string
): Promise<T> => {
  const startMemory = process.memoryUsage();
  const startTime = performance.now();

  try {
    const result = await operation();
    
    const endTime = performance.now();
    const endMemory = process.memoryUsage();
    const duration = endTime - startTime;
    const memoryUsed = endMemory.heapUsed - startMemory.heapUsed;

    console.log(`⚡ OPERATION: ${operationName} completed in ${duration.toFixed(2)}ms using ${(memoryUsed / 1024 / 1024).toFixed(2)}MB`);

    return result;
  } catch (error) {
    const endTime = performance.now();
    const endMemory = process.memoryUsage();
    const duration = endTime - startTime;
    const memoryUsed = endMemory.heapUsed - startMemory.heapUsed;

    console.error(`❌ OPERATION FAILED: ${operationName} failed after ${duration.toFixed(2)}ms using ${(memoryUsed / 1024 / 1024).toFixed(2)}MB`, error);
    throw error;
  }
};

// Performance alert thresholds
export const PERFORMANCE_ALERTS = {
  SLOW_REQUEST_THRESHOLD: 2000, // 2 seconds
  HIGH_MEMORY_USAGE: 500 * 1024 * 1024, // 500MB
  HIGH_ERROR_RATE: 5, // 5% error rate
  CONNECTION_LIMIT: 100 // 100 concurrent connections
};

// Performance alert checker
export const checkPerformanceAlerts = () => {
  const metrics = performanceMonitor.getSystemMetrics();
  const alerts = [];

  if (metrics.averageResponseTime > PERFORMANCE_ALERTS.SLOW_REQUEST_THRESHOLD) {
    alerts.push(`High average response time: ${metrics.averageResponseTime.toFixed(2)}ms`);
  }

  if (metrics.memoryUsage.heapUsed > PERFORMANCE_ALERTS.HIGH_MEMORY_USAGE) {
    alerts.push(`High memory usage: ${(metrics.memoryUsage.heapUsed / 1024 / 1024).toFixed(2)}MB`);
  }

  if (metrics.errorRate > PERFORMANCE_ALERTS.HIGH_ERROR_RATE) {
    alerts.push(`High error rate: ${metrics.errorRate.toFixed(2)}%`);
  }

  if (metrics.activeConnections > PERFORMANCE_ALERTS.CONNECTION_LIMIT) {
    alerts.push(`High connection count: ${metrics.activeConnections}`);
  }

  if (alerts.length > 0) {
    console.warn('🚨 PERFORMANCE ALERTS:');
    alerts.forEach(alert => console.warn(`   - ${alert}`));
  }

  return alerts;
};

// Periodic performance monitoring
let performanceCheckInterval: NodeJS.Timeout;

export const startPerformanceMonitoring = (intervalMs = 60000) => {
  if (performanceCheckInterval) {
    clearInterval(performanceCheckInterval);
  }

  performanceCheckInterval = setInterval(() => {
    checkPerformanceAlerts();
    
    // Log memory leak detection
    const memoryLeak = performanceMonitor.detectMemoryLeaks();
    if (memoryLeak.hasLeak) {
      console.error('🚨 MEMORY LEAK DETECTED:', memoryLeak.details);
    }
  }, intervalMs);

  console.log('✅ Performance monitoring started');
};

export const stopPerformanceMonitoring = () => {
  if (performanceCheckInterval) {
    clearInterval(performanceCheckInterval);
    console.log('⏹️  Performance monitoring stopped');
  }
};