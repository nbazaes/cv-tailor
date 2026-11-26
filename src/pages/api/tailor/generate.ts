import type { APIRoute } from 'astro';
import { generateTailoredCV } from '../../../lib/gemini';
import { generateAtsPdf } from '../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../lib/exporters/docx-generator';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { buildTailoredR2Key, putUserObject } from '../../../lib/r2';
import { getOrCreateProfile, insertTailoredCv } from '../../../lib/supabase';

export const POST: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const { userId } = context.locals.auth();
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

    const profileRow = await getOrCreateProfile(userId);
    if (!profileRow.is_complete) {
      return new Response(JSON.stringify({ error: t.completeProfileFirst }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const tailoredData = await generateTailoredCV(profileRow.profile_data, {
      jobTitle: body.jobTitle?.trim(),
      companyName: body.companyName?.trim(),
      jobUrl: body.jobUrl?.trim(),
      jobDescription,
      onePage: Boolean(body.onePage),
      scraperHints: body.scraperHints,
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

    return new Response(JSON.stringify({ id: record.id, record }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.generateFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
