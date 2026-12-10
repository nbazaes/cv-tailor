import type { MasterProfile } from '../../types/cv';
import type { JobListingRecord, JobModality, JobSearchPreferences } from '../../types/jobs';
import { stripAccentsLower } from './dedup';

const FOREIGN_GEO_RESTRICTIONS = [
  'united states',
  'usa',
  'u.s.',
  'us only',
  'canada',
  'united kingdom',
  'uk',
  'emea',
  'europe',
  'apac',
  'germany',
  'france',
  'spain',
  'netherlands',
  'ireland',
  'poland',
  'india',
  'australia',
  'singapore',
  'japan',
  'brazil',
  'mexico',
  'colombia',
  'argentina',
  'peru',
] as const;

const GLOBAL_OR_CHILE_REMOTE_TOKENS = [
  'chile',
  'santiago',
  'biobio',
  'valparaiso',
  'concepcion',
  'latam',
  'latin america',
  'americas',
  'worldwide',
  'anywhere',
  'global',
] as const;

const REMOTE_SIGNAL_TOKENS = ['remoto', 'remote', 'teletrabajo', 'worldwide', 'anywhere'] as const;

export const DEFAULT_ALLOWED_LOCATIONS: string[] = [
  'chile',
  'santiago',
  'metropolitana',
  'valparaiso',
  'concepcion',
  'biobio',
  'latam',
  'latin america',
  'americas',
  'worldwide',
  'anywhere',
];

export const DEFAULT_MODALITIES: JobModality[] = ['remote', 'hybrid', 'onsite', 'unspecified'];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function wholeTermMatch(haystackNorm: string, needleNorm: string): boolean {
  if (!needleNorm || !haystackNorm) return false;
  const re = new RegExp(
    `(?:^|[^a-z0-9+#])${escapeRegExp(needleNorm)}(?:$|[^a-z0-9+#])`,
    'i'
  );
  return re.test(haystackNorm);
}

export interface FilterEvaluation {
  passed: boolean;
  reason: string;
}

export function evaluateJobAgainstPreferences(
  job: Pick<JobListingRecord, 'title' | 'description' | 'location' | 'modality' | 'published_at'>,
  prefs: Pick<
    JobSearchPreferences,
    'include_keywords' | 'exclude_keywords' | 'allowed_locations' | 'allow_remote' | 'modalities' | 'max_age_days'
  >,
  nowMs: number = Date.now()
): FilterEvaluation {
  const titleNorm = stripAccentsLower(job.title);
  const descNorm = stripAccentsLower(job.description);
  const locNorm = stripAccentsLower(job.location);

  // 1. Freshness check
  if (prefs.max_age_days > 0 && job.published_at) {
    const parsedMs = Date.parse(job.published_at);
    if (!Number.isNaN(parsedMs)) {
      const ageDays = (nowMs - parsedMs) / (1000 * 60 * 60 * 24);
      if (ageDays > prefs.max_age_days) {
        return { passed: false, reason: `too_old(${Math.floor(ageDays)}d > ${prefs.max_age_days}d)` };
      }
    }
  }

  // 2. Modality check
  if (prefs.modalities.length > 0 && !prefs.modalities.includes(job.modality)) {
    return { passed: false, reason: `modality_filtered:${job.modality}` };
  }

  // 3. Exclude keywords (whole-term in title; phrases >= 6 chars also in description)
  for (const rawKw of prefs.exclude_keywords) {
    const kw = stripAccentsLower(rawKw);
    if (!kw) continue;
    if (wholeTermMatch(titleNorm, kw)) {
      return { passed: false, reason: `excluded_in_title:${kw}` };
    }
    if (kw.length >= 6 && wholeTermMatch(descNorm, kw)) {
      return { passed: false, reason: `excluded_in_description:${kw}` };
    }
  }

  // 4. Include keywords (when configured, at least one must match in title or top description)
  const cleanInclude = prefs.include_keywords.map(stripAccentsLower).filter(Boolean);
  let matchedKw = 'any';
  if (cleanInclude.length > 0) {
    const inTitle = cleanInclude.find((kw) => wholeTermMatch(titleNorm, kw));
    if (inTitle) {
      matchedKw = inTitle;
    } else {
      return { passed: false, reason: 'no_include_keyword_in_title' };
    }
  }

  // 5. Location / remote eligibility (with geo-restricted remote protection)
  const isRemote =
    job.modality === 'remote' ||
    REMOTE_SIGNAL_TOKENS.some((tok) => wholeTermMatch(`${titleNorm} ${locNorm}`, tok));

  const cleanLocations = prefs.allowed_locations.map(stripAccentsLower).filter(Boolean);
  const locAllowed =
    cleanLocations.length === 0
      ? true
      : cleanLocations.some((loc) => wholeTermMatch(locNorm, loc));

  if (isRemote && prefs.allow_remote) {
    const hasForeignRestriction = FOREIGN_GEO_RESTRICTIONS.some((fg) => wholeTermMatch(locNorm, fg));
    const hasChileOrGlobal = GLOBAL_OR_CHILE_REMOTE_TOKENS.some((ok) => wholeTermMatch(locNorm, ok));
    if (hasForeignRestriction && !hasChileOrGlobal) {
      return { passed: false, reason: `remote_geo_restricted:${job.location}` };
    }
    return { passed: true, reason: `matched:${matchedKw}` };
  }

  if (!locAllowed) {
    return { passed: false, reason: `location_not_allowed:${job.location}` };
  }

  return { passed: true, reason: `matched:${matchedKw}` };
}

/**
 * Infers sensible initial search preferences from a user's MasterProfile
 * so new Pro users immediately see relevant listings without manual setup.
 */
export function deriveDefaultPreferencesFromProfile(
  clerkUserId: string,
  profile: MasterProfile | null | undefined
): JobSearchPreferences {
  const includeSet = new Set<string>();

  if (profile) {
    const headline = (profile.contact?.headline || '').trim();
    if (headline) {
      for (const part of headline.split(/[|/,·\-–—]/)) {
        const cleaned = part.trim();
        if (cleaned.length >= 3 && cleaned.length <= 40) {
          includeSet.add(cleaned.toLowerCase());
        }
      }
    }

    for (const exp of (profile.experience || []).slice(0, 3)) {
      const role = (exp.role || '').trim();
      if (role.length >= 3 && role.length <= 40) {
        includeSet.add(role.toLowerCase());
      }
    }

    for (const skill of (profile.skills || []).slice(0, 8)) {
      const cleaned = skill.trim();
      if (cleaned.length >= 3 && cleaned.length <= 28) {
        includeSet.add(cleaned.toLowerCase());
      }
    }
  }

  const locationSet = new Set<string>(DEFAULT_ALLOWED_LOCATIONS);
  const profileLoc = stripAccentsLower(profile?.contact?.location || '');
  if (profileLoc) {
    for (const part of profileLoc.split(/[,/]/)) {
      const cleaned = part.trim();
      if (cleaned.length >= 3) locationSet.add(cleaned);
    }
  }

  return {
    clerk_user_id: clerkUserId,
    include_keywords: Array.from(includeSet).slice(0, 12),
    exclude_keywords: [],
    allowed_locations: Array.from(locationSet),
    allow_remote: true,
    modalities: [...DEFAULT_MODALITIES],
    max_age_days: 14,
    quick_answers: {
      expectedSalary: '',
      availability: '',
      workAuthorization: '',
      yearsExperience: '',
      portfolioOrGithub: profile?.contact?.portfolioUrl || profile?.contact?.linkedinUrl || '',
    },
  };
}
