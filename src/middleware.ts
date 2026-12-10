import type { MiddlewareHandler } from 'astro';
import { clerkMiddleware } from '@clerk/astro/server';
import { getServerEnv } from './lib/env';
import { isJobsRadarEnabled } from './lib/quota';
import {
  extractBearerExtensionToken,
  isExtensionAllowedApiPath,
  resolveAllowedExtensionCorsOrigin,
  verifyExtensionToken,
} from './lib/extension-auth';
import { getMessages, resolveRequestLocale } from './lib/i18n';

const SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ['Strict-Transport-Security', 'max-age=31536000; includeSubDomains'],
  ['X-Content-Type-Options', 'nosniff'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
  ['X-Frame-Options', 'DENY'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
];

function withResponseHeaders(response: Response, corsOrigin: string | null): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of SECURITY_HEADERS) {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  }
  if (corsOrigin) {
    headers.set('Access-Control-Allow-Origin', corsOrigin);
    headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept-Language');
    headers.set('Access-Control-Expose-Headers', 'Content-Disposition');
    headers.set('Vary', 'Origin');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function isProtectedPagePath(pathname: string): boolean {
  return /^\/(?:dashboard|profile|tailor|jobs|applications|extension)(?:\/|$)/.test(pathname);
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
    pathname === '/api/guest-trial/refine/' ||
    pathname === '/api/internal/jobs/ingest' ||
    pathname === '/api/internal/jobs/ingest/'
  );
}

function isApiPath(pathname: string): boolean {
  return /^\/api(?:\/|$)/.test(pathname);
}

function isProtectedApiPath(pathname: string): boolean {
  return isApiPath(pathname) && !isPublicApiPath(pathname);
}

function isJobsRadarPagePath(pathname: string): boolean {
  return pathname === '/jobs' || pathname.startsWith('/jobs/');
}

function isJobsRadarApiPath(pathname: string): boolean {
  if (pathname === '/api/jobs/extract-url' || pathname === '/api/jobs/extract-url/') {
    return false;
  }
  return (
    pathname === '/api/jobs' ||
    pathname.startsWith('/api/jobs/') ||
    pathname === '/api/applications' ||
    pathname.startsWith('/api/applications/') ||
    pathname === '/api/internal/jobs/ingest' ||
    pathname === '/api/internal/jobs/ingest/'
  );
}

function isSeoCrawlerPath(pathname: string): boolean {
  return pathname === '/sitemap.xml' || pathname === '/robots.txt';
}

const clerkHandler = clerkMiddleware(async (auth, context, next) => {
  const pathname = context.url.pathname;
  const method = context.request.method.toUpperCase();

  let corsOrigin: string | null = null;
  if (isApiPath(pathname)) {
    const requestOrigin = context.request.headers.get('origin');
    if (
      requestOrigin?.startsWith('chrome-extension://') ||
      requestOrigin?.startsWith('moz-extension://')
    ) {
      const env = await getServerEnv();
      corsOrigin = resolveAllowedExtensionCorsOrigin(requestOrigin, env.CHROME_EXTENSION_IDS);
    }

    if (method === 'OPTIONS') {
      if (corsOrigin) {
        return withResponseHeaders(new Response(null, { status: 204 }), corsOrigin);
      }
      return withResponseHeaders(new Response(null, { status: 403 }), null);
    }
  }

  if (isJobsRadarPagePath(pathname) || isJobsRadarApiPath(pathname)) {
    const env = await getServerEnv();
    if (!isJobsRadarEnabled(env.JOBS_RADAR_ENABLED)) {
      if (isJobsRadarApiPath(pathname)) {
        return withResponseHeaders(
          new Response(
            JSON.stringify({
              error: 'Job Radar is currently paused (standby).',
              code: 'JOBS_RADAR_STANDBY',
            }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          ),
          corsOrigin
        );
      }
      const fallbackUrl = new URL('/dashboard', context.url.origin);
      return withResponseHeaders(Response.redirect(fallbackUrl.toString(), 302), null);
    }
  }

  const { userId: clerkUserId, redirectToSignIn } = auth();
  let effectiveUserId: string | null = clerkUserId || null;

  if (!effectiveUserId && isProtectedApiPath(pathname)) {
    const bearerToken = extractBearerExtensionToken(context.request);
    if (bearerToken && isExtensionAllowedApiPath(pathname, method)) {
      const verified = await verifyExtensionToken(bearerToken);
      if (verified) {
        context.locals.extensionAuth = verified;
        effectiveUserId = verified.userId;
      }
    }
  }

  if (isProtectedApiPath(pathname) && !effectiveUserId) {
    const { locale } = resolveRequestLocale(context.request);
    const t = getMessages(locale).api;
    return withResponseHeaders(
      new Response(JSON.stringify({ error: t.authRequired }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
      corsOrigin
    );
  }

  if (isProtectedPagePath(pathname) && !clerkUserId) {
    return withResponseHeaders(redirectToSignIn({ returnBackUrl: context.request.url }), null);
  }

  const response = await next();
  return withResponseHeaders(response, corsOrigin);
});

export const onRequest: MiddlewareHandler = async (context, next) => {
  if (isSeoCrawlerPath(context.url.pathname)) {
    const response = await next();
    return withResponseHeaders(response, null);
  }
  const response = await clerkHandler(context, next);
  return response ?? next();
};
