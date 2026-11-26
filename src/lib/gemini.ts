import { GoogleGenAI, Type, type Schema } from '@google/genai';
import { getServerEnv } from './env';
import type { ParsedCvInput } from './cv-parser';
import {
  buildAtsOptimizerSystemInstruction,
  type CandidateAdditionsInput,
} from './skills/resume-ats-optimizer';
import {
  createEmptyMasterProfile,
  type MasterProfile,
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
    model: env.GEMINI_MODEL || 'gemini-2.5-flash',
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
  additions: CandidateAdditionsInput
): Promise<MasterProfile> {
  const claimedSkills = (additions.claimedSkills || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const additionalContext = additions.additionalContext?.trim() || '';

  const deterministicallyMerged: MasterProfile = ensureIds({
    ...existingProfile,
    skills: mergeSkillsCaseInsensitive(existingProfile.skills || [], claimedSkills),
  });

  // Fast path: if the user only selected/listed skill tags without free-form career prose, no extra LLM call is needed
  if (!additionalContext) {
    return deterministicallyMerged;
  }

  const { ai, model } = await getGeminiClient();

  const systemInstruction = `You are a precise Master Profile updater.
The candidate is providing real skills, tools, certifications, or experience context that they actually have, which were missing from their previously uploaded CV.
Rules:
1. Preserve 100% of existing roles, dates, education, projects, certifications, contact details, and skills in EXISTING MASTER PROFILE JSON.
2. Merge the candidate's newly confirmed skills into "skills" (and certifications into "certifications" if they explicitly mention holding a certification).
3. If the candidate's context describes how or where they used a skill in an existing role or project, add or refine a concise factual achievement bullet on that matching role/project. If they describe general experience without naming a specific employer, weave it concisely into "summary" and "skills" without inventing any employer or dates.
4. NEVER fabricate companies, job titles, dates, degrees, or metrics that the candidate did not state.`;

  const prompt = `EXISTING MASTER PROFILE JSON:
${JSON.stringify(deterministicallyMerged, null, 2)}

NEWLY CONFIRMED SKILLS:
${claimedSkills.length > 0 ? claimedSkills.join(', ') : '(see context below)'}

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
  return ensureIds({
    ...parsed,
    skills: mergeSkillsCaseInsensitive(parsed.skills || [], claimedSkills),
  });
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
  }
): Promise<TailoredCV> {
  const { ai, model } = await getGeminiClient();
  const onePage = Boolean(jobInput.onePage);
  const claimedSkills = (jobInput.candidateAdditions?.claimedSkills || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const additionalContext = jobInput.candidateAdditions?.additionalContext?.trim() || '';
  const hasCandidateAdditions = claimedSkills.length > 0 || Boolean(additionalContext);

  const systemInstruction = buildAtsOptimizerSystemInstruction({
    onePage,
    hasCandidateAdditions,
  });

  const additionsPromptSection = hasCandidateAdditions
    ? `\nCANDIDATE-CONFIRMED ADDITIONS (previously flagged as missing, now explicitly verified by the candidate):
${claimedSkills.length > 0 ? `- Confirmed Skills Possessed by Candidate: ${claimedSkills.join(', ')}\n` : ''}${additionalContext ? `- Candidate's Additional Experience / Context: ${additionalContext}\n` : ''}`
    : '';

  const prompt = `CANDIDATE MASTER PROFILE JSON:
${JSON.stringify(masterProfile, null, 2)}
${additionsPromptSection}
TARGET JOB DETAILS:
${jobInput.jobTitle ? `Provided Title: ${jobInput.jobTitle}\n` : ''}${jobInput.companyName ? `Provided Company: ${jobInput.companyName}\n` : ''}${jobInput.jobUrl ? `Job URL: ${jobInput.jobUrl}\n` : ''}Requested Format: ${onePage ? 'STRICT ONE-PAGE ATS CV (curate & condense to fit 1 single page)' : 'Standard ATS-proof CV'}

JOB DESCRIPTION:
${jobInput.jobDescription}

Apply the resume-ats-optimizer checklist, keyword extraction, match scoring, and keyword placement strategy to generate the tailored ATS-proof CV JSON now.`;

  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: tailoredCvSchema,
      temperature: 0.25,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response while tailoring the CV.');
  }

  const parsed = JSON.parse(rawText) as TailoredCV;
  return {
    ...parsed,
    onePage,
  };
}
