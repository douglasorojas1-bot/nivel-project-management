export interface ApiErrorEnvelope {
  success?: boolean;
  error?: {
    message?: string;
    code?: string;
    statusCode?: number;
    details?: unknown;
  };
}

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function toApiRequestError(res: Response): Promise<ApiRequestError> {
  const fallbackMessage =
    res.status === 400 ? "Bad request"
      : res.status === 401 ? "Unauthorized"
        : res.status === 403 ? "Forbidden"
          : res.status === 404 ? "Not found"
            : res.status === 409 ? "Conflict"
              : res.status >= 500 ? "Server error"
                : "Request failed";

  let message = fallbackMessage;
  let code: string | undefined;
  let details: unknown;

  try {
    const payload = (await res.clone().json()) as ApiErrorEnvelope;
    if (payload?.error?.message) {
      message = payload.error.message;
    }
    code = payload?.error?.code;
    details = payload?.error?.details;
  } catch {
    // Non-JSON response body; keep fallback.
  }

  return new ApiRequestError(message, res.status, code, details);
}
