import type { APIRoute } from 'astro';
import { getServerEnv } from '../lib/env';
import { buildRobotsTxt, normalizeSiteOrigin } from '../lib/seo';

export const GET: APIRoute = async (context) => {
  const env = await getServerEnv();
  const origin = normalizeSiteOrigin(env.PUBLIC_SITE_URL || context.site);
  return new Response(buildRobotsTxt(origin), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
