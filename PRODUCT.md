# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Professionals across Spanish- and English-speaking markets applying to corporate, technical, and digital roles who need each application tailored to a specific job posting without rewriting their resume from scratch or risking ATS rejection.

## Product Purpose

**Sastre laboral** (*"CVs a medida"*) consolidates a candidate's existing resumes into a single verified Master Profile and tailors truthful, language-matched, single-column ATS-ready CVs for each target job posting, ready to edit live and download immediately in both PDF and Microsoft Word (`.docx`).

## Positioning

Unlike generic AI resume builders that hallucinate skills or trap content in multi-column decorative templates that break ATS parsers, Sastre laboral draws strictly from the candidate's uploaded CVs, separates unmatched job requirements into an honest gap note instead of inventing credentials, matches the job posting's language automatically, and outputs both selectable PDF 1.7 and editable Word OOXML (`.docx`) documents.

## Operating Context

- Visitors arrive on `/` in either Spanish or English (detected from browser `Accept-Language` / `navigator.languages`, with manual language switching) and can test a real job link or job description right on the landing page before signing up.
- Signed-in users manage their consolidated career history in `/profile` (uploading `.pdf`, `.docx`, `.odt`, or `.txt` files stored privately per tenant in Cloudflare R2 and structured into Supabase PostgreSQL), paste or extract job postings in `/tailor`, fine-tune bullets side-by-side with a live ATS sheet preview in `/tailor/[id]`, and revisit or re-download past runs in `/dashboard`.
- Users work across desktop and mobile browsers in varying ambient lighting, requiring native light and dark themes synced to the browser's `prefers-color-scheme` default with an unobtrusive icon-only sun/moon override.

## Capabilities and Constraints

- Runtime: Astro 6 SSR on Cloudflare Workers (`@astrojs/cloudflare` v13) with React 19 interactive islands.
- Authentication & isolation: Clerk (`@clerk/astro`) protecting `/dashboard`, `/profile`, `/tailor`, and `/api/*`; strict per-user isolation in Supabase and Cloudflare R2 (`users/{clerk_user_id}/...`).
- Pure-JS document generation (`pdf-lib` for PDF 1.7 and `fflate` for OOXML `.docx`) compatible with `workerd`.
- Bilingual UI (`es` and `en`) negotiated from the user's browser default language with persistent `sl_locale` cookie override.
- No pricing tiers, customer logos, or unverified commercial claims are stated at this stage.

## Brand Commitments

- Brand name: **Sastre laboral** (kept consistent across both Spanish and English interfaces).
- Spanish slogan: **CVs a medida** (with idiomatic English counterpart for English-language visitors).
- Distinct, unique visual identity replacing the prior Furrow notebook theme.
- Light and dark color modes matched automatically to the user's browser `prefers-color-scheme` preference, paired with a simple icon-only sun and moon toggle button.

## Evidence on Hand

- Live interactive job-prompt form on `/` with realistic Spanish and English sample job descriptions (`src/components/LandingTryPrompt.tsx`).
- Synthetic demonstration candidate preview (`Valeria Rojas`) showing single-column ATS output, merged source CVs, and separated matched vs. missing skills (`src/pages/index.astro`).
- Working Master Profile upload/editor, SSRF-safe job URL extractor with paste fallback, live CV workspace editor, and dual PDF/ODT exporters.
- Absent: real customer testimonials, third-party press quotes, benchmark percentages, or pricing plans (must not be fabricated).

## Product Principles

1. **Strict truthfulness over flattery:** Never fabricate skills, roles, or metrics; surface missing job keywords separately so candidates stay credible.
2. **Parser-first document craft:** Every exported CV prioritizes clean single-column structure, selectable text, and native editability in PDF and ODT.
3. **Zero-friction entry:** Let visitors paste a target job immediately on the first screen and preserve their draft seamlessly through sign-up and CV upload.
4. **Native bilingual & ambient comfort:** Respect the visitor's browser language (`es`/`en`) and color-scheme preference (`light`/`dark`) automatically from the first render.
