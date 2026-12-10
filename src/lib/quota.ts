import { getServerEnv } from './env';
import {
  countTailoredCvs,
  getOrCreateProfile,
  getSupabaseAdmin,
  type UserProfileRow,
} from './supabase';

export const FREE_TAILORED_CV_LIMIT = 5;
export const FREE_DAILY_AI_OPS_LIMIT = 15;
export const PRO_DAILY_AI_OPS_LIMIT = 100;

export type AiOperationKind = 'generate' | 'refine' | 'upload' | 'chat';
export type QuotaErrorCode = 'FREE_CV_LIMIT_REACHED' | 'DAILY_AI_LIMIT_REACHED';

export class ProPlanRequiredError extends Error {
  readonly code = 'PRO_PLAN_REQUIRED' as const;
  readonly status = 403;

  constructor(message = 'PRO_PLAN_REQUIRED') {
    super(message);
    this.name = 'ProPlanRequiredError';
  }
}

export function isProPlanTier(planTier?: string | null): boolean {
  return planTier === 'pro';
}

export async function assertProPlan(clerkUserId: string): Promise<UserProfileRow> {
  const profileRow = await getOrCreateProfile(clerkUserId);
  if (!isProPlanTier(profileRow.plan_tier)) {
    throw new ProPlanRequiredError();
  }
  return profileRow;
}

export class QuotaExceededError extends Error {
  readonly code: QuotaErrorCode;
  readonly status: number;
  readonly limit: number;

  constructor(code: QuotaErrorCode, limit: number, message?: string) {
    super(message || code);
    this.name = 'QuotaExceededError';
    this.code = code;
    this.status = code === 'FREE_CV_LIMIT_REACHED' ? 402 : 429;
    this.limit = limit;
  }
}

export interface QuotaSnapshotInput {
  planTier?: 'free' | 'pro' | string | null;
  tailoredQuotaOverride?: number | null;
  usedTailoredCvs: number;
  dailyAiOpsCount?: number | null;
  dailyAiOpsResetAt?: string | null;
  todayIsoDate?: string;
  enforceQuotas?: boolean;
}

export interface UserQuotaStatus {
  planTier: 'free' | 'pro';
  usedTailoredCvs: number;
  maxTailoredCvs: number | null;
  canGenerateNewCv: boolean;
  dailyAiOpsUsed: number;
  dailyAiOpsLimit: number;
  remainingDailyAiOps: number;
}

/**
 * Quota restrictions are disabled by default (`false`).
 * Set `ENFORCE_QUOTAS=true` in environment variables to re-enable caps.
 */
export function isQuotaEnforcementEnabled(rawFlag?: string): boolean {
  return rawFlag?.trim().toLowerCase() === 'true';
}

/**
 * Job Radar Pro (/jobs, /api/jobs/feed, /api/applications) is in standby by default (`false`).
 * Set `JOBS_RADAR_ENABLED=true` and re-enable the worker cron to reactivate it.
 */
export function isJobsRadarEnabled(rawFlag?: string): boolean {
  return rawFlag?.trim().toLowerCase() === 'true';
}

export function currentUtcDateString(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function evaluateQuotaSnapshot(input: QuotaSnapshotInput): UserQuotaStatus {
  const planTier: 'free' | 'pro' = input.planTier === 'pro' ? 'pro' : 'free';
  const usedTailoredCvs = Math.max(0, Number(input.usedTailoredCvs || 0));

  if (input.enforceQuotas === false) {
    return {
      planTier,
      usedTailoredCvs,
      maxTailoredCvs: null,
      canGenerateNewCv: true,
      dailyAiOpsUsed: 0,
      dailyAiOpsLimit: PRO_DAILY_AI_OPS_LIMIT,
      remainingDailyAiOps: PRO_DAILY_AI_OPS_LIMIT,
    };
  }

  const today = input.todayIsoDate || currentUtcDateString();
  const resetDate = (input.dailyAiOpsResetAt || '').slice(0, 10);
  const isSameDay = resetDate === today;

  const dailyAiOpsUsed = isSameDay ? Math.max(0, Number(input.dailyAiOpsCount || 0)) : 0;
  const dailyAiOpsLimit =
    planTier === 'pro' ? PRO_DAILY_AI_OPS_LIMIT : FREE_DAILY_AI_OPS_LIMIT;
  const remainingDailyAiOps = Math.max(0, dailyAiOpsLimit - dailyAiOpsUsed);

  if (planTier === 'pro') {
    return {
      planTier,
      usedTailoredCvs,
      maxTailoredCvs: null,
      canGenerateNewCv: remainingDailyAiOps > 0,
      dailyAiOpsUsed,
      dailyAiOpsLimit,
      remainingDailyAiOps,
    };
  }

  const override =
    typeof input.tailoredQuotaOverride === 'number' &&
    Number.isFinite(input.tailoredQuotaOverride) &&
    input.tailoredQuotaOverride >= 0
      ? Math.floor(input.tailoredQuotaOverride)
      : null;

  const maxTailoredCvs = override ?? FREE_TAILORED_CV_LIMIT;
  const canGenerateNewCv = usedTailoredCvs < maxTailoredCvs && remainingDailyAiOps > 0;

  return {
    planTier,
    usedTailoredCvs,
    maxTailoredCvs,
    canGenerateNewCv,
    dailyAiOpsUsed,
    dailyAiOpsLimit,
    remainingDailyAiOps,
  };
}

export async function getUserQuotaStatus(clerkUserId: string): Promise<UserQuotaStatus> {
  const [env, profileRow, usedTailoredCvs] = await Promise.all([
    getServerEnv(),
    getOrCreateProfile(clerkUserId),
    countTailoredCvs(clerkUserId),
  ]);

  const enforce = isQuotaEnforcementEnabled(env.ENFORCE_QUOTAS);

  return evaluateQuotaSnapshot({
    planTier: profileRow.plan_tier,
    tailoredQuotaOverride: profileRow.tailored_quota_override,
    usedTailoredCvs,
    dailyAiOpsCount: profileRow.daily_ai_ops_count,
    dailyAiOpsResetAt: profileRow.daily_ai_ops_reset_at,
    enforceQuotas: enforce,
  });
}

export async function assertAndConsumeAiOp(
  clerkUserId: string,
  kind: AiOperationKind
): Promise<UserQuotaStatus> {
  const env = await getServerEnv();
  const enforce = isQuotaEnforcementEnabled(env.ENFORCE_QUOTAS);

  if (!enforce) {
    const [profileRow, usedTailoredCvs] = await Promise.all([
      getOrCreateProfile(clerkUserId),
      countTailoredCvs(clerkUserId),
    ]);
    return evaluateQuotaSnapshot({
      planTier: profileRow.plan_tier,
      usedTailoredCvs,
      enforceQuotas: false,
    });
  }

  const today = currentUtcDateString();
  const [profileRow, usedTailoredCvs] = await Promise.all([
    getOrCreateProfile(clerkUserId),
    countTailoredCvs(clerkUserId),
  ]);

  const status = evaluateQuotaSnapshot({
    planTier: profileRow.plan_tier,
    tailoredQuotaOverride: profileRow.tailored_quota_override,
    usedTailoredCvs,
    dailyAiOpsCount: profileRow.daily_ai_ops_count,
    dailyAiOpsResetAt: profileRow.daily_ai_ops_reset_at,
    todayIsoDate: today,
    enforceQuotas: true,
  });

  if (
    kind === 'generate' &&
    status.planTier === 'free' &&
    status.maxTailoredCvs !== null &&
    status.usedTailoredCvs >= status.maxTailoredCvs
  ) {
    throw new QuotaExceededError('FREE_CV_LIMIT_REACHED', status.maxTailoredCvs);
  }

  if (status.remainingDailyAiOps <= 0) {
    throw new QuotaExceededError('DAILY_AI_LIMIT_REACHED', status.dailyAiOpsLimit);
  }

  const nextDailyCount = status.dailyAiOpsUsed + 1;
  try {
    const supabase = await getSupabaseAdmin();
    await supabase
      .from('profiles')
      .update({
        daily_ai_ops_count: nextDailyCount,
        daily_ai_ops_reset_at: today,
      })
      .eq('clerk_user_id', clerkUserId);
  } catch {
    // Non-fatal if column update encounters transient telemetry error
  }

  return {
    ...status,
    dailyAiOpsUsed: nextDailyCount,
    remainingDailyAiOps: Math.max(0, status.dailyAiOpsLimit - nextDailyCount),
  };
}
