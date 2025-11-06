// Safe parsing utilities to prevent NaN issues in backend
export function safeParseInt(value: string | undefined, defaultValue: number = 0): number {
  if (!value) return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

export function safeParseFloat(value: string | undefined, defaultValue: number = 0): number {
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : parsed;
}

export function validatePositiveNumber(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${fieldName} must be a valid positive number, got: ${value}`);
  }
}

export class ClientError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ClientError";
    this.statusCode = statusCode;
  }
}

export function validateRequiredId(id: string | undefined, fieldName: string): number {
  const parsed = safeParseInt(id);
  if (parsed <= 0) {
    throw new ClientError(`${fieldName} must be a valid positive integer, got: ${id}`);
  }
  return parsed;
}