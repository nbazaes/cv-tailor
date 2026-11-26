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
});
