import { describe, expect, it } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { parseUploadedCvBytes } from '../src/lib/cv-parser';
import { generateAtsDocx } from '../src/lib/exporters/docx-generator';
import type { TailoredCV } from '../src/types/cv';

describe('cv-parser', () => {
  it('extracts text and Spanish accents from DOCX archives', () => {
    const docxXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
      <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
        <w:body>
          <w:p><w:r><w:t>Nicolás Bazaes — Ingeniero de Software</w:t></w:r></w:p>
          <w:p><w:r><w:t>Diseño e implementación de APIs en producción &amp; sistemas distribuidos.</w:t></w:r></w:p>
        </w:body>
      </w:document>`;

    const docxBytes = zipSync({
      'word/document.xml': strToU8(docxXml),
    });

    const parsed = parseUploadedCvBytes(docxBytes, 'curriculum.docx');
    expect(parsed.kind).toBe('text');
    if (parsed.kind === 'text') {
      expect(parsed.text).toContain('Nicolás Bazaes');
      expect(parsed.text).toContain('APIs en producción & sistemas distribuidos.');
    }
  });

  it('round-trips generated DOCX files back into extracted text', () => {
    const sample: TailoredCV = {
      language: 'es',
      targetJobTitle: 'Desarrollador Fullstack',
      targetCompany: 'Andes Cloud',
      atsMatchScore: 88,
      matchedKeywords: ['TypeScript', 'Astro', 'PostgreSQL'],
      missingKeywords: [],
      tailoringNotes: '',
      headings: {
        summary: 'Resumen profesional',
        experience: 'Experiencia laboral',
        education: 'Educación',
        skills: 'Habilidades',
        projects: 'Proyectos',
        certifications: 'Certificaciones',
        languages: 'Idiomas',
      },
      contact: {
        fullName: 'Camila Muñoz',
        headline: 'Desarrolladora Fullstack Senior',
        email: 'camila@example.com',
        phone: '+56 9 5555 1234',
        location: 'Santiago, Chile',
        linkedinUrl: 'linkedin.com/in/camilamunoz',
        portfolioUrl: '',
      },
      summary: 'Especialista en aplicaciones web rápidas con Astro y PostgreSQL.',
      experience: [
        {
          id: 'exp-1',
          company: 'Sur Digital',
          role: 'Ingeniera de Software',
          location: 'Santiago',
          startDate: '2023',
          endDate: '2026',
          current: true,
          highlights: ['Redujo la latencia de respuesta en un 42% en Cloudflare Workers.'],
        },
      ],
      education: [],
      skills: ['TypeScript', 'Astro', 'PostgreSQL', 'Cloudflare R2'],
      certifications: [],
      projects: [],
      languages: [{ language: 'Español', proficiency: 'Nativo' }],
    };

    const docxBytes = generateAtsDocx(sample);
    const parsed = parseUploadedCvBytes(docxBytes, 'camila.docx');
    expect(parsed.kind).toBe('text');
    if (parsed.kind === 'text') {
      expect(parsed.text).toContain('Camila Muñoz');
      expect(parsed.text).toContain('Redujo la latencia de respuesta en un 42%');
      expect(parsed.text).toContain('Cloudflare R2');
    }
  });

  it('continues extracting text from uploaded ODT resumes', () => {
    const odtXml = `<?xml version="1.0" encoding="UTF-8"?>
      <office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0">
        <office:body><office:text><text:p>Sofía Herrera — Arquitecta de Datos</text:p></office:text></office:body>
      </office:document-content>`;
    const odtBytes = zipSync({ 'content.xml': strToU8(odtXml) });
    const parsed = parseUploadedCvBytes(odtBytes, 'previo.odt');
    expect(parsed.kind).toBe('text');
    if (parsed.kind === 'text') {
      expect(parsed.text).toContain('Sofía Herrera');
    }
  });

  it('encodes PDF uploads as base64 inlineData payload', () => {
    const fakePdf = strToU8('%PDF-1.7 fake content');
    const parsed = parseUploadedCvBytes(fakePdf, 'resume.pdf', 'application/pdf');
    expect(parsed.kind).toBe('pdf');
    if (parsed.kind === 'pdf') {
      expect(parsed.mimeType).toBe('application/pdf');
      expect(atob(parsed.base64)).toContain('%PDF-1.7');
    }
  });
});
