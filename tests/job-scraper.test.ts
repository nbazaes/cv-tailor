import { describe, expect, it } from 'vitest';
import {
  extractJobFromUrl,
  parseJobHtml,
  validatePublicJobUrl,
} from '../src/lib/job-scraper';

describe('job-scraper', () => {
  it('blocks localhost and private IP ranges to prevent SSRF', () => {
    expect(() => validatePublicJobUrl('http://localhost:3000/job')).toThrow();
    expect(() => validatePublicJobUrl('http://127.0.0.1/job')).toThrow();
    expect(() => validatePublicJobUrl('http://169.254.169.254/latest/meta-data')).toThrow();
    expect(() => validatePublicJobUrl('http://192.168.1.15/job')).toThrow();
    expect(() => validatePublicJobUrl('file:///etc/passwd')).toThrow();
    expect(validatePublicJobUrl('https://boards.greenhouse.io/example/jobs/123').hostname).toBe(
      'boards.greenhouse.io'
    );
  });

  it('extracts structured JobPosting JSON-LD cleanly', () => {
    const html = `<!doctype html><html><head>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Staff Backend Engineer",
        "hiringOrganization": { "@type": "Organization", "name": "Cordillera Labs" },
        "description": "<p>We are looking for a Staff Backend Engineer experienced in PostgreSQL, TypeScript, Cloudflare Workers, and distributed systems architecture across high-throughput APIs.</p><p>Responsibilities include schema design, observability, and mentoring engineers.</p>"
      }
      </script>
    </head><body></body></html>`;

    const res = parseJobHtml(html);
    expect(res.ok).toBe(true);
    expect(res.title).toBe('Staff Backend Engineer');
    expect(res.company).toBe('Cordillera Labs');
    expect(res.description).toContain('Cloudflare Workers');
  });

  it('returns fallbackToPaste when blocked by HTTP 403/999 or anti-bot wall', async () => {
    const blockedRes = await extractJobFromUrl('https://www.linkedin.com/jobs/view/12345', async () => {
      return new Response('Authwall', { status: 999 });
    });
    expect(blockedRes.ok).toBe(false);
    expect(blockedRes.fallbackToPaste).toBe(true);
  });

  it('decodes named HTML entities (&rsquo;), extracts JSON-LD location/expiration, strips similar-jobs noise, and detects direct ATS URL', () => {
    const ldHtml = `<!doctype html><html><head>
      <script type="application/ld+json">
      {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Junior Data Engineer | TE&amp;S",
        "validThrough": "2020-01-01",
        "hiringOrganization": { "@type": "Organization", "name": "Natixis" },
        "applicantLocationRequirements": [{ "@type": "Country", "name": "Portugal" }],
        "description": "<p>Reflects the company&rsquo;s mission across Porto &ndash; Lisbon to build scalable Python and SQL data solutions across global banking platforms and cross-functional teams.</p>"
      }
      </script>
    </head><body>
      <a href="https://boards.greenhouse.io/natixis/jobs/999111">Apply on Greenhouse</a>
    </body></html>`;

    const ldRes = parseJobHtml(ldHtml);
    expect(ldRes.ok).toBe(true);
    expect(ldRes.description).toContain('company’s mission across Porto – Lisbon');
    expect(ldRes.description).not.toContain('&rsquo;');
    expect(ldRes.location).toBe('Portugal');
    expect(ldRes.isExpired).toBe(true);
    expect(ldRes.originalJobUrl).toBe('https://boards.greenhouse.io/natixis/jobs/999111');

    const fallbackHtml = `<!doctype html><html><body><main>
      <h1>Backend Engineer</h1>
      <p>We are hiring a Backend Engineer experienced with Python, PostgreSQL, distributed systems, and automated testing to join our core engineering team and own mission-critical services.</p>
      <div class="similar-jobs"><h2>Similar Jobs</h2><p>Random unrelated Rust job at FooCorp</p></div>
    </main></body></html>`;

    const fbRes = parseJobHtml(fallbackHtml);
    expect(fbRes.ok).toBe(true);
    expect(fbRes.description).toContain('Backend Engineer');
    expect(fbRes.description).not.toContain('FooCorp');
  });
});
