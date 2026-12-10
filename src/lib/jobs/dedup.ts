import type { JobListingRecord, NormalizedJobPosting } from '../../types/jobs';

const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'ref',
  'source',
  'fbclid',
  'gclid',
  'trk',
  'trkinfo',
  'position',
  'pagenum',
]);

const LEGAL_SUFFIX_RE =
  /\b(?:s\.?p\.?a\.?|s\.?a\.?|ltda\.?|limitada|s\.?r\.?l\.?|inc\.?|llc|corp\.?|chile|latam)\b/gi;

const TITLE_NOISE_RE =
  /(?:\((?:remoto|remote|hibrido|hybrid|presencial|santiago|chile|urgente)[^)]*\)|\[(?:remoto|remote|hibrido|hybrid|presencial|santiago|chile|urgente)[^\]]*\]|\b(?:100%\s*remoto|remoto|urgente|postula\s+ya|destacado|santiago|chile)\b)/gi;

export const GENERIC_COMPANIES = new Set([
  '',
  'confidencial',
  'empresa confidencial',
  'importante empresa',
  'desconocida',
  'unknown',
  'n/a',
]);

export interface DedupConfig {
  windowDays: number;
  titleSimilarityThreshold: number;
  descriptionJaccardThreshold: number;
  minDescriptionWords: number;
}

export const DEFAULT_DEDUP_CONFIG: DedupConfig = {
  windowDays: 30,
  titleSimilarityThreshold: 0.86,
  descriptionJaccardThreshold: 0.82,
  minDescriptionWords: 30,
};

export interface DedupCandidate {
  id: string;
  portal: string;
  external_id: string;
  canonical_url: string;
  dedup_fingerprint: string | null;
  company: string;
  title: string;
  description: string;
  is_ats_direct: boolean;
}

export interface DedupResult {
  isDuplicate: boolean;
  duplicateOfId: string | null;
  reason: string;
  canonicalUrl: string;
  fingerprint: string;
}

export function stripAccentsLower(text: string): string {
  return (text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function canonicalizeJobListingUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const port = parsed.port ? `:${parsed.port}` : '';
    const path = parsed.pathname.replace(/\/+$/, '') || '/';
    const kept: Array<[string, string]> = [];
    parsed.searchParams.forEach((value, key) => {
      if (!TRACKING_QUERY_PARAMS.has(key.toLowerCase()) && value !== '') {
        kept.push([key, value]);
      }
    });
    kept.sort((a, b) => (a[0] === b[0] ? a[1].localeCompare(b[1]) : a[0].localeCompare(b[0])));
    const qs = new URLSearchParams(kept).toString();
    const scheme = parsed.protocol.replace(/:$/, '').toLowerCase() || 'https';
    return `${scheme}://${host}${port}${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

export function normalizeCompanyName(company: string): string {
  const cleaned = stripAccentsLower(company)
    .replace(LEGAL_SUFFIX_RE, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
}

export function normalizeJobTitle(title: string): string {
  const cleaned = stripAccentsLower(title)
    .replace(TITLE_NOISE_RE, ' ')
    .replace(/[^a-z0-9+#\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
}

export async function computeDedupFingerprint(company: string, title: string): Promise<string> {
  const normCo = normalizeCompanyName(company);
  const normTi = normalizeJobTitle(title);
  if (!normTi || GENERIC_COMPANIES.has(normCo)) {
    return '';
  }
  const bytes = new TextEncoder().encode(`${normCo}|${normTi}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function tokenizeDescription(text: string): Set<string> {
  const norm = stripAccentsLower(text);
  const matches = norm.match(/[a-z0-9+#]{3,}/g);
  return new Set(matches ?? []);
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  for (const token of smaller) {
    if (larger.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Character bigram Sørensen-Dice similarity (fast, pure JS, closely tracks SequenceMatcher on job titles).
 */
export function titleSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigramsA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) ?? 0) + 1);
  }

  let matches = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) ?? 0;
    if (count > 0) {
      matches += 1;
      bigramsA.set(bg, count - 1);
    }
  }

  return (2 * matches) / (a.length - 1 + (b.length - 1));
}

export interface DedupIndex {
  byPortalExt: Map<string, string>;
  byCanonicalUrl: Map<string, string>;
  byFingerprint: Map<string, string>;
  recent: Array<{
    id: string;
    normCompany: string;
    normTitle: string;
    descTokens: Set<string>;
  }>;
}

export function buildDedupIndex(
  existingListings: Array<Pick<JobListingRecord, 'id' | 'portal' | 'external_id' | 'canonical_url' | 'dedup_fingerprint' | 'company' | 'title' | 'description'>>,
  existingMirrors: Array<{ job_listing_id: string; portal: string; external_id: string }>
): DedupIndex {
  const byPortalExt = new Map<string, string>();
  const byCanonicalUrl = new Map<string, string>();
  const byFingerprint = new Map<string, string>();
  const recent: DedupIndex['recent'] = [];

  for (const row of existingListings) {
    byPortalExt.set(`${row.portal}::${row.external_id}`, row.id);
    if (row.canonical_url) {
      byCanonicalUrl.set(row.canonical_url, row.id);
    }
    if (row.dedup_fingerprint) {
      byFingerprint.set(row.dedup_fingerprint, row.id);
    }
    recent.push({
      id: row.id,
      normCompany: normalizeCompanyName(row.company),
      normTitle: normalizeJobTitle(row.title),
      descTokens: tokenizeDescription(row.description),
    });
  }

  for (const mirror of existingMirrors) {
    byPortalExt.set(`${mirror.portal}::${mirror.external_id}`, mirror.job_listing_id);
  }

  return { byPortalExt, byCanonicalUrl, byFingerprint, recent };
}

export async function evaluatePostingDedup(
  posting: NormalizedJobPosting,
  index: DedupIndex,
  config: DedupConfig = DEFAULT_DEDUP_CONFIG
): Promise<DedupResult> {
  const canonicalUrl = canonicalizeJobListingUrl(posting.url);
  const fingerprint = await computeDedupFingerprint(posting.company, posting.title);

  // Layer 1: Exact (portal, external_id) in jobs or mirrors
  const exactKey = `${posting.portal}::${posting.external_id}`;
  const exactId = index.byPortalExt.get(exactKey);
  if (exactId) {
    return {
      isDuplicate: true,
      duplicateOfId: exactId,
      reason: 'exact_portal_external_id',
      canonicalUrl,
      fingerprint,
    };
  }

  // Layer 2: Canonical URL match
  if (canonicalUrl) {
    const urlId = index.byCanonicalUrl.get(canonicalUrl);
    if (urlId) {
      return {
        isDuplicate: true,
        duplicateOfId: urlId,
        reason: 'canonical_url',
        canonicalUrl,
        fingerprint,
      };
    }
  }

  // Layer 3: Normalized (company, title) SHA-256 fingerprint
  if (fingerprint) {
    const fpId = index.byFingerprint.get(fingerprint);
    if (fpId) {
      return {
        isDuplicate: true,
        duplicateOfId: fpId,
        reason: 'company_title_fingerprint',
        canonicalUrl,
        fingerprint,
      };
    }
  }

  // Layer 4: Fuzzy title similarity (same company) + Description Jaccard (even confidential)
  const normCo = normalizeCompanyName(posting.company);
  const normTi = normalizeJobTitle(posting.title);
  const descTokens = tokenizeDescription(posting.description);

  for (const cand of index.recent) {
    if (
      normCo &&
      !GENERIC_COMPANIES.has(normCo) &&
      normCo === cand.normCompany &&
      normTi &&
      cand.normTitle
    ) {
      const ratio = titleSimilarity(normTi, cand.normTitle);
      if (ratio >= config.titleSimilarityThreshold) {
        return {
          isDuplicate: true,
          duplicateOfId: cand.id,
          reason: `fuzzy_title_same_company(${ratio.toFixed(2)})`,
          canonicalUrl,
          fingerprint,
        };
      }
    }

    if (
      descTokens.size >= config.minDescriptionWords &&
      cand.descTokens.size >= config.minDescriptionWords
    ) {
      const jacc = jaccardSimilarity(descTokens, cand.descTokens);
      if (jacc >= config.descriptionJaccardThreshold) {
        return {
          isDuplicate: true,
          duplicateOfId: cand.id,
          reason: `description_jaccard(${jacc.toFixed(2)})`,
          canonicalUrl,
          fingerprint,
        };
      }
    }
  }

  return {
    isDuplicate: false,
    duplicateOfId: null,
    reason: 'unique',
    canonicalUrl,
    fingerprint,
  };
}
