import type { APIRoute } from 'astro';
import {
  createExtensionToken,
  listActiveExtensionTokens,
} from '../../../lib/extension-auth';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';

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
    const tokens = await listActiveExtensionTokens(userId);
    return new Response(JSON.stringify({ tokens }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : locale === 'es' ? 'Error inesperado.' : 'Unexpected error.';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};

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
    const body = (await context.request.json().catch(() => ({}))) as {
      label?: string;
    };
    const label = typeof body?.label === 'string' ? body.label : 'Google Chrome';
    const issued = await createExtensionToken(userId, label);

    return new Response(
      JSON.stringify({
        token: issued.token,
        record: issued.record,
      }),
      {
        status: 201,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : locale === 'es' ? 'Error inesperado.' : 'Unexpected error.';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
