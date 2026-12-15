import { getServerEnv } from './env';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUserKey(userId: string, key: string): void {
  const expectedPrefix = `users/${userId}/`;
  if (!userId || !key.startsWith(expectedPrefix) || key.includes('..')) {
    throw new Error('Forbidden storage key outside user namespace');
  }
}

function assertGuestKey(trialId: string, key: string): void {
  if (!trialId || !UUID_RE.test(trialId)) {
    throw new Error('Invalid guest trial identifier');
  }
  const expectedPrefix = `guests/${trialId}/`;
  if (!key.startsWith(expectedPrefix) || key.includes('..')) {
    throw new Error('Forbidden storage key outside guest namespace');
  }
}

function stripDiacritics(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
}

function sanitizeFilenameSegment(value: string, maxLen = 40): string {
  return stripDiacritics(value)
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen)
    .replace(/_+$/g, '');
}

export function sanitizeFilename(filename: string): string {
  return stripDiacritics(filename)
    .replace(/[^\w.\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'document';
}

export function buildCvDownloadFilename(params: {
  fullName?: string | null;
  companyName?: string | null;
  language?: string | null;
  format: 'pdf' | 'docx';
}): string {
  const nameTokens = (params.fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  const candidatePart = nameTokens
    .map((token) => sanitizeFilenameSegment(token, 24))
    .filter(Boolean)
    .join('_');

  const isEn = Boolean(params.language?.trim().toLowerCase().startsWith('en'));
  const docType = isEn ? 'Resume' : 'CV';

  const companyPart = params.companyName
    ? sanitizeFilenameSegment(params.companyName, 40)
    : '';

  const parts = [candidatePart, docType, companyPart].filter(Boolean);
  return `${parts.join('_')}.${params.format}`;
}

export function buildUploadR2Key(userId: string, fileId: string, filename: string): string {
  return `users/${userId}/uploads/${fileId}-${sanitizeFilename(filename)}`;
}

export function buildTailoredR2Key(userId: string, tailoredId: string, format: 'pdf' | 'docx'): string {
  return `users/${userId}/tailored/${tailoredId}/cv.${format}`;
}

export function buildGuestTailoredR2Key(trialId: string, format: 'pdf' | 'docx'): string {
  if (!trialId || !UUID_RE.test(trialId)) {
    throw new Error('Invalid guest trial identifier');
  }
  return `guests/${trialId}/cv.${format}`;
}

// Fallback in-memory map only if R2 binding is absent in unit tests
const memoryFallback = new Map<string, { bytes: Uint8Array; contentType: string }>();

export async function putUserObject(
  userId: string,
  key: string,
  data: Uint8Array | ArrayBuffer,
  contentType: string
): Promise<void> {
  assertUserKey(userId, key);
  const env = await getServerEnv();
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (env.CV_BUCKET) {
    await env.CV_BUCKET.put(key, bytes, {
      httpMetadata: { contentType },
    });
    return;
  }

  memoryFallback.set(key, { bytes, contentType });
}

export async function getUserObject(
  userId: string,
  key: string
): Promise<{ body: ReadableStream | Uint8Array; contentType: string } | null> {
  assertUserKey(userId, key);
  const env = await getServerEnv();

  if (env.CV_BUCKET) {
    const obj = await env.CV_BUCKET.get(key);
    if (!obj) return null;
    return {
      body: obj.body,
      contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
    };
  }

  const mem = memoryFallback.get(key);
  if (!mem) return null;
  return { body: mem.bytes, contentType: mem.contentType };
}

export async function deleteUserObject(userId: string, key: string | null | undefined): Promise<void> {
  if (!key) return;
  assertUserKey(userId, key);
  const env = await getServerEnv();
  if (env.CV_BUCKET) {
    await env.CV_BUCKET.delete(key);
    return;
  }
  memoryFallback.delete(key);
}

export async function putGuestObject(
  trialId: string,
  key: string,
  data: Uint8Array | ArrayBuffer,
  contentType: string
): Promise<void> {
  assertGuestKey(trialId, key);
  const env = await getServerEnv();
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);

  if (env.CV_BUCKET) {
    await env.CV_BUCKET.put(key, bytes, {
      httpMetadata: { contentType },
    });
    return;
  }

  memoryFallback.set(key, { bytes, contentType });
}

export async function getGuestObject(
  trialId: string,
  key: string
): Promise<{ body: ReadableStream | Uint8Array; contentType: string } | null> {
  assertGuestKey(trialId, key);
  const env = await getServerEnv();

  if (env.CV_BUCKET) {
    const obj = await env.CV_BUCKET.get(key);
    if (!obj) return null;
    return {
      body: obj.body,
      contentType: obj.httpMetadata?.contentType || 'application/octet-stream',
    };
  }

  const mem = memoryFallback.get(key);
  if (!mem) return null;
  return { body: mem.bytes, contentType: mem.contentType };
}
