export type ExtractionMethod = 'selection' | 'adapter' | 'jsonld' | 'semantic';

export interface DomExtractedJob {
  ok: boolean;
  title: string;
  company: string;
  url: string;
  location: string;
  description: string;
  sourceBoard?: string;
  extractionMethod: ExtractionMethod;
}

/**
 * Self-contained DOM extractor safe to pass directly to `chrome.scripting.executeScript({ func })`.
 * Do NOT reference module-level helpers from inside this function so Chrome's serialization works cleanly.
 */
export function extractJobFromDocument(): DomExtractedJob {
  const TRACKING_PARAMS = [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_term',
    'utm_content',
    'fbclid',
    'gclid',
    'mc_cid',
    'mc_eid',
    'trk',
    'trkInfo',
    'refId',
    'trackingId',
  ];

  const cleanUrl = (rawHref: string): string => {
    try {
      const parsed = new URL(rawHref);
      for (const param of TRACKING_PARAMS) {
        parsed.searchParams.delete(param);
      }
      return parsed.toString();
    } catch {
      return rawHref;
    }
  };

  const normalizeText = (raw: string | null | undefined): string => {
    if (!raw) return '';
    return raw
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  };

  const normalizeLine = (raw: string | null | undefined): string => {
    if (!raw) return '';
    return raw.replace(/\s+/g, ' ').trim();
  };

  const firstText = (selectors: string[]): string => {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const text = normalizeLine(el.textContent);
        if (text) return text;
      }
    }
    return '';
  };

  const firstBlockText = (selectors: string[]): string => {
    for (const sel of selectors) {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (el) {
        const raw = typeof el.innerText === 'string' && el.innerText.trim()
          ? el.innerText
          : el.textContent || '';
        const text = normalizeText(raw);
        if (text.length >= 40) return text;
      }
    }
    return '';
  };

  const htmlToText = (html: string): string => {
    const template = document.createElement('template');
    template.innerHTML = html;
    template.content.querySelectorAll('script, style, noscript').forEach((n) => n.remove());
    return normalizeText(template.content.textContent || '');
  };

  const parseJsonLdJob = (): {
    title?: string;
    company?: string;
    location?: string;
    description?: string;
  } | null => {
    const scripts = Array.from(document.querySelectorAll('script[type="application/ld+json"]'));
    const stack: unknown[] = [];
    for (const script of scripts) {
      const raw = script.textContent?.trim();
      if (!raw) continue;
      try {
        stack.push(JSON.parse(raw));
      } catch {
        // Ignore malformed JSON-LD blocks
      }
    }

    while (stack.length > 0) {
      const current = stack.pop();
      if (!current || typeof current !== 'object') continue;
      if (Array.isArray(current)) {
        for (const item of current) stack.push(item);
        continue;
      }

      const obj = current as Record<string, unknown>;
      if (Array.isArray(obj['@graph'])) {
        for (const item of obj['@graph']) stack.push(item);
      }

      const typeVal = obj['@type'];
      const isJobPosting =
        typeVal === 'JobPosting' ||
        (Array.isArray(typeVal) && typeVal.includes('JobPosting'));

      if (isJobPosting) {
        const title = typeof obj.title === 'string' ? normalizeLine(obj.title) : '';
        const rawOrg = obj.hiringOrganization as Record<string, unknown> | string | undefined;
        const company =
          typeof rawOrg === 'string'
            ? normalizeLine(rawOrg)
            : typeof rawOrg?.name === 'string'
              ? normalizeLine(rawOrg.name)
              : '';
        const rawDesc = typeof obj.description === 'string' ? obj.description : '';
        const description = rawDesc.includes('<') ? htmlToText(rawDesc) : normalizeText(rawDesc);

        let location = '';
        const jobLoc = Array.isArray(obj.jobLocation) ? obj.jobLocation[0] : obj.jobLocation;
        if (jobLoc && typeof jobLoc === 'object') {
          const addr = (jobLoc as Record<string, unknown>).address as
            | Record<string, unknown>
            | string
            | undefined;
          if (typeof addr === 'string') {
            location = normalizeLine(addr);
          } else if (addr && typeof addr === 'object') {
            location = [addr.addressLocality, addr.addressRegion, addr.addressCountry]
              .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
              .map((part) => part.trim())
              .join(', ');
          }
        }

        if (description.length >= 40 || title) {
          return { title, company, location, description };
        }
      }
    }

    return null;
  };

  const url = cleanUrl(window.location.href);
  const host = window.location.hostname.toLowerCase();

  // 1. Site-specific adapters (high precision even behind login walls)
  interface AdapterSpec {
    match: boolean;
    board: string;
    title: string[];
    company: string[];
    location: string[];
    description: string[];
  }

  const adapters: AdapterSpec[] = [
    {
      match: host.includes('linkedin.com'),
      board: 'LinkedIn',
      title: [
        '.job-details-jobs-unified-top-card__job-title h1',
        '.job-details-jobs-unified-top-card__job-title',
        '.jobs-unified-top-card__job-title',
        'h1.t-24',
        'h1',
      ],
      company: [
        '.job-details-jobs-unified-top-card__company-name a',
        '.job-details-jobs-unified-top-card__company-name',
        '.jobs-unified-top-card__company-name a',
        '.jobs-unified-top-card__company-name',
      ],
      location: [
        '.job-details-jobs-unified-top-card__primary-description-container .tvm__text',
        '.jobs-unified-top-card__bullet',
      ],
      description: [
        '#job-details',
        '.jobs-description__content',
        '.jobs-box__html-content',
        '.description__text',
      ],
    },
    {
      match: host.includes('indeed.com'),
      board: 'Indeed',
      title: [
        'h1[data-testid="jobsearch-JobInfoHeader-title"]',
        '.jobsearch-JobInfoHeader-title',
        'h1',
      ],
      company: [
        '[data-testid="inlineHeader-companyName"] a',
        '[data-testid="inlineHeader-companyName"]',
        '[data-company-name="true"]',
      ],
      location: [
        '[data-testid="inlineHeader-companyLocation"]',
        '[data-testid="job-location"]',
      ],
      description: ['#jobDescriptionText', '.jobsearch-jobDescriptionText'],
    },
    {
      match: host.includes('getonbrd.com'),
      board: 'Get on Board',
      title: ['h1[itemprop="title"]', '.gb-results-list__title', 'h1'],
      company: ['[itemprop="hiringOrganization"] [itemprop="name"]', '.gb-company-name', 'h1 + div a'],
      location: ['[itemprop="jobLocation"]', '.gb-job-location'],
      description: ['#job-body', '[itemprop="description"]', '.gb-job-body'],
    },
    {
      match: host.includes('chiletrabajos.cl'),
      board: 'Chiletrabajos',
      title: ['h1.title', 'h1'],
      company: ['.company-name', '.job-company', 'h2.meta a'],
      location: ['.location', '.job-location'],
      description: ['.job-description', '.description', '#job-description', 'article'],
    },
    {
      match: host.includes('trabajando.cl'),
      board: 'Trabajando.cl',
      title: ['h1[data-testid="job-title"]', 'h1'],
      company: ['[data-testid="company-name"]', '.company-name'],
      location: ['[data-testid="job-location"]', '.job-location'],
      description: ['[data-testid="job-description"]', '.job-description', 'main'],
    },
    {
      match: host.includes('computrabajo.com') || host.includes('computrabajo.cl'),
      board: 'Computrabajo',
      title: ['h1.title_offer', 'h1'],
      company: ['.company_name', 'a.dIB.fs16'],
      location: ['.location_offer'],
      description: ['.box_detail', '[div_offer_detail]', 'div[itemprop="description"]'],
    },
    {
      match: host.includes('greenhouse.io'),
      board: 'Greenhouse',
      title: ['h1.app-title', 'h1.section-header', 'h1'],
      company: ['.company-name', 'meta[property="og:site_name"]'],
      location: ['.location'],
      description: ['#content', '.job__description', 'main'],
    },
    {
      match: host.includes('lever.co'),
      board: 'Lever',
      title: ['.posting-headline h2', 'h1'],
      company: ['.main-header-logo img'],
      location: ['.posting-categories .location'],
      description: ['[data-qa="job-description"]', '.posting-page .content', 'main'],
    },
    {
      match: host.includes('myworkdayjobs.com'),
      board: 'Workday',
      title: ['h2[data-automation-id="jobPostingHeader"]', 'h1'],
      company: ['[data-automation-id="companyName"]'],
      location: ['[data-automation-id="locations"]'],
      description: ['[data-automation-id="jobPostingDescription"]', 'main'],
    },
    {
      match: host.includes('ashbyhq.com'),
      board: 'Ashby',
      title: ['h1'],
      company: ['header img[alt]'],
      location: ['[class*="location"]'],
      description: ['[class*="job-posting-brief"]', 'main'],
    },
  ];

  let title = '';
  let company = '';
  let location = '';
  let description = '';
  let sourceBoard: string | undefined;
  let extractionMethod: ExtractionMethod = 'semantic';

  const matchedAdapter = adapters.find((a) => a.match);
  if (matchedAdapter) {
    sourceBoard = matchedAdapter.board;
    title = firstText(matchedAdapter.title);
    company = firstText(matchedAdapter.company);
    location = firstText(matchedAdapter.location);
    description = firstBlockText(matchedAdapter.description);
    if (description.length >= 40) {
      extractionMethod = 'adapter';
    }
  }

  // 2. JSON-LD JobPosting enrichment / fallback
  const jsonLd = parseJsonLdJob();
  if (jsonLd) {
    if (!title && jsonLd.title) title = jsonLd.title;
    if (!company && jsonLd.company) company = jsonLd.company;
    if (!location && jsonLd.location) location = jsonLd.location;
    if (description.length < 40 && jsonLd.description && jsonLd.description.length >= 40) {
      description = jsonLd.description;
      extractionMethod = 'jsonld';
    }
  }

  // 3. User text selection overrides description if user explicitly highlighted >= 40 chars
  const selectionText = normalizeText(window.getSelection?.()?.toString() || '');
  if (selectionText.length >= 40) {
    description = selectionText;
    extractionMethod = 'selection';
  }

  // 4. Generic semantic fallback
  if (!title) {
    title =
      firstText(['main h1', 'article h1', 'h1']) ||
      normalizeLine(document.title.split(/\s*[|–—-]\s*/)[0]);
  }
  if (!company) {
    const ogSite = document
      .querySelector('meta[property="og:site_name"]')
      ?.getAttribute('content');
    if (ogSite) company = normalizeLine(ogSite);
  }
  if (description.length < 40) {
    const candidate = (document.querySelector('main') ||
      document.querySelector('article') ||
      document.body) as HTMLElement | null;
    if (candidate) {
      const clone = candidate.cloneNode(true) as HTMLElement;
      clone
        .querySelectorAll('nav, header, footer, aside, script, style, noscript, svg, button')
        .forEach((n) => n.remove());
      const text = normalizeText(clone.textContent || '');
      if (text.length >= 40) {
        description = text.slice(0, 14000);
        extractionMethod = 'semantic';
      }
    }
  }

  return {
    ok: description.length >= 40,
    title: title.slice(0, 160),
    company: company.slice(0, 120),
    url,
    location: location.slice(0, 120),
    description: description.slice(0, 16000),
    sourceBoard,
    extractionMethod,
  };
}
