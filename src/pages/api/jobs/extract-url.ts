import type { APIRoute } from 'astro';
import { resolveApiUserId } from '../../../lib/extension-auth';
import { getMessages, resolveRequestLocale } from '../../../lib/i18n';
import { extractJobFromUrl } from '../../../lib/job-scraper';

export const POST: APIRoute = async (context) => {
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
    const body = (await context.request.json()) as { url?: string };
    if (!body?.url?.trim()) {
      return new Response(JSON.stringify({ error: t.provideJobUrl }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const result = await extractJobFromUrl(body.url, fetch, locale);
    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.invalidJobUrl;
    return new Response(
      JSON.stringify({
        ok: false,
        fallbackToPaste: true,
        message,
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
