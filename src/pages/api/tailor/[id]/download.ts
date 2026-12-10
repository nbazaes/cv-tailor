import type { APIRoute } from 'astro';
import { generateAtsPdf } from '../../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../../lib/exporters/docx-generator';
import { resolveApiUserId } from '../../../../lib/extension-auth';
import {
  buildTailoredR2Key,
  getUserObject,
  putUserObject,
  sanitizeFilename,
} from '../../../../lib/r2';
import { getTailoredCvById } from '../../../../lib/supabase';

export const GET: APIRoute = async (context) => {
  const userId = resolveApiUserId(context);
  const id = context.params.id;
  if (!userId || !id) {
    return new Response('Unauthorized', { status: 401 });
  }

  const formatParam = context.url.searchParams.get('format')?.toLowerCase();
  const format: 'pdf' | 'docx' = formatParam === 'docx' ? 'docx' : 'pdf';

  const record = await getTailoredCvById(userId, id);
  if (!record) {
    return new Response('Not found', { status: 404 });
  }

  const storedDocxKey =
    record.docx_r2_key ||
    (record.odt_r2_key?.endsWith('.docx') ? record.odt_r2_key : null);

  const r2Key =
    (format === 'pdf' ? record.pdf_r2_key : storedDocxKey) ||
    buildTailoredR2Key(userId, id, format);

  const mimeType = format === 'pdf' ? 'application/pdf' : DOCX_MIMETYPE;

  let stored = await getUserObject(userId, r2Key);
  if (!stored) {
    const bytes =
      format === 'pdf'
        ? await generateAtsPdf(record.tailored_data)
        : generateAtsDocx(record.tailored_data);
    await putUserObject(userId, r2Key, bytes, mimeType);
    stored = { body: bytes, contentType: mimeType };
  }

  const isEs = Boolean(record.language?.toLowerCase().startsWith('es'));
  const rawFullName = record.tailored_data?.contact?.fullName?.trim() || '';
  const candidatePart = rawFullName ? sanitizeFilename(rawFullName) : '';
  const suffix = isEs ? 'CV' : 'Resume';
  const downloadFilename = candidatePart
    ? `${candidatePart}_${suffix}.${format}`
    : `${suffix}.${format}`;

  return new Response(stored.body as BodyInit, {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${downloadFilename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
