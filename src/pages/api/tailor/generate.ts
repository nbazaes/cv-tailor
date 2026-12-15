import type { APIRoute } from 'astro';
import { buildApiErrorResponse } from '../../../lib/ai-errors';
import { computeJobHash } from '../../../lib/ats-matcher';
import { resolveApiUserId } from '../../../lib/extension-auth';
import { generateTailoredCV } from '../../../lib/openrouter';
import { generateAtsPdf } from '../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../lib/exporters/docx-generator';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { buildTailoredR2Key, putUserObject } from '../../../lib/r2';
import { assertAndConsumeAiOp, isProPlanTier, QuotaExceededError } from '../../../lib/quota';
import { linkTailoredCvToJobApplication } from '../../../lib/jobs/repository';
import {
  findReusableJobSnapshot,
  getOrCreateProfile,
  insertTailoredCv,
} from '../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const userId = resolveApiUserId(context);
  if (!userId) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await context.request.json()) as {
      jobTitle?: string;
      companyName?: string;
      jobUrl?: string;
      jobDescription?: string;
      onePage?: boolean;
      jobListingId?: string;
      scraperHints?: {
        location?: string;
        isExpired?: boolean;
        applyUrl?: string;
      };
    };

    const jobDescription = body?.jobDescription?.trim() || '';
    if (jobDescription.length < 40) {
      return new Response(JSON.stringify({ error: t.minJobDescription }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const jobHash = await computeJobHash(jobDescription);
    const [profileRow, existingSnapshot] = await Promise.all([
      getOrCreateProfile(userId),
      findReusableJobSnapshot(userId, {
        jobHash,
        jobUrl: body.jobUrl?.trim(),
        jobDescriptionLength: jobDescription.length,
      }),
    ]);
    if (!profileRow.is_complete) {
      return new Response(JSON.stringify({ error: t.completeProfileFirst }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await assertAndConsumeAiOp(userId, 'generate');

    const tailoredData = await generateTailoredCV(profileRow.profile_data, {
      jobTitle: body.jobTitle?.trim(),
      companyName: body.companyName?.trim(),
      jobUrl: body.jobUrl?.trim(),
      jobDescription,
      onePage: Boolean(body.onePage),
      scraperHints: body.scraperHints,
      cachedSnapshot: existingSnapshot,
    });

    const tailoredId = crypto.randomUUID();
    const pdfKey = buildTailoredR2Key(userId, tailoredId, 'pdf');
    const docxKey = buildTailoredR2Key(userId, tailoredId, 'docx');

    const [pdfBytes, docxBytes] = await Promise.all([
      generateAtsPdf(tailoredData),
      Promise.resolve(generateAtsDocx(tailoredData)),
    ]);

    await Promise.all([
      putUserObject(userId, pdfKey, pdfBytes, 'application/pdf'),
      putUserObject(userId, docxKey, docxBytes, DOCX_MIMETYPE),
    ]);

    const record = await insertTailoredCv({
      id: tailoredId,
      clerkUserId: userId,
      jobTitle: tailoredData.targetJobTitle || body.jobTitle || t.tailoredRoleFallback,
      companyName: tailoredData.targetCompany || body.companyName,
      jobUrl: body.jobUrl,
      jobDescription,
      tailoredData,
      pdfR2Key: pdfKey,
      docxR2Key: docxKey,
    });

    if (body.jobListingId && isProPlanTier(profileRow.plan_tier)) {
      try {
        await linkTailoredCvToJobApplication(userId, body.jobListingId.trim(), record.id);
      } catch (linkErr) {
        console.warn('[api/tailor/generate] Non-fatal job application link error:', linkErr);
      }
    }

    return new Response(JSON.stringify({ id: record.id, record }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof QuotaExceededError) {
      const quotaMsg =
        err.code === 'FREE_CV_LIMIT_REACHED'
          ? t.freeCvLimitReached(err.limit)
          : t.dailyAiLimitReached;
      return new Response(JSON.stringify({ error: quotaMsg, code: err.code }), {
        status: err.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    console.error('[api/tailor/generate] Error:', err);
    return buildApiErrorResponse(err, locale);
  }
};
