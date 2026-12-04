import type { APIRoute } from 'astro';
import { clerkClient } from '@clerk/astro/server';
import { getServerEnv } from '../../lib/env';
import { getMessages, normalizeLocaleTag, resolveRequestLocale } from '../../lib/i18n';
import { upsertProWaitlistEntry } from '../../lib/supabase';
import { verifyTurnstileToken } from '../../lib/turnstile';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_SOURCES = new Set(['landing', 'quota_limit', 'dashboard']);

export function isValidWaitlistEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 254 && EMAIL_PATTERN.test(trimmed);
}

function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return xff || 'unknown';
}

export const POST: APIRoute = async (context) => {
  const { locale: reqLocale } = resolveRequestLocale(context.request);
  const t = getMessages(reqLocale).api;

  try {
    const env = await getServerEnv();
    const clientIp = getClientIp(context.request);
    if (env.WAITLIST_RATE_LIMITER) {
      const { success } = await env.WAITLIST_RATE_LIMITER.limit({
        key: `waitlist:${clientIp}`,
      });
      if (!success) {
        const message =
          reqLocale === 'en'
            ? 'Too many requests. Please wait a minute and try again.'
            : 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.';
        return new Response(JSON.stringify({ error: message }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '60',
          },
        });
      }
    }

    const rawBody = await context.request.text();
    if (rawBody.length > 4096) {
      return new Response(JSON.stringify({ error: t.invalidWaitlistEmail }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const body = (rawBody ? JSON.parse(rawBody) : {}) as {
      email?: string;
      locale?: string;
      source?: string;
      turnstileToken?: string;
      'cf-turnstile-response'?: string;
    };

    const { userId } = context.locals.auth();
    if (!userId) {
      const turnstileToken = String(
        body['cf-turnstile-response'] || body.turnstileToken || ''
      ).trim();
      const turnstileResult = await verifyTurnstileToken({
        token: turnstileToken,
        expectedAction: 'waitlist-pro',
        clientIp,
        env,
      });
      if (!turnstileResult.ok) {
        const message =
          reqLocale === 'en'
            ? 'Security verification failed. Please complete the check and try again.'
            : 'No pudimos validar la verificación de seguridad. Complétala e inténtalo de nuevo.';
        return new Response(JSON.stringify({ code: 'TURNSTILE_FAILED', error: message }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
    let email = (body.email || '').trim().toLowerCase();

    if (!email && userId) {
      try {
        const user = await clerkClient(context).users.getUser(userId);
        email = (user.primaryEmailAddress?.emailAddress || '').trim().toLowerCase();
      } catch {
        // Ignore Clerk lookup failure and validate email below
      }
    }

    if (!isValidWaitlistEmail(email)) {
      return new Response(JSON.stringify({ error: t.invalidWaitlistEmail }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const entryLocale = normalizeLocaleTag(body.locale) ?? reqLocale;
    const source = body.source && ALLOWED_SOURCES.has(body.source) ? body.source : 'landing';

    await upsertProWaitlistEntry({
      email,
      clerkUserId: userId || null,
      locale: entryLocale,
      source,
    });

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: t.waitlistSaveFailed }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
