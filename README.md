# Sastre laboral (`cv-tailor`)

Full-stack bilingual (**Spanish & English**) web application built on **Astro 6 SSR + Cloudflare Workers**, **Clerk**, **Supabase PostgreSQL**, **Cloudflare R2**, and **Google Gemini** (`@google/genai`), designed with a custom fusion of **Hallmark Lull (`Ribbon`)** and the **Sastre laboral** palette (browser-synced Light & Dark modes with an icon-only sun/moon toggle).

- **Brand**: **Sastre laboral** — *"CVs a medida."*
- **Automatic Language Detection**: Negotiates Spanish (`es`) or English (`en`) automatically on SSR from the visitor's browser `Accept-Language` header (with `navigator.languages` client fallback and a persistent `sl_locale` language switcher).

## User Flow

1. **Interactive Showcase & Prompt Gate (`/`)**: Visitors inspect how Sastre laboral works and paste a job link or job description into the live prompt card. Submitting while signed out saves their draft in `sessionStorage` and opens an embedded Clerk registration modal right on the page.
2. **CV Upload & Master Profile (`/profile`)**: Signed-in users upload one or more CVs (`PDF`, `DOCX`, `ODT`, `TXT`). Originals are stored privately in **Cloudflare R2** (`users/{clerk_user_id}/uploads/...`), while Gemini extracts and merges all career records into a single editable **Master Profile** in **Supabase**.
3. **Tailor & Dual Export (`/tailor` & `/tailor/[id]`)**: Once the Master Profile is complete, users attach a job posting link (with SSRF-safe JSON-LD extraction and graceful paste fallback) or paste job body text, and can optionally enable **One-Page CV** mode. Gemini applies the embedded [`resume-ats-optimizer`](https://github.com/Paramchoudhary/ResumeSkills/blob/main/skills/resume-ats-optimizer/SKILL.md) skill rules to produce a truthful, language-matched, single-column ATS CV that users can quick-edit live (including toggling single-page export) before downloading **`.pdf`** (`pdf-lib`) and **`.docx`** (OOXML WordprocessingML via `fflate`).

## Licensing & Third-Party Notices

All third-party licenses and attributions required for publishing—including the MIT License for [`Paramchoudhary/ResumeSkills`](https://github.com/Paramchoudhary/ResumeSkills) (`resume-ats-optimizer`) and all runtime/build packages—are documented in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md) and [`licenses/ResumeSkills-MIT.txt`](./licenses/ResumeSkills-MIT.txt).

## Local Setup

1. Add your Google AI Studio testing key to `.env` and `.dev.vars`:
   ```bash
   GEMINI_API_KEY=your_google_ai_studio_key
   ```
   *(Clerk keys, Supabase URL/Service Role key, and R2 bucket `cv-tailor-docs` are already provisioned.)*

2. Run the local Cloudflare Workers dev server:
   ```bash
   pnpm run dev
   ```

3. Run tests, typechecks, and production build:
   ```bash
   pnpm run test
   pnpm run check
   pnpm run build
   ```
