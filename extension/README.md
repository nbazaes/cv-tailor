# Sastre laboral — Browser Extension (Chrome & Firefox)

Manifest V3 browser extension for **Sastre laboral** (`https://sastre.bazaes.cl`), built with React 19, TypeScript, and Vite.

## Build Requirements (for Mozilla AMO / Reproducible Builds)

- **Node.js**: 20.x or 22.x LTS
- **pnpm**: 10.x or 11.x (`corepack enable` or `npm i -g pnpm`)

## Reproduce the Production Firefox Build

From the archive root directory:

```bash
pnpm --dir extension install --ignore-workspace
TARGET_BROWSER=firefox VITE_API_ORIGIN=https://sastre.bazaes.cl pnpm --dir extension build:firefox
```

The built Firefox extension is emitted to `extension/dist-firefox/`.

## Reproduce the Production Chrome Build

```bash
pnpm --dir extension install --ignore-workspace
VITE_API_ORIGIN=https://sastre.bazaes.cl pnpm --dir extension build
```

The built Chrome extension is emitted to `extension/dist/`.

## Tests & Typecheck

```bash
pnpm --dir extension check
pnpm --dir extension test
```
