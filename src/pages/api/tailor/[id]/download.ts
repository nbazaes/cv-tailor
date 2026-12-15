import type { APIRoute } from 'astro';
import {
  CV_TEMPLATES,
  normalizeAccentHex,
  resolveCvTemplateId,
} from '../../../../lib/cv-templates';
import { generateAtsPdf } from '../../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../../lib/exporters/docx-generator';
import { resolveApiUserId } from '../../../../lib/extension-auth';
import { isProPlanTier } from '../../../../lib/quota';
import {
  buildCvDownloadFilename,
  buildTailoredR2Key,
  getUserObject,
  putUserObject,
} from '../../../../lib/r2';
import { getOrCreateProfile, getTailoredCvById } from '../../../../lib/supabase';

export const GET: APIRoute = async (context) => {
  const userId = resolveApiUserId(context);
  const id = context.params.id;
  if (!userId || !id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const formatParam = context.url.searchParams.get('format')?.toLowerCase();
  const format: 'pdf' | 'docx' = formatParam === 'docx' ? 'docx' : 'pdf';

  const [record, profileRow] = await Promise.all([
    getTailoredCvById(userId, id),
    getOrCreateProfile(userId),
  ]);
  if (!record) {
    return new Response('Not found', { status: 404 });
  }

  const isPro = isProPlanTier(profileRow.plan_tier);
  const savedTemplate = resolveCvTemplateId(record.tailored_data?.template);
  const savedAccent = normalizeAccentHex(record.tailored_data?.accentColor);

  const queryTemplate = context.url.searchParams.get('template');
  const queryAccent = context.url.searchParams.get('accent');

  const effectiveTemplate = isPro
    ? resolveCvTemplateId(queryTemplate || savedTemplate)
    : 'classic';
  const effectiveAccent =
    isPro && CV_TEMPLATES[effectiveTemplate].supportsAccentColor
      ? normalizeAccentHex(queryAccent || savedAccent)
      : undefined;

  const needsOnTheFlyRender =
    effectiveTemplate !== savedTemplate || effectiveAccent !== savedAccent;

  const storedDocxKey =
    record.docx_r2_key ||
    (record.odt_r2_key?.endsWith('.docx') ? record.odt_r2_key : null);

  const r2Key =
    (format === 'pdf' ? record.pdf_r2_key : storedDocxKey) ||
    buildTailoredR2Key(userId, id, format);

  const mimeType = format === 'pdf' ? 'application/pdf' : DOCX_MIMETYPE;

  let stored: { body: Uint8Array | ArrayBuffer | ReadableStream; contentType: string } | null = null;
  if (needsOnTheFlyRender) {
    const styledCv = {
      ...record.tailored_data,
      template: effectiveTemplate,
      accentColor: effectiveAccent,
    };
    const bytes =
      format === 'pdf'
        ? await generateAtsPdf(styledCv)
        : generateAtsDocx(styledCv);
    stored = { body: bytes, contentType: mimeType };
  } else {
    stored = await getUserObject(userId, r2Key);
    if (!stored) {
      const styledCv = {
        ...record.tailored_data,
        template: effectiveTemplate,
        accentColor: effectiveAccent,
      };
      const bytes =
        format === 'pdf'
          ? await generateAtsPdf(styledCv)
          : generateAtsDocx(styledCv);
      await putUserObject(userId, r2Key, bytes, mimeType);
      stored = { body: bytes, contentType: mimeType };
    }
  }

  const downloadFilename = buildCvDownloadFilename({
    fullName: record.tailored_data?.contact?.fullName,
    companyName: record.company_name || record.tailored_data?.targetCompany,
    language: record.tailored_data?.language || record.language,
    format,
  });

  return new Response(stored.body as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${downloadFilename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
