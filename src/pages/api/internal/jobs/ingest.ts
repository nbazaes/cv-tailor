import type { APIRoute } from 'astro';
import { getServerEnv } from '../../../../lib/env';
import { ingestNormalizedPostings, recordScraperState } from '../../../../lib/jobs/repository';
import type { NormalizedJobPosting } from '../../../../types/jobs';

const MAX_POSTINGS_PER_REQUEST = 200;

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.byteLength !== bufB.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < bufA.byteLength; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

export function extractBearerToken(authHeader: string | null): string {
  if (!authHeader) return '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || '';
}

interface ScraperMetricInput {
  portal: string;
  ok: boolean;
  itemsFetched?: number;
  error?: string;
}

export const POST: APIRoute = async (context) => {
  const env = await getServerEnv();
  const expectedSecret = (env.JOB_INGEST_SECRET || '').trim();

  if (!expectedSecret) {
    return new Response(
      JSON.stringify({ error: 'Job ingest endpoint is not configured (JOB_INGEST_SECRET missing).' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const provided = extractBearerToken(context.request.headers.get('authorization'));
  if (!provided || !timingSafeEqualStrings(provided, expectedSecret)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let body: {
    source?: string;
    postings?: NormalizedJobPosting[];
    scraperMetrics?: ScraperMetricInput[];
  };
  try {
    body = (await context.request.json()) as typeof body;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const postings = Array.isArray(body?.postings) ? body.postings : [];
  if (postings.length > MAX_POSTINGS_PER_REQUEST) {
    return new Response(
      JSON.stringify({
        error: `Batch exceeds maximum of ${MAX_POSTINGS_PER_REQUEST} postings per request.`,
      }),
      { status: 413, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const summary = await ingestNormalizedPostings(postings);

    const metrics = Array.isArray(body?.scraperMetrics) ? body.scraperMetrics : [];
    for (const metric of metrics.slice(0, 20)) {
      const portal = String(metric?.portal || '').trim().toLowerCase();
      if (!portal) continue;
      await recordScraperState(portal, 'external_python', {
        ok: Boolean(metric.ok),
        itemsFetched: Number(metric.itemsFetched || 0),
        error: metric.error ? String(metric.error) : undefined,
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        source: body?.source || 'external_python',
        summary,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('[api/internal/jobs/ingest] Error:', err);
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Ingest failed.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
