export type ChileAdapterId =
  | 'getonbrd'
  | 'chiletrabajos'
  | 'mipleo'
  | 'bne'
  | 'trabajando'
  | 'computrabajo';

export interface AdapterExtractedData {
  title?: string;
  company?: string;
  description?: string;
  location?: string;
  isExpired?: boolean;
  originalJobUrl?: string;
}

export interface ChileAdapterHelpers {
  stripHtmlToText: (html: string) => string;
  extractJsonLd: (html: string) => AdapterExtractedData | null;
}

export interface ChileSiteAdapter {
  id: ChileAdapterId;
  label: string;
  matches: (url: URL) => boolean;
  isSearchListingUrl?: (url: URL) => boolean;
  normalizeUrl?: (url: URL) => URL;
  extractFromHtml?: (html: string, helpers: ChileAdapterHelpers) => AdapterExtractedData | null;
}

const TRACKING_QUERY_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'source',
];

export function stripTrackingParams(url: URL): URL {
  const next = new URL(url.toString());
  for (const param of TRACKING_QUERY_PARAMS) {
    next.searchParams.delete(param);
  }
  return next;
}

const CONFIDENTIAL_COMPANY_RE =
  /^(?:empresa\s+confidencial|confidencial|confidential(?:\s+company)?|importante\s+empresa(?:\s+del\s+rubro.*)?|an[oó]nim[oa]|no\s+especificada?|sin\s+informaci[oó]n|n\/a|-+)$/i;

export function sanitizeCompanyName(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length < 2) return undefined;
  if (CONFIDENTIAL_COMPANY_RE.test(cleaned)) return undefined;
  return cleaned;
}

export function cleanBoardTitle(raw?: string, boardLabel?: string): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;

  if (boardLabel) {
    const escaped = boardLabel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    cleaned = cleaned.replace(new RegExp(`\\s*[|\\-–—·]\\s*${escaped}(?:\\s+Chile)?$`, 'i'), '').trim();
  }

  cleaned = cleaned
    .replace(/\s*[|\-–—·]\s*(?:Get on Board|Chiletrabajos|Mipleo|BNE|Bolsa Nacional de Empleo|Trabajando(?:\.cl)?|Computrabajo(?:\s+Chile)?)$/i, '')
    .trim();

  return cleaned || undefined;
}

function pickFirstString(rec: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = rec[key];
    if (typeof val === 'string' && val.trim()) {
      return val.trim();
    }
  }
  return undefined;
}

function looksLikeJobRecord(rec: Record<string, unknown>): boolean {
  const title = pickFirstString(rec, [
    'titulo',
    'puesto',
    'nombreOferta',
    'nombreCargo',
    'cargo',
    'jobTitle',
    'title',
  ]);
  const desc = pickFirstString(rec, [
    'descripcion',
    'descripcionOferta',
    'descripcionCargo',
    'detalle',
    'funciones',
    'description',
  ]);
  return Boolean(title && desc && desc.length >= 60);
}

function findJobObjectDeep(node: unknown, depth = 0): Record<string, unknown> | null {
  if (depth > 8 || !node || typeof node !== 'object') return null;

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobObjectDeep(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  const rec = node as Record<string, unknown>;
  if (looksLikeJobRecord(rec)) {
    return rec;
  }

  for (const value of Object.values(rec)) {
    if (value && typeof value === 'object') {
      const found = findJobObjectDeep(value, depth + 1);
      if (found) return found;
    }
  }

  return null;
}

export function extractFromNextData(
  html: string,
  helpers: ChileAdapterHelpers
): AdapterExtractedData | null {
  const match = html.match(
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (!match?.[1]) return null;

  try {
    const parsed = JSON.parse(match[1].trim()) as unknown;
    const job = findJobObjectDeep(parsed);
    if (!job) return null;

    const rawTitle = pickFirstString(job, [
      'titulo',
      'puesto',
      'nombreOferta',
      'nombreCargo',
      'cargo',
      'jobTitle',
      'title',
    ]);
    const rawDesc = pickFirstString(job, [
      'descripcion',
      'descripcionOferta',
      'descripcionCargo',
      'detalle',
      'description',
    ]);
    if (!rawDesc) return null;

    let rawCompany = pickFirstString(job, [
      'nombreEmpresa',
      'razonSocial',
      'empresa',
      'companyName',
      'company',
    ]);
    if (!rawCompany && job.empresa && typeof job.empresa === 'object') {
      rawCompany = pickFirstString(job.empresa as Record<string, unknown>, [
        'nombre',
        'razonSocial',
        'name',
      ]);
    }

    const comuna = pickFirstString(job, ['comuna', 'nombreComuna', 'city', 'addressLocality']);
    const region = pickFirstString(job, ['region', 'nombreRegion', 'addressRegion']);
    const explicitLoc = pickFirstString(job, ['ubicacion', 'location', 'lugar']);
    const location =
      [comuna, region].filter(Boolean).join(', ') || explicitLoc || undefined;

    const extraParts: string[] = [];
    const reqs = pickFirstString(job, ['requisitos', 'requirements']);
    const funcs = pickFirstString(job, ['funciones', 'responsibilities']);
    const jornada = pickFirstString(job, ['jornada', 'tipoJornada', 'modalidad']);
    const salario = pickFirstString(job, ['salario', 'renta', 'sueldo', 'salary']);

    const sections: string[] = [];
    if (rawTitle) sections.push(helpers.stripHtmlToText(rawTitle));
    if (location) sections.push(`Ubicación: ${helpers.stripHtmlToText(location)}`);
    if (jornada) sections.push(`Jornada / Modalidad: ${helpers.stripHtmlToText(jornada)}`);
    if (salario) sections.push(`Renta: ${helpers.stripHtmlToText(salario)}`);
    sections.push(helpers.stripHtmlToText(rawDesc));
    if (funcs && !rawDesc.includes(funcs)) {
      extraParts.push(`Funciones:\n${helpers.stripHtmlToText(funcs)}`);
    }
    if (reqs && !rawDesc.includes(reqs)) {
      extraParts.push(`Requisitos:\n${helpers.stripHtmlToText(reqs)}`);
    }

    const fullDescription = [...sections, ...extraParts]
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n\n');

    if (fullDescription.length < 120) return null;

    return {
      title: rawTitle ? helpers.stripHtmlToText(rawTitle) : undefined,
      company: sanitizeCompanyName(rawCompany ? helpers.stripHtmlToText(rawCompany) : undefined),
      description: fullDescription.slice(0, 18_000),
      location: location ? helpers.stripHtmlToText(location) : undefined,
    };
  } catch {
    return null;
  }
}

function extractFirstHeading(html: string, helpers: ChileAdapterHelpers): string | undefined {
  const match = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (!match?.[1]) return undefined;
  const text = helpers.stripHtmlToText(match[1]);
  return text.length >= 3 ? text : undefined;
}

function extractLabeledContainer(
  html: string,
  pattern: RegExp,
  helpers: ChileAdapterHelpers
): string | undefined {
  const match = html.match(pattern);
  if (!match?.[1]) return undefined;
  const text = helpers.stripHtmlToText(match[1]);
  return text.length >= 120 ? text : undefined;
}

function extractChileLocationFromText(text: string): string | undefined {
  const match = text.match(
    /(?:ubicaci[oó]n|comuna|regi[oó]n|lugar)\s*[:\-]\s*([^\n]{3,70})/i
  );
  return match?.[1]?.trim() || undefined;
}

function getPathSegments(url: URL): string[] {
  return url.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
}

const getOnBoardAdapter: ChileSiteAdapter = {
  id: 'getonbrd',
  label: 'Get on Board',
  matches: (url) => {
    const h = url.hostname.toLowerCase();
    return h === 'getonbrd.com' || h.endsWith('.getonbrd.com') || h === 'getonbrd.cl' || h.endsWith('.getonbrd.cl');
  },
  isSearchListingUrl: (url) => {
    const segs = getPathSegments(url);
    if (segs.length === 0) return true;
    const first = segs[0].toLowerCase();
    if (first === 'jobs' || first === 'empleos') {
      if (segs.length <= 1) return true;
      // Category listing like /jobs/programming or /empleos/programacion (no job slug)
      if (segs.length === 2 && !segs[1].includes('-')) return true;
    }
    return false;
  },
  normalizeUrl: stripTrackingParams,
  extractFromHtml: (html, helpers) => {
    const ld = helpers.extractJsonLd(html);
    if (!ld) return null;
    return {
      ...ld,
      title: cleanBoardTitle(ld.title, 'Get on Board'),
      company: sanitizeCompanyName(ld.company),
    };
  },
};

const chiletrabajosAdapter: ChileSiteAdapter = {
  id: 'chiletrabajos',
  label: 'Chiletrabajos',
  matches: (url) => {
    const h = url.hostname.toLowerCase();
    return h === 'chiletrabajos.cl' || h.endsWith('.chiletrabajos.cl');
  },
  isSearchListingUrl: (url) => {
    const segs = getPathSegments(url);
    if (segs.length === 0) return true;
    const first = segs[0].toLowerCase();
    if (first === 'trabajo') {
      return segs.length < 2;
    }
    return (
      first === 'encuentra-un-empleo' ||
      first === 'trabajos' ||
      first === 'buscar' ||
      first === 'ofertas'
    );
  },
  normalizeUrl: stripTrackingParams,
  extractFromHtml: (html, helpers) => {
    const ld = helpers.extractJsonLd(html);
    if (ld) {
      return {
        ...ld,
        title: cleanBoardTitle(ld.title, 'Chiletrabajos'),
        company: sanitizeCompanyName(ld.company),
      };
    }
    const detailText = extractLabeledContainer(
      html,
      /<(?:div|section|article)\b[^>]*(?:id|class)=["'][^"']*(?:detalle[-_]?oferta|job[-_]?detail|job[-_]?description|descripcion[-_]?oferta|aviso[-_]?detalle)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|article)>/i,
      helpers
    );
    if (!detailText) return null;
    return {
      title: cleanBoardTitle(extractFirstHeading(html, helpers), 'Chiletrabajos'),
      description: detailText.slice(0, 18_000),
      location: extractChileLocationFromText(detailText),
    };
  },
};

const mipleoAdapter: ChileSiteAdapter = {
  id: 'mipleo',
  label: 'Mipleo',
  matches: (url) => {
    const h = url.hostname.toLowerCase();
    return h === 'mipleo.cl' || h.endsWith('.mipleo.cl');
  },
  isSearchListingUrl: (url) => {
    const segs = getPathSegments(url);
    if (segs.length === 0) return true;
    const first = segs[0].toLowerCase();
    if (segs.length === 1 && ['ofertas', 'empleos', 'trabajos', 'buscar'].includes(first)) {
      return true;
    }
    return false;
  },
  normalizeUrl: stripTrackingParams,
  extractFromHtml: (html, helpers) => {
    const ld = helpers.extractJsonLd(html);
    if (ld) {
      return {
        ...ld,
        title: cleanBoardTitle(ld.title, 'Mipleo'),
        company: sanitizeCompanyName(ld.company),
      };
    }
    const detailText = extractLabeledContainer(
      html,
      /<(?:div|section|article)\b[^>]*(?:id|class)=["'][^"']*(?:detalle[-_]?empleo|job[-_]?content|oferta[-_]?descripcion|descripcion[-_]?aviso)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|article)>/i,
      helpers
    );
    if (!detailText) return null;
    return {
      title: cleanBoardTitle(extractFirstHeading(html, helpers), 'Mipleo'),
      description: detailText.slice(0, 18_000),
      location: extractChileLocationFromText(detailText),
    };
  },
};

const bneAdapter: ChileSiteAdapter = {
  id: 'bne',
  label: 'BNE',
  matches: (url) => {
    const h = url.hostname.toLowerCase();
    return (
      h === 'bne.cl' ||
      h.endsWith('.bne.cl') ||
      h === 'bne.gob.cl' ||
      h.endsWith('.bne.gob.cl')
    );
  },
  isSearchListingUrl: (url) => {
    const segs = getPathSegments(url);
    if (segs.length === 0) return true;
    const first = segs[0].toLowerCase();
    if (first === 'oferta') {
      return segs.length < 2;
    }
    return ['ofertas', 'ofertas-empleo', 'busqueda', 'buscar'].includes(first);
  },
  normalizeUrl: stripTrackingParams,
  extractFromHtml: (html, helpers) => {
    const nextData = extractFromNextData(html, helpers);
    if (nextData) {
      return {
        ...nextData,
        title: cleanBoardTitle(nextData.title, 'BNE'),
        company: sanitizeCompanyName(nextData.company),
      };
    }
    const ld = helpers.extractJsonLd(html);
    if (ld) {
      return {
        ...ld,
        title: cleanBoardTitle(ld.title, 'BNE'),
        company: sanitizeCompanyName(ld.company),
      };
    }
    const detailText = extractLabeledContainer(
      html,
      /<(?:div|section|article)\b[^>]*(?:id|class)=["'][^"']*(?:detalle[-_]?oferta|oferta[-_]?detalle|bne[-_]?oferta)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|article)>/i,
      helpers
    );
    if (!detailText) return null;
    return {
      title: cleanBoardTitle(extractFirstHeading(html, helpers), 'BNE'),
      description: detailText.slice(0, 18_000),
      location: extractChileLocationFromText(detailText),
    };
  },
};

const trabajandoAdapter: ChileSiteAdapter = {
  id: 'trabajando',
  label: 'Trabajando.cl',
  matches: (url) => {
    const h = url.hostname.toLowerCase();
    return h === 'trabajando.cl' || h.endsWith('.trabajando.cl');
  },
  isSearchListingUrl: (url) => {
    if (url.searchParams.has('idaviso') || url.searchParams.has('id')) {
      return false;
    }
    const segs = getPathSegments(url);
    if (segs.length === 0) return true;
    const joined = segs.join('/').toLowerCase();
    // Listing paths without a numeric job ID or explicit detail slug
    if (
      (joined === 'trabajo-empleo' ||
        joined === 'trabajo-remoto' ||
        joined === 'empleos' ||
        joined === 'ofertas') &&
      !url.searchParams.has('idaviso')
    ) {
      return true;
    }
    return false;
  },
  normalizeUrl: stripTrackingParams,
  extractFromHtml: (html, helpers) => {
    const nextData = extractFromNextData(html, helpers);
    if (nextData) {
      return {
        ...nextData,
        title: cleanBoardTitle(nextData.title, 'Trabajando.cl'),
        company: sanitizeCompanyName(nextData.company),
      };
    }
    const ld = helpers.extractJsonLd(html);
    if (ld) {
      return {
        ...ld,
        title: cleanBoardTitle(ld.title, 'Trabajando.cl'),
        company: sanitizeCompanyName(ld.company),
      };
    }
    return null;
  },
};

const computrabajoAdapter: ChileSiteAdapter = {
  id: 'computrabajo',
  label: 'Computrabajo',
  matches: (url) => {
    const h = url.hostname.toLowerCase();
    return (
      h === 'cl.computrabajo.com' ||
      h === 'computrabajo.cl' ||
      h.endsWith('.computrabajo.cl')
    );
  },
  isSearchListingUrl: (url) => {
    const segs = getPathSegments(url);
    if (segs.length === 0) return true;
    const first = segs[0].toLowerCase();
    // Split-pane search results like /trabajo-de-desarrollador#ABC123 (hash never reaches server)
    if (first.startsWith('trabajo-de-') || first.startsWith('empleos-en-')) {
      return true;
    }
    if (first === 'ofertas-de-trabajo' && segs.length < 2) {
      return true;
    }
    return false;
  },
  normalizeUrl: stripTrackingParams,
  extractFromHtml: (html, helpers) => {
    const ld = helpers.extractJsonLd(html);
    if (ld) {
      return {
        ...ld,
        title: cleanBoardTitle(ld.title, 'Computrabajo'),
        company: sanitizeCompanyName(ld.company),
      };
    }
    return null;
  },
};

export const CHILE_SITE_ADAPTERS: readonly ChileSiteAdapter[] = [
  getOnBoardAdapter,
  chiletrabajosAdapter,
  mipleoAdapter,
  bneAdapter,
  trabajandoAdapter,
  computrabajoAdapter,
];

export function resolveChileAdapter(url: URL): ChileSiteAdapter | null {
  for (const adapter of CHILE_SITE_ADAPTERS) {
    if (adapter.matches(url)) {
      return adapter;
    }
  }
  return null;
}
