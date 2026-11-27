-- Quotas on profiles + Pro Pass waitlist for demand measurement
-- Additive, backwards-compatible migration with strict RLS (server-only via service_role).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_tier TEXT NOT NULL DEFAULT 'free'
    CHECK (plan_tier IN ('free', 'pro')),
  ADD COLUMN IF NOT EXISTS tailored_quota_override INTEGER,
  ADD COLUMN IF NOT EXISTS daily_ai_ops_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_ai_ops_reset_at DATE NOT NULL DEFAULT CURRENT_DATE;

CREATE TABLE IF NOT EXISTS public.pro_waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  clerk_user_id TEXT,
  locale TEXT NOT NULL DEFAULT 'es',
  source TEXT NOT NULL DEFAULT 'landing',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pro_waitlist_email_unique UNIQUE (email)
);

CREATE INDEX IF NOT EXISTS idx_pro_waitlist_created_at ON public.pro_waitlist(created_at DESC);

ALTER TABLE public.pro_waitlist ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_pro_waitlist_updated_at ON public.pro_waitlist;
CREATE TRIGGER trg_pro_waitlist_updated_at
BEFORE UPDATE ON public.pro_waitlist
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
