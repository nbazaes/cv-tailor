import type { APIRoute } from 'astro';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { upsertUserJobApplication } from '../../../lib/jobs/repository';
import { assertProPlan, ProPlanRequiredError } from '../../../lib/quota';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../../../types/jobs';

const STATUS_SET = new Set<string>(APPLICATION_STATUSES);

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
    await assertProPlan(userId);
    const body = (await context.request.json()) as {
      jobListingId?: string;
      status?: ApplicationStatus;
      notes?: string;
      deterministicScore?: number;
    };

    const jobListingId = (body?.jobListingId || '').trim();
    if (!jobListingId) {
      return new Response(JSON.stringify({ error: 'Missing jobListingId.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const status = body?.status && STATUS_SET.has(body.status) ? body.status : 'SAVED';
    const application = await upsertUserJobApplication(userId, {
      jobListingId,
      status,
      notes: typeof body?.notes === 'string' ? body.notes : undefined,
      deterministicScore:
        typeof body?.deterministicScore === 'number' ? body.deterministicScore : undefined,
    });

    return new Response(JSON.stringify({ application }), {
      status: 200,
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
    console.error('[api/applications POST] Error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to save application.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
