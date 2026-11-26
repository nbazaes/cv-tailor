import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib';
import type { TailoredCV } from '../../types/cv';

const PAGE_WIDTH = 595.28; // A4 width in points
const PAGE_HEIGHT = 841.89; // A4 height in points

const COLOR_INK = rgb(0.11, 0.11, 0.1);
const COLOR_MUTED = rgb(0.36, 0.35, 0.33);
const COLOR_RULE = rgb(0.78, 0.77, 0.74);

const CHAR_REPLACEMENTS: Record<string, string> = {
  '\u2192': '->',
  '\u2190': '<-',
  '\u21d2': '=>',
  '\u2013': '-',
  '\u2014': '-',
  '\u2212': '-',
  '\u00a0': ' ',
  '\u202f': ' ',
  '\u2009': ' ',
  '\u200b': '',
  '\u25cf': '-',
  '\u25aa': '-',
  '\u2713': '[x]',
  '\u2714': '[x]',
};

interface PdfLayoutPreset {
  marginX: number;
  marginTop: number;
  marginBottom: number;
  nameSize: number;
  nameLineHeight: number;
  headlineSize: number;
  headlineLineHeight: number;
  contactSize: number;
  contactLineHeight: number;
  contactSpaceAfter: number;
  sectionHeadingSize: number;
  sectionGapBefore: number;
  sectionGapAfter: number;
  roleSize: number;
  roleLineHeight: number;
  metaSize: number;
  metaLineHeight: number;
  inlineRoleMeta: boolean;
  bodySize: number;
  bodyLineHeight: number;
  bulletSize: number;
  bulletLineHeight: number;
  bulletGapAfter: number;
  itemGapAfter: number;
  allowMultiPage: boolean;
}

const STANDARD_PRESET: PdfLayoutPreset = {
  marginX: 48,
  marginTop: 48,
  marginBottom: 48,
  nameSize: 20,
  nameLineHeight: 24,
  headlineSize: 11.5,
  headlineLineHeight: 15,
  contactSize: 9.5,
  contactLineHeight: 13,
  contactSpaceAfter: 6,
  sectionHeadingSize: 14, // ATS Checklist: 14-16pt for section headers
  sectionGapBefore: 8,
  sectionGapAfter: 8,
  roleSize: 10.5,
  roleLineHeight: 14,
  metaSize: 9.5,
  metaLineHeight: 12.5,
  inlineRoleMeta: false,
  bodySize: 10, // ATS Checklist: 10-12pt for body
  bodyLineHeight: 14,
  bulletSize: 10,
  bulletLineHeight: 13.8,
  bulletGapAfter: 2,
  itemGapAfter: 5,
  allowMultiPage: true,
};

const ONE_PAGE_PRESETS: PdfLayoutPreset[] = [
  {
    marginX: 40,
    marginTop: 36,
    marginBottom: 36,
    nameSize: 17,
    nameLineHeight: 20,
    headlineSize: 10.5,
    headlineLineHeight: 13.5,
    contactSize: 9,
    contactLineHeight: 12,
    contactSpaceAfter: 4,
    sectionHeadingSize: 12.5,
    sectionGapBefore: 6,
    sectionGapAfter: 5,
    roleSize: 10,
    roleLineHeight: 13,
    metaSize: 9,
    metaLineHeight: 11.5,
    inlineRoleMeta: true,
    bodySize: 10,
    bodyLineHeight: 13.2,
    bulletSize: 9.75,
    bulletLineHeight: 12.8,
    bulletGapAfter: 1.5,
    itemGapAfter: 3.5,
    allowMultiPage: true,
  },
  {
    marginX: 34,
    marginTop: 30,
    marginBottom: 30,
    nameSize: 15.5,
    nameLineHeight: 18.5,
    headlineSize: 10,
    headlineLineHeight: 12.5,
    contactSize: 8.75,
    contactLineHeight: 11.5,
    contactSpaceAfter: 3,
    sectionHeadingSize: 11.5,
    sectionGapBefore: 5,
    sectionGapAfter: 4,
    roleSize: 9.75,
    roleLineHeight: 12.4,
    metaSize: 8.75,
    metaLineHeight: 11,
    inlineRoleMeta: true,
    bodySize: 9.5,
    bodyLineHeight: 12.4,
    bulletSize: 9.25,
    bulletLineHeight: 12,
    bulletGapAfter: 1,
    itemGapAfter: 2.5,
    allowMultiPage: true,
  },
  {
    marginX: 28,
    marginTop: 24,
    marginBottom: 24,
    nameSize: 14.5,
    nameLineHeight: 17,
    headlineSize: 9.5,
    headlineLineHeight: 12,
    contactSize: 8.5,
    contactLineHeight: 11,
    contactSpaceAfter: 2,
    sectionHeadingSize: 10.5,
    sectionGapBefore: 4,
    sectionGapAfter: 3.5,
    roleSize: 9.25,
    roleLineHeight: 11.6,
    metaSize: 8.5,
    metaLineHeight: 10.5,
    inlineRoleMeta: true,
    bodySize: 9,
    bodyLineHeight: 11.5,
    bulletSize: 9,
    bulletLineHeight: 11.3,
    bulletGapAfter: 0.75,
    itemGapAfter: 2,
    allowMultiPage: true,
  },
];

export function condenseCvForSinglePage(cv: TailoredCV, level: 1 | 2 | 3): TailoredCV {
  const maxRoles = level === 1 ? 4 : level === 2 ? 3 : 3;
  const maxBulletsRecent = level === 1 ? 3 : 2;
  const maxBulletsOlder = level === 1 ? 2 : 1;
  const maxProjects = level === 1 ? 1 : 0;
  const maxSkills = level === 1 ? 16 : level === 2 ? 12 : 10;
  const maxCerts = level === 1 ? 3 : 2;

  const summarySentences = (cv.summary || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const maxSentences = level >= 2 ? 2 : 3;

  return {
    ...cv,
    summary: summarySentences.slice(0, maxSentences).join(' '),
    experience: (cv.experience || []).slice(0, maxRoles).map((exp, idx) => ({
      ...exp,
      highlights: (exp.highlights || [])
        .filter(Boolean)
        .slice(0, idx < 2 ? maxBulletsRecent : maxBulletsOlder),
    })),
    projects: (cv.projects || []).slice(0, maxProjects).map((prj) => ({
      ...prj,
      highlights: (prj.highlights || []).filter(Boolean).slice(0, 1),
    })),
    education: (cv.education || []).slice(0, 2).map((edu) => ({
      ...edu,
      details: level >= 2 ? '' : edu.details,
    })),
    skills: (cv.skills || []).filter(Boolean).slice(0, maxSkills),
    certifications: (cv.certifications || []).filter(Boolean).slice(0, maxCerts),
  };
}

export function toWinAnsiSafe(input: string, font: PDFFont): string {
  if (!input) return '';
  let normalized = input.normalize('NFC');
  for (const [from, to] of Object.entries(CHAR_REPLACEMENTS)) {
    normalized = normalized.split(from).join(to);
  }

  let out = '';
  for (const ch of normalized) {
    if (ch === '\n' || ch === '\r' || ch === '\t') {
      out += ' ';
      continue;
    }
    try {
      font.encodeText(ch);
      out += ch;
    } catch {
      const asciiFallback = ch.normalize('NFKD').replace(/[^\x20-\x7E]/g, '');
      out += asciiFallback;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function wrapLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = toWinAnsiSafe(text, font);
  if (!safe) return [];

  const words = safe.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const char of word) {
          const nextChunk = chunk + char;
          if (font.widthOfTextAtSize(nextChunk, fontSize) <= maxWidth) {
            chunk = nextChunk;
          } else {
            if (chunk) lines.push(chunk);
            chunk = char;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }

  if (current) lines.push(current);
  return lines;
}

async function renderPdfWithPreset(
  cv: TailoredCV,
  preset: PdfLayoutPreset
): Promise<{ doc: PDFDocument; overflowedSinglePage: boolean }> {
  const isEs = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const fallbackCandidate = isEs ? 'Candidato' : 'Candidate';
  const presentLabel = isEs ? 'Actualidad' : 'Present';
  const degreeSep = isEs ? ' en ' : ' in ';
  const contentWidth = PAGE_WIDTH - preset.marginX * 2;

  const doc = await PDFDocument.create();
  doc.setTitle(`${cv.contact.fullName || fallbackCandidate} - ${cv.targetJobTitle || 'CV'}`);
  doc.setAuthor(cv.contact.fullName || 'Sastre laboral');
  doc.setCreator('Sastre laboral ATS Generator');

  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await doc.embedFont(StandardFonts.HelveticaOblique);

  let page: PDFPage = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let cursorY = PAGE_HEIGHT - preset.marginTop;
  let overflowedSinglePage = false;

  const ensureSpace = (needed: number): boolean => {
    if (cursorY - needed < preset.marginBottom) {
      overflowedSinglePage = true;
      if (!preset.allowMultiPage) {
        return false;
      }
      page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      cursorY = PAGE_HEIGHT - preset.marginTop;
    }
    return true;
  };

  const drawParagraph = (
    text: string,
    opts: {
      font?: PDFFont;
      size?: number;
      lineHeight?: number;
      color?: ReturnType<typeof rgb>;
      indent?: number;
      spaceAfter?: number;
    } = {}
  ) => {
    const font = opts.font ?? fontRegular;
    const size = opts.size ?? preset.bodySize;
    const lineHeight = opts.lineHeight ?? preset.bodyLineHeight;
    const color = opts.color ?? COLOR_INK;
    const indent = opts.indent ?? 0;
    const lines = wrapLines(text, font, size, contentWidth - indent);

    for (const line of lines) {
      if (!ensureSpace(lineHeight)) return;
      page.drawText(line, {
        x: preset.marginX + indent,
        y: cursorY - size,
        size,
        font,
        color,
      });
      cursorY -= lineHeight;
    }
    if (opts.spaceAfter && lines.length > 0) {
      cursorY -= opts.spaceAfter;
    }
  };

  const drawBullet = (text: string) => {
    const cleaned = text.replace(/^\s*[•\-*]\s*/, '');
    const size = preset.bulletSize;
    const lineHeight = preset.bulletLineHeight;
    const bulletIndent = 12;
    const lines = wrapLines(cleaned, fontRegular, size, contentWidth - bulletIndent);
    if (lines.length === 0) return;

    const bulletGlyph = toWinAnsiSafe('\u2022', fontBold) || '-';
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      if (!line || !ensureSpace(lineHeight)) return;
      if (idx === 0) {
        page.drawText(bulletGlyph, {
          x: preset.marginX + 2,
          y: cursorY - size,
          size,
          font: fontBold,
          color: COLOR_INK,
        });
      }
      page.drawText(line, {
        x: preset.marginX + bulletIndent,
        y: cursorY - size,
        size,
        font: fontRegular,
        color: COLOR_INK,
      });
      cursorY -= lineHeight;
    }
    cursorY -= preset.bulletGapAfter;
  };

  const drawSectionHeading = (title: string): boolean => {
    if (!title) return false;
    cursorY -= preset.sectionGapBefore;
    const headingBlockHeight = preset.sectionHeadingSize + 14;
    if (!ensureSpace(headingBlockHeight)) return false;
    const safeTitle = toWinAnsiSafe(title.toUpperCase(), fontBold);
    page.drawText(safeTitle, {
      x: preset.marginX,
      y: cursorY - preset.sectionHeadingSize,
      size: preset.sectionHeadingSize,
      font: fontBold,
      color: COLOR_INK,
    });
    cursorY -= preset.sectionHeadingSize + 3.5;
    page.drawLine({
      start: { x: preset.marginX, y: cursorY },
      end: { x: PAGE_WIDTH - preset.marginX, y: cursorY },
      thickness: 0.75,
      color: COLOR_RULE,
    });
    cursorY -= preset.sectionGapAfter;
    return true;
  };

  // Contact block in document body (ATS rule: never place contact info in PDF header/footer)
  drawParagraph(cv.contact.fullName || fallbackCandidate, {
    font: fontBold,
    size: preset.nameSize,
    lineHeight: preset.nameLineHeight,
    spaceAfter: 2,
  });

  const headline = cv.contact.headline || cv.targetJobTitle;
  if (headline) {
    drawParagraph(headline, {
      font: fontBold,
      size: preset.headlineSize,
      lineHeight: preset.headlineLineHeight,
      color: COLOR_MUTED,
      spaceAfter: 3,
    });
  }

  const contactParts = [
    cv.contact.location,
    cv.contact.email,
    cv.contact.phone,
    cv.contact.linkedinUrl,
    cv.contact.portfolioUrl,
  ].filter((part) => Boolean(part && part.trim()));

  if (contactParts.length > 0) {
    drawParagraph(contactParts.join('  |  '), {
      font: fontRegular,
      size: preset.contactSize,
      lineHeight: preset.contactLineHeight,
      color: COLOR_MUTED,
      spaceAfter: preset.contactSpaceAfter,
    });
  }

  if (cv.summary?.trim()) {
    if (
      drawSectionHeading(
        cv.headings?.summary || (isEs ? 'Resumen Profesional' : 'Professional Summary')
      )
    ) {
      drawParagraph(cv.summary, {
        size: preset.bodySize,
        lineHeight: preset.bodyLineHeight,
        spaceAfter: 3,
      });
    }
  }

  if (Array.isArray(cv.experience) && cv.experience.length > 0) {
    if (
      drawSectionHeading(
        cv.headings?.experience || (isEs ? 'Experiencia Profesional' : 'Work Experience')
      )
    ) {
      for (const exp of cv.experience) {
        if (!ensureSpace(preset.roleLineHeight + preset.bulletLineHeight)) break;
        const roleCompany = [exp.role, exp.company].filter(Boolean).join(' - ');
        const dateRange = [exp.startDate, exp.current ? presentLabel : exp.endDate]
          .filter(Boolean)
          .join(' - ');
        const metaRight = [dateRange, exp.location].filter(Boolean).join(' | ');

        if (preset.inlineRoleMeta && metaRight) {
          drawParagraph([roleCompany, metaRight].filter(Boolean).join('  |  '), {
            font: fontBold,
            size: preset.roleSize,
            lineHeight: preset.roleLineHeight,
            spaceAfter: 1.5,
          });
        } else {
          drawParagraph(roleCompany, {
            font: fontBold,
            size: preset.roleSize,
            lineHeight: preset.roleLineHeight,
          });

          if (metaRight) {
            drawParagraph(metaRight, {
              font: fontItalic,
              size: preset.metaSize,
              lineHeight: preset.metaLineHeight,
              color: COLOR_MUTED,
              spaceAfter: 2.5,
            });
          }
        }

        for (const bullet of exp.highlights || []) {
          drawBullet(bullet);
        }
        cursorY -= preset.itemGapAfter;
      }
    }
  }

  if (Array.isArray(cv.projects) && cv.projects.length > 0) {
    if (
      drawSectionHeading(cv.headings?.projects || (isEs ? 'Proyectos' : 'Projects'))
    ) {
      for (const prj of cv.projects) {
        if (!ensureSpace(preset.roleLineHeight + preset.bulletLineHeight)) break;
        const titleLine = [prj.name, prj.role, prj.url].filter(Boolean).join(' | ');
        drawParagraph(titleLine, {
          font: fontBold,
          size: preset.roleSize,
          lineHeight: preset.roleLineHeight,
          spaceAfter: 1.5,
        });
        for (const bullet of prj.highlights || []) {
          drawBullet(bullet);
        }
        cursorY -= preset.itemGapAfter;
      }
    }
  }

  if (Array.isArray(cv.education) && cv.education.length > 0) {
    if (drawSectionHeading(cv.headings?.education || (isEs ? 'Educación' : 'Education'))) {
      for (const edu of cv.education) {
        if (!ensureSpace(preset.roleLineHeight)) break;
        const degreeLine = [edu.degree, edu.field].filter(Boolean).join(degreeSep);
        const instLine = [degreeLine || edu.institution, degreeLine ? edu.institution : '']
          .filter(Boolean)
          .join(' - ');
        const eduMeta = [[edu.startDate, edu.endDate].filter(Boolean).join(' - '), edu.location]
          .filter(Boolean)
          .join(' | ');

        if (preset.inlineRoleMeta && eduMeta) {
          drawParagraph([instLine, eduMeta].filter(Boolean).join('  |  '), {
            font: fontBold,
            size: preset.roleSize,
            lineHeight: preset.roleLineHeight,
          });
        } else {
          drawParagraph(instLine, {
            font: fontBold,
            size: preset.roleSize,
            lineHeight: preset.roleLineHeight,
          });
          if (eduMeta) {
            drawParagraph(eduMeta, {
              font: fontItalic,
              size: preset.metaSize,
              lineHeight: preset.metaLineHeight,
              color: COLOR_MUTED,
            });
          }
        }
        if (edu.details?.trim()) {
          drawParagraph(edu.details, {
            size: preset.bodySize - 0.25,
            lineHeight: preset.bodyLineHeight - 0.5,
            spaceAfter: 2,
          });
        }
        cursorY -= preset.itemGapAfter;
      }
    }
  }

  if (Array.isArray(cv.skills) && cv.skills.length > 0) {
    if (drawSectionHeading(cv.headings?.skills || (isEs ? 'Habilidades' : 'Skills'))) {
      drawParagraph(cv.skills.join(', '), {
        size: preset.bodySize,
        lineHeight: preset.bodyLineHeight,
        spaceAfter: 3,
      });
    }
  }

  if (Array.isArray(cv.certifications) && cv.certifications.length > 0) {
    if (
      drawSectionHeading(
        cv.headings?.certifications || (isEs ? 'Certificaciones' : 'Certifications')
      )
    ) {
      if (preset.inlineRoleMeta && cv.certifications.length > 1) {
        drawParagraph(cv.certifications.join('  |  '), {
          size: preset.bodySize,
          lineHeight: preset.bodyLineHeight,
          spaceAfter: 2,
        });
      } else {
        for (const cert of cv.certifications) {
          drawBullet(cert);
        }
      }
    }
  }

  if (Array.isArray(cv.languages) && cv.languages.length > 0) {
    if (drawSectionHeading(cv.headings?.languages || (isEs ? 'Idiomas' : 'Languages'))) {
      const langLine = cv.languages
        .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
        .join('  |  ');
      drawParagraph(langLine, {
        size: preset.bodySize,
        lineHeight: preset.bodyLineHeight,
      });
    }
  }

  return { doc, overflowedSinglePage };
}

export async function generateAtsPdf(cv: TailoredCV): Promise<Uint8Array> {
  if (!cv.onePage) {
    const { doc } = await renderPdfWithPreset(cv, STANDARD_PRESET);
    return doc.save();
  }

  // Try progressive ATS-safe single-page typography presets on full CV content first
  for (const preset of ONE_PAGE_PRESETS) {
    const { doc, overflowedSinglePage } = await renderPdfWithPreset(cv, preset);
    if (!overflowedSinglePage && doc.getPageCount() === 1) {
      return doc.save();
    }
  }

  // If manual edits or dense profiles still exceed 1 page, progressively condense items
  const compactPreset = ONE_PAGE_PRESETS[ONE_PAGE_PRESETS.length - 1];
  for (const level of [1, 2, 3] as const) {
    const condensed = condenseCvForSinglePage(cv, level);
    const { doc, overflowedSinglePage } = await renderPdfWithPreset(condensed, compactPreset);
    if (!overflowedSinglePage && doc.getPageCount() === 1) {
      return doc.save();
    }
  }

  // Hard 1-page clamp guarantee
  const { doc } = await renderPdfWithPreset(condenseCvForSinglePage(cv, 3), {
    ...compactPreset,
    allowMultiPage: false,
  });
  return doc.save();
}
