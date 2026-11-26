import { getMessages, type Locale } from './i18n';

const MAX_HTML_BYTES = 1_048_576; // 1 MB max stream buffer

export interface ExtractedJobResult {
  ok: boolean;
  title?: string;
  company?: string;
  description?: string;
  fallbackToPaste?: boolean;
  message?: string;
}

export function validatePublicJobUrl(rawUrl: string, locale: Locale = 'en'): URL {
  const t = getMessages(locale).api;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error(t.urlProtocolError);
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(t.urlHttpOnlyError);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error(t.urlPrivateHostError);
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      throw new Error(t.urlPrivateHostError);
    }
  }

  return parsed;
}

async function readCappedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    return text.slice(0, maxBytes);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      if (total + value.byteLength > maxBytes) {
        chunks.push(value.subarray(0, maxBytes - total));
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  }

  const combined = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8').decode(combined);
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(?:nav|footer|header|svg|aside)\b[^>]*>[\s\S]*?<\/(?:nav|footer|header|svg|aside)>/gi, ' ')
    .replace(/<(?:br|p|div|li|h[1-6]|tr|section|article)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

function findJobPostingNode(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPostingNode(item);
      if (found) return found;
    }
    return null;
  }

  const record = node as Record<string, unknown>;
  const typeVal = record['@type'];
  if (
    typeVal === 'JobPosting' ||
    (Array.isArray(typeVal) && typeVal.includes('JobPosting'))
  ) {
    return record;
  }

  if (record['@graph']) {
    return findJobPostingNode(record['@graph']);
  }

  return null;
}

export function parseJobHtml(html: string, locale: Locale = 'en'): ExtractedJobResult {
  const t = getMessages(locale).api;
  const lower = html.toLowerCase();
  const hasBotGate =
    (lower.includes('cf-turnstile') ||
      lower.includes('verify you are human') ||
      lower.includes('just a moment...') ||
      lower.includes('authwall')) &&
    html.length < 35_000;

  if (hasBotGate) {
    return {
      ok: false,
      fallbackToPaste: true,
      message: t.urlBotGate,
    };
  }

  const ldMatches = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const match of ldMatches) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const jobNode = findJobPostingNode(parsed);
      if (jobNode && typeof jobNode.description === 'string') {
        const cleanDesc = stripHtmlToText(jobNode.description);
        if (cleanDesc.length >= 120) {
          const org = jobNode.hiringOrganization as Record<string, unknown> | undefined;
          return {
            ok: true,
            title: typeof jobNode.title === 'string' ? stripHtmlToText(jobNode.title) : undefined,
            company: org && typeof org.name === 'string' ? stripHtmlToText(org.name) : undefined,
            description: cleanDesc.slice(0, 18_000),
          };
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks and continue
    }
  }

  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const rawTitle = titleMatch ? stripHtmlToText(titleMatch[1]) : undefined;

  const mainMatch =
    html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const bodyText = stripHtmlToText(mainMatch ? mainMatch[1] : html);

  if (bodyText.length < 180) {
    return {
      ok: false,
      fallbackToPaste: true,
      message: t.urlTooShort,
    };
  }

  return {
    ok: true,
    title: rawTitle,
    description: bodyText.slice(0, 18_000),
  };
}

export async function extractJobFromUrl(
  rawUrl: string,
  fetcher: typeof fetch = fetch,
  locale: Locale = 'en'
): Promise<ExtractedJobResult> {
  const t = getMessages(locale).api;
  const url = validatePublicJobUrl(rawUrl, locale);

  let response: Response;
  try {
    response = await fetcher(url.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; SastreLaboralReader/1.0; +https://sastrelaboral.app)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
  } catch {
    return {
      ok: false,
      fallbackToPaste: true,
      message: t.urlTimeout,
    };
  }

  if (
    response.status === 401 ||
    response.status === 403 ||
    response.status === 429 ||
    response.status === 999 ||
    !response.ok
  ) {
    return {
      ok: false,
      fallbackToPaste: true,
      message: t.urlBlockedStatus(response.status),
    };
  }

  const html = await readCappedText(response, MAX_HTML_BYTES);
  return parseJobHtml(html, locale);
}
