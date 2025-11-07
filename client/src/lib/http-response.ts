export interface ParsedResponseBody {
  contentType: string;
  isJson: boolean;
  bodyText: string;
  trimmedBody: string;
  parsedBody: Record<string, unknown> | null;
}

export const parseResponseBody = async (response: Response): Promise<ParsedResponseBody> => {
  const contentTypeHeader = response.headers.get('content-type');
  const contentType = contentTypeHeader?.toLowerCase() ?? '';
  const isJson = contentType.includes('application/json');
  const bodyText = await response.text();
  const trimmedBody = bodyText.trim();

  if (!isJson || !trimmedBody) {
    return {
      contentType,
      isJson,
      bodyText,
      trimmedBody,
      parsedBody: null,
    };
  }

  try {
    const parsed = JSON.parse(trimmedBody);
    if (typeof parsed === 'object' && parsed !== null) {
      return {
        contentType,
        isJson,
        bodyText,
        trimmedBody,
        parsedBody: parsed as Record<string, unknown>,
      };
    }
  } catch {
    // swallow parse errors and fall back to returning null parsed body
  }

  return {
    contentType,
    isJson,
    bodyText,
    trimmedBody,
    parsedBody: null,
  };
};

export const deriveErrorMessage = (
  fallback: string,
  parsedBody: Record<string, unknown> | null,
  trimmedBody: string,
): string => {
  if (parsedBody) {
    const parsedMessage =
      typeof parsedBody.message === 'string'
        ? parsedBody.message
        : typeof parsedBody.error === 'string'
          ? parsedBody.error
          : null;

    if (parsedMessage) {
      return parsedMessage;
    }

    return fallback;
  }

  if (trimmedBody) {
    return trimmedBody;
  }

  return fallback;
};
