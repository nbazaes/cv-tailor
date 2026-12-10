import { beforeEach, describe, expect, it } from 'vitest';
import { extractJobFromDocument } from '../src/content/extract-job';

function setUrl(url: string) {
  Object.defineProperty(window, 'location', {
    value: new URL(url),
    writable: true,
    configurable: true,
  });
}

describe('extractJobFromDocument', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    window.getSelection()?.removeAllRanges();
  });

  it('extracts LinkedIn job posting details from DOM adapter and strips tracking params', () => {
    setUrl('https://www.linkedin.com/jobs/view/123456/?utm_source=feed&trk=abc');
    document.body.innerHTML = `
      <div class="job-details-jobs-unified-top-card__job-title"><h1>Staff Frontend Engineer</h1></div>
      <div class="job-details-jobs-unified-top-card__company-name"><a href="#">Acme Latam</a></div>
      <div class="job-details-jobs-unified-top-card__primary-description-container">
        <span class="tvm__text">Santiago, Chile (Remote)</span>
      </div>
      <div id="job-details">
        We are looking for a Staff Frontend Engineer with 6+ years building TypeScript, React, and Astro web applications at scale.
      </div>
    `;

    const result = extractJobFromDocument();
    expect(result.ok).toBe(true);
    expect(result.sourceBoard).toBe('LinkedIn');
    expect(result.extractionMethod).toBe('adapter');
    expect(result.title).toBe('Staff Frontend Engineer');
    expect(result.company).toBe('Acme Latam');
    expect(result.location).toBe('Santiago, Chile (Remote)');
    expect(result.url).toBe('https://www.linkedin.com/jobs/view/123456/');
    expect(result.description).toContain('TypeScript, React, and Astro');
  });

  it('extracts job from JSON-LD JobPosting when no site adapter matches', () => {
    setUrl('https://careers.example.com/roles/backend');
    document.head.innerHTML = `
      <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          "title": "Backend Engineer (Go & Postgres)",
          "hiringOrganization": { "name": "Andes Cloud" },
          "jobLocation": {
            "address": { "addressLocality": "Santiago", "addressCountry": "CL" }
          },
          "description": "<p>Design resilient distributed APIs using Go, PostgreSQL, and Cloudflare Workers with strong observability.</p>"
        }
      </script>
    `;

    const result = extractJobFromDocument();
    expect(result.ok).toBe(true);
    expect(result.extractionMethod).toBe('jsonld');
    expect(result.title).toBe('Backend Engineer (Go & Postgres)');
    expect(result.company).toBe('Andes Cloud');
    expect(result.location).toBe('Santiago, CL');
    expect(result.description).toContain('distributed APIs using Go, PostgreSQL');
  });

  it('prioritizes Get on Board DOM adapter', () => {
    setUrl('https://www.getonbrd.com/jobs/programming/fullstack-dev');
    document.body.innerHTML = `
      <h1 itemprop="title">Fullstack Developer</h1>
      <div itemprop="hiringOrganization"><span itemprop="name">Fintual</span></div>
      <div id="job-body">
        Join our product engineering team to build financial tools with Ruby on Rails, React, and PostgreSQL across Latin America.
      </div>
    `;

    const result = extractJobFromDocument();
    expect(result.ok).toBe(true);
    expect(result.sourceBoard).toBe('Get on Board');
    expect(result.extractionMethod).toBe('adapter');
    expect(result.title).toBe('Fullstack Developer');
    expect(result.company).toBe('Fintual');
    expect(result.description).toContain('Ruby on Rails, React, and PostgreSQL');
  });

  it('falls back to semantic main content when no adapter or JSON-LD exists', () => {
    setUrl('https://startup.example.org/join-us');
    document.head.innerHTML = `<meta property="og:site_name" content="Startup XYZ" />`;
    document.body.innerHTML = `
      <nav>Home Jobs About</nav>
      <main>
        <h1>Product Designer</h1>
        <p>Own end-to-end UX research, design systems, and interactive prototyping for our B2B SaaS platform in Latin America.</p>
      </main>
      <footer>Copyright 2026</footer>
    `;

    const result = extractJobFromDocument();
    expect(result.ok).toBe(true);
    expect(result.extractionMethod).toBe('semantic');
    expect(result.title).toBe('Product Designer');
    expect(result.company).toBe('Startup XYZ');
    expect(result.description).toContain('design systems, and interactive prototyping');
    expect(result.description).not.toContain('Copyright 2026');
  });
});
