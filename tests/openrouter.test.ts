import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_OPENROUTER_FALLBACK_MODELS,
  OPENROUTER_API_URL,
  analyzeJobPosting,
  buildOpenRouterModelList,
  extractAndMergeProfile,
  generateTailoredCV,
} from '../src/lib/openrouter';
import { classifyApiError } from '../src/lib/ai-errors';
import { buildAtsOptimizerSystemInstruction } from '../src/lib/skills/resume-ats-optimizer';
import { createEmptyMasterProfile, type MasterProfile } from '../src/types/cv';

describe('OpenRouter integration', () => {
  const originalApiKey = process.env.OPENROUTER_API_KEY;
  const originalModel = process.env.OPENROUTER_MODEL;
  const originalFallbacks = process.env.OPENROUTER_FALLBACK_MODELS;

  beforeEach(() => {
    process.env.OPENROUTER_API_KEY = 'sk-or-v1-test-key';
    delete process.env.OPENROUTER_MODEL;
    delete process.env.OPENROUTER_FALLBACK_MODELS;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalApiKey === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = originalApiKey;
    }
    if (originalModel === undefined) {
      delete process.env.OPENROUTER_MODEL;
    } else {
      process.env.OPENROUTER_MODEL = originalModel;
    }
    if (originalFallbacks === undefined) {
      delete process.env.OPENROUTER_FALLBACK_MODELS;
    } else {
      process.env.OPENROUTER_FALLBACK_MODELS = originalFallbacks;
    }
  });

  it('builds the default fallback model list and supports custom primary model via env', () => {
    expect(buildOpenRouterModelList()).toEqual([
      'openai/gpt-6-luna',
      'google/gemini-2.5-flash-lite',
      'deepseek/deepseek-flash',
    ]);
    expect(buildOpenRouterModelList('openai/gpt-6-luna')).toEqual([
      ...DEFAULT_OPENROUTER_FALLBACK_MODELS,
    ]);
    expect(buildOpenRouterModelList('anthropic/claude-sonnet-4')).toEqual([
      'anthropic/claude-sonnet-4',
      'openai/gpt-6-luna',
      'google/gemini-2.5-flash-lite',
      'deepseek/deepseek-flash',
    ]);
    expect(
      buildOpenRouterModelList(
        'anthropic/claude-sonnet-4',
        ' google/gemini-2.5-flash-lite , anthropic/claude-sonnet-4 , deepseek/deepseek-chat '
      )
    ).toEqual([
      'anthropic/claude-sonnet-4',
      'google/gemini-2.5-flash-lite',
      'deepseek/deepseek-chat',
    ]);
  });

  it('parses a job posting using OpenRouter models fallback, strict json_schema, and provider.require_parameters', async () => {
    const mockJobAnalysis = {
      language: 'es',
      targetJobTitle: 'Ingeniero Full-Stack Senior',
      targetCompany: 'Cordillera Tech',
      keywords: [
        { term: 'TypeScript', tier: 'required', aliases: ['TS'] },
        { term: 'PostgreSQL', tier: 'required', aliases: ['Postgres', 'SQL'] },
        { term: 'Cloudflare Workers', tier: 'preferred', aliases: ['Workers'] },
      ],
      constraints: {
        location: 'Santiago, Chile',
        workMode: 'hybrid',
        requiredCvLanguage: 'es',
        workAuthorization: '',
        educationOrExperience: '4+ años de experiencia',
        isExpired: false,
      },
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(mockJobAnalysis) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const snapshot = await analyzeJobPosting({
      jobTitle: 'Ingeniero Full-Stack Senior',
      companyName: 'Cordillera Tech',
      jobDescription:
        'Buscamos Ingeniero Full-Stack Senior en Santiago (modalidad híbrida) con 4+ años de experiencia en TypeScript y PostgreSQL. Deseable Cloudflare Workers.',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe(OPENROUTER_API_URL);
    expect(init?.method).toBe('POST');

    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer sk-or-v1-test-key');

    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe('openai/gpt-6-luna');
    expect(body.models).toEqual([
      'openai/gpt-6-luna',
      'google/gemini-2.5-flash-lite',
      'deepseek/deepseek-flash',
    ]);
    expect(body.provider).toEqual({ require_parameters: true });
    expect(body.response_format?.type).toBe('json_schema');
    expect(body.response_format?.json_schema?.name).toBe('job_analysis');
    expect(body.response_format?.json_schema?.strict).toBe(true);
    expect(body.temperature).toBeUndefined();
    expect(body.messages[0].content).toContain('EXCLUDE GENERIC / UMBRELLA / SOFT TERMS');
    expect(body.messages[0].content).toContain('Programming Fundamentals');
    expect(body.messages[0].content).toContain('Bases de programación');
    expect(body.messages[0].content).toContain('NEVER translate a Spanish job requirement into English');

    expect(snapshot.targetJobTitle).toBe('Ingeniero Full-Stack Senior');
    expect(snapshot.targetCompany).toBe('Cordillera Tech');
    expect(snapshot.constraints.workMode).toBe('hybrid');
    expect(snapshot.keywords.map((k) => k.term)).toEqual([
      'TypeScript',
      'PostgreSQL',
      'Cloudflare Workers',
    ]);
  });

  it('generates a tailored CV end-to-end (job analysis + CV tailoring) via OpenRouter', async () => {
    const masterProfile: MasterProfile = {
      ...createEmptyMasterProfile({
        fullName: 'Camila Rojas',
        email: 'camila@example.com',
      }),
      contact: {
        fullName: 'Camila Rojas',
        headline: 'Senior Software Engineer',
        email: 'camila@example.com',
        phone: '+56 9 1234 5678',
        location: 'Santiago, Chile',
        linkedinUrl: 'linkedin.com/in/camilarojas',
        portfolioUrl: 'github.com/camilarojas',
      },
      summary: 'Ingeniera de software con 6 años diseñando APIs en TypeScript y PostgreSQL.',
      skills: ['TypeScript', 'PostgreSQL', 'Node.js', 'React'],
      experience: [
        {
          id: 'exp-1',
          company: 'Andes Cloud',
          role: 'Senior Software Engineer',
          location: 'Santiago, Chile',
          startDate: '01/2022',
          endDate: '',
          current: true,
          highlights: [
            'Diseñé servicios en TypeScript y PostgreSQL reduciendo latencia p99 en 45%.',
          ],
        },
      ],
    };

    const mockJobAnalysis = {
      language: 'es',
      targetJobTitle: 'Backend Engineer',
      targetCompany: 'Pacífico Labs',
      keywords: [
        { term: 'TypeScript', tier: 'required', aliases: ['TS'] },
        { term: 'PostgreSQL', tier: 'required', aliases: ['Postgres'] },
        { term: 'Kubernetes', tier: 'preferred', aliases: ['K8s'] },
      ],
      constraints: {
        location: 'Remoto, Chile',
        workMode: 'remote',
        requiredCvLanguage: '',
        workAuthorization: '',
        educationOrExperience: '',
        isExpired: false,
      },
    };

    const mockTailoredCv = {
      language: 'es',
      onePage: true,
      targetJobTitle: 'Backend Engineer',
      targetCompany: 'Pacífico Labs',
      atsMatchScore: 90,
      matchedKeywords: ['TypeScript', 'PostgreSQL'],
      missingKeywords: ['Kubernetes'],
      tailoringNotes: 'Se priorizó experiencia real en TypeScript y PostgreSQL.',
      headings: {
        summary: 'Resumen Profesional',
        experience: 'Experiencia Laboral',
        education: 'Educación',
        skills: 'Habilidades',
        projects: 'Proyectos',
        certifications: 'Certificaciones',
        languages: 'Idiomas',
      },
      contact: masterProfile.contact,
      summary: 'Ingeniera Backend especializada en TypeScript y PostgreSQL.',
      experience: masterProfile.experience,
      education: [],
      skills: ['TypeScript', 'PostgreSQL', 'Node.js'],
      learningSkills: [],
      certifications: [],
      projects: [],
      languages: [],
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(mockJobAnalysis) } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(mockTailoredCv) } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const tailored = await generateTailoredCV(masterProfile, {
      jobTitle: 'Backend Engineer',
      companyName: 'Pacífico Labs',
      jobDescription:
        'Vacante remota en Chile para Backend Engineer con dominio de TypeScript y PostgreSQL. Deseable experiencia en Kubernetes.',
      onePage: true,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body));
    expect(secondBody.model).toBe('openai/gpt-6-luna');
    expect(secondBody.models).toEqual([
      'openai/gpt-6-luna',
      'google/gemini-2.5-flash-lite',
      'deepseek/deepseek-flash',
    ]);
    expect(secondBody.provider).toEqual({ require_parameters: true });
    expect(secondBody.temperature).toBeUndefined();
    expect(secondBody.response_format?.type).toBe('json_schema');
    expect(secondBody.response_format?.json_schema?.name).toBe('tailored_cv');
    expect(secondBody.response_format?.json_schema?.strict).toBe(true);
    expect(secondBody.messages[1].content).toContain('ACTIVE TAILORING MANDATE');

    const systemPrompt = buildAtsOptimizerSystemInstruction({ onePage: true });
    expect(systemPrompt).toContain('ACTIVE ROLE TAILORING RULES');
    expect(systemPrompt).toContain('Tailor `contact.headline`');

    expect(tailored.onePage).toBe(true);
    expect(tailored.targetJobTitle).toBe('Backend Engineer');
    expect(tailored.matchedKeywords).toContain('TypeScript');
    expect(tailored.matchedKeywords).toContain('PostgreSQL');
    expect(tailored.missingKeywords).toContain('Kubernetes');
    expect(tailored.atsMatchScore).toBeGreaterThan(0);
  });

  it('sends PDF documents using OpenRouter file content blocks and classifies HTTP errors properly', async () => {
    const emptyProfile = createEmptyMasterProfile({ fullName: 'Ana Pérez' });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(emptyProfile) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const profile = await extractAndMergeProfile({
      kind: 'pdf',
      filename: 'cv.pdf',
      mimeType: 'application/pdf',
      base64: 'JVBERi0xLjQ=',
    });

    expect(profile.contact.fullName).toBe('Ana Pérez');
    const body = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
    expect(body.messages[1].content[0]).toEqual({
      type: 'file',
      file: {
        filename: 'cv.pdf',
        file_data: 'data:application/pdf;base64,JVBERi0xLjQ=',
      },
    });
    expect(body.provider).toEqual({ require_parameters: true });

    // Error classification check for OpenRouter 429
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 429, message: 'Rate limit exceeded on upstream provider' },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(
      analyzeJobPosting({
        jobDescription: 'Unique job description to trigger rate limit test 998877',
      })
    ).rejects.toSatisfy((err: unknown) => {
      const classified = classifyApiError(err, 'es');
      return classified.code === 'AI_RATE_LIMITED' && classified.retryable === true;
    });
  });

  it('uses OPENROUTER_FAST_MODEL for job analysis when configured and emits generation stages in order', async () => {
    const originalFastModel = process.env.OPENROUTER_FAST_MODEL;
    process.env.OPENROUTER_FAST_MODEL = 'google/gemini-2.5-flash-lite';

    try {
      const masterProfile: MasterProfile = {
        ...createEmptyMasterProfile({
          fullName: 'Diego Soto',
          email: 'diego@example.com',
        }),
        skills: ['TypeScript', 'PostgreSQL'],
      };

      const mockJobAnalysis = {
        language: 'es',
        targetJobTitle: 'Backend Developer',
        targetCompany: 'Sur Labs',
        keywords: [{ term: 'TypeScript', tier: 'required', aliases: ['TS'] }],
        constraints: {
          location: 'Santiago',
          workMode: 'remote',
          requiredCvLanguage: '',
          workAuthorization: '',
          educationOrExperience: '',
          isExpired: false,
        },
      };

      const mockTailoredCv = {
        language: 'es',
        onePage: false,
        targetJobTitle: 'Backend Developer',
        targetCompany: 'Sur Labs',
        atsMatchScore: 100,
        matchedKeywords: ['TypeScript'],
        missingKeywords: [],
        tailoringNotes: 'Alineado a TypeScript.',
        headings: {
          summary: 'Resumen Profesional',
          experience: 'Experiencia Laboral',
          education: 'Educación',
          skills: 'Habilidades',
          projects: 'Proyectos',
          certifications: 'Certificaciones',
          languages: 'Idiomas',
        },
        contact: masterProfile.contact,
        summary: 'Desarrollador Backend con experiencia en TypeScript.',
        experience: [],
        education: [],
        skills: ['TypeScript'],
        learningSkills: [],
        certifications: [],
        projects: [],
        languages: [],
      };

      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [{ message: { content: JSON.stringify(mockJobAnalysis) } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              choices: [{ message: { content: JSON.stringify(mockTailoredCv) } }],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )
        );

      const stages: string[] = [];
      await generateTailoredCV(masterProfile, {
        jobTitle: 'Backend Developer',
        companyName: 'Sur Labs',
        jobDescription:
          'Buscamos Backend Developer remoto en Chile con experiencia comprobable en TypeScript.',
        onStage: (stage) => stages.push(stage),
      });

      expect(stages).toEqual(['analyzing', 'tailoring', 'grounding']);
      const firstBody = JSON.parse(String(fetchSpy.mock.calls[0][1]?.body));
      const secondBody = JSON.parse(String(fetchSpy.mock.calls[1][1]?.body));
      expect(firstBody.model).toBe('google/gemini-2.5-flash-lite');
      expect(secondBody.model).toBe('openai/gpt-6-luna');
    } finally {
      if (originalFastModel === undefined) {
        delete process.env.OPENROUTER_FAST_MODEL;
      } else {
        process.env.OPENROUTER_FAST_MODEL = originalFastModel;
      }
    }
  });
});
