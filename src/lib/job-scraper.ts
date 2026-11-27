import { getMessages, type Locale } from './i18n';
import {
  cleanBoardTitle,
  extractFromNextData,
  resolveChileAdapter,
  sanitizeCompanyName,
  stripTrackingParams,
  type AdapterExtractedData,
  type ChileSiteAdapter,
} from './scrapers/chile-adapters';

const MAX_HTML_BYTES = 1_048_576; // 1 MB max stream buffer

export interface ExtractedJobResult {
  ok: boolean;
  title?: string;
  company?: string;
  description?: string;
  location?: string;
  isExpired?: boolean;
  originalJobUrl?: string;
  sourceBoard?: string;
  needsReview?: boolean;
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

function detectCharsetFromHeader(contentType: string | null): string | null {
  if (!contentType) return null;
  const match = contentType.match(/charset\s*=\s*["']?([a-z0-9._-]+)["']?/i);
  return match?.[1]?.trim().toLowerCase() || null;
}

function detectCharsetFromBytes(bytes: Uint8Array): string | null {
  const head = new TextDecoder('ascii', { fatal: false }).decode(
    bytes.subarray(0, Math.min(bytes.byteLength, 2048))
  );
  const metaMatch =
    head.match(/<meta[^>]+charset\s*=\s*["']?\s*([a-z0-9._-]+)\s*["']?/i) ||
    head.match(/<meta[^>]+content\s*=\s*["'][^"']*charset\s*=\s*([a-z0-9._-]+)/i);
  return metaMatch?.[1]?.trim().toLowerCase() || null;
}

function decodeHtmlBytes(bytes: Uint8Array, contentType: string | null): string {
  const rawCharset = detectCharsetFromHeader(contentType) || detectCharsetFromBytes(bytes);
  if (rawCharset && rawCharset !== 'utf-8' && rawCharset !== 'utf8') {
    const normalized =
      rawCharset === 'latin1' || rawCharset === 'iso-8859-1' || rawCharset === 'iso_8859-1'
        ? 'windows-1252'
        : rawCharset;
    try {
      return new TextDecoder(normalized).decode(bytes);
    } catch {
      // Fallback to UTF-8 if label is unsupported in runtime
    }
  }
  return new TextDecoder('utf-8').decode(bytes);
}

async function readCappedText(response: Response, maxBytes: number): Promise<string> {
  const contentType = response.headers.get('content-type');
  if (!response.body) {
    const buf = new Uint8Array(await response.arrayBuffer());
    return decodeHtmlBytes(buf.subarray(0, maxBytes), contentType);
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

  return decodeHtmlBytes(combined, contentType);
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
    /<(?:section|div|aside|ul)\b[^>]*(?:id|class)=["'][^"']*(?:similar[-_]?jobs|related[-_]?jobs|recommended[-_]?jobs|more[-_]?jobs|other[-_]?jobs|avisos[-_]?relacionados|ofertas[-_]?similares|ofertas[-_]?relacionadas|cookie[-_]?banner|newsletter|share[-_]?buttons)[^"']*["'][^>]*>[\s\S]*?<\/(?:section|div|aside|ul)>/gi,
    ' '
  );
}

function trimTrailingSimilarJobsText(text: string): string {
  const cutoff = text.search(
    /\n\s*(?:Similar Jobs|Related Jobs|Jobs You Might Like|More Jobs at|Empleos similares|Empleos relacionados|Ofertas similares|Ofertas recomendadas|Otras ofertas de esta empresa|Otros empleos|Avisos relacionados|Vacantes similares|También te puede interesar|Denunciar aviso|Comparte esta oferta)\s*(?:\n|$)/i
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
    /href=["'](https?:\/\/(?:boards\.greenhouse\.io|job-boards\.greenhouse\.io|jobs\.lever\.co|[a-z0-9-]+\.myworkdayjobs\.com|jobs\.ashbyhq\.com|jobs\.smartrecruiters\.com|apply\.workable\.com|[a-z0-9-]+\.buk\.cl|(?:[a-z0-9-]+\.)?airavirtual\.com|[a-z0-9-]+\.rankmi\.com|(?:www\.)?firstjob\.me)\/[^"'\s<>]+)["']/i;
  const match = html.match(atsPattern);
  return match?.[1] ? decodeHtmlEntities(match[1]) : undefined;
}

function hasClosedJobBanner(textOrHtml: string): boolean {
  return /\b(?:no longer accepting applications|this job is no longer available|this position has been filled|job has expired|esta oferta ya no est[áa] disponible|el aviso ya no se encuentra disponible|esta oferta ha finalizado|oferta vencida|aviso expirado|postulaci[óo]n cerrada|proceso de selecci[óo]n finalizado|proceso cerrado|vacante cubierta)\b/i.test(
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

function extractJsonLdJob(html: string): AdapterExtractedData | null {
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
          const isExpired = isJobNodeExpired(jobNode);
          return {
            title: typeof jobNode.title === 'string' ? stripHtmlToText(jobNode.title) : undefined,
            company: sanitizeCompanyName(
              org && typeof org.name === 'string' ? stripHtmlToText(org.name) : undefined
            ),
            description: cleanDesc.slice(0, 18_000),
            location,
            isExpired,
          };
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks and continue
    }
  }
  return null;
}

export function parseJobHtml(
  html: string,
  locale: Locale = 'en',
  adapter?: ChileSiteAdapter | null
): ExtractedJobResult {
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
      sourceBoard: adapter?.label,
      message: adapter ? t.urlBoardProtected(adapter.label) : t.urlBotGate,
    };
  }

  const originalJobUrl = detectExternalAtsUrl(html);
  const closedInHtml = hasClosedJobBanner(html);
  const helpers = {
    stripHtmlToText,
    extractJsonLd: extractJsonLdJob,
  };

  if (adapter?.extractFromHtml) {
    const adapted = adapter.extractFromHtml(html, helpers);
    if (adapted?.description && adapted.description.length >= 120) {
      return {
        ok: true,
        title: cleanBoardTitle(adapted.title, adapter.label),
        company: sanitizeCompanyName(adapted.company),
        description: adapted.description.slice(0, 18_000),
        location: adapted.location,
        isExpired: Boolean(adapted.isExpired) || closedInHtml,
        originalJobUrl: adapted.originalJobUrl || originalJobUrl,
        sourceBoard: adapter.label,
      };
    }
  }

  const ldJob = extractJsonLdJob(html);
  if (ldJob?.description) {
    return {
      ok: true,
      title: cleanBoardTitle(ldJob.title, adapter?.label),
      company: sanitizeCompanyName(ldJob.company),
      description: ldJob.description.slice(0, 18_000),
      location: ldJob.location,
      isExpired: Boolean(ldJob.isExpired) || closedInHtml,
      originalJobUrl,
      sourceBoard: adapter?.label,
    };
  }

  const nextJob = extractFromNextData(html, helpers);
  if (nextJob?.description && nextJob.description.length >= 120) {
    return {
      ok: true,
      title: cleanBoardTitle(nextJob.title, adapter?.label),
      company: sanitizeCompanyName(nextJob.company),
      description: nextJob.description.slice(0, 18_000),
      location: nextJob.location,
      isExpired: closedInHtml,
      originalJobUrl,
      sourceBoard: adapter?.label,
    };
  }

  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const rawTitle = cleanBoardTitle(
    titleMatch ? stripHtmlToText(titleMatch[1]) : undefined,
    adapter?.label
  );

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
      sourceBoard: adapter?.label,
      message: closedInHtml
        ? t.urlExpiredJob
        : adapter
          ? t.urlBoardProtected(adapter.label)
          : t.urlTooShort,
    };
  }

const GENERIC_BOARD_TITLE_RE =
  /^(?:chiletrabajos|mipleo|bne|bolsa nacional de empleo|trabajando(?:\.cl)?|computrabajo(?:\s+chile)?|get on board|ofertas de empleo|trabajo en chile|bolsa de trabajo)$/i;

function shouldFlagExtractionForReview(title: string | undefined, bodyText: string): boolean {
  if (bodyText.length < 320) return true;
  if (!title || GENERIC_BOARD_TITLE_RE.test(title.trim())) return true;
  const lines = bodyText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 8) {
    const shortLines = lines.filter((l) => l.length < 25).length;
    if (shortLines / lines.length > 0.65) return true;
  }
  return false;
}

  return {
    ok: true,
    title: rawTitle && !GENERIC_BOARD_TITLE_RE.test(rawTitle) ? rawTitle : undefined,
    description: bodyText.slice(0, 18_000),
    isExpired: closedInHtml,
    originalJobUrl,
    sourceBoard: adapter?.label,
    needsReview: shouldFlagExtractionForReview(rawTitle, bodyText),
  };
}

export async function extractJobFromUrl(
  rawUrl: string,
  fetcher: typeof fetch = fetch,
  locale: Locale = 'en'
): Promise<ExtractedJobResult> {
  const t = getMessages(locale).api;
  const validatedUrl = validatePublicJobUrl(rawUrl, locale);
  const adapter = resolveChileAdapter(validatedUrl);

  if (adapter?.isSearchListingUrl?.(validatedUrl)) {
    return {
      ok: false,
      fallbackToPaste: true,
      sourceBoard: adapter.label,
      message: t.urlSearchListingError(adapter.label),
    };
  }

  const fetchUrl = adapter?.normalizeUrl
    ? adapter.normalizeUrl(validatedUrl)
    : stripTrackingParams(validatedUrl);

  let response: Response;
  try {
    response = await fetcher(fetchUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; SastreLaboralReader/1.0; +https://sastre.bazaes.cl)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language':
          locale === 'es' ? 'es-CL,es;q=0.9,en;q=0.8' : 'en-US,en;q=0.9,es;q=0.8',
      },
    });
  } catch {
    return {
      ok: false,
      fallbackToPaste: true,
      sourceBoard: adapter?.label,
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
      sourceBoard: adapter?.label,
      message: adapter
        ? t.urlBoardProtected(adapter.label)
        : t.urlBlockedStatus(response.status),
    };
  }

  const html = await readCappedText(response, MAX_HTML_BYTES);
  return parseJobHtml(html, locale, adapter);
}
