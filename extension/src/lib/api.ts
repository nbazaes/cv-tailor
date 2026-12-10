import type { TailoredCV } from '../../../src/types/cv';
import { EXT_MESSAGES } from './i18n';
import { clearStoredToken, getStoredToken, type ExtLocale } from './storage';

declare const __SASTRE_API_ORIGIN__: string;

export const API_ORIGIN = __SASTRE_API_ORIGIN__;

export interface ExtensionMeResponse {
  user: {
    fullName: string;
    email: string;
  };
  profileComplete: boolean;
  quota: {
    planTier: 'free' | 'pro';
    usedTailoredCvs: number;
    maxTailoredCvs: number | null;
    canGenerateNewCv: boolean;
    dailyAiOpsUsed: number;
    dailyAiOpsLimit: number;
    remainingDailyAiOps: number;
  };
  siteUrl: string;
}

export interface TailorGeneratePayload {
  jobTitle?: string;
  companyName?: string;
  jobUrl?: string;
  jobDescription: string;
  onePage: boolean;
  scraperHints?: {
    location?: string;
  };
}

export interface TailorGenerateResult {
  id: string;
  record: {
    id: string;
    job_title: string;
    company_name: string | null;
    tailored_data: TailoredCV;
  };
}

export type ErrorActionKind = 'retry' | 'open_web' | 'open_profile' | 'none';

export interface ExtensionErrorInfo {
  title: string;
  message: string;
  hint?: string;
  code?: string;
  status?: number;
  retryable?: boolean;
  action?: ErrorActionKind;
}

export class ExtensionApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly title: string;
  readonly hint?: string;
  readonly retryable: boolean;
  readonly action: ErrorActionKind;

  constructor(info: ExtensionErrorInfo & { status: number }) {
    super(info.message);
    this.name = 'ExtensionApiError';
    this.status = info.status;
    this.code = info.code;
    this.title = info.title;
    this.hint = info.hint;
    this.retryable = Boolean(info.retryable);
    this.action = info.action ?? (info.retryable ? 'retry' : 'open_web');
  }

  toErrorInfo(): ExtensionErrorInfo {
    return {
      title: this.title,
      message: this.message,
      hint: this.hint,
      code: this.code,
      status: this.status,
      retryable: this.retryable,
      action: this.action,
    };
  }
}

interface RawApiErrorBody {
  error?: string;
  errorTitle?: string;
  errorHint?: string;
  code?: string;
  retryable?: boolean;
}

function buildStructuredApiError(
  data: RawApiErrorBody | null,
  status: number,
  locale: ExtLocale
): ExtensionApiError {
  const e = EXT_MESSAGES[locale].errors;
  const code = data?.code;

  if (code === 'DAILY_AI_LIMIT_REACHED' || status === 429) {
    return new ExtensionApiError({
      status,
      code: code || 'DAILY_AI_LIMIT_REACHED',
      title: data?.errorTitle || e.dailyLimitTitle,
      message: data?.error || e.dailyLimitMessage,
      hint: data?.errorHint || e.dailyLimitHint,
      retryable: false,
      action: 'open_web',
    });
  }

  if (status === 503 || code === 'AI_RATE_LIMITED' || code === 'AI_OVERLOADED') {
    return new ExtensionApiError({
      status,
      code: code || 'AI_OVERLOADED',
      title: data?.errorTitle || e.rateLimitTitle,
      message: data?.error || e.rateLimitMessage,
      hint: data?.errorHint || e.rateLimitHint,
      retryable: true,
      action: 'retry',
    });
  }

  if (status === 504 || code === 'AI_TIMEOUT') {
    return new ExtensionApiError({
      status,
      code: code || 'AI_TIMEOUT',
      title: data?.errorTitle || e.timeoutTitle,
      message: data?.error || e.timeoutMessage,
      hint: data?.errorHint || e.timeoutHint,
      retryable: true,
      action: 'retry',
    });
  }

  return new ExtensionApiError({
    status,
    code,
    title: data?.errorTitle || e.unknownTitle,
    message: data?.error || e.unknownMessage,
    hint: data?.errorHint || e.unknownHint,
    retryable: data?.retryable ?? status >= 500,
    action: data?.retryable === false ? 'open_web' : 'retry',
  });
}

function buildNetworkError(locale: ExtLocale): ExtensionApiError {
  const e = EXT_MESSAGES[locale].errors;
  return new ExtensionApiError({
    status: 0,
    code: 'NETWORK_ERROR',
    title: e.networkTitle,
    message: e.networkMessage,
    hint: e.networkHint,
    retryable: true,
    action: 'retry',
  });
}

async function authHeaders(locale: ExtLocale): Promise<Record<string, string>> {
  const token = await getStoredToken();
  if (!token) {
    throw new ExtensionApiError({
      status: 401,
      code: 'UNAUTHORIZED',
      title: 'Unauthorized',
      message: 'UNAUTHORIZED',
      retryable: false,
      action: 'none',
    });
  }
  return {
    Authorization: `Bearer ${token}`,
    'Accept-Language': locale === 'es' ? 'es-CL,es;q=0.9' : 'en-US,en;q=0.9',
  };
}

export async function fetchExtensionMe(locale: ExtLocale): Promise<ExtensionMeResponse> {
  const headers = await authHeaders(locale);
  let res: Response;
  try {
    res = await fetch(`${API_ORIGIN}/api/extension/me`, {
      method: 'GET',
      headers,
    });
  } catch {
    throw buildNetworkError(locale);
  }

  if (res.status === 401) {
    await clearStoredToken();
    throw new ExtensionApiError({
      status: 401,
      code: 'UNAUTHORIZED',
      title: 'Unauthorized',
      message: 'UNAUTHORIZED',
      retryable: false,
      action: 'none',
    });
  }

  const data = (await res.json().catch(() => null)) as
    | (ExtensionMeResponse & RawApiErrorBody)
    | null;

  if (!res.ok || !data) {
    throw buildStructuredApiError(data, res.status, locale);
  }
  return data;
}

export async function generateTailoredCv(
  payload: TailorGeneratePayload,
  locale: ExtLocale,
  signal?: AbortSignal
): Promise<TailorGenerateResult> {
  const headers = await authHeaders(locale);
  let res: Response;
  try {
    res = await fetch(`${API_ORIGIN}/api/tailor/generate`, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw buildNetworkError(locale);
  }

  if (res.status === 401) {
    await clearStoredToken();
    throw new ExtensionApiError({
      status: 401,
      code: 'UNAUTHORIZED',
      title: 'Unauthorized',
      message: 'UNAUTHORIZED',
      retryable: false,
      action: 'none',
    });
  }

  const data = (await res.json().catch(() => null)) as
    | (TailorGenerateResult & RawApiErrorBody)
    | null;

  if (!res.ok || !data?.id) {
    throw buildStructuredApiError(data, res.status, locale);
  }

  return data;
}

function parseFilenameFromDisposition(
  headerValue: string | null,
  fallbackFormat: 'pdf' | 'docx'
): string {
  if (headerValue) {
    const match = headerValue.match(/filename="?([^";]+)"?/i);
    if (match?.[1]) return match[1].trim();
  }
  return `Sastre_CV.${fallbackFormat}`;
}

export async function downloadTailoredCvFile(
  id: string,
  format: 'pdf' | 'docx',
  locale: ExtLocale
): Promise<string> {
  const headers = await authHeaders(locale);
  let res: Response;
  try {
    res = await fetch(
      `${API_ORIGIN}/api/tailor/${encodeURIComponent(id)}/download?format=${format}`,
      {
        method: 'GET',
        headers,
      }
    );
  } catch {
    throw buildNetworkError(locale);
  }

  if (res.status === 401) {
    await clearStoredToken();
    throw new ExtensionApiError({
      status: 401,
      code: 'UNAUTHORIZED',
      title: 'Unauthorized',
      message: 'UNAUTHORIZED',
      retryable: false,
      action: 'none',
    });
  }
  if (!res.ok) {
    const e = EXT_MESSAGES[locale].errors;
    throw new ExtensionApiError({
      status: res.status,
      code: 'DOWNLOAD_ERROR',
      title: e.downloadTitle,
      message: e.downloadMessage,
      hint: e.downloadHint,
      retryable: true,
      action: 'retry',
    });
  }

  const filename = parseFilenameFromDisposition(
    res.headers.get('content-disposition'),
    format
  );
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
  return filename;
}

export async function revokeCurrentExtensionToken(locale: ExtLocale): Promise<void> {
  try {
    const headers = await authHeaders(locale);
    await fetch(`${API_ORIGIN}/api/extension/tokens/current`, {
      method: 'DELETE',
      headers,
    });
  } catch {
    // Always clear local token even if network fails
  } finally {
    await clearStoredToken();
  }
}
