import type { APIRoute } from 'astro';
import {
  enrichProfileWithCandidateAdditions,
  generateTailoredCV,
} from '../../../../lib/gemini';
import { generateAtsPdf } from '../../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../../lib/exporters/docx-generator';
import { getMessages, resolveRequestLocale } from '../../../../lib/i18n';
import { buildTailoredR2Key, putUserObject } from '../../../../lib/r2';
import { assertAndConsumeAiOp, QuotaExceededError } from '../../../../lib/quota';
import {
  getOrCreateProfile,
  getTailoredCvById,
  updateTailoredCvData,
  upsertMasterProfile,
} from '../../../../lib/supabase';
import type { SkillClaimItem } from '../../../../types/cv';

export const POST: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const { userId } = context.locals.auth();
  const id = context.params.id;
  if (!userId || !id) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const existing = await getTailoredCvById(userId, id);
    if (!existing) {
      return new Response(JSON.stringify({ error: t.notFound }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = (await context.request.json()) as {
      claimedSkills?: string[];
      skillClaims?: SkillClaimItem[];
      additionalContext?: string;
      saveToProfile?: boolean;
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
    const saveToProfile = body?.saveToProfile !== false;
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

    await assertAndConsumeAiOp(userId, 'refine');

    const profileRow = await getOrCreateProfile(userId);
    const enrichedProfile = await enrichProfileWithCandidateAdditions(profileRow.profile_data, {
      claimedSkills: proficientSkills,
      skillClaims: normalizedClaims,
      additionalContext,
    });

    if (saveToProfile) {
      await upsertMasterProfile(userId, enrichedProfile);
    }

    const reTailoredData = await generateTailoredCV(enrichedProfile, {
      jobTitle: existing.job_title,
      companyName: existing.company_name || undefined,
      jobUrl: existing.job_url || undefined,
      jobDescription: existing.job_description,
      onePage,
      cachedSnapshot: existing.tailored_data?.jobAnalysisSnapshot || null,
      skillClaims: normalizedClaims,
      candidateAdditions: {
        claimedSkills: proficientSkills,
        additionalContext,
      },
    });

    const pdfKey = existing.pdf_r2_key || buildTailoredR2Key(userId, id, 'pdf');
    const docxKey = existing.docx_r2_key || buildTailoredR2Key(userId, id, 'docx');

    const [pdfBytes, docxBytes] = await Promise.all([
      generateAtsPdf(reTailoredData),
      Promise.resolve(generateAtsDocx(reTailoredData)),
    ]);

    await Promise.all([
      putUserObject(userId, pdfKey, pdfBytes, 'application/pdf'),
      putUserObject(userId, docxKey, docxBytes, DOCX_MIMETYPE),
    ]);

    const updated = await updateTailoredCvData(userId, id, reTailoredData, {
      pdfR2Key: pdfKey,
      docxR2Key: docxKey,
    });

    return new Response(
      JSON.stringify({
        record: updated,
        profileUpdated: saveToProfile,
      }),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      return new Response(
        JSON.stringify({ error: t.dailyAiLimitReached, code: err.code }),
        {
          status: err.status,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
    const message = err instanceof Error ? err.message : t.refineFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
