import { LOCALE_COOKIE, type Locale } from '../lib/i18n';

interface Props {
  locale: Locale;
  targetLabel: string;
  targetShort: string;
  ariaLabel: string;
  targetHref?: string;
}

export default function LanguageToggle({
  locale,
  targetLabel,
  targetShort,
  ariaLabel,
  targetHref,
}: Props) {
  const nextLocale: Locale = locale === 'es' ? 'en' : 'es';

  const handleSwitch = () => {
    try {
      document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // Ignore cookie write restrictions
    }
    if (targetHref) {
      window.location.href = targetHref;
      return;
    }
    window.location.reload();
  };

  return (
    <button
      type="button"
      className="btn btn--quiet btn--compact btn--control"
      onClick={handleSwitch}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M2 12h20" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
      <span className="control-label-full">{targetLabel}</span>
      <span className="control-label-short num" aria-hidden="true">
        {targetShort}
      </span>
    </button>
  );
}
