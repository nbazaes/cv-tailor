import { GoogleGenAI, Type, type Schema } from '@google/genai';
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

const contactSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    fullName: { type: Type.STRING },
    headline: { type: Type.STRING },
    email: { type: Type.STRING },
    phone: { type: Type.STRING },
    location: { type: Type.STRING },
    linkedinUrl: { type: Type.STRING },
    portfolioUrl: { type: Type.STRING },
  },
  required: ['fullName', 'headline', 'email', 'phone', 'location', 'linkedinUrl', 'portfolioUrl'],
};

const experienceItemSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    company: { type: Type.STRING },
    role: { type: Type.STRING },
    location: { type: Type.STRING },
    startDate: { type: Type.STRING },
    endDate: { type: Type.STRING },
    current: { type: Type.BOOLEAN },
    highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['id', 'company', 'role', 'location', 'startDate', 'endDate', 'current', 'highlights'],
};

const educationItemSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    institution: { type: Type.STRING },
    degree: { type: Type.STRING },
    field: { type: Type.STRING },
    location: { type: Type.STRING },
    startDate: { type: Type.STRING },
    endDate: { type: Type.STRING },
    details: { type: Type.STRING },
  },
  required: ['id', 'institution', 'degree', 'field', 'location', 'startDate', 'endDate', 'details'],
};

const projectItemSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    name: { type: Type.STRING },
    role: { type: Type.STRING },
    url: { type: Type.STRING },
    highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['id', 'name', 'role', 'url', 'highlights'],
};

const languageItemSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING },
    proficiency: { type: Type.STRING },
  },
  required: ['language', 'proficiency'],
};

const masterProfileSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    contact: contactSchema,
    summary: { type: Type.STRING },
    experience: { type: Type.ARRAY, items: experienceItemSchema },
    education: { type: Type.ARRAY, items: educationItemSchema },
    skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    learningSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    projects: { type: Type.ARRAY, items: projectItemSchema },
    languages: { type: Type.ARRAY, items: languageItemSchema },
  },
  required: [
    'contact',
    'summary',
    'experience',
    'education',
    'skills',
    'certifications',
    'projects',
    'languages',
  ],
};

const jobAnalysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING },
    targetJobTitle: { type: Type.STRING },
    targetCompany: { type: Type.STRING },
    keywords: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          tier: { type: Type.STRING, enum: ['required', 'preferred', 'context'] },
          aliases: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['term', 'tier', 'aliases'],
      },
    },
    constraints: {
      type: Type.OBJECT,
      properties: {
        location: { type: Type.STRING },
        workMode: { type: Type.STRING, enum: ['remote', 'hybrid', 'onsite', 'unspecified'] },
        requiredCvLanguage: { type: Type.STRING },
        workAuthorization: { type: Type.STRING },
        educationOrExperience: { type: Type.STRING },
        isExpired: { type: Type.BOOLEAN },
      },
      required: [
        'location',
        'workMode',
        'requiredCvLanguage',
        'workAuthorization',
        'educationOrExperience',
        'isExpired',
      ],
    },
  },
  required: ['language', 'targetJobTitle', 'targetCompany', 'keywords', 'constraints'],
};

const jobAnalysisMemoryCache = new Map<string, JobAnalysisSnapshot>();

const tailoredCvSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING },
    onePage: { type: Type.BOOLEAN },
    targetJobTitle: { type: Type.STRING },
    targetCompany: { type: Type.STRING },
    atsMatchScore: { type: Type.INTEGER },
    matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    tailoringNotes: { type: Type.STRING },
    headings: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        experience: { type: Type.STRING },
        education: { type: Type.STRING },
        skills: { type: Type.STRING },
        projects: { type: Type.STRING },
        certifications: { type: Type.STRING },
        languages: { type: Type.STRING },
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
    },
    contact: contactSchema,
    summary: { type: Type.STRING },
    experience: { type: Type.ARRAY, items: experienceItemSchema },
    education: { type: Type.ARRAY, items: educationItemSchema },
    skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    learningSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    projects: { type: Type.ARRAY, items: projectItemSchema },
    languages: { type: Type.ARRAY, items: languageItemSchema },
  },
  required: [
    'language',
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
    'certifications',
    'projects',
    'languages',
  ],
};

async function getGeminiClient(): Promise<{ ai: GoogleGenAI; model: string }> {
  const env = await getServerEnv();
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured. Add your Google AI Studio API key to .env.');
  }
  return {
    ai: new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }),
    model: env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  };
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
  const { ai, model } = await getGeminiClient();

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
    ? `\n\nEXISTING MASTER PROFILE JSON TO MERGE INTO:\n${JSON.stringify(existingProfile, null, 2)}`
    : '\n\nNo prior profile exists yet; create a clean initial MasterProfile from this CV.';

  const parts =
    cvInput.kind === 'pdf'
      ? [
          {
            inlineData: {
              mimeType: cvInput.mimeType,
              data: cvInput.base64,
            },
          },
          {
            text: `Extract all career details from "${cvInput.filename}" and return the merged MasterProfile JSON.${existingContext}`,
          },
        ]
      : [
          {
            text: `Extract all career details from "${cvInput.filename}" below and return the merged MasterProfile JSON.\n\nUPLOADED CV TEXT:\n${cvInput.text}${existingContext}`,
          },
        ];

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts }],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: masterProfileSchema,
      temperature: 0.1,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while parsing the CV.');
  }

  const parsed = JSON.parse(rawText) as MasterProfile;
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

  const { ai, model } = await getGeminiClient();

  const systemInstruction = `You are a precise Master Profile updater.
The candidate is providing real skills, tools, certifications, or experience context that they actually have, which were missing from their previously uploaded CV.
Rules:
1. Preserve 100% of existing roles, dates, education, projects, certifications, contact details, and skills in EXISTING MASTER PROFILE JSON.
2. Merge proficient skills into "skills" and foundational/currently-learning skills into "learningSkills" (never promote a learning-only skill to expert).
3. If the candidate's context describes how or where they used a skill in an existing role or project, add or refine a concise factual achievement bullet on that matching role/project. If they describe general experience without naming a specific employer, weave it concisely into "summary" without inventing any employer or dates.
4. NEVER fabricate companies, job titles, dates, degrees, or metrics that the candidate did not state.`;

  const prompt = `EXISTING MASTER PROFILE JSON:
${JSON.stringify(deterministicallyMerged, null, 2)}

CONFIRMED PROFICIENT SKILLS:
${claimedProficient.length > 0 ? claimedProficient.join(', ') : '(none)'}

CONFIRMED LEARNING / FOUNDATIONAL SKILLS:
${learningFromClaims.length > 0 ? learningFromClaims.join(', ') : '(none)'}

CANDIDATE'S ADDITIONAL CONTEXT / EXPERIENCE NOTES:
${additionalContext}

Return the updated MasterProfile JSON preserving all existing career facts and integrating these additions truthfully.`;

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: masterProfileSchema,
      temperature: 0.1,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    return deterministicallyMerged;
  }

  const parsed = JSON.parse(rawText) as MasterProfile;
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

  const { ai, model } = await getGeminiClient();

  const systemInstruction = `You are a deterministic Job Description parser. Extract structured requirements and practical constraints from the job posting.

CRITICAL KEYWORD TIER CLASSIFICATION RULES:
1. "required": Skills, technologies, or core competencies explicitly required under Qualifications / Requirements / Hard Skills / Must-Have, OR technologies explicitly named in the Job Title itself (e.g. "Full-Stack Developer (Python, Django, React)").
2. "preferred": Skills explicitly listed under Nice-to-Have / Preferred / Bonus / Desirable / Plus, or phrased as "Exposure to...", "Interest in...", "Familiarity with... is a plus".
3. "context": Tools or platforms mentioned ONLY to describe the company's or broader team's general technology ecosystem (e.g., "Our team operates across a diverse ecosystem including Informatica, Talend, dbt, Dataiku, Alteryx...") that are NOT requested as candidate qualifications, AND administrative/legal job-board clauses (such as Chilean "Ley 21.015" / Ley de Inclusión Laboral, "pretensiones de renta", "Art. 22", or "disponibilidad inmediata"). NEVER classify team-ecosystem examples or legal/salary clauses as "required" or "preferred".
4. ALTERNATIVE ("OR") REQUIREMENTS: When a requirement offers alternatives with "or" / "o" / "/" (e.g. "Django o NestJS", "React or Vue", "PostgreSQL o MySQL"), DO NOT split them into two separate "required" entries that unfairly penalize candidates who know one of them! Emit ONE entry (e.g. term: "Django / NestJS", aliases: ["Django", "NestJS"]) so matching either alternative satisfies the requirement.
5. Keep "term" concise (e.g. "Python", "SQL", "Power BI", "GCP", "Relational Databases", "ETL/ELT", "Agentic AI"). Do NOT include soft personality traits in keywords; keep technical/domain/methodological skills only. Always include exact English AND Spanish equivalents in "aliases" when applicable.

PRACTICAL CONSTRAINTS EXTRACTION RULES:
- "location": Specific comuna/city/region/country required (e.g. "Las Condes, Región Metropolitana, Chile" or "Porto / Lisbon, Portugal"), or "" if unrestricted worldwide.
- "workMode": "hybrid" (including "Híbrido"), "onsite" (including "Presencial"), "remote" (including "Teletrabajo" / "100% Remoto"), or "unspecified" based on the body text (always trust the body text over generic headers).
- "requiredCvLanguage": ISO code like "en" or "es" ONLY if the job explicitly states CVs must be submitted in a specific language (e.g. "We will only consider CVs in English" -> "en"), otherwise "".
- "workAuthorization": Visa/relocation/residency requirement if stated, otherwise "".
- "educationOrExperience": Degree or years of experience required if stated, otherwise "".
- "isExpired": true ONLY if the text explicitly states the position is closed/filled/no longer accepting applications.`;

  const prompt = `${jobInput.jobTitle ? `Provided Title: ${jobInput.jobTitle}\n` : ''}${jobInput.companyName ? `Provided Company: ${jobInput.companyName}\n` : ''}JOB DESCRIPTION:\n${jobInput.jobDescription}`;

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: jobAnalysisSchema,
      temperature: 0,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while analyzing the job posting.');
  }

  const parsed = JSON.parse(rawText) as {
    language: string;
    targetJobTitle: string;
    targetCompany: string;
    keywords: ExtractedJobKeyword[];
    constraints: JobConstraints;
  };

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
  }
): Promise<TailoredCV> {
  const [{ ai, model }, jobSnapshot] = await Promise.all([
    getGeminiClient(),
    analyzeJobPosting({
      jobTitle: jobInput.jobTitle,
      companyName: jobInput.companyName,
      jobDescription: jobInput.jobDescription,
      scraperHints: jobInput.scraperHints,
      cachedSnapshot: jobInput.cachedSnapshot,
    }),
  ]);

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
${JSON.stringify(masterProfile, null, 2)}
${additionsPromptSection}${structuredKeywordsSection}

TARGET JOB DETAILS:
${jobInput.jobTitle || jobSnapshot.targetJobTitle ? `Provided Title: ${jobInput.jobTitle || jobSnapshot.targetJobTitle}\n` : ''}${jobInput.companyName || jobSnapshot.targetCompany ? `Provided Company: ${jobInput.companyName || jobSnapshot.targetCompany}\n` : ''}${jobInput.jobUrl ? `Job URL: ${jobInput.jobUrl}\n` : ''}Requested Format: ${onePage ? 'STRICT ONE-PAGE ATS CV (curate & condense to fit 1 single page)' : 'Standard ATS-proof CV'}

JOB DESCRIPTION:
${jobInput.jobDescription}

Apply the resume-ats-optimizer checklist and keyword placement strategy to generate the tailored ATS-proof CV JSON now.`;

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: tailoredCvSchema,
      temperature: 0.2,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while tailoring the CV.');
  }

  const parsed = JSON.parse(rawText) as TailoredCV;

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
  const { ai, model } = await getGeminiClient();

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

  const safeHistory = (params.history || [])
    .filter(
      (turn) =>
        (turn.role === 'user' || turn.role === 'assistant') &&
        typeof turn.content === 'string' &&
        turn.content.trim().length > 0
    )
    .slice(-10)
    .map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content.trim().slice(0, 2000) }],
    }));

  const contents = [
    ...safeHistory,
    {
      role: 'user',
      parts: [{ text: params.question.trim().slice(0, 2000) }],
    },
  ];

  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
      temperature: 0.35,
      maxOutputTokens: 800,
    },
  });

  const reply = response.text?.trim();
  if (!reply) {
    throw new Error('Gemini returned an empty response while answering the application question.');
  }

  return reply;
}
