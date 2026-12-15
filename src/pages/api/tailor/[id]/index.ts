import type { APIRoute } from 'astro';
import { calculateDeterministicAtsBreakdown } from '../../../../lib/ats-matcher';
import {
  CV_TEMPLATES,
  normalizeAccentHex,
  resolveCvTemplateId,
} from '../../../../lib/cv-templates';
import { generateAtsPdf } from '../../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../../lib/exporters/docx-generator';
import { getMessages, resolveRequestLocale } from '../../../../lib/i18n';
import { isProPlanTier } from '../../../../lib/quota';
import {
  buildTailoredR2Key,
  deleteUserObject,
  putUserObject,
} from '../../../../lib/r2';
import {
  deleteTailoredCvRecord,
  getOrCreateProfile,
  getTailoredCvById,
  updateTailoredCvData,
  updateTailoredCvMetadata,
} from '../../../../lib/supabase';
import type { TailoredCV } from '../../../../types/cv';

export const GET: APIRoute = async (context) => {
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

  const record = await getTailoredCvById(userId, id);
  if (!record) {
    return new Response(JSON.stringify({ error: t.notFound }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ record }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const PUT: APIRoute = async (context) => {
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

    const body = (await context.request.json()) as { tailoredData?: TailoredCV };
    if (!body?.tailoredData) {
      return new Response(JSON.stringify({ error: t.missingTailoredData }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const profileRow = await getOrCreateProfile(userId);
    const isPro = isProPlanTier(profileRow.plan_tier);
    const sanitizedTemplate = isPro ? resolveCvTemplateId(body.tailoredData.template) : 'classic';
    const sanitizedAccent =
      isPro && CV_TEMPLATES[sanitizedTemplate].supportsAccentColor
        ? normalizeAccentHex(body.tailoredData.accentColor)
        : undefined;

    let nextTailoredData: TailoredCV = {
      ...body.tailoredData,
      template: sanitizedTemplate,
      accentColor: sanitizedAccent,
    };
    const snapshot =
      nextTailoredData.jobAnalysisSnapshot || existing.tailored_data?.jobAnalysisSnapshot;
    if (snapshot?.keywords?.length) {
      const recomputed = calculateDeterministicAtsBreakdown({
        keywords: snapshot.keywords,
        masterProfile: profileRow.profile_data,
        tailoredCv: nextTailoredData,
      });
      nextTailoredData = {
        ...nextTailoredData,
        jobAnalysisSnapshot: snapshot,
        atsBreakdown: recomputed,
        atsMatchScore: recomputed.score,
        matchedKeywords: [...recomputed.requiredMatched, ...recomputed.preferredMatched],
        missingKeywords: [...recomputed.requiredMissing, ...recomputed.preferredMissing],
      };
    }

    const pdfKey = existing.pdf_r2_key || buildTailoredR2Key(userId, id, 'pdf');
    const docxKey = existing.docx_r2_key || buildTailoredR2Key(userId, id, 'docx');

    const [pdfBytes, docxBytes] = await Promise.all([
      generateAtsPdf(nextTailoredData),
      Promise.resolve(generateAtsDocx(nextTailoredData)),
    ]);

    await Promise.all([
      putUserObject(userId, pdfKey, pdfBytes, 'application/pdf'),
      putUserObject(userId, docxKey, docxBytes, DOCX_MIMETYPE),
    ]);

    const updated = await updateTailoredCvData(userId, id, nextTailoredData, {
      pdfR2Key: pdfKey,
      docxR2Key: docxKey,
    });

    return new Response(JSON.stringify({ record: updated }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.saveEditsFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const PATCH: APIRoute = async (context) => {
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
      jobTitle?: string;
      companyName?: string;
      jobUrl?: string;
    };

    const jobTitle = typeof body?.jobTitle === 'string' ? body.jobTitle.trim() : '';
    if (jobTitle.length < 2) {
      return new Response(JSON.stringify({ error: t.missingJobTitle }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const rawUrl = typeof body?.jobUrl === 'string' ? body.jobUrl.trim() : '';
    if (rawUrl && !/^https?:\/\//i.test(rawUrl)) {
      return new Response(JSON.stringify({ error: t.urlProtocolError }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const updated = await updateTailoredCvMetadata(userId, id, {
      jobTitle,
      companyName: typeof body?.companyName === 'string' ? body.companyName.trim() : '',
      jobUrl: rawUrl,
      existingTailoredData: existing.tailored_data,
    });

    return new Response(JSON.stringify({ record: updated }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.saveEditsFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const DELETE: APIRoute = async (context) => {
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

    await Promise.all([
      deleteUserObject(userId, existing.pdf_r2_key),
      deleteUserObject(userId, existing.docx_r2_key),
      deleteUserObject(userId, existing.odt_r2_key),
      deleteTailoredCvRecord(userId, id),
    ]);

    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.deleteFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
