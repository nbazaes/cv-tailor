-- CV Tailor Initial Schema (Supabase PostgreSQL)
-- Strict tenant isolation: RLS enabled with zero public policies; all access goes through server-side service_role verified by Clerk.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.profiles (
  clerk_user_id TEXT PRIMARY KEY,
  email TEXT,
  full_name TEXT,
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_complete BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.uploaded_cvs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL REFERENCES public.profiles(clerk_user_id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  extracted_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_uploaded_cvs_user ON public.uploaded_cvs(clerk_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.tailored_cvs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL REFERENCES public.profiles(clerk_user_id) ON DELETE CASCADE,
  job_title TEXT NOT NULL,
  company_name TEXT,
  job_url TEXT,
  job_description TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  ats_match_score INTEGER NOT NULL DEFAULT 0,
  matched_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  tailored_data JSONB NOT NULL,
  pdf_r2_key TEXT,
  odt_r2_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tailored_cvs_user ON public.tailored_cvs(clerk_user_id, created_at DESC);

-- Enable Row Level Security (locks out anon/public keys completely; service_role bypasses RLS safely on server)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploaded_cvs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tailored_cvs ENABLE ROW LEVEL SECURITY;

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tailored_cvs_updated_at ON public.tailored_cvs;
CREATE TRIGGER trg_tailored_cvs_updated_at
BEFORE UPDATE ON public.tailored_cvs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
