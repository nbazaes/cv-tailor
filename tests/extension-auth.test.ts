import { describe, expect, it } from 'vitest';
import {
  EXTENSION_TOKEN_PREFIX,
  extractBearerExtensionToken,
  generateExtensionToken,
  isExtensionAllowedApiPath,
  isValidChromeExtensionId,
  resolveAllowedExtensionCorsOrigin,
  sha256Hex,
} from '../src/lib/extension-auth';

describe('extension-auth helpers', () => {
  it('generates prefixed tokens with matching SHA-256 hex digest', async () => {
    const generated = await generateExtensionToken();
    expect(generated.rawToken.startsWith(EXTENSION_TOKEN_PREFIX)).toBe(true);
    expect(generated.rawToken.length).toBeGreaterThan(40);
    expect(generated.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(await sha256Hex(generated.rawToken)).toBe(generated.tokenHash);
    expect(generated.tokenPrefix.startsWith(EXTENSION_TOKEN_PREFIX)).toBe(true);
  });

  it('extracts valid Bearer sl_ext_ tokens and rejects malformed ones', async () => {
    const { rawToken } = await generateExtensionToken();
    const okReq = new Request('https://sastre.bazaes.cl/api/extension/me', {
      headers: { Authorization: `Bearer ${rawToken}` },
    });
    expect(extractBearerExtensionToken(okReq)).toBe(rawToken);

    const wrongPrefixReq = new Request('https://sastre.bazaes.cl/api/extension/me', {
      headers: { Authorization: 'Bearer other_token_123456789012345678901234567890' },
    });
    expect(extractBearerExtensionToken(wrongPrefixReq)).toBeNull();

    const shortReq = new Request('https://sastre.bazaes.cl/api/extension/me', {
      headers: { Authorization: 'Bearer sl_ext_short' },
    });
    expect(extractBearerExtensionToken(shortReq)).toBeNull();
  });

  it('enforces least-privilege API route whitelist for extension tokens', () => {
    expect(isExtensionAllowedApiPath('/api/extension/me', 'GET')).toBe(true);
    expect(isExtensionAllowedApiPath('/api/extension/me/', 'GET')).toBe(true);
    expect(isExtensionAllowedApiPath('/api/extension/tokens/current', 'DELETE')).toBe(true);
    expect(isExtensionAllowedApiPath('/api/tailor/generate', 'POST')).toBe(true);
    expect(isExtensionAllowedApiPath('/api/jobs/extract-url', 'POST')).toBe(true);
    expect(
      isExtensionAllowedApiPath(
        '/api/tailor/550e8400-e29b-41d4-a716-446655440000/download',
        'GET'
      )
    ).toBe(true);

    // Must reject non-whitelisted endpoints or wrong HTTP methods
    expect(isExtensionAllowedApiPath('/api/profile', 'PUT')).toBe(false);
    expect(isExtensionAllowedApiPath('/api/profile', 'GET')).toBe(false);
    expect(isExtensionAllowedApiPath('/api/extension/tokens', 'POST')).toBe(false);
    expect(isExtensionAllowedApiPath('/api/tailor/generate', 'GET')).toBe(false);
    expect(
      isExtensionAllowedApiPath('/api/tailor/550e8400-e29b-41d4-a716-446655440000', 'DELETE')
    ).toBe(false);
  });

  it('validates Chrome extension IDs and CORS origins', () => {
    const validId = 'abcdefghijklmnopabcdefghijklmnop';
    const otherId = 'ponmlkjihgfedcbaponmlkjihgfedcba';
    expect(isValidChromeExtensionId(validId)).toBe(true);
    expect(isValidChromeExtensionId('not-a-valid-id')).toBe(false);

    // Open to any valid chrome-extension:// ID when allowlist is empty
    expect(resolveAllowedExtensionCorsOrigin(`chrome-extension://${validId}`, '')).toBe(
      `chrome-extension://${validId}`
    );
    expect(resolveAllowedExtensionCorsOrigin('https://evil.example.com', '')).toBeNull();

    // Restricted when CHROME_EXTENSION_IDS is set
    expect(resolveAllowedExtensionCorsOrigin(`chrome-extension://${validId}`, validId)).toBe(
      `chrome-extension://${validId}`
    );
    expect(resolveAllowedExtensionCorsOrigin(`chrome-extension://${otherId}`, validId)).toBeNull();

    // Accepts Firefox moz-extension:// UUID origins
    const firefoxOrigin = 'moz-extension://550e8400-e29b-41d4-a716-446655440000';
    expect(resolveAllowedExtensionCorsOrigin(firefoxOrigin, validId)).toBe(firefoxOrigin);
    expect(resolveAllowedExtensionCorsOrigin('moz-extension://not-a-uuid', '')).toBeNull();
  });
});
