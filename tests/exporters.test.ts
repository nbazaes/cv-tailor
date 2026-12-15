import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { unzipSync, strFromU8 } from 'fflate';
import { generateAtsPdf } from '../src/lib/exporters/pdf-generator';
import { generateAtsDocx } from '../src/lib/exporters/docx-generator';
import {
  CV_TEMPLATE_IDS,
  isProCvTemplate,
  normalizeAccentHex,
  resolveCvTemplateAppearance,
} from '../src/lib/cv-templates';
import { buildCvDownloadFilename, sanitizeFilename } from '../src/lib/r2';
import type { TailoredCV } from '../src/types/cv';

function buildFixtureCv(): TailoredCV {
  return {
    language: 'en',
    targetJobTitle: 'Senior Fullstack Engineer',
    targetCompany: 'Northwind Systems',
    atsMatchScore: 92,
    matchedKeywords: ['TypeScript', 'React', 'Astro', 'Supabase', 'Cloudflare Workers'],
    missingKeywords: ['Rust'],
    tailoringNotes: 'Prioritized edge architecture and PostgreSQL scaling work.',
    headings: {
      summary: 'Professional Summary',
      experience: 'Work Experience',
      education: 'Education',
      skills: 'Technical Skills',
      projects: 'Projects',
      certifications: 'Certifications',
      languages: 'Languages',
    },
    contact: {
      fullName: 'Martín Álvarez',
      headline: 'Senior Fullstack Engineer',
      email: 'martin@example.com',
      phone: '+56 9 1111 2222',
      location: 'Valparaíso, Chile',
      linkedinUrl: 'https://linkedin.com/in/martinalvarez',
      portfolioUrl: 'https://martinalvarez.example.com',
    },
    summary:
      'Fullstack web engineer with 8 years building edge-rendered TypeScript applications, PostgreSQL data models, and automated document pipelines.',
    experience: Array.from({ length: 5 }, (_, i) => ({
      id: `exp-${i}`,
      company: `Company ${i + 1}`,
      role: 'Lead Fullstack Developer',
      location: 'Remote',
      startDate: '2021-01',
      endDate: '2026-06',
      current: i === 0,
      highlights: [
        'Architected multi-tenant document storage on Cloudflare R2 and PostgreSQL Row Level Security → zero cross-tenant leaks.',
        'Cut p95 SSR response times from 480ms to 65ms across Latin America and North America.',
        'Built structured LLM extraction workflows with strict JSON schema validation.',
      ],
    })),
    education: [
      {
        id: 'edu-1',
        institution: 'Universidad Técnica Federico Santa María',
        degree: 'B.Sc.',
        field: 'Computer Engineering',
        location: 'Valparaíso',
        startDate: '2014',
        endDate: '2019',
        details: 'Graduated with distinction.',
      },
    ],
    skills: ['TypeScript', 'Astro', 'React', 'PostgreSQL', 'Supabase', 'Cloudflare Workers', 'R2'],
    certifications: ['Cloudflare Accredited Developer'],
    projects: [
      {
        id: 'prj-1',
        name: 'DocStream',
        role: 'Creator',
        url: 'https://example.com/docstream',
        highlights: ['Open-source OOXML document builder for edge runtimes.'],
      },
    ],
    languages: [
      { language: 'Spanish', proficiency: 'Native' },
      { language: 'English', proficiency: 'C1 Professional' },
    ],
  };
}

describe('ATS PDF & DOCX exporters', () => {
  it('generates a valid multi-page PDF handling accents and special arrows safely', async () => {
    const cv = buildFixtureCv();
    const pdfBytes = await generateAtsPdf(cv);
    expect(pdfBytes.byteLength).toBeGreaterThan(1500);

    const header = new TextDecoder().decode(pdfBytes.subarray(0, 8));
    expect(header).toContain('%PDF-');

    const loaded = await PDFDocument.load(pdfBytes);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(loaded.getTitle()).toContain('Martín Álvarez');
  });

  it('generates an OOXML compliant DOCX archive with required relationships, styles, and numbering', () => {
    const cv = buildFixtureCv();
    const docxBytes = generateAtsDocx(cv);

    const rawHeader = new TextDecoder('ascii').decode(docxBytes.subarray(0, 4));
    expect(rawHeader).toBe('PK\x03\x04');

    const files = unzipSync(docxBytes);
    expect(strFromU8(files['[Content_Types].xml'])).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
    );
    expect(strFromU8(files['_rels/.rels'])).toContain('word/document.xml');
    expect(strFromU8(files['word/_rels/document.xml.rels'])).toContain('styles.xml');
    expect(strFromU8(files['word/_rels/document.xml.rels'])).toContain('numbering.xml');
    expect(strFromU8(files['word/styles.xml'])).toContain('CVSectionHeading');
    expect(strFromU8(files['word/numbering.xml'])).toContain('w:abstractNum');
    expect(strFromU8(files['word/document.xml'])).toContain('Martín Álvarez');
    expect(strFromU8(files['word/document.xml'])).toContain(
      'Universidad Técnica Federico Santa María'
    );
  });

  it('formats downloadable CV filenames as Nombre_Apellido_CV|Resume_Empresa without diacritics', () => {
    expect(
      buildCvDownloadFilename({
        fullName: 'Nicolás Bazaes Constant',
        companyName: 'Prosegur',
        language: 'es',
        format: 'pdf',
      })
    ).toBe('Nicolas_Bazaes_CV_Prosegur.pdf');

    expect(
      buildCvDownloadFilename({
        fullName: 'Nicolás Bazaes Constant',
        companyName: 'Mercado Libre',
        language: 'en',
        format: 'docx',
      })
    ).toBe('Nicolas_Bazaes_Resume_Mercado_Libre.docx');

    expect(
      buildCvDownloadFilename({
        fullName: 'María Peña',
        companyName: '',
        language: 'es',
        format: 'pdf',
      })
    ).toBe('Maria_Pena_CV.pdf');

    expect(
      buildCvDownloadFilename({
        fullName: '',
        companyName: 'Cordillera Tech',
        language: 'en',
        format: 'pdf',
      })
    ).toBe('Resume_Cordillera_Tech.pdf');

    expect(sanitizeFilename('Currículum_Nicolás.pdf')).toBe('Curriculum_Nicolas.pdf');
  });

  it('generates valid ATS PDF & DOCX across all 5 templates, enforces Pro gating and accent contrast guardrail', async () => {
    expect(isProCvTemplate('classic')).toBe(false);
    expect(isProCvTemplate('harvard')).toBe(true);
    expect(isProCvTemplate('executive')).toBe(true);
    expect(isProCvTemplate('modern')).toBe(true);
    expect(isProCvTemplate('minimal')).toBe(true);

    // Contrast guardrail darkens overly bright colors (e.g. #FFFF00) for print legibility
    const darkened = normalizeAccentHex('#FFFF00');
    expect(darkened).toBeDefined();
    expect(darkened).not.toBe('#FFFF00');

    // Valid dark accent passes through unchanged
    expect(normalizeAccentHex('#7A2033')).toBe('#7A2033');

    for (const template of CV_TEMPLATE_IDS) {
      const cv: TailoredCV = {
        ...buildFixtureCv(),
        onePage: true,
        template,
        accentColor: template === 'executive' ? '#7A2033' : template === 'modern' ? '#1E5631' : undefined,
      };

      const pdfBytes = await generateAtsPdf(cv);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      expect(pdfDoc.getPageCount()).toBe(1);

      const docxFiles = unzipSync(generateAtsDocx(cv));
      const stylesXml = strFromU8(docxFiles['word/styles.xml']);
      const numberingXml = strFromU8(docxFiles['word/numbering.xml']);

      if (template === 'harvard') {
        expect(stylesXml).toContain('<w:jc w:val="center"/>');
        expect(stylesXml).toContain('Georgia');
      } else if (template === 'executive') {
        expect(stylesXml).toContain('7A2033');
        expect(stylesXml).toContain('Georgia');
      } else if (template === 'modern') {
        expect(stylesXml).toContain('1E5631');
      } else if (template === 'minimal') {
        expect(numberingXml).toContain('w:val="-"');
        expect(stylesXml).not.toContain('<w:caps/>');
      }
    }

    const modernAppearance = resolveCvTemplateAppearance('modern', '#3730A3');
    expect(modernAppearance.accentHex).toBe('#3730A3');
  });
});
