import { describe, expect, it } from 'vitest';
import {
  parseAshbyPayload,
  parseGreenhousePayload,
  parseLeverPayload,
  parseWorkablePayload,
} from '../src/lib/jobs/scrapers/ats-direct';
import { parseGetOnBoardPayload, parseTrabajandoPayload } from '../src/lib/jobs/scrapers/chile-apis';
import {
  parseHimalayasPayload,
  parseJobicyPayload,
  parseRemoteOkPayload,
  parseRemotivePayload,
  parseWeWorkRemotelyRss,
  parseWorkingNomadsPayload,
} from '../src/lib/jobs/scrapers/remote-boards';
import { extractBearerToken, timingSafeEqualStrings } from '../src/pages/api/internal/jobs/ingest';

describe('job-sniper JSON/RSS scraper parsers', () => {
  it('parses direct ATS payloads (Greenhouse, Lever, Ashby, Workable)', () => {
    const gh = parseGreenhousePayload('fintual', {
      jobs: [
        {
          id: 123,
          title: 'Software Engineer',
          absolute_url: 'https://boards.greenhouse.io/fintual/jobs/123',
          location: { name: 'Santiago, Chile (Remote)' },
          content: '<p>Build fintech products with TypeScript.</p>',
          updated_at: '2026-12-08T10:00:00Z',
        },
      ],
    });
    expect(gh).toHaveLength(1);
    expect(gh[0].is_ats_direct).toBe(true);
    expect(gh[0].modality).toBe('remote');

    const lv = parseLeverPayload('kavak', [
      {
        id: 'abc',
        text: 'Backend Engineer',
        hostedUrl: 'https://jobs.lever.co/kavak/abc',
        categories: { location: 'LATAM Remote' },
        descriptionPlain: 'Python & Postgres',
        createdAt: 1733650000000,
      },
    ]);
    expect(lv).toHaveLength(1);
    expect(lv[0].external_id).toBe('kavak:abc');

    const ash = parseAshbyPayload('vercel', {
      jobs: [
        {
          id: 'v-1',
          title: 'Full Stack Engineer',
          jobUrl: 'https://jobs.ashbyhq.com/vercel/v-1',
          location: 'Remote',
          isRemote: true,
          descriptionPlain: 'Next.js and TypeScript',
        },
      ],
    });
    expect(ash).toHaveLength(1);
    expect(ash[0].is_ats_direct).toBe(true);

    const wk = parseWorkablePayload('acme', {
      jobs: [
        {
          shortcode: 'XYZ',
          title: 'QA Engineer',
          url: 'https://apply.workable.com/acme/j/XYZ/',
          city: 'Santiago',
          country: 'Chile',
          telecommuting: true,
        },
      ],
    });
    expect(wk).toHaveLength(1);
    expect(wk[0].modality).toBe('remote');
  });

  it('parses Chile APIs (Get on Board, Trabajando)', () => {
    const gob = parseGetOnBoardPayload({
      data: [
        {
          id: 'gob-1',
          attributes: {
            title: 'Desarrollador Full Stack',
            company: { data: { attributes: { name: 'Buk' } } },
            countries: ['Chile'],
            remote_modality: 'fully_remote',
            min_salary: 2000,
            max_salary: 3000,
            description: '<p>React + Node</p>',
            published_at: 1733650000,
          },
          links: { public_url: 'https://www.getonbrd.com/jobs/gob-1' },
        },
      ],
    });
    expect(gob).toHaveLength(1);
    expect(gob[0].company).toBe('Buk');
    expect(gob[0].salary).toBe('USD 2000 - 3000');

    const tr = parseTrabajandoPayload({
      ofertas: [
        {
          idOferta: '9981',
          nombreCargo: 'Analista Desarrollador',
          nombreEmpresa: 'Banco Chile',
          nombreComuna: 'Las Condes',
          nombreRegion: 'Metropolitana',
          nombreModalidad: 'Híbrido',
          descripcion: 'Desarrollo web',
        },
      ],
    });
    expect(tr).toHaveLength(1);
    expect(tr[0].modality).toBe('hybrid');
  });

  it('parses remote boards (Remotive, Himalayas, WWR RSS, RemoteOK, Jobicy, WorkingNomads)', () => {
    expect(
      parseRemotivePayload({
        jobs: [{ id: 1, title: 'Dev', url: 'https://remotive.com/1', company_name: 'Co' }],
      })
    ).toHaveLength(1);

    expect(
      parseHimalayasPayload({
        jobs: [
          {
            guid: 'h-1',
            title: 'Fullstack',
            applicationLink: 'https://himalayas.app/1',
            companyName: 'Co',
          },
        ],
      })
    ).toHaveLength(1);

    const wwr = parseWeWorkRemotelyRss(`
      <rss><channel><item>
        <title><![CDATA[Linear: Product Engineer]]></title>
        <link>https://weworkremotely.com/remote-jobs/linear-1</link>
        <guid>linear-1</guid>
        <region>Anywhere in the World</region>
        <description><![CDATA[<p>TypeScript & React</p>]]></description>
        <pubDate>Tue, 08 Dec 2026 12:00:00 +0000</pubDate>
      </item></channel></rss>
    `);
    expect(wwr).toHaveLength(1);
    expect(wwr[0].company).toBe('Linear');
    expect(wwr[0].title).toBe('Product Engineer');

    expect(
      parseRemoteOkPayload([
        { legal: 'notice' },
        { id: 'rk-1', position: 'Engineer', url: 'https://remoteok.com/1', company: 'Co' },
      ])
    ).toHaveLength(1);

    expect(
      parseJobicyPayload({
        jobs: [{ id: 5, jobTitle: 'Backend', url: 'https://jobicy.com/5', companyName: 'Co' }],
      })
    ).toHaveLength(1);

    expect(
      parseWorkingNomadsPayload([
        {
          url: 'https://workingnomads.com/1',
          title: 'Python Dev',
          company_name: 'Co',
          category_name: 'Development',
        },
      ])
    ).toHaveLength(1);
  });

  it('validates ingest bearer token helpers safely', () => {
    expect(extractBearerToken('Bearer my-secret-token')).toBe('my-secret-token');
    expect(extractBearerToken('Basic abc')).toBe('');
    expect(timingSafeEqualStrings('secret-123', 'secret-123')).toBe(true);
    expect(timingSafeEqualStrings('secret-123', 'secret-124')).toBe(false);
    expect(timingSafeEqualStrings('short', 'much-longer')).toBe(false);
  });
});
