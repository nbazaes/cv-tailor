import { describe, expect, it } from 'vitest';
import {
  evaluateQuotaSnapshot,
  FREE_DAILY_AI_OPS_LIMIT,
  FREE_TAILORED_CV_LIMIT,
  isQuotaEnforcementEnabled,
  PRO_DAILY_AI_OPS_LIMIT,
  QuotaExceededError,
} from '../src/lib/quota';
import { isValidWaitlistEmail } from '../src/pages/api/waitlist-pro';

describe('Quota & anti-abuse evaluation (Sastre laboral Beta)', () => {
  it('disables quota restrictions by default unless ENFORCE_QUOTAS=true', () => {
    expect(isQuotaEnforcementEnabled()).toBe(false);
    expect(isQuotaEnforcementEnabled('false')).toBe(false);
    expect(isQuotaEnforcementEnabled('true')).toBe(true);

    const unrestricted = evaluateQuotaSnapshot({
      planTier: 'free',
      usedTailoredCvs: 25,
      dailyAiOpsCount: 99,
      dailyAiOpsResetAt: '2026-11-26',
      todayIsoDate: '2026-11-26',
      enforceQuotas: false,
    });

    expect(unrestricted.maxTailoredCvs).toBeNull();
    expect(unrestricted.canGenerateNewCv).toBe(true);
    expect(unrestricted.remainingDailyAiOps).toBeGreaterThan(0);
  });

  it('allows free users under the 5 CV limit and tracks remaining daily AI ops', () => {
    const status = evaluateQuotaSnapshot({
      planTier: 'free',
      usedTailoredCvs: 2,
      dailyAiOpsCount: 4,
      dailyAiOpsResetAt: '2026-11-26',
      todayIsoDate: '2026-11-26',
    });

    expect(status.planTier).toBe('free');
    expect(status.usedTailoredCvs).toBe(2);
    expect(status.maxTailoredCvs).toBe(FREE_TAILORED_CV_LIMIT);
    expect(status.canGenerateNewCv).toBe(true);
    expect(status.dailyAiOpsUsed).toBe(4);
    expect(status.remainingDailyAiOps).toBe(FREE_DAILY_AI_OPS_LIMIT - 4);
  });

  it('blocks new CV generation once a free user reaches 5/5 tailored CVs', () => {
    const atLimit = evaluateQuotaSnapshot({
      planTier: 'free',
      usedTailoredCvs: 5,
      dailyAiOpsCount: 5,
      dailyAiOpsResetAt: '2026-11-26',
      todayIsoDate: '2026-11-26',
    });

    expect(atLimit.canGenerateNewCv).toBe(false);
    expect(atLimit.remainingDailyAiOps).toBe(10);
  });

  it('honors per-account tailored_quota_override when present on free accounts', () => {
    const overridden = evaluateQuotaSnapshot({
      planTier: 'free',
      tailoredQuotaOverride: 10,
      usedTailoredCvs: 5,
      dailyAiOpsCount: 3,
      dailyAiOpsResetAt: '2026-11-26',
      todayIsoDate: '2026-11-26',
    });

    expect(overridden.maxTailoredCvs).toBe(10);
    expect(overridden.canGenerateNewCv).toBe(true);
  });

  it('resets daily_ai_ops_count automatically when daily_ai_ops_reset_at is from a previous UTC day', () => {
    const nextDay = evaluateQuotaSnapshot({
      planTier: 'free',
      usedTailoredCvs: 3,
      dailyAiOpsCount: FREE_DAILY_AI_OPS_LIMIT,
      dailyAiOpsResetAt: '2026-11-25',
      todayIsoDate: '2026-11-26',
    });

    expect(nextDay.dailyAiOpsUsed).toBe(0);
    expect(nextDay.remainingDailyAiOps).toBe(FREE_DAILY_AI_OPS_LIMIT);
    expect(nextDay.canGenerateNewCv).toBe(true);
  });

  it('unlocks CV cap on pro tier while keeping a high daily safety ceiling', () => {
    const pro = evaluateQuotaSnapshot({
      planTier: 'pro',
      usedTailoredCvs: 42,
      dailyAiOpsCount: 12,
      dailyAiOpsResetAt: '2026-11-26',
      todayIsoDate: '2026-11-26',
    });

    expect(pro.planTier).toBe('pro');
    expect(pro.maxTailoredCvs).toBeNull();
    expect(pro.canGenerateNewCv).toBe(true);
    expect(pro.dailyAiOpsLimit).toBe(PRO_DAILY_AI_OPS_LIMIT);
    expect(pro.remainingDailyAiOps).toBe(PRO_DAILY_AI_OPS_LIMIT - 12);
  });

  it('maps QuotaExceededError codes to HTTP 402 and 429', () => {
    const cvErr = new QuotaExceededError('FREE_CV_LIMIT_REACHED', 5);
    const dailyErr = new QuotaExceededError('DAILY_AI_LIMIT_REACHED', 15);

    expect(cvErr.status).toBe(402);
    expect(dailyErr.status).toBe(429);
  });

  it('validates Pro waitlist emails strictly', () => {
    expect(isValidWaitlistEmail('candidata@bazaes.cl')).toBe(true);
    expect(isValidWaitlistEmail('  user+beta@example.org  ')).toBe(true);
    expect(isValidWaitlistEmail('')).toBe(false);
    expect(isValidWaitlistEmail('not-an-email')).toBe(false);
    expect(isValidWaitlistEmail('bad@domain')).toBe(false);
  });
});
