import { BaseError } from "./base.error";

/**
 * Not Found Error
 * Thrown when a requested resource does not exist.
 */
export class NotFoundError extends BaseError {
  public readonly resourceType: string;
  public readonly resourceId: string | number;

  constructor(
    resourceType: string,
    resourceId: string | number,
    message?: string
  ) {
    const defaultMessage = `${resourceType} with ID ${resourceId} not found`;
    super(message || defaultMessage, 404, true);
    this.resourceType = resourceType;
    this.resourceId = resourceId;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      resourceType: this.resourceType,
      resourceId: this.resourceId,
    };
  }
}

