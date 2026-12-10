import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');
const EXT_DIR = resolve(ROOT, 'extension');
const RELEASE_DIR = resolve(EXT_DIR, 'release');

const extPkg = JSON.parse(readFileSync(resolve(EXT_DIR, 'package.json'), 'utf-8'));
const version = String(extPkg.version || '0.1.0');
const viteBin = resolve(EXT_DIR, 'node_modules/.bin/vite');

function runViteBuild(targetBrowser) {
  const env = {
    ...process.env,
    TARGET_BROWSER: targetBrowser,
    VITE_API_ORIGIN: process.env.VITE_API_ORIGIN || 'https://sastre.bazaes.cl',
  };
  execFileSync(viteBin, ['build'], {
    cwd: EXT_DIR,
    env,
    stdio: 'inherit',
  });
}

function collectFiles(dir, baseDir, out, ignoreFn) {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const relPath = relative(baseDir, fullPath).replace(/\\/g, '/');
    if (ignoreFn && ignoreFn(relPath, entry)) continue;
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      collectFiles(fullPath, baseDir, out, ignoreFn);
    } else if (stats.isFile()) {
      out[relPath] = new Uint8Array(readFileSync(fullPath));
    }
  }
}

function writeZip(zipPath, filesMap) {
  const zipped = zipSync(filesMap, { level: 9 });
  writeFileSync(zipPath, zipped);
  const kb = (zipped.byteLength / 1024).toFixed(1);
  console.log(`✓ ${relative(ROOT, zipPath)} (${kb} KB, ${Object.keys(filesMap).length} files)`);
}

mkdirSync(RELEASE_DIR, { recursive: true });

console.log('1/4 Building Chrome production bundle (https://sastre.bazaes.cl)...');
runViteBuild('chrome');

console.log('2/4 Building Firefox production bundle (https://sastre.bazaes.cl)...');
runViteBuild('firefox');

console.log('3/4 Packaging browser store zips...');
const chromeFiles = {};
collectFiles(resolve(EXT_DIR, 'dist'), resolve(EXT_DIR, 'dist'), chromeFiles);
writeZip(resolve(RELEASE_DIR, `sastre-laboral-chrome-v${version}.zip`), chromeFiles);

const firefoxFiles = {};
collectFiles(resolve(EXT_DIR, 'dist-firefox'), resolve(EXT_DIR, 'dist-firefox'), firefoxFiles);
writeZip(resolve(RELEASE_DIR, `sastre-laboral-firefox-v${version}.zip`), firefoxFiles);

console.log('4/4 Packaging clean source archive for Mozilla AMO review...');
const sourceFiles = {};
collectFiles(EXT_DIR, ROOT, sourceFiles, (relPath, entry) => {
  if (
    entry === 'node_modules' ||
    entry === 'dist' ||
    entry === 'dist-firefox' ||
    entry === 'release' ||
    entry === '.DS_Store'
  ) {
    return true;
  }
  return relPath.includes('/node_modules/') || relPath.includes('/release/');
});

// Include the shared project files imported by extension/src
const sharedFiles = [
  'src/types/cv.ts',
  'src/lib/match-score.ts',
  'src/styles/tokens.css',
  'public/favicon.png',
  'public/favicon.svg',
  'LICENSE',
];
for (const rel of sharedFiles) {
  const full = resolve(ROOT, rel);
  if (existsSync(full)) {
    sourceFiles[rel] = new Uint8Array(readFileSync(full));
  }
}

writeZip(resolve(RELEASE_DIR, `sastre-laboral-firefox-source-v${version}.zip`), sourceFiles);
console.log('\nDone! Release packages are ready in extension/release/.');
