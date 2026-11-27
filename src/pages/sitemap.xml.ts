import type { APIRoute } from 'astro';
import { getServerEnv } from '../lib/env';
import { buildSitemapXml, normalizeSiteOrigin } from '../lib/seo';

const LAST_MODIFIED = '2026-11-26';

export const GET: APIRoute = async (context) => {
  const env = await getServerEnv();
  const origin = normalizeSiteOrigin(env.PUBLIC_SITE_URL || context.site);
  return new Response(buildSitemapXml(origin, LAST_MODIFIED), {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
