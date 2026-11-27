import { getMessages, type Locale } from './i18n';

const MAX_HTML_BYTES = 1_048_576; // 1 MB max stream buffer

export interface ExtractedJobResult {
  ok: boolean;
  title?: string;
  company?: string;
  description?: string;
  location?: string;
  isExpired?: boolean;
  originalJobUrl?: string;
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

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  ndash: '–',
  mdash: '—',
  bull: '•',
  hellip: '…',
  aacute: 'á',
  eacute: 'é',
  iacute: 'í',
  oacute: 'ó',
  uacute: 'ú',
  ntilde: 'ñ',
  Aacute: 'Á',
  Eacute: 'É',
  Iacute: 'Í',
  Oacute: 'Ó',
  Uacute: 'Ú',
  Ntilde: 'Ñ',
  uuml: 'ü',
  copy: '©',
  reg: '®',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = Number.parseInt(hex, 16);
      return Number.isNaN(cp) ? _ : String.fromCodePoint(cp);
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number.parseInt(dec, 10);
      return Number.isNaN(cp) ? _ : String.fromCodePoint(cp);
    })
    .replace(/&([a-zA-Z0-9]+);/g, (full, name: string) => {
      return NAMED_HTML_ENTITIES[name] ?? NAMED_HTML_ENTITIES[name.toLowerCase()] ?? full;
    });
}

function stripAggregatorNoiseHtml(html: string): string {
  return html.replace(
    /<(?:section|div|aside|ul)\b[^>]*(?:id|class)=["'][^"']*(?:similar[-_]?jobs|related[-_]?jobs|recommended[-_]?jobs|more[-_]?jobs|other[-_]?jobs|cookie[-_]?banner|newsletter|share[-_]?buttons)[^"']*["'][^>]*>[\s\S]*?<\/(?:section|div|aside|ul)>/gi,
    ' '
  );
}

function trimTrailingSimilarJobsText(text: string): string {
  const cutoff = text.search(
    /\n\s*(?:Similar Jobs|Related Jobs|Jobs You Might Like|More Jobs at|Empleos similares|Ofertas similares|Otros empleos)\s*\n/i
  );
  return cutoff > 200 ? text.slice(0, cutoff).trim() : text;
}

const BOARD_WATERMARK_RE =
  /\b(?:Official job site:\s*Get on Board\.?|Apply directly at getonbrd\.com\.?|Postula directamente en getonbrd\.com\.?|Originally posted on Get on Board\.?)\s*/gi;

export function stripBoardWatermarks(text: string): string {
  return text.replace(BOARD_WATERMARK_RE, ' ');
}

function stripHtmlToText(html: string): string {
  const withoutTags = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(?:nav|footer|header|svg|aside)\b[^>]*>[\s\S]*?<\/(?:nav|footer|header|svg|aside)>/gi, ' ')
    .replace(/<(?:br|p|div|li|h[1-6]|tr|section|article)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  return stripBoardWatermarks(decodeHtmlEntities(withoutTags))
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

function extractLocationFromJobNode(jobNode: Record<string, unknown>): string | undefined {
  const parts: string[] = [];

  const collectFromLoc = (loc: unknown) => {
    if (!loc || typeof loc !== 'object') return;
    if (Array.isArray(loc)) {
      loc.forEach(collectFromLoc);
      return;
    }
    const rec = loc as Record<string, unknown>;
    if (typeof rec.name === 'string' && rec.name.trim()) {
      parts.push(rec.name.trim());
    }
    const addr = rec.address;
    if (typeof addr === 'string' && addr.trim()) {
      parts.push(addr.trim());
    } else if (addr && typeof addr === 'object') {
      const a = addr as Record<string, unknown>;
      const city = typeof a.addressLocality === 'string' ? a.addressLocality.trim() : '';
      const region = typeof a.addressRegion === 'string' ? a.addressRegion.trim() : '';
      const country =
        typeof a.addressCountry === 'string'
          ? a.addressCountry.trim()
          : a.addressCountry && typeof a.addressCountry === 'object'
            ? String((a.addressCountry as Record<string, unknown>).name || '').trim()
            : '';
      const joined = [city, region, country].filter(Boolean).join(', ');
      if (joined) parts.push(joined);
    }
  };

  collectFromLoc(jobNode.jobLocation);
  collectFromLoc(jobNode.applicantLocationRequirements);

  const unique = Array.from(new Set(parts.filter(Boolean)));
  return unique.length > 0 ? unique.join(' / ') : undefined;
}

function isJobNodeExpired(jobNode: Record<string, unknown>): boolean {
  if (typeof jobNode.validThrough !== 'string' || !jobNode.validThrough.trim()) {
    return false;
  }
  const parsedMs = Date.parse(jobNode.validThrough.trim());
  if (Number.isNaN(parsedMs)) return false;
  return parsedMs < Date.now();
}

function detectExternalAtsUrl(html: string): string | undefined {
  const atsPattern =
    /href=["'](https?:\/\/(?:boards\.greenhouse\.io|job-boards\.greenhouse\.io|jobs\.lever\.co|[a-z0-9-]+\.myworkdayjobs\.com|jobs\.ashbyhq\.com|jobs\.smartrecruiters\.com|apply\.workable\.com)\/[^"'\s<>]+)["']/i;
  const match = html.match(atsPattern);
  return match?.[1] ? decodeHtmlEntities(match[1]) : undefined;
}

function hasClosedJobBanner(textOrHtml: string): boolean {
  return /\b(?:no longer accepting applications|this job is no longer available|this position has been filled|job has expired|esta oferta ya no est[áa] disponible|proceso cerrado|vacante cubierta)\b/i.test(
    textOrHtml
  );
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

  const originalJobUrl = detectExternalAtsUrl(html);
  const closedInHtml = hasClosedJobBanner(html);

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
          const location = extractLocationFromJobNode(jobNode);
          const isExpired = isJobNodeExpired(jobNode) || closedInHtml;
          return {
            ok: true,
            title: typeof jobNode.title === 'string' ? stripHtmlToText(jobNode.title) : undefined,
            company: org && typeof org.name === 'string' ? stripHtmlToText(org.name) : undefined,
            description: cleanDesc.slice(0, 18_000),
            location,
            isExpired,
            originalJobUrl,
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

  const deNoisedHtml = stripAggregatorNoiseHtml(html);
  const mainMatch =
    deNoisedHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    deNoisedHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const bodyText = trimTrailingSimilarJobsText(
    stripHtmlToText(mainMatch ? mainMatch[1] : deNoisedHtml)
  );

  if (bodyText.length < 180) {
    return {
      ok: false,
      fallbackToPaste: true,
      isExpired: closedInHtml,
      originalJobUrl,
      message: closedInHtml ? t.urlExpiredJob : t.urlTooShort,
    };
  }

  return {
    ok: true,
    title: rawTitle,
    description: bodyText.slice(0, 18_000),
    isExpired: closedInHtml,
    originalJobUrl,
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
