import { describe, expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import {
  BRAND_NAME,
  getMessages,
  parseAcceptLanguage,
  parseCookieLocale,
  resolveRequestLocale,
} from '../src/lib/i18n';
import { generateAtsDocx } from '../src/lib/exporters/docx-generator';
import type { TailoredCV } from '../src/types/cv';

describe('Sastre laboral bilingual i18n negotiation', () => {
  it('parses RFC 9110 Accept-Language headers with quality weights', () => {
    expect(parseAcceptLanguage('es-CL,es;q=0.9,en-US;q=0.8,en;q=0.7')).toBe('es');
    expect(parseAcceptLanguage('en-US,en;q=0.9,es;q=0.6')).toBe('en');
    expect(parseAcceptLanguage('fr-FR,fr;q=0.9,es-ES;q=0.8,en;q=0.5')).toBe('es');
    expect(parseAcceptLanguage('en;q=0.4,es-MX;q=0.9')).toBe('es');
    expect(parseAcceptLanguage('de-DE,fr;q=0.8')).toBeNull();
  });

  it('reads explicit sl_locale cookie preference over Accept-Language', () => {
    expect(parseCookieLocale('foo=bar; sl_locale=es; theme=dark')).toBe('es');
    expect(parseCookieLocale('sl_locale=en')).toBe('en');

    const req = new Request('https://sastrelaboral.app/', {
      headers: {
        cookie: 'sl_locale=es',
        'accept-language': 'en-US,en;q=0.9',
      },
    });
    expect(resolveRequestLocale(req)).toEqual({ locale: 'es', source: 'cookie' });
  });

  it('uses Accept-Language when no cookie is present and marks default fallback cleanly', () => {
    const esReq = new Request('https://sastrelaboral.app/', {
      headers: { 'accept-language': 'es-419,es;q=0.9' },
    });
    expect(resolveRequestLocale(esReq)).toEqual({ locale: 'es', source: 'header' });

    const bareReq = new Request('https://sastrelaboral.app/');
    expect(resolveRequestLocale(bareReq)).toEqual({ locale: 'en', source: 'default' });
  });

  it('exposes Sastre laboral brand, Beta SEO titles under 60 chars, and symmetric ES/EN keys', () => {
    const es = getMessages('es');
    const en = getMessages('en');
    expect(BRAND_NAME).toBe('Sastre laboral');
    expect(es.brand).toBe('Sastre laboral');
    expect(en.brand).toBe('Sastre laboral');
    expect(es.layout.betaBadge).toBe('Beta');
    expect(en.layout.betaBadge).toBe('Beta');
    expect(es.meta.homeTitle).toContain('Beta');
    expect(en.meta.homeTitle).toContain('Beta');
    expect(es.meta.homeTitle.length).toBeLessThanOrEqual(60);
    expect(en.meta.homeTitle.length).toBeLessThanOrEqual(60);
    expect(es.home.heroTitle).toContain('CV a medida');
    expect(es.home.heroLead).toContain('deja que el Sastre Laboral haga tus currículums a medida');
    expect(es.home.heroPortalsList).toContain('Get on Board');
    expect(es.home.heroPortalsList).toContain('Chiletrabajos');
    expect(en.home.heroPortalsList).toContain('BNE');
    expect(es.home.compareColAtsBuilders).toBeTruthy();
    expect(en.home.compareColAtsBuilders).toBeTruthy();
    expect(es.home.faqItems[0].question).toContain('Chile');
    expect(en.home.faqItems[0].question).toContain('Chilean');
    expect(Object.keys(es)).toEqual(Object.keys(en));
    expect(Object.keys(es.home)).toEqual(Object.keys(en.home));
    expect(Object.keys(es.api)).toEqual(Object.keys(en.api));
    expect(Object.keys(es.tailor)).toEqual(Object.keys(en.tailor));
    expect(es.home.faqItems.length).toBe(en.home.faqItems.length);
    expect(es.home.compareRows.length).toBe(en.home.compareRows.length);
    expect(es.home.compareRows.length).toBe(6);
    expect(es.home.faqItems.length).toBe(7);
    expect(es.home.chileRows.length).toBe(3);
    expect(es.home.chileRows.length).toBe(en.home.chileRows.length);
    expect(es.home.chilePortalMatrix.length).toBe(2);
    expect(es.home.chilePortalMatrix.length).toBe(en.home.chilePortalMatrix.length);
    expect(Object.keys(es.home.flowDemo)).toEqual(Object.keys(en.home.flowDemo));
    expect(es.home.flowDemo.steps.length).toBe(4);
    expect(en.home.flowDemo.steps.length).toBe(4);
    expect(JSON.stringify(es.home)).not.toContain('PDF 1.7');
    expect(JSON.stringify(en.home)).not.toContain('PDF 1.7');
  });

  it('formats Spanish CV DOCX exports with Actualidad, en, and Sastre laboral metadata', () => {
    const esCv: TailoredCV = {
      language: 'es',
      targetJobTitle: 'Ingeniera Backend',
      targetCompany: 'Sur Labs',
      atsMatchScore: 95,
      matchedKeywords: ['PostgreSQL'],
      missingKeywords: [],
      tailoringNotes: '',
      headings: {
        summary: 'Resumen profesional',
        experience: 'Experiencia laboral',
        education: 'Educación',
        skills: 'Habilidades',
        projects: 'Proyectos',
        certifications: 'Certificaciones',
        languages: 'Idiomas',
      },
      contact: {
        fullName: 'Valentina Soto',
        headline: 'Ingeniera Backend',
        email: 'valentina@example.com',
        phone: '',
        location: 'Santiago',
        linkedinUrl: '',
        portfolioUrl: '',
      },
      summary: 'Ingeniera enfocada en sistemas distribuidos.',
      experience: [
        {
          id: 'exp-1',
          company: 'Andes Tech',
          role: 'Ingeniera Senior',
          location: 'Santiago',
          startDate: '2023-03',
          endDate: '',
          current: true,
          highlights: ['Optimizó consultas críticas en PostgreSQL.'],
        },
      ],
      education: [
        {
          id: 'edu-1',
          institution: 'Universidad de Chile',
          degree: 'Licenciatura',
          field: 'Ciencias de la Computación',
          location: 'Santiago',
          startDate: '2016',
          endDate: '2021',
          details: '',
        },
      ],
      skills: ['TypeScript', 'PostgreSQL'],
      certifications: [],
      projects: [],
      languages: [],
    };

    const docx = unzipSync(generateAtsDocx(esCv));
    const docXml = strFromU8(docx['word/document.xml']);
    const appXml = strFromU8(docx['docProps/app.xml']);
    expect(docXml).toContain('2023-03 - Actualidad');
    expect(docXml).toContain('Licenciatura en Ciencias de la Computación');
    expect(appXml).toContain('Sastre laboral DOCX Exporter');
  });
});
