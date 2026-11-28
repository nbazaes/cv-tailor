import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { canonicalizeJobUrl } from './ats-matcher';
import { getServerEnv } from './env';
import {
  createEmptyMasterProfile,
  isMasterProfileComplete,
  type JobAnalysisSnapshot,
  type MasterProfile,
  type TailoredCV,
  type TailoredCvRecord,
  type UploadedCvRecord,
} from '../types/cv';

export async function getSupabaseAdmin(): Promise<SupabaseClient> {
  const env = await getServerEnv();
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Supabase credentials (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are not configured.');
  }

  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export interface UserProfileRow {
  clerk_user_id: string;
  email: string | null;
  full_name: string | null;
  profile_data: MasterProfile;
  is_complete: boolean;
  plan_tier?: 'free' | 'pro';
  tailored_quota_override?: number | null;
  daily_ai_ops_count?: number;
  daily_ai_ops_reset_at?: string;
  created_at: string;
  updated_at: string;
}

export async function getOrCreateProfile(
  clerkUserId: string,
  defaults?: { email?: string; fullName?: string }
): Promise<UserProfileRow> {
  const supabase = await getSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to fetch user profile: ${fetchError.message}`);
  }

  if (existing) {
    const profileData =
      existing.profile_data && Object.keys(existing.profile_data).length > 0
        ? (existing.profile_data as MasterProfile)
        : createEmptyMasterProfile({
            fullName: existing.full_name || defaults?.fullName || '',
            email: existing.email || defaults?.email || '',
          });
    return {
      ...(existing as UserProfileRow),
      profile_data: profileData,
    };
  }

  const initialProfile = createEmptyMasterProfile({
    fullName: defaults?.fullName ?? '',
    email: defaults?.email ?? '',
  });

  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .insert({
      clerk_user_id: clerkUserId,
      email: defaults?.email ?? null,
      full_name: defaults?.fullName ?? null,
      profile_data: initialProfile,
      is_complete: false,
    })
    .select('*')
    .single();

  if (insertError || !inserted) {
    throw new Error(`Failed to initialize profile: ${insertError?.message}`);
  }

  return inserted as UserProfileRow;
}

export async function upsertMasterProfile(
  clerkUserId: string,
  profileData: MasterProfile
): Promise<UserProfileRow> {
  const supabase = await getSupabaseAdmin();
  const isComplete = isMasterProfileComplete(profileData);

  const { data, error } = await supabase
    .from('profiles')
    .upsert(
      {
        clerk_user_id: clerkUserId,
        email: profileData.contact?.email || null,
        full_name: profileData.contact?.fullName || null,
        profile_data: profileData,
        is_complete: isComplete,
      },
      { onConflict: 'clerk_user_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to save Master Profile: ${error?.message}`);
  }

  return data as UserProfileRow;
}

export async function insertUploadedCv(params: {
  id: string;
  clerkUserId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  r2Key: string;
  extractedSummary?: string;
}): Promise<UploadedCvRecord> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('uploaded_cvs')
    .insert({
      id: params.id,
      clerk_user_id: params.clerkUserId,
      filename: params.filename,
      mime_type: params.mimeType,
      size_bytes: params.sizeBytes,
      r2_key: params.r2Key,
      extracted_summary: params.extractedSummary ?? null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to record uploaded CV: ${error?.message}`);
  }

  return data as UploadedCvRecord;
}

export async function listUploadedCvs(clerkUserId: string): Promise<UploadedCvRecord[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('uploaded_cvs')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to list uploaded CVs: ${error.message}`);
  }
  return (data ?? []) as UploadedCvRecord[];
}

export async function insertTailoredCv(params: {
  id: string;
  clerkUserId: string;
  jobTitle: string;
  companyName?: string;
  jobUrl?: string;
  jobDescription: string;
  tailoredData: TailoredCV;
  pdfR2Key: string;
  docxR2Key: string;
}): Promise<TailoredCvRecord> {
  const supabase = await getSupabaseAdmin();
  const baseRow = {
    id: params.id,
    clerk_user_id: params.clerkUserId,
    job_title: params.jobTitle,
    company_name: params.companyName || null,
    job_url: params.jobUrl || null,
    job_description: params.jobDescription,
    language: params.tailoredData.language || 'en',
    ats_match_score: params.tailoredData.atsMatchScore ?? 0,
    matched_keywords: params.tailoredData.matchedKeywords ?? [],
    missing_keywords: params.tailoredData.missingKeywords ?? [],
    tailored_data: params.tailoredData,
    pdf_r2_key: params.pdfR2Key,
  };

  const { data, error } = await supabase
    .from('tailored_cvs')
    .insert({ ...baseRow, docx_r2_key: params.docxR2Key })
    .select('*')
    .single();

  if (error && error.message?.includes('docx_r2_key')) {
    const fallback = await supabase
      .from('tailored_cvs')
      .insert({ ...baseRow, odt_r2_key: params.docxR2Key })
      .select('*')
      .single();
    if (fallback.error || !fallback.data) {
      throw new Error(`Failed to save tailored CV: ${fallback.error?.message}`);
    }
    return fallback.data as TailoredCvRecord;
  }

  if (error || !data) {
    throw new Error(`Failed to save tailored CV: ${error?.message}`);
  }
  return data as TailoredCvRecord;
}

export async function listTailoredCvs(clerkUserId: string): Promise<TailoredCvRecord[]> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('tailored_cvs')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to list tailored CVs: ${error.message}`);
  }
  return (data ?? []) as TailoredCvRecord[];
}

export async function getTailoredCvById(
  clerkUserId: string,
  id: string
): Promise<TailoredCvRecord | null> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('tailored_cvs')
    .select('*')
    .eq('id', id)
    .eq('clerk_user_id', clerkUserId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch tailored CV: ${error.message}`);
  }
  return (data as TailoredCvRecord) ?? null;
}

export async function updateTailoredCvData(
  clerkUserId: string,
  id: string,
  tailoredData: TailoredCV,
  keys?: { pdfR2Key?: string; docxR2Key?: string }
): Promise<TailoredCvRecord> {
  const supabase = await getSupabaseAdmin();
  const updatePayload: Record<string, unknown> = {
    job_title: tailoredData.targetJobTitle,
    company_name: tailoredData.targetCompany || null,
    language: tailoredData.language || 'en',
    ats_match_score: tailoredData.atsMatchScore ?? 0,
    matched_keywords: tailoredData.matchedKeywords ?? [],
    missing_keywords: tailoredData.missingKeywords ?? [],
    tailored_data: tailoredData,
  };
  if (keys?.pdfR2Key) updatePayload.pdf_r2_key = keys.pdfR2Key;
  if (keys?.docxR2Key) updatePayload.docx_r2_key = keys.docxR2Key;

  const { data, error } = await supabase
    .from('tailored_cvs')
    .update(updatePayload)
    .eq('id', id)
    .eq('clerk_user_id', clerkUserId)
    .select('*')
    .single();

  if (error && error.message?.includes('docx_r2_key')) {
    delete updatePayload.docx_r2_key;
    if (keys?.docxR2Key) updatePayload.odt_r2_key = keys.docxR2Key;
    const fallback = await supabase
      .from('tailored_cvs')
      .update(updatePayload)
      .eq('id', id)
      .eq('clerk_user_id', clerkUserId)
      .select('*')
      .single();
    if (fallback.error || !fallback.data) {
      throw new Error(`Failed to update tailored CV: ${fallback.error?.message}`);
    }
    return fallback.data as TailoredCvRecord;
  }

  if (error || !data) {
    throw new Error(`Failed to update tailored CV: ${error?.message}`);
  }
  return data as TailoredCvRecord;
}

export async function updateTailoredCvMetadata(
  clerkUserId: string,
  id: string,
  params: {
    jobTitle: string;
    companyName?: string;
    jobUrl?: string;
    existingTailoredData: TailoredCV;
  }
): Promise<TailoredCvRecord> {
  const supabase = await getSupabaseAdmin();
  const cleanTitle = params.jobTitle.trim();
  const cleanCompany = params.companyName?.trim() || '';
  const cleanUrl = params.jobUrl?.trim() || '';

  const nextTailoredData: TailoredCV = {
    ...params.existingTailoredData,
    targetJobTitle: cleanTitle,
    targetCompany: cleanCompany,
  };

  const { data, error } = await supabase
    .from('tailored_cvs')
    .update({
      job_title: cleanTitle,
      company_name: cleanCompany || null,
      job_url: cleanUrl || null,
      tailored_data: nextTailoredData,
    })
    .eq('id', id)
    .eq('clerk_user_id', clerkUserId)
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to update tailored CV metadata: ${error?.message}`);
  }
  return data as TailoredCvRecord;
}

export async function findReusableJobSnapshot(
  clerkUserId: string,
  params: { jobHash: string; jobUrl?: string; jobDescriptionLength: number }
): Promise<JobAnalysisSnapshot | null> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('tailored_cvs')
    .select('job_url, job_description, tailored_data')
    .eq('clerk_user_id', clerkUserId)
    .order('created_at', { ascending: false })
    .limit(25);

  if (error || !data) {
    return null;
  }

  const targetUrl = canonicalizeJobUrl(params.jobUrl);

  for (const row of data as Array<{
    job_url: string | null;
    job_description: string;
    tailored_data: TailoredCV | null;
  }>) {
    const snap = row.tailored_data?.jobAnalysisSnapshot;
    if (!snap || !Array.isArray(snap.keywords) || snap.keywords.length === 0) {
      continue;
    }

    // 1. Exact normalized content hash match
    if (snap.jobHash === params.jobHash) {
      return snap;
    }

    // 2. Canonical job URL match when body length is within 5% (ignores rotating anti-scraper watermarks/timestamps)
    if (targetUrl && canonicalizeJobUrl(row.job_url) === targetUrl) {
      const prevLen = (row.job_description || '').length;
      const diffRatio =
        prevLen > 0
          ? Math.abs(prevLen - params.jobDescriptionLength) / Math.max(prevLen, params.jobDescriptionLength)
          : 1;
      if (diffRatio <= 0.05) {
        return snap;
      }
    }
  }

  return null;
}

export async function deleteTailoredCvRecord(clerkUserId: string, id: string): Promise<void> {
  const supabase = await getSupabaseAdmin();
  const { error } = await supabase
    .from('tailored_cvs')
    .delete()
    .eq('id', id)
    .eq('clerk_user_id', clerkUserId);

  if (error) {
    throw new Error(`Failed to delete tailored CV: ${error.message}`);
  }
}

export async function countTailoredCvs(clerkUserId: string): Promise<number> {
  const supabase = await getSupabaseAdmin();
  const { count, error } = await supabase
    .from('tailored_cvs')
    .select('id', { count: 'exact', head: true })
    .eq('clerk_user_id', clerkUserId);

  if (error) {
    throw new Error(`Failed to count tailored CVs: ${error.message}`);
  }
  return count ?? 0;
}

export async function upsertProWaitlistEntry(params: {
  email: string;
  clerkUserId?: string | null;
  locale: string;
  source: string;
}): Promise<void> {
  const supabase = await getSupabaseAdmin();
  const normalizedEmail = params.email.trim().toLowerCase();
  const payload: Record<string, unknown> = {
    email: normalizedEmail,
    locale: params.locale === 'es' ? 'es' : 'en',
    source: params.source || 'landing',
  };
  if (params.clerkUserId) {
    payload.clerk_user_id = params.clerkUserId;
  }

  const { error } = await supabase
    .from('pro_waitlist')
    .upsert(payload, { onConflict: 'email' });

  if (error) {
    throw new Error(`Failed to save Pro waitlist entry: ${error.message}`);
  }
}
