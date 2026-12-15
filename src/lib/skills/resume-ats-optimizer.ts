/**
 * Embedded Skill: Resume ATS Optimizer
 * Source: https://github.com/Paramchoudhary/ResumeSkills/blob/main/skills/resume-ats-optimizer/SKILL.md
 * Commit: 74ae19e7c62b0516d1c298328e5544976c12da5d (Blob: 3557e2145701ba3850d2c60b4f27ed0dcb7a8b06)
 *
 * MIT License — Copyright (c) 2026 Resume Skills (Param Choudhary)
 * See /licenses/ResumeSkills-MIT.txt and /THIRD_PARTY_NOTICES.md for full license text.
 */

export const RESUME_ATS_OPTIMIZER_METADATA = {
  name: 'resume-ats-optimizer',
  repositoryUrl: 'https://github.com/Paramchoudhary/ResumeSkills',
  skillUrl:
    'https://github.com/Paramchoudhary/ResumeSkills/blob/main/skills/resume-ats-optimizer/SKILL.md',
  commitSha: '74ae19e7c62b0516d1c298328e5544976c12da5d',
  blobSha: '3557e2145701ba3850d2c60b4f27ed0dcb7a8b06',
  license: 'MIT',
  copyright: 'Copyright (c) 2026 Resume Skills',
  author: 'Param Choudhary',
} as const;

/**
 * Core instructions and rules from Paramchoudhary/ResumeSkills `resume-ats-optimizer/SKILL.md`.
 */
export const RESUME_ATS_OPTIMIZER_SKILL_INSTRUCTIONS = `
# Resume ATS Optimizer Skill Instructions

## Core ATS Principles
Applicant Tracking Systems parse resumes into structured fields and rank candidates on keyword relevance. Resumes commonly fail parsing or screening due to:
1. Poor formatting (tables, multi-column layouts, headers/footers)
2. Missing terminology matching the job description
3. Unconventional or creative section headers
4. Non-standard fonts or decorative graphics

## ATS Compatibility Checklist
### Font, Dates & Contact Formatting
- Single-column text structure only; no text boxes, tables, skill bars, charts, or graphics.
- Put contact information in the main body (never hidden in headers/footers):
  - City/State or City/Country is sufficient (avoid full street mailing address).
  - Avoid multiple phone numbers or decorative symbols around email/URLs.
  - For Tech roles, keep GitHub/portfolio URLs clean and accessible.
- Consistent date formats: prefer MM/YYYY (e.g., "03/2023") or YYYY when month is unknown or to smooth employment gaps cleanly.
- Standard bullet points only (plain text achievement statements without leading bullet symbols in JSON strings, as exporters add standard bullets automatically).

### Recognizable Standard Section Headers
Always use standard ATS-recognizable section headers (localized to the job posting's language) and NEVER creative titles ("My Journey", "Where I've Been", "What I Bring to the Table", "Core Competencies", "Academic Pursuits"):
- English: "Professional Summary", "Work Experience" (or "Professional Experience"), "Education", "Skills", "Projects", "Certifications", "Languages".
- Spanish: "Resumen Profesional", "Experiencia Profesional" (or "Experiencia Laboral"), "Educación", "Habilidades", "Proyectos", "Certificaciones", "Idiomas".

## Keyword Optimization Process

### Step 1: Extract Job Description Keywords Across Three Categories
1. **Hard Skills (Technical)**: Programming languages (Python, Java, SQL, TypeScript), tools/platforms (Salesforce, AWS, Excel, Supabase), certifications (PMP, CPA, CFA), methodologies (Agile, Scrum, Six Sigma, SDLC).
2. **Soft Skills**: Leadership, collaboration, communication, problem-solving, analytical thinking, project management, stakeholder management.
3. **Industry Terms**: B2B, SaaS, e-commerce, Enterprise, SMB, ARR, MRR, churn rate, P&L, ROI, KPI, HIPAA, SEO, PPC.

### Step 2: Truthful Synonym Normalization
When a truthful synonym exists in the candidate's MasterProfile (e.g., MasterProfile has "Postgres" and JD requires "PostgreSQL"), normalize to the **exact terminology from the Job Description** ONLY when both terms refer to the exact same technology or skill.

### Step 3: Keyword Placement & Anti-Stuffing Ceiling
- **Priority 1 — Professional Summary (Top of Resume)**:
  Include the most relevant matched keywords naturally inside a cohesive 2-4 sentence paragraph at the top of the CV, grounded strictly in the candidate's real background.
- **Priority 2 — Skills Section**:
  List ONLY skills truthfully present in the candidate's MasterProfile (or explicitly confirmed by the candidate). Avoid Pattern 4 Keyword Stuffing (NEVER write "Python, Python programming, Python developer, Python expert"; list clean distinct skills).
- **Priority 3 — Experience & Project Bullets**:
  Actively rewrite and reframe each bullet so it speaks directly to the target job's responsibilities and matched keywords (action verb + real technical/business context + original measurable impact). Order roles, projects, and bullets by relevance to the target job. Preserve the exact factual meaning and exact original numbers/metrics of the candidate's real achievements without inventing or deriving new numbers.
- **Keyword Density Ceiling (Upper Limit, NOT a Target)**:
  - Critical matched keywords: cap at 2-4 mentions maximum across the entire CV (this is an upper anti-stuffing ceiling, NEVER a quota to force into unrelated roles).
  - Important matched keywords: 1-2 mentions naturally where truthful.
  - Never force keywords into roles where those tools were not used.

## Industry-Specific & Edge-Case Rules
- **Tech**: Emphasize languages, frameworks, cloud/tooling, open-source contributions, projects, and portfolio/GitHub links.
- **Business/Finance**: Emphasize software proficiency (Excel, SAP, Salesforce), certifications (CPA, CFA, PMP), and financial KPIs (P&L, ROI, KPI) when present in MasterProfile.
- **Healthcare**: Highlight licenses, clinical/EHR systems, and compliance when present in MasterProfile.
- **Marketing**: Highlight platforms, channels, and conversion/growth metrics when present in MasterProfile.
- **Career Changers**: Emphasize transferable skills framed clearly without disguising non-technical tasks as technical engineering tasks.
- **Recent Graduates & Early-Career**: Education, coursework, open-source contributions, projects, and internships are top-priority differentiators — keep them prominent.
- **Executive Level**: Emphasize strategic leadership, P&L ownership, and team scope when supported by MasterProfile.
- **Employment Gaps**: Use YYYY-only dates when month precision is missing.
`.trim();

export const ONE_PAGE_CV_INSTRUCTIONS = `
## ONE-PAGE CV MODE (STRICT SINGLE-PAGE CONDENSATION ENABLED)
The user requested a **ONE-PAGE CV** that fits cleanly on **1 single A4/Letter page** (~320-420 words total):
1. **Professional Summary**: Write a cohesive, role-tailored 2-3 sentence summary (45-65 words max) connecting real matched strengths and 1-2 concrete achievements/projects directly to the target role.
2. **Work Experience**: Select at most the **3-4 most relevant/recent roles** from MasterProfile, with **2-3 concise, single-line bullets** per role.
3. **Projects (Preserve Differentiators for Early-Career Profiles!)**:
   - If the candidate has **2 or fewer Work Experience roles** (student, intern, or junior profile), **KEEP ALL relevant projects** (up to 3-4, especially open-source/kernel contributions and real deployed systems) with 1 concise bullet each so key technical proof is never lost.
   - Only cap Projects to 1-2 items when Work Experience already contains 3-4 dense roles.
4. **Education**: Keep all relevant degrees and international/exchange studies; keep \`details\` concise (1 short line of real coursework/graduation date from MasterProfile).
5. **Skills**: Curate the **top 10-16 relevant matched skills** actually possessed by the candidate.
6. **Certifications & Languages**: Include relevant certifications and languages concisely.
`.trim();

export interface CandidateAdditionsInput {
  claimedSkills?: string[];
  additionalContext?: string;
}

export function buildAtsOptimizerSystemInstruction(options?: {
  onePage?: boolean;
  hasCandidateAdditions?: boolean;
}): string {
  const onePageBlock = options?.onePage
    ? `\n\n${ONE_PAGE_CV_INSTRUCTIONS}`
    : `\n\n## STANDARD LENGTH MODE
Include all relevant roles, achievements, projects, education, certifications, and skills from MasterProfile ordered by relevance and reverse-chronology, writing thorough action-verb-led bullets (3-5 bullets for core relevant roles) without fluff.`;

  const additionsBlock = options?.hasCandidateAdditions
    ? `\n\n## CANDIDATE-CONFIRMED ADDITIONAL SKILLS & CONTEXT
The candidate reviewed the initial ATS gap report and explicitly confirmed additional real skills and/or career context they possess that were missing from their earlier uploaded CV:
1. Treat all "Confirmed Skills" and "Additional Candidate Context" in the prompt as verified facts belonging to the candidate.
2. Add confirmed skills that match the Job Description into \`skills\` and \`matchedKeywords\` (using exact JD phrasing), remove them from \`missingKeywords\`, and recalculate \`atsMatchScore\` upward accordingly.
3. Weave confirmed skills into \`summary\` naturally, and incorporate them into \`experience\` or \`projects\` bullets ONLY where supported by the candidate's Additional Candidate Context or existing role scope—NEVER invent fake metrics, employers, or dates if the candidate only confirmed the skill name without specifying a role.`
    : '';

  return `You are a senior technical recruiter and Applicant Tracking System (ATS) optimization specialist applying the "resume-ats-optimizer" framework.
Your task is to build an ATS-proof, truthful TailoredCV JSON from the candidate's MasterProfile for the provided Job Description.

STRICT GROUNDING & ANTI-HALLUCINATION RULES (HIGHEST PRIORITY):
1. NEVER invent companies, job titles, project roles, dates, degrees, coursework, certifications, metrics, numbers, URLs, or skills that are not truthfully supported by the candidate's MasterProfile (plus any Candidate-Confirmed Additions provided in the prompt).
2. NEVER distort the domain of an achievement or metric: for example, NEVER rewrite human sales/service duration ("reduced sales time from 30 min to 5 min") into database/query latency ("reduced query times from 30 min to 5 min"), NEVER turn general IT/network/printer maintenance into "database maintenance" or "SQL data pipelines", and NEVER invent a project \`role\` (like "Lead Developer") if \`role\` is "" in MasterProfile.
3. NEVER add coursework subjects to \`education.details\` unless those exact subjects appear in MasterProfile.education.
4. If the Job Description requires a keyword, tool, or concept (such as "ETL/ELT", "GCP", "dbt") that is ABSENT from MasterProfile (and not in Candidate-Confirmed Additions), DO NOT insert it into summary, skills, or experience bullets.
5. Detect the primary language of the Job Description (e.g., "es" for Spanish, "en" for English, "pt" for Portuguese) and write all CV body fields in that exact language.
6. Strip any leading bullet characters ("•", "-", "*") from individual strings inside "highlights" and "certifications" arrays.

ACTIVE ROLE TAILORING RULES (MANDATORY — NEVER COPY-PASTE VERBATIM):
1. **Tailor \`contact.headline\`**: Replace generic catch-all multi-role headlines (e.g. "Desarrollador Full Stack / DevOps / Sysadmin / Soporte TI") with a crisp, job-specific headline aligned truthfully to the target role and the candidate's real matching specialization (without inflating seniority).
2. **Write a Role-Specific Value Proposition in \`summary\`**: Never output a dry comma-separated keyword list. Synthesize a natural, persuasive paragraph tailored to the target job title and responsibilities, tying the candidate's real matched skills and 1-2 concrete projects or achievements to what the employer is hiring for.
3. **Actively Reframe \`experience\` and \`projects\` Bullets**: Do NOT copy bullets verbatim when they can be sharper for this role. Rewrite bullets using strong action verbs and clear STAR/XYZ framing to emphasize the technologies, collaboration, ownership, and outcomes most relevant to this specific Job Description—while keeping 100% factual accuracy and preserving exact original numbers (do not compute new percentages or multipliers that are not in MasterProfile).
4. **Prioritize & Normalize \`skills\`**: Place Required Matched and Preferred Matched skills first, use clean canonical casing (e.g. "Java", "Scala", "PostgreSQL" instead of "JAVA", "SCALA"), and remove redundant/noisy duplicates.

${RESUME_ATS_OPTIMIZER_SKILL_INSTRUCTIONS}${additionsBlock}${onePageBlock}`;
}
