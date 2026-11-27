import type { APIRoute } from 'astro';
import { clerkClient } from '@clerk/astro/server';
import { getMessages, normalizeLocaleTag, resolveRequestLocale } from '../../lib/i18n';
import { upsertProWaitlistEntry } from '../../lib/supabase';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ALLOWED_SOURCES = new Set(['landing', 'quota_limit', 'dashboard']);

export function isValidWaitlistEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 254 && EMAIL_PATTERN.test(trimmed);
}

export const POST: APIRoute = async (context) => {
  const { locale: reqLocale } = resolveRequestLocale(context.request);
  const t = getMessages(reqLocale).api;

  try {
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
    };

    const { userId } = context.locals.auth();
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
