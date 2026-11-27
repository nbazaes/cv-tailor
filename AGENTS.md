# Sastre laboral (`cv-tailor`)

Aplicación full-stack bilingüe (**Español e Inglés**) en **Astro 6 SSR + Cloudflare Workers** (`@astrojs/cloudflare` v13, islas React 19) bajo la marca **Sastre laboral** (*"CVs a medida"*), para confeccionar CVs automáticamente con **Google Gemini** (`@google/genai`), autenticación con **Clerk**, persistencia en **Supabase PostgreSQL** y almacenamiento privado de documentos en **Cloudflare R2**, diseñada con **Hallmark `Ribbon` (Lull) × paleta Sastre laboral** (modos Light y Dark sincronizados automáticamente con `prefers-color-scheme` del navegador y botón sol/luna).

## Estructura

- `src/pages/` — Páginas Astro SSR y endpoints de API:
  - `/` (`index.astro`) y `/en` (`en/index.astro`) — Portadas públicas indexables en Español (`/`) e Inglés (`/en`) construidas sobre `src/components/LandingPage.astro` con distintivo **Beta**, SEO técnico (`canonical`, `hreflang`, OpenGraph `1200×630` PNG, JSON-LD `SoftwareApplication` + `FAQPage`), comparativa técnica, sección de **Acceso Beta Gratuito (5 CVs incluidos)** + lista de interés del **Pase de Búsqueda Pro** (`ProWaitlistBox.tsx`) y prompt interactivo (`LandingTryPrompt.tsx`).
  - `/robots.txt` (`robots.txt.ts`) y `/sitemap.xml` (`sitemap.xml.ts`) — Endpoints dinámicos de rastreo e indexación bilingüe gobernados por `PUBLIC_SITE_URL` (`https://sastre.bazaes.cl` por defecto).
  - `/dashboard` (`dashboard.astro`), `/profile` (`profile.astro`), `/tailor` (`tailor/index.astro`), `/tailor/[id]` (`tailor/[id].astro`) — Vistas protegidas por Clerk (`noindex, nofollow`). El módulo `/tailor` requiere `profiles.is_complete = true` (las restricciones de cupo en `src/lib/quota.ts` están desactivadas por defecto salvo `ENFORCE_QUOTAS=true`).
  - `/sign-in/[...index].astro` y `/sign-up/[...index].astro` — Rutas catch-all de Clerk (`@clerk/astro`, `noindex`). No crear `sign-in.astro` ni `sign-up.astro` planos en paralelo.
  - `src/pages/api/` — Endpoints SSR protegidos (`profile/`, `profile/upload-cv.ts`, `jobs/extract-url.ts`, `tailor/generate.ts`, `tailor/[id]/index.ts`, `tailor/[id]/refine.ts`, `tailor/[id]/download.ts`) más el endpoint público `waitlist-pro.ts` para registrar interés en el Pase Pro en `public.pro_waitlist`.
- `src/components/` — Islas React interactivas (`LandingTryPrompt.tsx`, `ProfileManager.tsx`, `JobInputForm.tsx`, `TailoredCvWorkspace.tsx`, `TailoringOverlay.tsx`, `ThemeToggle.tsx`, `LanguageToggle.tsx`, `BastingSpinner.tsx`).
- `src/lib/` — Lógica de servidor compatible 100% con el runtime `workerd` de Cloudflare Workers (más utilidades cliente ligeras como `motion.ts` para `prefers-reduced-motion` en tres niveles):
  - `i18n.ts` — Resolución de idioma (`es` / `en`) por cookie `sl_locale` y cabecera `Accept-Language` (RFC 9110) con fallback en navegador (`navigator.languages`) y diccionario completo para UI y errores de API.
  - `env.ts` — Acceso unificado a bindings/secretos mediante `import { env } from 'cloudflare:workers'` con fallback a `import.meta.env` / `process.env`.
  - `supabase.ts` — Cliente administrativo stateless (`persistSession: false`) y repositorios filtrados estrictamente por `clerk_user_id`.
  - `r2.ts` — Operaciones sobre `CV_BUCKET` (`cv-tailor-docs`) con aislamiento de prefijo `users/{clerk_user_id}/...`. Nunca exponer URLs públicas del bucket.
  - `cv-parser.ts` — Extracción pure-JS de texto desde `.docx` y `.odt` con `fflate` y codificación `inlineData` base64 para `.pdf`.
  - `job-scraper.ts` — Extracción SSRF-safe (`8s` timeout, límite de `1 MB`) priorizando JSON-LD `JobPosting` y devolviendo `{ fallbackToPaste: true }` ante bloqueos anti-bot o muros de login.
  - `gemini.ts` y `skills/resume-ats-optimizer.ts` — Extracción/fusión de `MasterProfile` y generación de `TailoredCV` aplicando las instrucciones de `Paramchoudhary/ResumeSkills` (`resume-ats-optimizer`), opción de condensación estricta a una sola página (`onePage`), coincidencia automática de idioma con la oferta y regla anti-alucinación (las habilidades ausentes van a `missingKeywords`, nunca se inventan en el CV).
  - `exporters/pdf-generator.ts` y `exporters/docx-generator.ts` — Generadores pure-JS de una sola columna aptos para ATS con soporte de auto-ajuste garantizado a 1 página (`onePage: true`): PDF 1.7 (`pdf-lib` con sanitización `WinAnsi`) y Word OOXML `.docx` (`fflate`).
- `.agents/skills/`, `licenses/` (`ResumeSkills-MIT.txt`, `WebAnimationSkills-MIT.txt`) y `THIRD_PARTY_NOTICES.md` — Copias locales de `resume-ats-optimizer` y del pack `iart-ai/web-animation-skills` (`60fps-animation`, `accessible-animation`, `micro-interaction`, `svg-animation`, `page-transition-animation`, `glassmorphism`, etc.) con avisos de licencias MIT / Apache-2.0 / OFL-1.1 listos para publicación.
- `src/styles/` — Sistema de diseño Hallmark (`tokens.css`, `base.css`, `app.css`).
- `supabase/migrations/` — Esquema PostgreSQL con RLS habilitado (`20261125000000_initial_schema.sql`).
- `tests/` — Suite de tests unitarios e integración en Vitest (`cv-parser.test.ts`, `exporters.test.ts`, `job-scraper.test.ts`, `i18n.test.ts`).

## Comandos

Ejecutar desde `/home/nicolas/Desarrollo/cv-tailor` usando `pnpm`:

- Desarrollo local (Workers `workerd` + R2 local): `pnpm run dev`
- Tests unitarios (Vitest): `pnpm run test`
- Typecheck Astro + TypeScript: `pnpm run check`
- Build de producción (Cloudflare Workers): `pnpm run build`
- Regenerar tipos de Worker (`worker-configuration.d.ts`): `pnpm run cf-typegen`
- Auditoría de diseño Hallmark (`sloplint`):
  ```bash
  node ~/.gemini/config/skills/hallmark/scripts/sloplint.mjs src --genre atmospheric
  ```

## Convenciones de trabajo

- **Runtime Cloudflare Workers**: Usa `@astrojs/cloudflare` (nunca `@astrojs/node` ni binarios nativos como LibreOffice/Puppeteer en código de producción). Mantener `compatibility_date` en `wrangler.jsonc` soportada por la versión instalada de `workerd`.
- **Variables y secretos** (`.env` y `.dev.vars` en local; `wrangler secret put` en producción):
  - `PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
  - `SUPABASE_URL` (`https://hkxkkfcehgummfsudkbg.supabase.co`), `SUPABASE_SERVICE_ROLE_KEY`
  - `GEMINI_API_KEY`, `GEMINI_MODEL` (por defecto `gemini-2.5-flash`)
  - Binding R2: `CV_BUCKET` apuntando al bucket `cv-tailor-docs`.
- **Seguridad multi-tenant**:
  - `src/middleware.ts` protege `/dashboard*`, `/profile*`, `/tailor*` y `/api/*` con `clerkMiddleware()`. En rutas API usar `context.locals.auth()`.
  - Toda consulta a Supabase y toda clave en R2 debe validar pertenencia a `userId` (`users/${userId}/...`). Las tablas tienen RLS activado sin políticas públicas (`anon` bloqueado; acceso solo vía `service_role` en servidor).
- **Sistema de diseño Atelier de Sastrería (`DESIGN.md`, `modes: light+dark`)**:
  - Nunca declarar colores literales (`#...`, `rgb()`, `oklch()`) ni `font-family` fuera de `src/styles/tokens.css`. Usar siempre tokens `var(--color-*)`, `var(--font-*)` y escala `var(--space-*)`.
  - Mantener paridad Light/Dark mediante `:root:not([data-mode])` sincronizado con `@media (prefers-color-scheme: dark)` del navegador por defecto, y override opcional en `[data-mode="dark" | "light"]` (`localStorage` `sastre-laboral-theme`) controlado desde el botón icono sol/luna (`ThemeToggle.tsx`).
  - Respetar el Floor de Hallmark: `overflow-x: clip` en `html, body`, sin `transition: all`, sin eyebrows ni etiquetas en mayúsculas espaciadas, controles interactivos de `44px–52px` con `:focus-visible` instantáneo, máximo tres pesos tipográficos (`400`, `500`, `600`), y `--color-accent` solo como relleno con `--color-accent-ink` (nunca como color de texto).
  - Antes de cerrar cambios de UI, ejecutar `sloplint.mjs` y asegurar `0 FAIL` y `0 REFLEX` abiertos.

## Referencias útiles

- Proyecto Supabase vinculado: `hkxkkfcehgummfsudkbg` (`sa-east-1`). Para empujar nuevas migraciones remotas: `supabase db push --remote --yes`.
- Para reclamar la instancia de desarrollo de Clerk en tu cuenta: `clerk auth login` dentro de la raíz del proyecto.
