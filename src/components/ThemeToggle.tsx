import { useEffect, useState } from 'react';

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'sastre-laboral-theme';

function readInitialMode(): ThemeMode {
  if (typeof document === 'undefined') return 'light';
  const explicit = document.documentElement.dataset.mode;
  if (explicit === 'dark' || explicit === 'light') return explicit;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

interface Props {
  switchToLight?: string;
  switchToDark?: string;
}

export default function ThemeToggle({
  switchToLight = 'Switch to light mode',
  switchToDark = 'Switch to dark mode',
}: Props) {
  const [mode, setMode] = useState<ThemeMode>('light');

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    setMode(readInitialMode());

    const handleSystemChange = (e: MediaQueryListEvent) => {
      try {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {}
      delete document.documentElement.dataset.mode;
      setMode(e.matches ? 'dark' : 'light');
    };

    media.addEventListener('change', handleSystemChange);
    return () => media.removeEventListener('change', handleSystemChange);
  }, []);

  const toggle = () => {
    const current = readInitialMode();
    const next: ThemeMode = current === 'dark' ? 'light' : 'dark';
    const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const systemMode: ThemeMode = systemPrefersDark ? 'dark' : 'light';

    if (next === systemMode) {
      delete document.documentElement.dataset.mode;
      try {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } catch {}
    } else {
      document.documentElement.dataset.mode = next;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {}
    }
    setMode(next);
  };

  const actionLabel = mode === 'dark' ? switchToLight : switchToDark;

  return (
    <button
      type="button"
      className="btn btn--quiet btn--icon"
      onClick={toggle}
      aria-label={actionLabel}
      title={actionLabel}
    >
      <svg
        className="theme-icon--sun"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
      <svg
        className="theme-icon--moon"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    </button>
  );
}
