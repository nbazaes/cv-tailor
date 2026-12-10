import { createClient } from '@supabase/supabase-js';
import { runCloudflareCollectorTick } from '../../../src/lib/jobs/scrapers/registry';

interface CollectorWorkerEnv {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  MAX_SCRAPERS_PER_TICK?: string;
}

export default {
  async scheduled(
    controller: ScheduledController,
    env: CollectorWorkerEnv,
    _ctx: ExecutionContext
  ): Promise<void> {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      console.error('[job-collector] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
      return;
    }

    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

    const maxScrapers = Math.max(1, Number.parseInt(env.MAX_SCRAPERS_PER_TICK || '4', 10) || 4);
    // Run stale cleanup once per day around 04:00 UTC
    const now = new Date(controller.scheduledTime || Date.now());
    const runCleanup = now.getUTCHours() === 4 && now.getUTCMinutes() < 5;

    const summary = await runCloudflareCollectorTick({
      supabase,
      maxScrapersPerTick: maxScrapers,
      runCleanup,
    });

    console.log('[job-collector] Tick complete:', JSON.stringify(summary));
  },
};
