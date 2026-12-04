# Sastre laboral (`cv-tailor`)

Aplicación web full-stack bilingüe (**Español e Inglés**) construida sobre **Astro 6 SSR + Cloudflare Workers**, **Clerk**, **Supabase PostgreSQL**, **Cloudflare R2** y **Google Gemini** (`@google/genai`), diseñada con el sistema visual **Hallmark `Ribbon` (Lull) × Sastre laboral** (modos Light y Dark sincronizados con `prefers-color-scheme` del navegador).

- **Sitio**: [sastre.bazaes.cl](https://sastre.bazaes.cl)
- **Marca**: **Sastre laboral** — *"CVs a medida."*
- **Idiomas**: Detección automática en SSR desde `Accept-Language` (con fallback en navegador y selector persistente `sl_locale` en `/` y `/en`).

## Funcionalidades principales

1. **Portada bilingüe y SEO técnico (`/` y `/en`)**
   - Prompt interactivo para pegar un enlace o descripción de oferta laboral; si el usuario no ha iniciado sesión, guarda el borrador en `sessionStorage` y abre el registro de Clerk integrado.
   - Metadatos `canonical`, `hreflang` (`es-CL`, `es`, `en`, `x-default`), OpenGraph (`1200×630` PNG), `robots.txt`, `sitemap.xml` y JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`, `FAQPage`).
   - Páginas legales bilingües (`/privacidad`, `/terminos`, `/en/privacy`, `/en/terms`) y lista de interés para el **Pase de Búsqueda Pro** (`/api/waitlist-pro`).

2. **Perfil Maestro unificado (`/profile`)**
   - Subida de uno o más CVs existentes (`PDF`, `DOCX`, `ODT`, `TXT`) almacenados de forma privada en **Cloudflare R2** bajo `users/{clerk_user_id}/uploads/...`.
   - Extracción y fusión automática con Gemini en un único **Perfil Maestro** editable guardado en **Supabase PostgreSQL** con RLS estricto.

3. **Extracción de ofertas (con soporte especial para Chile)**
   - Scraper SSRF-safe (`8s` timeout, límite `1 MB`) con soporte para JSON-LD `JobPosting`, datos Next.js, decodificación de charsets y adaptadores para portales chilenos (**Get on Board, Chiletrabajos, Mipleo, BNE, Buk, AIRA**), con fallback limpio a pegado manual ante muros de login o anti-bot.

4. **Confección ATS sin alucinaciones y exportación dual (`/tailor` y `/tailor/[id]`)**
   - Aplica las reglas de [`resume-ats-optimizer`](https://github.com/Paramchoudhary/ResumeSkills/blob/main/skills/resume-ats-optimizer/SKILL.md) con coincidencia automática de idioma con la oferta, contexto ATS chileno (sin penalizar cláusulas de Ley 21.015 o pretensiones de renta) y regla estricta anti-invención (las habilidades ausentes se listan en `missingKeywords`).
   - Edición en vivo, refinamiento asistido, modo **1 página estricta (`onePage`)** y exportación pure-JS apta para ATS de una sola columna en **PDF** (`pdf-lib`) y **Word `.docx`** (OOXML con `fflate`).

## Arquitectura y stack

| Capa | Tecnología |
| --- | --- |
| Framework & SSR | Astro 6 (`@astrojs/cloudflare`, islas React 19) |
| Runtime & Edge | Cloudflare Workers (`workerd` + `nodejs_compat`) |
| Almacenamiento privado | Cloudflare R2 (`CV_BUCKET` → `cv-tailor-docs`) |
| Autenticación | Clerk (`@clerk/astro`) |
| Base de datos | Supabase PostgreSQL (RLS habilitado, acceso `service_role` solo en servidor) |
| IA generativa | Google Gemini (`@google/genai`, `gemini-2.5-flash` por defecto) |
| Tests & calidad | Vitest (12 suites / 51 tests), `astro check`, `sloplint` |

## Desarrollo local

### Requisitos
- Node.js 20+ y `pnpm`
- Cuentas/claves de Clerk, Supabase, Google AI Studio (Gemini) y Cloudflare (para deploy)

### Configuración

1. Instala dependencias:
   ```bash
   pnpm install
   ```

2. Crea `.env` y `.dev.vars` a partir de [`.env.example`](./.env.example):
   ```bash
   cp .env.example .env
   cp .env.example .dev.vars
   ```
   Completa las claves (`PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`).

3. Aplica las migraciones de Supabase si usas un proyecto nuevo:
   ```bash
   supabase db push --remote --yes
   ```

4. Inicia el servidor local de desarrollo (Cloudflare Workers + R2 local):
   ```bash
   pnpm run dev
   ```

### Scripts disponibles

```bash
pnpm run dev        # Servidor local Astro + Cloudflare Workers
pnpm run check      # Typecheck Astro + TypeScript
pnpm run test       # Suite unitaria e integración (Vitest)
pnpm run build      # Build de producción para Cloudflare Workers
pnpm run deploy     # Build + despliegue a Cloudflare Workers (wrangler deploy)
pnpm run cf-typegen # Regenera tipos de bindings en worker-configuration.d.ts
```

## Despliegue a producción (Cloudflare Workers)

1. Configura la instancia **Production** en Clerk para `sastre.bazaes.cl` (subdominio Frontend API `clerk.sastre.bazaes.cl`) y obtén `pk_live_...` y `sk_live_...`.
2. Asegura que el bucket R2 `cv-tailor-docs` exista en tu cuenta de Cloudflare y que las migraciones de `supabase/migrations/` estén aplicadas en producción.
3. Compila y despliega pasando las claves públicas live de Clerk y Turnstile (las variables `PUBLIC_*` se inyectan en build time):
   ```bash
   PUBLIC_CLERK_PUBLISHABLE_KEY="pk_live_..." PUBLIC_TURNSTILE_SITEKEY="0x4..." pnpm run deploy
   ```
4. Carga los secretos de runtime en el Worker:
   ```bash
   pnpm wrangler secret put CLERK_SECRET_KEY
   pnpm wrangler secret put PUBLIC_CLERK_PUBLISHABLE_KEY
   pnpm wrangler secret put SUPABASE_URL
   pnpm wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   pnpm wrangler secret put GEMINI_API_KEY
   pnpm wrangler secret put TURNSTILE_SECRET
   ```
5. Las variables no secretas (`PUBLIC_SITE_URL`, `PUBLIC_CLERK_SIGN_IN_URL`, `PUBLIC_CLERK_SIGN_UP_URL`, `GEMINI_MODEL`, `ENFORCE_QUOTAS="true"`, `TURNSTILE_HOSTNAMES="sastre.bazaes.cl"`) y el dominio custom `sastre.bazaes.cl` se gestionan desde [`wrangler.jsonc`](./wrangler.jsonc).

## Seguridad y multi-tenancy

- `src/middleware.ts` protege `/dashboard*`, `/profile*`, `/tailor*` y `/api/*` (excepto `/api/waitlist-pro` y `/api/guest-trial*`) mediante `clerkMiddleware()` e inyecta cabeceras de seguridad (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`).
- Los endpoints públicos `/api/guest-trial` y `/api/waitlist-pro` cuentan con Cloudflare Rate Limiting y verificación server-side de **Cloudflare Turnstile** (`src/lib/turnstile.ts`).
- Toda consulta a Supabase y toda clave en R2 valida pertenencia estricta a `clerk_user_id` (`users/{userId}/...`). Las tablas tienen RLS activado sin políticas públicas (`anon` bloqueado).

## Licencia y avisos de terceros

El código fuente de **Sastre laboral** se distribuye bajo la licencia **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** — consulta [`LICENSE`](./LICENSE).

Todas las licencias y atribuciones de terceros —incluyendo la licencia MIT de [`Paramchoudhary/ResumeSkills`](https://github.com/Paramchoudhary/ResumeSkills) (`resume-ats-optimizer`) y [`iart-ai/web-animation-skills`](https://github.com/iart-ai/web-animation-skills)— están documentadas en [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) y en el directorio [`licenses/`](./licenses/).
