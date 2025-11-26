import { BaseError } from "./base.error";
import type { ZodError, ZodIssue } from "zod";

/**
 * Validation Error
 * Thrown when input data fails validation.
 * Integrates with Zod for structured error messages.
 */
export class ValidationError extends BaseError {
  public readonly field?: string;
  public readonly errors: ValidationFieldError[];

  constructor(
    message: string = "Validation failed",
    errors: ValidationFieldError[] = []
  ) {
    super(message, 400, true);
    this.errors = errors;
    this.field = errors[0]?.field;
  }

  /**
   * Create a ValidationError from a Zod validation error
   */
  static fromZodError(zodError: ZodError): ValidationError {
    const errors: ValidationFieldError[] = zodError.issues.map(
      (issue: ZodIssue) => ({
        field: issue.path.join("."),
        message: issue.message,
        code: issue.code,
      })
    );

    const message =
      errors.length === 1
        ? errors[0].message
        : `Validation failed: ${errors.length} errors`;

    return new ValidationError(message, errors);
  }

  /**
   * Create a simple validation error for a single field
   */
  static forField(field: string, message: string): ValidationError {
    return new ValidationError(message, [{ field, message }]);
  }

  toJSON() {
    return {
      ...super.toJSON(),
      errors: this.errors,
    };
  }
}

export interface ValidationFieldError {
  field: string;
  message: string;
  code?: string;
}

