/**
 * Nivel Backend Error Classes
 * Centralized error handling for the Service Layer Architecture
 */

import { BaseError } from "./base.error";

export { BaseError } from "./base.error";
export { PermissionError, AuthenticationError } from "./permission.error";
export { NotFoundError } from "./not-found.error";
export { ValidationError, type ValidationFieldError } from "./validation.error";
export { BusinessError, ConflictError } from "./business.error";

/**
 * Type guard to check if an error is one of our operational errors
 */
export function isOperationalError(error: unknown): error is BaseError {
  return error instanceof BaseError && error.isOperational;
}

/**
 * Utility to extract a clean error message for clients
 */
export function getClientErrorMessage(error: unknown): string {
  if (error instanceof BaseError) {
    return error.message;
  }
  if (error instanceof Error) {
    // Don't leak internal error details in production
    return process.env.NODE_ENV === "production"
      ? "An unexpected error occurred"
      : error.message;
  }
  return "An unexpected error occurred";
}

