import type { APIContext } from 'astro';
import { getSupabaseAdmin } from './supabase';

export const EXTENSION_TOKEN_PREFIX = 'sl_ext_';
export const MAX_ACTIVE_EXTENSION_TOKENS = 10;
export const EXTENSION_TOKEN_TTL_DAYS = 180;

export interface ExtensionTokenRecord {
  id: string;
  clerk_user_id: string;
  token_prefix: string;
  label: string;
  created_at: string;
  last_used_at: string | null;
  expires_at: string;
  revoked_at: string | null;
}

export interface VerifiedExtensionToken {
  tokenId: string;
  userId: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function generateExtensionToken(): Promise<{
  rawToken: string;
  tokenHash: string;
  tokenPrefix: string;
}> {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const secret = bytesToBase64Url(randomBytes);
  const rawToken = `${EXTENSION_TOKEN_PREFIX}${secret}`;
  const tokenHash = await sha256Hex(rawToken);
  const tokenPrefix = rawToken.slice(0, EXTENSION_TOKEN_PREFIX.length + 6);
  return { rawToken, tokenHash, tokenPrefix };
}

export function extractBearerExtensionToken(request: Request): string | null {
  const header = request.headers.get('authorization')?.trim();
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const candidate = match[1].trim();
  if (!candidate.startsWith(EXTENSION_TOKEN_PREFIX)) return null;
  if (candidate.length < EXTENSION_TOKEN_PREFIX.length + 24 || candidate.length > 160) {
    return null;
  }
  return candidate;
}

/**
 * Strict least-privilege whitelist of API routes that accept `sl_ext_*` bearer tokens.
 */
export function isExtensionAllowedApiPath(pathname: string, method: string): boolean {
  const normalizedMethod = method.toUpperCase();
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  if (normalizedMethod === 'GET' && normalizedPath === '/api/extension/me') {
    return true;
  }
  if (normalizedMethod === 'DELETE' && normalizedPath === '/api/extension/tokens/current') {
    return true;
  }
  if (normalizedMethod === 'POST' && normalizedPath === '/api/tailor/generate') {
    return true;
  }
  if (normalizedMethod === 'POST' && normalizedPath === '/api/jobs/extract-url') {
    return true;
  }
  if (
    normalizedMethod === 'GET' &&
    /^\/api\/tailor\/[a-zA-Z0-9-]{8,64}\/download$/.test(normalizedPath)
  ) {
    return true;
  }
  return false;
}

export function isValidChromeExtensionId(extId: string): boolean {
  return /^[a-p]{32}$/.test(extId);
}

export function resolveAllowedExtensionCorsOrigin(
  originHeader: string | null,
  allowedIdsRaw?: string
): string | null {
  if (!originHeader) return null;

  const chromeMatch = originHeader.match(/^chrome-extension:\/\/([a-p]{32})$/);
  const firefoxMatch = originHeader.match(
    /^moz-extension:\/\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
  );

  if (!chromeMatch && !firefoxMatch) return null;

  if (firefoxMatch) {
    // Firefox assigns a per-profile random UUID for moz-extension:// origins
    return originHeader;
  }

  const extId = chromeMatch![1];
  const configured = (allowedIdsRaw || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (configured.length === 0) {
    return originHeader;
  }
  return configured.includes(extId) ? originHeader : null;
}

export function resolveApiUserId(context: Pick<APIContext, 'locals'>): string | null {
  const clerkUserId = context.locals.auth().userId;
  if (clerkUserId) return clerkUserId;
  return context.locals.extensionAuth?.userId || null;
}

export async function createExtensionToken(
  clerkUserId: string,
  label = 'Google Chrome'
): Promise<{
  token: string;
  record: ExtensionTokenRecord;
}> {
  const supabase = await getSupabaseAdmin();
  const safeLabel = label.trim().slice(0, 60) || 'Google Chrome';

  const { data: activeRows } = await supabase
    .from('extension_tokens')
    .select('id, created_at')
    .eq('clerk_user_id', clerkUserId)
    .is('revoked_at', null)
    .order('created_at', { ascending: true });

  if (activeRows && activeRows.length >= MAX_ACTIVE_EXTENSION_TOKENS) {
    const excessCount = activeRows.length - MAX_ACTIVE_EXTENSION_TOKENS + 1;
    const idsToRevoke = activeRows.slice(0, excessCount).map((row) => row.id as string);
    if (idsToRevoke.length > 0) {
      await supabase
        .from('extension_tokens')
        .update({ revoked_at: new Date().toISOString() })
        .in('id', idsToRevoke)
        .eq('clerk_user_id', clerkUserId);
    }
  }

  const { rawToken, tokenHash, tokenPrefix } = await generateExtensionToken();
  const expiresAt = new Date(
    Date.now() + EXTENSION_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await supabase
    .from('extension_tokens')
    .insert({
      clerk_user_id: clerkUserId,
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
      label: safeLabel,
      expires_at: expiresAt,
    })
    .select('id, clerk_user_id, token_prefix, label, created_at, last_used_at, expires_at, revoked_at')
    .single();

  if (error || !data) {
    throw new Error(`Failed to create extension token: ${error?.message || 'unknown error'}`);
  }

  return {
    token: rawToken,
    record: data as ExtensionTokenRecord,
  };
}

export async function verifyExtensionToken(
  rawToken: string
): Promise<VerifiedExtensionToken | null> {
  if (!rawToken.startsWith(EXTENSION_TOKEN_PREFIX)) return null;
  const tokenHash = await sha256Hex(rawToken);
  const supabase = await getSupabaseAdmin();

  const { data, error } = await supabase
    .from('extension_tokens')
    .select('id, clerk_user_id, expires_at, revoked_at')
    .eq('token_hash', tokenHash)
    .is('revoked_at', null)
    .maybeSingle();

  if (error || !data) return null;

  const expiresAtMs = Date.parse(String(data.expires_at));
  if (Number.isFinite(expiresAtMs) && expiresAtMs <= Date.now()) {
    return null;
  }

  // Best-effort last_used_at update
  void supabase
    .from('extension_tokens')
    .update({ last_used_at: new Date().toISOString() })
    .eq('id', data.id)
    .then(() => undefined);

  return {
    tokenId: String(data.id),
    userId: String(data.clerk_user_id),
  };
}

export async function listActiveExtensionTokens(
  clerkUserId: string
): Promise<ExtensionTokenRecord[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('extension_tokens')
    .select('id, clerk_user_id, token_prefix, label, created_at, last_used_at, expires_at, revoked_at')
    .eq('clerk_user_id', clerkUserId)
    .is('revoked_at', null)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to list extension tokens: ${error.message}`);
  }
  return (data || []) as ExtensionTokenRecord[];
}

export async function revokeExtensionTokenById(
  clerkUserId: string,
  tokenId: string
): Promise<boolean> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('extension_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', tokenId)
    .eq('clerk_user_id', clerkUserId)
    .is('revoked_at', null)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to revoke extension token: ${error.message}`);
  }
  return Boolean(data?.id);
}
