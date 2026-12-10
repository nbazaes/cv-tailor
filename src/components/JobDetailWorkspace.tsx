import { useCallback, useEffect, useRef, useState } from 'react';
import type { Locale } from '../lib/i18n';
import { getJobsMessages } from '../lib/jobs/i18n';
import {
  APPLICATION_STATUSES,
  type ApplicationStatus,
  type JobListingDetailPayload,
  type UserJobApplicationRecord,
} from '../types/jobs';

interface Props {
  locale: Locale;
  initialDetail: JobListingDetailPayload;
  isProfileComplete: boolean;
}

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function JobDetailWorkspace({
  locale,
  initialDetail,
  isProfileComplete,
}: Props) {
  const jt = getJobsMessages(locale);
  const { job, mirrors, match, applyUrl, quickAnswers } = initialDetail;

  const [application, setApplication] = useState<UserJobApplicationRecord | null>(
    initialDetail.application
  );
  const [events, setEvents] = useState(initialDetail.events);
  const [status, setStatus] = useState<ApplicationStatus>(
    initialDetail.application?.status ?? 'SAVED'
  );
  const [notes, setNotes] = useState(initialDetail.application?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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

  const reloadDetail = async () => {
    const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}`);
    if (!res.ok) return;
    const fresh = (await res.json()) as JobListingDetailPayload;
    setApplication(fresh.application);
    setEvents(fresh.events);
    if (fresh.application) {
      setStatus(fresh.application.status);
      setNotes(fresh.application.notes ?? '');
    }
  };

  const handleSaveTracker = async (nextStatus?: ApplicationStatus) => {
    setSaving(true);
    const targetStatus = nextStatus ?? status;
    try {
      let res: Response;
      if (application) {
        res = await fetch(`/api/applications/${encodeURIComponent(application.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: targetStatus,
            notes,
            noteEvent: nextStatus ? undefined : notes.trim() ? 'Notes updated' : undefined,
          }),
        });
      } else {
        res = await fetch('/api/applications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jobListingId: job.id,
            status: targetStatus,
            notes,
            deterministicScore: match.score,
          }),
        });
      }

      if (!res.ok) throw new Error();
      setStatus(targetStatus);
      showToast({ type: 'success', message: jt.detail.notesSaved });
      await reloadDetail();
    } catch {
      showToast({ type: 'error', message: jt.card.loadError });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast({ type: 'success', message: jt.detail.copiedBtn });
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const quickAnswerEntries = [
    { key: 'salary', label: jt.preferences.salaryLabel, value: quickAnswers.expectedSalary },
    { key: 'avail', label: jt.preferences.availabilityLabel, value: quickAnswers.availability },
    { key: 'auth', label: jt.preferences.workAuthLabel, value: quickAnswers.workAuthorization },
    { key: 'exp', label: jt.preferences.yearsExpLabel, value: quickAnswers.yearsExperience },
    { key: 'port', label: jt.preferences.portfolioLabel, value: quickAnswers.portfolioOrGithub },
  ].filter((item): item is { key: string; label: string; value: string } =>
    Boolean(item.value && item.value.trim())
  );

  const score = Math.max(0, Math.min(100, Math.round(match.score)));
  const tailorHref = application?.tailored_cv_id
    ? `/tailor/${application.tailored_cv_id}`
    : isProfileComplete
      ? `/tailor?jobId=${encodeURIComponent(job.id)}`
      : '/profile';

  return (
    <div className="job-detail-layout">
      <div className="job-detail-main">
        <section className="sheet job-detail-card">
          <div className="job-detail-header">
            <div>
              <h1>{job.title}</h1>
              <p className="lead">
                {job.company} · {job.location || jt.modalities[job.modality]} ·{' '}
                {jt.modalities[job.modality]}
                {job.salary ? ` · ${job.salary}` : ''}
              </p>
            </div>
            <div className="match-cell">
              <span className="num">
                {jt.card.matchLabel} {score}%
              </span>
              <div className="ats-meter ats-meter--compact" aria-hidden="true">
                <div
                  className={
                    score >= 70 ? 'ats-meter__fill ats-meter__fill--strong' : 'ats-meter__fill'
                  }
                  style={{ transform: `scaleX(${score / 100})` }}
                />
              </div>
            </div>
          </div>

          <div className="job-card__badges">
            <span className="badge">{job.portal}</span>
            {(job.is_ats_direct || job.ats_direct_url) && (
              <span className="badge badge--ready">{jt.card.atsDirect}</span>
            )}
            {application && <span className="badge">{jt.statuses[application.status]}</span>}
          </div>

          <p className="panel-copy">{jt.detail.onDemandNote}</p>

          <div className="job-card__actions">
            <div className="job-card__actions-main">
              <a className="btn btn--primary" href={tailorHref}>
                {application?.tailored_cv_id ? jt.card.viewTailoredCv : jt.card.tailorOnDemand}
              </a>
              <a
                className="btn btn--quiet"
                href={applyUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {jt.detail.primaryApplyBtn}
              </a>
            </div>
          </div>
        </section>

        <section className="sheet job-detail-card">
          <h2>{jt.detail.matchBreakdown}</h2>
          <div className="jobs-breakdown-row">
            <span>
              {jt.detail.roleFit}: <strong className="num">{match.roleScore}/30</strong>
            </span>
            <span>
              {jt.detail.skillsFit}: <strong className="num">{match.skillsScore}/55</strong>
            </span>
            <span>
              {jt.detail.contextFit}: <strong className="num">{match.contextScore}/15</strong>
            </span>
          </div>

          {match.matchedSkills.length > 0 && (
            <div className="jobs-signal-group">
              <strong>{jt.detail.matchedSkills}</strong>
              <div className="job-card__badges">
                {match.matchedSkills.map((s) => (
                  <span key={s} className="job-skill-chip">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          {match.missingSignals.length > 0 && (
            <div className="jobs-signal-group">
              <strong>{jt.detail.missingSignals}</strong>
              <div className="job-card__badges">
                {match.missingSignals.map((s) => (
                  <span key={s} className="badge">
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="sheet job-detail-card">
          <h2>{jt.detail.descriptionTitle}</h2>
          <div className="job-description-body">{job.description}</div>
        </section>
      </div>

      <aside className="job-detail-aside">
        <section className="entry">
          <div className="entry__head">
            <span className="entry__title">{jt.detail.crmTitle}</span>
          </div>
          <div className="notebook jobs-crm-panel">
            <div className="field-box">
              <label htmlFor="crm-status">{jt.detail.statusLabel}</label>
              <div className="dash-toolbar__sort jobs-select-full">
                <select
                  id="crm-status"
                  className="dash-select jobs-select-full__input"
                  value={status}
                  onChange={(e) => {
                    const next = e.target.value as ApplicationStatus;
                    setStatus(next);
                    void handleSaveTracker(next);
                  }}
                  disabled={saving}
                >
                  {APPLICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {jt.statuses[st]}
                    </option>
                  ))}
                </select>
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
              </div>
            </div>

            <div className="field-box">
              <label htmlFor="crm-notes">{jt.detail.notesLabel}</label>
              <textarea
                id="crm-notes"
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={jt.detail.notesPlaceholder}
              />
            </div>

            <div className="jobs-prefs-footer">
              <button
                type="button"
                className="btn btn--primary btn--compact"
                disabled={saving}
                onClick={() => void handleSaveTracker()}
              >
                {jt.detail.saveNotesBtn}
              </button>
            </div>
          </div>
        </section>

        <section className="sheet job-detail-card">
          <h2>{jt.detail.quickAnswersTitle}</h2>
          {quickAnswerEntries.length === 0 ? (
            <p className="panel-copy">{jt.detail.quickAnswersEmpty}</p>
          ) : (
            <ul className="jobs-qa-list">
              {quickAnswerEntries.map((item) => (
                <li key={item.key} className="jobs-qa-item">
                  <div>
                    <strong className="jobs-qa-item__label">{item.label}</strong>
                    <p className="jobs-qa-item__val">{item.value}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    onClick={() => void handleCopy(item.key, item.value)}
                  >
                    {copiedKey === item.key ? jt.detail.copiedBtn : jt.detail.copyBtn}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {mirrors.length > 0 && (
          <section className="sheet job-detail-card">
            <h2>{jt.detail.mirrorsTitle}</h2>
            <ul className="jobs-mirrors-list">
              {mirrors.map((m) => (
                <li key={m.id}>
                  <a href={m.url} target="_blank" rel="noopener noreferrer">
                    {m.portal} {m.is_ats_direct ? `(${jt.card.atsDirect})` : ''}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="sheet job-detail-card">
          <h2>{jt.detail.timelineTitle}</h2>
          {events.length === 0 ? (
            <p className="panel-copy">{jt.detail.timelineEmpty}</p>
          ) : (
            <ul className="jobs-timeline">
              {events.map((ev) => (
                <li key={ev.id} className="jobs-timeline__item">
                  <div className="jobs-timeline__head">
                    <strong>{ev.event_type}</strong>
                    {ev.new_status && (
                      <span className="badge">
                        {jt.statuses[ev.new_status as ApplicationStatus] ?? ev.new_status}
                      </span>
                    )}
                  </div>
                  {ev.note && <p className="panel-copy">{ev.note}</p>}
                  <span className="job-card__date">
                    {new Date(ev.created_at).toLocaleString(locale === 'es' ? 'es-CL' : 'en-US')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>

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
    </div>
  );
}
