import type {
  AtsBreakdown,
  ExtractedJobKeyword,
  KeywordTier,
  MasterProfile,
  SkillClaimItem,
  SuggestedSkillBridge,
  TailoredCV,
} from '../types/cv';

const TIER_PRIORITY: Record<KeywordTier, number> = {
  required: 3,
  preferred: 2,
  context: 1,
};

/**
 * Strictly truthful technical alias groups (never equates distinct cloud vendors or distinct tools).
 */
const CANONICAL_EQUIVALENTS: ReadonlyArray<ReadonlyArray<string>> = [
  ['postgresql', 'postgres', 'postgressql'],
  ['relational databases', 'relational database', 'bases de datos relacionales', 'mysql', 'postgresql', 'postgres', 'postgressql', 'supabase', 'mariadb', 'sqlite', 'sql server'],
  ['nosql', 'bases de datos nosql', 'mongodb', 'dynamodb', 'firestore', 'cassandra', 'redis'],
  ['google cloud platform', 'gcp', 'google cloud'],
  ['apis', 'api', 'rest api', 'rest apis', 'apis rest', 'restful apis', 'api integration', 'integracion de apis', 'django (rest api)', 'django rest api', 'django rest framework'],
  ['django', 'django (rest api)', 'django rest api', 'django rest framework'],
  ['llms', 'llm', 'large language models', 'large language model', 'modelos de lenguaje', 'modelos de lenguaje grande'],
  ['generative ai', 'genai', 'gen ai', 'ia generativa', 'inteligencia artificial generativa', 'modelos generativos', 'generative models'],
  ['git', 'version control', 'control de versiones'],
  ['ci/cd', 'github actions', 'gitlab ci', 'continuous integration', 'integracion continua'],
  ['linux', 'gnu/linux', 'linux/gnu'],
  ['javascript', 'js', 'ecmascript'],
  ['typescript', 'ts'],
  ['nodejs', 'node.js', 'node'],
  ['power bi', 'powerbi', 'microsoft power bi'],
  ['etl/elt', 'etl', 'elt'],
];

export function normalizeSkillToken(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const ROTATING_WATERMARK_RE =
  /\b(?:official job site:\s*get on board\.?|apply directly at getonbrd\.com\.?|postula directamente en getonbrd\.com\.?|originally posted on get on board\.?)\s*/gi;

export function canonicalizeJobUrl(rawUrl: string | null | undefined): string {
  if (!rawUrl || !rawUrl.trim()) return '';
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const trackingParams = [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'ref',
      'source',
      'fbclid',
      'gclid',
      'gh_jid',
    ];
    for (const key of trackingParams) {
      if (key !== 'gh_jid') parsed.searchParams.delete(key);
    }
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    parsed.pathname = parsed.pathname.replace(/\/+$/, '') || '/';
    return parsed.toString();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export async function computeJobHash(jobDescription: string): Promise<string> {
  const normalized = jobDescription
    .replace(ROTATING_WATERMARK_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholeTerm(haystackNormalized: string, candidateTerm: string): boolean {
  const needle = normalizeSkillToken(candidateTerm);
  if (!needle) return false;

  // Short tokens (e.g., "c", "r", "go", "ai", "bi", "sql", "gcp", "aws", "dbt") require strict non-word boundaries
  const pattern = new RegExp(`(?:^|[^a-z0-9+#])${escapeRegExp(needle)}(?:$|[^a-z0-9+#])`, 'i');
  return pattern.test(haystackNormalized);
}

function expandSearchVariants(kw: ExtractedJobKeyword): string[] {
  const variants = new Set<string>();
  const base = normalizeSkillToken(kw.term);
  if (base) variants.add(base);

  for (const alias of kw.aliases || []) {
    const norm = normalizeSkillToken(alias);
    if (norm) variants.add(norm);
  }

  // Support slash/or compound terms like "Django / NestJS", "JavaScript/TypeScript", or "Django o NestJS"
  const nonAlternativeSlashes = new Set(['ci/cd', 'ui/ux', 'tcp/ip', 'i/o', 'r/w']);
  if (!nonAlternativeSlashes.has(base) && (/\s+(?:\/|or|o)\s+/i.test(kw.term) || /[a-z0-9]\/[a-z0-9]/i.test(kw.term))) {
    for (const part of kw.term.split(/\s*\/\s*|\s+(?:or|o)\s+/i)) {
      const normPart = normalizeSkillToken(part);
      if (normPart.length >= 2) variants.add(normPart);
    }
  }

  for (const group of CANONICAL_EQUIVALENTS) {
    if (group.some((item) => variants.has(normalizeSkillToken(item)))) {
      for (const member of group) {
        variants.add(normalizeSkillToken(member));
      }
    }
  }

  return Array.from(variants);
}

const CHILEAN_ADMIN_CONTEXT_RE =
  /^(?:ley\s*n?[°º]?\s*21\.?015|ley\s+de\s+inclusi[oó]n(?:\s+laboral)?|inclusi[oó]n\s+laboral\s*21\.?015|pretensiones?\s+de\s+renta|expectativas?\s+salarial(?:es)?|renta\s+l[ií]quida|sueldo\s+l[ií]quido|art[ií]culo\s*22|art\.?\s*22|disponibilidad\s+inmediata|rut\s+vigente|c[eé]dula\s+de\s+identidad)$/i;

/**
 * Generic umbrella competencies, day-to-day baseline activities without a specific tool,
 * and soft personality traits that real CVs never list verbatim as a missing tool.
 * Downgrading them to `context` prevents false-positive "missing required skill" gaps
 * (e.g. "Programming Fundamentals" / "Bases de programación" on a developer's CV).
 */
const GENERIC_BASELINE_TERM_RE =
  /^(?:programming\s+fundamentals?|fundamentals?\s+of\s+programming|basic\s+programming|programming\s+basics?|coding\s+fundamentals?|computer\s+science\s+fundamentals?|cs\s+fundamentals?|bases?\s+de\s+programacion|fundamentos?\s+de\s+programacion|programacion\s+basica|conocimientos?\s+basicos?\s+de\s+programacion|programming|programacion|coding|software\s+development|desarrollo\s+de\s+software|software\s+engineering|ingenieria\s+de\s+software|debugging|depuracion|troubleshooting|testing\s+(?:and|&)\s+debugging|probar\s+y\s+depurar|pruebas\s+y\s+depuracion|documentation|documentacion|technical\s+documentation|documentacion\s+tecnica|prototyping|prototipado|problem\s+solving|resolucion\s+de\s+problemas|willingness\s+to\s+learn|desire\s+to\s+learn|ganas\s+de\s+aprender|curiosity|curiosidad|initiative|iniciativa|teamwork|trabajo\s+en\s+equipo|collaboration|colaboracion|communication|comunicacion|proactivity|proactividad|autonomy|autonomia|adaptability|adaptabilidad|fast\s+learner|aprendizaje\s+rapido|analytical\s+thinking|pensamiento\s+analitico|critical\s+thinking|pensamiento\s+critico|attention\s+to\s+detail|atencion\s+al\s+detalle|ownership)$/i;

export function isChileanAdminContextTerm(raw: string): boolean {
  const norm = normalizeSkillToken(raw);
  return Boolean(norm && CHILEAN_ADMIN_CONTEXT_RE.test(norm));
}

export function isGenericBaselineTerm(raw: string): boolean {
  const norm = normalizeSkillToken(raw);
  return Boolean(norm && GENERIC_BASELINE_TERM_RE.test(norm));
}

export function deduplicateJobKeywords(keywords: ExtractedJobKeyword[]): ExtractedJobKeyword[] {
  const byKey = new Map<string, ExtractedJobKeyword>();

  for (const item of keywords || []) {
    const cleanTerm = item.term?.trim();
    if (!cleanTerm) continue;
    const key = normalizeSkillToken(cleanTerm);
    if (!key) continue;

    const normalizedTier: KeywordTier =
      isChileanAdminContextTerm(cleanTerm) || isGenericBaselineTerm(cleanTerm)
        ? 'context'
        : item.tier;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        term: cleanTerm,
        tier: normalizedTier,
        aliases: item.aliases?.filter(Boolean) || [],
      });
      continue;
    }

    const winningTier =
      TIER_PRIORITY[normalizedTier] > TIER_PRIORITY[existing.tier]
        ? normalizedTier
        : existing.tier;
    const mergedAliases = Array.from(
      new Set([...(existing.aliases || []), ...(item.aliases || [])].filter(Boolean))
    );
    byKey.set(key, {
      term: existing.term,
      tier: winningTier,
      aliases: mergedAliases,
    });
  }

  return Array.from(byKey.values());
}

function buildProficientCorpus(
  profile: MasterProfile | null | undefined,
  tailoredCv?: Partial<TailoredCV> | null,
  claims?: SkillClaimItem[]
): string {
  const segments: string[] = [];

  if (profile) {
    segments.push(
      profile.contact?.headline || '',
      profile.summary || '',
      ...(profile.skills || []),
      ...(profile.certifications || []),
      ...(profile.languages || []).map((l) => `${l.language} ${l.proficiency}`),
      ...(profile.experience || []).flatMap((e) => [e.role, e.company, ...(e.highlights || [])]),
      ...(profile.projects || []).flatMap((p) => [p.name, p.role, ...(p.highlights || [])]),
      ...(profile.education || []).flatMap((ed) => [ed.degree, ed.field, ed.details])
    );
  }

  if (tailoredCv) {
    segments.push(...(tailoredCv.skills || []));
  }

  for (const claim of claims || []) {
    if (claim.level === 'proficient') {
      segments.push(claim.skill);
    }
  }

  return normalizeSkillToken(segments.filter(Boolean).join(' | '));
}

function buildLearningCorpus(
  profile: MasterProfile | null | undefined,
  claims?: SkillClaimItem[]
): string {
  const segments: string[] = [...(profile?.learningSkills || [])];
  for (const claim of claims || []) {
    if (claim.level === 'learning') {
      segments.push(claim.skill);
    }
  }
  return normalizeSkillToken(segments.filter(Boolean).join(' | '));
}

/**
 * Deterministic, explainable ATS match calculation:
 * - `context` ecosystem mentions never penalize the score and never appear as missing gaps.
 * - When both `required` and `preferred` exist: 75% weight on `required`, 25% weight on `preferred`.
 * - Skills at `learning` level receive full credit on `preferred` ("Nice to have / familiarity") and 0.6 credit on `required`.
 */
export function calculateDeterministicAtsBreakdown(params: {
  keywords: ExtractedJobKeyword[];
  masterProfile?: MasterProfile | null;
  tailoredCv?: Partial<TailoredCV> | null;
  claims?: SkillClaimItem[];
}): AtsBreakdown {
  const deduped = deduplicateJobKeywords(params.keywords);
  const proficientCorpus = buildProficientCorpus(
    params.masterProfile,
    params.tailoredCv,
    params.claims
  );
  const learningCorpus = buildLearningCorpus(params.masterProfile, params.claims);

  const requiredMatched: string[] = [];
  const requiredMissing: string[] = [];
  const preferredMatched: string[] = [];
  const preferredMissing: string[] = [];
  const contextMentions: string[] = [];

  let requiredPoints = 0;
  let requiredTotal = 0;
  let preferredPoints = 0;
  let preferredTotal = 0;

  for (const kw of deduped) {
    if (kw.tier === 'context') {
      contextMentions.push(kw.term);
      continue;
    }

    const variants = expandSearchVariants(kw);
    const isProficient = variants.some((v) => containsWholeTerm(proficientCorpus, v));
    const isLearning =
      !isProficient &&
      Boolean(learningCorpus) &&
      variants.some((v) => containsWholeTerm(learningCorpus, v));

    if (kw.tier === 'required') {
      requiredTotal += 1;
      if (isProficient) {
        requiredPoints += 1;
        requiredMatched.push(kw.term);
      } else if (isLearning) {
        requiredPoints += 0.6;
        requiredMatched.push(kw.term);
      } else {
        requiredMissing.push(kw.term);
      }
    } else if (kw.tier === 'preferred') {
      preferredTotal += 1;
      if (isProficient || isLearning) {
        preferredPoints += 1;
        preferredMatched.push(kw.term);
      } else {
        preferredMissing.push(kw.term);
      }
    }
  }

  let score = 100;
  if (requiredTotal > 0 && preferredTotal > 0) {
    const reqRatio = requiredPoints / requiredTotal;
    const prefRatio = preferredPoints / preferredTotal;
    score = Math.round((reqRatio * 0.75 + prefRatio * 0.25) * 100);
  } else if (requiredTotal > 0) {
    score = Math.round((requiredPoints / requiredTotal) * 100);
  } else if (preferredTotal > 0) {
    score = Math.round((preferredPoints / preferredTotal) * 100);
  }

  score = Math.max(0, Math.min(100, score));

  return {
    score,
    requiredMatched,
    requiredMissing,
    preferredMatched,
    preferredMissing,
    contextMentions,
  };
}

const ADJACENT_EVIDENCE_RULES: ReadonlyArray<{
  missingPatterns: string[];
  evidenceCandidates: string[];
  reasonCode: string;
}> = [
  {
    missingPatterns: ['agentic ai', 'ai agents', 'autonomous agents', 'ai coding', 'ai-powered tools'],
    evidenceCandidates: [
      'codex',
      'antigravity',
      'opencode',
      'claude code',
      'cursor',
      'github copilot',
      'langgraph',
      'langchain',
      'crewai',
      'autogen',
      'llms',
      'generative ai',
    ],
    reasonCode: 'coding_agents',
  },
  {
    missingPatterns: ['data visualization', 'reporting', 'dashboards', 'business intelligence'],
    evidenceCandidates: ['power bi', 'tableau', 'looker', 'metabase', 'superset', 'grafana', 'd3', 'chart.js'],
    reasonCode: 'bi_tools',
  },
  {
    missingPatterns: ['etl/elt', 'etl', 'elt', 'data pipelines', 'data cleaning', 'data transformation', 'data integration'],
    evidenceCandidates: ['python', 'sql', 'postgresql', 'postgressql', 'mysql', 'supabase', 'django (rest api)', 'django rest api', 'pandas', 'airflow'],
    reasonCode: 'data_workflows',
  },
  {
    missingPatterns: ['gcp', 'google cloud', 'azure', 'aws'],
    evidenceCandidates: ['aws', 'gcp', 'azure', 'cloudflare workers', 'cloudflare r2', 'vps', 'supabase'],
    reasonCode: 'cloud_transferable',
  },
  {
    missingPatterns: ['machine learning', 'statistical analysis', 'statistics'],
    evidenceCandidates: ['python', 'r', 'differential calculus', 'calculus', 'scikit-learn', 'pytorch', 'tensorflow', 'llms'],
    reasonCode: 'quant_foundations',
  },
];

/**
 * Finds missing required/preferred keywords that have concrete adjacent evidence in the candidate's MasterProfile
 * (e.g., "Agentic AI" backed by "Codex, Antigravity, OpenCode") so the UI can propose them with visible proof.
 */
export function detectSkillBridges(params: {
  breakdown: AtsBreakdown;
  masterProfile?: MasterProfile | null;
}): SuggestedSkillBridge[] {
  const { breakdown, masterProfile } = params;
  if (!masterProfile) return [];

  const profileTokens: string[] = [
    ...(masterProfile.skills || []),
    ...(masterProfile.learningSkills || []),
    ...(masterProfile.certifications || []),
  ];
  const educationAndWorkCorpus = normalizeSkillToken(
    [
      masterProfile.summary || '',
      ...(masterProfile.experience || []).flatMap((e) => [e.role, ...(e.highlights || [])]),
      ...(masterProfile.projects || []).flatMap((p) => [p.name, ...(p.highlights || [])]),
      ...(masterProfile.education || []).flatMap((ed) => [ed.degree, ed.field, ed.details]),
    ].join(' | ')
  );

  const missingEntries: Array<{ term: string; tier: 'required' | 'preferred' }> = [
    ...breakdown.requiredMissing.map((term) => ({ term, tier: 'required' as const })),
    ...breakdown.preferredMissing.map((term) => ({ term, tier: 'preferred' as const })),
  ];

  const bridges: SuggestedSkillBridge[] = [];

  for (const entry of missingEntries) {
    const normMissing = normalizeSkillToken(entry.term);
    for (const rule of ADJACENT_EVIDENCE_RULES) {
      const matchesRule = rule.missingPatterns.some(
        (p) => normMissing === p || normMissing.includes(p) || p.includes(normMissing)
      );
      if (!matchesRule) continue;

      const matchedEvidence: string[] = [];
      for (const candidate of rule.evidenceCandidates) {
        if (normalizeSkillToken(candidate) === normMissing) continue;
        const explicitSkill = profileTokens.find(
          (tok) => normalizeSkillToken(tok) === normalizeSkillToken(candidate)
        );
        if (explicitSkill) {
          matchedEvidence.push(explicitSkill.replace(/^postgressql$/i, 'PostgreSQL'));
        } else if (containsWholeTerm(educationAndWorkCorpus, candidate)) {
          matchedEvidence.push(candidate);
        }
      }

      const uniqueEvidence = Array.from(new Set(matchedEvidence)).slice(0, 4);
      if (uniqueEvidence.length > 0) {
        bridges.push({
          missingTerm: entry.term,
          tier: entry.tier,
          profileEvidence: uniqueEvidence,
          reason: rule.reasonCode,
        });
        break;
      }
    }
  }

  return bridges;
}
