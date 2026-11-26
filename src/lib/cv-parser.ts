import { unzipSync, strFromU8 } from 'fflate';

export const MAX_CV_BYTES = 10 * 1024 * 1024; // 10 MB

export type ParsedCvInput =
  | { kind: 'pdf'; mimeType: 'application/pdf'; base64: string; filename: string }
  | { kind: 'text'; text: string; filename: string };

export function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    chunks.push(String.fromCharCode(...sub));
  }
  return btoa(chunks.join(''));
}

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function extractDocxText(bytes: Uint8Array): string {
  const archive = unzipSync(bytes);
  const docXml = archive['word/document.xml'];
  if (!docXml) {
    throw new Error('Invalid DOCX archive: missing word/document.xml');
  }
  const xml = strFromU8(docXml);
  const withBreaks = xml
    .replace(/<w:tab\b[^>]*\/?>/gi, '\t')
    .replace(/<w:(?:br|cr)\b[^>]*\/?>/gi, '\n')
    .replace(/<\/w:(?:p|tr)>/gi, '\n')
    .replace(/<\/w:tc>/gi, ' | ')
    .replace(/<[^>]+>/g, '');

  return normalizeExtractedText(decodeXmlEntities(withBreaks));
}

export function extractOdtText(bytes: Uint8Array): string {
  const archive = unzipSync(bytes);
  const contentXml = archive['content.xml'];
  if (!contentXml) {
    throw new Error('Invalid ODT archive: missing content.xml');
  }
  const xml = strFromU8(contentXml);
  const withBreaks = xml
    .replace(/<text:tab\b[^>]*\/?>/gi, '\t')
    .replace(/<text:line-break\b[^>]*\/?>/gi, '\n')
    .replace(/<text:s\b[^>]*\/?>/gi, ' ')
    .replace(/<\/text:(?:p|h|list-item)>/gi, '\n')
    .replace(/<\/table:table-row>/gi, '\n')
    .replace(/<\/table:table-cell>/gi, ' | ')
    .replace(/<[^>]+>/g, '');

  return normalizeExtractedText(decodeXmlEntities(withBreaks));
}

export function parseUploadedCvBytes(
  bytes: Uint8Array,
  filename: string,
  mimeType?: string
): ParsedCvInput {
  if (!bytes || bytes.byteLength === 0) {
    throw new Error('Uploaded CV file is empty.');
  }
  if (bytes.byteLength > MAX_CV_BYTES) {
    throw new Error('CV file exceeds the 10 MB size limit.');
  }

  const lowerName = filename.toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();

  if (lowerName.endsWith('.pdf') || lowerMime === 'application/pdf') {
    return {
      kind: 'pdf',
      mimeType: 'application/pdf',
      base64: uint8ToBase64(bytes),
      filename,
    };
  }

  if (
    lowerName.endsWith('.docx') ||
    lowerMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const text = extractDocxText(bytes);
    if (!text) throw new Error('Could not extract readable text from DOCX file.');
    return { kind: 'text', text, filename };
  }

  if (lowerName.endsWith('.odt') || lowerMime === 'application/vnd.oasis.opendocument.text') {
    const text = extractOdtText(bytes);
    if (!text) throw new Error('Could not extract readable text from ODT file.');
    return { kind: 'text', text, filename };
  }

  if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || lowerMime.startsWith('text/')) {
    const text = normalizeExtractedText(new TextDecoder('utf-8').decode(bytes));
    if (!text) throw new Error('Uploaded text file is empty.');
    return { kind: 'text', text, filename };
  }

  throw new Error('Unsupported CV format. Upload a PDF, DOCX, ODT, or TXT file.');
}
