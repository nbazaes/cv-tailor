import { getServerEnv } from './env';
import { getSupabaseAdmin } from './supabase';
import type { MasterProfile, TailoredCV } from '../types/cv';

export const GUEST_TRIAL_COOKIE_NAME = 'sl_guest_trial';
export const MAX_GUEST_REFINEMENTS = 1;
const GUEST_TRIAL_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 1 year
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_SECRET_RE = /^[a-f0-9]{32,128}$/i;

export interface GuestTrialRecord {
  id: string;
  token_hash: string;
  ip_hash: string | null;
  status: 'pending' | 'completed';
  job_title: string | null;
  company_name: string | null;
  job_url: string | null;
  job_description: string | null;
  language: string;
  ats_match_score: number;
  profile_data: MasterProfile | null;
  tailored_data: TailoredCV | null;
  pdf_r2_key: string | null;
  docx_r2_key: string | null;
  refinement_count: number;
  created_at: string;
  updated_at: string;
}

export interface GuestTrialClientPayload {
  id: string;
  jobTitle: string;
  companyName: string;
  jobUrl: string;
  profileData: MasterProfile | null;
  tailoredData: TailoredCV;
  refinementCount: number;
  maxRefinements: number;
  pdfDownloadUrl: string;
  docxDownloadUrl: string;
}

export interface ParsedGuestCookie {
  trialId: string;
  secret: string;
  rawToken: string;
}

export function generateGuestSecretHex(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function formatGuestCookieValue(trialId: string, secret: string): string {
  return `${trialId}.${secret}`;
}

export function parseGuestCookieFromHeader(cookieHeader: string | null): ParsedGuestCookie | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const name = part.slice(0, eqIdx).trim();
    if (name !== GUEST_TRIAL_COOKIE_NAME) continue;
    const rawValue = decodeURIComponent(part.slice(eqIdx + 1).trim());
    const dotIdx = rawValue.indexOf('.');
    if (dotIdx === -1) return null;
    const trialId = rawValue.slice(0, dotIdx);
    const secret = rawValue.slice(dotIdx + 1);
    if (!UUID_RE.test(trialId) || !TOKEN_SECRET_RE.test(secret)) {
      return null;
    }
    return { trialId, secret, rawToken: rawValue };
  }
  return null;
}

export function buildGuestTrialSetCookieHeader(
  trialId: string,
  secret: string,
  requestUrl: string
): string {
  const value = formatGuestCookieValue(trialId, secret);
  const isSecure = requestUrl.startsWith('https://');
  const attrs = [
    `${GUEST_TRIAL_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    `Max-Age=${GUEST_TRIAL_COOKIE_MAX_AGE_SECONDS}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isSecure) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export function getGuestClientIp(request: Request): string | null {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (xff) return xff;
  return null;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function getHashSalt(): Promise<string> {
  const env = await getServerEnv();
  return env.CLERK_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || 'sastre-laboral-guest-trial';
}

export async function hashGuestToken(rawToken: string): Promise<string> {
  const salt = await getHashSalt();
  return sha256Hex(`guest-token:${salt}:${rawToken}`);
}

export async function hashGuestIp(ip: string | null): Promise<string | null> {
  if (!ip) return null;
  const normalized = ip.trim().toLowerCase();
  if (!normalized || normalized === 'unknown') return null;
  const salt = await getHashSalt();
  return sha256Hex(`guest-ip:${salt}:${normalized}`);
}

export function toGuestTrialClientPayload(record: GuestTrialRecord): GuestTrialClientPayload | null {
  if (record.status !== 'completed' || !record.tailored_data) {
    return null;
  }
  const refinementCount = Math.max(0, Number(record.refinement_count ?? 0));
  return {
    id: record.id,
    jobTitle: record.job_title || record.tailored_data.targetJobTitle || '',
    companyName: record.company_name || record.tailored_data.targetCompany || '',
    jobUrl: record.job_url || '',
    profileData: record.profile_data ?? null,
    tailoredData: record.tailored_data,
    refinementCount,
    maxRefinements: MAX_GUEST_REFINEMENTS,
    pdfDownloadUrl: `/api/guest-trial/download?format=pdf&v=${refinementCount}`,
    docxDownloadUrl: `/api/guest-trial/download?format=docx&v=${refinementCount}`,
  };
}

export async function findGuestTrialByTokenHash(tokenHash: string): Promise<GuestTrialRecord | null> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('guest_trials')
    .select('*')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch guest trial: ${error.message}`);
  }
  return (data as GuestTrialRecord) ?? null;
}

export async function hasGuestTrialByIpHash(ipHash: string | null): Promise<boolean> {
  if (!ipHash) return false;
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('guest_trials')
    .select('id')
    .eq('ip_hash', ipHash)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to check guest trial IP: ${error.message}`);
  }
  return Boolean(data);
}

export class GuestTrialLimitError extends Error {
  readonly code = 'GUEST_TRIAL_USED';
  readonly status = 403;

  constructor(message = 'Guest trial limit reached') {
    super(message);
    this.name = 'GuestTrialLimitError';
  }
}

export async function reserveGuestTrial(params: {
  id: string;
  tokenHash: string;
  ipHash: string | null;
}): Promise<GuestTrialRecord> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('guest_trials')
    .insert({
      id: params.id,
      token_hash: params.tokenHash,
      ip_hash: params.ipHash,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) {
    // Unique constraint violation on ip_hash or token_hash -> strictly 1 trial already used
    if (error.code === '23505' || /duplicate key|unique constraint/i.test(error.message)) {
      throw new GuestTrialLimitError();
    }
    throw new Error(`Failed to reserve guest trial: ${error.message}`);
  }

  return data as GuestTrialRecord;
}

export async function completeGuestTrial(params: {
  id: string;
  jobTitle: string;
  companyName?: string;
  jobUrl?: string;
  jobDescription: string;
  profileData: MasterProfile;
  tailoredData: TailoredCV;
  pdfR2Key: string;
  docxR2Key: string;
}): Promise<GuestTrialRecord> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('guest_trials')
    .update({
      status: 'completed',
      job_title: params.jobTitle,
      company_name: params.companyName || null,
      job_url: params.jobUrl || null,
      job_description: params.jobDescription,
      language: params.tailoredData.language || 'es',
      ats_match_score: params.tailoredData.atsMatchScore ?? 0,
      profile_data: params.profileData,
      tailored_data: params.tailoredData,
      pdf_r2_key: params.pdfR2Key,
      docx_r2_key: params.docxR2Key,
    })
    .eq('id', params.id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to complete guest trial: ${error?.message}`);
  }

  return data as GuestTrialRecord;
}

export async function updateGuestTrialRefined(params: {
  id: string;
  profileData: MasterProfile;
  tailoredData: TailoredCV;
  pdfR2Key: string;
  docxR2Key: string;
  nextRefinementCount: number;
}): Promise<GuestTrialRecord> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('guest_trials')
    .update({
      job_title: params.tailoredData.targetJobTitle,
      company_name: params.tailoredData.targetCompany || null,
      language: params.tailoredData.language || 'es',
      ats_match_score: params.tailoredData.atsMatchScore ?? 0,
      profile_data: params.profileData,
      tailored_data: params.tailoredData,
      pdf_r2_key: params.pdfR2Key,
      docx_r2_key: params.docxR2Key,
      refinement_count: params.nextRefinementCount,
    })
    .eq('id', params.id)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to update refined guest trial: ${error?.message}`);
  }

  return data as GuestTrialRecord;
}

export async function deleteGuestTrial(id: string): Promise<void> {
  const supabase = await getSupabaseAdmin();
  await supabase.from('guest_trials').delete().eq('id', id);
}

/**
 * Resolves the guest trial state for an unauthenticated request.
 * Safe to call during SSR (caller may wrap in try/catch if DB is unavailable).
 */
export async function resolveGuestTrialState(request: Request): Promise<{
  used: boolean;
  trial: GuestTrialClientPayload | null;
}> {
  const parsedCookie = parseGuestCookieFromHeader(request.headers.get('cookie'));
  if (parsedCookie) {
    const tokenHash = await hashGuestToken(parsedCookie.rawToken);
    const record = await findGuestTrialByTokenHash(tokenHash);
    if (record) {
      return {
        used: true,
        trial: toGuestTrialClientPayload(record),
      };
    }
  }

  const ipHash = await hashGuestIp(getGuestClientIp(request));
  if (ipHash) {
    const usedByIp = await hasGuestTrialByIpHash(ipHash);
    if (usedByIp) {
      return { used: true, trial: null };
    }
  }

  return { used: false, trial: null };
}
