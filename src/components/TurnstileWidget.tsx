import { useEffect, useRef } from 'react';
import type { Locale } from '../lib/i18n';
import type { TurnstileAction } from '../lib/turnstile';

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-explicit-script';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      theme?: 'light' | 'dark' | 'auto';
      language?: string;
      callback?: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
    }
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

type TurnstileWindow = Window & { turnstile?: TurnstileApi };

let scriptPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if ((window as TurnstileWindow).turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      if ((window as TurnstileWindow).turnstile) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener('error', () => {
      scriptPromise = null;
      reject(new Error('Turnstile script failed'));
    }, { once: true });
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function getPublicTurnstileSitekey(): string {
  return (import.meta.env.PUBLIC_TURNSTILE_SITEKEY || '').trim();
}

function resolveCurrentTheme(): 'light' | 'dark' | 'auto' {
  if (typeof document === 'undefined') return 'auto';
  const mode = document.documentElement.getAttribute('data-mode');
  if (mode === 'dark' || mode === 'light') return mode;
  return 'auto';
}

interface Props {
  action: TurnstileAction;
  locale?: Locale;
  resetKey?: number;
  onTokenChange: (token: string) => void;
}

export default function TurnstileWidget({
  action,
  locale = 'es',
  resetKey = 0,
  onTokenChange,
}: Props) {
  const sitekey = getPublicTurnstileSitekey();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  onTokenChangeRef.current = onTokenChange;

  useEffect(() => {
    if (!sitekey) return;
    let cancelled = false;

    const mountWidget = async () => {
      try {
        await loadTurnstileScript();
      } catch {
        return;
      }
      if (cancelled || !containerRef.current) return;
      const api = (window as TurnstileWindow).turnstile;
      if (!api) return;

      widgetIdRef.current = api.render(containerRef.current, {
        sitekey,
        action,
        theme: resolveCurrentTheme(),
        language: locale,
        callback: (token: string) => {
          onTokenChangeRef.current(token);
        },
        'expired-callback': () => {
          onTokenChangeRef.current('');
        },
        'error-callback': () => {
          onTokenChangeRef.current('');
        },
      });
    };

    void mountWidget();

    return () => {
      cancelled = true;
      const api = (window as TurnstileWindow).turnstile;
      if (api && widgetIdRef.current) {
        try {
          api.remove(widgetIdRef.current);
        } catch {
          // Ignore removal errors on unmount
        }
        widgetIdRef.current = null;
      }
    };
  }, [sitekey, action, locale]);

  useEffect(() => {
    if (!sitekey || resetKey === 0) return;
    const api = (window as TurnstileWindow).turnstile;
    if (api && widgetIdRef.current) {
      try {
        api.reset(widgetIdRef.current);
      } catch {
        // Ignore reset errors
      }
    }
  }, [sitekey, resetKey]);

  if (!sitekey) {
    return null;
  }

  return <div ref={containerRef} className="turnstile-slot" />;
}
