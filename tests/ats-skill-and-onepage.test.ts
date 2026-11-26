import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { unzipSync, strFromU8 } from 'fflate';
import {
  RESUME_ATS_OPTIMIZER_METADATA,
  buildAtsOptimizerSystemInstruction,
} from '../src/lib/skills/resume-ats-optimizer';
import {
  enrichProfileWithCandidateAdditions,
  mergeSkillsCaseInsensitive,
} from '../src/lib/gemini';
import { getMessages } from '../src/lib/i18n';
import { generateAtsPdf } from '../src/lib/exporters/pdf-generator';
import { generateAtsDocx } from '../src/lib/exporters/docx-generator';
import { createEmptyMasterProfile, type TailoredCV } from '../src/types/cv';

function buildDenseCv(onePage: boolean, roleCount = 6): TailoredCV {
  return {
    language: 'en',
    onePage,
    targetJobTitle: 'Staff Platform Engineer',
    targetCompany: 'Cordillera Cloud',
    atsMatchScore: 88,
    matchedKeywords: [
      'TypeScript',
      'PostgreSQL',
      'Cloudflare Workers',
      'Agile',
      'Stakeholder Management',
    ],
    missingKeywords: ['Kubernetes'],
    tailoringNotes:
      'Reinforced critical keywords across Summary, Skills, and Experience while isolating Kubernetes in missingKeywords.',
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
      fullName: 'Camila Rojas',
      headline: 'Staff Platform Engineer',
      email: 'camila@example.com',
      phone: '+56 9 5555 4444',
      location: 'Santiago, Chile',
      linkedinUrl: 'linkedin.com/in/camilarojas',
      portfolioUrl: 'github.com/camilarojas',
    },
    summary:
      'Staff Platform Engineer with 9+ years designing resilient TypeScript microservices, multi-tenant PostgreSQL architectures, and edge runtimes on Cloudflare Workers. Proven track record in Agile delivery, cross-functional technical leadership, and stakeholder management across high-growth B2B SaaS organizations.',
    experience: Array.from({ length: roleCount }, (_, idx) => ({
      id: `exp-${idx + 1}`,
      company: `Enterprise Systems ${idx + 1}`,
      role: idx === 0 ? 'Staff Platform Engineer' : 'Senior Software Engineer',
      location: 'Remote',
      startDate: `0${(idx % 9) + 1}/201${9 - Math.min(idx, 8)}`,
      endDate: idx === 0 ? '' : `11/202${Math.max(0, 5 - idx)}`,
      current: idx === 0,
      highlights: [
        'Architected multi-tenant PostgreSQL data isolation and automated failover across 40+ B2B SaaS enterprise accounts, cutting p99 query latency by 62%.',
        'Led cross-functional Agile sprints and stakeholder management across product, security, and infrastructure teams of 14 engineers.',
        'Built zero-cold-start TypeScript edge APIs on Cloudflare Workers serving 180M monthly requests with 99.98% availability.',
        'Automated CI/CD release verification and schema migration gates, reducing rollback incidents from 4 per quarter to zero.',
      ],
    })),
    education: [
      {
        id: 'edu-1',
        institution: 'Pontificia Universidad Católica de Chile',
        degree: 'B.Sc.',
        field: 'Computer Science',
        location: 'Santiago',
        startDate: '03/2012',
        endDate: '12/2016',
        details: 'Honors capstone in distributed database indexing and query optimization.',
      },
    ],
    skills: [
      'TypeScript',
      'PostgreSQL',
      'SQL',
      'Cloudflare Workers',
      'Node.js',
      'React',
      'Astro',
      'Agile',
      'Scrum',
      'Stakeholder Management',
      'CI/CD',
      'REST APIs',
      'Multi-tenant Architecture',
      'System Design',
    ],
    certifications: [
      'AWS Certified Solutions Architect',
      'Cloudflare Accredited Developer',
      'Professional Scrum Master I (PSM I)',
    ],
    projects: [
      {
        id: 'prj-1',
        name: 'EdgeSchema',
        role: 'Maintainer',
        url: 'github.com/camilarojas/edgeschema',
        highlights: [
          'Open-source TypeScript JSON schema validator tailored for serverless edge runtimes.',
          'Adopted by 1,200+ developers with zero runtime dependencies.',
        ],
      },
      {
        id: 'prj-2',
        name: 'PgTenantGuard',
        role: 'Author',
        url: 'github.com/camilarojas/pgtenantguard',
        highlights: [
          'Automated Row-Level Security policy auditor for PostgreSQL databases.',
        ],
      },
    ],
    languages: [
      { language: 'Spanish', proficiency: 'Native' },
      { language: 'English', proficiency: 'C2 Proficient' },
    ],
  };
}

describe('Resume ATS Optimizer skill & One-Page CV mode', () => {
  it('exposes MIT license metadata and injects resume-ats-optimizer rules into system prompt', () => {
    expect(RESUME_ATS_OPTIMIZER_METADATA.license).toBe('MIT');
    expect(RESUME_ATS_OPTIMIZER_METADATA.repositoryUrl).toBe(
      'https://github.com/Paramchoudhary/ResumeSkills'
    );

    const standardPrompt = buildAtsOptimizerSystemInstruction({ onePage: false });
    expect(standardPrompt).toContain('Hard Skills (Technical)');
    expect(standardPrompt).toContain('Soft Skills');
    expect(standardPrompt).toContain('Industry Terms');
    expect(standardPrompt).toContain('Priority 1 — Professional Summary');
    expect(standardPrompt).toContain('Critical matched keywords: reinforce 2-4 times');
    expect(standardPrompt).toContain('MM/YYYY');
    expect(standardPrompt).not.toContain('ONE-PAGE CV MODE (STRICT SINGLE-PAGE CONDENSATION ENABLED)');

    const onePagePrompt = buildAtsOptimizerSystemInstruction({ onePage: true });
    expect(onePagePrompt).toContain('ONE-PAGE CV MODE (STRICT SINGLE-PAGE CONDENSATION ENABLED)');
    expect(onePagePrompt).toContain('1 single A4/Letter page');
    expect(onePagePrompt).toContain('3-4 most relevant/recent roles');
  });

  it('guarantees a strict 1-page PDF when onePage is enabled even for dense multi-page CVs', async () => {
    const standardCv = buildDenseCv(false, 6);
    const standardPdf = await PDFDocument.load(await generateAtsPdf(standardCv));
    expect(standardPdf.getPageCount()).toBeGreaterThan(1);

    const onePageCv = buildDenseCv(true, 6);
    const onePageBytes = await generateAtsPdf(onePageCv);
    const onePagePdf = await PDFDocument.load(onePageBytes);
    expect(onePagePdf.getPageCount()).toBe(1);
    expect(onePagePdf.getTitle()).toContain('Camila Rojas');

    // Also verify moderate 3-role CV fits on 1 page without dropping roles
    const moderateOnePage = buildDenseCv(true, 3);
    const moderatePdf = await PDFDocument.load(await generateAtsPdf(moderateOnePage));
    expect(moderatePdf.getPageCount()).toBe(1);
  });

  it('generates compact single-page OOXML DOCX styles and margins when onePage is enabled', () => {
    const onePageCv = buildDenseCv(true, 6);
    const docx = unzipSync(generateAtsDocx(onePageCv));

    const stylesXml = strFromU8(docx['word/styles.xml']);
    const docXml = strFromU8(docx['word/document.xml']);

    // Verify tighter single-page margins (640 top/bottom, 720 left/right twips)
    expect(docXml).toContain('w:top="640" w:right="720" w:bottom="640" w:left="720"');
    // Verify inline role + date metadata in one-page mode
    expect(docXml).toContain('Staff Platform Engineer - Enterprise Systems 1  |  01/2019 - Present');
    expect(stylesXml).toContain('Calibri');
  });

  it('merges newly confirmed missing skills into MasterProfile and enables candidate-confirmed prompt instructions', async () => {
    const baseProfile = {
      ...createEmptyMasterProfile({ fullName: 'Nicolás Bazaes', email: 'nicolas@example.com' }),
      skills: ['Python', 'SQL', 'AWS'],
    };

    const mergedSkills = mergeSkillsCaseInsensitive(baseProfile.skills, [
      'sql',
      'GCP',
      'dbt',
      'Power BI',
      'Generative AI',
      'LLMs',
    ]);
    expect(mergedSkills).toEqual([
      'Python',
      'SQL',
      'AWS',
      'GCP',
      'dbt',
      'Power BI',
      'Generative AI',
      'LLMs',
    ]);

    // Deterministic fast-path when no free-form prose is supplied (no network/LLM call needed)
    const enriched = await enrichProfileWithCandidateAdditions(baseProfile, {
      claimedSkills: ['GCP', 'dbt', 'LLMs'],
      additionalContext: '',
    });
    expect(enriched.skills).toEqual(['Python', 'SQL', 'AWS', 'GCP', 'dbt', 'LLMs']);

    const refinePrompt = buildAtsOptimizerSystemInstruction({
      onePage: true,
      hasCandidateAdditions: true,
    });
    expect(refinePrompt).toContain('CANDIDATE-CONFIRMED ADDITIONAL SKILLS & CONTEXT');
    expect(refinePrompt).toContain('remove them from `missingKeywords`');

    const esWorkspace = getMessages('es').workspace;
    const enWorkspace = getMessages('en').workspace;
    expect(esWorkspace.gapCardTitle).toContain('habilidades que sí tienes');
    expect(enWorkspace.gapCardTitle).toContain('skills you have');
    expect(esWorkspace.gapHonestyTip).toContain('Recuerda ser fiel');
    expect(enWorkspace.gapHonestyTip).toContain('stay faithful to the skills you truly know');
    expect(esWorkspace.atsTargetHint).toContain('80%+');
    expect(enWorkspace.atsTargetHint).toContain('80%+');
    expect(esWorkspace.gapSuccessWithProfile(62, 88)).toContain('62% -> 88%');
  });
});
