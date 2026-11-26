import { normalizeSkillToken } from './ats-matcher';
import type {
  MasterProfile,
  ProjectItem,
  SkillClaimItem,
  TailoredCV,
  WorkExperience,
} from '../types/cv';

/**
 * Known truthful normalizations allowed in `TailoredCV.skills` when the source token is in MasterProfile.
 */
const ALLOWED_SKILL_NORMALIZATIONS: ReadonlyArray<{
  ifProfileHasAny: string[];
  allowOutput: string[];
}> = [
  {
    ifProfileHasAny: ['postgresql', 'postgres', 'postgressql'],
    allowOutput: ['postgresql', 'postgres', 'relational databases'],
  },
  {
    ifProfileHasAny: ['mysql', 'supabase', 'sqlite', 'mariadb', 'sql server'],
    allowOutput: ['relational databases'],
  },
  {
    ifProfileHasAny: ['django (rest api)', 'django rest api', 'rest api', 'rest apis'],
    allowOutput: ['django rest api', 'django (rest api)', 'rest api', 'rest apis', 'apis', 'api'],
  },
  {
    ifProfileHasAny: ['gnu/linux', 'linux/gnu', 'linux'],
    allowOutput: ['linux', 'gnu/linux'],
  },
  {
    ifProfileHasAny: ['github actions', 'gitlab ci', 'ci/cd'],
    allowOutput: ['ci/cd', 'github actions'],
  },
  {
    ifProfileHasAny: ['llms', 'llm', 'large language models'],
    allowOutput: ['llms', 'large language models'],
  },
  {
    ifProfileHasAny: ['generative ai', 'genai', 'gen ai'],
    allowOutput: ['generative ai'],
  },
  {
    ifProfileHasAny: ['power bi', 'powerbi'],
    allowOutput: ['power bi'],
  },
];

function extractNumericTokens(text: string): Set<string> {
  const matches = text.match(/\b\d+(?:[.,]\d+)?%?\b/g) || [];
  return new Set(
    matches.map((m) => m.replace(/,/g, '')).filter((n) => {
      // Ignore 4-digit calendar years (1990-2039) and months 01-12 in date contexts
      const num = Number.parseFloat(n);
      if (n.length === 4 && num >= 1990 && num <= 2039) return false;
      return true;
    })
  );
}

function hasInventedNumbers(bullet: string, allowedNumbers: Set<string>): boolean {
  const bulletNums = extractNumericTokens(bullet);
  for (const num of bulletNums) {
    const plain = num.replace(/%$/, '');
    if (!allowedNumbers.has(num) && !allowedNumbers.has(plain)) {
      return true;
    }
  }
  return false;
}

function matchSourceExperience(
  item: WorkExperience,
  sourceList: WorkExperience[]
): WorkExperience | undefined {
  if (item.id) {
    const byId = sourceList.find((s) => s.id === item.id);
    if (byId) return byId;
  }
  const normCompany = normalizeSkillToken(item.company);
  const normRole = normalizeSkillToken(item.role);
  return (
    sourceList.find(
      (s) =>
        normalizeSkillToken(s.company) === normCompany &&
        normalizeSkillToken(s.role) === normRole
    ) || sourceList.find((s) => normalizeSkillToken(s.company) === normCompany)
  );
}

function matchSourceProject(
  item: ProjectItem,
  sourceList: ProjectItem[]
): ProjectItem | undefined {
  if (item.id) {
    const byId = sourceList.find((s) => s.id === item.id);
    if (byId) return byId;
  }
  const normName = normalizeSkillToken(item.name);
  return sourceList.find(
    (s) =>
      normalizeSkillToken(s.name) === normName ||
      normalizeSkillToken(s.name).includes(normName) ||
      normName.includes(normalizeSkillToken(s.name))
  );
}

function buildAllowedSkillSet(
  masterProfile: MasterProfile,
  claimedProficient: string[],
  claimedLearning: string[],
  additionalContext: string
): { allowedExact: Set<string>; learningOnly: Set<string>; fullProfileCorpus: string } {
  const proficientRaw = [
    ...(masterProfile.skills || []),
    ...claimedProficient,
  ];
  const learningRaw = [
    ...(masterProfile.learningSkills || []),
    ...claimedLearning,
  ];

  const allowedExact = new Set<string>();
  const proficientNorm = new Set<string>();

  for (const s of proficientRaw) {
    const norm = normalizeSkillToken(s);
    if (norm) {
      allowedExact.add(norm);
      proficientNorm.add(norm);
    }
  }

  const learningOnly = new Set<string>();
  for (const s of learningRaw) {
    const norm = normalizeSkillToken(s);
    if (norm && !proficientNorm.has(norm)) {
      allowedExact.add(norm);
      learningOnly.add(norm);
    }
  }

  for (const rule of ALLOWED_SKILL_NORMALIZATIONS) {
    if (rule.ifProfileHasAny.some((k) => allowedExact.has(normalizeSkillToken(k)))) {
      for (const out of rule.allowOutput) {
        allowedExact.add(normalizeSkillToken(out));
      }
    }
  }

  const fullProfileCorpus = normalizeSkillToken(
    [
      masterProfile.summary || '',
      additionalContext || '',
      ...(masterProfile.skills || []),
      ...(masterProfile.learningSkills || []),
      ...(masterProfile.certifications || []),
      ...(masterProfile.experience || []).flatMap((e) => [e.role, ...(e.highlights || [])]),
      ...(masterProfile.projects || []).flatMap((p) => [p.name, ...(p.highlights || [])]),
      ...(masterProfile.education || []).flatMap((ed) => [ed.degree, ed.field, ed.details]),
      ...claimedProficient,
      ...claimedLearning,
    ].join(' | ')
  );

  return { allowedExact, learningOnly, fullProfileCorpus };
}

function formatLearningLabel(skill: string, cvLang: string): string {
  if (/\((?:basic|familiarity|learning|nociones|en aprendizaje|básico)\)/i.test(skill)) {
    return skill;
  }
  const isEs = cvLang.toLowerCase().startsWith('es');
  return isEs ? `${skill} (nociones)` : `${skill} (foundational)`;
}

/**
 * Post-LLM deterministic guardrail:
 * 1. Filters out any `experience` or `projects` entry not backed by MasterProfile, restoring real company/url/empty-role fields.
 * 2. Reverts any bullet that hallucinates numeric metrics absent from MasterProfile + additionalContext.
 * 3. Filters `skills` so unheld JD concepts (e.g. "ETL/ELT", "GCP") cannot sneak into the CV, fixes common typos ("PostgresSQL" -> "PostgreSQL"), and tags `learning`-level skills honestly.
 */
export function enforceProfileGrounding(params: {
  masterProfile: MasterProfile;
  tailoredCv: TailoredCV;
  claimedSkills?: string[];
  skillClaims?: SkillClaimItem[];
  additionalContext?: string;
}): TailoredCV {
  const { masterProfile, tailoredCv } = params;
  const additionalContext = params.additionalContext?.trim() || '';

  const claimedProficient = [
    ...(params.claimedSkills || []),
    ...(params.skillClaims || [])
      .filter((c) => c.level === 'proficient')
      .map((c) => c.skill),
  ];
  const claimedLearning = (params.skillClaims || [])
    .filter((c) => c.level === 'learning')
    .map((c) => c.skill);

  const contextNumbers = extractNumericTokens(
    [masterProfile.summary || '', additionalContext].join(' ')
  );

  // 1. Validate & ground Work Experience
  const groundedExperience: WorkExperience[] = [];
  for (const exp of tailoredCv.experience || []) {
    const src = matchSourceExperience(exp, masterProfile.experience || []);
    if (!src) {
      // Drop fabricated employers completely
      continue;
    }

    const allowedNums = new Set<string>([
      ...contextNumbers,
      ...extractNumericTokens((src.highlights || []).join(' ')),
    ]);

    const safeHighlights = (exp.highlights || []).map((bullet, idx) => {
      if (hasInventedNumbers(bullet, allowedNums)) {
        return src.highlights[idx] || src.highlights[0] || '';
      }
      return bullet;
    }).filter(Boolean);

    groundedExperience.push({
      ...exp,
      id: src.id || exp.id,
      company: src.company,
      location: src.location || exp.location,
      current: src.current,
      highlights: safeHighlights.length > 0 ? safeHighlights : src.highlights,
    });
  }

  // 2. Validate & ground Projects (also preserve omitted differentiator projects on early-career one-page CVs!)
  const groundedProjects: ProjectItem[] = [];
  const matchedProjectIds = new Set<string>();

  for (const prj of tailoredCv.projects || []) {
    const src = matchSourceProject(prj, masterProfile.projects || []);
    if (!src) continue;
    matchedProjectIds.add(src.id);

    const allowedNums = new Set<string>([
      ...contextNumbers,
      ...extractNumericTokens((src.highlights || []).join(' ')),
    ]);

    const safeHighlights = (prj.highlights || []).map((bullet, idx) => {
      if (hasInventedNumbers(bullet, allowedNums)) {
        return src.highlights[idx] || src.highlights[0] || '';
      }
      return bullet;
    }).filter(Boolean);

    groundedProjects.push({
      ...prj,
      id: src.id || prj.id,
      url: src.url || prj.url,
      // Never invent a role like "Lead Developer" when source project role was empty
      role: src.role?.trim() ? prj.role || src.role : '',
      highlights: safeHighlights.length > 0 ? safeHighlights : src.highlights,
    });
  }

  // Protect early-career candidates (<= 2 work roles) from losing real projects (like Linux Kernel contribution)
  if (
    (masterProfile.experience?.length || 0) <= 2 &&
    (masterProfile.projects?.length || 0) > groundedProjects.length
  ) {
    for (const srcPrj of masterProfile.projects || []) {
      if (!matchedProjectIds.has(srcPrj.id) && groundedProjects.length < 4) {
        groundedProjects.push({
          ...srcPrj,
          role: srcPrj.role?.trim() || '',
        });
      }
    }
  }

  // 3. Validate & ground Skills (fix "PostgresSQL" typo, strip unbacked JD terms, tag learning-level skills)
  const { allowedExact, learningOnly, fullProfileCorpus } = buildAllowedSkillSet(
    masterProfile,
    claimedProficient,
    claimedLearning,
    additionalContext
  );

  const seenSkillKeys = new Set<string>();
  const groundedSkills: string[] = [];

  const candidateSkillPool = [
    ...(tailoredCv.skills || []),
    ...claimedLearning,
  ];

  for (const rawSkill of candidateSkillPool) {
    let cleaned = rawSkill.trim().replace(/^postgressql$/i, 'PostgreSQL');
    if (!cleaned) continue;

    const baseWithoutTag = cleaned
      .replace(/\s*\((?:foundational|basic|learning|nociones|en aprendizaje|básico)\)\s*$/i, '')
      .trim();
    const norm = normalizeSkillToken(baseWithoutTag);
    if (!norm || seenSkillKeys.has(norm)) continue;

    const isAllowed =
      allowedExact.has(norm) ||
      (norm.length >= 3 && fullProfileCorpus.includes(norm));

    if (!isAllowed) {
      continue;
    }

    seenSkillKeys.add(norm);
    if (learningOnly.has(norm)) {
      cleaned = formatLearningLabel(baseWithoutTag, tailoredCv.language || 'en');
    }
    groundedSkills.push(cleaned);
  }

  return {
    ...tailoredCv,
    contact: {
      ...tailoredCv.contact,
      fullName: masterProfile.contact.fullName || tailoredCv.contact.fullName,
      email: masterProfile.contact.email || tailoredCv.contact.email,
      phone: masterProfile.contact.phone || tailoredCv.contact.phone,
      location: masterProfile.contact.location || tailoredCv.contact.location,
      linkedinUrl: masterProfile.contact.linkedinUrl || tailoredCv.contact.linkedinUrl,
      portfolioUrl: masterProfile.contact.portfolioUrl || tailoredCv.contact.portfolioUrl,
    },
    experience: groundedExperience,
    projects: groundedProjects,
    skills: groundedSkills,
  };
}
