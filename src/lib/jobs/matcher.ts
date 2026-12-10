import type { MasterProfile } from '../../types/cv';
import type {
  DeterministicMatchResult,
  JobListingRecord,
  JobSearchPreferences,
} from '../../types/jobs';
import { normalizeSkillToken } from '../ats-matcher';
import { stripAccentsLower } from './dedup';
import { wholeTermMatch } from './filter';

const KNOWN_TECH_SIGNALS = [
  'typescript',
  'javascript',
  'python',
  'java',
  'c#',
  'go',
  'rust',
  'php',
  'ruby',
  'kotlin',
  'swift',
  'react',
  'next.js',
  'astro',
  'vue',
  'angular',
  'node.js',
  'express',
  'nestjs',
  'django',
  'fastapi',
  'flask',
  'spring boot',
  'laravel',
  'rails',
  'postgresql',
  'mysql',
  'mongodb',
  'redis',
  'supabase',
  'sql',
  'graphql',
  'rest api',
  'docker',
  'kubernetes',
  'terraform',
  'aws',
  'gcp',
  'azure',
  'cloudflare',
  'linux',
  'ci/cd',
  'github actions',
  'git',
  'playwright',
  'cypress',
  'jest',
  'vitest',
  'pytest',
  'power bi',
  'tableau',
  'dbt',
  'airflow',
  'spark',
  'pandas',
  'machine learning',
  'llm',
  'figma',
  'scrum',
] as const;

const ROLE_STOPWORDS = new Set([
  'de',
  'en',
  'y',
  'para',
  'con',
  'la',
  'el',
  'los',
  'las',
  'and',
  'for',
  'with',
  'the',
  'of',
  'in',
  'to',
  'at',
  'sr',
  'jr',
  'semi',
  'remoto',
  'remote',
  'chile',
  'santiago',
  'latam',
]);

function extractProfileSkillSet(profile: MasterProfile | null | undefined): string[] {
  if (!profile) return [];
  const raw = new Set<string>();

  for (const s of profile.skills || []) {
    const cleaned = s.trim();
    if (cleaned.length >= 2) raw.add(cleaned);
  }
  for (const s of profile.learningSkills || []) {
    const cleaned = s.trim();
    if (cleaned.length >= 2) raw.add(cleaned);
  }
  for (const cert of profile.certifications || []) {
    const cleaned = cert.trim();
    if (cleaned.length >= 2 && cleaned.length <= 40) raw.add(cleaned);
  }

  return Array.from(raw);
}

function extractRoleTokens(profile: MasterProfile | null | undefined): Set<string> {
  const tokens = new Set<string>();
  if (!profile) return tokens;

  const sources = [
    profile.contact?.headline || '',
    ...(profile.experience || []).slice(0, 4).map((e) => e.role || ''),
  ];

  for (const src of sources) {
    const norm = stripAccentsLower(src);
    for (const tok of norm.match(/[a-z0-9+#]{2,}/g) ?? []) {
      if (!ROLE_STOPWORDS.has(tok)) {
        tokens.add(tok);
      }
    }
  }
  return tokens;
}

/**
 * Zero-token deterministic affinity scorer (0–100) between a user's MasterProfile
 * (+ optional search preferences) and a job listing.
 *
 * Weights:
 * - Role / title alignment: up to 30 pts
 * - Technical skill overlap: up to 55 pts
 * - Context (ATS direct, freshness, modality/location fit): up to 15 pts
 */
export function scoreJobForProfile(
  job: Pick<
    JobListingRecord,
    'title' | 'description' | 'location' | 'modality' | 'published_at' | 'is_ats_direct'
  >,
  profile: MasterProfile | null | undefined,
  prefs?: Pick<JobSearchPreferences, 'include_keywords' | 'allow_remote'> | null,
  nowMs: number = Date.now()
): DeterministicMatchResult {
  const titleNorm = stripAccentsLower(job.title);
  const fullTextNorm = stripAccentsLower(`${job.title} ${job.description}`);

  // 1. Role / title score (0–30)
  const profileRoleTokens = extractRoleTokens(profile);
  const titleTokens = (titleNorm.match(/[a-z0-9+#]{2,}/g) ?? []).filter(
    (t) => !ROLE_STOPWORDS.has(t)
  );
  let roleHits = 0;
  for (const tok of titleTokens) {
    if (profileRoleTokens.has(tok)) roleHits += 1;
  }

  const prefIncludeMatch = (prefs?.include_keywords || []).some((kw) =>
    wholeTermMatch(titleNorm, stripAccentsLower(kw))
  );

  let roleScore = 0;
  if (titleTokens.length > 0 && profileRoleTokens.size > 0) {
    const ratio = Math.min(1, roleHits / Math.max(1, Math.min(titleTokens.length, 3)));
    roleScore = Math.round(ratio * 24);
  }
  if (prefIncludeMatch) {
    roleScore = Math.min(30, Math.max(roleScore + 8, 18));
  }

  // 2. Technical skills score (0–55)
  const profileSkills = extractProfileSkillSet(profile);
  const profileSkillNormSet = new Set(profileSkills.map((s) => normalizeSkillToken(s)));

  const matchedSkills: string[] = [];
  const seenMatched = new Set<string>();

  for (const skill of profileSkills) {
    const norm = normalizeSkillToken(skill);
    if (!norm || seenMatched.has(norm)) continue;
    if (wholeTermMatch(fullTextNorm, norm)) {
      seenMatched.add(norm);
      matchedSkills.push(skill);
    }
  }

  // Identify notable tech signals in the job description missing from the user's profile
  const missingSignals: string[] = [];
  for (const signal of KNOWN_TECH_SIGNALS) {
    if (wholeTermMatch(fullTextNorm, signal)) {
      const hasInProfile =
        profileSkillNormSet.has(signal) ||
        seenMatched.has(signal) ||
        Array.from(profileSkillNormSet).some((ps) => ps.includes(signal));
      if (!hasInProfile) {
        missingSignals.push(signal);
      }
    }
  }

  const totalJobSignals = matchedSkills.length + missingSignals.length;
  let skillsScore = 0;
  if (matchedSkills.length > 0) {
    const coverageRatio =
      totalJobSignals > 0 ? matchedSkills.length / totalJobSignals : Math.min(1, matchedSkills.length / 4);
    const volumeBonus = Math.min(1, matchedSkills.length / 5);
    skillsScore = Math.round((coverageRatio * 0.65 + volumeBonus * 0.35) * 55);
  } else if (profileSkills.length === 0) {
    // Neutral baseline if profile has no skills yet
    skillsScore = 20;
  }

  // 3. Context score: freshness + ATS direct + remote/location (0–15)
  let contextScore = 0;
  const publishedMs = Date.parse(job.published_at || '');
  if (!Number.isNaN(publishedMs)) {
    const ageHours = Math.max(0, (nowMs - publishedMs) / (1000 * 60 * 60));
    if (ageHours <= 24) contextScore += 7;
    else if (ageHours <= 72) contextScore += 5;
    else if (ageHours <= 168) contextScore += 3;
    else contextScore += 1;
  } else {
    contextScore += 2;
  }

  if (job.is_ats_direct) {
    contextScore += 4;
  }
  if (job.modality === 'remote' && (prefs?.allow_remote ?? true)) {
    contextScore += 4;
  } else if (job.modality === 'hybrid' || job.modality === 'onsite') {
    contextScore += 2;
  }

  const score = Math.max(0, Math.min(100, roleScore + skillsScore + contextScore));

  return {
    score,
    roleScore,
    skillsScore,
    contextScore,
    matchedSkills: matchedSkills.slice(0, 12),
    missingSignals: missingSignals.slice(0, 8),
  };
}
