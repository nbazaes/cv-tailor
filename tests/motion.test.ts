import { afterEach, describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion } from '../src/lib/motion';

describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns false safely in SSR / Worker environments without window', () => {
    vi.stubGlobal('window', undefined);
    expect(prefersReducedMotion()).toBe(false);
  });

  it('reflects window.matchMedia("(prefers-reduced-motion: reduce)") when available', () => {
    vi.stubGlobal('window', {
      matchMedia: (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
      }),
    });
    expect(prefersReducedMotion()).toBe(true);
  });
});
