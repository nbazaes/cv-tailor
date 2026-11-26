import { describe, expect, it } from 'vitest';
import {
  calculateDeterministicAtsBreakdown,
  computeJobHash,
  detectSkillBridges,
} from '../src/lib/ats-matcher';
import { createEmptyMasterProfile, type ExtractedJobKeyword } from '../src/types/cv';

describe('Deterministic ATS Matcher & Tier Classification (Natixis Test Case)', () => {
  const natixisKeywords: ExtractedJobKeyword[] = [
    // Required (Qualifications -> Hard Skills)
    { term: 'Python', tier: 'required' },
    { term: 'SQL', tier: 'required' },
    { term: 'Relational Databases', tier: 'required' },
    { term: 'Data Cleaning', tier: 'required' },
    { term: 'ETL/ELT', tier: 'required' },
    { term: 'Data Visualization', tier: 'required' },
    // Preferred (Nice to Have)
    { term: 'Power BI', tier: 'preferred' },
    { term: 'GCP', tier: 'preferred' },
    { term: 'Git', tier: 'preferred' },
    { term: 'APIs', tier: 'preferred' },
    { term: 'Generative AI', tier: 'preferred' },
    { term: 'LLMs', tier: 'preferred', aliases: ['Large Language Models'] },
    { term: 'Agentic AI', tier: 'preferred' },
    // Context only ("Our team operates across a diverse technology ecosystem...")
    { term: 'Informatica IDMC', tier: 'context' },
    { term: 'Talend', tier: 'context' },
    { term: 'dbt', tier: 'context' },
    { term: 'Dataiku', tier: 'context' },
    { term: 'Alteryx', tier: 'context' },
  ];

  it('excludes context-only ecosystem tools from missing gaps and computes a deterministic weighted score', () => {
    const profile = {
      ...createEmptyMasterProfile({ fullName: 'Nicolás Bazaes', email: 'nbazaes@bazaes.cl' }),
      skills: [
        'Python',
        'SQL',
        'Django (REST API)',
        'MySQL',
        'PostgresSQL',
        'Supabase',
        'AWS',
        'Git',
        'Power BI',
        'Generative AI',
        'LLMs',
      ],
    };

    const firstRun = calculateDeterministicAtsBreakdown({
      keywords: natixisKeywords,
      masterProfile: profile,
    });
    const secondRun = calculateDeterministicAtsBreakdown({
      keywords: natixisKeywords,
      masterProfile: profile,
    });

    // 100% deterministic across runs
    expect(firstRun).toEqual(secondRun);

    // Context tools never appear in missing lists
    expect(firstRun.contextMentions).toEqual([
      'Informatica IDMC',
      'Talend',
      'dbt',
      'Dataiku',
      'Alteryx',
    ]);
    expect(firstRun.requiredMissing).not.toContain('Alteryx');
    expect(firstRun.preferredMissing).not.toContain('Informatica IDMC');

    // AWS is NOT falsely equated with GCP
    expect(firstRun.preferredMissing).toEqual(['GCP', 'Agentic AI']);

    // PostgresSQL / MySQL / Supabase satisfy Relational Databases; Django (REST API) satisfies APIs
    expect(firstRun.requiredMatched).toEqual(['Python', 'SQL', 'Relational Databases']);
    expect(firstRun.requiredMissing).toEqual(['Data Cleaning', 'ETL/ELT', 'Data Visualization']);
    expect(firstRun.preferredMatched).toEqual([
      'Power BI',
      'Git',
      'APIs',
      'Generative AI',
      'LLMs',
    ]);

    // Formula: round(((3/6) * 0.75 + (5/7) * 0.25) * 100) = round((0.375 + 0.17857) * 100) = 55%
    expect(firstRun.score).toBe(55);
  });

  it('gives full preferred credit and partial required credit to learning-level skills', async () => {
    const profile = {
      ...createEmptyMasterProfile({ fullName: 'Nicolás Bazaes', email: 'nbazaes@bazaes.cl' }),
      skills: ['Python', 'SQL', 'PostgreSQL', 'Git', 'REST API', 'Power BI', 'Generative AI', 'LLMs'],
    };

    const withLearning = calculateDeterministicAtsBreakdown({
      keywords: natixisKeywords,
      masterProfile: profile,
      claims: [
        { skill: 'GCP', level: 'learning' },
        { skill: 'ETL/ELT', level: 'learning' },
      ],
    });

    expect(withLearning.preferredMatched).toContain('GCP');
    expect(withLearning.requiredMatched).toContain('ETL/ELT');
    expect(withLearning.score).toBeGreaterThan(55);

    const h1 = await computeJobHash('Senior Engineer  \n  Remote');
    const h2 = await computeJobHash('senior engineer remote');
    expect(h1).toBe(h2);
  });

  it('detects profile evidence bridges such as Codex/Antigravity/OpenCode -> Agentic AI', () => {
    const profile = {
      ...createEmptyMasterProfile({ fullName: 'Nicolás Bazaes', email: 'nbazaes@bazaes.cl' }),
      skills: [
        'Python',
        'SQL',
        'PostgresSQL',
        'Supabase',
        'AWS',
        'Codex',
        'Antigravity',
        'OpenCode',
        'Power BI',
      ],
    };

    const breakdown = calculateDeterministicAtsBreakdown({
      keywords: natixisKeywords,
      masterProfile: profile,
    });

    const bridges = detectSkillBridges({
      breakdown,
      masterProfile: profile,
    });

    const agenticBridge = bridges.find((b) => b.missingTerm === 'Agentic AI');
    expect(agenticBridge).toBeDefined();
    expect(agenticBridge?.profileEvidence).toEqual(['Codex', 'Antigravity', 'OpenCode']);

    const gcpBridge = bridges.find((b) => b.missingTerm === 'GCP');
    expect(gcpBridge).toBeDefined();
    expect(gcpBridge?.profileEvidence).toContain('AWS');
  });
});
