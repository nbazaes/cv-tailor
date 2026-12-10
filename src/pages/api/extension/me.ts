import type { APIRoute } from 'astro';
import { getServerEnv } from '../../../lib/env';
import { resolveApiUserId } from '../../../lib/extension-auth';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { getUserQuotaStatus } from '../../../lib/quota';
import { getOrCreateProfile } from '../../../lib/supabase';

export const GET: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const userId = resolveApiUserId(context);
  if (!userId) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const [env, profileRow, quota] = await Promise.all([
      getServerEnv(),
      getOrCreateProfile(userId),
      getUserQuotaStatus(userId),
    ]);

    const fullName =
      profileRow.profile_data?.contact?.fullName?.trim() ||
      profileRow.full_name?.trim() ||
      '';
    const email =
      profileRow.profile_data?.contact?.email?.trim() ||
      profileRow.email?.trim() ||
      '';

    return new Response(
      JSON.stringify({
        user: {
          fullName,
          email,
        },
        profileComplete: Boolean(profileRow.is_complete),
        quota,
        siteUrl: (env.PUBLIC_SITE_URL || context.url.origin).replace(/\/+$/, ''),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : t.loadProfileFailed;
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
