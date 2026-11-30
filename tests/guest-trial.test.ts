import { describe, expect, it } from 'vitest';
import {
  buildGuestTrialSetCookieHeader,
  formatGuestCookieValue,
  generateGuestSecretHex,
  GUEST_TRIAL_COOKIE_NAME,
  hashGuestIp,
  hashGuestToken,
  parseGuestCookieFromHeader,
} from '../src/lib/guest-trial';
import {
  buildGuestTailoredR2Key,
  getGuestObject,
  putGuestObject,
} from '../src/lib/r2';

describe('guest-trial cookie & hashing utilities', () => {
  it('generates, formats, and parses a valid guest trial cookie', () => {
    const trialId = '550e8400-e29b-41d4-a716-446655440000';
    const secret = generateGuestSecretHex();
    expect(secret).toMatch(/^[a-f0-9]{48}$/);

    const value = formatGuestCookieValue(trialId, secret);
    const header = `other=123; ${GUEST_TRIAL_COOKIE_NAME}=${encodeURIComponent(value)}; sl_locale=es`;
    const parsed = parseGuestCookieFromHeader(header);

    expect(parsed).toEqual({
      trialId,
      secret,
      rawToken: value,
    });
  });

  it('rejects malformed or tampered guest trial cookies', () => {
    expect(parseGuestCookieFromHeader(null)).toBeNull();
    expect(parseGuestCookieFromHeader(`${GUEST_TRIAL_COOKIE_NAME}=not-a-uuid.abc`)).toBeNull();
    expect(
      parseGuestCookieFromHeader(
        `${GUEST_TRIAL_COOKIE_NAME}=550e8400-e29b-41d4-a716-446655440000.short`
      )
    ).toBeNull();
  });

  it('sets HttpOnly, SameSite=Lax, and Secure on HTTPS requests', () => {
    const trialId = '550e8400-e29b-41d4-a716-446655440000';
    const secret = 'a'.repeat(48);

    const httpsCookie = buildGuestTrialSetCookieHeader(
      trialId,
      secret,
      'https://sastre.bazaes.cl/api/guest-trial'
    );
    expect(httpsCookie).toContain(`${GUEST_TRIAL_COOKIE_NAME}=`);
    expect(httpsCookie).toContain('HttpOnly');
    expect(httpsCookie).toContain('SameSite=Lax');
    expect(httpsCookie).toContain('Secure');

    const httpCookie = buildGuestTrialSetCookieHeader(
      trialId,
      secret,
      'http://localhost:4321/api/guest-trial'
    );
    expect(httpCookie).toContain('HttpOnly');
    expect(httpCookie).not.toContain('Secure');
  });

  it('produces deterministic SHA-256 hashes for tokens and IPs', async () => {
    const h1 = await hashGuestToken('token-a');
    const h2 = await hashGuestToken('token-a');
    const h3 = await hashGuestToken('token-b');

    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);

    const ip1 = await hashGuestIp('203.0.113.10');
    const ip2 = await hashGuestIp(' 203.0.113.10 ');
    expect(ip1).toBe(ip2);
    expect(await hashGuestIp(null)).toBeNull();
    expect(await hashGuestIp('unknown')).toBeNull();
  });
});

describe('guest R2 namespace isolation', () => {
  it('stores and retrieves guest objects inside guests/{uuid}/ only', async () => {
    const trialId = '550e8400-e29b-41d4-a716-446655440000';
    const key = buildGuestTailoredR2Key(trialId, 'pdf');
    expect(key).toBe(`guests/${trialId}/cv.pdf`);

    const payload = new Uint8Array([37, 80, 68, 70]);
    await putGuestObject(trialId, key, payload, 'application/pdf');
    const stored = await getGuestObject(trialId, key);

    expect(stored).not.toBeNull();
    expect(stored?.contentType).toBe('application/pdf');
    expect(stored?.body).toEqual(payload);
  });

  it('rejects invalid trial IDs or cross-namespace keys', async () => {
    expect(() => buildGuestTailoredR2Key('../admin', 'pdf')).toThrow();
    await expect(
      putGuestObject(
        '550e8400-e29b-41d4-a716-446655440000',
        'users/other/cv.pdf',
        new Uint8Array([1]),
        'application/pdf'
      )
    ).rejects.toThrow();
  });
});
