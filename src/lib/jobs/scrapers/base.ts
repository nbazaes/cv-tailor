import type { JobModality, NormalizedJobPosting } from '../../../types/jobs';
import { decodeHtmlEntities } from '../../job-scraper';

export const SCRAPER_USER_AGENT =
  'Mozilla/5.0 (compatible; SastreLaboralCollector/1.0; +https://sastre.bazaes.cl)';

export interface ScraperRuntimeConfig {
  fetcher?: typeof fetch;
  timeoutMs?: number;
}

export interface JobScraper {
  readonly name: string;
  readonly isAtsDirect: boolean;
  readonly pollIntervalSeconds: number;
  fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]>;
}

export function htmlToPlainText(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  const stripped = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<(?:br|p|div|li|h[1-6]|tr|section|article)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(stripped)
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}

export function inferModality(...texts: Array<string | undefined | null>): JobModality {
  const joined = texts
    .filter(Boolean)
    .join(' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/\b(?:hibrido|hybrid)\b/.test(joined)) return 'hybrid';
  if (/\b(?:remoto|remote|teletrabajo|worldwide|anywhere|work from home|wfh)\b/.test(joined)) {
    return 'remote';
  }
  if (/\b(?:presencial|onsite|on-site|in-office|oficina)\b/.test(joined)) return 'onsite';
  return 'unspecified';
}

export async function fetchJsonWithTimeout<T = unknown>(
  url: string,
  options?: {
    fetcher?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
  }
): Promise<T> {
  const fetcher = options?.fetcher ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 12_000;
  const resp = await fetcher(url, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': SCRAPER_USER_AGENT,
      Accept: 'application/json, text/plain, */*',
      ...(options?.headers ?? {}),
    },
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} fetching ${url}`);
  }
  return (await resp.json()) as T;
}

export async function fetchTextWithTimeout(
  url: string,
  options?: {
    fetcher?: typeof fetch;
    timeoutMs?: number;
    headers?: Record<string, string>;
  }
): Promise<string> {
  const fetcher = options?.fetcher ?? fetch;
  const timeoutMs = options?.timeoutMs ?? 15_000;
  const resp = await fetcher(url, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': SCRAPER_USER_AGENT,
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
      ...(options?.headers ?? {}),
    },
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} fetching ${url}`);
  }
  return resp.text();
}

export interface SimpleRssItem {
  title: string;
  link: string;
  guid: string;
  description: string;
  pubDate: string;
  region: string;
  category: string;
}

function extractXmlTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  let content = m[1].trim();
  const cdata = content.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) content = cdata[1];
  return decodeHtmlEntities(content).trim();
}

export function parseRssItems(xml: string): SimpleRssItem[] {
  const items: SimpleRssItem[] = [];
  const matches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const m of matches) {
    const block = m[1];
    items.push({
      title: extractXmlTag(block, 'title'),
      link: extractXmlTag(block, 'link'),
      guid: extractXmlTag(block, 'guid'),
      description: extractXmlTag(block, 'description'),
      pubDate: extractXmlTag(block, 'pubDate'),
      region: extractXmlTag(block, 'region'),
      category: extractXmlTag(block, 'category'),
    });
  }
  return items;
}
