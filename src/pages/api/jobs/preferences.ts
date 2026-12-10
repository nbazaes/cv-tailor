import type { APIRoute } from 'astro';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import {
  getOrCreateSearchPreferences,
  upsertSearchPreferences,
} from '../../../lib/jobs/repository';
import { assertProPlan, ProPlanRequiredError } from '../../../lib/quota';
import type { JobModality, QuickAnswers } from '../../../types/jobs';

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
    const profileRow = await assertProPlan(userId);
    const preferences = await getOrCreateSearchPreferences(userId, profileRow.profile_data);
    return new Response(JSON.stringify({ preferences }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof ProPlanRequiredError) {
      return new Response(
        JSON.stringify({
          error: locale === 'es' ? 'El buscador de trabajo es una función del Pase Pro.' : 'The job search hub is a Pro Pass feature.',
          code: err.code,
        }),
        { status: err.status, headers: { 'Content-Type': 'application/json' } }
      );
    }
    console.error('[api/jobs/preferences GET] Error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to load preferences.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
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
    await assertProPlan(userId);
    const body = (await context.request.json()) as {
      include_keywords?: string[];
      exclude_keywords?: string[];
      allowed_locations?: string[];
      allow_remote?: boolean;
      modalities?: JobModality[];
      max_age_days?: number;
      quick_answers?: QuickAnswers;
    };

    const preferences = await upsertSearchPreferences(userId, body || {});
    return new Response(JSON.stringify({ preferences }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof ProPlanRequiredError) {
      return new Response(
        JSON.stringify({
          error: locale === 'es' ? 'El buscador de trabajo es una función del Pase Pro.' : 'The job search hub is a Pro Pass feature.',
          code: err.code,
        }),
        { status: err.status, headers: { 'Content-Type': 'application/json' } }
      );
    }
    console.error('[api/jobs/preferences PUT] Error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to save preferences.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
