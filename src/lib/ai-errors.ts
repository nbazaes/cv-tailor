import { getMessages, type Locale } from './i18n';

export type ApiErrorCode =
  | 'AI_RATE_LIMITED'
  | 'AI_OVERLOADED'
  | 'AI_TIMEOUT'
  | 'AI_CONTENT_BLOCKED'
  | 'AI_MODEL_ERROR'
  | 'FILE_UNREADABLE'
  | 'STORAGE_OR_DB_ERROR'
  | 'NETWORK_ERROR'
  | 'DAILY_AI_LIMIT_REACHED'
  | 'UNKNOWN_ERROR';

export interface ClassifiedApiError {
  code: ApiErrorCode;
  status: number;
  title: string;
  message: string;
  hint: string;
  retryable: boolean;
}

export interface ModalErrorInfo {
  code?: string;
  title: string;
  message: string;
  hint?: string;
  retryable?: boolean;
}

function extractNumericStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const rec = err as Record<string, unknown>;
  for (const key of ['status', 'statusCode', 'code']) {
    const val = rec[key];
    if (typeof val === 'number' && val >= 100 && val <= 599) {
      return val;
    }
  }
  if (rec.error && typeof rec.error === 'object') {
    return extractNumericStatus(rec.error);
  }
  return undefined;
}

function extractRawMessage(err: unknown): string {
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message || '';
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.message === 'string') return rec.message;
    try {
      return JSON.stringify(err);
    } catch {
      return '';
    }
  }
  return '';
}

export function classifyApiError(
  err: unknown,
  locale: Locale = 'es'
): ClassifiedApiError {
  const errors = getMessages(locale).overlay.errors;
  const raw = extractRawMessage(err);
  const lower = raw.toLowerCase();
  const status = extractNumericStatus(err);

  // 1. Upstream AI rate-limit / quota exhaustion
  if (
    status === 429 ||
    /\b429\b|resource_exhausted|quota\s*exceeded|rate[\s_-]*limit|too many requests|free[\s_-]*tier/i.test(
      raw
    )
  ) {
    return {
      code: 'AI_RATE_LIMITED',
      status: 503,
      ...errors.AI_RATE_LIMITED,
      retryable: true,
    };
  }

  // 2. Upstream AI server overloaded / temporarily unavailable
  if (
    status === 503 ||
    status === 502 ||
    /\b(?:502|503)\b|unavailable|overloaded|high demand|service unavailable|bad gateway|model is overloaded/i.test(
      raw
    )
  ) {
    return {
      code: 'AI_OVERLOADED',
      status: 503,
      ...errors.AI_OVERLOADED,
      retryable: true,
    };
  }

  // 3. Timeouts / deadline exceeded
  if (
    status === 504 ||
    (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) ||
    /\b504\b|deadline_exceeded|timed?\s*out|timeout|aborted/i.test(raw)
  ) {
    return {
      code: 'AI_TIMEOUT',
      status: 504,
      ...errors.AI_TIMEOUT,
      retryable: true,
    };
  }

  // 4. Uploaded CV parsing / unreadable file errors
  if (
    /unsupported file|cannot parse|corrupt|invalid zip|password|encrypted|empty file|no extractable text|pdf|docx|odt|file exceeds/i.test(
      lower
    ) &&
    !/openrouter|gemini|generativelanguage|supabase|r2/i.test(lower)
  ) {
    return {
      code: 'FILE_UNREADABLE',
      status: 400,
      ...errors.FILE_UNREADABLE,
      retryable: false,
    };
  }

  // 5. AI model misconfiguration / auth / not found (never expose internals)
  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    /api[_\s-]*key|permission_denied|not_found|models\/|openrouter_api_key|gemini_api_key|is not found for api version|no endpoints found/i.test(
      lower
    )
  ) {
    return {
      code: 'AI_MODEL_ERROR',
      status: 503,
      ...errors.AI_MODEL_ERROR,
      retryable: false,
    };
  }

  // 6. Safety filters / empty or invalid JSON response from AI
  if (
    /safety|recitation|prohibited_content|blocked|empty response|unexpected token|json|schema/i.test(
      lower
    )
  ) {
    return {
      code: 'AI_CONTENT_BLOCKED',
      status: 422,
      ...errors.AI_CONTENT_BLOCKED,
      retryable: true,
    };
  }

  // 7. Supabase / Cloudflare R2 persistence errors
  if (/supabase|postgres|r2|bucket|pgrst|database/i.test(lower)) {
    return {
      code: 'STORAGE_OR_DB_ERROR',
      status: 503,
      ...errors.STORAGE_OR_DB_ERROR,
      retryable: true,
    };
  }

  // 8. Network / socket failures
  if (/fetch failed|failed to fetch|network|econnreset|enotfound|socket/i.test(lower)) {
    return {
      code: 'NETWORK_ERROR',
      status: 503,
      ...errors.NETWORK_ERROR,
      retryable: true,
    };
  }

  return {
    code: 'UNKNOWN_ERROR',
    status: 500,
    ...errors.UNKNOWN_ERROR,
    retryable: true,
  };
}

export function buildApiErrorResponse(err: unknown, locale: Locale = 'es'): Response {
  const classified = classifyApiError(err, locale);
  return new Response(
    JSON.stringify({
      error: classified.message,
      errorTitle: classified.title,
      errorHint: classified.hint,
      code: classified.code,
      retryable: classified.retryable,
    }),
    {
      status: classified.status,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

/**
 * Client-side helper to normalize any failed API response or thrown network error
 * into a clean, user-facing ModalErrorInfo object.
 */
export function buildModalErrorFromApi(
  payload: {
    error?: string;
    errorTitle?: string;
    errorHint?: string;
    code?: string;
    retryable?: boolean;
  } | null,
  status: number,
  locale: Locale = 'es'
): ModalErrorInfo {
  const errors = getMessages(locale).overlay.errors;

  if (payload?.code === 'DAILY_AI_LIMIT_REACHED') {
    return {
      code: 'DAILY_AI_LIMIT_REACHED',
      ...errors.DAILY_AI_LIMIT_REACHED,
      retryable: false,
    };
  }

  if (payload?.errorTitle && payload?.error) {
    return {
      code: payload.code,
      title: payload.errorTitle,
      message: payload.error,
      hint: payload.errorHint,
      retryable: payload.retryable ?? true,
    };
  }

  if (status === 429) {
    return { code: 'AI_RATE_LIMITED', ...errors.AI_RATE_LIMITED, retryable: true };
  }
  if (status === 502 || status === 503) {
    return { code: 'AI_OVERLOADED', ...errors.AI_OVERLOADED, retryable: true };
  }
  if (status === 504) {
    return { code: 'AI_TIMEOUT', ...errors.AI_TIMEOUT, retryable: true };
  }
  if (status === 413 || status === 400) {
    return {
      code: payload?.code || 'UNKNOWN_ERROR',
      title: errors.UNKNOWN_ERROR.title,
      message: payload?.error || errors.UNKNOWN_ERROR.message,
      hint: errors.UNKNOWN_ERROR.hint,
      retryable: false,
    };
  }

  return {
    code: payload?.code || 'UNKNOWN_ERROR',
    title: errors.UNKNOWN_ERROR.title,
    message: payload?.error || errors.UNKNOWN_ERROR.message,
    hint: errors.UNKNOWN_ERROR.hint,
    retryable: true,
  };
}

export function buildModalErrorFromCatch(err: unknown, locale: Locale = 'es'): ModalErrorInfo {
  const errors = getMessages(locale).overlay.errors;
  if (err instanceof TypeError && /fetch|network/i.test(err.message)) {
    return { code: 'NETWORK_ERROR', ...errors.NETWORK_ERROR, retryable: true };
  }
  const classified = classifyApiError(err, locale);
  return {
    code: classified.code,
    title: classified.title,
    message: classified.message,
    hint: classified.hint,
    retryable: classified.retryable,
  };
}
