import { useState } from 'react';
import { getMatchScorePhrase } from '../../../../src/lib/match-score';
import {
  downloadTailoredCvFile,
  ExtensionApiError,
  type ExtensionErrorInfo,
  type TailorGenerateResult,
} from '../../lib/api';
import { EXT_MESSAGES } from '../../lib/i18n';
import type { ExtLocale } from '../../lib/storage';
import ErrorBanner from './ErrorBanner';

interface Props {
  locale: ExtLocale;
  siteUrl: string;
  result: TailorGenerateResult;
  freeQuotaExhausted?: boolean;
  maxFreeCvs?: number;
  onUnauthorized: () => void;
  onNewTailor: () => void;
}

export default function ResultView({
  locale,
  siteUrl,
  result,
  freeQuotaExhausted = false,
  maxFreeCvs = 5,
  onUnauthorized,
  onNewTailor,
}: Props) {
  const t = EXT_MESSAGES[locale];
  const [downloadingFormat, setDownloadingFormat] = useState<'pdf' | 'docx' | null>(null);
  const [lastFormat, setLastFormat] = useState<'pdf' | 'docx'>('pdf');
  const [downloadError, setDownloadError] = useState<ExtensionErrorInfo | null>(null);

  const data = result.record.tailored_data;
  const score = Math.round(data?.atsMatchScore ?? 0);
  const matched = (data?.matchedKeywords || []).slice(0, 10);
  const missing = (data?.missingKeywords || []).slice(0, 8);
  const titleLine = [data?.targetJobTitle || result.record.job_title, data?.targetCompany || result.record.company_name]
    .filter(Boolean)
    .join(' · ');

  const handleDownload = async (format: 'pdf' | 'docx') => {
    setLastFormat(format);
    setDownloadingFormat(format);
    setDownloadError(null);
    try {
      await downloadTailoredCvFile(result.id, format, locale);
    } catch (err) {
      if (err instanceof ExtensionApiError) {
        if (err.status === 401) {
          onUnauthorized();
          return;
        }
        setDownloadError(err.toErrorInfo());
      } else {
        setDownloadError({
          title: t.errors.downloadTitle,
          message: t.errors.downloadMessage,
          hint: t.errors.downloadHint,
          retryable: true,
          action: 'retry',
        });
      }
    } finally {
      setDownloadingFormat(null);
    }
  };

  const handleOpenWeb = () => {
    void chrome.tabs.create({ url: `${siteUrl}/tailor/${encodeURIComponent(result.id)}` });
  };

  return (
    <section className="sp-card">
      <div>
        <h1 className="sp-title">{t.resultTitle}</h1>
        {titleLine && <p className="sp-copy">{titleLine}</p>}
      </div>

      <div className="sp-score-row">
        <div className="sp-score-row__meta">
          <span className="sp-score-row__label">{t.atsLabel}</span>
          <span className="sp-score-row__hint">{getMatchScorePhrase(score, locale)}</span>
        </div>
        <span className="sp-score-row__value">{score}%</span>
      </div>

      {matched.length > 0 && (
        <div className="sp-field">
          <span className="sp-label">{t.matchedLabel}</span>
          <div className="sp-chips">
            {matched.map((kw) => (
              <span key={kw} className="sp-chip sp-chip--matched">
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}

      {missing.length > 0 && (
        <div className="sp-field">
          <span className="sp-label">{t.missingLabel}</span>
          <div className="sp-chips">
            {missing.map((kw) => (
              <span key={kw} className="sp-chip sp-chip--missing">
                {kw}
              </span>
            ))}
          </div>
        </div>
      )}

      {downloadError && (
        <ErrorBanner
          locale={locale}
          error={downloadError}
          onRetry={() => void handleDownload(lastFormat)}
          onOpenWeb={handleOpenWeb}
        />
      )}

      {freeQuotaExhausted && (
        <p className="sp-notice" role="status">
          {t.quotaLastCvNotice(maxFreeCvs)}
        </p>
      )}

      <div className="sp-actions-stack">
        <button
          type="button"
          className="sp-btn sp-btn--primary sp-btn--full"
          disabled={downloadingFormat !== null}
          onClick={() => void handleDownload('pdf')}
        >
          {downloadingFormat === 'pdf' ? t.downloading : t.downloadPdf}
        </button>

        <button
          type="button"
          className="sp-btn sp-btn--secondary sp-btn--full"
          disabled={downloadingFormat !== null}
          onClick={() => void handleDownload('docx')}
        >
          {downloadingFormat === 'docx' ? t.downloading : t.downloadDocx}
        </button>

        <button
          type="button"
          className="sp-btn sp-btn--secondary sp-btn--full"
          onClick={handleOpenWeb}
        >
          {t.openAndRefine}
        </button>

        <button type="button" className="sp-link-btn" onClick={onNewTailor}>
          {t.newTailor}
        </button>
      </div>
    </section>
  );
}
