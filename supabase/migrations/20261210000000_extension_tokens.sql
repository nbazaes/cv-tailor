-- Revocable bearer tokens for the Sastre laboral Google Chrome extension.
-- Tokens are stored strictly as SHA-256 hex digests; plaintext is shown once on issuance.
-- RLS is enabled with no public policies (server-only access via service_role).

CREATE TABLE IF NOT EXISTS public.extension_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  token_prefix TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Google Chrome',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '180 days'),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT extension_tokens_hash_unique UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_extension_tokens_user_active
  ON public.extension_tokens(clerk_user_id, created_at DESC)
  WHERE revoked_at IS NULL;

ALTER TABLE public.extension_tokens ENABLE ROW LEVEL SECURITY;
