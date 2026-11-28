import { useEffect, useRef, useState } from 'react';
import {
  buildModalErrorFromApi,
  buildModalErrorFromCatch,
  type ModalErrorInfo,
} from '../lib/ai-errors';
import { getMessages, type Locale } from '../lib/i18n';
import { prefersReducedMotion } from '../lib/motion';
import BastingSpinner from './BastingSpinner';
import TailoringOverlay, { type TailoringOverlayState } from './TailoringOverlay';
import type {
  EducationItem,
  MasterProfile,
  UploadedCvRecord,
  WorkExperience,
} from '../types/cv';

interface Props {
  initialProfile: MasterProfile;
  initialIsComplete: boolean;
  initialUploads: UploadedCvRecord[];
  continuePrompt?: boolean;
  locale?: Locale;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ProfileManager({
  initialProfile,
  initialIsComplete,
  initialUploads,
  continuePrompt = false,
  locale = 'en',
}: Props) {
  const t = getMessages(locale).profile;

  const [profile, setProfile] = useState<MasterProfile>(initialProfile);
  const [isComplete, setIsComplete] = useState<boolean>(initialIsComplete);
  const [uploads, setUploads] = useState<UploadedCvRecord[]>(initialUploads);

  const [uploading, setUploading] = useState(false);
  const [uploadOverlay, setUploadOverlay] = useState<TailoringOverlayState>('idle');
  const [uploadOverlayError, setUploadOverlayError] = useState<ModalErrorInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    title: string;
    detail: string;
  } | null>(null);
  const [skillsDraft, setSkillsDraft] = useState(initialProfile.skills.join(', '));
  const [certsDraft, setCertsDraft] = useState(initialProfile.certifications.join(', '));
  const uploadTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (uploadTimerRef.current !== null) {
        window.clearTimeout(uploadTimerRef.current);
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const showSaveFeedback = (next: {
    type: 'success' | 'error';
    title: string;
    detail: string;
  }) => {
    setSaveFeedback(next);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    if (next.type === 'success') {
      feedbackTimerRef.current = window.setTimeout(() => {
        feedbackTimerRef.current = null;
        setSaveFeedback(null);
      }, 5000);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setUploadOverlay('running');
    setUploadOverlayError(null);
    setErrorMessage('');
    setStatusMessage(t.uploadingStatus);

    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/profile/upload-cv', {
          method: 'POST',
          body: formData,
        });
        const data = (await res.json().catch(() => null)) as {
          profile?: MasterProfile;
          isComplete?: boolean;
          uploadedCv?: UploadedCvRecord;
          error?: string;
          errorTitle?: string;
          errorHint?: string;
          code?: string;
          retryable?: boolean;
        } | null;
        if (!res.ok || !data?.profile) {
          const modalErr = buildModalErrorFromApi(data, res.status, locale);
          setUploading(false);
          setErrorMessage(modalErr.message);
          setStatusMessage('');
          setUploadOverlayError(modalErr);
          setUploadOverlay('error');
          return;
        }

        setProfile(data.profile);
        setSkillsDraft((data.profile.skills || []).join(', '));
        setCertsDraft((data.profile.certifications || []).join(', '));
        setIsComplete(Boolean(data.isComplete));
        const uploaded = data.uploadedCv;
        if (uploaded) {
          setUploads((prev) => [uploaded, ...prev]);
        }
      }

      setStatusMessage(continuePrompt ? t.mergedContinueStatus : t.mergedStatus);
      setUploadOverlay('success');

      const holdMs = prefersReducedMotion() ? 650 : 1100;
      if (uploadTimerRef.current !== null) {
        window.clearTimeout(uploadTimerRef.current);
      }
      uploadTimerRef.current = window.setTimeout(() => {
        uploadTimerRef.current = null;
        if (continuePrompt) {
          window.location.href = '/tailor?fromPrompt=1';
          return;
        }
        setUploadOverlay('idle');
        setUploading(false);
      }, holdMs);
    } catch (err) {
      const modalErr = buildModalErrorFromCatch(err, locale);
      setUploading(false);
      setErrorMessage(modalErr.message);
      setStatusMessage('');
      setUploadOverlayError(modalErr);
      setUploadOverlay('error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage('');
    setSaveFeedback(null);
    setStatusMessage(t.savingStatus);

    const cleanedProfile: MasterProfile = {
      ...profile,
      skills: skillsDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      certifications: certsDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: cleanedProfile }),
      });
      const data = (await res.json().catch(() => null)) as {
        profile?: MasterProfile;
        isComplete?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.profile) {
        const msg = data?.error || t.saveFailed;
        setErrorMessage(msg);
        setStatusMessage('');
        showSaveFeedback({
          type: 'error',
          title: t.saveFailedTitle,
          detail: msg,
        });
        return;
      }

      const nextComplete = Boolean(data.isComplete);
      setProfile(data.profile);
      setIsComplete(nextComplete);
      setStatusMessage(t.savedStatus);
      showSaveFeedback({
        type: 'success',
        title: t.savedToastTitle,
        detail: nextComplete ? t.savedToastReadyDetail : t.savedToastIncompleteDetail,
      });

      if (continuePrompt && nextComplete) {
        window.location.href = '/tailor?fromPrompt=1';
      }
    } catch (err) {
      const modalErr = buildModalErrorFromCatch(err, locale);
      setErrorMessage(modalErr.message);
      setStatusMessage('');
      showSaveFeedback({
        type: 'error',
        title: t.saveFailedTitle,
        detail: modalErr.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const addExperience = () => {
    const next: WorkExperience = {
      id: `exp-${Date.now()}`,
      company: '',
      role: '',
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      highlights: [''],
    };
    setProfile((p) => ({ ...p, experience: [next, ...p.experience] }));
  };

  const updateExperience = (index: number, patch: Partial<WorkExperience>) => {
    setProfile((p) => ({
      ...p,
      experience: p.experience.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeExperience = (index: number) => {
    setProfile((p) => ({
      ...p,
      experience: p.experience.filter((_, i) => i !== index),
    }));
  };

  const addEducation = () => {
    const next: EducationItem = {
      id: `edu-${Date.now()}`,
      institution: '',
      degree: '',
      field: '',
      location: '',
      startDate: '',
      endDate: '',
      details: '',
    };
    setProfile((p) => ({ ...p, education: [next, ...p.education] }));
  };

  const updateEducation = (index: number, patch: Partial<EducationItem>) => {
    setProfile((p) => ({
      ...p,
      education: p.education.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeEducation = (index: number) => {
    setProfile((p) => ({
      ...p,
      education: p.education.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="workspace-stack">
      {continuePrompt && (
        <div className="status-banner status-banner--accent" role="status">
          <strong>{t.savedPromptBannerStrong}</strong> {t.savedPromptBannerBody}
        </div>
      )}

      <section className="entry upload-panel">
        <div className="entry__head">
          <span className="entry__title">{t.uploadTitle}</span>
          <span className="num entry__tag">{t.uploadTag}</span>
        </div>
        <div className="notebook upload-panel__body">
          <p className="panel-copy">{t.uploadCopy}</p>
          <div className="upload-actions">
            <label
              className="btn btn--primary"
              htmlFor="cv-file-input"
              aria-disabled={uploading ? 'true' : undefined}
            >
              <span>{uploading ? t.uploadingBtn : t.selectFilesBtn}</span>
            </label>
            <input
              id="cv-file-input"
              type="file"
              accept=".pdf,.docx,.odt,.txt"
              multiple
              disabled={uploading}
              onChange={handleFileUpload}
              className="sr-only"
            />
            {isComplete && (
              <a className="btn btn--quiet" href="/tailor">
                {t.openTailorBtn}
              </a>
            )}
          </div>

          {(statusMessage || errorMessage) && (
            <p
              id="profile-status-help"
              className={errorMessage ? 'field-help field-help--error' : 'field-help'}
              role={errorMessage ? 'alert' : 'status'}
              aria-live="polite"
            >
              {errorMessage || statusMessage}
            </p>
          )}

          {uploads.length > 0 && (
            <ul className="ruled upload-list" aria-label={t.uploadedListAria}>
              {uploads.map((u) => (
                <li key={u.id} className="upload-list__row">
                  <span>{u.filename}</span>
                  <span className="num">{formatBytes(u.size_bytes)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <form onSubmit={handleSaveProfile} className="profile-form">
        <div className="section-bar">
          <div>
            <h2>{t.recordHeading}</h2>
            <p className="panel-copy">{t.recordCopy}</p>
          </div>
          <div className="section-bar__actions">
            <span className={isComplete ? 'badge badge--ready' : 'badge'}>
              {isComplete ? t.badgeReady : t.badgeIncomplete}
            </span>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              <BastingSpinner active={saving} />
              <span>{saving ? t.savingBtn : t.saveBtn}</span>
            </button>
          </div>
        </div>

        <div className="form-grid-2">
          <div className="field-box">
            <label htmlFor="pf-name">
              {t.fullName}
              <span className="req-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="pf-name"
              type="text"
              required
              aria-required="true"
              autoComplete="name"
              value={profile.contact.fullName}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  contact: { ...p.contact, fullName: e.target.value },
                }))
              }
            />
          </div>
          <div className="field-box">
            <label htmlFor="pf-headline">{t.headline}</label>
            <input
              id="pf-headline"
              type="text"
              value={profile.contact.headline}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  contact: { ...p.contact, headline: e.target.value },
                }))
              }
            />
          </div>
          <div className="field-box">
            <label htmlFor="pf-email">
              {t.email}
              <span className="req-mark" aria-hidden="true">*</span>
            </label>
            <input
              id="pf-email"
              type="email"
              required
              aria-required="true"
              autoComplete="email"
              value={profile.contact.email}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  contact: { ...p.contact, email: e.target.value },
                }))
              }
            />
          </div>
          <div className="field-box">
            <label htmlFor="pf-phone">{t.phone}</label>
            <input
              id="pf-phone"
              type="tel"
              autoComplete="tel"
              value={profile.contact.phone}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  contact: { ...p.contact, phone: e.target.value },
                }))
              }
            />
          </div>
          <div className="field-box">
            <label htmlFor="pf-location">{t.location}</label>
            <input
              id="pf-location"
              type="text"
              value={profile.contact.location}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  contact: { ...p.contact, location: e.target.value },
                }))
              }
            />
          </div>
          <div className="field-box">
            <label htmlFor="pf-linkedin">{t.linkedin}</label>
            <input
              id="pf-linkedin"
              type="text"
              value={profile.contact.linkedinUrl}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  contact: { ...p.contact, linkedinUrl: e.target.value },
                }))
              }
            />
          </div>
        </div>

        <div className="field-box field-box--area">
          <label htmlFor="pf-summary">{t.summary}</label>
          <textarea
            id="pf-summary"
            rows={4}
            value={profile.summary}
            onChange={(e) => setProfile((p) => ({ ...p, summary: e.target.value }))}
          />
        </div>

        <div className="form-grid-2">
          <div className="field-box field-box--area">
            <label htmlFor="pf-skills">{t.skills}</label>
            <textarea
              id="pf-skills"
              rows={3}
              value={skillsDraft}
              onChange={(e) => setSkillsDraft(e.target.value)}
            />
          </div>
          <div className="field-box field-box--area">
            <label htmlFor="pf-certs">{t.certifications}</label>
            <textarea
              id="pf-certs"
              rows={3}
              value={certsDraft}
              onChange={(e) => setCertsDraft(e.target.value)}
            />
          </div>
        </div>

        <div className="sub-header">
          <h3>{t.experienceHeading}</h3>
          <button type="button" className="btn btn--quiet btn--compact" onClick={addExperience}>
            {t.addRole}
          </button>
        </div>

        <div className="ruled record-blocks">
          {profile.experience.length === 0 ? (
            <p className="empty-record">{t.emptyExperience}</p>
          ) : (
            profile.experience.map((exp, idx) => (
              <div key={exp.id || idx} className="record-block">
                <div className="form-grid-4">
                  <div className="field-box">
                    <label htmlFor={`exp-role-${idx}`}>{t.roleTitle}</label>
                    <input
                      id={`exp-role-${idx}`}
                      type="text"
                      value={exp.role}
                      onChange={(e) => updateExperience(idx, { role: e.target.value })}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor={`exp-comp-${idx}`}>{t.company}</label>
                    <input
                      id={`exp-comp-${idx}`}
                      type="text"
                      value={exp.company}
                      onChange={(e) => updateExperience(idx, { company: e.target.value })}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor={`exp-start-${idx}`}>{t.startDate}</label>
                    <input
                      id={`exp-start-${idx}`}
                      type="text"
                      value={exp.startDate}
                      onChange={(e) => updateExperience(idx, { startDate: e.target.value })}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor={`exp-end-${idx}`}>{t.endDate}</label>
                    <input
                      id={`exp-end-${idx}`}
                      type="text"
                      disabled={exp.current}
                      placeholder={exp.current ? t.endDateCurrentPlaceholder : ''}
                      value={exp.current ? '' : exp.endDate}
                      onChange={(e) => updateExperience(idx, { endDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="field-box field-box--area">
                  <label htmlFor={`exp-hl-${idx}`}>{t.highlights}</label>
                  <textarea
                    id={`exp-hl-${idx}`}
                    rows={4}
                    value={exp.highlights.join('\n')}
                    onChange={(e) =>
                      updateExperience(idx, {
                        highlights: e.target.value.split('\n'),
                      })
                    }
                  />
                </div>
                <div className="record-block__foot">
                  <label className="check-inline" htmlFor={`exp-cur-${idx}`}>
                    <input
                      id={`exp-cur-${idx}`}
                      type="checkbox"
                      checked={Boolean(exp.current)}
                      onChange={(e) => updateExperience(idx, { current: e.target.checked })}
                    />
                    <span>{t.currentRole}</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    onClick={() => removeExperience(idx)}
                  >
                    {t.removeRole}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="sub-header">
          <h3>{t.educationHeading}</h3>
          <button type="button" className="btn btn--quiet btn--compact" onClick={addEducation}>
            {t.addEducation}
          </button>
        </div>

        <div className="ruled record-blocks">
          {profile.education.length === 0 ? (
            <p className="empty-record">{t.emptyEducation}</p>
          ) : (
            profile.education.map((edu, idx) => (
              <div key={edu.id || idx} className="record-block">
                <div className="form-grid-4">
                  <div className="field-box">
                    <label htmlFor={`edu-inst-${idx}`}>{t.institution}</label>
                    <input
                      id={`edu-inst-${idx}`}
                      type="text"
                      value={edu.institution}
                      onChange={(e) => updateEducation(idx, { institution: e.target.value })}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor={`edu-deg-${idx}`}>{t.degree}</label>
                    <input
                      id={`edu-deg-${idx}`}
                      type="text"
                      value={edu.degree}
                      onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor={`edu-field-${idx}`}>{t.fieldOfStudy}</label>
                    <input
                      id={`edu-field-${idx}`}
                      type="text"
                      value={edu.field}
                      onChange={(e) => updateEducation(idx, { field: e.target.value })}
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor={`edu-end-${idx}`}>{t.eduEndDate}</label>
                    <input
                      id={`edu-end-${idx}`}
                      type="text"
                      value={edu.endDate}
                      onChange={(e) => updateEducation(idx, { endDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="record-block__foot">
                  <span />
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    onClick={() => removeEducation(idx)}
                  >
                    {t.removeEducation}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="form-footer">
          {saveFeedback && (
            <p
              className={
                saveFeedback.type === 'error'
                  ? 'field-help field-help--error'
                  : 'field-help field-help--success'
              }
              role={saveFeedback.type === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              <strong>{saveFeedback.title}:</strong> {saveFeedback.detail}
            </p>
          )}
          <button type="submit" className="btn btn--primary" disabled={saving}>
            <BastingSpinner active={saving} />
            <span>{saving ? t.savingBtn : t.saveBtn}</span>
          </button>
        </div>
      </form>

      {saveFeedback && (
        <div
          className={
            saveFeedback.type === 'error'
              ? 'toast-feedback toast-feedback--error'
              : 'toast-feedback toast-feedback--success'
          }
          role={saveFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live={saveFeedback.type === 'error' ? 'assertive' : 'polite'}
        >
          <div className="toast-feedback__copy">
            <strong>{saveFeedback.title}</strong>
            <span>{saveFeedback.detail}</span>
          </div>
          <button
            type="button"
            className="toast-feedback__close"
            aria-label={t.dismissNoticeAria}
            onClick={() => setSaveFeedback(null)}
          >
            ×
          </button>
        </div>
      )}

      <TailoringOverlay
        state={uploadOverlay}
        mode="upload"
        locale={locale}
        error={uploadOverlayError}
        onDismiss={() => {
          setUploadOverlay('idle');
          setUploadOverlayError(null);
        }}
      />
    </div>
  );
}
