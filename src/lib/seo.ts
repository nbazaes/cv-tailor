import { BRAND_NAME, type Locale } from './i18n';

export const DEFAULT_SITE_URL = 'https://sastre.bazaes.cl';
export const OG_IMAGE_VERSION = '2';

export function buildOgImageUrl(origin: string, locale: Locale): string {
  const cleanOrigin = normalizeSiteOrigin(origin);
  return `${cleanOrigin}/${locale === 'es' ? 'og-es.png' : 'og-en.png'}?v=${OG_IMAGE_VERSION}`;
}

export interface HreflangAlternates {
  es: string;
  en: string;
  xDefault: string;
}

export function normalizeSiteOrigin(raw?: string | URL | null): string {
  const str = raw ? String(raw).trim() : '';
  if (!str) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(str);
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function buildCanonicalUrl(origin: string, pathname: string): string {
  const cleanOrigin = normalizeSiteOrigin(origin);
  if (!pathname || pathname === '/') return `${cleanOrigin}/`;
  const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const trimmed = normalizedPath.length > 1 ? normalizedPath.replace(/\/+$/, '') : normalizedPath;
  return `${cleanOrigin}${trimmed}`;
}

export function buildLandingAlternates(origin: string): HreflangAlternates {
  const cleanOrigin = normalizeSiteOrigin(origin);
  return {
    es: `${cleanOrigin}/`,
    en: `${cleanOrigin}/en`,
    xDefault: `${cleanOrigin}/`,
  };
}

export function buildTermsAlternates(origin: string): HreflangAlternates {
  const cleanOrigin = normalizeSiteOrigin(origin);
  return {
    es: `${cleanOrigin}/terminos`,
    en: `${cleanOrigin}/en/terms`,
    xDefault: `${cleanOrigin}/terminos`,
  };
}

export function buildPrivacyAlternates(origin: string): HreflangAlternates {
  const cleanOrigin = normalizeSiteOrigin(origin);
  return {
    es: `${cleanOrigin}/privacidad`,
    en: `${cleanOrigin}/en/privacy`,
    xDefault: `${cleanOrigin}/privacidad`,
  };
}

export function buildGuideAlternates(origin: string): HreflangAlternates {
  const cleanOrigin = normalizeSiteOrigin(origin);
  return {
    es: `${cleanOrigin}/guia/adaptar-cv-a-cada-oferta`,
    en: `${cleanOrigin}/en/guide/tailor-cv-to-each-job`,
    xDefault: `${cleanOrigin}/guia/adaptar-cv-a-cada-oferta`,
  };
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = normalizeSiteOrigin(origin);
  return [
    'User-agent: *',
    'Allow: /',
    'Allow: /en',
    'Disallow: /api/',
    'Disallow: /dashboard',
    'Disallow: /profile',
    'Disallow: /tailor',
    'Disallow: /jobs',
    'Disallow: /applications',
    'Disallow: /extension',
    'Disallow: /try',
    'Disallow: /offline',
    'Disallow: /sign-in',
    'Disallow: /sign-up',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(origin: string, lastmod?: string): string {
  const landing = buildLandingAlternates(origin);
  const guide = buildGuideAlternates(origin);
  const terms = buildTermsAlternates(origin);
  const privacy = buildPrivacyAlternates(origin);
  const dateTag = lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : '';

  const renderUrlBlock = (
    loc: string,
    priority: string,
    changefreq: 'weekly' | 'monthly',
    alt: HreflangAlternates
  ) => `  <url>
    <loc>${escapeXml(loc)}</loc>${dateTag}
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
    <xhtml:link rel="alternate" hreflang="es-CL" href="${escapeXml(alt.es)}" />
    <xhtml:link rel="alternate" hreflang="es" href="${escapeXml(alt.es)}" />
    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(alt.en)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(alt.xDefault)}" />
  </url>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${renderUrlBlock(landing.es, '1.0', 'weekly', landing)}
${renderUrlBlock(landing.en, '0.9', 'weekly', landing)}
${renderUrlBlock(guide.es, '0.8', 'monthly', guide)}
${renderUrlBlock(guide.en, '0.8', 'monthly', guide)}
${renderUrlBlock(terms.es, '0.4', 'monthly', terms)}
${renderUrlBlock(terms.en, '0.4', 'monthly', terms)}
${renderUrlBlock(privacy.es, '0.4', 'monthly', privacy)}
${renderUrlBlock(privacy.en, '0.4', 'monthly', privacy)}
</urlset>
`;
}

export function buildLandingStructuredData(params: {
  origin: string;
  locale: Locale;
  canonicalUrl: string;
  title: string;
  description: string;
  faqItems: ReadonlyArray<{ question: string; answer: string }>;
}): Record<string, unknown> {
  const cleanOrigin = normalizeSiteOrigin(params.origin);
  const ogImageUrl = buildOgImageUrl(cleanOrigin, params.locale);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${cleanOrigin}/#organization`,
        name: BRAND_NAME,
        url: `${cleanOrigin}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${cleanOrigin}/icons/icon-512.png`,
          width: 512,
          height: 512,
        },
        contactPoint: {
          '@type': 'ContactPoint',
          email: 'contacto@bazaes.cl',
          contactType: 'customer support',
          areaServed: 'CL',
          availableLanguage: ['Spanish', 'English'],
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${cleanOrigin}/#website`,
        url: `${cleanOrigin}/`,
        name: BRAND_NAME,
        description: params.description,
        publisher: { '@id': `${cleanOrigin}/#organization` },
        inLanguage: ['es-CL', 'es', 'en'],
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${params.canonicalUrl}#app`,
        name: `${BRAND_NAME} Beta`,
        url: params.canonicalUrl,
        image: ogImageUrl,
        description: params.description,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, Android, iOS',
        inLanguage: params.locale,
        areaServed: [
          { '@type': 'Country', name: 'Chile' },
          { '@type': 'Place', name: 'Latin America' },
        ],
        featureList:
          params.locale === 'es'
            ? [
                'Personalización de un CV distinto por cada enlace de oferta desde Get on Board, Chiletrabajos, Mipleo, BNE, Buk y AIRA',
                'Limpieza de avisos de Trabajando.cl, Computrabajo y LinkedIn sin penalizar Ley 21.015 ni pretensiones de renta',
                'Adaptación bilingüe automática Español e Inglés desde un único Perfil Maestro sin inventar habilidades',
                'Exportación ATS de una sola columna en PDF y Word (.docx) con modo 1 página',
              ]
            : [
                'Tailors a unique CV from every job link on Get on Board, Chiletrabajos, Mipleo, BNE, Buk, and AIRA',
                'Noise-filtered paste for Trabajando.cl, Computrabajo, and LinkedIn without penalizing Ley 21.015 or salary clauses',
                'Automatic Spanish and English tailoring from one unified Master Profile without fabricated skills',
                'Clean single-column ATS PDF and editable Word (.docx) export with optional 1-page fit',
              ],
        offers: {
          '@type': 'Offer',
          url: `${cleanOrigin}/sign-up`,
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
          description:
            params.locale === 'es'
              ? 'Acceso Beta Gratuito con 5 CVs a medida incluidos en PDF y DOCX.'
              : 'Free Beta Access with 5 tailored CVs included in PDF and DOCX.',
        },
      },
      {
        '@type': 'FAQPage',
        '@id': `${params.canonicalUrl}#faq`,
        inLanguage: params.locale,
        mainEntity: params.faqItems.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}

export function buildGuideStructuredData(params: {
  origin: string;
  locale: Locale;
  canonicalUrl: string;
  title: string;
  description: string;
  homeLabel: string;
  guideLabel: string;
  steps: ReadonlyArray<{ title: string; summary: string }>;
  faqItems: ReadonlyArray<{ question: string; answer: string }>;
}): Record<string, unknown> {
  const cleanOrigin = normalizeSiteOrigin(params.origin);
  const homeUrl = params.locale === 'en' ? `${cleanOrigin}/en` : `${cleanOrigin}/`;
  const ogImageUrl = buildOgImageUrl(cleanOrigin, params.locale);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        '@id': `${params.canonicalUrl}#breadcrumb`,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: params.homeLabel,
            item: homeUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: params.guideLabel,
            item: params.canonicalUrl,
          },
        ],
      },
      {
        '@type': 'Article',
        '@id': `${params.canonicalUrl}#article`,
        headline: params.title,
        description: params.description,
        inLanguage: params.locale === 'es' ? 'es-CL' : 'en',
        image: ogImageUrl,
        mainEntityOfPage: params.canonicalUrl,
        datePublished: '2026-11-27',
        dateModified: '2026-12-10',
        author: {
          '@type': 'Organization',
          name: BRAND_NAME,
          url: `${cleanOrigin}/`,
        },
        publisher: {
          '@type': 'Organization',
          name: BRAND_NAME,
          url: `${cleanOrigin}/`,
          logo: {
            '@type': 'ImageObject',
            url: `${cleanOrigin}/icons/icon-512.png`,
            width: 512,
            height: 512,
          },
        },
      },
      {
        '@type': 'HowTo',
        '@id': `${params.canonicalUrl}#howto`,
        name: params.title,
        description: params.description,
        inLanguage: params.locale === 'es' ? 'es-CL' : 'en',
        totalTime: 'PT30M',
        step: params.steps.map((step, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: step.title,
          text: step.summary,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${params.canonicalUrl}#faq`,
        inLanguage: params.locale === 'es' ? 'es-CL' : 'en',
        mainEntity: params.faqItems.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}
