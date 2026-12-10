import { describe, expect, it } from 'vitest';
import {
  deriveDefaultPreferencesFromProfile,
  evaluateJobAgainstPreferences,
} from '../src/lib/jobs/filter';
import { scoreJobForProfile } from '../src/lib/jobs/matcher';
import { createEmptyMasterProfile } from '../src/types/cv';

describe('job-sniper deterministic filter and matcher', () => {
  const base = createEmptyMasterProfile({ fullName: 'Nicolás Bazaes', email: 'test@example.com' });
  const profile = {
    ...base,
    contact: {
      ...base.contact,
      headline: 'Full Stack Developer | TypeScript & Python',
      location: 'Santiago, Chile',
      portfolioUrl: 'https://github.com/nicolas',
    },
    skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'Python', 'Docker'],
    experience: [
      {
        id: 'exp-1',
        company: 'Acme',
        role: 'Full Stack Developer',
        location: 'Santiago, Chile',
        startDate: '2024-01',
        endDate: '',
        current: true,
        highlights: ['Built web apps with TypeScript, Astro and Supabase'],
      },
    ],
  };

  it('derives sensible default preferences from MasterProfile', () => {
    const prefs = deriveDefaultPreferencesFromProfile('user_123', profile);
    expect(prefs.include_keywords.length).toBeGreaterThan(0);
    expect(prefs.allowed_locations).toContain('chile');
    expect(prefs.allow_remote).toBe(true);
    expect(prefs.quick_answers.portfolioOrGithub).toBe('https://github.com/nicolas');
  });

  it('rejects US-only remote postings and excluded keywords while accepting LATAM/Chile remote', () => {
    const prefs = {
      include_keywords: ['developer', 'desarrollador'],
      exclude_keywords: ['senior', 'practica profesional'],
      allowed_locations: ['chile', 'santiago', 'latam', 'worldwide'],
      allow_remote: true,
      modalities: ['remote', 'hybrid', 'onsite', 'unspecified'] as const,
      max_age_days: 14,
    };

    const usOnly = evaluateJobAgainstPreferences(
      {
        title: 'Full Stack Developer',
        description: 'TypeScript React role.',
        location: 'Remote, United States',
        modality: 'remote',
        published_at: new Date().toISOString(),
      },
      { ...prefs, modalities: [...prefs.modalities] }
    );
    expect(usOnly.passed).toBe(false);
    expect(usOnly.reason).toContain('remote_geo_restricted');

    const excluded = evaluateJobAgainstPreferences(
      {
        title: 'Senior Full Stack Developer',
        description: 'TypeScript React role.',
        location: 'Santiago, Chile',
        modality: 'remote',
        published_at: new Date().toISOString(),
      },
      { ...prefs, modalities: [...prefs.modalities] }
    );
    expect(excluded.passed).toBe(false);
    expect(excluded.reason).toContain('excluded_in_title');

    const validLatam = evaluateJobAgainstPreferences(
      {
        title: 'Full Stack Developer',
        description: 'TypeScript React Node PostgreSQL.',
        location: 'Remote, LATAM',
        modality: 'remote',
        published_at: new Date().toISOString(),
      },
      { ...prefs, modalities: [...prefs.modalities] }
    );
    expect(validLatam.passed).toBe(true);
  });

  it('scores matching listings significantly higher than unrelated ones with zero tokens', () => {
    const highFit = scoreJobForProfile(
      {
        title: 'Full Stack Developer (TypeScript / React)',
        description:
          'We need TypeScript, React, Node.js, PostgreSQL, Docker and Python experience.',
        location: 'Remote, Chile',
        modality: 'remote',
        published_at: new Date().toISOString(),
        is_ats_direct: true,
      },
      profile
    );

    const lowFit = scoreJobForProfile(
      {
        title: 'iOS Swift Principal Architect',
        description: 'Deep Swift, Objective-C, Kubernetes and Java experience required.',
        location: 'Onsite',
        modality: 'onsite',
        published_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
        is_ats_direct: false,
      },
      profile
    );

    expect(highFit.score).toBeGreaterThan(70);
    expect(highFit.matchedSkills).toContain('TypeScript');
    expect(highFit.score).toBeGreaterThan(lowFit.score + 30);
  });
});
