import type { APIRoute } from 'astro';
import { generateAtsPdf } from '../../../../lib/exporters/pdf-generator';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../../lib/exporters/docx-generator';
import { resolveApiUserId } from '../../../../lib/extension-auth';
import {
  buildCvDownloadFilename,
  buildTailoredR2Key,
  getUserObject,
  putUserObject,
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
