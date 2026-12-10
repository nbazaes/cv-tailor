import type { APIRoute } from 'astro';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import {
  deleteUserJobApplicationById,
  updateUserJobApplicationById,
} from '../../../lib/jobs/repository';
import { assertProPlan, ProPlanRequiredError } from '../../../lib/quota';
import { APPLICATION_STATUSES, type ApplicationStatus } from '../../../types/jobs';

const STATUS_SET = new Set<string>(APPLICATION_STATUSES);

export const PATCH: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const { userId } = context.locals.auth();
  if (!userId) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const appId = context.params.id?.trim();
  if (!appId) {
    return new Response(JSON.stringify({ error: 'Missing application id.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    await assertProPlan(userId);
    const body = (await context.request.json()) as {
      status?: ApplicationStatus;
      notes?: string;
      noteEvent?: string;
    };

    const status =
      body?.status && STATUS_SET.has(body.status) ? (body.status as ApplicationStatus) : undefined;

    const updated = await updateUserJobApplicationById(userId, appId, {
      status,
      notes: typeof body?.notes === 'string' ? body.notes : undefined,
      noteEvent: typeof body?.noteEvent === 'string' ? body.noteEvent.trim() : undefined,
    });

    if (!updated) {
      return new Response(JSON.stringify({ error: 'Application not found.' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ application: updated }), {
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
    console.error('[api/applications/[id] PATCH] Error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to update application.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};

export const DELETE: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const { userId } = context.locals.auth();
  if (!userId) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const appId = context.params.id?.trim();
  if (!appId) {
    return new Response(JSON.stringify({ error: 'Missing application id.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    await assertProPlan(userId);
    const ok = await deleteUserJobApplicationById(userId, appId);
    return new Response(JSON.stringify({ ok }), {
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
    console.error('[api/applications/[id] DELETE] Error:', err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Failed to delete application.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
