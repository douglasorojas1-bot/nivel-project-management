type ErrorRecord = {
  id: string;
  timestamp: string;
  message: string;
  stack?: string;
  path?: string;
  meta?: Record<string, unknown>;
};

const RECENT_ERRORS: ErrorRecord[] = [];
const MAX_ERRORS = 25;

function generateId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function recordServerError(params: {
  error: Error;
  path?: string;
  meta?: Record<string, unknown>;
}): string {
  const id = generateId();
  const record: ErrorRecord = {
    id,
    timestamp: new Date().toISOString(),
    message: params.error?.message || 'Unknown error',
    stack: params.error?.stack,
    path: params.path,
    meta: params.meta,
  };

  RECENT_ERRORS.push(record);
  if (RECENT_ERRORS.length > MAX_ERRORS) {
    RECENT_ERRORS.shift();
  }

  return id;
}

export function getRecentErrors(): ErrorRecord[] {
  return [...RECENT_ERRORS];
}
