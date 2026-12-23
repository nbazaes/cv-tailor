export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface RuntimeEnv {
  CV_BUCKET?: R2Bucket;
  WAITLIST_RATE_LIMITER?: RateLimitBinding;
  GUEST_TRIAL_RATE_LIMITER?: RateLimitBinding;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  OPENROUTER_FAST_MODEL?: string;
  OPENROUTER_FALLBACK_MODELS?: string;
  CLERK_SECRET_KEY?: string;
  PUBLIC_CLERK_PUBLISHABLE_KEY?: string;
  PUBLIC_SITE_URL?: string;
  ENFORCE_QUOTAS?: string;
  PUBLIC_TURNSTILE_SITEKEY?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  JOB_INGEST_SECRET?: string;
  JOBS_RADAR_ENABLED?: string;
  CHROME_EXTENSION_IDS?: string;
}

let cachedCloudflareEnv: RuntimeEnv | null = null;

async function loadCloudflareEnv(): Promise<RuntimeEnv> {
  if (cachedCloudflareEnv) return cachedCloudflareEnv;
  try {
    const mod = await import('cloudflare:workers');
    cachedCloudflareEnv = (mod.env as unknown as RuntimeEnv) ?? {};
    return cachedCloudflareEnv;
  } catch {
    return {};
  }
}

export async function getServerEnv(): Promise<RuntimeEnv> {
  const cfEnv = await loadCloudflareEnv();
  const metaEnv =
    (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string> }).env) ||
    {};
  const procEnv: Record<string, string | undefined> =
    typeof process !== 'undefined' && process.env
      ? (process.env as Record<string, string | undefined>)
      : {};

  return {
    CV_BUCKET: cfEnv.CV_BUCKET,
    WAITLIST_RATE_LIMITER: cfEnv.WAITLIST_RATE_LIMITER,
    GUEST_TRIAL_RATE_LIMITER: cfEnv.GUEST_TRIAL_RATE_LIMITER,
    SUPABASE_URL: cfEnv.SUPABASE_URL || metaEnv.SUPABASE_URL || procEnv.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY:
      cfEnv.SUPABASE_SERVICE_ROLE_KEY ||
      metaEnv.SUPABASE_SERVICE_ROLE_KEY ||
      procEnv.SUPABASE_SERVICE_ROLE_KEY,
    OPENROUTER_API_KEY:
      cfEnv.OPENROUTER_API_KEY || metaEnv.OPENROUTER_API_KEY || procEnv.OPENROUTER_API_KEY,
    OPENROUTER_MODEL:
      cfEnv.OPENROUTER_MODEL ||
      metaEnv.OPENROUTER_MODEL ||
      procEnv.OPENROUTER_MODEL ||
      'openai/gpt-6-luna',
    OPENROUTER_FAST_MODEL:
      cfEnv.OPENROUTER_FAST_MODEL ||
      metaEnv.OPENROUTER_FAST_MODEL ||
      procEnv.OPENROUTER_FAST_MODEL,
    OPENROUTER_FALLBACK_MODELS:
      cfEnv.OPENROUTER_FALLBACK_MODELS ||
      metaEnv.OPENROUTER_FALLBACK_MODELS ||
      procEnv.OPENROUTER_FALLBACK_MODELS,
    CLERK_SECRET_KEY:
      cfEnv.CLERK_SECRET_KEY || metaEnv.CLERK_SECRET_KEY || procEnv.CLERK_SECRET_KEY,
    PUBLIC_CLERK_PUBLISHABLE_KEY:
      cfEnv.PUBLIC_CLERK_PUBLISHABLE_KEY ||
      metaEnv.PUBLIC_CLERK_PUBLISHABLE_KEY ||
      procEnv.PUBLIC_CLERK_PUBLISHABLE_KEY,
    PUBLIC_SITE_URL:
      cfEnv.PUBLIC_SITE_URL || metaEnv.PUBLIC_SITE_URL || procEnv.PUBLIC_SITE_URL,
    ENFORCE_QUOTAS:
      cfEnv.ENFORCE_QUOTAS || metaEnv.ENFORCE_QUOTAS || procEnv.ENFORCE_QUOTAS,
    PUBLIC_TURNSTILE_SITEKEY:
      cfEnv.PUBLIC_TURNSTILE_SITEKEY ||
      metaEnv.PUBLIC_TURNSTILE_SITEKEY ||
      procEnv.PUBLIC_TURNSTILE_SITEKEY,
    TURNSTILE_SECRET:
      cfEnv.TURNSTILE_SECRET || metaEnv.TURNSTILE_SECRET || procEnv.TURNSTILE_SECRET,
    TURNSTILE_HOSTNAMES:
      cfEnv.TURNSTILE_HOSTNAMES || metaEnv.TURNSTILE_HOSTNAMES || procEnv.TURNSTILE_HOSTNAMES,
    JOB_INGEST_SECRET:
      cfEnv.JOB_INGEST_SECRET || metaEnv.JOB_INGEST_SECRET || procEnv.JOB_INGEST_SECRET,
    JOBS_RADAR_ENABLED:
      cfEnv.JOBS_RADAR_ENABLED || metaEnv.JOBS_RADAR_ENABLED || procEnv.JOBS_RADAR_ENABLED,
    CHROME_EXTENSION_IDS:
      cfEnv.CHROME_EXTENSION_IDS ||
      metaEnv.CHROME_EXTENSION_IDS ||
      procEnv.CHROME_EXTENSION_IDS,
  };
}
