import type { SupabaseClient } from '@supabase/supabase-js';
import type { IngestSummary, NormalizedJobPosting } from '../../../types/jobs';
import {
  deactivateStaleJobListings,
  getScraperStates,
  ingestNormalizedPostings,
  recordScraperState,
} from '../repository';
import { AshbyScraper, GreenhouseScraper, LeverScraper, WorkableScraper } from './ats-direct';
import type { JobScraper, ScraperRuntimeConfig } from './base';
import { GetOnBoardScraper, TrabajandoScraper } from './chile-apis';
import {
  HimalayasScraper,
  JobicyScraper,
  RemoteOkScraper,
  RemotiveScraper,
  WeWorkRemotelyScraper,
  WorkingNomadsScraper,
} from './remote-boards';

export function createCloudflareScrapers(): JobScraper[] {
  return [
    new GetOnBoardScraper(),
    new GreenhouseScraper(),
    new LeverScraper(),
    new AshbyScraper(),
    new TrabajandoScraper(),
    new RemotiveScraper(),
    new HimalayasScraper(),
    new WeWorkRemotelyScraper(),
    new RemoteOkScraper(),
    new JobicyScraper(),
    new WorkingNomadsScraper(),
    new WorkableScraper(),
  ];
}

export interface CollectorTickSummary {
  executed: string[];
  skippedInterval: string[];
  failed: Record<string, string>;
  ingest: IngestSummary;
  deactivatedStale: number;
}

/**
 * Runs due Cloudflare-compatible JSON/RSS scrapers respecting poll intervals
 * and a per-tick cap to stay safely within Cloudflare Workers subrequest limits.
 */
export async function runCloudflareCollectorTick(options: {
  supabase: SupabaseClient;
  maxScrapersPerTick?: number;
  force?: boolean;
  runtime?: ScraperRuntimeConfig;
  runCleanup?: boolean;
}): Promise<CollectorTickSummary> {
  const maxScrapers = options.maxScrapersPerTick ?? 4;
  const scrapers = createCloudflareScrapers();
  const states = await getScraperStates({ supabase: options.supabase });

  const nowMs = Date.now();
  const due: JobScraper[] = [];
  const skippedInterval: string[] = [];

  for (const scraper of scrapers) {
    if (options.force) {
      due.push(scraper);
      continue;
    }
    const state = states.get(scraper.name);
    if (!state?.last_run_at) {
      due.push(scraper);
      continue;
    }
    const lastMs = Date.parse(state.last_run_at);
    const elapsedSec = Number.isNaN(lastMs) ? Infinity : (nowMs - lastMs) / 1000;
    if (elapsedSec >= scraper.pollIntervalSeconds) {
      due.push(scraper);
    } else {
      skippedInterval.push(scraper.name);
    }
  }

  // Prioritize scrapers that haven't run recently
  due.sort((a, b) => {
    const aMs = Date.parse(states.get(a.name)?.last_run_at ?? '') || 0;
    const bMs = Date.parse(states.get(b.name)?.last_run_at ?? '') || 0;
    return aMs - bMs;
  });

  const batch = due.slice(0, maxScrapers);
  const executed: string[] = [];
  const failed: Record<string, string> = {};
  const allPostings: NormalizedJobPosting[] = [];

  const outcomes = await Promise.all(
    batch.map(async (scraper) => {
      try {
        const items = await scraper.fetchJobs(options.runtime);
        await recordScraperState(
          scraper.name,
          'cloudflare',
          { ok: true, itemsFetched: items.length },
          { supabase: options.supabase }
        );
        return { name: scraper.name, items, error: null as string | null };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        await recordScraperState(
          scraper.name,
          'cloudflare',
          { ok: false, itemsFetched: 0, error: message },
          { supabase: options.supabase }
        );
        return { name: scraper.name, items: [] as NormalizedJobPosting[], error: message };
      }
    })
  );

  for (const outcome of outcomes) {
    if (outcome.error) {
      failed[outcome.name] = outcome.error;
    } else {
      executed.push(outcome.name);
      allPostings.push(...outcome.items);
    }
  }

  const ingest = await ingestNormalizedPostings(allPostings, {
    supabase: options.supabase,
  });

  const deactivatedStale = options.runCleanup
    ? await deactivateStaleJobListings({ supabase: options.supabase, staleAfterDays: 30 })
    : 0;

  return {
    executed,
    skippedInterval,
    failed,
    ingest,
    deactivatedStale,
  };
}
