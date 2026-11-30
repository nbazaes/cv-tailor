-- Guest 1-time trial table for frictionless landing page evaluation without registration.
-- Strict RLS enabled with no public policies (server-only via service_role).

CREATE TABLE IF NOT EXISTS public.guest_trials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL UNIQUE,
  ip_hash TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  job_title TEXT,
  company_name TEXT,
  job_url TEXT,
  language TEXT NOT NULL DEFAULT 'es',
  ats_match_score INTEGER NOT NULL DEFAULT 0,
  tailored_data JSONB,
  pdf_r2_key TEXT,
  docx_r2_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enforce strictly one guest trial per IP hash at the database level (atomic against race conditions).
CREATE UNIQUE INDEX IF NOT EXISTS idx_guest_trials_ip_hash_unique
  ON public.guest_trials(ip_hash)
  WHERE ip_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_guest_trials_created_at
  ON public.guest_trials(created_at DESC);

ALTER TABLE public.guest_trials ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_guest_trials_updated_at ON public.guest_trials;
CREATE TRIGGER trg_guest_trials_updated_at
BEFORE UPDATE ON public.guest_trials
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
