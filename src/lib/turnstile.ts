import { getServerEnv, type RuntimeEnv } from './env';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_TOKEN_LENGTH = 2048;
const SITEVERIFY_TIMEOUT_MS = 10_000;

export type TurnstileAction = 'guest-trial' | 'waitlist-pro';

export interface TurnstileVerifyResult {
  ok: boolean;
  skipped?: boolean;
  reason?:
    | 'missing_or_invalid_token'
    | 'misconfigured_hostnames'
    | 'siteverify_error'
    | 'verification_failed';
  errorCodes?: string[];
}

interface SiteverifyPayload {
  success?: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
}

export function parseExpectedHostnames(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? '')
      .split(',')
      .map((hostname) => hostname.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function verifyTurnstileToken(params: {
  token: string | null | undefined;
  expectedAction: TurnstileAction;
  clientIp?: string | null;
  env?: Pick<RuntimeEnv, 'TURNSTILE_SECRET' | 'TURNSTILE_HOSTNAMES'>;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerifyResult> {
  const env = params.env ?? (await getServerEnv());
  const secret = env.TURNSTILE_SECRET?.trim();

  // If TURNSTILE_SECRET is not configured (e.g., local dev before provisioning a widget),
  // skip verification. Once TURNSTILE_SECRET is set, verification fails closed.
  if (!secret) {
    return { ok: true, skipped: true };
  }

  const expectedHostnames = parseExpectedHostnames(env.TURNSTILE_HOSTNAMES);
  if (expectedHostnames.size === 0) {
    return { ok: false, reason: 'misconfigured_hostnames' };
  }

  const token = typeof params.token === 'string' ? params.token.trim() : '';
  if (token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, reason: 'missing_or_invalid_token' };
  }

  const body = new URLSearchParams({
    secret,
    response: token,
  });
  if (params.clientIp && params.clientIp !== 'unknown') {
    body.set('remoteip', params.clientIp);
  }

  const doFetch = params.fetchImpl ?? fetch;
  let result: SiteverifyPayload;
  try {
    const response = await doFetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
      body,
    });
    if (!response.ok) {
      return { ok: false, reason: 'siteverify_error' };
    }
    result = (await response.json()) as SiteverifyPayload;
  } catch {
    return { ok: false, reason: 'siteverify_error' };
  }

  const hostname = typeof result.hostname === 'string' ? result.hostname.trim().toLowerCase() : '';
  if (
    result.success !== true ||
    result.action !== params.expectedAction ||
    !expectedHostnames.has(hostname)
  ) {
    return {
      ok: false,
      reason: 'verification_failed',
      errorCodes: Array.isArray(result['error-codes']) ? result['error-codes'] : undefined,
    };
  }

  return { ok: true, skipped: false };
}
