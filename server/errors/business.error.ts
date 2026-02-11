import { BaseError } from "./base.error";

/**
 * Business Logic Error
 * Thrown when a business rule is violated.
 * Example: "Cannot delete a project with active tasks"
 */
export class BusinessError extends BaseError {
  public readonly code: string;

  constructor(
    message: string,
    code: string = "BUSINESS_RULE_VIOLATION",
    statusCode: number = 422
  ) {
    super(message, statusCode, true);
    this.code = code;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      code: this.code,
    };
  }
}

/**
 * Conflict Error
 * Thrown when an operation conflicts with the current state.
 * Example: "Task is already completed"
 */
export class ConflictError extends BaseError {
  public readonly conflictReason: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    conflictReason: string = "STATE_CONFLICT",
    details?: unknown
  ) {
    super(message, 409, true);
    this.conflictReason = conflictReason;
    this.details = details;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      conflictReason: this.conflictReason,
      details: this.details,
    };
  }
}

