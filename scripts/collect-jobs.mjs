import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const require = createRequire(import.meta.url);
const astroEntry = require.resolve('astro');
const viteEntry = require.resolve('vite', { paths: [path.dirname(astroEntry)] });
const { createServer } = await import(pathToFileURL(viteEntry).href);

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  const root = process.cwd();
  loadEnvFile(path.join(root, '.dev.vars'));
  loadEnvFile(path.join(root, '.env'));

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .dev.vars / .env');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const server = await createServer({
    root,
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true },
    optimizeDeps: { noDiscovery: true },
  });

  try {
    const { runCloudflareCollectorTick } = await server.ssrLoadModule(
      '/src/lib/jobs/scrapers/registry.ts'
    );

    const force = !process.argv.includes('--respect-interval');
    console.log('[jobs:collect] Running 12 JSON/RSS connectors...');
    const summary = await runCloudflareCollectorTick({
      supabase,
      maxScrapersPerTick: 12,
      force,
    });

    console.log('\n[jobs:collect] Summary:');
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('[jobs:collect] Fatal error:', err);
  process.exit(1);
});
