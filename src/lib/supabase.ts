import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getServerEnv } from './env';
import {
  createEmptyMasterProfile,
  isMasterProfileComplete,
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
