import type { APIRoute } from 'astro';
import { clerkClient } from '@clerk/astro/server';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import {
  getOrCreateProfile,
  listUploadedCvs,
  upsertMasterProfile,
} from '../../../lib/supabase';
import type { MasterProfile } from '../../../types/cv';

export const GET: APIRoute = async (context) => {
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
    let defaultName = '';
    let defaultEmail = '';
    try {
      const user = await clerkClient(context).users.getUser(userId);
      defaultName = user.fullName || [user.firstName, user.lastName].filter(Boolean).join(' ');
      defaultEmail = user.primaryEmailAddress?.emailAddress || '';
    } catch {
      // Proceed even if Clerk user lookup is unavailable
    }

    const [profileRow, uploadedCvs] = await Promise.all([
      getOrCreateProfile(userId, { fullName: defaultName, email: defaultEmail }),
      listUploadedCvs(userId),
    ]);

    return new Response(
      JSON.stringify({
        profile: profileRow.profile_data,
        isComplete: profileRow.is_complete,
        uploadedCvs,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : t.loadProfileFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

export const PUT: APIRoute = async (context) => {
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
    const body = (await context.request.json()) as { profile?: MasterProfile };
    if (!body?.profile || typeof body.profile !== 'object') {
      return new Response(JSON.stringify({ error: t.missingProfile }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const saved = await upsertMasterProfile(userId, body.profile);
    return new Response(
      JSON.stringify({
        profile: saved.profile_data,
        isComplete: saved.is_complete,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : t.saveProfileFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
