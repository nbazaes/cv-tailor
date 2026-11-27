import { describe, expect, it } from 'vitest';
import { getMessages } from '../src/lib/i18n';
import {
  buildCanonicalUrl,
  buildLandingAlternates,
  buildLandingStructuredData,
  buildRobotsTxt,
  buildSitemapXml,
  DEFAULT_SITE_URL,
  normalizeSiteOrigin,
} from '../src/lib/seo';

describe('Bilingual technical & structured SEO helpers', () => {
  it('normalizes site origin and builds clean canonical URLs', () => {
    expect(normalizeSiteOrigin('https://sastre.bazaes.cl/')).toBe('https://sastre.bazaes.cl');
    expect(normalizeSiteOrigin('')).toBe(DEFAULT_SITE_URL);
    expect(normalizeSiteOrigin('not-a-valid-url')).toBe(DEFAULT_SITE_URL);

    expect(buildCanonicalUrl('https://sastre.bazaes.cl/', '/')).toBe('https://sastre.bazaes.cl/');
    expect(buildCanonicalUrl('https://sastre.bazaes.cl/', '/en/')).toBe(
      'https://sastre.bazaes.cl/en'
    );
  });

  it('builds reciprocal hreflang alternates with Spanish root as x-default', () => {
    const alt = buildLandingAlternates('https://sastre.bazaes.cl');
    expect(alt).toEqual({
      es: 'https://sastre.bazaes.cl/',
      en: 'https://sastre.bazaes.cl/en',
      xDefault: 'https://sastre.bazaes.cl/',
    });
  });

  it('emits robots.txt allowing public landings and blocking private/auth/API routes', () => {
    const robots = buildRobotsTxt('https://sastre.bazaes.cl');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Allow: /en');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Disallow: /dashboard');
    expect(robots).toContain('Disallow: /profile');
    expect(robots).toContain('Disallow: /tailor');
    expect(robots).toContain('Disallow: /sign-in');
    expect(robots).toContain('Disallow: /sign-up');
    expect(robots).toContain('Sitemap: https://sastre.bazaes.cl/sitemap.xml');
  });

  it('emits valid XML sitemap with xhtml:link hreflang annotations for / and /en', () => {
    const xml = buildSitemapXml('https://sastre.bazaes.cl', '2026-11-26');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(xml).toContain('<loc>https://sastre.bazaes.cl/</loc>');
    expect(xml).toContain('<loc>https://sastre.bazaes.cl/en</loc>');
    expect(xml).toContain('hreflang="es-CL" href="https://sastre.bazaes.cl/"');
    expect(xml).toContain('hreflang="es" href="https://sastre.bazaes.cl/"');
    expect(xml).toContain('hreflang="en" href="https://sastre.bazaes.cl/en"');
    expect(xml).toContain('hreflang="x-default" href="https://sastre.bazaes.cl/"');
    expect(xml).toContain('<loc>https://sastre.bazaes.cl/terminos</loc>');
    expect(xml).toContain('<loc>https://sastre.bazaes.cl/en/terms</loc>');
    expect(xml).toContain('<loc>https://sastre.bazaes.cl/privacidad</loc>');
    expect(xml).toContain('<loc>https://sastre.bazaes.cl/en/privacy</loc>');
  });

  it('generates valid JSON-LD @graph with SoftwareApplication and FAQPage without fabricated ratings', () => {
    const es = getMessages('es');
    const data = buildLandingStructuredData({
      origin: 'https://sastre.bazaes.cl',
      locale: 'es',
      canonicalUrl: 'https://sastre.bazaes.cl/',
      title: es.meta.homeTitle,
      description: es.meta.defaultDescription,
      faqItems: es.home.faqItems,
    });

    const json = JSON.stringify(data);
    expect(json).toContain('"@type":"SoftwareApplication"');
    expect(json).toContain('"@type":"FAQPage"');
    expect(json).toContain('"price":"0"');
    expect(json).toContain('"name":"Chile"');
    expect(json).toContain('Get on Board');
    expect(json).toContain('"@type":"ContactPoint"');
    expect(json).toContain('"url":"https://sastre.bazaes.cl/sign-up"');
    expect(json).not.toContain('aggregateRating');

    const graph = (data['@graph'] as Array<Record<string, unknown>>) || [];
    const faqNode = graph.find((node) => node['@type'] === 'FAQPage');
    expect(Array.isArray(faqNode?.mainEntity)).toBe(true);
    expect((faqNode?.mainEntity as unknown[]).length).toBe(es.home.faqItems.length);
  });
});
