import type { JobModality, NormalizedJobPosting } from '../../../types/jobs';
import {
  fetchJsonWithTimeout,
  htmlToPlainText,
  inferModality,
  type JobScraper,
  type ScraperRuntimeConfig,
} from './base';

// --- 5. Get on Board (Chile / LATAM public API v0) ---
export const DEFAULT_GETONBOARD_CATEGORIES = [
  'programming',
  'sysadmin-devops-qa',
  'data-science-analytics',
  'cybersecurity',
] as const;

export function parseGetOnBoardPayload(payload: {
  data?: Array<Record<string, unknown>>;
}): NormalizedJobPosting[] {
  const postings: NormalizedJobPosting[] = [];
  for (const item of payload.data ?? []) {
    const extId = String(item.id ?? '').trim();
    const attrs = (item.attributes as Record<string, unknown> | undefined) ?? {};
    const links = (item.links as Record<string, unknown> | undefined) ?? {};
    const title = String(attrs.title ?? '').trim();
    const url = String(links.public_url ?? `https://www.getonbrd.com/jobs/${extId}`).trim();
    if (!extId || !title) continue;

    let company = 'Desconocida';
    const compObj = attrs.company as
      | { data?: { attributes?: { name?: string } } }
      | undefined;
    if (compObj?.data?.attributes?.name) {
      company = compObj.data.attributes.name.trim();
    }

    const countries = Array.isArray(attrs.countries) ? attrs.countries.map(String) : [];
    const cities: string[] = [];
    if (Array.isArray(attrs.location_cities)) {
      cities.push(...attrs.location_cities.slice(0, 2).map(String));
    } else if (attrs.location_cities && typeof attrs.location_cities === 'object') {
      const cityData = (attrs.location_cities as { data?: Array<{ id?: string }> }).data ?? [];
      cities.push(...cityData.slice(0, 2).map((c) => String(c.id ?? '')).filter(Boolean));
    }
    const remoteZone = String(attrs.remote_zone ?? '').trim();
    const locParts = Array.from(new Set([...cities, ...countries.slice(0, 2)].filter(Boolean)));
    if (locParts.length === 0 && remoteZone) locParts.push(remoteZone);
    const location = locParts.join(', ') || 'LATAM / Remoto';

    const remoteMod = String(attrs.remote_modality ?? '').toLowerCase();
    let modality: JobModality = 'unspecified';
    if (remoteMod === 'fully_remote' || remoteMod === 'remote_local' || attrs.remote) {
      modality = 'remote';
    } else if (remoteMod === 'hybrid') {
      modality = 'hybrid';
    } else {
      modality = inferModality(remoteMod, location);
    }

    const minSal = attrs.min_salary;
    const maxSal = attrs.max_salary;
    let salary: string | null = null;
    if (minSal && maxSal) salary = `USD ${minSal} - ${maxSal}`;
    else if (minSal) salary = `USD ${minSal}+`;
    else if (maxSal) salary = `Hasta USD ${maxSal}`;

    const description = [
      htmlToPlainText(attrs.description),
      htmlToPlainText(attrs.functions),
      htmlToPlainText(attrs.desirable),
    ]
      .filter(Boolean)
      .join('\n\n');

    const pubRaw = attrs.published_at;
    const publishedAt =
      typeof pubRaw === 'number'
        ? new Date(pubRaw * 1000).toISOString()
        : String(pubRaw ?? new Date().toISOString());

    postings.push({
      portal: 'getonboard',
      external_id: extId,
      url,
      title,
      company,
      location,
      modality,
      description,
      published_at: publishedAt,
      salary,
      is_ats_direct: false,
      raw_metadata: {
        category: attrs.category_name ?? null,
        seniority: attrs.seniority ?? null,
      },
    });
  }
  return postings;
}

export class GetOnBoardScraper implements JobScraper {
  readonly name = 'getonboard';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 300;
  private readonly categories: readonly string[];

  constructor(categories: readonly string[] = DEFAULT_GETONBOARD_CATEGORIES) {
    this.categories = categories;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const seen = new Set<string>();
    const results: NormalizedJobPosting[] = [];
    for (const cat of this.categories) {
      try {
        const url = `https://www.getonbrd.com/api/v0/categories/${encodeURIComponent(cat)}/jobs?per_page=50&page=1&expand=["company"]`;
        const data = await fetchJsonWithTimeout<{ data?: Array<Record<string, unknown>> }>(
          url,
          runtime
        );
        for (const job of parseGetOnBoardPayload(data)) {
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

// --- 6. Trabajando.cl (public search API) ---
export const DEFAULT_TRABAJANDO_KEYWORDS = ['desarrollador', 'soporte', 'analista'] as const;

export function parseTrabajandoPayload(payload: Record<string, unknown>): NormalizedJobPosting[] {
  const rawList = (payload.ofertas ?? payload.data ?? payload.items ?? []) as Array<
    Record<string, unknown>
  >;
  if (!Array.isArray(rawList)) return [];

  const postings: NormalizedJobPosting[] = [];
  for (const item of rawList) {
    const extId = String(item.idOferta ?? item.id ?? '').trim();
    const title = String(item.nombreCargo ?? item.titulo ?? item.title ?? '').trim();
    if (!extId || !title) continue;

    const apiSlug = String(item.urlOferta ?? item.slug ?? '').trim();
    const url = apiSlug.startsWith('http')
      ? apiSlug
      : apiSlug
        ? `https://www.trabajando.cl/trabajo-empleo/trabajo/${apiSlug.replace(/^\/+/, '')}`
        : `https://www.trabajando.cl/trabajo-empleo/trabajo/${extId}`;

    const company = String(
      item.nombreEmpresa ?? item.empresa ?? 'Empresa Confidencial'
    ).trim();
    const locParts = [item.nombreComuna, item.nombreRegion, 'Chile'].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    );
    const location = locParts.join(', ') || 'Chile';
    const modalityRaw = String(item.nombreModalidad ?? item.modalidad ?? '');
    const description = htmlToPlainText(item.descripcion ?? item.resumen ?? '');
    const publishedAt = String(
      item.fechaPublicacion ?? item.fechaPublicacionISO ?? new Date().toISOString()
    );
    const salary = item.sueldo ? String(item.sueldo).trim() : null;

    postings.push({
      portal: 'trabajando',
      external_id: extId,
      url,
      title,
      company,
      location,
      modality: inferModality(modalityRaw, location, title),
      description,
      published_at: publishedAt,
      salary,
      is_ats_direct: false,
      raw_metadata: { modalidad: modalityRaw || null },
    });
  }
  return postings;
}

export class TrabajandoScraper implements JobScraper {
  readonly name = 'trabajando';
  readonly isAtsDirect = false;
  readonly pollIntervalSeconds = 600;
  private readonly keywords: readonly string[];

  constructor(keywords: readonly string[] = DEFAULT_TRABAJANDO_KEYWORDS) {
    this.keywords = keywords;
  }

  async fetchJobs(runtime?: ScraperRuntimeConfig): Promise<NormalizedJobPosting[]> {
    const seen = new Set<string>();
    const results: NormalizedJobPosting[] = [];
    for (const kw of this.keywords) {
      try {
        const url = `https://www.trabajando.cl/api/searchjob?orden=FECHA_PUBLICACION&pagina=1&palabraClave=${encodeURIComponent(kw)}`;
        const data = await fetchJsonWithTimeout<Record<string, unknown>>(url, {
          ...runtime,
          headers: { Referer: 'https://www.trabajando.cl/' },
        });
        for (const job of parseTrabajandoPayload(data)) {
          if (!seen.has(job.external_id)) {
            seen.add(job.external_id);
            results.push(job);
          }
        }
      } catch {
        // Continue with next keyword
      }
    }
    return results;
  }
}
