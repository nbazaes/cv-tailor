import { defineConfig, sessionDrivers } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import clerk from '@clerk/astro';
import react from '@astrojs/react';

const siteUrl = (process.env.PUBLIC_SITE_URL || 'https://sastre.bazaes.cl').replace(/\/+$/, '');

export default defineConfig({
  site: siteUrl,
  output: 'server',
  adapter: cloudflare({
    imageService: 'passthrough',
  }),
  session: {
    driver: sessionDrivers.memory(),
  },
  integrations: [clerk(), react()],
  server: {
    host: true,
  },
  vite: {
    resolve: {
      dedupe: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react-dom/server',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
      ],
    },
  },
});
