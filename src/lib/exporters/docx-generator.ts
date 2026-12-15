import { zipSync, strToU8 } from 'fflate';
import {
  resolveCvTemplateAppearance,
  stripHexHash,
  type ResolvedCvTemplateAppearance,
} from '../cv-templates';
import type { TailoredCV } from '../../types/cv';
import { condenseCvForSinglePage } from './pdf-generator';

export const DOCX_MIMETYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function escapeXml(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildContentTypesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;
}

function buildRootRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;
}

function buildDocumentRelsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
</Relationships>`;
}

function buildCorePropsXml(cv: TailoredCV): string {
  const isEs = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const fallbackCandidate = isEs ? 'Candidato' : 'Candidate';
  const title = escapeXml(`${cv.contact.fullName || fallbackCandidate} - ${cv.targetJobTitle || 'CV'}`);
  const creator = escapeXml(cv.contact.fullName || 'Sastre laboral');
  const nowIso = new Date().toISOString();

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties
  xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${title}</dc:title>
  <dc:creator>${creator}</dc:creator>
  <cp:lastModifiedBy>Sastre laboral</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>
</cp:coreProperties>`;
}

function buildAppPropsXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Sastre laboral DOCX Exporter</Application>
  <AppVersion>1.0</AppVersion>
</Properties>`;
}

function buildNumberingXml(tpl: ResolvedCvTemplateAppearance): string {
  const bulletChar = tpl.bulletGlyph === '-' ? '-' : '&#x2022;';
  const font = tpl.docxBodyFont;
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:abstractNum w:abstractNumId="0">
    <w:multiLevelType w:val="singleLevel"/>
    <w:lvl w:ilvl="0">
      <w:start w:val="1"/>
      <w:numFmt w:val="bullet"/>
      <w:lvlText w:val="${bulletChar}"/>
      <w:lvlJc w:val="left"/>
      <w:pPr>
        <w:ind w:left="320" w:hanging="180"/>
      </w:pPr>
      <w:rPr>
        <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>
      </w:rPr>
    </w:lvl>
  </w:abstractNum>
  <w:num w:numId="1">
    <w:abstractNumId w:val="0"/>
  </w:num>
</w:numbering>`;
}

function buildStylesXml(
  langTag: string,
  onePage: boolean,
  tpl: ResolvedCvTemplateAppearance
): string {
  // OOXML font sizes are in half-points (20 = 10pt, 28 = 14pt)
  const nameSz = onePage ? '31' : '40';
  const headlineSz = onePage ? '20' : '23';
  const contactSz = onePage ? '18' : '19';
  const contactAfter = onePage ? '70' : '140';
  const headingSz = onePage ? '23' : '28'; // 14pt in standard mode per ATS checklist
  const headingBefore = onePage ? '100' : '190';
  const headingAfter = onePage ? '40' : '80';
  const roleSz = onePage ? '20' : '21';
  const roleBefore = onePage ? '60' : '100';
  const bodySz = onePage ? '19' : '20';
  const bodyAfter = onePage ? '40' : '80';
  const bodyLine = onePage ? '248' : '288';
  const bulletSz = onePage ? '19' : '20';
  const bulletAfter = onePage ? '20' : '40';
  const bulletLine = onePage ? '240' : '276';

  const bodyFont = tpl.docxBodyFont;
  const headingFont = tpl.docxHeadingFont;
  const ink = stripHexHash(tpl.inkHex);
  const muted = stripHexHash(tpl.mutedHex);
  const accent = stripHexHash(tpl.accentHex);
  const rule = stripHexHash(tpl.derivedRuleHex);

  const headerJc = tpl.headerAlign === 'center' ? '\n      <w:jc w:val="center"/>' : '';
  const nameBorder = tpl.topAccentBar
    ? `\n      <w:pBdr><w:top w:val="single" w:sz="18" w:space="6" w:color="${accent}"/></w:pBdr>`
    : '';
  const nameColor = tpl.id === 'executive' ? accent : ink;
  const headlineColor = tpl.id === 'modern' ? accent : muted;
  const headlineEmphasis = tpl.id === 'harvard' ? '<w:i/>' : '<w:b/>';
  const contactBorder =
    tpl.headerBottomRule === 'accent'
      ? `\n      <w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="${accent}"/></w:pBdr>`
      : tpl.headerBottomRule === 'solid'
        ? `\n      <w:pBdr><w:bottom w:val="single" w:sz="8" w:space="4" w:color="${ink}"/></w:pBdr>`
        : '';

  const headingColor = tpl.supportsAccentColor ? accent : ink;
  const headingCaps = tpl.headingCase === 'uppercase' ? '\n      <w:caps/>' : '';
  const headingBorder =
    tpl.headingRuleStyle === 'top'
      ? `\n      <w:pBdr><w:top w:val="single" w:sz="4" w:space="5" w:color="${rule}"/></w:pBdr>`
      : tpl.headingRuleStyle === 'bottom'
        ? `\n      <w:pBdr><w:bottom w:val="single" w:sz="${tpl.id === 'harvard' ? '8' : '6'}" w:space="3" w:color="${rule}"/></w:pBdr>`
        : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${bodyFont}" w:hAnsi="${bodyFont}" w:eastAsia="${bodyFont}" w:cs="${bodyFont}"/>
        <w:sz w:val="${bodySz}"/>
        <w:szCs w:val="${bodySz}"/>
        <w:color w:val="${ink}"/>
        <w:lang w:val="${escapeXml(langTag)}"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="${bodyAfter}" w:line="${bodyLine}" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>

  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVName">
    <w:name w:val="CV Name"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>${headerJc}${nameBorder}
      <w:spacing w:before="0" w:after="30" w:line="250" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${headingFont}" w:hAnsi="${headingFont}" w:eastAsia="${headingFont}" w:cs="${headingFont}"/>
      <w:b/>
      <w:sz w:val="${nameSz}"/>
      <w:szCs w:val="${nameSz}"/>
      <w:color w:val="${nameColor}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVHeadline">
    <w:name w:val="CV Headline"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>${headerJc}
      <w:spacing w:before="0" w:after="36" w:line="250" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      ${headlineEmphasis}
      <w:sz w:val="${headlineSz}"/>
      <w:szCs w:val="${headlineSz}"/>
      <w:color w:val="${headlineColor}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVContact">
    <w:name w:val="CV Contact"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>${headerJc}${contactBorder}
      <w:spacing w:before="0" w:after="${contactAfter}" w:line="248" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      <w:sz w:val="${contactSz}"/>
      <w:szCs w:val="${contactSz}"/>
      <w:color w:val="${muted}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVSectionHeading">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr>
      <w:keepNext/>${headingBorder}
      <w:spacing w:before="${headingBefore}" w:after="${headingAfter}" w:line="250" w:lineRule="auto"/>
      <w:outlineLvl w:val="1"/>
    </w:pPr>
    <w:rPr>
      <w:rFonts w:ascii="${headingFont}" w:hAnsi="${headingFont}" w:eastAsia="${headingFont}" w:cs="${headingFont}"/>
      <w:b/>${headingCaps}
      <w:sz w:val="${headingSz}"/>
      <w:szCs w:val="${headingSz}"/>
      <w:color w:val="${headingColor}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVRoleTitle">
    <w:name w:val="CV Role Title"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="${roleBefore}" w:after="16" w:line="250" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      <w:b/>
      <w:sz w:val="${roleSz}"/>
      <w:szCs w:val="${roleSz}"/>
      <w:color w:val="${ink}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVMeta">
    <w:name w:val="CV Meta"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:keepNext/>
      <w:spacing w:before="0" w:after="40" w:line="244" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      <w:i/>
      <w:sz w:val="${contactSz}"/>
      <w:szCs w:val="${contactSz}"/>
      <w:color w:val="${muted}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVBody">
    <w:name w:val="CV Body"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:spacing w:before="0" w:after="${bodyAfter}" w:line="${bodyLine}" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      <w:sz w:val="${bodySz}"/>
      <w:szCs w:val="${bodySz}"/>
      <w:color w:val="${ink}"/>
    </w:rPr>
  </w:style>

  <w:style w:type="paragraph" w:styleId="CVBullet">
    <w:name w:val="CV Bullet"/>
    <w:basedOn w:val="Normal"/>
    <w:pPr>
      <w:numPr>
        <w:ilvl w:val="0"/>
        <w:numId w:val="1"/>
      </w:numPr>
      <w:spacing w:before="0" w:after="${bulletAfter}" w:line="${bulletLine}" w:lineRule="auto"/>
    </w:pPr>
    <w:rPr>
      <w:sz w:val="${bulletSz}"/>
      <w:szCs w:val="${bulletSz}"/>
      <w:color w:val="${ink}"/>
    </w:rPr>
  </w:style>
</w:styles>`;
}

function paragraphXml(styleId: string, text: string): string {
  const safe = escapeXml(text.trim());
  if (!safe) return '';
  return `    <w:p><w:pPr><w:pStyle w:val="${styleId}"/></w:pPr><w:r><w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
}

function renderBulletsXml(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => item.replace(/^\s*[•\-*]\s*/, '').trim())
    .filter(Boolean)
    .map((item) => paragraphXml('CVBullet', item));
}

function buildDocumentXml(rawCv: TailoredCV, tpl: ResolvedCvTemplateAppearance): string {
  const onePage = Boolean(rawCv.onePage);
  const totalBullets = (rawCv.experience || []).reduce(
    (sum, exp) => sum + (exp.highlights?.filter(Boolean).length || 0),
    0
  );
  const cv =
    onePage && ((rawCv.experience?.length || 0) > 4 || totalBullets > 11)
      ? condenseCvForSinglePage(rawCv, totalBullets > 14 ? 2 : 1)
      : rawCv;

  const isEs = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const fallbackCandidate = isEs ? 'Candidato' : 'Candidate';
  const presentLabel = isEs ? 'Actualidad' : 'Present';
  const degreeSep = isEs ? ' en ' : ' in ';

  const blocks: string[] = [];

  // Contact information in document body (never in Word header/footer per ATS rules)
  blocks.push(paragraphXml('CVName', cv.contact.fullName || fallbackCandidate));

  const headline = cv.contact.headline || cv.targetJobTitle;
  if (headline) {
    blocks.push(paragraphXml('CVHeadline', headline));
  }

  const contactParts = [
    cv.contact.location,
    cv.contact.email,
    cv.contact.phone,
    cv.contact.linkedinUrl,
    cv.contact.portfolioUrl,
  ].filter((part) => Boolean(part && part.trim()));

  if (contactParts.length > 0) {
    blocks.push(paragraphXml('CVContact', contactParts.join(tpl.contactSeparator)));
  }

  if (cv.summary?.trim()) {
    blocks.push(
      paragraphXml(
        'CVSectionHeading',
        cv.headings?.summary || (isEs ? 'Resumen Profesional' : 'Professional Summary')
      ),
      paragraphXml('CVBody', cv.summary)
    );
  }

  if (Array.isArray(cv.experience) && cv.experience.length > 0) {
    blocks.push(
      paragraphXml(
        'CVSectionHeading',
        cv.headings?.experience || (isEs ? 'Experiencia Profesional' : 'Work Experience')
      )
    );
    for (const exp of cv.experience) {
      const roleCompany = [exp.role, exp.company].filter(Boolean).join(' - ');
      const dateRange = [exp.startDate, exp.current ? presentLabel : exp.endDate]
        .filter(Boolean)
        .join(' - ');
      const metaLine = [dateRange, exp.location].filter(Boolean).join(' | ');

      if (onePage && metaLine) {
        blocks.push(paragraphXml('CVRoleTitle', [roleCompany, metaLine].filter(Boolean).join('  |  ')));
      } else {
        blocks.push(paragraphXml('CVRoleTitle', roleCompany));
        if (metaLine) {
          blocks.push(paragraphXml('CVMeta', metaLine));
        }
      }
      blocks.push(...renderBulletsXml(exp.highlights));
    }
  }

  if (Array.isArray(cv.projects) && cv.projects.length > 0) {
    blocks.push(
      paragraphXml(
        'CVSectionHeading',
        cv.headings?.projects || (isEs ? 'Proyectos' : 'Projects')
      )
    );
    for (const prj of cv.projects) {
      const titleLine = [prj.name, prj.role, prj.url].filter(Boolean).join(' | ');
      blocks.push(paragraphXml('CVRoleTitle', titleLine));
      blocks.push(...renderBulletsXml(prj.highlights));
    }
  }

  if (Array.isArray(cv.education) && cv.education.length > 0) {
    blocks.push(
      paragraphXml(
        'CVSectionHeading',
        cv.headings?.education || (isEs ? 'Educación' : 'Education')
      )
    );
    for (const edu of cv.education) {
      const degreeLine = [edu.degree, edu.field].filter(Boolean).join(degreeSep);
      const instLine = [degreeLine || edu.institution, degreeLine ? edu.institution : '']
        .filter(Boolean)
        .join(' - ');

      const eduMeta = [[edu.startDate, edu.endDate].filter(Boolean).join(' - '), edu.location]
        .filter(Boolean)
        .join(' | ');

      if (onePage && eduMeta) {
        blocks.push(paragraphXml('CVRoleTitle', [instLine, eduMeta].filter(Boolean).join('  |  ')));
      } else {
        blocks.push(paragraphXml('CVRoleTitle', instLine));
        if (eduMeta) {
          blocks.push(paragraphXml('CVMeta', eduMeta));
        }
      }
      if (edu.details?.trim()) {
        blocks.push(paragraphXml('CVBody', edu.details));
      }
    }
  }

  if (Array.isArray(cv.skills) && cv.skills.length > 0) {
    blocks.push(
      paragraphXml('CVSectionHeading', cv.headings?.skills || (isEs ? 'Habilidades' : 'Skills')),
      paragraphXml('CVBody', cv.skills.join(', '))
    );
  }

  if (Array.isArray(cv.certifications) && cv.certifications.length > 0) {
    blocks.push(
      paragraphXml(
        'CVSectionHeading',
        cv.headings?.certifications || (isEs ? 'Certificaciones' : 'Certifications')
      )
    );
    if (onePage && cv.certifications.length > 1) {
      blocks.push(paragraphXml('CVBody', cv.certifications.join('  |  ')));
    } else {
      blocks.push(...renderBulletsXml(cv.certifications));
    }
  }

  if (Array.isArray(cv.languages) && cv.languages.length > 0) {
    const langLine = cv.languages
      .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
      .join('  |  ');
    blocks.push(
      paragraphXml('CVSectionHeading', cv.headings?.languages || (isEs ? 'Idiomas' : 'Languages')),
      paragraphXml('CVBody', langLine)
    );
  }

  const marginTopBottom = onePage ? '640' : '964';
  const marginLeftRight = onePage ? '720' : '964';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
${blocks.filter(Boolean).join('\n')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="${marginTopBottom}" w:right="${marginLeftRight}" w:bottom="${marginTopBottom}" w:left="${marginLeftRight}" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

export function generateAtsDocx(cv: TailoredCV): Uint8Array {
  const isEs = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const langTag = isEs ? 'es-ES' : 'en-US';
  const onePage = Boolean(cv.onePage);
  const tpl = resolveCvTemplateAppearance(cv.template, cv.accentColor);

  return zipSync({
    '[Content_Types].xml': [strToU8(buildContentTypesXml()), { level: 6 }],
    '_rels/.rels': [strToU8(buildRootRelsXml()), { level: 6 }],
    'docProps/core.xml': [strToU8(buildCorePropsXml(cv)), { level: 6 }],
    'docProps/app.xml': [strToU8(buildAppPropsXml()), { level: 6 }],
    'word/_rels/document.xml.rels': [strToU8(buildDocumentRelsXml()), { level: 6 }],
    'word/styles.xml': [strToU8(buildStylesXml(langTag, onePage, tpl)), { level: 6 }],
    'word/numbering.xml': [strToU8(buildNumberingXml(tpl)), { level: 6 }],
    'word/document.xml': [strToU8(buildDocumentXml(cv, tpl)), { level: 6 }],
  });
}
