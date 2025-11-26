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

  constructor(message: string, conflictReason: string = "STATE_CONFLICT") {
    super(message, 409, true);
    this.conflictReason = conflictReason;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      conflictReason: this.conflictReason,
    };
  }
}

