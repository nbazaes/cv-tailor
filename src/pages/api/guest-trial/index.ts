import type { APIRoute } from 'astro';
import { buildApiErrorResponse } from '../../../lib/ai-errors';
import { parseUploadedCvBytes } from '../../../lib/cv-parser';
import { getServerEnv } from '../../../lib/env';
import { DOCX_MIMETYPE, generateAtsDocx } from '../../../lib/exporters/docx-generator';
import { generateAtsPdf } from '../../../lib/exporters/pdf-generator';
import {
  analyzeJobPosting,
  extractAndMergeProfile,
  generateTailoredCV,
} from '../../../lib/openrouter';
import {
  buildGuestTrialSetCookieHeader,
  completeGuestTrial,
  deleteGuestTrial,
  findGuestTrialByTokenHash,
  formatGuestCookieValue,
  generateGuestSecretHex,
  getGuestClientIp,
  GuestTrialLimitError,
  hasGuestTrialByIpHash,
  hashGuestIp,
  hashGuestToken,
  parseGuestCookieFromHeader,
  reserveGuestTrial,
  resolveGuestTrialState,
  toGuestTrialClientPayload,
} from '../../../lib/guest-trial';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { extractJobFromUrl } from '../../../lib/job-scraper';
import { buildGuestTailoredR2Key, putGuestObject } from '../../../lib/r2';
import { verifyTurnstileToken } from '../../../lib/turnstile';
import { createEmptyMasterProfile } from '../../../types/cv';

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export const GET: APIRoute = async (context) => {
  try {
    const state = await resolveGuestTrialState(context.request);
    return new Response(JSON.stringify(state), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('[api/guest-trial GET] Error:', err);
    return new Response(JSON.stringify({ used: false, trial: null }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  }
};

export const POST: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  try {
    const env = await getServerEnv();
    const clientIp = getGuestClientIp(context.request);

    if (env.GUEST_TRIAL_RATE_LIMITER && clientIp) {
      const { success } = await env.GUEST_TRIAL_RATE_LIMITER.limit({
        key: `guest-trial:${clientIp}`,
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

    // 1. Check if this browser or IP has already used its single free guest trial
    const existingCookie = parseGuestCookieFromHeader(context.request.headers.get('cookie'));
    if (existingCookie) {
      const existingTokenHash = await hashGuestToken(existingCookie.rawToken);
      const existingRecord = await findGuestTrialByTokenHash(existingTokenHash);
      if (existingRecord) {
        return new Response(
          JSON.stringify({
            code: 'GUEST_TRIAL_USED',
            error: t.guestTrialUsed,
            trial: toGuestTrialClientPayload(existingRecord),
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
    }

    const ipHash = await hashGuestIp(clientIp);
    if (ipHash && (await hasGuestTrialByIpHash(ipHash))) {
      return new Response(
        JSON.stringify({
          code: 'GUEST_TRIAL_USED',
          error: t.guestTrialUsed,
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    // 2. Validate form inputs & Turnstile BEFORE reserving the 1-time trial
    const formData = await context.request.formData();
    const turnstileToken = String(formData.get('cf-turnstile-response') || '').trim();
    const turnstileResult = await verifyTurnstileToken({
      token: turnstileToken,
      expectedAction: 'guest-trial',
      clientIp,
      env,
    });
    if (!turnstileResult.ok) {
      const msg =
        locale === 'en'
          ? 'Security verification failed. Please complete the check and try again.'
          : 'No pudimos validar la verificación de seguridad. Complétala e inténtalo de nuevo.';
      return new Response(JSON.stringify({ code: 'TURNSTILE_FAILED', error: msg }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const file = formData.get('file');
    const rawJobUrl = String(formData.get('jobUrl') || '').trim();
    const rawJobDescription = String(formData.get('jobDescription') || '').trim();
    const onePageRaw = String(formData.get('onePage') || '').toLowerCase();
    const onePage = onePageRaw === 'true' || onePageRaw === '1' || onePageRaw === 'on';

    if (!(file instanceof File) || file.size === 0) {
      return new Response(JSON.stringify({ error: t.attachCvFile }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return new Response(JSON.stringify({ error: t.fileTooLarge }), {
        status: 413,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!rawJobUrl && rawJobDescription.length < 40) {
      return new Response(JSON.stringify({ error: t.guestNeedJobLinkOrText }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsedCv = parseUploadedCvBytes(bytes, file.name, file.type);

    let jobDescription = rawJobDescription;
    let jobTitle: string | undefined;
    let companyName: string | undefined;
    let scraperHints: { location?: string; isExpired?: boolean; applyUrl?: string } | undefined;

    if (jobDescription.length < 40 && rawJobUrl) {
      const scraped = await extractJobFromUrl(rawJobUrl, fetch, locale);
      if (!scraped.ok || !scraped.description || scraped.description.trim().length < 40) {
        return new Response(
          JSON.stringify({
            code: 'JOB_URL_FALLBACK',
            fallbackToPaste: true,
            error: scraped.message || t.guestUrlFallback,
          }),
          {
            status: 422,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      jobDescription = scraped.description.trim();
      jobTitle = scraped.title?.trim() || undefined;
      companyName = scraped.company?.trim() || undefined;
      scraperHints = {
        location: scraped.location,
        isExpired: scraped.isExpired,
        applyUrl: scraped.originalJobUrl,
      };
    }

    // 3. Atomically reserve the 1-time trial row in Supabase
    const trialId = crypto.randomUUID();
    const secret = generateGuestSecretHex();
    const rawToken = formatGuestCookieValue(trialId, secret);
    const tokenHash = await hashGuestToken(rawToken);

    await reserveGuestTrial({
      id: trialId,
      tokenHash,
      ipHash,
    });

    // 4. Run AI extraction + job analysis in parallel, then tailoring + PDF/DOCX + R2/DB in parallel
    try {
      const [extractedProfile, jobSnapshot] = await Promise.all([
        extractAndMergeProfile(parsedCv, createEmptyMasterProfile()),
        analyzeJobPosting({
          jobTitle,
          companyName,
          jobDescription,
          scraperHints,
        }),
      ]);
      const tailoredData = await generateTailoredCV(extractedProfile, {
        jobTitle,
        companyName,
        jobUrl: rawJobUrl || undefined,
        jobDescription,
        onePage,
        scraperHints,
        cachedSnapshot: jobSnapshot,
      });

      const pdfKey = buildGuestTailoredR2Key(trialId, 'pdf');
      const docxKey = buildGuestTailoredR2Key(trialId, 'docx');

      const [pdfBytes, docxBytes] = await Promise.all([
        generateAtsPdf(tailoredData),
        Promise.resolve(generateAtsDocx(tailoredData)),
      ]);

      const [, , completed] = await Promise.all([
        putGuestObject(trialId, pdfKey, pdfBytes, 'application/pdf'),
        putGuestObject(trialId, docxKey, docxBytes, DOCX_MIMETYPE),
        completeGuestTrial({
          id: trialId,
          jobTitle: tailoredData.targetJobTitle || jobTitle || t.tailoredRoleFallback,
          companyName: tailoredData.targetCompany || companyName,
          jobUrl: rawJobUrl || undefined,
          jobDescription,
          profileData: extractedProfile,
          tailoredData,
          pdfR2Key: pdfKey,
          docxR2Key: docxKey,
        }),
      ]);

      const setCookieHeader = buildGuestTrialSetCookieHeader(trialId, secret, context.request.url);
      return new Response(
        JSON.stringify({
          ok: true,
          trial: toGuestTrialClientPayload(completed),
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Set-Cookie': setCookieHeader,
            'Cache-Control': 'private, no-store',
          },
        }
      );
    } catch (generationErr) {
      await deleteGuestTrial(trialId).catch(() => {});
      throw generationErr;
    }
  } catch (err) {
    if (err instanceof GuestTrialLimitError) {
      return new Response(
        JSON.stringify({
          code: 'GUEST_TRIAL_USED',
          error: t.guestTrialUsed,
        }),
        {
          status: err.status,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
    console.error('[api/guest-trial POST] Error:', err);
    return buildApiErrorResponse(err, locale);
  }
};
