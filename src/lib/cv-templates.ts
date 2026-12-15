export const CV_TEMPLATE_IDS = [
  'classic',
  'harvard',
  'executive',
  'modern',
  'minimal',
] as const;

export type CvTemplateId = (typeof CV_TEMPLATE_IDS)[number];

export interface CvAccentPreset {
  id: 'navy' | 'teal' | 'forest' | 'burgundy' | 'indigo' | 'slate';
  hex: string;
}

export const CV_ACCENT_PRESETS: readonly CvAccentPreset[] = [
  { id: 'navy', hex: '#1B365D' },
  { id: 'teal', hex: '#0F5C6E' },
  { id: 'forest', hex: '#1E5631' },
  { id: 'burgundy', hex: '#7A2033' },
  { id: 'indigo', hex: '#3730A3' },
  { id: 'slate', hex: '#334155' },
] as const;

export interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

export interface CvTemplateDefinition {
  id: CvTemplateId;
  proOnly: boolean;
  supportsAccentColor: boolean;
  defaultAccentHex?: string;
  headerAlign: 'left' | 'center';
  contactSeparator: string;
  headingCase: 'uppercase' | 'title';
  headingRuleStyle: 'bottom' | 'top' | 'none';
  topAccentBar: boolean;
  headerBottomRule: 'none' | 'solid' | 'accent';
  bulletGlyph: '•' | '-';
  pdfHeadingFont: 'helvetica' | 'times';
  pdfBodyFont: 'helvetica' | 'times';
  docxHeadingFont: 'Calibri' | 'Georgia';
  docxBodyFont: 'Calibri' | 'Georgia';
  inkHex: string;
  mutedHex: string;
  ruleHex: string;
}

export const CV_TEMPLATES: Record<CvTemplateId, CvTemplateDefinition> = {
  classic: {
    id: 'classic',
    proOnly: false,
    supportsAccentColor: false,
    headerAlign: 'left',
    contactSeparator: '  |  ',
    headingCase: 'uppercase',
    headingRuleStyle: 'bottom',
    topAccentBar: false,
    headerBottomRule: 'none',
    bulletGlyph: '•',
    pdfHeadingFont: 'helvetica',
    pdfBodyFont: 'helvetica',
    docxHeadingFont: 'Calibri',
    docxBodyFont: 'Calibri',
    inkHex: '#1C1B19',
    mutedHex: '#5C5954',
    ruleHex: '#C7C4BD',
  },
  harvard: {
    id: 'harvard',
    proOnly: true,
    supportsAccentColor: false,
    headerAlign: 'center',
    contactSeparator: '  ·  ',
    headingCase: 'uppercase',
    headingRuleStyle: 'bottom',
    topAccentBar: false,
    headerBottomRule: 'solid',
    bulletGlyph: '•',
    pdfHeadingFont: 'times',
    pdfBodyFont: 'times',
    docxHeadingFont: 'Georgia',
    docxBodyFont: 'Georgia',
    inkHex: '#111111',
    mutedHex: '#333333',
    ruleHex: '#111111',
  },
  executive: {
    id: 'executive',
    proOnly: true,
    supportsAccentColor: true,
    defaultAccentHex: '#1B365D',
    headerAlign: 'left',
    contactSeparator: '  |  ',
    headingCase: 'uppercase',
    headingRuleStyle: 'bottom',
    topAccentBar: true,
    headerBottomRule: 'none',
    bulletGlyph: '•',
    pdfHeadingFont: 'times',
    pdfBodyFont: 'helvetica',
    docxHeadingFont: 'Georgia',
    docxBodyFont: 'Calibri',
    inkHex: '#1C1B19',
    mutedHex: '#475569',
    ruleHex: '#CBD5E1',
  },
  modern: {
    id: 'modern',
    proOnly: true,
    supportsAccentColor: true,
    defaultAccentHex: '#0F5C6E',
    headerAlign: 'left',
    contactSeparator: '  |  ',
    headingCase: 'uppercase',
    headingRuleStyle: 'bottom',
    topAccentBar: false,
    headerBottomRule: 'accent',
    bulletGlyph: '•',
    pdfHeadingFont: 'helvetica',
    pdfBodyFont: 'helvetica',
    docxHeadingFont: 'Calibri',
    docxBodyFont: 'Calibri',
    inkHex: '#16181A',
    mutedHex: '#525A61',
    ruleHex: '#B8D4DA',
  },
  minimal: {
    id: 'minimal',
    proOnly: true,
    supportsAccentColor: false,
    headerAlign: 'left',
    contactSeparator: '  ·  ',
    headingCase: 'title',
    headingRuleStyle: 'top',
    topAccentBar: false,
    headerBottomRule: 'none',
    bulletGlyph: '-',
    pdfHeadingFont: 'helvetica',
    pdfBodyFont: 'helvetica',
    docxHeadingFont: 'Calibri',
    docxBodyFont: 'Calibri',
    inkHex: '#222220',
    mutedHex: '#66645F',
    ruleHex: '#E4E2DC',
  },
};

export interface ResolvedCvTemplateAppearance extends CvTemplateDefinition {
  accentHex: string;
  derivedRuleHex: string;
  inkRgb: RgbTuple;
  mutedRgb: RgbTuple;
  accentRgb: RgbTuple;
  ruleRgb: RgbTuple;
}

const HEX6_RE = /^#?([0-9a-fA-F]{6})$/;

export function resolveCvTemplateId(value?: string | null): CvTemplateId {
  if (!value) return 'classic';
  const normalized = value.trim().toLowerCase();
  if ((CV_TEMPLATE_IDS as readonly string[]).includes(normalized)) {
    return normalized as CvTemplateId;
  }
  return 'classic';
}

export function isProCvTemplate(templateId?: string | null): boolean {
  return CV_TEMPLATES[resolveCvTemplateId(templateId)].proOnly;
}

export function hexToRgbTuple(hex: string): RgbTuple {
  const match = hex.match(HEX6_RE);
  if (!match) return { r: 0.11, g: 0.11, b: 0.1 };
  const intVal = Number.parseInt(match[1], 16);
  return {
    r: ((intVal >> 16) & 255) / 255,
    g: ((intVal >> 8) & 255) / 255,
    b: (intVal & 255) / 255,
  };
}

function rgbBytesToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Validates #RRGGBB and enforces a readability luminance ceiling so headings
 * remain crisp and printable on white paper (never near-white or neon yellow).
 */
export function normalizeAccentHex(value?: string | null): string | undefined {
  if (!value) return undefined;
  const match = value.trim().match(HEX6_RE);
  if (!match) return undefined;

  const raw = Number.parseInt(match[1], 16);
  let r = (raw >> 16) & 255;
  let g = (raw >> 8) & 255;
  let b = raw & 255;

  // Perceived sRGB luminance (0..255). Cap at ~118 for strong contrast on white paper.
  const perceived = 0.299 * r + 0.587 * g + 0.114 * b;
  const maxLuminance = 118;
  if (perceived > maxLuminance) {
    const scale = maxLuminance / perceived;
    r = r * scale;
    g = g * scale;
    b = b * scale;
  }

  return rgbBytesToHex(r, g, b);
}

function tintHexWithWhite(hex: string, accentWeight = 0.28): string {
  const match = hex.match(HEX6_RE);
  if (!match) return '#C7C4BD';
  const raw = Number.parseInt(match[1], 16);
  const r = (raw >> 16) & 255;
  const g = (raw >> 8) & 255;
  const b = raw & 255;
  const mix = (channel: number) => channel * accentWeight + 255 * (1 - accentWeight);
  return rgbBytesToHex(mix(r), mix(g), mix(b));
}

export function stripHexHash(hex: string): string {
  return hex.replace(/^#/, '').toUpperCase();
}

export function resolveCvTemplateAppearance(
  templateId?: string | null,
  accentColor?: string | null
): ResolvedCvTemplateAppearance {
  const id = resolveCvTemplateId(templateId);
  const def = CV_TEMPLATES[id];

  const accentHex = def.supportsAccentColor
    ? normalizeAccentHex(accentColor) || def.defaultAccentHex || def.inkHex
    : def.inkHex;

  const derivedRuleHex = def.supportsAccentColor
    ? tintHexWithWhite(accentHex, 0.3)
    : def.ruleHex;

  return {
    ...def,
    accentHex,
    derivedRuleHex,
    inkRgb: hexToRgbTuple(def.inkHex),
    mutedRgb: hexToRgbTuple(def.mutedHex),
    accentRgb: hexToRgbTuple(accentHex),
    ruleRgb: hexToRgbTuple(derivedRuleHex),
  };
}
