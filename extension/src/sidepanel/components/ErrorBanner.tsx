import type { ExtensionErrorInfo } from '../../lib/api';
import { EXT_MESSAGES } from '../../lib/i18n';
import type { ExtLocale } from '../../lib/storage';

interface Props {
  locale: ExtLocale;
  error: ExtensionErrorInfo;
  onRetry?: () => void;
  onOpenWeb?: () => void;
}

export default function ErrorBanner({ locale, error, onRetry, onOpenWeb }: Props) {
  const t = EXT_MESSAGES[locale];
  const tagText =
    error.code && error.code !== 'UNKNOWN_ERROR'
      ? error.code
      : error.status && error.status >= 400
        ? `HTTP ${error.status}`
        : null;

  return (
    <div className="sp-error-card" role="alert">
      <div className="sp-error-card__head">
        <span className="sp-error-card__title">{error.title}</span>
        {tagText && <span className="sp-error-card__code">{tagText}</span>}
      </div>

      <p className="sp-error-card__msg">{error.message}</p>

      {error.hint && <p className="sp-error-card__hint">{error.hint}</p>}

      {(onRetry || onOpenWeb) && error.action !== 'none' && (
        <div className="sp-error-card__actions">
          {error.retryable && onRetry && (
            <button type="button" className="sp-btn sp-btn--secondary sp-btn--sm" onClick={onRetry}>
              {t.retryBtn}
            </button>
          )}
          {onOpenWeb && (
            <button type="button" className="sp-link-btn" onClick={onOpenWeb}>
              {t.openWebFallbackBtn}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
