/**
 * Centralized Error Handler Middleware
 * Converts service layer errors into proper HTTP responses.
 */

import type { Request, Response, NextFunction } from "express";
import {
  BaseError,
  PermissionError,
  AuthenticationError,
  NotFoundError,
  ValidationError,
  BusinessError,
  ConflictError,
  isOperationalError,
} from "../errors";
import { ZodError } from "zod";

/**
 * Error response structure
 */
interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code?: string;
    statusCode: number;
    details?: unknown;
  };
}

/**
 * Express error handling middleware
 * Place this AFTER all routes in your Express app
 * 
 * Usage:
 * ```ts
 * import { errorHandler } from './middleware/error-handler';
 * // ... routes ...
 * app.use(errorHandler);
 * ```
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Already sent response
  if (res.headersSent) {
    return next(error);
  }

  // Log error in development
  if (process.env.NODE_ENV !== "production") {
    const asError = error instanceof Error ? error : undefined;
    console.error("🔴 Error Handler:", {
      name: asError?.name ?? "UnknownError",
      message: asError?.message ?? String(error),
      path: req.path,
      method: req.method,
      stack: asError?.stack?.split("\n").slice(0, 5).join("\n"),
    });
  }

  // Build error response
  const response = buildErrorResponse(error);

  // Send response
  res.status(response.error.statusCode).json(response);
}

/**
 * Build a standardized error response
 */
function buildErrorResponse(error: unknown): ErrorResponse {
  // Handle our custom operational errors
  if (isOperationalError(error)) {
    const baseError = error as BaseError;
    
    return {
      success: false,
      error: {
        message: baseError.message,
        code: getErrorCode(baseError),
        statusCode: baseError.statusCode,
        details: getErrorDetails(baseError),
      },
    };
  }

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const zodError = error;
    return {
      success: false,
      error: {
        message: "Validation failed",
        code: "VALIDATION_ERROR",
        statusCode: 400,
        details: zodError.issues || zodError.errors,
      },
    };
  }

  if (error instanceof Error) {
    const message =
      process.env.NODE_ENV === "production"
        ? "An unexpected error occurred"
        : error.message;

    return {
      success: false,
      error: {
        message,
        code: "INTERNAL_ERROR",
        statusCode: 500,
      },
    };
  }

  return {
    success: false,
    error: {
      message: "An unexpected error occurred",
      code: "INTERNAL_ERROR",
      statusCode: 500,
    },
  };
}

/**
 * Get error code from error type
 */
function getErrorCode(error: BaseError): string {
  if (error instanceof PermissionError) return "PERMISSION_DENIED";
  if (error instanceof AuthenticationError) return "AUTHENTICATION_REQUIRED";
  if (error instanceof NotFoundError) return "NOT_FOUND";
  if (error instanceof ValidationError) return "VALIDATION_ERROR";
  if (error instanceof BusinessError) return (error as BusinessError).code;
  if (error instanceof ConflictError) return "CONFLICT";
  return "ERROR";
}

/**
 * Get additional error details based on error type
 */
function getErrorDetails(error: BaseError): unknown | undefined {
  if (error instanceof ValidationError) {
    return (error as ValidationError).errors;
  }
  if (error instanceof NotFoundError) {
    return {
      resourceType: (error as NotFoundError).resourceType,
      resourceId: (error as NotFoundError).resourceId,
    };
  }
  if (error instanceof PermissionError) {
    return {
      requiredPermission: (error as PermissionError).requiredPermission,
    };
  }
  if (error instanceof ConflictError) {
    const conflict = error as ConflictError & {
      details?: unknown;
      conflictReason?: string;
    };
    return {
      conflictReason: conflict.conflictReason,
      ...(conflict.details !== undefined ? { conflict: conflict.details } : {}),
    };
  }
  return undefined;
}

/**
 * Async handler wrapper to catch async errors
 * Wraps route handlers to automatically catch errors and pass to error middleware
 * 
 * Usage:
 * ```ts
 * app.get('/api/tasks/:id', asyncHandler(async (req, res) => {
 *   const task = await TaskService.getById(parseInt(req.params.id));
 *   res.json(task);
 * }));
 * ```
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * 404 Not Found handler for undefined routes
 */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    error: {
      message: `Route ${req.method} ${req.path} not found`,
      code: "ROUTE_NOT_FOUND",
      statusCode: 404,
    },
  });
}

