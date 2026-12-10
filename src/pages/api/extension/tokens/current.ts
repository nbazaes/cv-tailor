import type { APIRoute } from 'astro';
import { revokeExtensionTokenById } from '../../../../lib/extension-auth';
import { getMessages, resolveRequestLocale } from '../../../../lib/i18n';

export const DELETE: APIRoute = async (context) => {
  const { locale } = resolveRequestLocale(context.request);
  const t = getMessages(locale).api;

  const extAuth = context.locals.extensionAuth;
  if (!extAuth) {
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    await revokeExtensionTokenById(extAuth.userId, extAuth.tokenId);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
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
