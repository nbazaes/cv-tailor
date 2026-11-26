import type { APIRoute } from 'astro';
import { parseUploadedCvBytes } from '../../../lib/cv-parser';
import { extractAndMergeProfile } from '../../../lib/gemini';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { buildUploadR2Key, putUserObject } from '../../../lib/r2';
import {
  getOrCreateProfile,
  insertUploadedCv,
  upsertMasterProfile,
} from '../../../lib/supabase';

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
    const formData = await context.request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: t.attachCvFile }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsedCv = parseUploadedCvBytes(bytes, file.name, file.type);

    const existingRow = await getOrCreateProfile(userId);
    const fileId = crypto.randomUUID();
    const r2Key = buildUploadR2Key(userId, fileId, file.name);

    await putUserObject(
      userId,
      r2Key,
      bytes,
      file.type || 'application/octet-stream'
    );

    const mergedProfile = await extractAndMergeProfile(parsedCv, existingRow.profile_data);
    const savedProfile = await upsertMasterProfile(userId, mergedProfile);

    const uploadedCv = await insertUploadedCv({
      id: fileId,
      clerkUserId: userId,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: bytes.byteLength,
      r2Key,
      extractedSummary: mergedProfile.summary ? mergedProfile.summary.slice(0, 240) : undefined,
    });

    return new Response(
      JSON.stringify({
        profile: savedProfile.profile_data,
        isComplete: savedProfile.is_complete,
        uploadedCv,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : t.processCvFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
