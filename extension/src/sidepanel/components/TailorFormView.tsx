import { useState } from 'react';
import type { ExtractTabResponse } from '../../background/service-worker';
import type { ExtensionErrorInfo } from '../../lib/api';
import { EXT_MESSAGES } from '../../lib/i18n';
import type { ExtLocale } from '../../lib/storage';
import ErrorBanner from './ErrorBanner';

export interface TailorFormSubmission {
  jobTitle: string;
  companyName: string;
  jobUrl: string;
  location: string;
  jobDescription: string;
  onePage: boolean;
}

interface Props {
  locale: ExtLocale;
  draft: TailorFormSubmission;
  submitting: boolean;
  apiError: ExtensionErrorInfo | null;
  onChangeDraft: (next: TailorFormSubmission) => void;
  onClearApiError: () => void;
  onSubmit: (payload: TailorFormSubmission) => void;
  onOpenWeb: () => void;
}

export default function TailorFormView({
  locale,
  draft,
  submitting,
  apiError,
  onChangeDraft,
  onClearApiError,
  onSubmit,
  onOpenWeb,
}: Props) {
  const t = EXT_MESSAGES[locale];

  const [readingTab, setReadingTab] = useState(false);
  const [extractNotice, setExtractNotice] = useState('');
  const [localError, setLocalError] = useState<ExtensionErrorInfo | null>(null);

  const patchDraft = (partial: Partial<TailorFormSubmission>) => {
    onChangeDraft({ ...draft, ...partial });
    if (localError) setLocalError(null);
    if (apiError) onClearApiError();
  };

  const handleReadActiveTab = async () => {
    setReadingTab(true);
    setExtractNotice('');
    setLocalError(null);
    onClearApiError();

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
        setLocalError({
          title: t.extractRestrictedTitle,
          message: t.extractRestricted,
          action: 'none',
        });
        return;
      }

      const originPattern = `${new URL(tab.url).origin}/*`;
      const hasPermission = await chrome.permissions.contains({
        origins: [originPattern],
      });
      if (!hasPermission) {
        const granted = await chrome.permissions.request({
          origins: [originPattern],
        });
        if (!granted) {
          setLocalError({
            title: t.extractPermissionTitle,
            message: t.extractPermissionDenied,
            retryable: true,
            action: 'retry',
          });
          return;
        }
      }

      const response = (await chrome.runtime.sendMessage({
        type: 'EXTRACT_ACTIVE_TAB',
      })) as ExtractTabResponse | undefined;

      if (!response?.ok) {
        setLocalError(
          response?.errorCode === 'RESTRICTED_PAGE'
            ? {
                title: t.extractRestrictedTitle,
                message: t.extractRestricted,
                action: 'none',
              }
            : {
                title: t.extractEmptyTitle,
                message: t.extractEmpty,
                action: 'none',
              }
        );
        return;
      }

      const { job } = response;
      onChangeDraft({
        ...draft,
        jobTitle: job.title || draft.jobTitle,
        companyName: job.company || draft.companyName,
        jobUrl: job.url || draft.jobUrl,
        location: job.location || draft.location,
        jobDescription: job.description || draft.jobDescription,
      });

      if (!job.ok) {
        setLocalError({
          title: t.extractEmptyTitle,
          message: t.extractEmpty,
          action: 'none',
        });
        return;
      }

      if (job.extractionMethod === 'selection') {
        setExtractNotice(t.sourceSelection);
      } else if (job.sourceBoard) {
        setExtractNotice(t.sourceDetected(job.sourceBoard));
      } else if (job.extractionMethod === 'jsonld') {
        setExtractNotice(t.sourceJsonLd);
      } else {
        setExtractNotice(t.sourceSemantic);
      }
    } catch {
      setLocalError({
        title: t.extractEmptyTitle,
        message: t.extractEmpty,
        action: 'none',
      });
    } finally {
      setReadingTab(false);
    }
  };

  const triggerSubmit = () => {
    if (draft.jobDescription.trim().length < 40) {
      setLocalError({
        title: t.minDescTitle,
        message: t.minDescError,
        action: 'none',
      });
      return;
    }
    setLocalError(null);
    onSubmit({
      jobTitle: draft.jobTitle.trim(),
      companyName: draft.companyName.trim(),
      jobUrl: draft.jobUrl.trim(),
      location: draft.location.trim(),
      jobDescription: draft.jobDescription.trim(),
      onePage: draft.onePage,
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    triggerSubmit();
  };

  const activeError = localError || apiError;

  return (
    <form className="sp-card" onSubmit={handleSubmit} noValidate>
      <button
        type="button"
        className="sp-btn sp-btn--secondary sp-btn--full"
        disabled={readingTab || submitting}
        onClick={handleReadActiveTab}
      >
        {readingTab ? t.readingTabBtn : t.readTabBtn}
      </button>

      {extractNotice && (
        <p className="sp-notice sp-notice--success" role="status">
          {extractNotice}
        </p>
      )}

      {activeError && (
        <ErrorBanner
          locale={locale}
          error={activeError}
          onRetry={
            localError
              ? () => void handleReadActiveTab()
              : () => triggerSubmit()
          }
          onOpenWeb={apiError ? onOpenWeb : undefined}
        />
      )}

      <div className="sp-field">
        <label className="sp-label" htmlFor="sp-role">
          {t.roleLabel}
        </label>
        <input
          id="sp-role"
          className="sp-input"
          type="text"
          placeholder={t.rolePlaceholder}
          value={draft.jobTitle}
          onChange={(e) => patchDraft({ jobTitle: e.target.value })}
        />
      </div>

      <div className="sp-field">
        <label className="sp-label" htmlFor="sp-company">
          {t.companyLabel}
        </label>
        <input
          id="sp-company"
          className="sp-input"
          type="text"
          placeholder={t.companyPlaceholder}
          value={draft.companyName}
          onChange={(e) => patchDraft({ companyName: e.target.value })}
        />
      </div>

      <div className="sp-field">
        <label className="sp-label" htmlFor="sp-desc">
          {t.descLabel} *
        </label>
        <textarea
          id="sp-desc"
          className="sp-textarea"
          required
          placeholder={t.descPlaceholder}
          value={draft.jobDescription}
          onChange={(e) => patchDraft({ jobDescription: e.target.value })}
        />
      </div>

      <label className="sp-check">
        <input
          type="checkbox"
          checked={draft.onePage}
          disabled={submitting}
          onChange={(e) => patchDraft({ onePage: e.target.checked })}
        />
        <span>{t.onePageLabel}</span>
      </label>

      <button
        type="submit"
        className="sp-btn sp-btn--primary sp-btn--full"
        disabled={submitting || readingTab}
      >
        {t.generateBtn}
      </button>
    </form>
  );
}
