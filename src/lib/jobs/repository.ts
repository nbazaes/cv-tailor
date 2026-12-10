import type { SupabaseClient } from '@supabase/supabase-js';
import type { MasterProfile } from '../../types/cv';
import type {
  ApplicationStatus,
  IngestSummary,
  JobFeedKpis,
  JobFeedTab,
  JobListingDetailPayload,
  JobListingRecord,
  JobMirrorRecord,
  JobModality,
  JobSearchPreferences,
  NormalizedJobPosting,
  QuickAnswers,
  ScoredJobFeedItem,
  ScraperStateRecord,
  UserJobApplicationRecord,
  UserJobEventRecord,
} from '../../types/jobs';
import { getSupabaseAdmin } from '../supabase';
import {
  buildDedupIndex,
  DEFAULT_DEDUP_CONFIG,
  evaluatePostingDedup,
  normalizeCompanyName,
  normalizeJobTitle,
  tokenizeDescription,
} from './dedup';
import {
  DEFAULT_ALLOWED_LOCATIONS,
  DEFAULT_MODALITIES,
  deriveDefaultPreferencesFromProfile,
  evaluateJobAgainstPreferences,
} from './filter';
import { scoreJobForProfile } from './matcher';

const VALID_MODALITIES = new Set<JobModality>(['remote', 'hybrid', 'onsite', 'unspecified']);

function sanitizeModality(raw: string | undefined): JobModality {
  const lowered = (raw || '').trim().toLowerCase() as JobModality;
  return VALID_MODALITIES.has(lowered) ? lowered : 'unspecified';
}

function sanitizePublishedAt(raw: string | undefined): string {
  if (!raw || !raw.trim()) return new Date().toISOString();
  const parsed = Date.parse(raw.trim());
  if (Number.isNaN(parsed)) return new Date().toISOString();
  // Guard against wild future timestamps
  const maxFuture = Date.now() + 24 * 60 * 60 * 1000;
  return new Date(Math.min(parsed, maxFuture)).toISOString();
}

async function resolveClient(client?: SupabaseClient): Promise<SupabaseClient> {
  return client ?? getSupabaseAdmin();
}

export async function ingestNormalizedPostings(
  postings: NormalizedJobPosting[],
  options?: { supabase?: SupabaseClient }
): Promise<IngestSummary> {
  const summary: IngestSummary = {
    received: postings.length,
    inserted: 0,
    duplicatesExact: 0,
    duplicatesCrossPortal: 0,
    mirrorsAdded: 0,
    invalid: 0,
  };

  if (postings.length === 0) return summary;

  const supabase = await resolveClient(options?.supabase);
  const cutoffIso = new Date(
    Date.now() - DEFAULT_DEDUP_CONFIG.windowDays * 24 * 60 * 60 * 1000
  ).toISOString();

  // Fetch recent listings & mirrors for 4-layer cross-portal dedup
  const [{ data: existingListings, error: listErr }, { data: existingMirrors, error: mirErr }] =
    await Promise.all([
      supabase
        .from('job_listings')
        .select('id, portal, external_id, canonical_url, dedup_fingerprint, company, title, description, is_ats_direct, ats_direct_url')
        .gte('created_at', cutoffIso)
        .order('created_at', { ascending: false })
        .limit(1500),
      supabase
        .from('job_mirrors')
        .select('job_listing_id, portal, external_id')
        .gte('detected_at', cutoffIso)
        .limit(2000),
    ]);

  if (listErr) throw new Error(`Failed to load recent job_listings for dedup: ${listErr.message}`);
  if (mirErr) throw new Error(`Failed to load recent job_mirrors for dedup: ${mirErr.message}`);

  const listingMap = new Map<
    string,
    { id: string; is_ats_direct: boolean; ats_direct_url: string | null }
  >();
  for (const row of existingListings || []) {
    listingMap.set(row.id, {
      id: row.id,
      is_ats_direct: Boolean(row.is_ats_direct),
      ats_direct_url: row.ats_direct_url ?? null,
    });
  }

  const dedupIndex = buildDedupIndex(existingListings || [], existingMirrors || []);

  // Prioritize direct ATS postings first within the same batch
  const sorted = [...postings].sort((a, b) => {
    const aDirect = a.is_ats_direct ? 0 : 1;
    const bDirect = b.is_ats_direct ? 0 : 1;
    return aDirect !== bDirect ? aDirect - bDirect : a.portal.localeCompare(b.portal);
  });

  const listingsToInsert: Array<Record<string, unknown>> = [];
  const mirrorsToInsert: Array<Record<string, unknown>> = [];
  const atsPromotions: Array<{ id: string; url: string }> = [];

  for (const raw of sorted) {
    const portal = (raw.portal || '').trim().toLowerCase();
    const externalId = (raw.external_id || '').trim();
    const url = (raw.url || '').trim();
    const title = (raw.title || '').trim();
    const company = (raw.company || 'Desconocida').trim();
    const description = (raw.description || '').trim();

    if (!portal || !externalId || !url || !title) {
      summary.invalid += 1;
      continue;
    }

    const normalized: NormalizedJobPosting = {
      portal,
      external_id: externalId,
      url,
      title: title.slice(0, 300),
      company: company.slice(0, 200),
      location: (raw.location || '').trim().slice(0, 200),
      modality: sanitizeModality(raw.modality),
      description: description.slice(0, 24_000),
      published_at: sanitizePublishedAt(raw.published_at),
      salary: raw.salary ? String(raw.salary).trim().slice(0, 120) : null,
      is_ats_direct: Boolean(raw.is_ats_direct),
      raw_metadata: raw.raw_metadata && typeof raw.raw_metadata === 'object' ? raw.raw_metadata : {},
    };

    const dedup = await evaluatePostingDedup(normalized, dedupIndex);
    if (dedup.isDuplicate) {
      if (dedup.reason === 'exact_portal_external_id') {
        summary.duplicatesExact += 1;
      } else {
        summary.duplicatesCrossPortal += 1;
        if (dedup.duplicateOfId) {
          mirrorsToInsert.push({
            job_listing_id: dedup.duplicateOfId,
            portal: normalized.portal,
            external_id: normalized.external_id,
            url: normalized.url,
            is_ats_direct: Boolean(normalized.is_ats_direct),
            dedup_reason: dedup.reason,
          });
          dedupIndex.byPortalExt.set(
            `${normalized.portal}::${normalized.external_id}`,
            dedup.duplicateOfId
          );

          const existingMeta = listingMap.get(dedup.duplicateOfId);
          if (normalized.is_ats_direct && existingMeta && !existingMeta.ats_direct_url) {
            atsPromotions.push({ id: dedup.duplicateOfId, url: normalized.url });
            existingMeta.ats_direct_url = normalized.url;
            existingMeta.is_ats_direct = true;
          }
        }
      }
      continue;
    }

    const newId = crypto.randomUUID();
    listingsToInsert.push({
      id: newId,
      portal: normalized.portal,
      external_id: normalized.external_id,
      url: normalized.url,
      canonical_url: dedup.canonicalUrl || normalized.url,
      ats_direct_url: normalized.is_ats_direct ? normalized.url : null,
      is_ats_direct: Boolean(normalized.is_ats_direct),
      title: normalized.title,
      company: normalized.company,
      location: normalized.location,
      modality: normalized.modality,
      salary: normalized.salary ?? null,
      description: normalized.description,
      published_at: normalized.published_at,
      dedup_fingerprint: dedup.fingerprint || null,
      raw_metadata: normalized.raw_metadata ?? {},
      is_active: true,
    });

    listingMap.set(newId, {
      id: newId,
      is_ats_direct: Boolean(normalized.is_ats_direct),
      ats_direct_url: normalized.is_ats_direct ? normalized.url : null,
    });
    dedupIndex.byPortalExt.set(`${normalized.portal}::${normalized.external_id}`, newId);
    if (dedup.canonicalUrl) dedupIndex.byCanonicalUrl.set(dedup.canonicalUrl, newId);
    if (dedup.fingerprint) dedupIndex.byFingerprint.set(dedup.fingerprint, newId);
    dedupIndex.recent.unshift({
      id: newId,
      normCompany: normalizeCompanyName(normalized.company),
      normTitle: normalizeJobTitle(normalized.title),
      descTokens: tokenizeDescription(normalized.description),
    });
    if (dedupIndex.recent.length > 450) {
      dedupIndex.recent.pop();
    }
  }

  const BATCH_SIZE = 50;
  for (let i = 0; i < listingsToInsert.length; i += BATCH_SIZE) {
    const chunk = listingsToInsert.slice(i, i + BATCH_SIZE);
    const { data: insertedRows, error: insErr } = await supabase
      .from('job_listings')
      .upsert(chunk, { onConflict: 'portal,external_id', ignoreDuplicates: true })
      .select('id');
    if (insErr) {
      console.warn('[jobs/repository] Batch insert warning:', insErr.message);
      continue;
    }
    const insertedCount = insertedRows?.length ?? 0;
    summary.inserted += insertedCount;
    summary.duplicatesExact += Math.max(0, chunk.length - insertedCount);
  }

  for (let i = 0; i < mirrorsToInsert.length; i += BATCH_SIZE) {
    const chunk = mirrorsToInsert.slice(i, i + BATCH_SIZE);
    const { data: insertedMirrors, error: mirInsErr } = await supabase
      .from('job_mirrors')
      .upsert(chunk, { onConflict: 'portal,external_id', ignoreDuplicates: true })
      .select('id');
    if (!mirInsErr) {
      summary.mirrorsAdded += insertedMirrors?.length ?? 0;
    }
  }

  for (const promo of atsPromotions.slice(0, 20)) {
    await supabase
      .from('job_listings')
      .update({ ats_direct_url: promo.url, is_ats_direct: true })
      .eq('id', promo.id);
  }

  return summary;
}

export async function getScraperStates(options?: {
  supabase?: SupabaseClient;
}): Promise<Map<string, ScraperStateRecord>> {
  const supabase = await resolveClient(options?.supabase);
  const { data, error } = await supabase.from('scraper_state').select('*');
  if (error) throw new Error(`Failed to fetch scraper_state: ${error.message}`);
  const map = new Map<string, ScraperStateRecord>();
  for (const row of (data || []) as ScraperStateRecord[]) {
    map.set(row.portal, row);
  }
  return map;
}

export async function recordScraperState(
  portal: string,
  runtime: 'cloudflare' | 'external_python',
  outcome: { ok: boolean; itemsFetched: number; error?: string },
  options?: { supabase?: SupabaseClient }
): Promise<void> {
  const supabase = await resolveClient(options?.supabase);
  const { data: existing } = await supabase
    .from('scraper_state')
    .select('consecutive_failures')
    .eq('portal', portal)
    .maybeSingle();

  const prevFailures = Number(existing?.consecutive_failures || 0);
  const nextFailures = outcome.ok ? 0 : prevFailures + 1;

  await supabase.from('scraper_state').upsert(
    {
      portal,
      source_runtime: runtime,
      last_run_at: new Date().toISOString(),
      last_status: outcome.ok ? 'OK' : 'ERROR',
      last_error: outcome.ok ? null : (outcome.error || 'Unknown error').slice(0, 400),
      consecutive_failures: nextFailures,
      items_fetched: outcome.itemsFetched,
    },
    { onConflict: 'portal' }
  );
}

export async function deactivateStaleJobListings(options?: {
  supabase?: SupabaseClient;
  staleAfterDays?: number;
}): Promise<number> {
  const supabase = await resolveClient(options?.supabase);
  const days = options?.staleAfterDays ?? 30;
  const cutoffIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('job_listings')
    .update({ is_active: false })
    .eq('is_active', true)
    .lt('published_at', cutoffIso)
    .select('id');

  if (error) {
    console.warn('[jobs/repository] Failed to deactivate stale listings:', error.message);
    return 0;
  }
  return (data || []).length;
}

export async function getOrCreateSearchPreferences(
  clerkUserId: string,
  profile?: MasterProfile | null
): Promise<JobSearchPreferences> {
  const supabase = await getSupabaseAdmin();
  const { data: existing, error } = await supabase
    .from('job_search_preferences')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch job_search_preferences: ${error.message}`);
  }

  if (existing) {
    return {
      clerk_user_id: existing.clerk_user_id,
      include_keywords: Array.isArray(existing.include_keywords) ? existing.include_keywords : [],
      exclude_keywords: Array.isArray(existing.exclude_keywords) ? existing.exclude_keywords : [],
      allowed_locations: Array.isArray(existing.allowed_locations)
        ? existing.allowed_locations
        : [...DEFAULT_ALLOWED_LOCATIONS],
      allow_remote: existing.allow_remote !== false,
      modalities:
        Array.isArray(existing.modalities) && existing.modalities.length > 0
          ? (existing.modalities as JobModality[])
          : [...DEFAULT_MODALITIES],
      max_age_days: typeof existing.max_age_days === 'number' ? existing.max_age_days : 14,
      quick_answers:
        existing.quick_answers && typeof existing.quick_answers === 'object'
          ? (existing.quick_answers as QuickAnswers)
          : {},
      created_at: existing.created_at,
      updated_at: existing.updated_at,
    };
  }

  const defaults = deriveDefaultPreferencesFromProfile(clerkUserId, profile);
  const { data: inserted, error: insErr } = await supabase
    .from('job_search_preferences')
    .insert({
      clerk_user_id: clerkUserId,
      include_keywords: defaults.include_keywords,
      exclude_keywords: defaults.exclude_keywords,
      allowed_locations: defaults.allowed_locations,
      allow_remote: defaults.allow_remote,
      modalities: defaults.modalities,
      max_age_days: defaults.max_age_days,
      quick_answers: defaults.quick_answers,
    })
    .select('*')
    .single();

  if (insErr || !inserted) {
    return defaults;
  }

  return inserted as JobSearchPreferences;
}

export async function upsertSearchPreferences(
  clerkUserId: string,
  patch: Partial<Omit<JobSearchPreferences, 'clerk_user_id' | 'created_at' | 'updated_at'>>
): Promise<JobSearchPreferences> {
  const supabase = await getSupabaseAdmin();
  const current = await getOrCreateSearchPreferences(clerkUserId);

  const cleanList = (arr: unknown, fallback: string[], maxLen = 40): string[] => {
    if (!Array.isArray(arr)) return fallback;
    return Array.from(
      new Set(
        arr
          .map((item) => String(item || '').trim())
          .filter((item) => item.length > 0 && item.length <= 60)
      )
    ).slice(0, maxLen);
  };

  const nextModalities = Array.isArray(patch.modalities)
    ? (patch.modalities.filter((m): m is JobModality => VALID_MODALITIES.has(m)) as JobModality[])
    : current.modalities;

  const nextMaxAge =
    typeof patch.max_age_days === 'number' && Number.isFinite(patch.max_age_days)
      ? Math.max(1, Math.min(60, Math.floor(patch.max_age_days)))
      : current.max_age_days;

  const nextQuickAnswers: QuickAnswers = {
    ...(current.quick_answers || {}),
    ...(patch.quick_answers || {}),
  };

  const { data, error } = await supabase
    .from('job_search_preferences')
    .upsert(
      {
        clerk_user_id: clerkUserId,
        include_keywords: cleanList(patch.include_keywords, current.include_keywords),
        exclude_keywords: cleanList(patch.exclude_keywords, current.exclude_keywords),
        allowed_locations: cleanList(patch.allowed_locations, current.allowed_locations),
        allow_remote: typeof patch.allow_remote === 'boolean' ? patch.allow_remote : current.allow_remote,
        modalities: nextModalities.length > 0 ? nextModalities : [...DEFAULT_MODALITIES],
        max_age_days: nextMaxAge,
        quick_answers: nextQuickAnswers,
      },
      { onConflict: 'clerk_user_id' }
    )
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(`Failed to save job_search_preferences: ${error?.message}`);
  }

  return data as JobSearchPreferences;
}

export interface JobFeedQueryParams {
  tab?: JobFeedTab;
  q?: string;
  portal?: string;
  modality?: JobModality | '';
  atsOnly?: boolean;
  minScore?: number;
  ignorePreferences?: boolean;
  limit?: number;
  offset?: number;
}

export interface JobFeedResponse {
  items: ScoredJobFeedItem[];
  total: number;
  kpis: JobFeedKpis;
  availablePortals: string[];
  preferences: JobSearchPreferences;
}

const SAVED_STATUSES = new Set<ApplicationStatus>(['SAVED', 'TAILORED']);
const APPLIED_STATUSES = new Set<ApplicationStatus>(['APPLIED', 'INTERVIEWING', 'OFFER']);
const ARCHIVE_STATUSES = new Set<ApplicationStatus>(['REJECTED', 'WITHDRAWN', 'DISMISSED']);

export async function listPersonalizedJobFeed(
  clerkUserId: string,
  profile: MasterProfile | null | undefined,
  params: JobFeedQueryParams = {}
): Promise<JobFeedResponse> {
  const supabase = await getSupabaseAdmin();
  const tab: JobFeedTab = params.tab ?? 'discover';
  const limit = Math.max(1, Math.min(60, params.limit ?? 30));
  const offset = Math.max(0, params.offset ?? 0);

  const [preferences, appsRes, listingsRes] = await Promise.all([
    getOrCreateSearchPreferences(clerkUserId, profile),
    supabase
      .from('user_job_applications')
      .select('*')
      .eq('clerk_user_id', clerkUserId)
      .order('updated_at', { ascending: false }),
    supabase
      .from('job_listings')
      .select('*')
      .eq('is_active', true)
      .order('published_at', { ascending: false })
      .limit(400),
  ]);

  if (appsRes.error) {
    throw new Error(`Failed to fetch user_job_applications: ${appsRes.error.message}`);
  }
  if (listingsRes.error) {
    throw new Error(`Failed to fetch job_listings: ${listingsRes.error.message}`);
  }

  const appsByJobId = new Map<string, UserJobApplicationRecord>();
  for (const app of (appsRes.data || []) as UserJobApplicationRecord[]) {
    appsByJobId.set(app.job_listing_id, app);
  }

  let listings = (listingsRes.data || []) as JobListingRecord[];

  // Also include any inactive jobs that the user has an active application for (saved/applied/archive)
  const listingIdsPresent = new Set(listings.map((l) => l.id));
  const missingTrackedIds = Array.from(appsByJobId.keys()).filter((id) => !listingIdsPresent.has(id));
  if (missingTrackedIds.length > 0) {
    const { data: extraListings } = await supabase
      .from('job_listings')
      .select('*')
      .in('id', missingTrackedIds);
    if (extraListings) {
      listings = [...listings, ...(extraListings as JobListingRecord[])];
    }
  }

  // Count mirrors for visible listings
  const mirrorCounts = new Map<string, number>();
  if (listings.length > 0) {
    const { data: mirrors } = await supabase
      .from('job_mirrors')
      .select('job_listing_id')
      .in(
        'job_listing_id',
        listings.map((l) => l.id)
      );
    for (const m of mirrors || []) {
      mirrorCounts.set(m.job_listing_id, (mirrorCounts.get(m.job_listing_id) ?? 0) + 1);
    }
  }

  const availablePortalsSet = new Set<string>();
  const kpis: JobFeedKpis = {
    discoverCount: 0,
    savedCount: 0,
    appliedCount: 0,
    interviewingCount: 0,
    offerCount: 0,
  };

  for (const app of appsByJobId.values()) {
    if (SAVED_STATUSES.has(app.status)) kpis.savedCount += 1;
    if (APPLIED_STATUSES.has(app.status)) kpis.appliedCount += 1;
    if (app.status === 'INTERVIEWING') kpis.interviewingCount += 1;
    if (app.status === 'OFFER') kpis.offerCount += 1;
  }

  const qNorm = (params.q || '').trim().toLowerCase();
  const portalFilter = (params.portal || '').trim().toLowerCase();
  const modalityFilter = params.modality || '';
  const minScore = typeof params.minScore === 'number' ? params.minScore : 0;

  const scoredItems: ScoredJobFeedItem[] = [];

  for (const job of listings) {
    availablePortalsSet.add(job.portal);
    const app = appsByJobId.get(job.id) ?? null;

    // Count discoverable jobs for KPI
    if (!app && job.is_active) {
      const prefCheck = evaluateJobAgainstPreferences(job, preferences);
      if (prefCheck.passed) {
        kpis.discoverCount += 1;
      }
    }

    // Tab filtering
    if (tab === 'discover') {
      if (!job.is_active) continue;
      if (app && (ARCHIVE_STATUSES.has(app.status) || APPLIED_STATUSES.has(app.status))) {
        continue;
      }
      if (!params.ignorePreferences) {
        const prefCheck = evaluateJobAgainstPreferences(job, preferences);
        if (!prefCheck.passed) continue;
      }
    } else if (tab === 'saved') {
      if (!app || !SAVED_STATUSES.has(app.status)) continue;
    } else if (tab === 'applied') {
      if (!app || !APPLIED_STATUSES.has(app.status)) continue;
    } else if (tab === 'archive') {
      if (!app || !ARCHIVE_STATUSES.has(app.status)) continue;
    }

    // Query filters
    if (portalFilter && job.portal !== portalFilter) continue;
    if (modalityFilter && job.modality !== modalityFilter) continue;
    if (params.atsOnly && !job.is_ats_direct && !job.ats_direct_url) continue;
    if (qNorm) {
      const hay = `${job.title} ${job.company} ${job.location} ${job.description}`.toLowerCase();
      if (!hay.includes(qNorm)) continue;
    }

    const match = scoreJobForProfile(job, profile, preferences);
    if (minScore > 0 && match.score < minScore) continue;

    scoredItems.push({
      job,
      match,
      application: app,
      mirrorCount: mirrorCounts.get(job.id) ?? 0,
      applyUrl: job.ats_direct_url || job.url,
    });
  }

  // Sort: discover by deterministic score desc + published_at desc; tracked tabs by updated_at desc
  if (tab === 'discover') {
    scoredItems.sort((a, b) => {
      if (b.match.score !== a.match.score) return b.match.score - a.match.score;
      return Date.parse(b.job.published_at) - Date.parse(a.job.published_at);
    });
  } else {
    scoredItems.sort((a, b) => {
      const aTime = Date.parse(a.application?.updated_at || a.job.published_at);
      const bTime = Date.parse(b.application?.updated_at || b.job.published_at);
      return bTime - aTime;
    });
  }

  return {
    items: scoredItems.slice(offset, offset + limit),
    total: scoredItems.length,
    kpis,
    availablePortals: Array.from(availablePortalsSet).sort(),
    preferences,
  };
}

export async function getJobListingById(jobListingId: string): Promise<JobListingRecord | null> {
  const supabase = await getSupabaseAdmin();
  const { data, error } = await supabase
    .from('job_listings')
    .select('*')
    .eq('id', jobListingId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to fetch job_listing: ${error.message}`);
  }
  return (data as JobListingRecord | null) ?? null;
}

export async function getJobListingDetailForUser(
  clerkUserId: string,
  profile: MasterProfile | null | undefined,
  jobListingId: string
): Promise<JobListingDetailPayload | null> {
  const supabase = await getSupabaseAdmin();
  const [job, preferences, mirrorsRes, appRes] = await Promise.all([
    getJobListingById(jobListingId),
    getOrCreateSearchPreferences(clerkUserId, profile),
    supabase
      .from('job_mirrors')
      .select('*')
      .eq('job_listing_id', jobListingId)
      .order('is_ats_direct', { ascending: false }),
    supabase
      .from('user_job_applications')
      .select('*')
      .eq('clerk_user_id', clerkUserId)
      .eq('job_listing_id', jobListingId)
      .maybeSingle(),
  ]);

  if (!job) return null;

  const application = (appRes.data as UserJobApplicationRecord | null) ?? null;
  let events: UserJobEventRecord[] = [];
  if (application) {
    const { data: evData } = await supabase
      .from('user_job_events')
      .select('*')
      .eq('application_id', application.id)
      .eq('clerk_user_id', clerkUserId)
      .order('created_at', { ascending: false })
      .limit(50);
    events = (evData || []) as UserJobEventRecord[];
  }

  const match = scoreJobForProfile(job, profile, preferences);

  return {
    job,
    mirrors: (mirrorsRes.data || []) as JobMirrorRecord[],
    match,
    application,
    events,
    applyUrl: job.ats_direct_url || job.url,
    quickAnswers: preferences.quick_answers || {},
  };
}

export async function upsertUserJobApplication(
  clerkUserId: string,
  input: {
    jobListingId: string;
    status?: ApplicationStatus;
    notes?: string;
    deterministicScore?: number;
    tailoredCvId?: string | null;
    eventType?: string;
    eventNote?: string;
  }
): Promise<UserJobApplicationRecord> {
  const supabase = await getSupabaseAdmin();
  const { data: existing } = await supabase
    .from('user_job_applications')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .eq('job_listing_id', input.jobListingId)
    .maybeSingle();

  const oldStatus = existing?.status ?? null;
  const nextStatus: ApplicationStatus = input.status ?? (existing?.status as ApplicationStatus) ?? 'SAVED';
  const appliedAt =
    nextStatus === 'APPLIED' && !existing?.applied_at
      ? new Date().toISOString()
      : existing?.applied_at ?? null;

  const { data: saved, error } = await supabase
    .from('user_job_applications')
    .upsert(
      {
        clerk_user_id: clerkUserId,
        job_listing_id: input.jobListingId,
        status: nextStatus,
        notes: input.notes !== undefined ? input.notes : existing?.notes ?? null,
        deterministic_score:
          input.deterministicScore !== undefined
            ? input.deterministicScore
            : existing?.deterministic_score ?? null,
        tailored_cv_id:
          input.tailoredCvId !== undefined ? input.tailoredCvId : existing?.tailored_cv_id ?? null,
        applied_at: appliedAt,
      },
      { onConflict: 'clerk_user_id,job_listing_id' }
    )
    .select('*')
    .single();

  if (error || !saved) {
    throw new Error(`Failed to upsert user_job_application: ${error?.message}`);
  }

  const eventType =
    input.eventType || (oldStatus === null ? 'SAVED' : oldStatus !== nextStatus ? 'STATUS_CHANGE' : 'UPDATED');

  if (oldStatus !== nextStatus || input.eventType || input.eventNote) {
    await supabase.from('user_job_events').insert({
      application_id: saved.id,
      clerk_user_id: clerkUserId,
      event_type: eventType,
      old_status: oldStatus,
      new_status: nextStatus,
      note: input.eventNote ?? null,
    });
  }

  return saved as UserJobApplicationRecord;
}

export async function updateUserJobApplicationById(
  clerkUserId: string,
  applicationId: string,
  patch: {
    status?: ApplicationStatus;
    notes?: string;
    tailoredCvId?: string | null;
    noteEvent?: string;
  }
): Promise<UserJobApplicationRecord | null> {
  const supabase = await getSupabaseAdmin();
  const { data: existing, error: fetchErr } = await supabase
    .from('user_job_applications')
    .select('*')
    .eq('id', applicationId)
    .eq('clerk_user_id', clerkUserId)
    .maybeSingle();

  if (fetchErr || !existing) return null;

  const oldStatus = existing.status as ApplicationStatus;
  const nextStatus = patch.status ?? oldStatus;
  const appliedAt =
    nextStatus === 'APPLIED' && !existing.applied_at
      ? new Date().toISOString()
      : existing.applied_at;

  const updatePayload: Record<string, unknown> = {
    status: nextStatus,
    applied_at: appliedAt,
  };
  if (patch.notes !== undefined) updatePayload.notes = patch.notes;
  if (patch.tailoredCvId !== undefined) updatePayload.tailored_cv_id = patch.tailoredCvId;

  const { data: updated, error: updErr } = await supabase
    .from('user_job_applications')
    .update(updatePayload)
    .eq('id', applicationId)
    .eq('clerk_user_id', clerkUserId)
    .select('*')
    .single();

  if (updErr || !updated) {
    throw new Error(`Failed to update user_job_application: ${updErr?.message}`);
  }

  if (oldStatus !== nextStatus) {
    await supabase.from('user_job_events').insert({
      application_id: applicationId,
      clerk_user_id: clerkUserId,
      event_type: 'STATUS_CHANGE',
      old_status: oldStatus,
      new_status: nextStatus,
      note: patch.noteEvent ?? null,
    });
  } else if (patch.noteEvent) {
    await supabase.from('user_job_events').insert({
      application_id: applicationId,
      clerk_user_id: clerkUserId,
      event_type: 'NOTE_ADDED',
      old_status: oldStatus,
      new_status: nextStatus,
      note: patch.noteEvent,
    });
  }

  return updated as UserJobApplicationRecord;
}

export async function deleteUserJobApplicationById(
  clerkUserId: string,
  applicationId: string
): Promise<boolean> {
  const supabase = await getSupabaseAdmin();
  const { error } = await supabase
    .from('user_job_applications')
    .delete()
    .eq('id', applicationId)
    .eq('clerk_user_id', clerkUserId);
  return !error;
}

export async function linkTailoredCvToJobApplication(
  clerkUserId: string,
  jobListingId: string,
  tailoredCvId: string
): Promise<void> {
  const supabase = await getSupabaseAdmin();
  const { data: existing } = await supabase
    .from('user_job_applications')
    .select('status')
    .eq('clerk_user_id', clerkUserId)
    .eq('job_listing_id', jobListingId)
    .maybeSingle();

  const currentStatus = existing?.status as ApplicationStatus | undefined;
  const nextStatus: ApplicationStatus =
    !currentStatus || currentStatus === 'SAVED' || currentStatus === 'DISMISSED'
      ? 'TAILORED'
      : currentStatus;

  await upsertUserJobApplication(clerkUserId, {
    jobListingId,
    status: nextStatus,
    tailoredCvId,
    eventType: 'CV_TAILORED',
    eventNote: `Tailored CV linked (${tailoredCvId})`,
  });
}

export async function getUserJobActivitySummary(clerkUserId: string): Promise<JobFeedKpis> {
  const supabase = await getSupabaseAdmin();
  const [{ data: apps }, { count: activeJobsCount }] = await Promise.all([
    supabase
      .from('user_job_applications')
      .select('status')
      .eq('clerk_user_id', clerkUserId),
    supabase
      .from('job_listings')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
  ]);

  const kpis: JobFeedKpis = {
    discoverCount: activeJobsCount ?? 0,
    savedCount: 0,
    appliedCount: 0,
    interviewingCount: 0,
    offerCount: 0,
  };

  for (const row of apps || []) {
    const st = row.status as ApplicationStatus;
    if (SAVED_STATUSES.has(st)) kpis.savedCount += 1;
    if (APPLIED_STATUSES.has(st)) kpis.appliedCount += 1;
    if (st === 'INTERVIEWING') kpis.interviewingCount += 1;
    if (st === 'OFFER') kpis.offerCount += 1;
  }

  return kpis;
}
