import { getServerEnv } from './env';
import type { ParsedCvInput } from './cv-parser';
import {
  calculateDeterministicAtsBreakdown,
  computeJobHash,
  deduplicateJobKeywords,
  detectSkillBridges,
} from './ats-matcher';
import { enforceProfileGrounding } from './ats-grounding';
import { sanitizeCompanyName } from './scrapers/chile-adapters';
import {
  buildAtsOptimizerSystemInstruction,
  type CandidateAdditionsInput,
} from './skills/resume-ats-optimizer';
import {
  createEmptyMasterProfile,
  type ExtractedJobKeyword,
  type JobAnalysisSnapshot,
  type JobConstraints,
  type MasterProfile,
  type SkillClaimItem,
  type TailoredCV,
} from '../types/cv';

export const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const DEFAULT_OPENROUTER_MODEL = 'openai/gpt-6-luna';
export const DEFAULT_OPENROUTER_FALLBACK_MODELS = [
  'openai/gpt-6-luna',
  'google/gemini-2.5-flash-lite',
  'deepseek/deepseek-flash',
] as const;

type JsonSchema = Record<string, unknown>;

const contactSchema: JsonSchema = {
  type: 'object',
  properties: {
    fullName: { type: 'string' },
    headline: { type: 'string' },
    email: { type: 'string' },
    phone: { type: 'string' },
    location: { type: 'string' },
    linkedinUrl: { type: 'string' },
    portfolioUrl: { type: 'string' },
  },
  required: ['fullName', 'headline', 'email', 'phone', 'location', 'linkedinUrl', 'portfolioUrl'],
  additionalProperties: false,
};

const experienceItemSchema: JsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    company: { type: 'string' },
    role: { type: 'string' },
    location: { type: 'string' },
    startDate: { type: 'string' },
    endDate: { type: 'string' },
    current: { type: 'boolean' },
    highlights: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'company', 'role', 'location', 'startDate', 'endDate', 'current', 'highlights'],
  additionalProperties: false,
};

const educationItemSchema: JsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    institution: { type: 'string' },
    degree: { type: 'string' },
    field: { type: 'string' },
    location: { type: 'string' },
    startDate: { type: 'string' },
    endDate: { type: 'string' },
    details: { type: 'string' },
  },
  required: ['id', 'institution', 'degree', 'field', 'location', 'startDate', 'endDate', 'details'],
  additionalProperties: false,
};

const projectItemSchema: JsonSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string' },
    url: { type: 'string' },
    highlights: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'name', 'role', 'url', 'highlights'],
  additionalProperties: false,
};

const languageItemSchema: JsonSchema = {
  type: 'object',
  properties: {
    language: { type: 'string' },
    proficiency: { type: 'string' },
  },
  required: ['language', 'proficiency'],
  additionalProperties: false,
};

const masterProfileSchema: JsonSchema = {
  type: 'object',
  properties: {
    contact: contactSchema,
    summary: { type: 'string' },
    experience: { type: 'array', items: experienceItemSchema },
    education: { type: 'array', items: educationItemSchema },
    skills: { type: 'array', items: { type: 'string' } },
    learningSkills: { type: 'array', items: { type: 'string' } },
    certifications: { type: 'array', items: { type: 'string' } },
    projects: { type: 'array', items: projectItemSchema },
    languages: { type: 'array', items: languageItemSchema },
  },
  required: [
    'contact',
    'summary',
    'experience',
    'education',
    'skills',
    'learningSkills',
    'certifications',
    'projects',
    'languages',
  ],
  additionalProperties: false,
};

const jobAnalysisSchema: JsonSchema = {
  type: 'object',
  properties: {
    language: { type: 'string' },
    targetJobTitle: { type: 'string' },
    targetCompany: { type: 'string' },
    keywords: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          term: { type: 'string' },
          tier: { type: 'string', enum: ['required', 'preferred', 'context'] },
          aliases: { type: 'array', items: { type: 'string' } },
        },
        required: ['term', 'tier', 'aliases'],
        additionalProperties: false,
      },
    },
    constraints: {
      type: 'object',
      properties: {
        location: { type: 'string' },
        workMode: { type: 'string', enum: ['remote', 'hybrid', 'onsite', 'unspecified'] },
        requiredCvLanguage: { type: 'string' },
        workAuthorization: { type: 'string' },
        educationOrExperience: { type: 'string' },
        isExpired: { type: 'boolean' },
      },
      required: [
        'location',
        'workMode',
        'requiredCvLanguage',
        'workAuthorization',
        'educationOrExperience',
        'isExpired',
      ],
      additionalProperties: false,
    },
  },
  required: ['language', 'targetJobTitle', 'targetCompany', 'keywords', 'constraints'],
  additionalProperties: false,
};

const jobAnalysisMemoryCache = new Map<string, JobAnalysisSnapshot>();

const tailoredCvSchema: JsonSchema = {
  type: 'object',
  properties: {
    language: { type: 'string' },
    onePage: { type: 'boolean' },
    targetJobTitle: { type: 'string' },
    targetCompany: { type: 'string' },
    atsMatchScore: { type: 'integer' },
    matchedKeywords: { type: 'array', items: { type: 'string' } },
    missingKeywords: { type: 'array', items: { type: 'string' } },
    tailoringNotes: { type: 'string' },
    headings: {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        experience: { type: 'string' },
        education: { type: 'string' },
        skills: { type: 'string' },
        projects: { type: 'string' },
        certifications: { type: 'string' },
        languages: { type: 'string' },
      },
      required: [
        'summary',
        'experience',
        'education',
        'skills',
        'projects',
        'certifications',
        'languages',
      ],
      additionalProperties: false,
    },
    contact: contactSchema,
    summary: { type: 'string' },
    experience: { type: 'array', items: experienceItemSchema },
    education: { type: 'array', items: educationItemSchema },
    skills: { type: 'array', items: { type: 'string' } },
    learningSkills: { type: 'array', items: { type: 'string' } },
    certifications: { type: 'array', items: { type: 'string' } },
    projects: { type: 'array', items: projectItemSchema },
    languages: { type: 'array', items: languageItemSchema },
  },
  required: [
    'language',
    'onePage',
    'targetJobTitle',
    'targetCompany',
    'atsMatchScore',
    'matchedKeywords',
    'missingKeywords',
    'tailoringNotes',
    'headings',
    'contact',
    'summary',
    'experience',
    'education',
    'skills',
    'learningSkills',
    'certifications',
    'projects',
    'languages',
  ],
  additionalProperties: false,
};

type OpenRouterContentPart =
  | { type: 'text'; text: string }
  | {
      type: 'file';
      file: {
        filename: string;
        file_data: string;
      };
    };

interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | OpenRouterContentPart[];
}

interface OpenRouterResponseFormat {
  type: 'json_schema';
  json_schema: {
    name: string;
    strict: boolean;
    schema: JsonSchema;
  };
}

interface OpenRouterChatCompletionRequest {
  model: string;
  models: string[];
  messages: OpenRouterMessage[];
  max_tokens?: number;
  response_format?: OpenRouterResponseFormat;
  provider: {
    require_parameters: true;
  };
}

interface OpenRouterChatCompletionResponse {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }> | null;
    };
    finish_reason?: string | null;
  }>;
  error?: {
    code?: number | string;
    message?: string;
    metadata?: Record<string, unknown>;
  };
}

class OpenRouterApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'OpenRouterApiError';
    this.status = status;
  }
}

export function buildOpenRouterModelList(
  primaryModel?: string,
  fallbackModelsEnv?: string
): string[] {
  const primary = (primaryModel || '').trim() || DEFAULT_OPENROUTER_MODEL;
  const parsedFallbacks = (fallbackModelsEnv || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const fallbacks =
    parsedFallbacks.length > 0 ? parsedFallbacks : [...DEFAULT_OPENROUTER_FALLBACK_MODELS];
  return Array.from(new Set([primary, ...fallbacks]));
}

async function getOpenRouterConfig(): Promise<{
  apiKey: string;
  models: string[];
  fastModels: string[];
  siteUrl: string;
}> {
  const env = await getServerEnv();
  if (!env.OPENROUTER_API_KEY) {
    throw new Error(
      'OPENROUTER_API_KEY is not configured. Add your OpenRouter API key to .env.'
    );
  }
  const models = buildOpenRouterModelList(env.OPENROUTER_MODEL, env.OPENROUTER_FALLBACK_MODELS);
  const fastPrimary = (env.OPENROUTER_FAST_MODEL || '').trim();
  const fastModels = fastPrimary ? Array.from(new Set([fastPrimary, ...models])) : models;
  return {
    apiKey: env.OPENROUTER_API_KEY,
    models,
    fastModels,
    siteUrl: env.PUBLIC_SITE_URL || 'https://sastre.bazaes.cl',
  };
}

function extractMessageText(
  content: string | Array<{ type?: string; text?: string }> | null | undefined
): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('');
  }
  return '';
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1] : trimmed;
  return JSON.parse(candidate) as T;
}

async function callOpenRouter(params: {
  messages: OpenRouterMessage[];
  maxTokens?: number;
  responseFormat?: OpenRouterResponseFormat;
  operation?: string;
  useFastModel?: boolean;
}): Promise<string> {
  const { apiKey, models, fastModels, siteUrl } = await getOpenRouterConfig();
  const activeModels = params.useFastModel ? fastModels : models;

  // Omit `temperature` intentionally: reasoning-family models like `openai/gpt-6-luna`
  // do not advertise `temperature` in `supported_parameters`, so sending it alongside
  // `provider: { require_parameters: true }` causes OpenRouter to skip the primary model
  // and fall back immediately.
  const payload: OpenRouterChatCompletionRequest = {
    model: activeModels[0],
    models: activeModels,
    messages: params.messages,
    provider: {
      require_parameters: true,
    },
    ...(typeof params.maxTokens === 'number' ? { max_tokens: params.maxTokens } : {}),
    ...(params.responseFormat ? { response_format: params.responseFormat } : {}),
  };

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': siteUrl,
      'X-Title': 'Sastre laboral',
    },
    body: JSON.stringify(payload),
  });

  const bodyText = await response.text();
  let data: OpenRouterChatCompletionResponse | null = null;
  try {
    data = bodyText ? (JSON.parse(bodyText) as OpenRouterChatCompletionResponse) : null;
  } catch {
    data = null;
  }

  if (!response.ok || data?.error) {
    const errCode =
      typeof data?.error?.code === 'number' ? data.error.code : response.status;
    const errMsg =
      data?.error?.message ||
      bodyText.slice(0, 500) ||
      `OpenRouter request failed with status ${response.status}`;
    throw new OpenRouterApiError(`OpenRouter error (${errCode}): ${errMsg}`, errCode);
  }

  if (data?.model) {
    console.info(
      `[openrouter] op=${params.operation || 'completion'} served_by=${data.model} requested=${activeModels[0]}`
    );
  }

  const content = extractMessageText(data?.choices?.[0]?.message?.content);
  return content;
}

function ensureIds(profile: MasterProfile): MasterProfile {
  return {
    ...createEmptyMasterProfile(),
    ...profile,
    contact: {
      ...createEmptyMasterProfile().contact,
      ...(profile.contact || {}),
    },
    experience: (profile.experience || []).map((item, idx) => ({
      ...item,
      id: item.id || `exp-${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
      highlights: Array.isArray(item.highlights) ? item.highlights.filter(Boolean) : [],
    })),
    education: (profile.education || []).map((item, idx) => ({
      ...item,
      id: item.id || `edu-${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
    })),
    projects: (profile.projects || []).map((item, idx) => ({
      ...item,
      id: item.id || `prj-${idx + 1}-${crypto.randomUUID().slice(0, 6)}`,
      highlights: Array.isArray(item.highlights) ? item.highlights.filter(Boolean) : [],
    })),
    skills: Array.isArray(profile.skills) ? Array.from(new Set(profile.skills.filter(Boolean))) : [],
    learningSkills: Array.isArray(profile.learningSkills)
      ? Array.from(new Set(profile.learningSkills.filter(Boolean)))
      : [],
    certifications: Array.isArray(profile.certifications)
      ? Array.from(new Set(profile.certifications.filter(Boolean)))
      : [],
    languages: Array.isArray(profile.languages) ? profile.languages : [],
  };
}

export async function extractAndMergeProfile(
  cvInput: ParsedCvInput,
  existingProfile?: MasterProfile | null
): Promise<MasterProfile> {
  const hasExisting =
    existingProfile &&
    (Boolean(existingProfile.contact?.fullName) ||
      (existingProfile.experience?.length ?? 0) > 0 ||
      (existingProfile.skills?.length ?? 0) > 0);

  const systemInstruction = `You are a precise CV data extractor and profile merger.
Rules:
1. Extract factual career information from the uploaded CV document.
2. NEVER invent employers, dates, degrees, metrics, URLs, or skills. Use empty string "" for unknown scalar fields.
3. If an existing MasterProfile JSON is supplied, merge the new CV into it: deduplicate matching roles/degrees, combine distinct achievement bullets, union skills/certifications/languages, and keep the most complete contact info.
4. Keep experience and education ordered reverse-chronologically (most recent first).
5. Prefer consistent ATS-friendly date strings in MM/YYYY format when month and year are known, or YYYY when only the year is stated. Keep contact.location concise (City, State or City, Country without full street address).`;

  const existingContext = hasExisting
    ? `\n\nEXISTING MASTER PROFILE JSON TO MERGE INTO:\n${JSON.stringify(existingProfile)}`
    : '\n\nNo prior profile exists yet; create a clean initial MasterProfile from this CV.';

  const userContent: string | OpenRouterContentPart[] =
    cvInput.kind === 'pdf'
      ? [
          {
            type: 'file',
            file: {
              filename: cvInput.filename,
              file_data: `data:${cvInput.mimeType};base64,${cvInput.base64}`,
            },
          },
          {
            type: 'text',
            text: `Extract all career details from "${cvInput.filename}" and return the merged MasterProfile JSON.${existingContext}`,
          },
        ]
      : `Extract all career details from "${cvInput.filename}" below and return the merged MasterProfile JSON.\n\nUPLOADED CV TEXT:\n${cvInput.text}${existingContext}`;

  const rawText = await callOpenRouter({
    operation: 'extractAndMergeProfile',
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userContent },
    ],
    responseFormat: {
      type: 'json_schema',
      json_schema: {
        name: 'master_profile',
        strict: true,
        schema: masterProfileSchema,
      },
    },
  });

  if (!rawText) {
    throw new Error('OpenRouter returned an empty response while parsing the CV.');
  }

  const parsed = parseJsonResponse<MasterProfile>(rawText);
  return ensureIds(parsed);
}

export function mergeSkillsCaseInsensitive(existing: string[], added: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...existing, ...added]) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export async function enrichProfileWithCandidateAdditions(
  existingProfile: MasterProfile,
  additions: CandidateAdditionsInput & { skillClaims?: SkillClaimItem[] }
): Promise<MasterProfile> {
  const proficientFromClaims = (additions.skillClaims || [])
    .filter((c) => c.level === 'proficient')
    .map((c) => c.skill.trim())
    .filter(Boolean);
  const learningFromClaims = (additions.skillClaims || [])
    .filter((c) => c.level === 'learning')
    .map((c) => c.skill.trim())
    .filter(Boolean);

  const claimedProficient = mergeSkillsCaseInsensitive(
    (additions.claimedSkills || []).map((s) => s.trim()).filter(Boolean),
    proficientFromClaims
  );
  const additionalContext = additions.additionalContext?.trim() || '';

  const mergedProficient = mergeSkillsCaseInsensitive(
    existingProfile.skills || [],
    claimedProficient
  );
  const proficientLower = new Set(mergedProficient.map((s) => s.toLowerCase()));
  const mergedLearning = mergeSkillsCaseInsensitive(
    existingProfile.learningSkills || [],
    learningFromClaims
  ).filter((s) => !proficientLower.has(s.toLowerCase()));

  const deterministicallyMerged: MasterProfile = ensureIds({
    ...existingProfile,
    skills: mergedProficient,
    learningSkills: mergedLearning,
  });

  // Fast path: if the user only selected skill levels without free-form career prose, no extra LLM call is needed
  if (!additionalContext) {
    return deterministicallyMerged;
  }

  const systemInstruction = `You are a precise Master Profile updater.
The candidate is providing real skills, tools, certifications, or experience context that they actually have, which were missing from their previously uploaded CV.
Rules:
1. Preserve 100% of existing roles, dates, education, projects, certifications, contact details, and skills in EXISTING MASTER PROFILE JSON.
2. Merge proficient skills into "skills" and foundational/currently-learning skills into "learningSkills" (never promote a learning-only skill to expert).
3. If the candidate's context describes how or where they used a skill in an existing role or project, add or refine a concise factual achievement bullet on that matching role/project. If they describe general experience without naming a specific employer, weave it concisely into "summary" without inventing any employer or dates.
4. NEVER fabricate companies, job titles, dates, degrees, or metrics that the candidate did not state.`;

  const prompt = `EXISTING MASTER PROFILE JSON:
${JSON.stringify(deterministicallyMerged)}

CONFIRMED PROFICIENT SKILLS:
${claimedProficient.length > 0 ? claimedProficient.join(', ') : '(none)'}

CONFIRMED LEARNING / FOUNDATIONAL SKILLS:
${learningFromClaims.length > 0 ? learningFromClaims.join(', ') : '(none)'}

CANDIDATE'S ADDITIONAL CONTEXT / EXPERIENCE NOTES:
${additionalContext}

Return the updated MasterProfile JSON preserving all existing career facts and integrating these additions truthfully.`;

  const rawText = await callOpenRouter({
    operation: 'enrichProfileWithCandidateAdditions',
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: prompt },
    ],
    responseFormat: {
      type: 'json_schema',
      json_schema: {
        name: 'master_profile',
        strict: true,
        schema: masterProfileSchema,
      },
    },
  });

  if (!rawText) {
    return deterministicallyMerged;
  }

  const parsed = parseJsonResponse<MasterProfile>(rawText);
  const finalProficient = mergeSkillsCaseInsensitive(parsed.skills || [], claimedProficient);
  const finalProfLower = new Set(finalProficient.map((s) => s.toLowerCase()));
  const finalLearning = mergeSkillsCaseInsensitive(
    parsed.learningSkills || [],
    mergedLearning
  ).filter((s) => !finalProfLower.has(s.toLowerCase()));

  return ensureIds({
    ...parsed,
    skills: finalProficient,
    learningSkills: finalLearning,
  });
}

export async function analyzeJobPosting(jobInput: {
  jobTitle?: string;
  companyName?: string;
  jobDescription: string;
  scraperHints?: Partial<JobConstraints>;
  cachedSnapshot?: JobAnalysisSnapshot | null;
}): Promise<JobAnalysisSnapshot> {
  const jobHash = await computeJobHash(jobInput.jobDescription);

  if (jobInput.cachedSnapshot) {
    return jobInput.cachedSnapshot;
  }

  const memCached = jobAnalysisMemoryCache.get(jobHash);
  if (memCached) {
    return memCached;
  }

  const systemInstruction = `You are a deterministic Job Description parser. Extract structured requirements and practical constraints from the job posting.

CRITICAL KEYWORD TIER CLASSIFICATION RULES:
1. "required": Concrete, verifiable technical skills, tools, languages, frameworks, platforms, certifications, or specialized methodologies explicitly required under Qualifications / Requirements / Hard Skills / Must-Have, OR technologies explicitly named in the Job Title itself (e.g. "Full-Stack Developer (Python, Django, React)").
2. "preferred": Concrete technical skills explicitly listed under Nice-to-Have / Preferred / Bonus / Desirable / Plus, OR softened/conditional phrasing in English or Spanish such as "Exposure to...", "Interest in...", "Familiarity with... is a plus", "Si te manejas con..., mejor", "Si ya jugaste con...", "Idealmente...", "Se valora...", "Deseable...", "Es un plus...".
3. "context": Tools or platforms mentioned ONLY to describe the company's or broader team's general technology ecosystem (e.g., "Our team operates across a diverse ecosystem including Informatica, Talend, dbt, Dataiku, Alteryx...") that are NOT requested as candidate qualifications, AND administrative/legal job-board clauses (such as Chilean "Ley 21.015" / Ley de Inclusión Laboral, "pretensiones de renta", "Art. 22", or "disponibilidad inmediata"). NEVER classify team-ecosystem examples or legal/salary clauses as "required" or "preferred".
4. EXCLUDE GENERIC / UMBRELLA / SOFT TERMS (DO NOT EMIT IN "keywords"):
   - NEVER emit generic baseline/umbrella phrases that no real CV lists literally as a tool, such as "Programming Fundamentals" / "Bases de programación", "Software Development" / "Desarrollo de software", "Coding", "Computer Science Fundamentals", "Debugging" / "Depuración", "Documentation" / "Documentación", "Prototyping", or generic "Testing" (ONLY emit testing if a specific practice/tool is named, e.g. "Unit Testing", "Pytest", "Playwright", "TDD").
   - NEVER emit soft skills or personality traits (e.g. "Willingness to learn" / "Ganas de aprender", "Curiosity" / "Curiosidad", "Initiative", "Problem Solving", "Teamwork", "Communication").
   - Rationale: A candidate with Python, TypeScript, or real software projects obviously has programming fundamentals; emitting generic umbrella phrases creates false missing-skill gaps.
5. ALTERNATIVE ("OR") REQUIREMENTS: When a requirement offers alternatives with "or" / "o" / "/" (e.g. "Django o NestJS", "Python o JavaScript/TypeScript", "React or Vue", "PostgreSQL o MySQL"), DO NOT split them into separate "required" entries that unfairly penalize candidates who know one of them! Emit ONE entry (e.g. term: "Python / JavaScript / TypeScript", aliases: ["Python", "JavaScript", "TypeScript", "JS", "TS"]) so matching any alternative satisfies the requirement.
6. CONCISE NAMING & LANGUAGE FIDELITY:
   - Keep "term" concise. Use canonical industry names for proper technologies/languages/acronyms ("Python", "SQL", "TypeScript", "Git", "REST APIs", "Power BI", "GCP", "LLMs", "ETL/ELT").
   - For non-proper descriptive technical concepts (e.g. relational databases, generative AI), ALWAYS keep "term" in the SAME language as the job posting (e.g. "Bases de datos relacionales", "IA Generativa" for Spanish postings; "Relational Databases", "Generative AI" for English postings) — NEVER translate a Spanish job requirement into English in "term".
   - Always include exact English AND Spanish equivalents in "aliases" when applicable.

PRACTICAL CONSTRAINTS EXTRACTION RULES:
- "location": Specific comuna/city/region/country required (e.g. "Las Condes, Región Metropolitana, Chile" or "Porto / Lisbon, Portugal"), or "" if unrestricted worldwide.
- "workMode": "hybrid" (including "Híbrido"), "onsite" (including "Presencial"), "remote" (including "Teletrabajo" / "100% Remoto"), or "unspecified" based on the body text (always trust the body text over generic headers).
- "requiredCvLanguage": ISO code like "en" or "es" ONLY if the job explicitly states CVs must be submitted in a specific language (e.g. "We will only consider CVs in English" -> "en"), otherwise "".
- "workAuthorization": Visa/relocation/residency requirement if stated, otherwise "".
- "educationOrExperience": Degree or years of experience required if stated, otherwise "".
- "isExpired": true ONLY if the text explicitly states the position is closed/filled/no longer accepting applications.`;

  const prompt = `${jobInput.jobTitle ? `Provided Title: ${jobInput.jobTitle}\n` : ''}${jobInput.companyName ? `Provided Company: ${jobInput.companyName}\n` : ''}JOB DESCRIPTION:\n${jobInput.jobDescription}`;

  const rawText = await callOpenRouter({
    operation: 'analyzeJobPosting',
    useFastModel: true,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: prompt },
    ],
    responseFormat: {
      type: 'json_schema',
      json_schema: {
        name: 'job_analysis',
        strict: true,
        schema: jobAnalysisSchema,
      },
    },
  });

  if (!rawText) {
    throw new Error('OpenRouter returned an empty response while analyzing the job posting.');
  }

  const parsed = parseJsonResponse<{
    language: string;
    targetJobTitle: string;
    targetCompany: string;
    keywords: ExtractedJobKeyword[];
    constraints: JobConstraints;
  }>(rawText);

  const snapshot: JobAnalysisSnapshot = {
    jobHash,
    language: parsed.language || 'en',
    targetJobTitle: parsed.targetJobTitle || jobInput.jobTitle || '',
    targetCompany:
      sanitizeCompanyName(parsed.targetCompany) ||
      sanitizeCompanyName(jobInput.companyName) ||
      '',
    keywords: deduplicateJobKeywords(parsed.keywords || []),
    constraints: {
      ...parsed.constraints,
      ...(jobInput.scraperHints?.isExpired ? { isExpired: true } : {}),
      ...(jobInput.scraperHints?.applyUrl ? { applyUrl: jobInput.scraperHints.applyUrl } : {}),
      location: parsed.constraints?.location || jobInput.scraperHints?.location || '',
    },
  };

  jobAnalysisMemoryCache.set(jobHash, snapshot);
  return snapshot;
}

export type TailorGenerationStage = 'analyzing' | 'tailoring' | 'grounding';

export async function generateTailoredCV(
  masterProfile: MasterProfile,
  jobInput: {
    jobTitle?: string;
    companyName?: string;
    jobUrl?: string;
    jobDescription: string;
    onePage?: boolean;
    candidateAdditions?: CandidateAdditionsInput;
    skillClaims?: SkillClaimItem[];
    scraperHints?: Partial<JobConstraints>;
    cachedSnapshot?: JobAnalysisSnapshot | null;
    onStage?: (stage: TailorGenerationStage) => void;
  }
): Promise<TailoredCV> {
  if (!jobInput.cachedSnapshot) {
    jobInput.onStage?.('analyzing');
  }
  const jobSnapshot = await analyzeJobPosting({
    jobTitle: jobInput.jobTitle,
    companyName: jobInput.companyName,
    jobDescription: jobInput.jobDescription,
    scraperHints: jobInput.scraperHints,
    cachedSnapshot: jobInput.cachedSnapshot,
  });

  jobInput.onStage?.('tailoring');

  const onePage = Boolean(jobInput.onePage);
  const claimedSkills = (jobInput.candidateAdditions?.claimedSkills || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const learningClaims = (jobInput.skillClaims || [])
    .filter((c) => c.level === 'learning')
    .map((c) => c.skill.trim())
    .filter(Boolean);
  const additionalContext = jobInput.candidateAdditions?.additionalContext?.trim() || '';
  const hasCandidateAdditions =
    claimedSkills.length > 0 || learningClaims.length > 0 || Boolean(additionalContext);

  const preBreakdown = calculateDeterministicAtsBreakdown({
    keywords: jobSnapshot.keywords,
    masterProfile,
    claims: jobInput.skillClaims,
  });

  const systemInstruction = buildAtsOptimizerSystemInstruction({
    onePage,
    hasCandidateAdditions,
  });

  const additionsPromptSection = hasCandidateAdditions
    ? `\nCANDIDATE-CONFIRMED ADDITIONS (verified by the candidate):
${claimedSkills.length > 0 ? `- Proficient Skills Confirmed by Candidate: ${claimedSkills.join(', ')}\n` : ''}${learningClaims.length > 0 ? `- Foundational / Currently Learning Skills (phrase honestly as "Basic knowledge / Familiarity with...", never as expert): ${learningClaims.join(', ')}\n` : ''}${additionalContext ? `- Candidate's Additional Experience / Context: ${additionalContext}\n` : ''}`
    : '';

  const structuredKeywordsSection = `
STRUCTURED JOB KEYWORD ANALYSIS (pre-verified — use ONLY matched keywords in the CV):
- Required Matched: ${preBreakdown.requiredMatched.join(', ') || '(none)'}
- Preferred Matched: ${preBreakdown.preferredMatched.join(', ') || '(none)'}
- Required Missing (DO NOT include in CV): ${preBreakdown.requiredMissing.join(', ') || '(none)'}
- Preferred Missing (DO NOT include in CV): ${preBreakdown.preferredMissing.join(', ') || '(none)'}
- Team Ecosystem Context Only (informational, NOT required): ${preBreakdown.contextMentions.join(', ') || '(none)'}
- Target CV Language: ${jobSnapshot.language}`;

  const prompt = `CANDIDATE MASTER PROFILE JSON:
${JSON.stringify(masterProfile)}
${additionsPromptSection}${structuredKeywordsSection}

TARGET JOB DETAILS:
${jobInput.jobTitle || jobSnapshot.targetJobTitle ? `Provided Title: ${jobInput.jobTitle || jobSnapshot.targetJobTitle}\n` : ''}${jobInput.companyName || jobSnapshot.targetCompany ? `Provided Company: ${jobInput.companyName || jobSnapshot.targetCompany}\n` : ''}${jobInput.jobUrl ? `Job URL: ${jobInput.jobUrl}\n` : ''}Requested Format: ${onePage ? 'STRICT ONE-PAGE ATS CV (curate & condense to fit 1 single page)' : 'Standard ATS-proof CV'}

JOB DESCRIPTION:
${jobInput.jobDescription}

ACTIVE TAILORING MANDATE FOR THIS OUTPUT:
1. Rewrite \`contact.headline\` so it specifically targets "${jobInput.jobTitle || jobSnapshot.targetJobTitle || 'the target role'}" using the candidate's real matching specialization (never leave a generic slash-separated catch-all headline untouched).
2. Write a cohesive, compelling \`summary\` tailored to this exact role and company that connects the candidate's real matched skills and 1-2 concrete achievements/projects to the JD's core responsibilities (never output a dry keyword list).
3. Actively rewrite and reframe \`experience\` and \`projects\` bullets to spotlight the aspects most relevant to this JD (action verb + real technical/operational context + exact original metrics from MasterProfile), ordering the most relevant bullets and projects first.
4. Order \`skills\` with Required Matched and Preferred Matched skills first, using clean canonical capitalization (e.g., "Java", "Scala", "PostgreSQL").
5. Explain concretely in \`tailoringNotes\` how the headline, summary, bullets, and skills were adapted for this role.

Apply the resume-ats-optimizer checklist and keyword placement strategy to generate the tailored ATS-proof CV JSON now.`;

  const rawText = await callOpenRouter({
    operation: 'generateTailoredCV',
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: prompt },
    ],
    responseFormat: {
      type: 'json_schema',
      json_schema: {
        name: 'tailored_cv',
        strict: true,
        schema: tailoredCvSchema,
      },
    },
  });

  if (!rawText) {
    throw new Error('OpenRouter returned an empty response while tailoring the CV.');
  }

  const parsed = parseJsonResponse<TailoredCV>(rawText);

  jobInput.onStage?.('grounding');
  const grounded = enforceProfileGrounding({
    masterProfile,
    tailoredCv: {
      ...parsed,
      language: jobSnapshot.language || parsed.language || 'en',
    },
    claimedSkills,
    skillClaims: jobInput.skillClaims,
    additionalContext,
  });

  // Deterministic code-computed score: depends strictly on MasterProfile + explicit user claims (never on stochastic LLM phrasing in `grounded`)
  const finalBreakdown = calculateDeterministicAtsBreakdown({
    keywords: jobSnapshot.keywords,
    masterProfile,
    claims: jobInput.skillClaims,
  });

  const suggestedBridges = detectSkillBridges({
    breakdown: finalBreakdown,
    masterProfile,
  });

  return {
    ...grounded,
    language: jobSnapshot.language || grounded.language || 'en',
    targetJobTitle: grounded.targetJobTitle || jobSnapshot.targetJobTitle || jobInput.jobTitle || '',
    targetCompany: grounded.targetCompany || jobSnapshot.targetCompany || jobInput.companyName || '',
    onePage,
    atsMatchScore: finalBreakdown.score,
    matchedKeywords: [...finalBreakdown.requiredMatched, ...finalBreakdown.preferredMatched],
    missingKeywords: [...finalBreakdown.requiredMissing, ...finalBreakdown.preferredMissing],
    atsBreakdown: finalBreakdown,
    jobConstraints: jobSnapshot.constraints,
    suggestedBridges,
    jobAnalysisSnapshot: jobSnapshot,
  };
}

export interface ApplicationChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function answerApplicationQuestion(params: {
  question: string;
  history?: ApplicationChatTurn[];
  tailoredCv: TailoredCV;
  masterProfile: MasterProfile;
  jobTitle: string;
  companyName?: string;
  jobDescription: string;
}): Promise<string> {
  const compactCv = {
    language: params.tailoredCv.language,
    targetJobTitle: params.tailoredCv.targetJobTitle || params.jobTitle,
    targetCompany: params.tailoredCv.targetCompany || params.companyName || '',
    contact: {
      fullName: params.tailoredCv.contact?.fullName || params.masterProfile.contact?.fullName || '',
      headline: params.tailoredCv.contact?.headline || '',
      location: params.tailoredCv.contact?.location || params.masterProfile.contact?.location || '',
    },
    summary: params.tailoredCv.summary,
    skills: params.tailoredCv.skills,
    matchedKeywords: params.tailoredCv.matchedKeywords,
    missingKeywords: params.tailoredCv.missingKeywords,
    experience: params.tailoredCv.experience,
    projects: params.tailoredCv.projects,
    education: params.tailoredCv.education,
    certifications: params.tailoredCv.certifications,
    languages: params.tailoredCv.languages,
  };

  const compactProfileExtras = {
    summary: params.masterProfile.summary,
    skills: params.masterProfile.skills,
    learningSkills: params.masterProfile.learningSkills || [],
    experience: params.masterProfile.experience,
    projects: params.masterProfile.projects,
    education: params.masterProfile.education,
    certifications: params.masterProfile.certifications,
    languages: params.masterProfile.languages,
  };

  const trimmedJobDescription = (params.jobDescription || '').slice(0, 6000);

  const systemInstruction = `You are Sastre laboral's Application Q&A Assistant helping a job candidate answer screening and portal questions (e.g., "Why do you want to work at this company?", "What is your experience with X?", "Tell us about a relevant achievement", salary/availability guidance, etc.) for a specific job application.

STRICT RULES:
1. Write ready-to-paste answers in FIRST PERSON ("I..." / "Mi experiencia...") from the candidate's perspective, unless the user explicitly asks for coaching advice or bullet points.
2. ZERO HALLUCINATION: Use ONLY real employers, roles, projects, skills, certifications, dates, and metrics explicitly present in the candidate's Tailored CV or Master Profile below. NEVER invent years of experience, companies, tools, or numbers.
3. HONEST GAP HANDLING: If the question asks about a skill, tool, or domain NOT present in the candidate's profile (or listed under missingKeywords / learningSkills), be honest and constructive: acknowledge that you haven't used it deeply in production yet (or are currently learning it), connect it to the closest real transferable experience from the profile, and express readiness to ramp up quickly.
4. NATURAL & CONCISE: Aim for 1-2 clear, human-sounding paragraphs (~70-150 words) ready to paste into an application form, unless the user asks for a different length or format. Avoid clichés, robotic filler, or markdown headings/bold unless requested.
5. LANGUAGE: Respond in the same language as the user's latest question. If ambiguous, use the language of the job posting (${params.tailoredCv.language || 'es'}).

TARGET ROLE: ${params.jobTitle}${params.companyName ? ` at ${params.companyName}` : ''}

JOB DESCRIPTION:
${trimmedJobDescription}

CANDIDATE TAILORED CV (JSON):
${JSON.stringify(compactCv)}

CANDIDATE FULL MASTER PROFILE (JSON):
${JSON.stringify(compactProfileExtras)}`;

  const safeHistory: OpenRouterMessage[] = (params.history || [])
    .filter(
      (turn) =>
        (turn.role === 'user' || turn.role === 'assistant') &&
        typeof turn.content === 'string' &&
        turn.content.trim().length > 0
    )
    .slice(-10)
    .map((turn) => ({
      role: turn.role,
      content: turn.content.trim().slice(0, 2000),
    }));

  const messages: OpenRouterMessage[] = [
    { role: 'system', content: systemInstruction },
    ...safeHistory,
    {
      role: 'user',
      content: params.question.trim().slice(0, 2000),
    },
  ];

  const rawReply = await callOpenRouter({
    operation: 'answerApplicationQuestion',
    messages,
    maxTokens: 800,
  });

  const reply = rawReply.trim();
  if (!reply) {
    throw new Error('OpenRouter returned an empty response while answering the application question.');
  }

  return reply;
}
