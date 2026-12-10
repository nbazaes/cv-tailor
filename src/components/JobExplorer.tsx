import { useCallback, useEffect, useRef, useState } from 'react';
import type { Locale } from '../lib/i18n';
import { getJobsMessages } from '../lib/jobs/i18n';
import type {
  ApplicationStatus,
  JobFeedKpis,
  JobFeedTab,
  JobModality,
  JobSearchPreferences,
  ScoredJobFeedItem,
} from '../types/jobs';
import BastingSpinner from './BastingSpinner';

interface Props {
  locale: Locale;
  initialItems: ScoredJobFeedItem[];
  initialTotal: number;
  initialKpis: JobFeedKpis;
  initialPortals: string[];
  initialPreferences: JobSearchPreferences;
  isProfileComplete: boolean;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function SelectChevron() {
  return (
    <svg
      className="dash-select__chevron"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6.5 3.5H3.5v9h9v-3" />
      <path d="M9.5 2.5h4v4" />
      <path d="M7.5 8.5l6-6" />
    </svg>
  );
}

function formatRelativeDate(iso: string, locale: Locale): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const diffHours = Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60)));
  if (diffHours < 1) return locale === 'es' ? 'Hace menos de 1 h' : 'Under 1h ago';
  if (diffHours < 24) return locale === 'es' ? `Hace ${diffHours} h` : `${diffHours}h ago`;
  const days = Math.floor(diffHours / 24);
  return locale === 'es' ? `Hace ${days} d` : `${days}d ago`;
}

export default function JobExplorer({
  locale,
  initialItems,
  initialTotal,
  initialKpis,
  initialPortals,
  initialPreferences,
  isProfileComplete,
}: Props) {
  const jt = getJobsMessages(locale);

  const [tab, setTab] = useState<JobFeedTab>('discover');
  const [items, setItems] = useState<ScoredJobFeedItem[]>(initialItems);
  const [total, setTotal] = useState<number>(initialTotal);
  const [kpis, setKpis] = useState<JobFeedKpis>(initialKpis);
  const [portals, setPortals] = useState<string[]>(initialPortals);
  const [prefs, setPrefs] = useState<JobSearchPreferences>(initialPreferences);

  const [q, setQ] = useState('');
  const [portal, setPortal] = useState('');
  const [modality, setModality] = useState<JobModality | ''>('');
  const [atsOnly, setAtsOnly] = useState(false);
  const [ignorePreferences, setIgnorePreferences] = useState(false);
  const [minScore, setMinScore] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyJobId, setBusyJobId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [prefsOpen, setPrefsOpen] = useState(false);
  const [includeInput, setIncludeInput] = useState(initialPreferences.include_keywords.join(', '));
  const [excludeInput, setExcludeInput] = useState(initialPreferences.exclude_keywords.join(', '));
  const [locationsInput, setLocationsInput] = useState(
    initialPreferences.allowed_locations.join(', ')
  );
  const [allowRemote, setAllowRemote] = useState(initialPreferences.allow_remote);
  const [maxAgeDays, setMaxAgeDays] = useState(initialPreferences.max_age_days);
  const [qaSalary, setQaSalary] = useState(initialPreferences.quick_answers?.expectedSalary || '');
  const [qaAvailability, setQaAvailability] = useState(
    initialPreferences.quick_answers?.availability || ''
  );
  const [qaWorkAuth, setQaWorkAuth] = useState(
    initialPreferences.quick_answers?.workAuthorization || ''
  );
  const [qaYearsExp, setQaYearsExp] = useState(
    initialPreferences.quick_answers?.yearsExperience || ''
  );
  const [qaPortfolio, setQaPortfolio] = useState(
    initialPreferences.quick_answers?.portfolioOrGithub || ''
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  const showToast = useCallback((next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchFeed = useCallback(
    async (overrides?: {
      tab?: JobFeedTab;
      q?: string;
      portal?: string;
      modality?: JobModality | '';
      atsOnly?: boolean;
      ignorePreferences?: boolean;
      minScore?: number;
    }) => {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      params.set('tab', overrides?.tab ?? tab);
      const activeQ = overrides?.q !== undefined ? overrides.q : q;
      const activePortal = overrides?.portal !== undefined ? overrides.portal : portal;
      const activeMod = overrides?.modality !== undefined ? overrides.modality : modality;
      const activeAts = overrides?.atsOnly !== undefined ? overrides.atsOnly : atsOnly;
      const activeIgnore =
        overrides?.ignorePreferences !== undefined
          ? overrides.ignorePreferences
          : ignorePreferences;
      const activeMinScore = overrides?.minScore !== undefined ? overrides.minScore : minScore;

      if (activeQ.trim()) params.set('q', activeQ.trim());
      if (activePortal) params.set('portal', activePortal);
      if (activeMod) params.set('modality', activeMod);
      if (activeAts) params.set('atsOnly', '1');
      if (activeIgnore) params.set('ignorePreferences', '1');
      if (activeMinScore > 0) params.set('minScore', String(activeMinScore));

      try {
        const res = await fetch(`/api/jobs/feed?${params.toString()}`);
        const data = (await res.json()) as {
          items?: ScoredJobFeedItem[];
          total?: number;
          kpis?: JobFeedKpis;
          availablePortals?: string[];
          preferences?: JobSearchPreferences;
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || jt.card.loadError);
        }
        setItems(data.items ?? []);
        setTotal(data.total ?? 0);
        if (data.kpis) setKpis(data.kpis);
        if (data.availablePortals) setPortals(data.availablePortals);
        if (data.preferences) setPrefs(data.preferences);
      } catch (err) {
        setError(err instanceof Error ? err.message : jt.card.loadError);
      } finally {
        setLoading(false);
      }
    },
    [tab, q, portal, modality, atsOnly, ignorePreferences, minScore, jt.card.loadError]
  );

  // Immediate fetch for structured controls
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) return;
    void fetchFeed();
  }, [tab, portal, modality, atsOnly, ignorePreferences, minScore]);

  // Debounced live search on query text
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void fetchFeed({ q });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [q]);

  const hasActiveFilters = Boolean(
    q.trim() || portal || modality || atsOnly || minScore > 0 || ignorePreferences
  );

  const clearFilters = () => {
    setQ('');
    setPortal('');
    setModality('');
    setAtsOnly(false);
    setMinScore(0);
    setIgnorePreferences(false);
  };

  const handleQuickStatus = async (
    jobListingId: string,
    status: ApplicationStatus,
    deterministicScore: number
  ) => {
    setBusyJobId(jobListingId);
    try {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobListingId, status, deterministicScore }),
      });
      if (!res.ok) throw new Error(jt.card.loadError);
      showToast({
        type: 'success',
        message:
          status === 'SAVED'
            ? locale === 'es'
              ? 'Oferta guardada en tu seguimiento.'
              : 'Listing saved to your tracker.'
            : locale === 'es'
              ? 'Oferta movida al archivo.'
              : 'Listing moved to archive.',
      });
      await fetchFeed();
    } catch {
      showToast({ type: 'error', message: jt.card.loadError });
    } finally {
      setBusyJobId(null);
    }
  };

  const handleSavePreferences = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setSavingPrefs(true);
    const splitCsv = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    try {
      const res = await fetch('/api/jobs/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          include_keywords: splitCsv(includeInput),
          exclude_keywords: splitCsv(excludeInput),
          allowed_locations: splitCsv(locationsInput),
          allow_remote: allowRemote,
          max_age_days: maxAgeDays,
          quick_answers: {
            expectedSalary: qaSalary.trim(),
            availability: qaAvailability.trim(),
            workAuthorization: qaWorkAuth.trim(),
            yearsExperience: qaYearsExp.trim(),
            portfolioOrGithub: qaPortfolio.trim(),
          },
        }),
      });
      if (!res.ok) throw new Error();
      showToast({ type: 'success', message: jt.preferences.savedNotice });
      setPrefsOpen(false);
      await fetchFeed();
    } catch {
      showToast({ type: 'error', message: jt.card.loadError });
    } finally {
      setSavingPrefs(false);
    }
  };

  const tabs: Array<{ id: JobFeedTab; label: string; count?: number }> = [
    { id: 'discover', label: jt.tabs.discover, count: kpis.discoverCount },
    { id: 'saved', label: jt.tabs.saved, count: kpis.savedCount },
    { id: 'applied', label: jt.tabs.applied, count: kpis.appliedCount },
    { id: 'archive', label: jt.tabs.archive },
  ];

  return (
    <section className="workspace-stack">
      <div className="sub-header">
        <div className="seg jobs-stage-seg" role="tablist" aria-label={jt.heading}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'seg__btn is-active' : 'seg__btn'}
              onClick={() => setTab(item.id)}
            >
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="jobs-seg-count num">{item.count}</span>
              )}
            </button>
          ))}
        </div>

        <div className="jobs-summary-bar">
          <span className="panel-copy jobs-summary-metrics">
            {jt.kpis.discover} <strong className="num">{kpis.discoverCount}</strong> |{' '}
            {jt.kpis.applied} <strong className="num">{kpis.appliedCount}</strong> |{' '}
            {jt.kpis.interviews} <strong className="num">{kpis.interviewingCount}</strong>
          </span>
          <div className="jobs-toolbar__actions">
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={() => setPrefsOpen((prev) => !prev)}
              aria-expanded={prefsOpen}
            >
              {jt.filters.preferencesBtn}
            </button>
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={() => void fetchFeed()}
              disabled={loading}
            >
              {jt.filters.refreshBtn}
            </button>
          </div>
        </div>
      </div>

      {prefsOpen && (
        <section className="entry">
          <div className="entry__head">
            <span className="entry__title">{jt.preferences.title}</span>
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={() => setPrefsOpen(false)}
            >
              {jt.preferences.closeBtn}
            </button>
          </div>
          <form className="notebook jobs-prefs-form" onSubmit={handleSavePreferences}>
            <p className="panel-copy">{jt.preferences.subtitle}</p>
            <div className="jobs-prefs-grid">
              <div className="field-box">
                <label htmlFor="pref-include">{jt.preferences.includeLabel}</label>
                <input
                  id="pref-include"
                  type="text"
                  value={includeInput}
                  onChange={(e) => setIncludeInput(e.target.value)}
                />
                <small className="panel-copy">{jt.preferences.includeHelp}</small>
              </div>

              <div className="field-box">
                <label htmlFor="pref-exclude">{jt.preferences.excludeLabel}</label>
                <input
                  id="pref-exclude"
                  type="text"
                  value={excludeInput}
                  onChange={(e) => setExcludeInput(e.target.value)}
                />
                <small className="panel-copy">{jt.preferences.excludeHelp}</small>
              </div>

              <div className="field-box">
                <label htmlFor="pref-locations">{jt.preferences.locationsLabel}</label>
                <input
                  id="pref-locations"
                  type="text"
                  value={locationsInput}
                  onChange={(e) => setLocationsInput(e.target.value)}
                />
              </div>

              <div className="field-box">
                <label htmlFor="pref-age">{jt.preferences.maxAgeLabel}</label>
                <input
                  id="pref-age"
                  type="number"
                  min={1}
                  max={60}
                  value={maxAgeDays}
                  onChange={(e) => setMaxAgeDays(Number(e.target.value) || 14)}
                />
              </div>
            </div>

            <label className="jobs-checkbox">
              <input
                type="checkbox"
                checked={allowRemote}
                onChange={(e) => setAllowRemote(e.target.checked)}
              />
              <span>{jt.preferences.allowRemoteLabel}</span>
            </label>

            <h3 className="jobs-prefs-subhead">{jt.preferences.quickAnswersHeading}</h3>
            <div className="jobs-prefs-grid">
              <div className="field-box">
                <label htmlFor="qa-salary">{jt.preferences.salaryLabel}</label>
                <input
                  id="qa-salary"
                  type="text"
                  value={qaSalary}
                  onChange={(e) => setQaSalary(e.target.value)}
                />
              </div>
              <div className="field-box">
                <label htmlFor="qa-availability">{jt.preferences.availabilityLabel}</label>
                <input
                  id="qa-availability"
                  type="text"
                  value={qaAvailability}
                  onChange={(e) => setQaAvailability(e.target.value)}
                />
              </div>
              <div className="field-box">
                <label htmlFor="qa-auth">{jt.preferences.workAuthLabel}</label>
                <input
                  id="qa-auth"
                  type="text"
                  value={qaWorkAuth}
                  onChange={(e) => setQaWorkAuth(e.target.value)}
                />
              </div>
              <div className="field-box">
                <label htmlFor="qa-exp">{jt.preferences.yearsExpLabel}</label>
                <input
                  id="qa-exp"
                  type="text"
                  value={qaYearsExp}
                  onChange={(e) => setQaYearsExp(e.target.value)}
                />
              </div>
              <div className="field-box">
                <label htmlFor="qa-portfolio">{jt.preferences.portfolioLabel}</label>
                <input
                  id="qa-portfolio"
                  type="text"
                  value={qaPortfolio}
                  onChange={(e) => setQaPortfolio(e.target.value)}
                />
              </div>
            </div>

            <div className="jobs-prefs-footer">
              <button type="submit" className="btn btn--primary" disabled={savingPrefs}>
                {savingPrefs ? jt.preferences.savingBtn : jt.preferences.saveBtn}
              </button>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => setPrefsOpen(false)}
              >
                {jt.preferences.closeBtn}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="dash-toolbar">
        <div className="field-box dash-toolbar__search">
          <label htmlFor="jobs-search" className="sr-only">
            {jt.filters.searchPlaceholder}
          </label>
          <input
            id="jobs-search"
            type="search"
            placeholder={jt.filters.searchPlaceholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        <div className="dash-toolbar__filters">
          <div className="dash-toolbar__sort">
            <label htmlFor="jobs-portal" className="sr-only">
              {jt.filters.allPortals}
            </label>
            <select
              id="jobs-portal"
              className="dash-select"
              value={portal}
              onChange={(e) => setPortal(e.target.value)}
            >
              <option value="">{jt.filters.allPortals}</option>
              {portals.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>

          <div className="dash-toolbar__sort">
            <label htmlFor="jobs-modality" className="sr-only">
              {jt.filters.allModalities}
            </label>
            <select
              id="jobs-modality"
              className="dash-select"
              value={modality}
              onChange={(e) => setModality(e.target.value as JobModality | '')}
            >
              <option value="">{jt.filters.allModalities}</option>
              <option value="remote">{jt.modalities.remote}</option>
              <option value="hybrid">{jt.modalities.hybrid}</option>
              <option value="onsite">{jt.modalities.onsite}</option>
            </select>
            <SelectChevron />
          </div>

          <div className="dash-toolbar__sort">
            <label htmlFor="jobs-min-score" className="sr-only">
              {jt.filters.minScoreLabel}
            </label>
            <select
              id="jobs-min-score"
              className="dash-select"
              value={String(minScore)}
              onChange={(e) => setMinScore(Number(e.target.value) || 0)}
            >
              <option value="0">{jt.filters.minScoreLabel}: 0+</option>
              <option value="40">{jt.filters.minScoreLabel}: 40+</option>
              <option value="60">{jt.filters.minScoreLabel}: 60+</option>
              <option value="75">{jt.filters.minScoreLabel}: 75+</option>
            </select>
            <SelectChevron />
          </div>

          <label className="jobs-checkbox">
            <input
              type="checkbox"
              checked={atsOnly}
              onChange={(e) => setAtsOnly(e.target.checked)}
            />
            <span>{jt.filters.atsOnly}</span>
          </label>

          {tab === 'discover' && (
            <label className="jobs-checkbox">
              <input
                type="checkbox"
                checked={ignorePreferences}
                onChange={(e) => setIgnorePreferences(e.target.checked)}
              />
              <span>{jt.filters.showAllCatalog}</span>
            </label>
          )}
        </div>
      </div>

      {hasActiveFilters && (
        <div className="dash-filter-meta">
          <span className="panel-copy">
            {locale === 'es'
              ? `Mostrando ${items.length} de ${total} ofertas filtradas`
              : `Showing ${items.length} of ${total} matching roles`}
          </span>
          <button type="button" className="btn btn--quiet btn--compact" onClick={clearFilters}>
            {locale === 'es' ? 'Limpiar filtros' : 'Clear filters'}
          </button>
        </div>
      )}

      {error && (
        <div className="status-banner" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="sheet jobs-loading">
          <BastingSpinner />
          <span className="panel-copy">{jt.card.loading}</span>
        </div>
      ) : items.length === 0 ? (
        <div className="sheet jobs-empty">
          <p className="panel-copy">
            {tab === 'discover' ? jt.card.emptyDiscover : jt.card.emptyTab}
          </p>
          <div className="jobs-gate-actions">
            {hasActiveFilters && (
              <button type="button" className="btn btn--quiet btn--compact" onClick={clearFilters}>
                {locale === 'es' ? 'Limpiar filtros' : 'Clear filters'}
              </button>
            )}
            {tab === 'discover' && !ignorePreferences && prefs.include_keywords.length > 0 && (
              <button
                type="button"
                className="btn btn--quiet btn--compact"
                onClick={() => setIgnorePreferences(true)}
              >
                {jt.filters.showAllCatalog}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="jobs-list">
          {items.map(({ job, match, application, mirrorCount, applyUrl }) => {
            const isBusy = busyJobId === job.id;
            const score = Math.max(0, Math.min(100, Math.round(match.score)));
            const visibleSkills = match.matchedSkills.slice(0, 4);
            const overflowSkills = Math.max(0, match.matchedSkills.length - visibleSkills.length);
            const tailorHref = application?.tailored_cv_id
              ? `/tailor/${application.tailored_cv_id}`
              : isProfileComplete
                ? `/tailor?jobId=${encodeURIComponent(job.id)}`
                : '/profile';

            return (
              <article key={job.id} className="sheet job-card">
                <div className="job-card__head">
                  <div className="job-card__title-wrap">
                    <h2 className="job-card__title">
                      <a href={`/jobs/${job.id}`}>{job.title}</a>
                    </h2>
                    <div className="job-card__sub">
                      <strong>{job.company}</strong>
                      <span aria-hidden="true">·</span>
                      <span>{job.location || jt.modalities[job.modality]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{jt.modalities[job.modality]}</span>
                      {job.salary && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="num">{job.salary}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="job-card__score-wrap">
                    <div className="match-cell">
                      <span className="num">
                        {jt.card.matchLabel} {score}%
                      </span>
                      <div className="ats-meter ats-meter--compact" aria-hidden="true">
                        <div
                          className={
                            score >= 70
                              ? 'ats-meter__fill ats-meter__fill--strong'
                              : 'ats-meter__fill'
                          }
                          style={{ transform: `scaleX(${score / 100})` }}
                        />
                      </div>
                    </div>
                    <span className="job-card__date">
                      {formatRelativeDate(job.published_at, locale)}
                    </span>
                  </div>
                </div>

                <div className="job-card__badges">
                  <span className="badge">{job.portal}</span>
                  {(job.is_ats_direct || job.ats_direct_url) && (
                    <span className="badge badge--ready">{jt.card.atsDirect}</span>
                  )}
                  {mirrorCount > 0 && <span className="badge">{jt.card.mirrors(mirrorCount)}</span>}
                  {application && (
                    <span className="badge">{jt.statuses[application.status]}</span>
                  )}
                  {visibleSkills.map((skill) => (
                    <span key={skill} className="job-skill-chip">
                      {skill}
                    </span>
                  ))}
                  {overflowSkills > 0 && (
                    <span className="job-card__date num">+{overflowSkills}</span>
                  )}
                </div>

                <div className="job-card__actions">
                  <div className="job-card__actions-main">
                    <a className="btn btn--primary btn--compact" href={tailorHref}>
                      {application?.tailored_cv_id
                        ? jt.card.viewTailoredCv
                        : jt.card.tailorOnDemand}
                    </a>
                    <a className="btn btn--quiet btn--compact" href={`/jobs/${job.id}`}>
                      {jt.card.viewDetail}
                    </a>
                    {(!application || application.status === 'DISMISSED') && (
                      <button
                        type="button"
                        className="btn btn--quiet btn--compact"
                        disabled={isBusy}
                        onClick={() => void handleQuickStatus(job.id, 'SAVED', score)}
                      >
                        {jt.card.save}
                      </button>
                    )}
                    {tab === 'discover' && (
                      <button
                        type="button"
                        className="btn btn--quiet btn--compact"
                        disabled={isBusy}
                        onClick={() => void handleQuickStatus(job.id, 'DISMISSED', score)}
                      >
                        {jt.card.dismiss}
                      </button>
                    )}
                  </div>

                  <a
                    className="job-external-link"
                    href={applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{jt.card.applyDirect}</span>
                    <ExternalLinkIcon />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {toast && (
        <div
          className={`toast-feedback toast-feedback--${toast.type}`}
          role="status"
          aria-live="polite"
        >
          <span className="toast-feedback__copy">{toast.message}</span>
          <button
            type="button"
            className="toast-feedback__close"
            onClick={() => setToast(null)}
            aria-label={jt.preferences.closeBtn}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}
