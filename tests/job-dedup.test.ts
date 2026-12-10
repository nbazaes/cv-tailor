import { describe, expect, it } from 'vitest';
import {
  buildDedupIndex,
  canonicalizeJobListingUrl,
  computeDedupFingerprint,
  evaluatePostingDedup,
  normalizeCompanyName,
  normalizeJobTitle,
} from '../src/lib/jobs/dedup';
import type { NormalizedJobPosting } from '../src/types/jobs';

function makePosting(overrides: Partial<NormalizedJobPosting> = {}): NormalizedJobPosting {
  return {
    portal: 'getonboard',
    external_id: 'gob-101',
    url: 'https://www.getonbrd.com/jobs/fullstack-fintual?utm_source=twitter&ref=abc',
    title: 'Desarrollador Full Stack (Remoto Chile)',
    company: 'Fintual SpA',
    location: 'Santiago, Chile',
    modality: 'remote',
    description:
      'Buscamos desarrollador full stack con experiencia en TypeScript React Node PostgreSQL Docker AWS CI CD pruebas automatizadas arquitectura escalable microservicios APIs REST trabajo en equipo remoto Chile.',
    published_at: new Date().toISOString(),
    is_ats_direct: false,
    ...overrides,
  };
}

describe('job-sniper 4-layer deduplication', () => {
  it('canonicalizes URLs stripping tracking params and www', () => {
    const a = canonicalizeJobListingUrl(
      'https://www.getonbrd.com/jobs/abc/?utm_source=li&ref=1&keep=yes'
    );
    const b = canonicalizeJobListingUrl('https://getonbrd.com/jobs/abc?keep=yes');
    expect(a).toBe(b);
  });

  it('normalizes company legal suffixes and title noise', () => {
    expect(normalizeCompanyName('Fintual SpA Chile')).toBe('fintual');
    expect(normalizeJobTitle('Desarrollador Full Stack (100% Remoto)')).toBe(
      'desarrollador full stack'
    );
  });

  it('returns empty fingerprint for confidential companies', async () => {
    expect(await computeDedupFingerprint('Empresa Confidencial', 'Backend Developer')).toBe('');
  });

  it('detects layer 1 (exact), layer 2 (canonical url), layer 3 (fingerprint) and layer 4 (fuzzy + jaccard)', async () => {
    const base = makePosting();
    const fp = await computeDedupFingerprint(base.company, base.title);
    const index = buildDedupIndex(
      [
        {
          id: 'job-uuid-1',
          portal: base.portal,
          external_id: base.external_id,
          canonical_url: canonicalizeJobListingUrl(base.url),
          dedup_fingerprint: fp,
          company: base.company,
          title: base.title,
          description: base.description,
        },
      ],
      []
    );

    // Layer 1: exact
    const r1 = await evaluatePostingDedup(base, index);
    expect(r1.isDuplicate).toBe(true);
    expect(r1.reason).toBe('exact_portal_external_id');

    // Layer 2: canonical URL
    const r2 = await evaluatePostingDedup(
      makePosting({
        portal: 'trabajando',
        external_id: 'tr-999',
        url: 'https://getonbrd.com/jobs/fullstack-fintual',
      }),
      index
    );
    expect(r2.isDuplicate).toBe(true);
    expect(r2.reason).toBe('canonical_url');

    // Layer 3: company+title fingerprint
    const r3 = await evaluatePostingDedup(
      makePosting({
        portal: 'greenhouse',
        external_id: 'fintual:55',
        url: 'https://boards.greenhouse.io/fintual/jobs/55',
        company: 'Fintual',
        title: 'Desarrollador Full Stack',
      }),
      index
    );
    expect(r3.isDuplicate).toBe(true);
    expect(r3.reason).toBe('company_title_fingerprint');

    // Layer 4a: fuzzy title same company
    const r4a = await evaluatePostingDedup(
      makePosting({
        portal: 'greenhouse',
        external_id: 'fintual:56',
        url: 'https://boards.greenhouse.io/fintual/jobs/56',
        company: 'Fintual',
        title: 'Desarrollador Full Stack Sr',
        description: 'Short different text.',
      }),
      index
    );
    expect(r4a.isDuplicate).toBe(true);
    expect(r4a.reason).toContain('fuzzy_title_same_company');

    // Layer 4b: description Jaccard even with Confidencial company
    const longDesc =
      'Buscamos ingeniero software fullstack con experiencia en TypeScript React Node PostgreSQL Docker AWS CI CD pruebas automatizadas arquitectura escalable microservicios APIs REST trabajo en equipo remoto Chile beneficios salud seguro complementario vacaciones flexibles bono anual equipo macbook pro capacitacion continua.';
    const indexConf = buildDedupIndex(
      [
        {
          id: 'job-uuid-conf',
          portal: 'chiletrabajos',
          external_id: 'ct-1',
          canonical_url: 'https://chiletrabajos.cl/trabajo/1',
          dedup_fingerprint: null,
          company: 'Empresa Confidencial',
          title: 'Ingeniero Software',
          description: longDesc,
        },
      ],
      []
    );
    const r4b = await evaluatePostingDedup(
      makePosting({
        portal: 'computrabajo',
        external_id: 'comp-2',
        url: 'https://computrabajo.cl/ofertas/2',
        company: 'Importante Empresa',
        title: 'Programador Web',
        description: longDesc,
      }),
      indexConf
    );
    expect(r4b.isDuplicate).toBe(true);
    expect(r4b.reason).toContain('description_jaccard');
  });
});
