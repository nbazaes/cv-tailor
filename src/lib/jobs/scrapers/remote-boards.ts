import type { NormalizedJobPosting } from '../../../types/jobs';
import {
  fetchJsonWithTimeout,
  fetchTextWithTimeout,
  htmlToPlainText,
  parseRssItems,
  type JobScraper,
  type ScraperRuntimeConfig,
} from './base';

// --- 7. Remotive ---
export function parseRemotivePayload(payload: {
  jobs?: Array<Record<string, unknown>>;
}): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.jobs ?? []) {
    const extId = String(item.id ?? '').trim();
    const title = String(item.title ?? '').trim();
    const url = String(item.url ?? '').trim();
    if (!extId || !title || !url) continue;

    postings.push({
      portal: 'remotive',
      external_id: extId,
      url,
      title,
      company: String(item.company_name ?? 'Unknown').trim(),
      location: String(item.candidate_required_location ?? 'Worldwide').trim(),
      modality: 'remote',
      salary: item.salary ? String(item.salary).trim() : null,
      description: htmlToPlainText(item.description),
      published_at: String(item.publication_date ?? new Date().toISOString()),
      is_ats_direct: false,
      raw_metadata: { category: item.category ?? null, tags: item.tags ?? [] },
    });
  }
  return postings;
}

export class RemotiveScraper implements JobScraper {
  readonly name = 'remotive';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 900;

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
      'https://remotive.com/api/remote-jobs?category=software-dev&limit=40',
      runtime
    );
    return parseRemotivePayload(data);
  }
}

// --- 8. Himalayas ---
export function parseHimalayasPayload(payload: {
  jobs?: Array<Record<string, unknown>>;
}): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.jobs ?? []) {
    const guid = String(item.guid ?? item.applicationLink ?? '').trim();
    const title = String(item.title ?? '').trim();
    const url = String(item.applicationLink ?? item.guid ?? '').trim();
    if (!guid || !title || !url) continue;

    const locs = Array.isArray(item.locationRestrictions)
      ? item.locationRestrictions.map(String).filter(Boolean)
      : [];
    const location = locs.length > 0 ? locs.join(', ') : 'Worldwide';

    const minSal = item.minSalary;
    const maxSal = item.maxSalary;
    const currency = String(item.currency ?? 'USD');
    const salary =
      minSal && maxSal ? `${currency} ${minSal} - ${maxSal}` : minSal ? `${currency} ${minSal}+` : null;

    const pubDate =
      typeof item.pubDate === 'number'
        ? new Date(item.pubDate * 1000).toISOString()
        : String(item.pubDate ?? new Date().toISOString());

    postings.push({
      portal: 'himalayas',
      external_id: guid,
      url,
      title,
      company: String(item.companyName ?? 'Unknown').trim(),
      location,
      modality: 'remote',
      salary,
      description: htmlToPlainText(item.description ?? item.excerpt),
      published_at: pubDate,
      is_ats_direct: false,
      raw_metadata: { categories: item.categories ?? [] },
    });
  }
  return postings;
}

export class HimalayasScraper implements JobScraper {
  readonly name = 'himalayas';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 900;

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
      'https://himalayas.app/jobs/api?limit=50',
      runtime
    );
    return parseHimalayasPayload(data);
  }
}

// --- 9. We Work Remotely (RSS) ---
export const DEFAULT_WWR_CATEGORIES = [
  'remote-full-stack-programming-jobs',
  'remote-back-end-programming-jobs',
  'remote-front-end-programming-jobs',
  'remote-devops-sysadmin-jobs',
] as const;

export function parseWeWorkRemotelyRss(xmlText: string): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of parseRssItems(xmlText)) {
    const link = item.link || item.guid;
    if (!item.title || !link) continue;

    // WWR titles typically follow "Company: Role Title"
    const sepIdx = item.title.indexOf(':');
    const company = sepIdx > 0 ? item.title.slice(0, sepIdx).trim() : 'Unknown';
    const title = sepIdx > 0 ? item.title.slice(sepIdx + 1).trim() : item.title.trim();

    postings.push({
      portal: 'weworkremotely',
      external_id: item.guid || link,
      url: link,
      title,
      company,
      location: item.region || 'Anywhere in the World',
      modality: 'remote',
      description: htmlToPlainText(item.description),
      published_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
      is_ats_direct: false,
      raw_metadata: { category: item.category || null },
    });
  }
  return postings;
}

export class WeWorkRemotelyScraper implements JobScraper {
  readonly name = 'weworkremotely';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 900;
  private readonly categories: readonly string[];

  constructor(categories: readonly string[] = DEFAULT_WWR_CATEGORIES) {
    this.categories = categories;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const seen = new Set<string>();
    const results: NormalizedJobPosting[] = [];
    for (const cat of this.categories) {
      try {
        const xml = await fetchTextWithTimeout(
          `https://weworkremotely.com/categories/${encodeURIComponent(cat)}.rss`,
          runtime
        );
        for (const job of parseWeWorkRemotelyRss(xml)) {
          if (!seen.has(job.external_id)) {
            seen.add(job.external_id);
            results.push(job);
          }
        }
      } catch {
        // Continue with next category
      }
    }
    return results;
  }
}

// --- 10. RemoteOK ---
export function parseRemoteOkPayload(payload: Array<Record<string, unknown>>): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload ?? []) {
    // First element in RemoteOK API is legal metadata (no position/id)
    const extId = String(item.id ?? item.slug ?? '').trim();
    const title = String(item.position ?? '').trim();
    const url = String(item.url ?? item.apply_url ?? '').trim();
    if (!extId || !title || !url) continue;

    const minSal = item.salary_min;
    const maxSal = item.salary_max;
    const salary =
      minSal && maxSal ? `USD ${minSal} - ${maxSal}` : minSal ? `USD ${minSal}+` : null;

    postings.push({
      portal: 'remoteok',
      external_id: extId,
      url,
      title,
      company: String(item.company ?? 'Unknown').trim(),
      location: String(item.location ?? 'Worldwide').trim() || 'Worldwide',
      modality: 'remote',
      salary,
      description: htmlToPlainText(item.description),
      published_at: String(item.date ?? new Date().toISOString()),
      is_ats_direct: false,
      raw_metadata: { tags: item.tags ?? [] },
    });
  }
  return postings.slice(0, 60);
}

export class RemoteOkScraper implements JobScraper {
  readonly name = 'remoteok';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 900;

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const data = await fetchJsonWithTimeout<Array<Record<string, unknown>>>(
      'https://remoteok.com/api',
      runtime
    );
    return Array.isArray(data) ? parseRemoteOkPayload(data) : [];
  }
}

// --- 11. Jobicy ---
export function parseJobicyPayload(payload: {
  jobs?: Array<Record<string, unknown>>;
}): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.jobs ?? []) {
    const extId = String(item.id ?? '').trim();
    const title = String(item.jobTitle ?? '').trim();
    const url = String(item.url ?? '').trim();
    if (!extId || !title || !url) continue;

    const minSal = item.annualSalaryMin;
    const maxSal = item.annualSalaryMax;
    const currency = String(item.salaryCurrency ?? 'USD');
    const salary =
      minSal && maxSal ? `${currency} ${minSal} - ${maxSal}` : null;

    postings.push({
      portal: 'jobicy',
      external_id: extId,
      url,
      title,
      company: String(item.companyName ?? 'Unknown').trim(),
      location: String(item.jobGeo ?? 'Anywhere').trim(),
      modality: 'remote',
      salary,
      description: htmlToPlainText(item.jobDescription ?? item.jobExcerpt),
      published_at: String(item.pubDate ?? new Date().toISOString()),
      is_ats_direct: false,
      raw_metadata: { level: item.jobLevel ?? null, industry: item.jobIndustry ?? [] },
    });
  }
  return postings;
}

export class JobicyScraper implements JobScraper {
  readonly name = 'jobicy';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 900;

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const seen = new Set<string>();
    const results: NormalizedJobPosting[] = [];
    for (const geo of ['latam', 'anywhere']) {
      try {
        const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
          `https://jobicy.com/api/v2/remote-jobs?count=30&geo=${geo}&industry=dev`,
          runtime
        );
        for (const job of parseJobicyPayload(data)) {
          if (!seen.has(job.external_id)) {
            seen.add(job.external_id);
            results.push(job);
          }
        }
      } catch {
        // Continue with next geo
      }
    }
    return results;
  }
}

// --- 12. Working Nomads ---
export function parseWorkingNomadsPayload(
  payload: Array<Record<string, unknown>>
): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload ?? []) {
    const url = String(item.url ?? '').trim();
    const title = String(item.title ?? '').trim();
    if (!url || !title) continue;

    const category = String(item.category_name ?? '');
    if (
      category &&
      !['Development', 'System Administration', 'Data'].some((allowed) =>
        category.toLowerCase().includes(allowed.toLowerCase())
      )
    ) {
      continue;
    }

    postings.push({
      portal: 'workingnomads',
      external_id: url,
      url,
      title,
      company: String(item.company_name ?? 'Unknown').trim(),
      location: String(item.location ?? 'Anywhere').trim() || 'Anywhere',
      modality: 'remote',
      description: htmlToPlainText(item.description),
      published_at: String(item.pub_date ?? new Date().toISOString()),
      is_ats_direct: false,
      raw_metadata: { category, tags: item.tags ?? '' },
    });
  }
  return postings.slice(0, 60);
}

export class WorkingNomadsScraper implements JobScraper {
  readonly name = 'workingnomads';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 900;

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const data = await fetchJsonWithTimeout<Array<Record<string, unknown>>>(
      'https://www.workingnomads.com/api/exposed_jobs/',
      runtime
    );
    return Array.isArray(data) ? parseWorkingNomadsPayload(data) : [];
  }
}
