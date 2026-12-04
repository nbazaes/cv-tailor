import { describe, expect, it, vi } from 'vitest';
import { parseExpectedHostnames, verifyTurnstileToken } from '../src/lib/turnstile';

describe('turnstile server verification', () => {
  it('parses comma-separated hostnames cleanly', () => {
    const hosts = parseExpectedHostnames(' sastre.bazaes.cl , LOCALHOST, 127.0.0.1 , ');
    expect(hosts.has('sastre.bazaes.cl')).toBe(true);
    expect(hosts.has('localhost')).toBe(true);
    expect(hosts.has('127.0.0.1')).toBe(true);
    expect(hosts.size).toBe(3);
  });

  it('skips verification when TURNSTILE_SECRET is unset', async () => {
    const fetchMock = vi.fn();
    const res = await verifyTurnstileToken({
      token: '',
      expectedAction: 'guest-trial',
      env: { TURNSTILE_SECRET: '', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(res).toEqual({ ok: true, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed when TURNSTILE_SECRET is set but TURNSTILE_HOSTNAMES is empty', async () => {
    const res = await verifyTurnstileToken({
      token: 'valid-token',
      expectedAction: 'guest-trial',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: '' },
    });
    expect(res).toEqual({ ok: false, reason: 'misconfigured_hostnames' });
  });

  it('fails closed on missing or oversized tokens', async () => {
    const missing = await verifyTurnstileToken({
      token: '   ',
      expectedAction: 'waitlist-pro',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
    });
    expect(missing).toEqual({ ok: false, reason: 'missing_or_invalid_token' });

    const oversized = await verifyTurnstileToken({
      token: 'a'.repeat(2049),
      expectedAction: 'waitlist-pro',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
    });
    expect(oversized).toEqual({ ok: false, reason: 'missing_or_invalid_token' });
  });

  it('accepts valid siteverify response matching action and hostname', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: 'guest-trial',
          hostname: 'sastre.bazaes.cl',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const res = await verifyTurnstileToken({
      token: 'token-abc',
      expectedAction: 'guest-trial',
      clientIp: '203.0.113.10',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(res).toEqual({ ok: true, skipped: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects action or hostname mismatches and upstream errors', async () => {
    const wrongActionFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: 'waitlist-pro',
          hostname: 'sastre.bazaes.cl',
        }),
        { status: 200 }
      )
    );
    const r1 = await verifyTurnstileToken({
      token: 'token-abc',
      expectedAction: 'guest-trial',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
      fetchImpl: wrongActionFetch as unknown as typeof fetch,
    });
    expect(r1.ok).toBe(false);
    expect(r1.reason).toBe('verification_failed');

    const wrongHostFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: 'guest-trial',
          hostname: 'evil.example.com',
        }),
        { status: 200 }
      )
    );
    const r2 = await verifyTurnstileToken({
      token: 'token-abc',
      expectedAction: 'guest-trial',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
      fetchImpl: wrongHostFetch as unknown as typeof fetch,
    });
    expect(r2.ok).toBe(false);
    expect(r2.reason).toBe('verification_failed');

    const errorFetch = vi.fn(async () => new Response('upstream error', { status: 502 }));
    const r3 = await verifyTurnstileToken({
      token: 'token-abc',
      expectedAction: 'guest-trial',
      env: { TURNSTILE_SECRET: 'secret-123', TURNSTILE_HOSTNAMES: 'sastre.bazaes.cl' },
      fetchImpl: errorFetch as unknown as typeof fetch,
    });
    expect(r3).toEqual({ ok: false, reason: 'siteverify_error' });
  });
});
