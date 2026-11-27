# Third-Party Notices & Licensing

This document gathers all third-party licenses, copyright notices, and attribution requirements needed to publish, distribute, or deploy **Sastre laboral (`cv-tailor`)** in source or binary/bundled form.

All integrated skills, runtime libraries, fonts, and build tools use **permissive open-source licenses** (`MIT`, `Apache-2.0`, and `SIL OFL-1.1`) with **zero copyleft/GPL obligations**.

---

## 1. Embedded AI Agent Skill — `resume-ats-optimizer`

Sastre laboral incorporates the **Resume ATS Optimizer** skill instructions into its LLM tailoring prompt (`src/lib/skills/resume-ats-optimizer.ts`) and bundles the verbatim skill definition in `.agents/skills/resume-ats-optimizer/SKILL.md`.

- **Project**: [Paramchoudhary/ResumeSkills](https://github.com/Paramchoudhary/ResumeSkills)
- **Skill File**: [`skills/resume-ats-optimizer/SKILL.md`](https://github.com/Paramchoudhary/ResumeSkills/blob/main/skills/resume-ats-optimizer/SKILL.md)
- **Upstream Commit SHA**: `74ae19e7c62b0516d1c298328e5544976c12da5d`
- **Skill Blob SHA**: `3557e2145701ba3850d2c60b4f27ed0dcb7a8b06`
- **Author / Copyright**: Copyright (c) 2026 Resume Skills (Param Choudhary — `@Paramchoudhary`)
- **SPDX License Identifier**: `MIT`
- **Local License Copies**: `licenses/ResumeSkills-MIT.txt` and `.agents/skills/resume-ats-optimizer/LICENSE`

### Verbatim MIT License (`Paramchoudhary/ResumeSkills`)

```text
MIT License

Copyright (c) 2026 Resume Skills

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 1b. Embedded AI Agent Skill Pack — `web-animation-skills`

Sastre laboral bundles the **Web Animation Skills** pack (`60fps-animation`, `accessible-animation`, `micro-interaction`, `svg-animation`, `page-transition-animation`, `glassmorphism`, `gsap-web`, `lottie-animation`, `ascii-animation`) in `.agents/skills/` to guide 60/120fps compositor-only UI motion, SVG vector kinematics, View Transitions, frosted masthead fallbacks, and tiered `prefers-reduced-motion` accessibility.

- **Project**: [iart-ai/web-animation-skills](https://github.com/iart-ai/web-animation-skills)
- **Upstream Commit SHA**: `ed3a045192679b24d32090ee7a983871311ababd`
- **Author / Copyright**: Copyright (c) 2026 iart.ai
- **SPDX License Identifier**: `MIT`
- **Local License Copies**: `licenses/WebAnimationSkills-MIT.txt` and `.agents/skills/<skill-name>/LICENSE`

### Verbatim MIT License (`iart-ai/web-animation-skills`)

```text
MIT License

Copyright (c) 2026 iart.ai

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Runtime Dependencies (`package.json` -> `dependencies`)

| Package | Installed Version | SPDX License | Copyright / Maintainer | Upstream Repository |
| :--- | :--- | :--- | :--- | :--- |
| `@astrojs/cloudflare` | `13.7.0` | `MIT` | Copyright (c) Astro Contributors (`withastro`) | https://github.com/withastro/astro |
| `@astrojs/react` | `5.0.7` | `MIT` | Copyright (c) Astro Contributors (`withastro`) | https://github.com/withastro/astro |
| `@clerk/astro` | `4.1.32` | `MIT` | Copyright (c) Clerk, Inc. | https://github.com/clerk/javascript |
| `@google/genai` | `1.52.0` | `Apache-2.0` | Copyright (c) Google LLC | https://github.com/googleapis/js-genai |
| `@supabase/supabase-js` | `2.119.2` | `MIT` | Copyright (c) Supabase, Inc. | https://github.com/supabase/supabase-js |
| `astro` | `6.4.8` | `MIT` | Copyright (c) Fred K. Schott & Astro Contributors | https://github.com/withastro/astro |
| `fflate` | `0.8.3` | `MIT` | Copyright (c) Arjun Barrett | https://github.com/101arrowz/fflate |
| `pdf-lib` | `1.17.1` | `MIT` | Copyright (c) 2019 Andrew Dillon | https://github.com/Hopding/pdf-lib |
| `react` | `19.3.1` | `MIT` | Copyright (c) Meta Platforms, Inc. and affiliates | https://github.com/facebook/react |
| `react-dom` | `19.3.1` | `MIT` | Copyright (c) Meta Platforms, Inc. and affiliates | https://github.com/facebook/react |

---

## 3. Development & Build Dependencies (`package.json` -> `devDependencies`)

*(Used at build/test time only; not distributed in runtime bundles unless publishing the full source repository.)*

| Package | Installed Version | SPDX License | Copyright / Maintainer | Upstream Repository |
| :--- | :--- | :--- | :--- | :--- |
| `@astrojs/check` | `0.9.12` | `MIT` | Copyright (c) Astro Contributors (`withastro`) | https://github.com/withastro/astro |
| `@types/node` | `26.6.7` | `MIT` | DefinitelyTyped Contributors | https://github.com/DefinitelyTyped/DefinitelyTyped |
| `@types/react` | `19.3.1` | `MIT` | DefinitelyTyped Contributors | https://github.com/DefinitelyTyped/DefinitelyTyped |
| `@types/react-dom` | `19.3.0` | `MIT` | DefinitelyTyped Contributors | https://github.com/DefinitelyTyped/DefinitelyTyped |
| `puppeteer-core` | `25.18.1` | `Apache-2.0` | Copyright (c) The Chromium Authors / Google Inc. | https://github.com/puppeteer/puppeteer |
| `typescript` | `5.9.3` | `Apache-2.0` | Copyright (c) Microsoft Corporation | https://github.com/microsoft/TypeScript |
| `vitest` | `3.2.7` | `MIT` | Copyright (c) Anthony Fu & Matias Capeletto | https://github.com/vitest-dev/vitest |
| `wrangler` | `4.168.0` | `MIT OR Apache-2.0` | Copyright (c) Cloudflare, Inc. | https://github.com/cloudflare/workers-sdk |

---

## 4. Web Typography (Loaded via Google Fonts)

| Font Family | SPDX License | Copyright / Foundry |
| :--- | :--- | :--- |
| `Instrument Sans` | `OFL-1.1` (SIL Open Font License 1.1) | Copyright (c) Instrument & Rodrigo Fuenzalida |
| `Figtree` | `OFL-1.1` (SIL Open Font License 1.1) | Copyright (c) Erik Kennedy |
| `JetBrains Mono` | `OFL-1.1` (SIL Open Font License 1.1) | Copyright (c) JetBrains s.r.o. |

*(Generated PDF documents embed standard PDF base-14 `Helvetica` fonts via `pdf-lib`; generated `.docx` documents reference system `Calibri` without embedding proprietary font binaries.)*

---

## 5. Standard Apache License 2.0 Notice (for `@google/genai`, `typescript`, `puppeteer-core`, `wrangler`)

Licensed under the Apache License, Version 2.0 (the "License"); you may not use these components except in compliance with the License. You may obtain a copy of the License at:

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

---

## 6. Checklist When Publishing

1. **Publishing as a Hosted SaaS / Cloudflare Worker Web App**:
   - Server-side prompt instructions (`src/lib/skills/resume-ats-optimizer.ts` and `@google/genai`) execute exclusively on the Worker backend; MIT and Apache-2.0 do not require end-user UI banners for backend execution, though keeping `THIRD_PARTY_NOTICES.md` in the repo satisfies best-practice provenance.
   - Client-bundled JS (`react`, `react-dom`) is MIT-licensed; Astro/Vite preserves or allows shipping this notice file alongside your deployment if desired.
2. **Publishing Source Code (Public GitHub Repo, Template, or Package)**:
   - Keep `THIRD_PARTY_NOTICES.md`, `licenses/ResumeSkills-MIT.txt`, and `.agents/skills/resume-ats-optimizer/LICENSE` intact in the repository so the `"Copyright (c) 2026 Resume Skills"` MIT notice accompanies all copies or substantial portions of the `resume-ats-optimizer` skill.
   - Choose and add your own root `LICENSE` file for Sastre laboral's first-party code (e.g., Proprietary, MIT, or Apache-2.0) before making the repository public.
