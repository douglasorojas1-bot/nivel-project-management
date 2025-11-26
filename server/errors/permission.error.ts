import { BaseError } from "./base.error";

/**
 * Permission Error
 * Thrown when a user lacks authorization to perform an action.
 * The "Velvet Rope" - stylish access control.
 */
export class PermissionError extends BaseError {
  public readonly requiredPermission?: string;
  public readonly userId?: number;

  constructor(
    message: string = "Access Denied: The Velvet Rope is closed.",
    options?: {
      requiredPermission?: string;
      userId?: number;
    }
  ) {
    super(message, 403, true);
    this.requiredPermission = options?.requiredPermission;
    this.userId = options?.userId;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      requiredPermission: this.requiredPermission,
    };
  }
}

/**
 * Authentication Error
 * Thrown when a user is not authenticated (no valid session/token).
 */
export class AuthenticationError extends BaseError {
  constructor(message: string = "Authentication required. Please log in.") {
    super(message, 401, true);
  }
}

