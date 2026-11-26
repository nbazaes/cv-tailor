import { useEffect, useRef, useState } from 'react';
import { getMessages, type Locale } from '../lib/i18n';
import { DRAFT_STORAGE_KEY } from './LandingTryPrompt';

interface Props {
  locale?: Locale;
}

export default function JobInputForm({ locale = 'en' }: Props) {
  const t = getMessages(locale).tailor;

  const [jobUrl, setJobUrl] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [onePage, setOnePage] = useState(false);

  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [scraperHints, setScraperHints] = useState<{
    location?: string;
    isExpired?: boolean;
    applyUrl?: string;
  }>({});

  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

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
        setNotice(data.isExpired ? t.extractedExpiredNotice : t.extractedNotice);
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

  const handleGenerate = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    let activeDescription = jobDescription.trim();

    if (activeDescription.length < 40 && jobUrl.trim()) {
      setGenerating(true);
      setNotice(t.fetchingBeforeGenerate);
      try {
        const extractRes = await fetch('/api/jobs/extract-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: jobUrl.trim() }),
        });
        const extractData = (await extractRes.json()) as {
          ok?: boolean;
          title?: string;
          company?: string;
          description?: string;
          location?: string;
          isExpired?: boolean;
          originalJobUrl?: string;
          message?: string;
        };
        if (extractData.ok && extractData.description) {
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
          setNotice('');
          setError(extractData.message || t.blockedSiteError);
          descriptionRef.current?.focus();
          return;
        }
      } catch {
        setGenerating(false);
        setNotice('');
        setError(t.networkUrlError);
        descriptionRef.current?.focus();
        return;
      }
    }

    if (activeDescription.length < 40) {
      setError(t.minCharsError);
      descriptionRef.current?.focus();
      return;
    }

    setGenerating(true);
    setNotice(t.generatingNotice);

    try {
      const res = await fetch('/api/tailor/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobTitle,
          companyName,
          jobUrl,
          jobDescription: activeDescription,
          onePage,
          scraperHints,
        }),
      });
      const data = (await res.json()) as {
        id?: string;
        error?: string;
      };
      if (!res.ok || !data.id) {
        throw new Error(data.error || t.tailorFailed);
      }

      window.location.href = `/tailor/${data.id}`;
    } catch (err) {
      setGenerating(false);
      setNotice('');
      setError(err instanceof Error ? err.message : t.tailorFailed);
    }
  };

  return (
    <form className="entry tailor-form-card" onSubmit={handleGenerate} noValidate>
      <div className="entry__head">
        <span className="entry__title">{t.cardTitle}</span>
        <span className="num entry__tag">{t.cardTag}</span>
      </div>

      <div className="notebook tailor-form-card__body">
        <div className="url-fetch-row">
          <div className="field-box url-fetch-row__input">
            <label htmlFor="tailor-job-url">{t.urlLabel}</label>
            <input
              id="tailor-job-url"
              type="url"
              inputMode="url"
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
            {fetchingUrl ? t.readingUrlBtn : t.extractUrlBtn}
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
          <label htmlFor="tailor-desc">{t.descLabel}</label>
          <textarea
            ref={descriptionRef}
            id="tailor-desc"
            rows={10}
            required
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
          className={error ? 'field-help field-help--error' : 'field-help'}
          role="status"
          aria-live="polite"
        >
          {error || notice || t.defaultHint}
        </p>

        <div className="entry__foot">
          <button type="submit" className="btn btn--primary" disabled={generating}>
            {generating ? t.generatingBtn : t.generateBtn}
          </button>
        </div>
      </div>
    </form>
  );
}
