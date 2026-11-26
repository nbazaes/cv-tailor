import { describe, expect, it } from 'vitest';
import { enforceProfileGrounding } from '../src/lib/ats-grounding';
import { createEmptyMasterProfile, type MasterProfile, type TailoredCV } from '../src/types/cv';

describe('Post-LLM Profile Grounding Guardrail (H5 & A1)', () => {
  const realProfile: MasterProfile = {
    ...createEmptyMasterProfile({
      fullName: 'Nicolás Bazaes Constant',
      email: 'nbazaes@bazaes.cl',
      location: 'Los Ángeles, Biobío, Chile',
      portfolioUrl: 'nbazaes.dev',
    }),
    summary: 'Approaching graduation in Computer Engineering in December 2026.',
    skills: ['Python', 'SQL', 'Django (REST API)', 'React', 'PostgresSQL', 'Supabase', 'Git'],
    experience: [
      {
        id: 'exp-2',
        company: 'BioCar Repuestos',
        role: 'Software Development Intern',
        location: 'Los Ángeles, Biobío',
        startDate: '07/2026',
        endDate: '10/2026',
        current: false,
        highlights: [
          'Designed and implemented a POS with a React SPA and Django REST API.',
          'Reduced sales time from up to 30 min to a maximum of 5 min.',
        ],
      },
    ],
    projects: [
      {
        id: 'proj-1',
        name: 'Constant Digitales',
        role: '',
        url: 'constantdigitales.com',
        highlights: ['Built e-commerce site in Astro on Cloudflare Workers and R2.'],
      },
      {
        id: 'proj-2',
        name: 'Sunday agenda management system',
        role: '',
        url: '',
        highlights: ['Built a multitenant platform with React and Supabase.'],
      },
      {
        id: 'proj-3',
        name: 'Linux kernel contribution',
        role: '',
        url: '',
        highlights: ['Patch merged into Linux enabling automatic RMI4/SMBus detection.'],
      },
    ],
  };

  it('strips unbacked skills, clears invented project roles, reverts hallucinated numbers, and preserves early-career projects', () => {
    const llmOutput: TailoredCV = {
      language: 'en',
      onePage: true,
      targetJobTitle: 'Junior Data Engineer',
      targetCompany: 'Natixis',
      atsMatchScore: 90,
      matchedKeywords: [],
      missingKeywords: [],
      tailoringNotes: '',
      headings: {
        summary: 'Professional Summary',
        experience: 'Work Experience',
        education: 'Education',
        skills: 'Skills',
        projects: 'Projects',
        certifications: 'Certifications',
        languages: 'Languages',
      },
      contact: {
        fullName: 'Nicolás Bazaes Constant',
        headline: 'Junior Data Engineer',
        email: 'nbazaes@bazaes.cl',
        phone: '',
        location: 'Porto, Portugal', // LLM tried to alter candidate location!
        linkedinUrl: '',
        portfolioUrl: 'nbazaes.dev',
      },
      summary: 'Computer Engineering student with Python and SQL experience.',
      experience: [
        {
          id: 'exp-2',
          company: 'BioCar Repuestos',
          role: 'Software Development Intern',
          location: 'Los Ángeles, Biobío',
          startDate: '07/2026',
          endDate: '10/2026',
          current: false,
          highlights: [
            'Built a POS with React and Django REST API.',
            'Managed a $2.5M data budget cutting latency by 78%.', // Hallucinated numbers!
          ],
        },
        {
          id: 'exp-fake',
          company: 'Invented Corp', // Hallucinated employer!
          role: 'Data Architect',
          location: 'Remote',
          startDate: '01/2024',
          endDate: '06/2024',
          current: false,
          highlights: ['Did fake things.'],
        },
      ],
      education: [],
      // LLM injected "ETL/ELT", "Data Cleaning", "GCP" which are NOT in MasterProfile, plus "PostgresSQL" typo
      skills: [
        'Python',
        'SQL',
        'PostgresSQL',
        'Relational Databases',
        'Django REST API',
        'ETL/ELT',
        'Data Cleaning',
        'GCP',
      ],
      certifications: [],
      // LLM dropped Linux kernel contribution & Constant Digitales and invented role "Lead Developer"
      projects: [
        {
          id: 'proj-2',
          name: 'Sunday agenda management system',
          role: 'Lead Developer',
          url: '',
          highlights: ['Built a multitenant platform with React and Supabase.'],
        },
      ],
      languages: [],
    };

    const grounded = enforceProfileGrounding({
      masterProfile: realProfile,
      tailoredCv: llmOutput,
      skillClaims: [{ skill: 'GCP', level: 'learning' }],
    });

    // Preserves candidate's real location
    expect(grounded.contact.location).toBe('Los Ángeles, Biobío, Chile');
    // Drops fabricated employer
    expect(grounded.experience).toHaveLength(1);
    // Reverts bullet with hallucinated "$2.5M" / "78%" numbers back to original MasterProfile bullet
    expect(grounded.experience[0]?.highlights[1]).toBe(
      'Reduced sales time from up to 30 min to a maximum of 5 min.'
    );
    // Strips unbacked "ETL/ELT" and "Data Cleaning", normalizes "PostgresSQL" -> "PostgreSQL", tags learning skill "GCP (foundational)"
    expect(grounded.skills).toEqual([
      'Python',
      'SQL',
      'PostgreSQL',
      'Relational Databases',
      'Django REST API',
      'GCP (foundational)',
    ]);
    // Clears invented "Lead Developer" role and restores dropped Linux kernel & Constant Digitales projects
    expect(grounded.projects.find((p) => p.id === 'proj-2')?.role).toBe('');
    expect(grounded.projects.map((p) => p.name)).toContain('Linux kernel contribution');
    expect(grounded.projects.map((p) => p.name)).toContain('Constant Digitales');
  });
});
