import type { APIRoute } from 'astro';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { listPersonalizedJobFeed } from '../../../lib/jobs/repository';
import { assertProPlan, ProPlanRequiredError } from '../../../lib/quota';
import type { JobFeedTab, JobModality } from '../../../types/jobs';

const VALID_TABS = new Set<JobFeedTab>(['discover', 'saved', 'applied', 'archive']);
const VALID_MODALITIES = new Set<JobModality>(['remote', 'hybrid', 'onsite', 'unspecified']);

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
    const url = new URL(context.request.url);
    const rawTab = (url.searchParams.get('tab') || 'discover') as JobFeedTab;
    const tab: JobFeedTab = VALID_TABS.has(rawTab) ? rawTab : 'discover';
    const q = url.searchParams.get('q') || '';
    const portal = url.searchParams.get('portal') || '';
    const rawMod = (url.searchParams.get('modality') || '') as JobModality | '';
    const modality = rawMod && VALID_MODALITIES.has(rawMod) ? rawMod : '';
    const atsOnly = url.searchParams.get('atsOnly') === '1' || url.searchParams.get('atsOnly') === 'true';
    const ignorePreferences =
      url.searchParams.get('ignorePreferences') === '1' ||
      url.searchParams.get('ignorePreferences') === 'true';
    const minScore = Number.parseInt(url.searchParams.get('minScore') || '0', 10) || 0;
    const limit = Number.parseInt(url.searchParams.get('limit') || '30', 10) || 30;
    const offset = Number.parseInt(url.searchParams.get('offset') || '0', 10) || 0;

    const feed = await listPersonalizedJobFeed(userId, profileRow.profile_data, {
      tab,
      q,
      portal,
      modality,
      atsOnly,
      minScore,
      ignorePreferences,
      limit,
      offset,
    });

    return new Response(JSON.stringify(feed), {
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
    console.error('[api/jobs/feed] Error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to load jobs feed.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
