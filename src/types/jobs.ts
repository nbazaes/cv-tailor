export type JobModality = 'remote' | 'hybrid' | 'onsite' | 'unspecified';

export type ApplicationStatus =
  | 'SAVED'
  | 'TAILORED'
  | 'APPLIED'
  | 'INTERVIEWING'
  | 'OFFER'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'DISMISSED';

export const APPLICATION_STATUSES: readonly ApplicationStatus[] = [
  'SAVED',
  'TAILORED',
  'APPLIED',
  'INTERVIEWING',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
  'DISMISSED',
] as const;

export type JobFeedTab = 'discover' | 'saved' | 'applied' | 'archive';

export interface NormalizedJobPosting {
  portal: string;
  external_id: string;
  url: string;
  title: string;
  company: string;
  location: string;
  modality: JobModality;
  description: string;
  published_at: string;
  salary?: string | null;
  is_ats_direct?: boolean;
  raw_metadata?: Record<string, unknown>;
}

export interface JobListingRecord {
  id: string;
  portal: string;
  external_id: string;
  url: string;
  canonical_url: string;
  ats_direct_url: string | null;
  is_ats_direct: boolean;
  title: string;
  company: string;
  location: string;
  modality: JobModality;
  salary: string | null;
  description: string;
  published_at: string;
  dedup_fingerprint: string | null;
  raw_metadata: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface JobMirrorRecord {
  id: string;
  job_listing_id: string;
  portal: string;
  external_id: string;
  url: string;
  is_ats_direct: boolean;
  dedup_reason: string | null;
  detected_at: string;
}

export interface ScraperStateRecord {
  portal: string;
  source_runtime: 'cloudflare' | 'external_python';
  last_run_at: string | null;
  last_status: string;
  last_error: string | null;
  consecutive_failures: number;
  items_fetched: number;
  updated_at: string;
}

export interface QuickAnswers {
  expectedSalary?: string;
  availability?: string;
  workAuthorization?: string;
  yearsExperience?: string;
  portfolioOrGithub?: string;
}

export interface JobSearchPreferences {
  clerk_user_id: string;
  include_keywords: string[];
  exclude_keywords: string[];
  allowed_locations: string[];
  allow_remote: boolean;
  modalities: JobModality[];
  max_age_days: number;
  quick_answers: QuickAnswers;
  created_at?: string;
  updated_at?: string;
}

export interface UserJobApplicationRecord {
  id: string;
  clerk_user_id: string;
  job_listing_id: string;
  tailored_cv_id: string | null;
  status: ApplicationStatus;
  deterministic_score: number | null;
  notes: string | null;
  applied_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserJobEventRecord {
  id: string;
  application_id: string;
  clerk_user_id: string;
  event_type: string;
  old_status: string | null;
  new_status: string | null;
  note: string | null;
  created_at: string;
}

export interface DeterministicMatchResult {
  score: number;
  roleScore: number;
  skillsScore: number;
  contextScore: number;
  matchedSkills: string[];
  missingSignals: string[];
}

export interface ScoredJobFeedItem {
  job: JobListingRecord;
  match: DeterministicMatchResult;
  application: UserJobApplicationRecord | null;
  mirrorCount: number;
  applyUrl: string;
}

export interface JobFeedKpis {
  discoverCount: number;
  savedCount: number;
  appliedCount: number;
  interviewingCount: number;
  offerCount: number;
}

export interface JobListingDetailPayload {
  job: JobListingRecord;
  mirrors: JobMirrorRecord[];
  match: DeterministicMatchResult;
  application: UserJobApplicationRecord | null;
  events: UserJobEventRecord[];
  applyUrl: string;
  quickAnswers: QuickAnswers;
}

export interface IngestSummary {
  received: number;
  inserted: number;
  duplicatesExact: number;
  duplicatesCrossPortal: number;
  mirrorsAdded: number;
  invalid: number;
}
