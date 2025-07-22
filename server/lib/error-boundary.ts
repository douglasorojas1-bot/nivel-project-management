/**
 * COMPREHENSIVE ERROR HANDLING SYSTEM
 * Addresses missing error boundaries, recovery patterns, and graceful degradation
 */

import { Request, Response, NextFunction } from 'express';

// Error Types Enumeration
export enum ErrorType {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  EXTERNAL_SERVICE_ERROR = 'EXTERNAL_SERVICE_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
}

// Custom Error Class with Enhanced Context
export class AppError extends Error {
  public readonly type: ErrorType;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly context?: any;
  public readonly timestamp: Date;
  public readonly requestId?: string;

  constructor(
    message: string,
    type: ErrorType,
    statusCode: number,
    isOperational: boolean = true,
    context?: any,
    requestId?: string
  ) {
    super(message);
    
    this.type = type;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.context = context;
    this.timestamp = new Date();
    this.requestId = requestId;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Specific Error Classes
export class ValidationError extends AppError {
  constructor(message: string, context?: any, requestId?: string) {
    super(message, ErrorType.VALIDATION_ERROR, 400, true, context, requestId);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string | number, requestId?: string) {
    const message = id ? `${resource} with ID ${id} not found` : `${resource} not found`;
    super(message, ErrorType.RESOURCE_NOT_FOUND, 404, true, { resource, id }, requestId);
  }
}

export class ExternalServiceError extends AppError {
  constructor(service: string, originalError: Error, requestId?: string) {
    super(
      `External service ${service} is unavailable: ${originalError.message}`,
      ErrorType.EXTERNAL_SERVICE_ERROR,
      503,
      true,
      { service, originalError: originalError.message },
      requestId
    );
  }
}

export class TimeoutError extends AppError {
  constructor(operation: string, timeoutMs: number, requestId?: string) {
    super(
      `Operation ${operation} timed out after ${timeoutMs}ms`,
      ErrorType.TIMEOUT_ERROR,
      408,
      true,
      { operation, timeoutMs },
      requestId
    );
  }
}

// Request ID Generation Middleware
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId = req.headers['x-request-id'] || 
                   `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  req.requestId = requestId as string;
  res.setHeader('X-Request-ID', requestId);
  
  next();
};

// Enhanced Error Handler Middleware
export const errorHandlerMiddleware = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Generate request ID if not present
  const requestId = req.requestId || res.get('X-Request-ID') || 'unknown';

  // Handle operational vs programming errors
  if (error instanceof AppError) {
    // Operational error - safe to expose to client
    logError(error, req, 'OPERATIONAL');
    
    return res.status(error.statusCode).json({
      error: {
        type: error.type,
        message: error.message,
        requestId,
        timestamp: error.timestamp.toISOString(),
        ...(process.env.NODE_ENV === 'development' && {
          context: error.context,
          stack: error.stack
        })
      }
    });
  }

  // Programming error - log full details but sanitize response
  logError(error, req, 'PROGRAMMING');
  
  // Don't expose internal errors in production
  const message = process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : error.message;

  return res.status(500).json({
    error: {
      type: ErrorType.INTERNAL_SERVER_ERROR,
      message,
      requestId,
      timestamp: new Date().toISOString(),
      ...(process.env.NODE_ENV === 'development' && {
        stack: error.stack
      })
    }
  });
};

// Comprehensive Error Logging
const logError = (error: Error | AppError, req: Request, category: 'OPERATIONAL' | 'PROGRAMMING') => {
  const requestId = req.requestId || 'unknown';
  const timestamp = new Date().toISOString();
  
  const logContext = {
    requestId,
    timestamp,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    category,
    ...(error instanceof AppError && {
      errorType: error.type,
      context: error.context
    })
  };

  if (category === 'PROGRAMMING') {
    console.error('💀 PROGRAMMING ERROR:', {
      ...logContext,
      message: error.message,
      stack: error.stack
    });
    
    // In production, you'd send this to monitoring service
    if (process.env.NODE_ENV === 'production') {
      // sendToMonitoringService(error, logContext);
    }
  } else {
    console.warn('⚠️  OPERATIONAL ERROR:', {
      ...logContext,
      message: error.message
    });
  }
};

// Async Error Handler Wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Graceful Shutdown Handler
export const gracefulShutdownHandler = (server: any) => {
  const shutdown = (signal: string) => {
    console.log(`\n🛑 ${signal} received. Starting graceful shutdown...`);
    
    server.close((err?: Error) => {
      if (err) {
        console.error('❌ Error during server shutdown:', err);
        process.exit(1);
      }
      
      console.log('✅ Server closed successfully');
      
      // Close database connections, clear intervals, etc.
      console.log('🧹 Cleaning up resources...');
      
      // Exit gracefully
      process.exit(0);
    });
    
    // Force close after timeout
    setTimeout(() => {
      console.error('💀 Force closing server due to timeout');
      process.exit(1);
    }, 30000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  
  // Handle uncaught exceptions
  process.on('uncaughtException', (error) => {
    console.error('💀 UNCAUGHT EXCEPTION:', error);
    shutdown('UNCAUGHT_EXCEPTION');
  });
  
  // Handle unhandled promise rejections
  process.on('unhandledRejection', (reason, promise) => {
    console.error('💀 UNHANDLED PROMISE REJECTION:', { reason, promise });
    shutdown('UNHANDLED_REJECTION');
  });
};

// Health Check Endpoint
export const healthCheckHandler = async (req: Request, res: Response) => {
  const requestId = req.requestId || 'health-check';
  
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      requestId,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      version: process.version,
      environment: process.env.NODE_ENV,
      services: {
        // Add external service checks here
        storage: 'healthy', // Check storage connection
        ai_service: 'healthy' // Check AI API connection
      }
    };

    res.json(health);
  } catch (error) {
    throw new AppError(
      'Health check failed',
      ErrorType.INTERNAL_SERVER_ERROR,
      503,
      true,
      { originalError: (error as Error).message },
      requestId
    );
  }
};

// Timeout Handler for Long Operations
export const withTimeout = <T>(
  promise: Promise<T>,
  timeoutMs: number,
  operation: string,
  requestId?: string
): Promise<T> => {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new TimeoutError(operation, timeoutMs, requestId));
    }, timeoutMs);

    promise
      .then(resolve)
      .catch(reject)
      .finally(() => clearTimeout(timeout));
  });
};

// Circuit Breaker Pattern for External Services
export class CircuitBreaker {
  private failures = 0;
  private readonly threshold: number;
  private readonly timeout: number;
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private nextAttempt = Date.now();

  constructor(threshold = 5, timeout = 60000) {
    this.threshold = threshold;
    this.timeout = timeout;
  }

  async call<T>(fn: () => Promise<T>, operation: string): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() < this.nextAttempt) {
        throw new ExternalServiceError(operation, new Error('Circuit breaker is open'));
      }
      this.state = 'half-open';
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    this.state = 'closed';
  }

  private onFailure() {
    this.failures++;
    if (this.failures >= this.threshold) {
      this.state = 'open';
      this.nextAttempt = Date.now() + this.timeout;
    }
  }
}

// Declare module augmentation for Request type
declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}