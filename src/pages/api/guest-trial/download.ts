import type { APIRoute } from 'astro';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../lib/exporters/docx-generator';
import { generateAtsPdf } from '../../../lib/exporters/pdf-generator';
import {
  findGuestTrialByTokenHash,
  hashGuestToken,
  parseGuestCookieFromHeader,
} from '../../../lib/guest-trial';
import {
  buildGuestTailoredR2Key,
  getGuestObject,
  putGuestObject,
  sanitizeFilename,
} from '../../../lib/r2';

export const GET: APIRoute = async (context) => {
  const parsedCookie = parseGuestCookieFromHeader(context.request.headers.get('cookie'));
  if (!parsedCookie) {
    return new Response('Unauthorized', { status: 401 });
  }

  const tokenHash = await hashGuestToken(parsedCookie.rawToken);
  const record = await findGuestTrialByTokenHash(tokenHash);
  if (!record || record.id !== parsedCookie.trialId || record.status !== 'completed' || !record.tailored_data) {
    return new Response('Not found', { status: 404 });
  }

  const formatParam = context.url.searchParams.get('format')?.toLowerCase();
  const format: 'pdf' | 'docx' = formatParam === 'docx' ? 'docx' : 'pdf';
  const r2Key =
    (format === 'pdf' ? record.pdf_r2_key : record.docx_r2_key) ||
    buildGuestTailoredR2Key(record.id, format);
  const mimeType = format === 'pdf' ? 'application/pdf' : DOCX_MIMETYPE;

  let stored = await getGuestObject(record.id, r2Key);
  if (!stored) {
    const bytes =
      format === 'pdf'
        ? await generateAtsPdf(record.tailored_data)
        : generateAtsDocx(record.tailored_data);
    await putGuestObject(record.id, r2Key, bytes, mimeType);
    stored = { body: bytes, contentType: mimeType };
  }

  const isEs = Boolean(record.language?.toLowerCase().startsWith('es'));
  const rawFullName = record.tailored_data.contact?.fullName?.trim() || '';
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
