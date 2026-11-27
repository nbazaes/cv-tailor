---
name: "Sastre laboral"
description: "Calm machined career instrument for truthful, single-column ATS CVs in Spanish and English."
colors:
  accent: "oklch(53% 0.2 28)"
  accent-hover: "oklch(47% 0.19 28)"
  accent-ink: "oklch(98.5% 0.005 85)"
  accent-soft: "oklch(93.5% 0.032 28)"
  focus: "oklch(50% 0.2 28)"
  brass: "oklch(50% 0.105 78)"
  green: "oklch(44% 0.12 155)"
  green-soft: "oklch(92.5% 0.038 155)"
  error: "oklch(48% 0.19 27)"
  paper: "oklch(97.2% 0.007 248)"
  paper-2: "oklch(99.1% 0.005 248)"
  paper-3: "oklch(94.6% 0.012 252)"
  bed: "oklch(92.8% 0.015 252)"
  sheet: "oklch(99.5% 0.004 248)"
  hero-sky: "oklch(93.8% 0.016 252)"
  horizon: "oklch(89.5% 0.02 254)"
  ink: "oklch(18.5% 0.036 258)"
  ink-2: "oklch(30% 0.032 258)"
  muted: "oklch(44% 0.026 258)"
  rule: "oklch(85.5% 0.016 254)"
  rule-2: "oklch(90% 0.012 252)"
  band: "oklch(17.5% 0.038 258)"
  band-2: "oklch(21.5% 0.04 258)"
  band-ink: "oklch(95.5% 0.008 248)"
  band-muted: "oklch(76% 0.022 252)"
  band-rule: "oklch(30% 0.038 258)"
  dark-paper: "oklch(13.8% 0.03 258)"
  dark-paper-2: "oklch(18.6% 0.034 258)"
  dark-bed: "oklch(11.8% 0.027 258)"
  dark-sheet: "oklch(23% 0.034 258)"
  dark-ink: "oklch(95% 0.008 248)"
  dark-muted: "oklch(72.5% 0.022 252)"
  dark-rule: "oklch(29% 0.034 258)"
  dark-accent: "oklch(67% 0.19 29)"
  dark-accent-hover: "oklch(72% 0.18 30)"
  dark-accent-ink: "oklch(14.5% 0.03 258)"
  dark-brass: "oklch(79% 0.115 80)"
  dark-green: "oklch(73% 0.12 155)"
typography:
  display:
    fontFamily: "\"Instrument Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.85rem, 4.6vw + 1rem, 4.9rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "\"Instrument Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.1rem, 2.6vw + 1rem, 3.35rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  title:
    fontFamily: "\"Instrument Sans\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.25rem, 0.75vw + 0.875rem, 1.5625rem)"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "-0.035em"
  lead:
    fontFamily: "\"Figtree\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.125rem, 0.35vw + 1rem, 1.3125rem)"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "\"Figtree\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
    fontFeature: "\"tnum\" 1"
  label:
    fontFamily: "\"Figtree\", ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.5
  mono:
    fontFamily: "\"JetBrains Mono\", ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\" 1"
rounded:
  part: "8px"
  bed: "14px"
  card: "20px"
  entry: "20px"
  pill: "999px"
spacing:
  3xs: "2px"
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  2xl: "64px"
  3xl: "96px"
  4xl: "144px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
    textColor: "{colors.accent-ink}"
  button-secondary:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-quiet:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 24px"
    height: "52px"
  button-compact:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  button-icon:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    width: "44px"
    height: "44px"
    padding: "0"
  chip-sample:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "44px"
  segmented-switcher:
    backgroundColor: "{colors.bed}"
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "4px"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.part}"
    padding: "0 16px"
    height: "48px"
  instrument-panel:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    rounded: "{rounded.entry}"
  instrument-bed:
    backgroundColor: "{colors.bed}"
    textColor: "{colors.ink}"
    rounded: "{rounded.bed}"
    padding: "24px"
  cv-sheet:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "40px"
  badge-status:
    backgroundColor: "{colors.bed}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
---

# Design System: Sastre laboral

## Overview

**Creative North Star: "The Machined Tailoring Instrument"**

Sastre laboral fuses Hallmark's Lull (`Ribbon`) machined-instrument grammar with a bespoke tailoring palette of chalked cool-slate cotton, midnight worsted wool, signal vermilion, and warm brass. Instead of treating resume tailoring as a noisy SaaS dashboard or a skeuomorphic paper notebook, the interface behaves like a calm, top-lit precision instrument set over a quiet atmospheric horizon. All dimensional energy concentrates in interactive housings—machined outer shells with 1px specular top edges and recessed inner input beds—while reading sections, ATS previews, and application ledgers rest flat between crisp 1px hairlines.

Every surface operates natively across Spanish (`es`) and English (`en`) and adapts automatically to the browser's `prefers-color-scheme` preference from first paint, paired with an unobtrusive 44×44px sun/moon icon override in the masthead. The visual system deliberately rejects decorative multi-column resume templates, floating card grids, uppercase kicker/eyebrow labels above headings, and ungrounded neon gradients so candidates trust that their career history is handled with parser-grade discipline.

**Key Characteristics:**
- Top-lit machined instrument housings (`20px` outer shell around a `14px` recessed input bed) set against flat `1px` hairline reading sections.
- Chalked cool-slate cotton (`oklch(97.2% 0.007 248)`) in light mode and midnight worsted blue-black (`oklch(13.8% 0.03 258)`) in dark mode, synced automatically to `prefers-color-scheme`.
- Sparse signal-vermilion pill actions (`52px` primary, `44px` compact) paired with warm brass tabular index readouts and horizon pin-lights.
- Upright regular-weight `Instrument Sans` (`400`, `-0.035em` tracking) display typography anchored by `Figtree` prose and `JetBrains Mono` numeric readouts.
- Strict parser-first ATS document sheets (`--color-sheet`) that stay single-column, flat, and typographically disciplined in live previews.

## Colors

A cool architectural neutral field of chalked slate-cotton and midnight worsted navy punctuated by scarce signal vermilion for committed actions and warm brass for precision index readouts.

### Primary
- **Signal Vermilion** (`oklch(53% 0.2 28)` light / `oklch(67% 0.19 29)` dark): Primary CTA pill fill, active segmented tab pill, wordmark tailoring-shear icon, text input caret, focus border shift, and `24%` oklab text-selection wash.
- **Pressed Vermilion** (`oklch(47% 0.19 28)` light / `oklch(72% 0.18 30)` dark): Hover state for primary pill actions, deepening in light mode and brightening in dark mode to preserve tactile contrast.
- **Vermilion Ink** (`oklch(98.5% 0.005 85)` light / `oklch(14.5% 0.03 258)` dark): High-contrast label color paired strictly with Signal Vermilion fills.
- **Vermilion Wash & Focus Ring** (`oklch(93.5% 0.032 28)` soft wash; `oklch(50% 0.2 28)` light focus / `oklch(70% 0.18 29)` dark focus): Accented status banners and universal `2px` `:focus-visible` outlines.

### Secondary
- **Tailor's Brass** (`oklch(50% 0.105 78)` light / `oklch(79% 0.115 80)` dark): Instrument header index tags (`.entry__tag`), decimal-leading-zero step counters (`01`–`03`), sample-chip hover borders, and distant horizon pin-lights on the hero canvas.

### Tertiary
- **Verification Sage** (`oklch(44% 0.12 155)` light / `oklch(73% 0.12 155)` dark, paired with soft fill `oklch(92.5% 0.038 155)`): Ready-profile badges (`.badge--ready`) and positive completion indicators.
- **Validation Crimson** (`oklch(48% 0.19 27)` light / `oklch(73% 0.16 27)` dark): Inline validation feedback (`.field-help--error`) when required job inputs or uploads fail checks.

### Neutral
- **Chalked Slate Cotton & Raised Paper** (`oklch(97.2% 0.007 248)` base `--color-paper`, `oklch(99.1% 0.005 248)` top-lit `--color-paper-2`, `oklch(94.6% 0.012 252)` lower gradient stop `--color-paper-3`): Default page ground, secondary section band, and vertical gradient stops across machined panels and neutral pills in light mode.
- **Recessed Instrument Bed** (`oklch(92.8% 0.015 252)` light / `oklch(11.8% 0.027 258)` dark): Inset well inside `.entry` housings, `.seg` tab tracks, `.keywords-strip`, and neutral `.badge` pills.
- **ATS Document Sheet** (`oklch(99.5% 0.004 248)` light / `oklch(23% 0.034 258)` dark): Crisp brightest plane reserved for `.sheet` containers, live single-column CV previews, and empty-state ledgers.
- **Horizon Stage Gradient** (`oklch(93.8% 0.016 252)` sky to `oklch(89.5% 0.02 254)` horizon in light mode; `oklch(17.8% 0.038 256)` to `oklch(11.4% 0.026 258)` in dark mode): Vertical atmospheric backdrop behind the landing hero stage.
- **Midnight Worsted Ink Scale** (`oklch(18.5% 0.036 258)` primary `--color-ink`, `oklch(30% 0.032 258)` secondary `--color-ink-2`, `oklch(44% 0.026 258)` `--color-muted` in light mode; `oklch(95% 0.008 248)`, `oklch(84.5% 0.015 250)`, and `oklch(72.5% 0.022 252)` in dark mode): Primary headings/copy, secondary inline labels, and supporting hints/table headers.
- **Structural Hairlines** (`oklch(85.5% 0.016 254)` `--color-rule` and `oklch(90% 0.012 252)` `--color-rule-2` in light mode; `oklch(29% 0.034 258)` and `oklch(24.5% 0.032 258)` in dark mode): `1px` dividers across masthead, level rows, index tables, inputs, and sheets.
- **Midnight Worsted Wool Band** (`oklch(17.5% 0.038 258)` `--color-band`, `oklch(21.5% 0.04 258)` `--color-band-2`, `oklch(95.5% 0.008 248)` `--color-band-ink`, `oklch(76% 0.022 252)` `--color-band-muted`, `oklch(30% 0.038 258)` `--color-band-rule` in light mode; `oklch(18.4% 0.038 258)`, `oklch(13.4% 0.03 258)`, `oklch(95% 0.008 248)`, `oklch(75% 0.022 252)`, `oklch(29.5% 0.036 258)` in dark mode): Full-bleed dark contrast band (`.band-worsted`) anchoring the interactive ATS pipeline showcase across both light and dark modes.
- **Dark Mode Worsted Grounds** (`oklch(13.8% 0.03 258)` `--color-paper`, `oklch(18.6% 0.034 258)` `--color-paper-2`, `oklch(15.8% 0.032 258)` `--color-paper-3`): Deep blue-black worsted wool surfaces when dark mode is active.

### Named Rules
**The Signal Vermilion Scarcity Rule.** Primary vermilion (`oklch(53% 0.2 28)` light / `oklch(67% 0.19 29)` dark) is reserved strictly for primary commitment pills, active segmented tabs, focus outlines, the wordmark shear icon, and caret/selection highlights—never for section backgrounds, decorative badges, or large promotional banners.

**The Brass Readout Rule.** Tailor's Brass (`oklch(50% 0.105 78)` light / `oklch(79% 0.115 80)` dark) marks precision metadata—panel index tags, numbered step counters, sample-chip hover borders, and horizon pin-lights—and is never used as a button background or long-form text color.

**The System-Synced Mode Rule.** Color mode follows the browser's `prefers-color-scheme` media query automatically with no `data-mode` attribute on `<html>`; `data-mode="light"` or `data-mode="dark"` is set only when the user explicitly toggles away from their OS default, and is cleared whenever the chosen mode matches the OS preference again.

## Typography

**Display Font:** Instrument Sans (with `ui-sans-serif, system-ui, sans-serif`)
**Body Font:** Figtree (with `ui-sans-serif, system-ui, sans-serif`)
**Label/Mono Font:** JetBrains Mono (with `ui-monospace, monospace`)

**Character:** Upright, architectural `Instrument Sans` headings at regular weight (`400`) and tight negative tracking (`-0.035em`) give the interface calm mechanical authority without shouting, while `Figtree` keeps bilingual Spanish/English forms effortless to scan and `JetBrains Mono` locks numeric readouts onto a tabular grid.

### Hierarchy
- **Display** (`400`, `clamp(2.85rem, 4.6vw + 1rem, 4.9rem)`, line-height `1.04`, tracking `-0.035em`): Hero stage and worktable `h1` titles, constrained to `max-width: 18ch` with `text-wrap: balance`.
- **Headline** (`400`, `clamp(2.1rem, 2.6vw + 1rem, 3.35rem)`, line-height `1.04`, tracking `-0.035em`): Section `h2` headings and onboarding callouts, constrained to `max-width: 26ch` (also powers large `.level-row__figure` format specifications at `2.441rem` / `-0.03em`).
- **Title** (`500`, `clamp(1.25rem, 0.75vw + 0.875rem, 1.5625rem)`, line-height `1.2`, tracking `-0.035em`): Subsection `h3` headings, modal titles, and editor pane headings (`max-width: 36ch`); `.level-row__name` uses the same size scale at weight `400` (`-0.02em`).
- **Lead & Body** (`400`, lead `clamp(1.125rem, 0.35vw + 1rem, 1.3125rem)` at `1.55` line-height and `48ch` measure; body `1.0625rem` at `1.6` line-height and `65ch` measure): Supporting `.lead` introductions in `--color-muted` and primary reading copy in `--color-ink` with `font-variant-numeric: tabular-nums` and `text-wrap: pretty`.
- **Label & Compact UI** (`500`, `0.8125rem`–`0.875rem`, line-height `1`–`1.5`, normal tracking): Form field labels (`0.8125rem`, `--color-muted`), sample chips (`0.8125rem`), status badges (`0.8125rem`), and pill button/tab/table-header text (`0.875rem`). Sentence case only—never all-caps tracking.
- **Monospace Readout** (`400`, `0.8125rem`–`0.875rem`, `tabular-nums`): Applied via `.num`, `.figure`, and `td.num` to instrument tags, ATS match percentages, employment date ranges, uploaded file counts, and compact mobile locale codes (`ES` / `EN`).

### Named Rules
**The Upright Weight-400 Display Rule.** Primary (`h1`) and section (`h2`) display headings always render upright at weight `400` with `font-synthesis: none`, `-0.035em` letter-spacing, and `1.04` line-height; hierarchy comes from scale contrast and generous whitespace, never from bold display weights (`700+`) or synthetic italics.

**The Tabular Readout Rule.** `body` enforces `font-variant-numeric: tabular-nums` globally, and every quantitative or code-like token—match scores, date spans, step indices, file counts, and short locale tags—uses `JetBrains Mono` (`.num`) so figures align cleanly across bilingual copy changes.

## Layout

Sastre laboral uses a centered `1440px` max-width `.container` with generous horizontal gutters (`64px` desktop, stepping down to `24px` at `<= 60rem` / `960px` and `16px` at `<= 40rem` / `640px`). Both `html` and `body` enforce `overflow-x: clip`, and sticky anchor scrolling reserves `scroll-padding-top: 96px` (`--space-3xl`) to clear the `64px` (`--space-2xl`) frosted masthead.

Across both the marketing landing page and authenticated worktables, the primary spatial signature is an asymmetric **5:7 two-column split** (`grid-template-columns: minmax(0, 5fr) minmax(0, 7fr)`) separated by `--gap-columns` (`40px` desktop, `64px` on the hero stage, `16px` below `40rem`). This `5fr / 7fr` proportion governs:
1. **Hero Stage (`.hero-stage__grid`):** Quiet `Instrument Sans` copy on the left (`5fr`) paired with the tall machined job-prompt instrument (`min-height: 488px` bed) on the right (`7fr`), vertically centered inside `min-height: calc(100dvh - 64px)`.
2. **Pipeline Showcase (`.sample-sheet-grid`):** Contextual explanation on the left (`5fr`) paired with the live ATS `.sheet` preview on the right (`7fr`).
3. **Tailoring Worktable (`.tailor-split`):** Editable career fields on the left (`5fr`) paired with the live single-column ATS CV sheet on the right (`7fr`).

Vertical pacing follows a ten-step spacing ramp (`2px`, `4px`, `8px`, `12px`, `16px`, `24px`, `40px`, `64px`, `96px`, `144px`) and macro section rhythms (`120px` tight / `144px` standard / `176px` large on desktop; `80px / 96px / 120px` at `<= 60rem`; `56px / 72px / 96px` at `<= 40rem`). Authenticated worktables (`.app-page`) pad `40px` top and `96px` bottom with `40px` `.workspace-stack` intervals and structured 2-, 3-, and 4-column `.form-grid-*` field rows.

Responsive breakpoints step cleanly at three thresholds:
- **`<= 60rem` (`960px`):** Asymmetric `5fr / 7fr` splits, 3-column `.steps-list`, and 2/3-column form grids stack into a single `minmax(0, 1fr)` column; 4-column form grids step to 2 columns; primary masthead links move into a horizontally scrollable `.masthead__subnav` strip; hero stage releases its viewport-height lock.
- **`<= 44rem` (`704px`):** Masthead locale controls swap verbose labels for compact monospace codes (`.control-label-short`), `.notebook` inset margins tighten from `16px` to `8px`, and `.sheet` padding steps from `40px` to `24px`.
- **`<= 40rem` (`640px`):** All form grids stack to 1 column, `.level-row` pairs stack vertically, and `.index-table` rows linearize into stacked cards with `data-label` prefixes while visually hiding `<thead>`.

## Elevation & Depth

Sastre laboral uses a **machined-instrument hybrid depth model**: reading surfaces, data tables, and ATS CV sheets are completely flat (`--shadow-card: none`), concentrating all physical relief in interactive machined housings and pill controls. Machined surfaces simulate overhead studio lighting by pairing a subtle vertical surface gradient (`--color-paper-2` to `--color-paper-3`), a `1px` inset top specular highlight (`--edge-light` or `--edge-primary`), and a two-part ambient/key drop shadow, while input wells recess into the chassis with an inner shadow (`--shadow-bed`).

### Shadow Vocabulary
- **Machined Top Specular Edge** (`--edge-light`: `inset 0 1px 0 oklch(99.5% 0.004 248 / 0.72)` light / `inset 0 1px 0 oklch(95% 0.008 248 / 0.08)` dark): Top-edge catch-light combined with drop shadows on `.entry` housings, `.auth-dialog`, `.export-bar`, `.btn`, and `.chip-btn`.
- **Primary Pill Specular Edge** (`--edge-primary`: `inset 0 1px 0 oklch(99% 0.005 85 / 0.34)` light / `inset 0 1px 0 oklch(98% 0.006 85 / 0.28)` dark): Warm top highlight across `.btn--primary` and active `.seg__btn` vermilion pills.
- **Machined Part Shadow** (`--shadow-part`: `0 1px 0 oklch(18.5% 0.036 258 / 0.12), 0 10px 18px -8px oklch(18.5% 0.036 258 / 0.2)` light / `0 1px 0 oklch(8% 0.024 258 / 0.5), 0 10px 20px -8px oklch(8% 0.024 258 / 0.6)` dark): Tactile lift for `.btn` controls and `.export-bar` action bars.
- **Instrument Panel Shadow** (`--shadow-panel`: `0 1px 0 oklch(18.5% 0.036 258 / 0.14), 0 24px 48px -18px oklch(18.5% 0.036 258 / 0.24)` light / `0 1px 0 oklch(8% 0.024 258 / 0.55), 0 28px 56px -18px oklch(8% 0.024 258 / 0.72)` dark): Deep grounded elevation reserved for primary `.entry` instrument housings and native `<dialog class="auth-dialog">` modals (paired with `--color-backdrop` scrim).
- **Recessed Bed Shadow** (`--shadow-bed`: `inset 0 1px 3px oklch(18.5% 0.036 258 / 0.1)` light / `inset 0 2px 6px oklch(8% 0.024 258 / 0.55)` dark): Carves `.notebook` form wells and `.seg` tab tracks inward below the housing plane.
- **Flat Reading Plane** (`--shadow-card: none`): Enforced on `.sheet`, `.level-rows`, `.index-table`, and `.steps-list`.

### Named Rules
**The Instrument-Only Elevation Rule.** Drop shadows and top-edge specular highlights belong exclusively to interactive machined housings (`.entry`, `.auth-dialog`, `.export-bar`) and pill controls (`.btn`, `.chip-btn`); reading rows, index tables, step lists, and ATS CV sheets stay strictly flat (`box-shadow: none`) separated by `1px` hairlines.

**The Recessed Bed Rule.** Interactive form groups and segmented tablists sit inside a sunken `--color-bed` well (`box-shadow: var(--shadow-bed)`) nested inside an outer housing rather than stacking elevated white card upon elevated white card.

## Shapes

Corner geometry follows a strict **concentric nested radius scale** paired with **full-pill interactive controls** and **`1px` hairline rules**:
- **Outer Housings & Document Sheets (`20px` — `--radius-entry`, `--radius-card`):** Applied to `.entry` instrument panels, `.auth-dialog` modals, `.export-bar` toolbars, and `.sheet` ATS document previews.
- **Inset Beds & Callout Strips (`14px` — `--radius-bed`):** Applied to `.notebook` recessed beds nested `16px` (`--space-md`) inside `.entry` panels—preserving concentric optical curvature (`20px` outer minus `16px` margin ≈ `14px` inner)—as well as `.status-banner` and `.keywords-strip`.
- **Machined Input Slots (`8px` — `--radius-part`):** Applied to `<input>` and `<textarea>` controls inside `.field-box`, distinguishing editable text slots from pill buttons.
- **Tactile Pill Controls (`999px` — `--radius-pill`):** Applied to every button variant (`.btn`), sample loader chip (`.chip-btn`), segmented tab track and tab button (`.seg`, `.seg__btn`), navigation link (`.nav-link`), skip link (`.skip`), and status badge (`.badge`).
- **Hairline Dividers (`1px` — `--rule-hair`):** Single-pixel solid rules structure `.masthead`, `.level-rows`, `.ruled` lists, `.index-table`, `.steps-list` top borders, `.page-head`, and `.colophon` without side borders or boxy table grids.

## Components

Every component feels finely machined, quiet at rest, and unmistakably tactile under pointer or keyboard focus.

### Buttons
- **Shape:** Full pill (`999px` radius) at `52px` standard height (`0 24px` padding) for primary and workspace actions, `44px` compact height (`0 16px` padding) for masthead and table-row actions, and `44×44px` circle (`.btn--icon`) for the theme toggle.
- **Primary (`.btn--primary`):** Solid Signal Vermilion (`oklch(53% 0.2 28)` light / `oklch(67% 0.19 29)` dark) with Vermilion Ink text, matching border, `--edge-primary` inset highlight, and `--shadow-part` elevation.
- **Default Machined & Quiet (`.btn`, `.btn--quiet`):** Default `.btn` uses a vertical `--color-paper-2` to `--color-paper-3` gradient with `1px` `--color-rule` border, `--edge-light`, and `--shadow-part`; `.btn--quiet` uses a translucent `60%` `--color-paper-2` fill with `--edge-light` only (no drop shadow) for secondary navigation and toolbar controls.
- **Hover / Active / Focus / Disabled:** Hover shifts `--btn--primary` to `--color-accent-hover` and darkens neutral button borders to `--color-muted` (`240ms` `--ease-out`); `:active` depresses `translateY(1px)` (`120ms`); `:focus-visible` draws a `2px solid var(--color-focus)` ring at `2px` offset; `:disabled` drops to `0.55` opacity with `pointer-events: none`.

### Chips
- **Sample Loader Chips (`.chip-btn`):** `44px`-tall pill (`0 16px` padding, `0.8125rem` weight `500`) with a `--color-paper-2` to `--color-paper-3` gradient, `1px` `--color-rule` border, and `--edge-light`. Hover shifts text to `--color-ink` and illuminates the border in Tailor's Brass (`--color-brass`).
- **Status Badges (`.badge`, `.badge--ready`):** Compact pill (`4px 12px` padding, `0.8125rem` weight `500`) on `--color-bed` with `1px` `--color-rule` border; `.badge--ready` switches to Verification Sage wash (`--color-green-soft`) with a `--color-green` border.

### Cards / Containers
- **Machined Instrument Panel (`.entry` + `.notebook`):** `20px`-radius outer chassis with `--color-paper-2` → `--color-paper-3` gradient, `--edge-light`, and `--shadow-panel` (no outer border). Contains an `.entry__head` bar (`16px 24px 12px` padding) pairing an `Instrument Sans` `500` title with a brass `.num.entry__tag`, and wraps a `14px`-radius `.notebook` bed (`margin: 0 16px 16px`, `--color-bed`, `--shadow-bed`, `24px` internal padding).
- **ATS Document Sheet (`.sheet`):** Flat (`box-shadow: none`) `20px`-radius container in `--color-sheet` with `1px solid var(--color-rule)` and `40px` (`--space-xl`) desktop padding (`24px` below `44rem`), housing single-column `.cv-preview` resumes and `.ruled` source-file breakdowns.
- **Auth Modal Dialog (`.auth-dialog`):** Native `<dialog>` (`width: min(520px, calc(100% - 40px))`, `20px` radius) using the `.entry` machined gradient and `--shadow-panel` over `--color-backdrop`, containing a `.seg` sign-up/sign-in tablist and Clerk mount container with clean link fallback.

### Inputs / Fields
- **Style (`.field-box`):** Stacked `0.8125rem` weight-`500` `--color-muted` label (`4px` gap) above an `8px`-radius (`--radius-part`) `<input>` (`min-height: 48px`, `0 16px` padding) or vertical-resize `<textarea>` (`12px 16px` padding) on `--color-paper` with a `1px solid var(--color-rule)` stroke and `0.875rem` `Figtree` copy.
- **Focus:** Shifts stroke to `--color-accent`, brightens background to `--color-paper-2`, and renders a `2px solid var(--color-focus)` outline with `2px` offset (`240ms` `--ease-out`).
- **Error / Disabled:** Validation messages occupy a reserved `min-height: 1lh` `.field-help` line (`0.8125rem`, `role="status"`) that turns `--color-error` on `.field-help--error` without layout jump; disabled inputs dim to `0.55` opacity.

### Navigation
- **Sticky Masthead (`.masthead`):** Sticky top header (`min-height: 64px`, `z-index: 300`) over `color-mix(in oklab, var(--color-paper) 88%, transparent)` with `backdrop-filter: blur(12px)` and a `1px` `--color-rule` bottom hairline.
- **Wordmark (`.wordmark`):** `18×18px` inline tailoring-shear SVG in Signal Vermilion (`.wordmark__shear`) beside `Sastre laboral` set in `Instrument Sans` `500` (`1.25rem`, `-0.035em` tracking).
- **Links & Utility Actions:** `.nav-link` items are `44px`-tall pills (`0 12px`, `0.875rem` `--color-muted`) that tint to `color-mix(in oklab, var(--color-paper-3) 65%, transparent)` and `--color-ink` on `:hover` or `[aria-current="page"]` (`.nav-link--locked` dims to `0.72` opacity until the Master Profile is complete). Right-side `.masthead__actions` pair the compact `LanguageToggle` globe pill, the `44×44px` icon-only `ThemeToggle` (`.theme-icon--sun` / `.theme-icon--moon` switched cleanly via CSS), and the Clerk `UserButton` or compact Sign-in pill. Below `60rem`, primary links relocate to `.masthead__subnav`.

### Machined Job-Prompt Instrument, Segmented Switcher & Level Rows
- **Horizon Stage & Job-Prompt Instrument (`.hero-stage` + `.prompt-notebook`):** Pairs a subtle `<canvas class="hero-canvas">` (rendering a distant bezier horizon contour, 12 warm brass pin-lights, and 28 slow diagonal basting-thread streaks that freeze under `prefers-reduced-motion: reduce` and redraw live on theme changes) with the `LandingTryPrompt` machined panel so visitors can load realistic Spanish/English sample jobs or paste a URL/description before signing up.
- **Recessed Pill Switcher (`.seg` / `.seg__btn`):** `999px` `--color-bed` track (`4px` padding, `--shadow-bed`) holding `44px`-tall `.seg__btn` tabs with arrow-key roving focus; active tabs (`aria-selected="true"`) light up in `--color-accent` with `--color-accent-ink` and `--edge-primary`. Panels settle into view with a subtle `4px` / `0.72→1` opacity keyframe (`panel-settle`, `240ms` `--ease-out`).
- **Hairline Level Rows (`.level-rows` / `.level-row`):** Borderless horizontal specification strips (`24px` vertical padding between `1px` `--color-rule` hairlines) pairing an `Instrument Sans` title + `Figtree` description on the left with a large tabular `2.441rem` `Instrument Sans` specification readout (`PDF 1.7`, `ODF 1.2`, `R2`) on the right.

## Motion

Motion behaves like a damped precision instrument—confirming state, preserving spatial continuity, and concentrating one authored arrival on the Hero Stage without making candidates wait through decorative scroll choreography.

- **Timing & Easing Ramp (`tokens.css`):** Micro press feedback at `120ms` (`--dur-micro`), asymmetric exits at `160ms` (`--dur-exit`, `--ease-in`), routine state changes at `240ms` (`--dur-short`, `--ease-out`), meter/count transitions at `460ms` (`--dur-long`), and the single Hero Stage focal arrival at `560ms` (`--dur-focal`). Detent icon rotations use `--ease-spring` (`cubic-bezier(0.34, 1.32, 0.64, 1)`).
- **60fps Compositor Discipline:** Interactive states animate `transform` and `opacity` (for example, `.btn::after` shadow opacity, FLIP `::before` pill slides across `.seg__btn` tabs, and `scaleX()` on `.ats-meter__fill`) without transitioning `box-shadow` or `outline` so `:focus-visible` rings appear instantaneously.
- **Focal Stage, Shears & Continuity:** The Hero Stage remains visible by default via `@starting-style` while `.prompt-notebook` settles with a single top-bezel `--color-sheen` sweep and pointer-damped `<canvas data-hero-canvas>` horizon drift (automatically paused offscreen via `IntersectionObserver` and on `document.hidden`). The masthead `.wordmark__shear` articulates its two blades around the `(12, 12)` pivot on hover/focus, `<dialog class="auth-dialog">` and `<details class="faq-item">` animate discretely via `allow-discrete` / `interpolate-size: allow-keywords`, and cross-page navigation uses native `@view-transition { navigation: auto; }`.
- **Tiered Reduced Motion & Transparency:** `prefers-reduced-motion: reduce` removes Tier-1 spatial transforms, sweeps, and canvas motion while preserving `160ms` Tier-2 opacity/color feedback and softening Tier-3 `BastingSpinner` stitch indicators to a stationary opacity pulse (`src/lib/motion.ts` + `base.css`). `prefers-reduced-transparency: reduce` switches `.masthead` to a solid `--color-paper` bar.

## Do's and Don'ts

### Do:
- **Do** reserve Signal Vermilion (`oklch(53% 0.2 28)` light / `oklch(67% 0.19 29)` dark) for primary action pills, active `.seg__btn` tabs, `:focus-visible` outlines, and the wordmark shear mark.
- **Do** nest interactive forms inside the two-part machined chassis (`.entry` `20px` outer shell + `.notebook` `14px` recessed `--color-bed` well) while keeping reading sections and `.sheet` ATS previews completely flat (`box-shadow: none`).
- **Do** keep `h1` and `h2` headings in `Instrument Sans` weight `400` with `-0.035em` tracking (`max-width: 18ch` and `26ch`) and sentence-case labels throughout both Spanish and English locales.
- **Do** enforce minimum `44×44px` hit targets on every interactive control (`52px` on primary/default `.btn`, `48px` on `<input>`, `44px` on `.btn--compact`, `.btn--icon`, `.chip-btn`, `.seg__btn`, and `.nav-link`).
- **Do** honor `prefers-color-scheme` automatically with CSS tokens (`:root:not([data-mode])`) and respect `prefers-reduced-motion: reduce` across both CSS transitions and `<canvas>` animations.

### Don't:
- **Don't** add uppercase eyebrow/kicker labels above `h1` or `h2` headings, or inflate display headings to bold weights (`600`–`800`).
- **Don't** place drop shadows on `.sheet` CV previews, `.level-rows`, `.index-table` rows, or `.steps-list` items—flat `1px` hairlines carry all reading structure.
- **Don't** introduce multi-column decorative resume layouts, skill progress bars, or avatar rings inside `.cv-preview`; the live preview must mirror parser-safe single-column PDF/ODT output.
- **Don't** hardcode light-only backgrounds or text colors that bypass `--color-*` custom properties when switching between `:root` and `[data-mode="dark"]`.
- **Don't** add text labels or dropdown menus to the theme switcher—keep it a clean `44×44px` icon-only sun/moon button (`.btn--quiet.btn--icon`).
