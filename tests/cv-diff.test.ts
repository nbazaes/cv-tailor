import { describe, expect, it } from 'vitest';
import { buildPreApplyWarnings, computeCvDiff } from '../src/lib/cv-diff';
import { createEmptyMasterProfile, type MasterProfile, type TailoredCV } from '../src/types/cv';

describe('Real CV Diff & Pre-Apply Practical Warnings (H1, H6, H7)', () => {
  const baseProfile: MasterProfile = {
    ...createEmptyMasterProfile({
      fullName: 'Nicolás Bazaes Constant',
      headline: 'Full Stack Developer',
      email: 'nbazaes@bazaes.cl',
      location: 'Los Ángeles, Biobío, Chile',
    }),
    summary: 'Original summary from Master Profile.',
    skills: ['Python', 'SQL'],
    experience: [
      {
        id: 'exp-1',
        company: 'BioCar',
        role: 'Sales',
        location: 'Chile',
        startDate: '11/2021',
        endDate: 'Present',
        current: true,
        highlights: ['Handled 500 products per week.'],
      },
      {
        id: 'exp-2',
        company: 'BioCar',
        role: 'Intern',
        location: 'Chile',
        startDate: '07/2026',
        endDate: '10/2026',
        current: false,
        highlights: ['Built React + Django POS.'],
      },
    ],
    projects: [
      {
        id: 'prj-1',
        name: 'Linux kernel contribution',
        role: '',
        url: '',
        highlights: ['Merged ThinkPad touchpad patch.'],
      },
    ],
  };

  it('reports "Sin cambios necesarios" in UI locale when CV is identical to MasterProfile', () => {
    const identicalCv: TailoredCV = {
      language: 'en', // Even if CV is in English, UI diff follows Spanish locale!
      targetJobTitle: 'Full Stack Developer',
      targetCompany: 'Test',
      atsMatchScore: 95,
      matchedKeywords: ['Python', 'SQL'],
      missingKeywords: [],
      tailoringNotes: 'LLM English prose ignored when MasterProfile diff is available.',
      headings: {
        summary: 'Summary',
        experience: 'Experience',
        education: 'Education',
        skills: 'Skills',
        projects: 'Projects',
        certifications: 'Certifications',
        languages: 'Languages',
      },
      contact: { ...baseProfile.contact },
      summary: baseProfile.summary,
      experience: baseProfile.experience,
      education: [],
      skills: baseProfile.skills,
      certifications: [],
      projects: baseProfile.projects,
      languages: [],
    };

    const diffEs = computeCvDiff(baseProfile, identicalCv, 'es');
    expect(diffEs.hasAnyChange).toBe(false);
    expect(diffEs.summaryItems[0]).toContain('Sin cambios necesarios');
  });

  it('detects reordered experience, omitted projects, and Porto/Lisbon hybrid + English CV alerts', () => {
    const natixisCv: TailoredCV = {
      language: 'en',
      targetJobTitle: 'Junior Data Engineer | TE&S',
      targetCompany: 'Natixis',
      atsMatchScore: 80,
      matchedKeywords: ['Python', 'SQL'],
      missingKeywords: ['GCP'],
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
      contact: { ...baseProfile.contact, headline: 'Junior Data Engineer' },
      summary: 'Tailored data engineering summary.',
      experience: [baseProfile.experience[1]!, baseProfile.experience[0]!],
      education: [],
      skills: ['Python', 'SQL'],
      certifications: [],
      projects: [], // Omitted Linux kernel contribution!
      languages: [],
    };

    const diffEs = computeCvDiff(baseProfile, natixisCv, 'es');
    expect(diffEs.hasAnyChange).toBe(true);
    expect(diffEs.experienceReordered).toBe(true);
    expect(diffEs.omittedProjects).toEqual(['Linux kernel contribution']);
    expect(diffEs.summaryItems.some((s) => s.includes('Linux kernel contribution'))).toBe(true);

    const sampleNatixisJd = `Natixis in Portugal is looking for a Junior Data Engineer distributed across Porto and Lisbon, working closely with Paris. We will only consider CVs in English. Flexible Hybrid Work Policy.`;
    const warningsEs = buildPreApplyWarnings({
      masterProfile: baseProfile,
      cv: natixisCv,
      jobDescription: sampleNatixisJd,
      locale: 'es',
    });

    expect(warningsEs.some((w) => w.includes('Porto and Lisbon, Portugal'))).toBe(true);
    expect(warningsEs.some((w) => w.includes('Los Ángeles, Biobío, Chile'))).toBe(true);
    expect(warningsEs.some((w) => w.includes('inglés'))).toBe(true);
  });
});
