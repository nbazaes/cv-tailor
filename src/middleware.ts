import { clerkMiddleware } from '@clerk/astro/server';
import { getMessages, resolveRequestLocale } from './lib/i18n';

function isProtectedPagePath(pathname: string): boolean {
  return /^\/(?:dashboard|profile|tailor)(?:\/|$)/.test(pathname);
}

function isPublicApiPath(pathname: string): boolean {
  return pathname === '/api/waitlist-pro' || pathname === '/api/waitlist-pro/';
}

function isProtectedApiPath(pathname: string): boolean {
  return /^\/api(?:\/|$)/.test(pathname) && !isPublicApiPath(pathname);
}

export const onRequest = clerkMiddleware((auth, context, next) => {
  const { userId, redirectToSignIn } = auth();
  const pathname = context.url.pathname;

  if (isProtectedApiPath(pathname) && !userId) {
    const { locale } = resolveRequestLocale(context.request);
    const t = getMessages(locale).api;
    return new Response(JSON.stringify({ error: t.authRequired }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (isProtectedPagePath(pathname) && !userId) {
    return redirectToSignIn({ returnBackUrl: context.request.url });
  }

  return next();
});
