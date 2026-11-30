import { clerkMiddleware } from '@clerk/astro/server';
import { getMessages, resolveRequestLocale } from './lib/i18n';

const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['X-Frame-Options', 'DENY'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
];

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of SECURITY_HEADERS) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isProtectedPagePath(pathname: string): boolean {
  return /^\/(?:dashboard|profile|tailor)(?:\/|$)/.test(pathname);
}

function isPublicApiPath(pathname: string): boolean {
  return (
    pathname === '/api/waitlist-pro' ||
    pathname === '/api/waitlist-pro/' ||
    pathname === '/api/guest-trial' ||
    pathname === '/api/guest-trial/' ||
    pathname === '/api/guest-trial/download' ||
    pathname === '/api/guest-trial/download/' ||
    pathname === '/api/guest-trial/refine' ||
    pathname === '/api/guest-trial/refine/'
  );
}

function isProtectedApiPath(pathname: string): boolean {
  return /^\/api(?:\/|$)/.test(pathname) && !isPublicApiPath(pathname);
}

export const onRequest = clerkMiddleware(async (auth, context, next) => {
  const { userId, redirectToSignIn } = auth();
  const pathname = context.url.pathname;

  if (isProtectedApiPath(pathname) && !userId) {
    const { locale } = resolveRequestLocale(context.request);
    const t = getMessages(locale).api;
    return withSecurityHeaders(
      new Response(JSON.stringify({ error: t.authRequired }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  }

  if (isProtectedPagePath(pathname) && !userId) {
    return withSecurityHeaders(redirectToSignIn({ returnBackUrl: context.request.url }));
  }

  const response = await next();
  return withSecurityHeaders(response);
});
