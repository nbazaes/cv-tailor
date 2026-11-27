import { describe, expect, it } from 'vitest';
import {
  calculateDeterministicAtsBreakdown,
  deduplicateJobKeywords,
} from '../src/lib/ats-matcher';
import { extractJobFromUrl, parseJobHtml } from '../src/lib/job-scraper';
import {
  resolveChileAdapter,
  sanitizeCompanyName,
} from '../src/lib/scrapers/chile-adapters';

describe('Chilean job board adapters and core scraper improvements', () => {
  it('filters confidential or placeholder company names cleanly', () => {
    expect(sanitizeCompanyName('Empresa Confidencial')).toBeUndefined();
    expect(sanitizeCompanyName('Confidencial')).toBeUndefined();
    expect(sanitizeCompanyName('Importante empresa del rubro financiero')).toBeUndefined();
    expect(sanitizeCompanyName('Anónimo')).toBeUndefined();
    expect(sanitizeCompanyName('Cordillera Labs SpA')).toBe('Cordillera Labs SpA');
  });

  it('extracts Get on Board postings, strips watermarks and title suffix, and flags category listings', async () => {
    const listingRes = await extractJobFromUrl(
      'https://www.getonbrd.com/jobs/programming',
      async () => {
        throw new Error('should not fetch listing URL');
      },
      'es'
    );
    expect(listingRes.ok).toBe(false);
    expect(listingRes.sourceBoard).toBe('Get on Board');
    expect(listingRes.message).toContain('listado de búsqueda');

    let requestedUrl = '';
    let acceptLang = '';
    const html = `<!doctype html><html><head>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Senior Backend Engineer | Get on Board",
        "hiringOrganization": { "@type": "Organization", "name": "Andes Fintech" },
        "jobLocation": { "@type": "Place", "address": { "addressLocality": "Santiago", "addressCountry": "CL" } },
        "description": "<p>Buscamos Senior Backend Engineer con experiencia en TypeScript, PostgreSQL y Cloudflare Workers para liderar servicios críticos de pagos. Official job site: Get on Board. Apply directly at getonbrd.com.</p>"
      }
      </script>
    </head><body></body></html>`;

    const res = await extractJobFromUrl(
      'https://www.getonbrd.com/jobs/programming/senior-backend-engineer-andes-fintech?utm_source=linkedin',
      async (input, init) => {
        requestedUrl = String(input);
        acceptLang = new Headers(init?.headers).get('Accept-Language') || '';
        return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      },
      'es'
    );

    expect(requestedUrl).not.toContain('utm_source');
    expect(acceptLang).toContain('es-CL');
    expect(res.ok).toBe(true);
    expect(res.sourceBoard).toBe('Get on Board');
    expect(res.title).toBe('Senior Backend Engineer');
    expect(res.company).toBe('Andes Fintech');
    expect(res.description).not.toContain('Official job site: Get on Board');
  });

  it('extracts Chiletrabajos JSON-LD, strips Empresa Confidencial, and detects listing URLs', async () => {
    const listingRes = await extractJobFromUrl(
      'https://www.chiletrabajos.cl/encuentra-un-empleo?2=desarrollador',
      async () => {
        throw new Error('should not fetch listing URL');
      },
      'es'
    );
    expect(listingRes.ok).toBe(false);
    expect(listingRes.sourceBoard).toBe('Chiletrabajos');

    const html = `<!doctype html><html><head>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Analista de Datos BI - Chiletrabajos",
        "hiringOrganization": { "@type": "Organization", "name": "Empresa Confidencial" },
        "jobLocation": { "@type": "Place", "address": { "addressLocality": "Providencia", "addressRegion": "Región Metropolitana", "addressCountry": "CL" } },
        "description": "<p>Se requiere Analista de Datos con dominio de SQL, Power BI y Python para modelamiento comercial y reportería ejecutiva en modalidad híbrida en Providencia.</p>"
      }
      </script>
    </head><body></body></html>`;

    const res = await extractJobFromUrl(
      'https://www.chiletrabajos.cl/trabajo/analista-de-datos-bi-3456789',
      async () => new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      'es'
    );

    expect(res.ok).toBe(true);
    expect(res.sourceBoard).toBe('Chiletrabajos');
    expect(res.title).toBe('Analista de Datos BI');
    expect(res.company).toBeUndefined();
    expect(res.location).toContain('Providencia');
  });

  it('decodes ISO-8859-1 / Windows-1252 Spanish pages cleanly for Mipleo', async () => {
    const latin1Html = `<!doctype html><html><head><title>Ingeniero de Dise\u00f1o - Mipleo</title></head><body><main>
      <h1>Ingeniero de Dise\u00f1o y Automatizaci\u00f3n</h1>
      <p>Buscamos profesional de Ingenier\u00eda para trabajar en \u00d1u\u00f1oa, Regi\u00f3n Metropolitana, liderando proyectos de automatizaci\u00f3n industrial, an\u00e1lisis de datos, gesti\u00f3n de calidad y mejora continua en planta productiva.</p>
      <h2>Avisos relacionados</h2>
      <p>Vendedor retail jornada parcial en Valpara\u00edso</p>
    </main></body></html>`;

    const bytes = Uint8Array.from(Array.from(latin1Html, (ch) => ch.charCodeAt(0) & 0xff));
    const res = await extractJobFromUrl(
      'https://www.mipleo.cl/empleo/ingeniero-diseno-12345',
      async () =>
        new Response(bytes, {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=iso-8859-1' },
        }),
      'es'
    );

    expect(res.ok).toBe(true);
    expect(res.sourceBoard).toBe('Mipleo');
    expect(res.title).toBe('Ingeniero de Diseño');
    expect(res.description).toContain('Ñuñoa');
    expect(res.description).toContain('Ingeniería');
    expect(res.description).not.toContain('Vendedor retail');
  });

  it('extracts BNE postings from Next.js __NEXT_DATA__ payload', async () => {
    const nextData = {
      props: {
        pageProps: {
          oferta: {
            titulo: 'Desarrollador Fullstack Senior',
            nombreEmpresa: 'Servicios Digitales Austral SpA',
            comuna: 'Las Condes',
            region: 'Región Metropolitana',
            jornada: 'Jornada Completa · Híbrido',
            salario: '$2.800.000 líquido',
            descripcion:
              'Buscamos desarrollador fullstack con experiencia comprobable en React, TypeScript, Node.js y bases de datos PostgreSQL para construir plataformas de atención ciudadana.',
            requisitos: 'Al menos 4 años de experiencia en desarrollo web y APIs REST.',
          },
        },
      },
    };
    const html = `<!doctype html><html><head><title>BNE</title></head><body><div id="__next"></div><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(
      nextData
    )}</script></body></html>`;

    const res = await extractJobFromUrl(
      'https://www.bne.cl/oferta/2026-019283',
      async () => new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      'es'
    );

    expect(res.ok).toBe(true);
    expect(res.sourceBoard).toBe('BNE');
    expect(res.title).toBe('Desarrollador Fullstack Senior');
    expect(res.company).toBe('Servicios Digitales Austral SpA');
    expect(res.location).toBe('Las Condes, Región Metropolitana');
    expect(res.description).toContain('PostgreSQL');
    expect(res.description).toContain('$2.800.000');
  });

  it('recognizes Trabajando.cl university subdomains and returns board-specific guidance on 403', async () => {
    const adapter = resolveChileAdapter(new URL('https://uchile.trabajando.cl/trabajo-empleo/aviso.cfm?idaviso=998877'));
    expect(adapter?.id).toBe('trabajando');

    const blocked = await extractJobFromUrl(
      'https://uchile.trabajando.cl/trabajo-empleo/aviso.cfm?idaviso=998877',
      async () => new Response('Just a moment... cf-turnstile', { status: 403 }),
      'es'
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.fallbackToPaste).toBe(true);
    expect(blocked.sourceBoard).toBe('Trabajando.cl');
    expect(blocked.message).toContain('Trabajando.cl protege sus avisos');
  });

  it('flags Computrabajo split-pane search URLs and gives specific guidance when blocked', async () => {
    const splitPane = await extractJobFromUrl(
      'https://cl.computrabajo.com/trabajo-de-analista-en-santiago#99A88B',
      async () => {
        throw new Error('should not fetch search listing');
      },
      'es'
    );
    expect(splitPane.ok).toBe(false);
    expect(splitPane.sourceBoard).toBe('Computrabajo');
    expect(splitPane.message).toContain('listado de búsqueda');

    const blocked = await extractJobFromUrl(
      'https://cl.computrabajo.com/ofertas-de-trabajo/oferta-de-trabajo-de-analista-12345',
      async () => new Response('Forbidden', { status: 403 }),
      'es'
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.sourceBoard).toBe('Computrabajo');
    expect(blocked.message).toContain('Computrabajo protege sus avisos');
  });

  it('detects Chilean ATS links (Buk, AIRA) and Chilean closed-job banners', () => {
    const html = `<!doctype html><html><body><main>
      <h1>Jefe de Operaciones</h1>
      <p>Esta oferta ha finalizado y la postulación cerrada ya no acepta nuevos antecedentes. Buscamos profesional con experiencia en logística, KPIs, ERP SAP y liderazgo de equipos multidisciplinarios en Santiago.</p>
      <a href="https://miempresa.buk.cl/trabaja-con-nosotros/jefe-operaciones">Postular en Buk</a>
    </main></body></html>`;

    const res = parseJobHtml(html, 'es');
    expect(res.ok).toBe(true);
    expect(res.isExpired).toBe(true);
    expect(res.originalJobUrl).toBe('https://miempresa.buk.cl/trabaja-con-nosotros/jefe-operaciones');
  });

  it('extracts Chiletrabajos DOM fallback when JSON-LD is absent and flags partial generic extractions for review', async () => {
    const domHtml = `<!doctype html><html><head><title>Desarrollador Python - Chiletrabajos</title></head><body>
      <h1>Desarrollador Python Backend</h1>
      <div class="detalle-oferta">
        <p>Ubicación: Las Condes, Región Metropolitana</p>
        <p>Buscamos Desarrollador Python con experiencia en FastAPI, PostgreSQL, Docker y despliegue en la nube para integrar sistemas críticos de facturación electrónica en Chile.</p>
      </div>
    </body></html>`;

    const domRes = await extractJobFromUrl(
      'https://www.chiletrabajos.cl/trabajo/desarrollador-python-998811',
      async () => new Response(domHtml, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
      'es'
    );
    expect(domRes.ok).toBe(true);
    expect(domRes.title).toBe('Desarrollador Python Backend');
    expect(domRes.location).toContain('Las Condes');
    expect(domRes.needsReview).toBeUndefined();

    const sparseHtml = `<!doctype html><html><head><title>Chiletrabajos</title></head><body><main>
      <p>Se busca profesional con experiencia en atención a clientes y gestión administrativa en Santiago centro para incorporación inmediata en equipo comercial.</p>
      <p>Enviar antecedentes actualizados para evaluación.</p>
    </main></body></html>`;

    const sparseRes = parseJobHtml(sparseHtml, 'es');
    expect(sparseRes.ok).toBe(true);
    expect(sparseRes.title).toBeUndefined();
    expect(sparseRes.needsReview).toBe(true);
  });

  it('reclassifies Chilean legal/admin clauses (Ley 21.015, pretensiones de renta, Art. 22) as 0%-penalty context', () => {
    const deduped = deduplicateJobKeywords([
      { term: 'TypeScript', tier: 'required', aliases: [] },
      { term: 'Ley 21.015', tier: 'required', aliases: [] },
      { term: 'Pretensiones de renta', tier: 'required', aliases: [] },
      { term: 'Artículo 22', tier: 'preferred', aliases: [] },
    ]);

    expect(deduped.find((k) => k.term === 'Ley 21.015')?.tier).toBe('context');
    expect(deduped.find((k) => k.term === 'Pretensiones de renta')?.tier).toBe('context');
    expect(deduped.find((k) => k.term === 'Artículo 22')?.tier).toBe('context');

    const breakdown = calculateDeterministicAtsBreakdown({
      keywords: deduped,
      masterProfile: {
        contact: {
          fullName: 'Camila Soto',
          headline: 'Ingeniera de Software',
          email: 'camila@example.com',
          phone: '',
          location: 'Santiago, Chile',
          linkedinUrl: '',
          portfolioUrl: '',
        },
        summary: 'Desarrolladora TypeScript.',
        experience: [],
        education: [],
        skills: ['TypeScript'],
        learningSkills: [],
        certifications: [],
        projects: [],
        languages: [],
      },
    });

    expect(breakdown.score).toBe(100);
    expect(breakdown.requiredMissing).toEqual([]);
    expect(breakdown.contextMentions).toContain('Ley 21.015');
    expect(breakdown.contextMentions).toContain('Pretensiones de renta');
  });
});
