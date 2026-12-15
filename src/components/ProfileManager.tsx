import { useEffect, useMemo, useRef, useState } from 'react';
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
  LanguageItem,
  MasterProfile,
  ProjectItem,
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

type ProfileCategory =
  | 'uploads'
  | 'contact'
  | 'summary'
  | 'skills'
  | 'experience'
  | 'education'
  | 'projects'
  | 'languages';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function truncateText(value: string, maxLen: number): string {
  const clean = value.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={open ? 'profile-cat__chevron is-open' : 'profile-cat__chevron'}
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
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

export default function ProfileManager({
  initialProfile,
  initialIsComplete,
  initialUploads,
  continuePrompt = false,
  locale = 'en',
}: Props) {
  const t = getMessages(locale).profile;

  const [profile, setProfile] = useState<MasterProfile>(() => ({
    ...initialProfile,
    projects: initialProfile.projects || [],
    languages: initialProfile.languages || [],
  }));
  const [isComplete, setIsComplete] = useState<boolean>(initialIsComplete);
  const [uploads, setUploads] = useState<UploadedCvRecord[]>(initialUploads);
  const [dirty, setDirty] = useState(false);

  // Start collapsed so all categories fit on one mobile viewport; auto-open onboarding step if empty
  const [openCat, setOpenCat] = useState<ProfileCategory | null>(() => {
    if (!initialIsComplete && initialUploads.length === 0) return 'uploads';
    if (!initialProfile.contact.fullName?.trim() || !initialProfile.contact.email?.trim()) {
      return 'contact';
    }
    return null;
  });
  const [openExpKey, setOpenExpKey] = useState<string | null>(null);
  const [openEduKey, setOpenEduKey] = useState<string | null>(null);
  const [openProjKey, setOpenProjKey] = useState<string | null>(null);
  const [draggedProjIdx, setDraggedProjIdx] = useState<number | null>(null);
  const [dragOverProjIdx, setDragOverProjIdx] = useState<number | null>(null);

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

  const toggleCategory = (cat: ProfileCategory) => {
    setOpenCat((prev) => (prev === cat ? null : cat));
  };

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
        setDirty(false);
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
    if (!profile.contact.fullName.trim() || !profile.contact.email.trim()) {
      setOpenCat('contact');
      showSaveFeedback({
        type: 'error',
        title: t.saveFailedTitle,
        detail: t.badgeIncomplete,
      });
      return;
    }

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
      projects: (profile.projects || []).map((proj) => ({
        ...proj,
        highlights: (proj.highlights || []).map((h) => h.trim()).filter(Boolean),
      })),
      languages: (profile.languages || [])
        .map((lang) => ({
          language: lang.language.trim(),
          proficiency: lang.proficiency.trim(),
        }))
        .filter((lang) => Boolean(lang.language || lang.proficiency)),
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
      setDirty(false);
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
    const newId = `exp-${Date.now()}`;
    const next: WorkExperience = {
      id: newId,
      company: '',
      role: '',
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      highlights: [''],
    };
    setProfile((p) => ({ ...p, experience: [next, ...p.experience] }));
    setOpenCat('experience');
    setOpenExpKey(newId);
    setDirty(true);
  };

  const updateExperience = (index: number, patch: Partial<WorkExperience>) => {
    setProfile((p) => ({
      ...p,
      experience: p.experience.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
    setDirty(true);
  };

  const removeExperience = (index: number) => {
    setProfile((p) => ({
      ...p,
      experience: p.experience.filter((_, i) => i !== index),
    }));
    setDirty(true);
  };

  const addEducation = () => {
    const newId = `edu-${Date.now()}`;
    const next: EducationItem = {
      id: newId,
      institution: '',
      degree: '',
      field: '',
      location: '',
      startDate: '',
      endDate: '',
      details: '',
    };
    setProfile((p) => ({ ...p, education: [next, ...p.education] }));
    setOpenCat('education');
    setOpenEduKey(newId);
    setDirty(true);
  };

  const updateEducation = (index: number, patch: Partial<EducationItem>) => {
    setProfile((p) => ({
      ...p,
      education: p.education.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
    setDirty(true);
  };

  const removeEducation = (index: number) => {
    setProfile((p) => ({
      ...p,
      education: p.education.filter((_, i) => i !== index),
    }));
    setDirty(true);
  };

  const addProject = () => {
    const newId = `prj-${Date.now()}`;
    const next: ProjectItem = {
      id: newId,
      name: '',
      role: '',
      url: '',
      highlights: [''],
    };
    setProfile((p) => ({ ...p, projects: [next, ...(p.projects || [])] }));
    setOpenCat('projects');
    setOpenProjKey(newId);
    setDirty(true);
  };

  const updateProject = (index: number, patch: Partial<ProjectItem>) => {
    setProfile((p) => ({
      ...p,
      projects: (p.projects || []).map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
    setDirty(true);
  };

  const removeProject = (index: number) => {
    setProfile((p) => ({
      ...p,
      projects: (p.projects || []).filter((_, i) => i !== index),
    }));
    setDirty(true);
  };

  const reorderProject = (fromIndex: number, toIndex: number) => {
    setProfile((p) => {
      const list = [...(p.projects || [])];
      if (
        fromIndex < 0 ||
        fromIndex >= list.length ||
        toIndex < 0 ||
        toIndex >= list.length ||
        fromIndex === toIndex
      ) {
        return p;
      }
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      return { ...p, projects: list };
    });
    setDirty(true);
  };

  const moveProject = (index: number, direction: -1 | 1) => {
    reorderProject(index, index + direction);
  };

  const addLanguage = () => {
    const next: LanguageItem = {
      language: '',
      proficiency: '',
    };
    setProfile((p) => ({ ...p, languages: [...(p.languages || []), next] }));
    setOpenCat('languages');
    setDirty(true);
  };

  const updateLanguage = (index: number, patch: Partial<LanguageItem>) => {
    setProfile((p) => ({
      ...p,
      languages: (p.languages || []).map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
    setDirty(true);
  };

  const removeLanguage = (index: number) => {
    setProfile((p) => ({
      ...p,
      languages: (p.languages || []).filter((_, i) => i !== index),
    }));
    setDirty(true);
  };

  const skillCount = useMemo(
    () =>
      skillsDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean).length,
    [skillsDraft]
  );

  const certCount = useMemo(
    () =>
      certsDraft
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean).length,
    [certsDraft]
  );

  const contactPreview = useMemo(() => {
    const parts = [
      profile.contact.fullName?.trim(),
      profile.contact.location?.trim() || profile.contact.email?.trim(),
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : t.catEmptyContact;
  }, [profile.contact, t.catEmptyContact]);

  const summaryPreview = useMemo(
    () => (profile.summary.trim() ? truncateText(profile.summary, 68) : t.catEmptySummary),
    [profile.summary, t.catEmptySummary]
  );

  const skillsPreview = useMemo(
    () =>
      skillCount === 0 && certCount === 0
        ? t.catEmptySkills
        : t.catSkillsSummary(skillCount, certCount),
    [skillCount, certCount, t]
  );

  return (
    <div className="workspace-stack">
      {continuePrompt && (
        <div className="status-banner status-banner--accent" role="status">
          <strong>{t.savedPromptBannerStrong}</strong> {t.savedPromptBannerBody}
        </div>
      )}

      {/* Hidden shared file input so both quick CTA and Uploads category trigger it */}
      <input
        id="cv-file-input"
        type="file"
        accept=".pdf,.docx,.odt,.txt"
        multiple
        disabled={uploading}
        onChange={handleFileUpload}
        className="sr-only"
      />

      {/* Compact Native Profile Identity Strip */}
      <section className="profile-identity">
        <div className="profile-identity__copy">
          <div className="profile-identity__head">
            <h2 className="profile-identity__name">
              {profile.contact.fullName?.trim() || t.recordHeading}
            </h2>
            <span className={isComplete ? 'badge badge--ready' : 'badge'}>
              {isComplete ? t.badgeReady : t.badgeIncomplete}
            </span>
          </div>
          {profile.contact.headline?.trim() && (
            <p className="profile-identity__headline">{profile.contact.headline}</p>
          )}
        </div>
        <div className="profile-identity__actions">
          <label
            className="btn btn--primary btn--compact"
            htmlFor="cv-file-input"
            aria-disabled={uploading ? 'true' : undefined}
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
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span>{uploading ? t.uploadingBtn : t.selectFilesBtn}</span>
          </label>
          {isComplete && (
            <a className="btn btn--quiet btn--compact page-head__desktop-action" href="/tailor">
              {t.openTailorBtn}
            </a>
          )}
        </div>
      </section>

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

      <form onSubmit={handleSaveProfile} className="profile-form" noValidate>
        <div className="profile-cat-list">
          {/* Category 1: Source CVs */}
          <section className="profile-cat" data-open={openCat === 'uploads' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'uploads'}
              aria-controls="pf-cat-uploads"
              onClick={() => toggleCategory('uploads')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.catUploads}</span>
                <span className="profile-cat__summary">{t.catFilesSummary(uploads.length)}</span>
              </span>
              <ChevronIcon open={openCat === 'uploads'} />
            </button>

            <div id="pf-cat-uploads" className="profile-cat__body" hidden={openCat !== 'uploads'}>
              <p className="panel-copy">{t.uploadCopy}</p>
              <div className="upload-actions">
                <label
                  className="btn btn--quiet btn--compact"
                  htmlFor="cv-file-input"
                  aria-disabled={uploading ? 'true' : undefined}
                >
                  <span>{uploading ? t.uploadingBtn : t.selectFilesBtn}</span>
                </label>
              </div>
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

          {/* Category 2: Contact Details */}
          <section className="profile-cat" data-open={openCat === 'contact' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'contact'}
              aria-controls="pf-cat-contact"
              onClick={() => toggleCategory('contact')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.catContact}</span>
                <span className="profile-cat__summary">{contactPreview}</span>
              </span>
              <ChevronIcon open={openCat === 'contact'} />
            </button>

            <div id="pf-cat-contact" className="profile-cat__body" hidden={openCat !== 'contact'}>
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
                    onChange={(e) => {
                      setDirty(true);
                      setProfile((p) => ({
                        ...p,
                        contact: { ...p.contact, fullName: e.target.value },
                      }));
                    }}
                  />
                </div>
                <div className="field-box">
                  <label htmlFor="pf-headline">{t.headline}</label>
                  <input
                    id="pf-headline"
                    type="text"
                    value={profile.contact.headline}
                    onChange={(e) => {
                      setDirty(true);
                      setProfile((p) => ({
                        ...p,
                        contact: { ...p.contact, headline: e.target.value },
                      }));
                    }}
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
                    onChange={(e) => {
                      setDirty(true);
                      setProfile((p) => ({
                        ...p,
                        contact: { ...p.contact, email: e.target.value },
                      }));
                    }}
                  />
                </div>
                <div className="field-box">
                  <label htmlFor="pf-phone">{t.phone}</label>
                  <input
                    id="pf-phone"
                    type="tel"
                    autoComplete="tel"
                    value={profile.contact.phone}
                    onChange={(e) => {
                      setDirty(true);
                      setProfile((p) => ({
                        ...p,
                        contact: { ...p.contact, phone: e.target.value },
                      }));
                    }}
                  />
                </div>
                <div className="field-box">
                  <label htmlFor="pf-location">{t.location}</label>
                  <input
                    id="pf-location"
                    type="text"
                    value={profile.contact.location}
                    onChange={(e) => {
                      setDirty(true);
                      setProfile((p) => ({
                        ...p,
                        contact: { ...p.contact, location: e.target.value },
                      }));
                    }}
                  />
                </div>
                <div className="field-box">
                  <label htmlFor="pf-linkedin">{t.linkedin}</label>
                  <input
                    id="pf-linkedin"
                    type="text"
                    value={profile.contact.linkedinUrl}
                    onChange={(e) => {
                      setDirty(true);
                      setProfile((p) => ({
                        ...p,
                        contact: { ...p.contact, linkedinUrl: e.target.value },
                      }));
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Category 3: Summary */}
          <section className="profile-cat" data-open={openCat === 'summary' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'summary'}
              aria-controls="pf-cat-summary"
              onClick={() => toggleCategory('summary')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="4" y1="7" x2="20" y2="7" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="17" x2="14" y2="17" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.catSummary}</span>
                <span className="profile-cat__summary">{summaryPreview}</span>
              </span>
              <ChevronIcon open={openCat === 'summary'} />
            </button>

            <div id="pf-cat-summary" className="profile-cat__body" hidden={openCat !== 'summary'}>
              <div className="field-box field-box--area">
                <label htmlFor="pf-summary">{t.summary}</label>
                <textarea
                  id="pf-summary"
                  rows={5}
                  value={profile.summary}
                  onChange={(e) => {
                    setDirty(true);
                    setProfile((p) => ({ ...p, summary: e.target.value }));
                  }}
                />
              </div>
            </div>
          </section>

          {/* Category 4: Skills & Certifications */}
          <section className="profile-cat" data-open={openCat === 'skills' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'skills'}
              aria-controls="pf-cat-skills"
              onClick={() => toggleCategory('skills')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.catSkills}</span>
                <span className="profile-cat__summary">{skillsPreview}</span>
              </span>
              <ChevronIcon open={openCat === 'skills'} />
            </button>

            <div id="pf-cat-skills" className="profile-cat__body" hidden={openCat !== 'skills'}>
              <div className="form-grid-2">
                <div className="field-box field-box--area">
                  <label htmlFor="pf-skills">{t.skills}</label>
                  <textarea
                    id="pf-skills"
                    rows={4}
                    value={skillsDraft}
                    onChange={(e) => {
                      setDirty(true);
                      setSkillsDraft(e.target.value);
                    }}
                  />
                </div>
                <div className="field-box field-box--area">
                  <label htmlFor="pf-certs">{t.certifications}</label>
                  <textarea
                    id="pf-certs"
                    rows={4}
                    value={certsDraft}
                    onChange={(e) => {
                      setDirty(true);
                      setCertsDraft(e.target.value);
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Category 5: Work Experience */}
          <section className="profile-cat" data-open={openCat === 'experience' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'experience'}
              aria-controls="pf-cat-experience"
              onClick={() => toggleCategory('experience')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" />
                  <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.experienceHeading}</span>
                <span className="profile-cat__summary">{t.catRolesSummary(profile.experience.length)}</span>
              </span>
              <ChevronIcon open={openCat === 'experience'} />
            </button>

            <div id="pf-cat-experience" className="profile-cat__body" hidden={openCat !== 'experience'}>
              <div className="profile-cat__subbar">
                <button type="button" className="btn btn--quiet btn--compact" onClick={addExperience}>
                  + {t.addRole}
                </button>
              </div>

              {profile.experience.length === 0 ? (
                <p className="empty-record">{t.emptyExperience}</p>
              ) : (
                <div className="profile-subitems">
                  {profile.experience.map((exp, idx) => {
                    const itemKey = exp.id || `exp-${idx}`;
                    const isItemOpen = openExpKey === itemKey;
                    const dateRange = [
                      exp.startDate,
                      exp.current ? t.endDateCurrentPlaceholder : exp.endDate,
                    ]
                      .filter(Boolean)
                      .join(' – ');
                    return (
                      <div key={itemKey} className="profile-subitem" data-open={isItemOpen ? 'true' : undefined}>
                        <button
                          type="button"
                          className="profile-subitem__trigger"
                          aria-expanded={isItemOpen}
                          onClick={() => setOpenExpKey(isItemOpen ? null : itemKey)}
                        >
                          <span className="profile-subitem__copy">
                            <span className="profile-subitem__title">
                              {exp.role?.trim() || t.untitledRole}
                            </span>
                            <span className="profile-subitem__sub">
                              {[exp.company?.trim(), dateRange].filter(Boolean).join(' · ') || t.company}
                            </span>
                          </span>
                          <ChevronIcon open={isItemOpen} />
                        </button>

                        <div className="profile-subitem__body" hidden={!isItemOpen}>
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
                              className="btn btn--quiet btn--compact btn--danger"
                              onClick={() => removeExperience(idx)}
                            >
                              {t.removeRole}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Category 6: Education */}
          <section className="profile-cat" data-open={openCat === 'education' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'education'}
              aria-controls="pf-cat-education"
              onClick={() => toggleCategory('education')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.educationHeading}</span>
                <span className="profile-cat__summary">{t.catEduSummary(profile.education.length)}</span>
              </span>
              <ChevronIcon open={openCat === 'education'} />
            </button>

            <div id="pf-cat-education" className="profile-cat__body" hidden={openCat !== 'education'}>
              <div className="profile-cat__subbar">
                <button type="button" className="btn btn--quiet btn--compact" onClick={addEducation}>
                  + {t.addEducation}
                </button>
              </div>

              {profile.education.length === 0 ? (
                <p className="empty-record">{t.emptyEducation}</p>
              ) : (
                <div className="profile-subitems">
                  {profile.education.map((edu, idx) => {
                    const itemKey = edu.id || `edu-${idx}`;
                    const isItemOpen = openEduKey === itemKey;
                    const degreeLine = [edu.degree?.trim(), edu.field?.trim()].filter(Boolean).join(' · ');
                    return (
                      <div key={itemKey} className="profile-subitem" data-open={isItemOpen ? 'true' : undefined}>
                        <button
                          type="button"
                          className="profile-subitem__trigger"
                          aria-expanded={isItemOpen}
                          onClick={() => setOpenEduKey(isItemOpen ? null : itemKey)}
                        >
                          <span className="profile-subitem__copy">
                            <span className="profile-subitem__title">
                              {degreeLine || edu.institution?.trim() || t.untitledEdu}
                            </span>
                            <span className="profile-subitem__sub">
                              {[edu.institution?.trim(), edu.endDate?.trim()].filter(Boolean).join(' · ') || t.institution}
                            </span>
                          </span>
                          <ChevronIcon open={isItemOpen} />
                        </button>

                        <div className="profile-subitem__body" hidden={!isItemOpen}>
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
                              className="btn btn--quiet btn--compact btn--danger"
                              onClick={() => removeEducation(idx)}
                            >
                              {t.removeEducation}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Category 7: Projects */}
          <section className="profile-cat" data-open={openCat === 'projects' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'projects'}
              aria-controls="pf-cat-projects"
              onClick={() => toggleCategory('projects')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.projectsHeading}</span>
                <span className="profile-cat__summary">
                  {t.catProjectsSummary((profile.projects || []).length)}
                </span>
              </span>
              <ChevronIcon open={openCat === 'projects'} />
            </button>

            <div id="pf-cat-projects" className="profile-cat__body" hidden={openCat !== 'projects'}>
              <div className="profile-cat__subbar">
                <button type="button" className="btn btn--quiet btn--compact" onClick={addProject}>
                  + {t.addProject}
                </button>
              </div>

              {(profile.projects || []).length === 0 ? (
                <p className="empty-record">{t.emptyProjects}</p>
              ) : (
                <div className="profile-subitems">
                  {(profile.projects || []).map((proj, idx) => {
                    const itemKey = proj.id || `prj-${idx}`;
                    const isItemOpen = openProjKey === itemKey;
                    return (
                      <div
                        key={itemKey}
                        className={[
                          'profile-subitem',
                          draggedProjIdx === idx ? 'is-dragging' : '',
                          dragOverProjIdx === idx && draggedProjIdx !== idx ? 'is-drag-over' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        data-open={isItemOpen ? 'true' : undefined}
                        onDragOver={(e) => {
                          if (draggedProjIdx === null) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverProjIdx !== idx) {
                            setDragOverProjIdx(idx);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedProjIdx !== null && draggedProjIdx !== idx) {
                            reorderProject(draggedProjIdx, idx);
                          }
                          setDraggedProjIdx(null);
                          setDragOverProjIdx(null);
                        }}
                      >
                        <div
                          className="profile-subitem__drag-row"
                          draggable
                          onDragStart={(e) => {
                            setDraggedProjIdx(idx);
                            setDragOverProjIdx(idx);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', String(idx));
                          }}
                          onDragEnd={() => {
                            setDraggedProjIdx(null);
                            setDragOverProjIdx(null);
                          }}
                        >
                          <span
                            className="profile-subitem__grip"
                            title={t.dragToReorder}
                            aria-hidden="true"
                          >
                            <svg
                              width="14"
                              height="14"
                              viewBox="0 0 16 16"
                              fill="currentColor"
                            >
                              <circle cx="5.5" cy="3.5" r="1.25" />
                              <circle cx="10.5" cy="3.5" r="1.25" />
                              <circle cx="5.5" cy="8" r="1.25" />
                              <circle cx="10.5" cy="8" r="1.25" />
                              <circle cx="5.5" cy="12.5" r="1.25" />
                              <circle cx="10.5" cy="12.5" r="1.25" />
                            </svg>
                          </span>
                          <button
                            type="button"
                            className="profile-subitem__trigger"
                            aria-expanded={isItemOpen}
                            onClick={() => setOpenProjKey(isItemOpen ? null : itemKey)}
                          >
                            <span className="profile-subitem__copy">
                              <span className="profile-subitem__title">
                                {proj.name?.trim() || t.untitledProject}
                              </span>
                              <span className="profile-subitem__sub">
                                {[proj.role?.trim(), proj.url?.trim()].filter(Boolean).join(' · ') ||
                                  t.projectRole}
                              </span>
                            </span>
                            <ChevronIcon open={isItemOpen} />
                          </button>
                        </div>

                        <div className="profile-subitem__body" hidden={!isItemOpen}>
                          <div className="form-grid-3">
                            <div className="field-box">
                              <label htmlFor={`prj-name-${idx}`}>{t.projectName}</label>
                              <input
                                id={`prj-name-${idx}`}
                                type="text"
                                value={proj.name}
                                onChange={(e) => updateProject(idx, { name: e.target.value })}
                              />
                            </div>
                            <div className="field-box">
                              <label htmlFor={`prj-role-${idx}`}>{t.projectRole}</label>
                              <input
                                id={`prj-role-${idx}`}
                                type="text"
                                value={proj.role}
                                onChange={(e) => updateProject(idx, { role: e.target.value })}
                              />
                            </div>
                            <div className="field-box">
                              <label htmlFor={`prj-url-${idx}`}>{t.projectUrl}</label>
                              <input
                                id={`prj-url-${idx}`}
                                type="text"
                                placeholder="https://..."
                                value={proj.url}
                                onChange={(e) => updateProject(idx, { url: e.target.value })}
                              />
                            </div>
                          </div>
                          <div className="field-box field-box--area">
                            <label htmlFor={`prj-hl-${idx}`}>{t.projectHighlights}</label>
                            <textarea
                              id={`prj-hl-${idx}`}
                              rows={3}
                              value={(proj.highlights || []).join('\n')}
                              onChange={(e) =>
                                updateProject(idx, {
                                  highlights: e.target.value.split('\n'),
                                })
                              }
                            />
                          </div>
                          <div className="record-block__foot">
                            <div className="record-block__reorder">
                              <button
                                type="button"
                                className="btn btn--quiet btn--compact"
                                disabled={idx === 0}
                                onClick={() => moveProject(idx, -1)}
                              >
                                ↑ {t.moveUp}
                              </button>
                              <button
                                type="button"
                                className="btn btn--quiet btn--compact"
                                disabled={idx === (profile.projects || []).length - 1}
                                onClick={() => moveProject(idx, 1)}
                              >
                                ↓ {t.moveDown}
                              </button>
                            </div>
                            <button
                              type="button"
                              className="btn btn--quiet btn--compact btn--danger"
                              onClick={() => removeProject(idx)}
                            >
                              {t.removeProject}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Category 8: Languages */}
          <section className="profile-cat" data-open={openCat === 'languages' ? 'true' : undefined}>
            <button
              type="button"
              className="profile-cat__trigger"
              aria-expanded={openCat === 'languages'}
              aria-controls="pf-cat-languages"
              onClick={() => toggleCategory('languages')}
            >
              <span className="profile-cat__icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              </span>
              <span className="profile-cat__meta">
                <span className="profile-cat__title">{t.languagesHeading}</span>
                <span className="profile-cat__summary">
                  {t.catLanguagesSummary((profile.languages || []).length)}
                </span>
              </span>
              <ChevronIcon open={openCat === 'languages'} />
            </button>

            <div id="pf-cat-languages" className="profile-cat__body" hidden={openCat !== 'languages'}>
              <div className="profile-cat__subbar">
                <button type="button" className="btn btn--quiet btn--compact" onClick={addLanguage}>
                  + {t.addLanguage}
                </button>
              </div>

              {(profile.languages || []).length === 0 ? (
                <p className="empty-record">{t.emptyLanguages}</p>
              ) : (
                <div className="profile-subitems">
                  {(profile.languages || []).map((lang, idx) => (
                    <div key={`lang-${idx}`} className="profile-subitem" data-open="true">
                      <div className="profile-subitem__body">
                        <div className="form-grid-2">
                          <div className="field-box">
                            <label htmlFor={`lang-name-${idx}`}>{t.languageName}</label>
                            <input
                              id={`lang-name-${idx}`}
                              type="text"
                              placeholder={t.languageNamePlaceholder}
                              value={lang.language}
                              onChange={(e) => updateLanguage(idx, { language: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`lang-prof-${idx}`}>{t.languageProficiency}</label>
                            <input
                              id={`lang-prof-${idx}`}
                              type="text"
                              placeholder={t.languageProficiencyPlaceholder}
                              value={lang.proficiency}
                              onChange={(e) => updateLanguage(idx, { proficiency: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="record-block__foot">
                          <span />
                          <button
                            type="button"
                            className="btn btn--quiet btn--compact btn--danger"
                            onClick={() => removeLanguage(idx)}
                          >
                            {t.removeLanguage}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Sticky Save Bar when dirty (always reachable without scrolling) */}
        <div className={dirty ? 'profile-save-bar is-dirty' : 'profile-save-bar'}>
          {dirty && <span className="profile-save-bar__hint">{t.unsavedChanges}</span>}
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
        mode="upload"
        state={uploadOverlay}
        locale={locale}
        error={uploadOverlayError}
        onDismiss={() => {
          setUploadOverlay('idle');
          setUploadOverlayError(null);
          setUploading(false);
        }}
      />
    </div>
  );
}
