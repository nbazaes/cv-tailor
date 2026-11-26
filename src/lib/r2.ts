import { getServerEnv } from './env';

function assertUserKey(userId: string, key: string): void {
  const expectedPrefix = `users/${userId}/`;
  if (!userId || !key.startsWith(expectedPrefix) || key.includes('..')) {
    throw new Error('Forbidden storage key outside user namespace');
  }
}

export function sanitizeFilename(filename: string): string {
  return filename
    .normalize('NFKD')
    .replace(/[^\w.\-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'document';
}

export function buildUploadR2Key(userId: string, fileId: string, filename: string): string {
  return `users/${userId}/uploads/${fileId}-${sanitizeFilename(filename)}`;
}

export function buildTailoredR2Key(userId: string, tailoredId: string, format: 'pdf' | 'docx'): string {
  return `users/${userId}/tailored/${tailoredId}/cv.${format}`;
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
