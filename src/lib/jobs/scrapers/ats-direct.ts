import type { NormalizedJobPosting } from '../../../types/jobs';
import {
  fetchJsonWithTimeout,
  htmlToPlainText,
  inferModality,
  type JobScraper,
  type ScraperRuntimeConfig,
} from './base';

// --- 1. Greenhouse ---
export const DEFAULT_GREENHOUSE_BOARDS = [
  'fintual',
  'kushki',
  'platanus',
  'buk',
  'simpliroute',
  'gitlab',
] as const;

export function parseGreenhousePayload(
  board: string,
  payload: { jobs?: Array<Record<string, unknown>> }
): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.jobs ?? []) {
    const id = String(item.id ?? '').trim();
    const title = String(item.title ?? '').trim();
    const url = String(item.absolute_url ?? '').trim();
    if (!id || !title || !url) continue;

    const locObj = item.location as { name?: string } | undefined;
    const location = String(locObj?.name ?? 'Remote').trim();
    const description = htmlToPlainText(item.content);
    const updatedAt = String(item.updated_at ?? item.first_published ?? new Date().toISOString());

    postings.push({
      portal: 'greenhouse',
      external_id: `${board}:${id}`,
      url,
      title,
      company: board.charAt(0).toUpperCase() + board.slice(1),
      location,
      modality: inferModality(location, title),
      description,
      published_at: updatedAt,
      is_ats_direct: true,
      raw_metadata: { board },
    });
  }
  return postings;
}

export class GreenhouseScraper implements JobScraper {
  readonly name = 'greenhouse';
  readonly isAtsDirect = true;
  readonly pollIntervalSeconds = 600;
  private readonly boards: readonly string[];

  constructor(boards: readonly string[] = DEFAULT_GREENHOUSE_BOARDS) {
    this.boards = boards;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const results: NormalizedJobPosting[] = [];
    for (const board of this.boards) {
      try {
        const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
          `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`,
          runtime
        );
        results.push(...parseGreenhousePayload(board, data));
      } catch {
        // Continue with remaining boards
      }
    }
    return results;
  }
}

// --- 2. Lever ---
export const DEFAULT_LEVER_COMPANIES = ['kavak', 'bitso', 'belvo'] as const;

export function parseLeverPayload(
  company: string,
  payload: Array<Record<string, unknown>>
): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload ?? []) {
    const id = String(item.id ?? '').trim();
    const title = String(item.text ?? '').trim();
    const url = String(item.hostedUrl ?? item.applyUrl ?? '').trim();
    if (!id || !title || !url) continue;

    const categories = (item.categories as Record<string, unknown> | undefined) ?? {};
    const location = String(categories.location ?? 'Remote').trim();
    const workplaceType = String(item.workplaceType ?? '').trim();
    const descPlain = String(item.descriptionPlain ?? '').trim() || htmlToPlainText(item.description);
    const createdAtMs = typeof item.createdAt === 'number' ? item.createdAt : Date.now();

    postings.push({
      portal: 'lever',
      external_id: `${company}:${id}`,
      url,
      title,
      company: company.charAt(0).toUpperCase() + company.slice(1),
      location,
      modality: inferModality(workplaceType, location, title),
      description: descPlain,
      published_at: new Date(createdAtMs).toISOString(),
      is_ats_direct: true,
      raw_metadata: { company, team: categories.team ?? null },
    });
  }
  return postings;
}

export class LeverScraper implements JobScraper {
  readonly name = 'lever';
  readonly isAtsDirect = true;
  readonly pollIntervalSeconds = 600;
  private readonly companies: readonly string[];

  constructor(companies: readonly string[] = DEFAULT_LEVER_COMPANIES) {
    this.companies = companies;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const results: NormalizedJobPosting[] = [];
    for (const company of this.companies) {
      try {
        const data = await fetchJsonWithTimeout<Array<Record<string, unknown>>>(
          `https://api.lever.co/v0/postings/${encodeURIComponent(company)}?mode=json`,
          runtime
        );
        if (Array.isArray(data)) {
          results.push(...parseLeverPayload(company, data));
        }
      } catch {
        // Continue with remaining companies
      }
    }
    return results;
  }
}

// --- 3. Ashby ---
export const DEFAULT_ASHBY_COMPANIES = ['deel', 'linear', 'vercel'] as const;

export function parseAshbyPayload(
  company: string,
  payload: { jobs?: Array<Record<string, unknown>> }
): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.jobs ?? []) {
    const id = String(item.id ?? '').trim();
    const title = String(item.title ?? '').trim();
    const url = String(item.jobUrl ?? item.applyUrl ?? '').trim();
    if (!id || !title || !url) continue;

    const location = String(item.location ?? 'Remote').trim();
    const isRemote = Boolean(item.isRemote);
    const workplaceType = String(item.workplaceType ?? '');
    const description =
      String(item.descriptionPlain ?? '').trim() || htmlToPlainText(item.descriptionHtml);
    const publishedAt = String(item.publishedAt ?? new Date().toISOString());

    postings.push({
      portal: 'ashby',
      external_id: `${company}:${id}`,
      url,
      title,
      company: company.charAt(0).toUpperCase() + company.slice(1),
      location,
      modality: isRemote ? 'remote' : inferModality(workplaceType, location, title),
      description,
      published_at: publishedAt,
      is_ats_direct: true,
      raw_metadata: { company, department: item.department ?? null },
    });
  }
  return postings;
}

export class AshbyScraper implements JobScraper {
  readonly name = 'ashby';
  readonly isAtsDirect = true;
  readonly pollIntervalSeconds = 600;
  private readonly companies: readonly string[];

  constructor(companies: readonly string[] = DEFAULT_ASHBY_COMPANIES) {
    this.companies = companies;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const results: NormalizedJobPosting[] = [];
    for (const company of this.companies) {
      try {
        const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
          `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(company)}`,
          runtime
        );
        results.push(...parseAshbyPayload(company, data));
      } catch {
        // Continue with remaining companies
      }
    }
    return results;
  }
}

// --- 4. Workable ---
export function parseWorkablePayload(
  company: string,
  payload: { jobs?: Array<Record<string, unknown>> }
): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.jobs ?? []) {
    const shortcode = String(item.shortcode ?? item.id ?? '').trim();
    const title = String(item.title ?? '').trim();
    const url = String(item.url ?? item.application_url ?? '').trim();
    if (!shortcode || !title || !url) continue;

    const locParts = [item.city, item.state, item.country]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    const location = locParts.join(', ') || (item.telecommuting ? 'Remote' : 'Unspecified');
    const publishedAt = String(item.published_on ?? new Date().toISOString());

    postings.push({
      portal: 'workable',
      external_id: `${company}:${shortcode}`,
      url,
      title,
      company: company.charAt(0).toUpperCase() + company.slice(1),
      location,
      modality: item.telecommuting ? 'remote' : inferModality(location, title),
      description: htmlToPlainText(item.description ?? ''),
      published_at: publishedAt,
      is_ats_direct: true,
      raw_metadata: { company, department: item.department ?? null },
    });
  }
  return postings;
}

export class WorkableScraper implements JobScraper {
  readonly name = 'workable';
  readonly isAtsDirect = true;
  readonly pollIntervalSeconds = 900;
  private readonly companies: readonly string[];

  constructor(companies: readonly string[] = []) {
    this.companies = companies;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const results: NormalizedJobPosting[] = [];
    for (const company of this.companies) {
      try {
        const data = await fetchJsonWithTimeout<{ jobs?: Array<Record<string, unknown>> }>(
          `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(company)}`,
          runtime
        );
        results.push(...parseWorkablePayload(company, data));
      } catch {
        // Continue with remaining companies
      }
    }
    return results;
  }
}
