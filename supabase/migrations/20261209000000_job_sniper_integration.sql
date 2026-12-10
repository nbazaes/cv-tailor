-- Job Sniper Integration Schema (Supabase PostgreSQL)
-- Shared deduplicated job catalog + strict multi-tenant user preferences & application tracker.
-- Strict tenant isolation: RLS enabled with zero public policies; all access goes through server-side service_role verified by Clerk or JOB_INGEST_SECRET.

-- 1. Shared deduplicated job catalog
CREATE TABLE IF NOT EXISTS public.job_listings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  portal TEXT NOT NULL,
  external_id TEXT NOT NULL,
  url TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  ats_direct_url TEXT,
  is_ats_direct BOOLEAN NOT NULL DEFAULT FALSE,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  modality TEXT NOT NULL DEFAULT 'unspecified'
    CHECK (modality IN ('remote', 'hybrid', 'onsite', 'unspecified')),
  salary TEXT,
  description TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  dedup_fingerprint TEXT,
  raw_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_job_listings_portal_ext
  ON public.job_listings (portal, external_id);

CREATE INDEX IF NOT EXISTS idx_job_listings_canonical_url
  ON public.job_listings (canonical_url);

CREATE INDEX IF NOT EXISTS idx_job_listings_fingerprint
  ON public.job_listings (dedup_fingerprint)
  WHERE dedup_fingerprint IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_job_listings_active_published
  ON public.job_listings (is_active, published_at DESC);

-- 2. Cross-portal mirrors (same vacancy detected on alternate portals)
CREATE TABLE IF NOT EXISTS public.job_mirrors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_listing_id UUID NOT NULL REFERENCES public.job_listings(id) ON DELETE CASCADE,
  portal TEXT NOT NULL,
  external_id TEXT NOT NULL,
  url TEXT NOT NULL,
  is_ats_direct BOOLEAN NOT NULL DEFAULT FALSE,
  dedup_reason TEXT,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_job_mirrors_portal_ext
  ON public.job_mirrors (portal, external_id);

CREATE INDEX IF NOT EXISTS idx_job_mirrors_listing
  ON public.job_mirrors (job_listing_id);

-- 3. Scraper cadence & health state
CREATE TABLE IF NOT EXISTS public.scraper_state (
  portal TEXT PRIMARY KEY,
  source_runtime TEXT NOT NULL DEFAULT 'cloudflare'
    CHECK (source_runtime IN ('cloudflare', 'external_python')),
  last_run_at TIMESTAMPTZ,
  last_status TEXT NOT NULL DEFAULT 'NEVER',
  last_error TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  items_fetched INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Per-user search preferences & quick application answers (Pro feature)
CREATE TABLE IF NOT EXISTS public.job_search_preferences (
  clerk_user_id TEXT PRIMARY KEY REFERENCES public.profiles(clerk_user_id) ON DELETE CASCADE,
  include_keywords TEXT[] NOT NULL DEFAULT '{}',
  exclude_keywords TEXT[] NOT NULL DEFAULT '{}',
  allowed_locations TEXT[] NOT NULL DEFAULT ARRAY['chile', 'santiago', 'latam', 'worldwide', 'anywhere'],
  allow_remote BOOLEAN NOT NULL DEFAULT TRUE,
  modalities TEXT[] NOT NULL DEFAULT ARRAY['remote', 'hybrid', 'onsite', 'unspecified'],
  max_age_days INTEGER NOT NULL DEFAULT 14,
  quick_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Per-user job application tracker / CRM
CREATE TABLE IF NOT EXISTS public.user_job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL REFERENCES public.profiles(clerk_user_id) ON DELETE CASCADE,
  job_listing_id UUID NOT NULL REFERENCES public.job_listings(id) ON DELETE CASCADE,
  tailored_cv_id UUID REFERENCES public.tailored_cvs(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'SAVED'
    CHECK (status IN (
      'SAVED', 'TAILORED', 'APPLIED', 'INTERVIEWING',
      'OFFER', 'REJECTED', 'WITHDRAWN', 'DISMISSED'
    )),
  deterministic_score INTEGER,
  notes TEXT,
  applied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clerk_user_id, job_listing_id)
);

CREATE INDEX IF NOT EXISTS idx_user_job_apps_user_status
  ON public.user_job_applications (clerk_user_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_job_apps_listing
  ON public.user_job_applications (job_listing_id);

-- 6. Auditable timeline for each user application
CREATE TABLE IF NOT EXISTS public.user_job_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.user_job_applications(id) ON DELETE CASCADE,
  clerk_user_id TEXT NOT NULL REFERENCES public.profiles(clerk_user_id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  old_status TEXT,
  new_status TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_job_events_app
  ON public.user_job_events (application_id, created_at DESC);

-- Enable Row Level Security (locks out anon/public keys; service_role bypasses RLS safely on server)
ALTER TABLE public.job_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_mirrors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scraper_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_search_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_job_events ENABLE ROW LEVEL SECURITY;

-- Updated_at triggers (reusing public.set_updated_at() from initial migration)
DROP TRIGGER IF EXISTS trg_job_listings_updated_at ON public.job_listings;
CREATE TRIGGER trg_job_listings_updated_at
BEFORE UPDATE ON public.job_listings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_scraper_state_updated_at ON public.scraper_state;
CREATE TRIGGER trg_scraper_state_updated_at
BEFORE UPDATE ON public.scraper_state
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_job_search_preferences_updated_at ON public.job_search_preferences;
CREATE TRIGGER trg_job_search_preferences_updated_at
BEFORE UPDATE ON public.job_search_preferences
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_job_applications_updated_at ON public.user_job_applications;
CREATE TRIGGER trg_user_job_applications_updated_at
BEFORE UPDATE ON public.user_job_applications
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
