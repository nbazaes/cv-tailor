import { useEffect, useRef, useState } from 'react';
import {
  buildModalErrorFromApi,
  buildModalErrorFromCatch,
  type ModalErrorInfo,
} from '../lib/ai-errors';
import { getMessages, type Locale } from '../lib/i18n';
import { prefersReducedMotion } from '../lib/motion';
import BastingSpinner from './BastingSpinner';
import { DRAFT_STORAGE_KEY } from './LandingTryPrompt';
import ProWaitlistBox from './ProWaitlistBox';
import TailoringOverlay, {
  type TailoringOverlayStage,
  type TailoringOverlayState,
} from './TailoringOverlay';

interface InitialJobPrefill {
  id?: string;
  title: string;
  company: string;
  url: string;
  description: string;
  location?: string;
  applyUrl?: string;
}

interface Props {
  locale?: Locale;
  initialLimitReached?: boolean;
  userEmail?: string;
  initialJob?: InitialJobPrefill;
}

export default function JobInputForm({
  locale = 'en',
  initialLimitReached = false,
  userEmail = '',
  initialJob,
}: Props) {
  const messages = getMessages(locale);
  const t = messages.tailor;
  const q = messages.quota;

  const [jobUrl, setJobUrl] = useState(initialJob?.url || '');
  const [jobTitle, setJobTitle] = useState(initialJob?.title || '');
  const [companyName, setCompanyName] = useState(initialJob?.company || '');
  const [jobDescription, setJobDescription] = useState(initialJob?.description || '');
  const [onePage, setOnePage] = useState(false);

  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [overlayState, setOverlayState] = useState<TailoringOverlayState>('idle');
  const [overlayStage, setOverlayStage] = useState<TailoringOverlayStage | null>(null);
  const [overlayError, setOverlayError] = useState<ModalErrorInfo | null>(null);
  const [generatedScore, setGeneratedScore] = useState<number | undefined>(undefined);
  const [extractedFlash, setExtractedFlash] = useState(false);
  const [limitReached, setLimitReached] = useState(initialLimitReached);
  const [notice, setNotice] = useState(initialJob ? t.loadedDraftNotice : '');
  const [error, setError] = useState('');
  const [scraperHints, setScraperHints] = useState<{
    location?: string;
    isExpired?: boolean;
    applyUrl?: string;
  }>(
    initialJob
      ? {
          location: initialJob.location,
          applyUrl: initialJob.applyUrl,
        }
      : {}
  );

  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        jobUrl?: string;
        jobDescription?: string;
        onePage?: boolean;
      };
      if (parsed.jobUrl) setJobUrl(parsed.jobUrl);
      if (parsed.jobDescription) setJobDescription(parsed.jobDescription);
      if (typeof parsed.onePage === 'boolean') setOnePage(parsed.onePage);
      if (parsed.jobUrl || parsed.jobDescription) {
        setNotice(t.loadedDraftNotice);
      }
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore invalid sessionStorage data
    }
  }, [t.loadedDraftNotice]);

  const handleFetchUrl = async () => {
    if (!jobUrl.trim()) {
      setError(t.emptyUrlError);
      return;
    }
    setFetchingUrl(true);
    setError('');
    setNotice(t.readingNotice);

    try {
      const res = await fetch('/api/jobs/extract-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: jobUrl.trim() }),
      });
      const data = (await res.json()) as {
        id?: string;
        error?: string;
        ok?: boolean;
        title?: string;
        company?: string;
        description?: string;
        location?: string;
        isExpired?: boolean;
        originalJobUrl?: string;
        sourceBoard?: string;
        needsReview?: boolean;
        message?: string;
      };

      if (data.ok && data.description) {
        if (data.title && !jobTitle) setJobTitle(data.title);
        if (data.company && !companyName) setCompanyName(data.company);
        setJobDescription(data.description);
        setScraperHints({
          location: data.location,
          isExpired: data.isExpired,
          applyUrl: data.originalJobUrl,
        });
        setExtractedFlash(true);
        if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => setExtractedFlash(false), 280);
        setNotice(
          data.isExpired
            ? t.extractedExpiredNotice
            : data.needsReview
              ? t.extractedNeedsReviewNotice
              : data.sourceBoard
                ? t.extractedFromBoardNotice(data.sourceBoard)
                : t.extractedNotice
        );
      } else {
        setNotice('');
        setError(data.message || data.error || t.extractFallbackError);
        descriptionRef.current?.focus();
      }
    } catch {
      setNotice('');
      setError(t.networkUrlError);
      descriptionRef.current?.focus();
    } finally {
      setFetchingUrl(false);
    }
  };

  const runGenerate = async () => {
    setError('');
    setOverlayError(null);

    let activeDescription = jobDescription.trim();

    if (activeDescription.length < 40 && jobUrl.trim()) {
      setGenerating(true);
      setOverlayState('running');
      setNotice(t.fetchingBeforeGenerate);
      try {
        const extractRes = await fetch('/api/jobs/extract-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: jobUrl.trim() }),
        });
        const extractData = (await extractRes.json().catch(() => null)) as {
          ok?: boolean;
          title?: string;
          company?: string;
          description?: string;
          location?: string;
          isExpired?: boolean;
          originalJobUrl?: string;
          message?: string;
        } | null;
        if (extractData?.ok && extractData.description) {
          activeDescription = extractData.description;
          setJobDescription(extractData.description);
          if (extractData.title && !jobTitle) setJobTitle(extractData.title);
          if (extractData.company && !companyName) setCompanyName(extractData.company);
          setScraperHints({
            location: extractData.location,
            isExpired: extractData.isExpired,
            applyUrl: extractData.originalJobUrl,
          });
        } else {
          setGenerating(false);
          setOverlayState('idle');
          setNotice('');
          setError(extractData?.message || t.blockedSiteError);
          descriptionRef.current?.focus();
          return;
        }
      } catch {
        setGenerating(false);
        setOverlayState('idle');
        setNotice('');
        setError(t.networkUrlError);
        descriptionRef.current?.focus();
        return;
      }
    }

    if (activeDescription.length < 40) {
      setOverlayState('idle');
      setGenerating(false);
      setError(t.minCharsError);
      descriptionRef.current?.focus();
      return;
    }

    setGenerating(true);
    setOverlayStage('analyzing');
    setOverlayState('running');
    setNotice(t.generatingNotice);

    try {
      const res = await fetch('/api/tailor/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        },
        body: JSON.stringify({
          jobTitle,
          companyName,
          jobUrl,
          jobDescription: activeDescription,
          onePage,
          scraperHints,
          jobListingId: initialJob?.id || undefined,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      type GenerateResponsePayload = {
        id?: string;
        record?: { tailored_data?: { atsMatchScore?: number } };
        error?: string;
        errorTitle?: string;
        errorHint?: string;
        code?: string;
        retryable?: boolean;
      };

      let data: GenerateResponsePayload | null = null;
      let effectiveStatus = res.status;

      if (res.ok && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.indexOf('\n\n');
          while (boundary !== -1) {
            const rawEvent = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf('\n\n');

            let eventName = 'message';
            let dataPayload = '';
            for (const line of rawEvent.split('\n')) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataPayload += line.slice(5).trim();
              }
            }
            if (!dataPayload) continue;

            try {
              const parsed = JSON.parse(dataPayload) as Record<string, unknown>;
              if (eventName === 'stage' && typeof parsed.stage === 'string') {
                setOverlayStage(parsed.stage as TailoringOverlayStage);
              } else if (eventName === 'done') {
                data = parsed as GenerateResponsePayload;
              } else if (eventName === 'error') {
                effectiveStatus =
                  typeof parsed.status === 'number' ? parsed.status : 500;
                data = (parsed.body as GenerateResponsePayload | null) ?? null;
              }
            } catch {
              // Ignore malformed SSE chunk
            }
          }
        }
      } else {
        data = (await res.json().catch(() => null)) as GenerateResponsePayload | null;
      }

      if (data?.code === 'FREE_CV_LIMIT_REACHED' || effectiveStatus === 402) {
        setGenerating(false);
        setOverlayStage(null);
        setOverlayState('idle');
        setNotice('');
        setLimitReached(true);
        return;
      }
      if (!res.ok || effectiveStatus >= 400 || !data?.id) {
        const modalErr = buildModalErrorFromApi(data, effectiveStatus, locale);
        setGenerating(false);
        setOverlayStage(null);
        setNotice('');
        setError(modalErr.message);
        setOverlayError(modalErr);
        setOverlayState('error');
        return;
      }

      setGeneratedScore(data.record?.tailored_data?.atsMatchScore);
      setOverlayStage('typesetting');
      setOverlayState('success');
      const targetId = data.id;
      const holdMs = prefersReducedMotion() ? 650 : 1200;
      window.setTimeout(() => {
        window.location.href = `/tailor/${targetId}`;
      }, holdMs);
    } catch (err) {
      const modalErr = buildModalErrorFromCatch(err, locale);
      setGenerating(false);
      setOverlayStage(null);
      setNotice('');
      setError(modalErr.message);
      setOverlayError(modalErr);
      setOverlayState('error');
    }
  };

  const handleGenerate = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runGenerate();
  };

  if (limitReached) {
    return (
      <section className="entry">
        <div className="entry__head">
          <span className="entry__title">{q.limitBannerTitle}</span>
          <span className="num entry__tag">5 / 5</span>
        </div>
        <div className="notebook upload-panel__body">
          <p className="panel-copy">{q.limitBannerBody}</p>
          <ProWaitlistBox
            locale={locale}
            isSignedIn={true}
            defaultEmail={userEmail}
            source="quota_limit"
          />
        </div>
      </section>
    );
  }

  return (
    <form className="entry tailor-form-card" onSubmit={handleGenerate} noValidate>
      <div className="entry__head">
        <span className="entry__title">{t.cardTitle}</span>
        <span className="num entry__tag">{t.cardTag}</span>
      </div>

      <div
        className="notebook tailor-form-card__body"
        data-extracted={extractedFlash ? 'true' : undefined}
      >
        <div className="url-fetch-row">
          <div className="field-box url-fetch-row__input">
            <label htmlFor="tailor-job-url">{t.urlLabel}</label>
            <input
              id="tailor-job-url"
              type="url"
              inputMode="url"
              aria-describedby="tailor-form-help"
              placeholder={t.urlPlaceholder}
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn--quiet"
            disabled={fetchingUrl || generating}
            onClick={handleFetchUrl}
          >
            <BastingSpinner active={fetchingUrl} />
            <span>{fetchingUrl ? t.readingUrlBtn : t.extractUrlBtn}</span>
          </button>
        </div>

        <div className="form-grid-2">
          <div className="field-box">
            <label htmlFor="tailor-title">{t.roleLabel}</label>
            <input
              id="tailor-title"
              type="text"
              placeholder={t.rolePlaceholder}
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
            />
          </div>
          <div className="field-box">
            <label htmlFor="tailor-company">{t.companyLabel}</label>
            <input
              id="tailor-company"
              type="text"
              placeholder={t.companyPlaceholder}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
            />
          </div>
        </div>

        <div className="field-box field-box--area">
          <label htmlFor="tailor-desc">
            {t.descLabel}
            <span className="req-mark" aria-hidden="true">*</span>
          </label>
          <textarea
            ref={descriptionRef}
            id="tailor-desc"
            rows={10}
            required
            aria-required="true"
            aria-describedby="tailor-form-help"
            aria-invalid={error ? 'true' : undefined}
            placeholder={t.descPlaceholder}
            value={jobDescription}
            onChange={(e) => {
              setJobDescription(e.target.value);
              if (error) setError('');
            }}
          />
        </div>

        <div className="option-row">
          <label className="check-inline">
            <input
              type="checkbox"
              checked={onePage}
              disabled={generating}
              onChange={(e) => setOnePage(e.target.checked)}
            />
            <span>{t.onePageLabel}</span>
          </label>
          <span className="panel-copy">{t.onePageHint}</span>
        </div>

        {scraperHints.applyUrl && (
          <p className="field-help">
            {t.originalAtsLinkLabel}{' '}
            <a href={scraperHints.applyUrl} target="_blank" rel="noopener noreferrer">
              {scraperHints.applyUrl}
            </a>
          </p>
        )}

        <p
          id="tailor-form-help"
          className={error ? 'field-help field-help--error' : 'field-help'}
          role={error ? 'alert' : 'status'}
          aria-live="polite"
        >
          {error || notice || t.defaultHint}
        </p>

        <div className="entry__foot">
          <button type="submit" className="btn btn--primary" disabled={generating}>
            <span>{generating ? t.generatingBtn : t.generateBtn}</span>
          </button>
        </div>
      </div>

      <TailoringOverlay
        state={overlayState}
        mode="generate"
        locale={locale}
        serverStage={overlayStage}
        score={generatedScore}
        error={overlayError}
        onDismiss={() => {
          setOverlayStage(null);
          setOverlayState('idle');
          setOverlayError(null);
        }}
        onRetry={() => {
          void runGenerate();
        }}
      />
    </form>
  );
}
