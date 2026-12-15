import type { APIRoute } from 'astro';
import { buildApiErrorResponse } from '../../../lib/ai-errors';
import { getServerEnv } from '../../../lib/env';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../lib/exporters/docx-generator';
import { generateAtsPdf } from '../../../lib/exporters/pdf-generator';
import {
  enrichProfileWithCandidateAdditions,
  generateTailoredCV,
} from '../../../lib/openrouter';
import {
  findGuestTrialByTokenHash,
  getGuestClientIp,
  hashGuestToken,
  MAX_GUEST_REFINEMENTS,
  parseGuestCookieFromHeader,
  toGuestTrialClientPayload,
  updateGuestTrialRefined,
} from '../../../lib/guest-trial';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { buildGuestTailoredR2Key, putGuestObject } from '../../../lib/r2';
import type { SkillClaimItem } from '../../../types/cv';

export const POST: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  try {
    const env = await getServerEnv();
    const clientIp = getGuestClientIp(context.request);

    if (env.GUEST_TRIAL_RATE_LIMITER && clientIp) {
      const { success } = await env.GUEST_TRIAL_RATE_LIMITER.limit({
        key: `guest-trial-refine:${clientIp}`,
      });
      if (!success) {
        const msg =
          locale === 'en'
            ? 'Too many requests. Please wait a minute and try again.'
            : 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.';
        return new Response(JSON.stringify({ error: msg }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '60',
          },
        });
      }
    }

    const parsedCookie = parseGuestCookieFromHeader(context.request.headers.get('cookie'));
    if (!parsedCookie) {
      return new Response(JSON.stringify({ error: t.authRequired }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const tokenHash = await hashGuestToken(parsedCookie.rawToken);
    const existing = await findGuestTrialByTokenHash(tokenHash);
    if (
      !existing ||
      existing.id !== parsedCookie.trialId ||
      existing.status !== 'completed' ||
      !existing.tailored_data ||
      !existing.profile_data ||
      !existing.job_description
    ) {
      return new Response(JSON.stringify({ error: t.notFound }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const currentRefinements = Math.max(0, Number(existing.refinement_count ?? 0));
    if (currentRefinements >= MAX_GUEST_REFINEMENTS) {
      return new Response(
        JSON.stringify({
          code: 'GUEST_REFINE_LIMIT_REACHED',
          error: t.guestRefineLimitReached,
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const body = (await context.request.json()) as {
      claimedSkills?: string[];
      skillClaims?: SkillClaimItem[];
      additionalContext?: string;
      onePage?: boolean;
    };

    const rawSkillClaims: SkillClaimItem[] = Array.isArray(body?.skillClaims)
      ? body.skillClaims
          .filter(
            (c) =>
              c &&
              typeof c.skill === 'string' &&
              c.skill.trim().length > 0 &&
              (c.level === 'proficient' || c.level === 'learning')
          )
          .map((c) => ({ skill: c.skill.trim(), level: c.level }))
      : [];

    const legacyClaimedSkills = Array.isArray(body?.claimedSkills)
      ? body.claimedSkills.map((s) => String(s).trim()).filter(Boolean)
      : [];

    const proficientSkills = Array.from(
      new Set([
        ...legacyClaimedSkills,
        ...rawSkillClaims.filter((c) => c.level === 'proficient').map((c) => c.skill),
      ])
    );

    const normalizedClaims: SkillClaimItem[] = [
      ...proficientSkills.map((skill) => ({ skill, level: 'proficient' as const })),
      ...rawSkillClaims
        .filter((c) => c.level === 'learning' && !proficientSkills.includes(c.skill))
        .map((c) => ({ skill: c.skill, level: 'learning' as const })),
    ];

    const additionalContext = body?.additionalContext?.trim() || '';
    const onePage =
      typeof body?.onePage === 'boolean'
        ? body.onePage
        : Boolean(existing.tailored_data?.onePage);

    if (normalizedClaims.length === 0 && additionalContext.length === 0) {
      return new Response(JSON.stringify({ error: t.missingRefinementInput }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const enrichedProfile = await enrichProfileWithCandidateAdditions(existing.profile_data, {
      claimedSkills: proficientSkills,
      skillClaims: normalizedClaims,
      additionalContext,
    });

    const reTailoredData = await generateTailoredCV(enrichedProfile, {
      jobTitle: existing.job_title || existing.tailored_data.targetJobTitle,
      companyName: existing.company_name || undefined,
      jobUrl: existing.job_url || undefined,
      jobDescription: existing.job_description,
      onePage,
      cachedSnapshot: existing.tailored_data.jobAnalysisSnapshot || null,
      skillClaims: normalizedClaims,
      candidateAdditions: {
        claimedSkills: proficientSkills,
        additionalContext,
      },
    });

    const pdfKey = existing.pdf_r2_key || buildGuestTailoredR2Key(existing.id, 'pdf');
    const docxKey = existing.docx_r2_key || buildGuestTailoredR2Key(existing.id, 'docx');

    const [pdfBytes, docxBytes] = await Promise.all([
      generateAtsPdf(reTailoredData),
      Promise.resolve(generateAtsDocx(reTailoredData)),
    ]);

    await Promise.all([
      putGuestObject(existing.id, pdfKey, pdfBytes, 'application/pdf'),
      putGuestObject(existing.id, docxKey, docxBytes, DOCX_MIMETYPE),
    ]);

    const updated = await updateGuestTrialRefined({
      id: existing.id,
      profileData: enrichedProfile,
      tailoredData: reTailoredData,
      pdfR2Key: pdfKey,
      docxR2Key: docxKey,
      nextRefinementCount: currentRefinements + 1,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        trial: toGuestTrialClientPayload(updated),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  } catch (err) {
    console.error('[api/guest-trial/refine POST] Error:', err);
    return buildApiErrorResponse(err, locale);
  }
};
