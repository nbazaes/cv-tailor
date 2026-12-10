import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const DEFAULT_API_ORIGIN = 'https://sastre.bazaes.cl';

function extensionManifestPlugin(
  apiOrigin: string,
  targetBrowser: 'chrome' | 'firefox',
  outDirName: string
): Plugin {
  const normalizedOrigin = apiOrigin.replace(/\/+$/, '');
  return {
    name: 'sastre-extension-manifest',
    closeBundle() {
      const templateFile =
        targetBrowser === 'firefox'
          ? 'manifest.firefox.template.json'
          : 'manifest.template.json';
      const templatePath = resolve(__dirname, templateFile);
      const distDir = resolve(__dirname, outDirName);
      const outPath = resolve(distDir, 'manifest.json');
      const raw = readFileSync(templatePath, 'utf-8');
      const rendered = raw.replaceAll('__API_ORIGIN__', normalizedOrigin);
      mkdirSync(distDir, { recursive: true });
      writeFileSync(outPath, rendered, 'utf-8');

      // Copy icons into dist/icons (falling back to root public/favicon.png)
      const iconsOutDir = resolve(distDir, 'icons');
      mkdirSync(iconsOutDir, { recursive: true });
      const fallbackIcon = resolve(__dirname, '../public/favicon.png');
      for (const size of [16, 32, 48, 128]) {
        const customIcon = resolve(__dirname, `public/icons/icon-${size}.png`);
        const source = existsSync(customIcon) ? customIcon : fallbackIcon;
        if (existsSync(source)) {
          copyFileSync(source, resolve(iconsOutDir, `icon-${size}.png`));
        }
      }
    },
  };
}

export default defineConfig(() => {
  const apiOrigin = (process.env.VITE_API_ORIGIN || DEFAULT_API_ORIGIN).replace(/\/+$/, '');
  const targetBrowser: 'chrome' | 'firefox' =
    process.env.TARGET_BROWSER === 'firefox' ? 'firefox' : 'chrome';
  const outDir = targetBrowser === 'firefox' ? 'dist-firefox' : 'dist';

  const input: Record<string, string> = {
    sidepanel: resolve(__dirname, 'sidepanel.html'),
    background: resolve(__dirname, 'src/background/service-worker.ts'),
  };
  if (targetBrowser === 'firefox') {
    input['connect-bridge'] = resolve(__dirname, 'src/content/connect-bridge.ts');
  }

  return {
    base: './',
    plugins: [react(), extensionManifestPlugin(apiOrigin, targetBrowser, outDir)],
    define: {
      __SASTRE_API_ORIGIN__: JSON.stringify(apiOrigin),
      __SASTRE_BROWSER__: JSON.stringify(targetBrowser),
    },
    build: {
      outDir,
      emptyOutDir: true,
      sourcemap: false,
      rollupOptions: {
        input,
        output: {
          entryFileNames: (chunkInfo) => {
            if (chunkInfo.name === 'background') return 'background.js';
            if (chunkInfo.name === 'connect-bridge') return 'connect-bridge.js';
            return 'assets/[name]-[hash].js';
          },
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
    },
    test: {
      environment: 'jsdom',
      include: ['tests/**/*.test.ts'],
    },
  };
});
