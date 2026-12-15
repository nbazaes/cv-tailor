import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildModalErrorFromApi,
  buildModalErrorFromCatch,
  type ModalErrorInfo,
} from '../lib/ai-errors';
import { detectSkillBridges } from '../lib/ats-matcher';
import { buildPreApplyWarnings, computeCvDiff } from '../lib/cv-diff';
import {
  CV_ACCENT_PRESETS,
  CV_TEMPLATE_IDS,
  CV_TEMPLATES,
  normalizeAccentHex,
  resolveCvTemplateAppearance,
  resolveCvTemplateId,
  type CvTemplateId,
} from '../lib/cv-templates';
import { getMessages, type Locale } from '../lib/i18n';
import { getMatchScorePhrase } from '../lib/match-score';
import { useReducedMotion } from '../lib/motion';
import ApplicationQaChat from './ApplicationQaChat';
import BastingSpinner from './BastingSpinner';
import TailoringOverlay, { type TailoringOverlayState } from './TailoringOverlay';
import type {
  EducationItem,
  LanguageItem,
  MasterProfile,
  ProjectItem,
  SectionHeadings,
  SkillClaimItem,
  SkillClaimLevel,
  TailoredCV,
  WorkExperience,
} from '../types/cv';

function normalizeTailoredCv(raw: TailoredCV): TailoredCV {
  return {
    ...raw,
    contact: {
      fullName: raw.contact?.fullName ?? '',
      headline: raw.contact?.headline ?? '',
      email: raw.contact?.email ?? '',
      phone: raw.contact?.phone ?? '',
      location: raw.contact?.location ?? '',
      linkedinUrl: raw.contact?.linkedinUrl ?? '',
      portfolioUrl: raw.contact?.portfolioUrl ?? '',
    },
    headings: {
      summary: raw.headings?.summary ?? '',
      experience: raw.headings?.experience ?? '',
      education: raw.headings?.education ?? '',
      skills: raw.headings?.skills ?? '',
      projects: raw.headings?.projects ?? '',
      certifications: raw.headings?.certifications ?? '',
      languages: raw.headings?.languages ?? '',
    },
    summary: raw.summary ?? '',
    experience: Array.isArray(raw.experience)
      ? raw.experience.map((exp, i) => ({
          id: exp.id || `exp-${i}`,
          company: exp.company ?? '',
          role: exp.role ?? '',
          location: exp.location ?? '',
          startDate: exp.startDate ?? '',
          endDate: exp.endDate ?? '',
          current: Boolean(exp.current),
          highlights: Array.isArray(exp.highlights) ? exp.highlights : [],
        }))
      : [],
    projects: Array.isArray(raw.projects)
      ? raw.projects.map((prj, i) => ({
          id: prj.id || `prj-${i}`,
          name: prj.name ?? '',
          role: prj.role ?? '',
          url: prj.url ?? '',
          highlights: Array.isArray(prj.highlights) ? prj.highlights : [],
        }))
      : [],
    education: Array.isArray(raw.education)
      ? raw.education.map((edu, i) => ({
          id: edu.id || `edu-${i}`,
          institution: edu.institution ?? '',
          degree: edu.degree ?? '',
          field: edu.field ?? '',
          location: edu.location ?? '',
          startDate: edu.startDate ?? '',
          endDate: edu.endDate ?? '',
          details: edu.details ?? '',
        }))
      : [],
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    certifications: Array.isArray(raw.certifications) ? raw.certifications : [],
    languages: Array.isArray(raw.languages)
      ? raw.languages.map((lang) => ({
          language: lang.language ?? '',
          proficiency: lang.proficiency ?? '',
        }))
      : [],
  };
}

function moveListItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= items.length) return items;
  const copy = [...items];
  const [moved] = copy.splice(index, 1);
  if (moved === undefined) return items;
  copy.splice(target, 0, moved);
  return copy;
}

type WorkbenchTab = 'edit' | 'preview' | 'ats' | 'chat';

function ArrowUpIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5" />
      <path d="m5 12 7-7 7 7" />
    </svg>
  );
}

function ArrowDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg className="editor-section__chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

interface Props {
  tailoredId: string;
  initialData: TailoredCV;
  masterProfile?: MasterProfile | null;
  jobDescription?: string;
  isPro?: boolean;
  locale?: Locale;
}

export default function TailoredCvWorkspace({
  tailoredId,
  initialData,
  masterProfile = null,
  jobDescription = '',
  isPro = false,
  locale = 'en',
}: Props) {
  const t = getMessages(locale).workspace;

  const [cv, setCv] = useState<TailoredCV>(() => normalizeTailoredCv(initialData));
  const [skillsText, setSkillsText] = useState((initialData.skills || []).join(', '));
  const [certsText, setCertsText] = useState((initialData.certifications || []).join('\n'));
  const [saving, setSaving] = useState(false);
  const [refining, setRefining] = useState(false);
  const [refineOverlay, setRefineOverlay] = useState<TailoringOverlayState>('idle');
  const [refineOverlayError, setRefineOverlayError] = useState<ModalErrorInfo | null>(null);
  const [refinePrevScore, setRefinePrevScore] = useState<number | undefined>(undefined);
  const [refineNextScore, setRefineNextScore] = useState<number | undefined>(undefined);
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Missing-skills & forgotten-experience AI refinement prompt state
  const [skillLevels, setSkillLevels] = useState<Record<string, SkillClaimLevel>>({});
  const [additionalContext, setAdditionalContext] = useState('');
  const [saveToProfile, setSaveToProfile] = useState(true);
  const [gapPromptExpanded, setGapPromptExpanded] = useState(
    Boolean(initialData.missingKeywords && initialData.missingKeywords.length > 0)
  );
  const [gapError, setGapError] = useState('');
  const [highlightDiff, setHighlightDiff] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('edit');
  const [proTemplatePrompt, setProTemplatePrompt] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || activeTab !== 'preview') return;
    const mq = window.matchMedia('(min-width: 60.0625rem)');
    const syncDesktop = () => {
      if (mq.matches) setActiveTab('edit');
    };
    syncDesktop();
    mq.addEventListener('change', syncDesktop);
    return () => mq.removeEventListener('change', syncDesktop);
  }, [activeTab]);

  const cvIsSpanish = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const presentLabel = cvIsSpanish ? 'Actualidad' : 'Present';
  const degreeSeparator = cvIsSpanish ? ' en ' : ' in ';

  const clampedScore = Math.max(0, Math.min(100, Math.round(cv.atsMatchScore || 0)));
  const reducedMotion = useReducedMotion();
  const [meterPercent, setMeterPercent] = useState(0);
  const [displayScore, setDisplayScore] = useState(clampedScore);
  const [refinedFlash, setRefinedFlash] = useState(false);
  const prevScoreRef = useRef(clampedScore);
  const refineTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (refineTimerRef.current !== null) {
        window.clearTimeout(refineTimerRef.current);
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setMeterPercent(clampedScore);
      setDisplayScore(clampedScore);
      prevScoreRef.current = clampedScore;
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      setMeterPercent(clampedScore);
    });

    const fromScore = prevScoreRef.current;
    const toScore = clampedScore;
    prevScoreRef.current = toScore;

    if (fromScore === toScore) {
      setDisplayScore(toScore);
      return () => window.cancelAnimationFrame(frameId);
    }

    const duration = 460;
    const start = performance.now();
    let countRaf = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplayScore(Math.round(fromScore + (toScore - fromScore) * eased));
      if (progress < 1) {
        countRaf = window.requestAnimationFrame(step);
      }
    };
    countRaf = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(frameId);
      if (countRaf) window.cancelAnimationFrame(countRaf);
    };
  }, [clampedScore, reducedMotion]);

  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  const markDirty = (updater: (prev: TailoredCV) => TailoredCV) => {
    setCv(updater);
    setDirty(true);
    setStatusMsg('');
  };

  const updateHeading = (key: keyof SectionHeadings, value: string) => {
    markDirty((prev) => ({
      ...prev,
      headings: { ...prev.headings, [key]: value },
    }));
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
    markDirty((prev) => ({ ...prev, experience: [next, ...prev.experience] }));
  };

  const updateExperience = (index: number, patch: Partial<WorkExperience>) => {
    markDirty((prev) => ({
      ...prev,
      experience: prev.experience.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeExperience = (index: number) => {
    markDirty((prev) => ({
      ...prev,
      experience: prev.experience.filter((_, i) => i !== index),
    }));
  };

  const moveExperience = (index: number, delta: -1 | 1) => {
    markDirty((prev) => ({
      ...prev,
      experience: moveListItem(prev.experience, index, delta),
    }));
  };

  const addProject = () => {
    const next: ProjectItem = {
      id: `prj-${Date.now()}`,
      name: '',
      role: '',
      url: '',
      highlights: [''],
    };
    markDirty((prev) => ({ ...prev, projects: [next, ...prev.projects] }));
  };

  const updateProject = (index: number, patch: Partial<ProjectItem>) => {
    markDirty((prev) => ({
      ...prev,
      projects: prev.projects.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeProject = (index: number) => {
    markDirty((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== index),
    }));
  };

  const moveProject = (index: number, delta: -1 | 1) => {
    markDirty((prev) => ({
      ...prev,
      projects: moveListItem(prev.projects, index, delta),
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
    markDirty((prev) => ({ ...prev, education: [next, ...prev.education] }));
  };

  const updateEducation = (index: number, patch: Partial<EducationItem>) => {
    markDirty((prev) => ({
      ...prev,
      education: prev.education.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeEducation = (index: number) => {
    markDirty((prev) => ({
      ...prev,
      education: prev.education.filter((_, i) => i !== index),
    }));
  };

  const moveEducation = (index: number, delta: -1 | 1) => {
    markDirty((prev) => ({
      ...prev,
      education: moveListItem(prev.education, index, delta),
    }));
  };

  const addLanguage = () => {
    const next: LanguageItem = { language: '', proficiency: '' };
    markDirty((prev) => ({ ...prev, languages: [...prev.languages, next] }));
  };

  const updateLanguage = (index: number, patch: Partial<LanguageItem>) => {
    markDirty((prev) => ({
      ...prev,
      languages: prev.languages.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  };

  const removeLanguage = (index: number) => {
    markDirty((prev) => ({
      ...prev,
      languages: prev.languages.filter((_, i) => i !== index),
    }));
  };

  const moveLanguage = (index: number, delta: -1 | 1) => {
    markDirty((prev) => ({
      ...prev,
      languages: moveListItem(prev.languages, index, delta),
    }));
  };

  const setLevelForSkill = (skill: string, level: SkillClaimLevel) => {
    setGapError('');
    setSkillLevels((prev) => ({
      ...prev,
      [skill]: level,
    }));
  };

  const runRefineMissing = async () => {
    setGapError('');
    setErrorMsg('');
    setRefineOverlayError(null);

    const activeClaims: SkillClaimItem[] = Object.entries(skillLevels)
      .filter(([, level]) => level === 'proficient' || level === 'learning')
      .map(([skill, level]) => ({
        skill,
        level: level as 'proficient' | 'learning',
      }));

    if (activeClaims.length === 0 && !additionalContext.trim()) {
      setGapError(t.gapValidationError);
      return;
    }

    const previousScore = cv.atsMatchScore;
    setRefinePrevScore(previousScore);
    setRefineNextScore(undefined);
    setRefining(true);
    setRefineOverlay('running');
    setStatusMsg(t.gapSubmittingBtn);

    try {
      const res = await fetch(`/api/tailor/${tailoredId}/refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillClaims: activeClaims,
          claimedSkills: activeClaims
            .filter((c) => c.level === 'proficient')
            .map((c) => c.skill),
          additionalContext: additionalContext.trim(),
          saveToProfile,
          onePage: Boolean(cv.onePage),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        record?: { tailored_data: TailoredCV };
        profileUpdated?: boolean;
        error?: string;
        errorTitle?: string;
        errorHint?: string;
        code?: string;
        retryable?: boolean;
      } | null;
      if (!res.ok || !data?.record) {
        const modalErr = buildModalErrorFromApi(data, res.status, locale);
        setRefining(false);
        setGapError(modalErr.message);
        setStatusMsg('');
        setRefineOverlayError(modalErr);
        setRefineOverlay('error');
        return;
      }

      const nextCv = normalizeTailoredCv(data.record.tailored_data);
      setCv(nextCv);
      setSkillsText((nextCv.skills || []).join(', '));
      setCertsText((nextCv.certifications || []).join('\n'));
      setSkillLevels({});
      setAdditionalContext('');
      setDirty(false);
      setRefineNextScore(nextCv.atsMatchScore);
      setRefineOverlay('success');
      if (!nextCv.missingKeywords || nextCv.missingKeywords.length === 0) {
        setGapPromptExpanded(false);
      }
      setStatusMsg(
        data.profileUpdated
          ? t.gapSuccessWithProfile(previousScore, nextCv.atsMatchScore)
          : t.gapSuccessCvOnly(previousScore, nextCv.atsMatchScore)
      );
      const holdMs = reducedMotion ? 650 : 1150;
      if (refineTimerRef.current !== null) {
        window.clearTimeout(refineTimerRef.current);
      }
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      refineTimerRef.current = window.setTimeout(() => {
        refineTimerRef.current = null;
        setRefineOverlay('idle');
        setRefining(false);
        setRefinedFlash(true);
        flashTimerRef.current = window.setTimeout(() => {
          flashTimerRef.current = null;
          setRefinedFlash(false);
        }, 480);
      }, holdMs);
    } catch (err) {
      const modalErr = buildModalErrorFromCatch(err, locale);
      setRefining(false);
      setGapError(modalErr.message);
      setStatusMsg('');
      setRefineOverlayError(modalErr);
      setRefineOverlay('error');
    }
  };

  const handleRefineMissing = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await runRefineMissing();
  };

  const saveChanges = async (): Promise<boolean> => {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg(t.regeneratingStatus);

    const updatedPayload: TailoredCV = {
      ...cv,
      experience: cv.experience.map((exp) => ({
        ...exp,
        highlights: exp.highlights.map((h) => h.trim()).filter(Boolean),
      })),
      projects: cv.projects.map((prj) => ({
        ...prj,
        highlights: prj.highlights.map((h) => h.trim()).filter(Boolean),
      })),
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      certifications: certsText
        .split('\n')
        .map((c) => c.trim())
        .filter(Boolean),
      languages: cv.languages.filter(
        (lang) => Boolean(lang.language.trim()) || Boolean(lang.proficiency.trim())
      ),
    };

    try {
      const res = await fetch(`/api/tailor/${tailoredId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tailoredData: updatedPayload }),
      });
      const data = (await res.json()) as {
        record: { tailored_data: TailoredCV };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || t.saveFailed);
      }
      const savedCv = normalizeTailoredCv(data.record.tailored_data);
      setCv(savedCv);
      setSkillsText(savedCv.skills.join(', '));
      setCertsText(savedCv.certifications.join('\n'));
      setDirty(false);
      setStatusMsg(t.savedStatus);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.saveFailed);
      setStatusMsg('');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const activeTemplateId: CvTemplateId = isPro ? resolveCvTemplateId(cv.template) : 'classic';
  const activeTemplateAppearance = resolveCvTemplateAppearance(
    activeTemplateId,
    isPro ? cv.accentColor : undefined
  );

  const handleSelectTemplate = (templateId: CvTemplateId) => {
    if (!isPro && CV_TEMPLATES[templateId].proOnly) {
      setProTemplatePrompt(true);
      return;
    }
    setProTemplatePrompt(false);
    markDirty((prev) => ({
      ...prev,
      template: templateId,
      accentColor: CV_TEMPLATES[templateId].supportsAccentColor
        ? prev.accentColor || CV_TEMPLATES[templateId].defaultAccentHex
        : undefined,
    }));
  };

  const handleSelectAccentColor = (hex: string) => {
    if (!isPro) {
      setProTemplatePrompt(true);
      return;
    }
    const safeHex = normalizeAccentHex(hex);
    if (!safeHex) return;
    markDirty((prev) => ({
      ...prev,
      accentColor: safeHex,
    }));
  };

  const handleDownload = async (format: 'pdf' | 'docx') => {
    if (dirty) {
      const ok = await saveChanges();
      if (!ok) return;
    }
    const params = new URLSearchParams({ format });
    if (isPro) {
      params.set('template', activeTemplateId);
      if (activeTemplateAppearance.supportsAccentColor && activeTemplateAppearance.accentHex) {
        params.set('accent', activeTemplateAppearance.accentHex.replace(/^#/, ''));
      }
    }
    window.location.href = `/api/tailor/${tailoredId}/download?${params.toString()}`;
  };

  const busy = saving || refining;
  const breakdown = cv.atsBreakdown;

  const { bridges, requiredMissingRest, preferredMissingRest, legacyMissingRest } = useMemo(() => {
    const fallbackBreakdown =
      breakdown ||
      (cv.missingKeywords?.length
        ? {
            score: cv.atsMatchScore,
            requiredMatched: cv.matchedKeywords || [],
            requiredMissing: cv.missingKeywords || [],
            preferredMatched: [],
            preferredMissing: [],
            contextMentions: [],
          }
        : undefined);

    const resolvedBridges =
      cv.suggestedBridges && cv.suggestedBridges.length > 0
        ? cv.suggestedBridges
        : fallbackBreakdown && masterProfile
          ? detectSkillBridges({ breakdown: fallbackBreakdown, masterProfile })
          : [];

    const bridgeSkillSet = new Set(resolvedBridges.map((b) => b.missingTerm));
    return {
      bridges: resolvedBridges,
      requiredMissingRest: (breakdown?.requiredMissing || []).filter(
        (s) => !bridgeSkillSet.has(s)
      ),
      preferredMissingRest: (breakdown?.preferredMissing || []).filter(
        (s) => !bridgeSkillSet.has(s)
      ),
      legacyMissingRest: breakdown
        ? []
        : (cv.missingKeywords || []).filter((s) => !bridgeSkillSet.has(s)),
    };
  }, [
    breakdown,
    cv.atsMatchScore,
    cv.matchedKeywords,
    cv.missingKeywords,
    cv.suggestedBridges,
    masterProfile,
  ]);

  const diffReport = useMemo(
    () => computeCvDiff(masterProfile, cv, locale),
    [masterProfile, cv, locale]
  );

  const preApplyWarnings = useMemo(
    () =>
      buildPreApplyWarnings({
        masterProfile,
        cv,
        jobDescription,
        locale,
      }),
    [masterProfile, cv, jobDescription, locale]
  );

  const hasMissingKeywords = Boolean(cv.missingKeywords && cv.missingKeywords.length > 0);
  const showGapPanel = hasMissingKeywords || gapPromptExpanded;
  const atsAttentionCount = (cv.missingKeywords?.length || 0) + preApplyWarnings.length;

  const renderSkillLevelRow = (
    skill: string,
    evidence?: string[],
    isBridge?: boolean
  ) => {
    const activeLevel: SkillClaimLevel = skillLevels[skill] || 'none';
    return (
      <div
        key={skill}
        className={isBridge ? 'skill-claim-row skill-claim-row--bridge' : 'skill-claim-row'}
      >
        <div className="skill-claim-row__info">
          <strong>{skill}</strong>
          {evidence && evidence.length > 0 && (
            <span className="skill-claim-row__evidence">
              {t.gapEvidencePrefix}
              {evidence.join(', ')}
            </span>
          )}
        </div>
        <div className="skill-levels" role="group" aria-label={skill}>
          <button
            type="button"
            disabled={busy}
            aria-pressed={activeLevel === 'none'}
            className={
              activeLevel === 'none' ? 'skill-levels__btn is-none' : 'skill-levels__btn'
            }
            onClick={() => setLevelForSkill(skill, 'none')}
          >
            {t.gapLevelNone}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={activeLevel === 'learning'}
            className={
              activeLevel === 'learning'
                ? 'skill-levels__btn is-learning'
                : 'skill-levels__btn'
            }
            onClick={() => setLevelForSkill(skill, 'learning')}
          >
            {t.gapLevelLearning}
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={activeLevel === 'proficient'}
            className={
              activeLevel === 'proficient'
                ? 'skill-levels__btn is-proficient'
                : 'skill-levels__btn'
            }
            onClick={() => setLevelForSkill(skill, 'proficient')}
          >
            {t.gapLevelProficient}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="workspace-stack workspace-stack--compact">
      <div className="export-bar export-bar--calm">
        <div className="export-bar__meta">
          <button
            type="button"
            className={
              clampedScore >= 80
                ? 'badge badge--ready badge--interactive'
                : 'badge badge--interactive'
            }
            aria-label={t.atsScoreJumpAria}
            onClick={() => setActiveTab('ats')}
          >
            {t.atsMatch} <strong className="num">{displayScore}%</strong>
          </button>
          {cv.onePage && <span className="badge">{t.onePageBadge}</span>}
          <span className="export-bar__role">
            {cv.targetJobTitle}
            {cv.targetCompany ? `, ${cv.targetCompany}` : ''}
          </span>
        </div>

        <div className="export-bar__actions">
          {dirty && (
            <button
              type="button"
              className="btn btn--quiet btn--compact dirty-save-btn"
              disabled={busy}
              onClick={() => void saveChanges()}
            >
              <BastingSpinner active={saving} />
              <span>{saving ? t.savingBtn : t.saveEditsBtn}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn--quiet btn--compact"
            disabled={busy}
            onClick={() => void handleDownload('docx')}
          >
            {t.downloadDocx}
          </button>
          <button
            type="button"
            className="btn btn--primary btn--compact"
            disabled={busy}
            onClick={() => void handleDownload('pdf')}
          >
            {t.downloadPdf}
          </button>
        </div>
      </div>

      {(statusMsg || errorMsg) && (
        <p
          className={errorMsg ? 'field-help field-help--error' : 'field-help'}
          role={errorMsg ? 'alert' : 'status'}
          aria-live={errorMsg ? 'assertive' : 'polite'}
        >
          {errorMsg || statusMsg}
        </p>
      )}

      <div className="tailor-split" data-mobile-view={activeTab === 'preview' ? 'preview' : 'editor'}>
        <div className="tailor-editor">
          <div className="seg workbench-tabs" role="tablist" aria-label={t.tabsAria}>
            <button
              type="button"
              role="tab"
              id="wb-tab-edit"
              aria-selected={activeTab === 'edit'}
              aria-controls="wb-panel-edit"
              className={activeTab === 'edit' ? 'seg__btn is-active' : 'seg__btn'}
              onClick={() => setActiveTab('edit')}
            >
              {t.tabEdit}
            </button>
            <button
              type="button"
              role="tab"
              id="wb-tab-preview"
              aria-selected={activeTab === 'preview'}
              aria-controls="wb-panel-preview"
              className={
                activeTab === 'preview'
                  ? 'seg__btn seg__btn--mobile-only is-active'
                  : 'seg__btn seg__btn--mobile-only'
              }
              onClick={() => setActiveTab('preview')}
            >
              {t.tabPreview}
            </button>
            <button
              type="button"
              role="tab"
              id="wb-tab-ats"
              aria-selected={activeTab === 'ats'}
              aria-controls="wb-panel-ats"
              className={activeTab === 'ats' ? 'seg__btn is-active' : 'seg__btn'}
              onClick={() => setActiveTab('ats')}
            >
              <span>{t.tabAts}</span>
              {atsAttentionCount > 0 && (
                <span className="workbench-tabs__count num">{atsAttentionCount}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              id="wb-tab-chat"
              aria-selected={activeTab === 'chat'}
              aria-controls="wb-panel-chat"
              className={activeTab === 'chat' ? 'seg__btn is-active' : 'seg__btn'}
              onClick={() => setActiveTab('chat')}
            >
              {t.tabChat}
            </button>
          </div>

          <div
            id="wb-panel-edit"
            role="tabpanel"
            aria-labelledby="wb-tab-edit"
            hidden={activeTab !== 'edit'}
            className="workbench-panel"
          >
            <div className="workbench-options">
              <label className="check-inline">
                <input
                  type="checkbox"
                  checked={Boolean(cv.onePage)}
                  disabled={busy}
                  onChange={(e) =>
                    markDirty((prev) => ({
                      ...prev,
                      onePage: e.target.checked,
                    }))
                  }
                />
                <span>{t.onePageToggle}</span>
              </label>
              {diffReport.hasAnyChange && (
                <label className="check-inline">
                  <input
                    type="checkbox"
                    checked={highlightDiff}
                    onChange={(e) => setHighlightDiff(e.target.checked)}
                  />
                  <span>{t.highlightDiffToggle}</span>
                </label>
              )}
            </div>

            <div className="editor-sections">
              <details className="editor-section">
                <summary className="editor-section__summary">
                  <span className="editor-section__title">{t.contactSectionTitle}</span>
                  <span className="editor-section__meta">
                    <PlusIcon />
                  </span>
                </summary>
              <div className="editor-section__body">
                <div className="form-grid-2">
                  <div className="field-box">
                    <label htmlFor="te-fullname">{t.fullNameLabel}</label>
                    <input
                      id="te-fullname"
                      type="text"
                      disabled={busy}
                      value={cv.contact.fullName}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, fullName: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="te-headline">{t.tailoredHeadline}</label>
                    <input
                      id="te-headline"
                      type="text"
                      disabled={busy}
                      value={cv.contact.headline}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, headline: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="te-email">{t.emailLabel}</label>
                    <input
                      id="te-email"
                      type="email"
                      disabled={busy}
                      value={cv.contact.email}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, email: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="te-phone">{t.phoneLabel}</label>
                    <input
                      id="te-phone"
                      type="tel"
                      disabled={busy}
                      value={cv.contact.phone}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, phone: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="te-location">{t.locationLabel}</label>
                    <input
                      id="te-location"
                      type="text"
                      disabled={busy}
                      value={cv.contact.location}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, location: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="field-box">
                    <label htmlFor="te-linkedin">{t.linkedinLabel}</label>
                    <input
                      id="te-linkedin"
                      type="text"
                      disabled={busy}
                      value={cv.contact.linkedinUrl}
                      onChange={(e) =>
                        markDirty((prev) => ({
                          ...prev,
                          contact: { ...prev.contact, linkedinUrl: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
                <div className="field-box">
                  <label htmlFor="te-portfolio">{t.portfolioLabel}</label>
                  <input
                    id="te-portfolio"
                    type="text"
                    disabled={busy}
                    value={cv.contact.portfolioUrl}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        contact: { ...prev.contact, portfolioUrl: e.target.value },
                      }))
                    }
                  />
                </div>
              </div>
            </details>

            <details className="editor-section" open>
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.summary || t.summaryFallback}
                </span>
                <span className="editor-section__meta">
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-summary">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-summary"
                    type="text"
                    disabled={busy}
                    placeholder={t.summaryFallback}
                    value={cv.headings.summary}
                    onChange={(e) => updateHeading('summary', e.target.value)}
                  />
                </div>
                <div className="field-box field-box--area">
                  <label htmlFor="te-summary">{t.summaryContentLabel}</label>
                  <textarea
                    id="te-summary"
                    rows={5}
                    disabled={busy}
                    value={cv.summary}
                    onChange={(e) => markDirty((prev) => ({ ...prev, summary: e.target.value }))}
                  />
                </div>
              </div>
            </details>

            <details className="editor-section">
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.experience || t.experienceFallback}
                </span>
                <span className="editor-section__meta">
                  <span className="badge num">{cv.experience.length}</span>
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-exp">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-exp"
                    type="text"
                    disabled={busy}
                    placeholder={t.experienceFallback}
                    value={cv.headings.experience}
                    onChange={(e) => updateHeading('experience', e.target.value)}
                  />
                </div>
                <div className="ruled record-blocks">
                  {cv.experience.length === 0 ? (
                    <p className="empty-record">{t.emptyExperience}</p>
                  ) : (
                    cv.experience.map((exp, idx) => (
                      <div key={exp.id || idx} className="record-block">
                        <div className="form-grid-2">
                          <div className="field-box">
                            <label htmlFor={`te-exp-role-${idx}`}>{t.roleLabel}</label>
                            <input
                              id={`te-exp-role-${idx}`}
                              type="text"
                              disabled={busy}
                              value={exp.role}
                              onChange={(e) => updateExperience(idx, { role: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-exp-comp-${idx}`}>{t.companyLabel}</label>
                            <input
                              id={`te-exp-comp-${idx}`}
                              type="text"
                              disabled={busy}
                              value={exp.company}
                              onChange={(e) => updateExperience(idx, { company: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-exp-loc-${idx}`}>{t.locationLabel}</label>
                            <input
                              id={`te-exp-loc-${idx}`}
                              type="text"
                              disabled={busy}
                              value={exp.location}
                              onChange={(e) => updateExperience(idx, { location: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-exp-start-${idx}`}>{t.startDateLabel}</label>
                            <input
                              id={`te-exp-start-${idx}`}
                              type="text"
                              disabled={busy}
                              value={exp.startDate}
                              onChange={(e) => updateExperience(idx, { startDate: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="form-grid-2 editor-date-row">
                          <div className="field-box">
                            <label htmlFor={`te-exp-end-${idx}`}>{t.endDateLabel}</label>
                            <input
                              id={`te-exp-end-${idx}`}
                              type="text"
                              disabled={busy || exp.current}
                              placeholder={exp.current ? t.endDateCurrentPlaceholder : ''}
                              value={exp.current ? '' : exp.endDate}
                              onChange={(e) => updateExperience(idx, { endDate: e.target.value })}
                            />
                          </div>
                          <label className="check-inline editor-current-check" htmlFor={`te-exp-cur-${idx}`}>
                            <input
                              id={`te-exp-cur-${idx}`}
                              type="checkbox"
                              disabled={busy}
                              checked={Boolean(exp.current)}
                              onChange={(e) => updateExperience(idx, { current: e.target.checked })}
                            />
                            <span>{t.currentRoleLabel}</span>
                          </label>
                        </div>
                        <div className="field-box field-box--area">
                          <label htmlFor={`te-exp-${idx}`}>{t.bulletsPerLine}</label>
                          <textarea
                            id={`te-exp-${idx}`}
                            rows={4}
                            disabled={busy}
                            value={exp.highlights.join('\n')}
                            onChange={(e) =>
                              updateExperience(idx, { highlights: e.target.value.split('\n') })
                            }
                          />
                        </div>
                        <div className="record-block__foot">
                          <div className="record-block__order">
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === 0}
                              aria-label={t.moveUpAria}
                              onClick={() => moveExperience(idx, -1)}
                            >
<ArrowUpIcon />
                            </button>
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === cv.experience.length - 1}
                              aria-label={t.moveDownAria}
                              onClick={() => moveExperience(idx, 1)}
                            >
<ArrowDownIcon />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet btn--compact"
                            disabled={busy}
                            onClick={() => removeExperience(idx)}
                          >
                            {t.removeItemBtn}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="editor-section__actions">
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    disabled={busy}
                    onClick={addExperience}
                  >
                    {t.addExperienceBtn}
                  </button>
                </div>
              </div>
            </details>

            <details className="editor-section">
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.projects || t.projectsFallback}
                </span>
                <span className="editor-section__meta">
                  <span className="badge num">{cv.projects.length}</span>
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-prj">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-prj"
                    type="text"
                    disabled={busy}
                    placeholder={t.projectsFallback}
                    value={cv.headings.projects}
                    onChange={(e) => updateHeading('projects', e.target.value)}
                  />
                </div>
                <div className="ruled record-blocks">
                  {cv.projects.length === 0 ? (
                    <p className="empty-record">{t.emptyProjects}</p>
                  ) : (
                    cv.projects.map((prj, idx) => (
                      <div key={prj.id || idx} className="record-block">
                        <div className="form-grid-2">
                          <div className="field-box">
                            <label htmlFor={`te-prj-name-${idx}`}>{t.projectNameLabel}</label>
                            <input
                              id={`te-prj-name-${idx}`}
                              type="text"
                              disabled={busy}
                              value={prj.name}
                              onChange={(e) => updateProject(idx, { name: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-prj-role-${idx}`}>{t.projectRoleLabel}</label>
                            <input
                              id={`te-prj-role-${idx}`}
                              type="text"
                              disabled={busy}
                              value={prj.role}
                              onChange={(e) => updateProject(idx, { role: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="field-box">
                          <label htmlFor={`te-prj-url-${idx}`}>{t.projectUrlLabel}</label>
                          <input
                            id={`te-prj-url-${idx}`}
                            type="text"
                            disabled={busy}
                            value={prj.url}
                            onChange={(e) => updateProject(idx, { url: e.target.value })}
                          />
                        </div>
                        <div className="field-box field-box--area">
                          <label htmlFor={`te-prj-hl-${idx}`}>{t.projectHighlightsLabel}</label>
                          <textarea
                            id={`te-prj-hl-${idx}`}
                            rows={3}
                            disabled={busy}
                            value={prj.highlights.join('\n')}
                            onChange={(e) =>
                              updateProject(idx, { highlights: e.target.value.split('\n') })
                            }
                          />
                        </div>
                        <div className="record-block__foot">
                          <div className="record-block__order">
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === 0}
                              aria-label={t.moveUpAria}
                              onClick={() => moveProject(idx, -1)}
                            >
<ArrowUpIcon />
                            </button>
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === cv.projects.length - 1}
                              aria-label={t.moveDownAria}
                              onClick={() => moveProject(idx, 1)}
                            >
<ArrowDownIcon />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet btn--compact"
                            disabled={busy}
                            onClick={() => removeProject(idx)}
                          >
                            {t.removeItemBtn}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="editor-section__actions">
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    disabled={busy}
                    onClick={addProject}
                  >
                    {t.addProjectBtn}
                  </button>
                </div>
              </div>
            </details>

            <details className="editor-section">
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.education || t.educationFallback}
                </span>
                <span className="editor-section__meta">
                  <span className="badge num">{cv.education.length}</span>
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-edu">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-edu"
                    type="text"
                    disabled={busy}
                    placeholder={t.educationFallback}
                    value={cv.headings.education}
                    onChange={(e) => updateHeading('education', e.target.value)}
                  />
                </div>
                <div className="ruled record-blocks">
                  {cv.education.length === 0 ? (
                    <p className="empty-record">{t.emptyEducation}</p>
                  ) : (
                    cv.education.map((edu, idx) => (
                      <div key={edu.id || idx} className="record-block">
                        <div className="form-grid-2">
                          <div className="field-box">
                            <label htmlFor={`te-edu-inst-${idx}`}>{t.institutionLabel}</label>
                            <input
                              id={`te-edu-inst-${idx}`}
                              type="text"
                              disabled={busy}
                              value={edu.institution}
                              onChange={(e) =>
                                updateEducation(idx, { institution: e.target.value })
                              }
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-edu-deg-${idx}`}>{t.degreeLabel}</label>
                            <input
                              id={`te-edu-deg-${idx}`}
                              type="text"
                              disabled={busy}
                              value={edu.degree}
                              onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-edu-field-${idx}`}>{t.fieldLabel}</label>
                            <input
                              id={`te-edu-field-${idx}`}
                              type="text"
                              disabled={busy}
                              value={edu.field}
                              onChange={(e) => updateEducation(idx, { field: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-edu-loc-${idx}`}>{t.locationLabel}</label>
                            <input
                              id={`te-edu-loc-${idx}`}
                              type="text"
                              disabled={busy}
                              value={edu.location}
                              onChange={(e) => updateEducation(idx, { location: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-edu-start-${idx}`}>{t.startDateLabel}</label>
                            <input
                              id={`te-edu-start-${idx}`}
                              type="text"
                              disabled={busy}
                              value={edu.startDate}
                              onChange={(e) => updateEducation(idx, { startDate: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-edu-end-${idx}`}>{t.endDateLabel}</label>
                            <input
                              id={`te-edu-end-${idx}`}
                              type="text"
                              disabled={busy}
                              value={edu.endDate}
                              onChange={(e) => updateEducation(idx, { endDate: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="field-box field-box--area">
                          <label htmlFor={`te-edu-details-${idx}`}>{t.eduDetailsLabel}</label>
                          <textarea
                            id={`te-edu-details-${idx}`}
                            rows={2}
                            disabled={busy}
                            value={edu.details}
                            onChange={(e) => updateEducation(idx, { details: e.target.value })}
                          />
                        </div>
                        <div className="record-block__foot">
                          <div className="record-block__order">
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === 0}
                              aria-label={t.moveUpAria}
                              onClick={() => moveEducation(idx, -1)}
                            >
<ArrowUpIcon />
                            </button>
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === cv.education.length - 1}
                              aria-label={t.moveDownAria}
                              onClick={() => moveEducation(idx, 1)}
                            >
<ArrowDownIcon />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet btn--compact"
                            disabled={busy}
                            onClick={() => removeEducation(idx)}
                          >
                            {t.removeItemBtn}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="editor-section__actions">
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    disabled={busy}
                    onClick={addEducation}
                  >
                    {t.addEducationBtn}
                  </button>
                </div>
              </div>
            </details>

            <details className="editor-section">
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.skills || t.skillsFallback}
                </span>
                <span className="editor-section__meta">
                  <span className="badge num">
                    {skillsText.split(',').map((s) => s.trim()).filter(Boolean).length}
                  </span>
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-skills">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-skills"
                    type="text"
                    disabled={busy}
                    placeholder={t.skillsFallback}
                    value={cv.headings.skills}
                    onChange={(e) => updateHeading('skills', e.target.value)}
                  />
                </div>
                <div className="field-box field-box--area">
                  <label htmlFor="te-skills">
                    {cv.headings.skills || t.skillsFallback} ({t.commaSeparated})
                  </label>
                  <textarea
                    id="te-skills"
                    rows={3}
                    disabled={busy}
                    value={skillsText}
                    onChange={(e) => {
                      setSkillsText(e.target.value);
                      setDirty(true);
                      setStatusMsg('');
                    }}
                  />
                </div>
              </div>
            </details>

            <details className="editor-section">
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.certifications || t.certificationsFallback}
                </span>
                <span className="editor-section__meta">
                  <span className="badge num">
                    {certsText.split('\n').map((c) => c.trim()).filter(Boolean).length}
                  </span>
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-certs">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-certs"
                    type="text"
                    disabled={busy}
                    placeholder={t.certificationsFallback}
                    value={cv.headings.certifications}
                    onChange={(e) => updateHeading('certifications', e.target.value)}
                  />
                </div>
                <div className="field-box field-box--area">
                  <label htmlFor="te-certs">{t.certificationsPerLine}</label>
                  <textarea
                    id="te-certs"
                    rows={3}
                    disabled={busy}
                    value={certsText}
                    onChange={(e) => {
                      setCertsText(e.target.value);
                      setDirty(true);
                      setStatusMsg('');
                    }}
                  />
                </div>
              </div>
            </details>

            <details className="editor-section">
              <summary className="editor-section__summary">
                <span className="editor-section__title">
                  {cv.headings.languages || t.languagesFallback}
                </span>
                <span className="editor-section__meta">
                  <span className="badge num">{cv.languages.length}</span>
                  <PlusIcon />
                </span>
              </summary>
              <div className="editor-section__body">
                <div className="field-box">
                  <label htmlFor="te-heading-langs">{t.sectionHeadingLabel}</label>
                  <input
                    id="te-heading-langs"
                    type="text"
                    disabled={busy}
                    placeholder={t.languagesFallback}
                    value={cv.headings.languages}
                    onChange={(e) => updateHeading('languages', e.target.value)}
                  />
                </div>
                <div className="ruled record-blocks">
                  {cv.languages.length === 0 ? (
                    <p className="empty-record">{t.emptyLanguages}</p>
                  ) : (
                    cv.languages.map((lang, idx) => (
                      <div key={idx} className="record-block">
                        <div className="form-grid-2">
                          <div className="field-box">
                            <label htmlFor={`te-lang-name-${idx}`}>{t.languageNameLabel}</label>
                            <input
                              id={`te-lang-name-${idx}`}
                              type="text"
                              disabled={busy}
                              value={lang.language}
                              onChange={(e) => updateLanguage(idx, { language: e.target.value })}
                            />
                          </div>
                          <div className="field-box">
                            <label htmlFor={`te-lang-prof-${idx}`}>
                              {t.languageProficiencyLabel}
                            </label>
                            <input
                              id={`te-lang-prof-${idx}`}
                              type="text"
                              disabled={busy}
                              value={lang.proficiency}
                              onChange={(e) =>
                                updateLanguage(idx, { proficiency: e.target.value })
                              }
                            />
                          </div>
                        </div>
                        <div className="record-block__foot">
                          <div className="record-block__order">
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === 0}
                              aria-label={t.moveUpAria}
                              onClick={() => moveLanguage(idx, -1)}
                            >
<ArrowUpIcon />
                            </button>
                            <button
                              type="button"
                              className="btn btn--quiet btn--icon"
                              disabled={busy || idx === cv.languages.length - 1}
                              aria-label={t.moveDownAria}
                              onClick={() => moveLanguage(idx, 1)}
                            >
<ArrowDownIcon />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="btn btn--quiet btn--compact"
                            disabled={busy}
                            onClick={() => removeLanguage(idx)}
                          >
                            {t.removeItemBtn}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="editor-section__actions">
                  <button
                    type="button"
                    className="btn btn--quiet btn--compact"
                    disabled={busy}
                    onClick={addLanguage}
                  >
                    {t.addLanguageBtn}
                  </button>
                </div>
              </div>
            </details>
          </div>

          {dirty && (
            <div className="editor-footer">
              <button
                type="button"
                className="btn btn--primary dirty-save-btn"
                disabled={busy}
                onClick={() => void saveChanges()}
              >
                <BastingSpinner active={saving} />
                <span>{saving ? t.savingBtn : t.saveEditsBtn}</span>
              </button>
            </div>
          )}
          </div>

          <div
            id="wb-panel-ats"
            role="tabpanel"
            aria-labelledby="wb-tab-ats"
            hidden={activeTab !== 'ats'}
            className="workbench-panel"
          >
            <div className="ats-scan-box ats-scan-box--panel">
              <div className="ats-scan-box__head">
                <span className="ats-scan-box__score">
                  {t.atsMatch}: <strong className="num">{displayScore}%</strong>
                  {breakdown && (
                    <>
                      {' · '}
                      <span className="num">
                        {t.breakdownSummary(
                          breakdown.requiredMatched.length,
                          breakdown.requiredMatched.length + breakdown.requiredMissing.length,
                          breakdown.preferredMatched.length,
                          breakdown.preferredMatched.length + breakdown.preferredMissing.length
                        )}
                      </span>
                    </>
                  )}
                </span>
                <span className="num">{t.atsTargetHint}</span>
              </div>
              <p className="match-score-hint">{getMatchScorePhrase(displayScore, locale)}</p>
              <div
                className="ats-meter"
                role="progressbar"
                aria-label={t.atsMeterAria}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={clampedScore}
              >
                <div
                  className={
                    clampedScore >= 80
                      ? 'ats-meter__fill ats-meter__fill--strong'
                      : 'ats-meter__fill'
                  }
                  style={{ transform: `scaleX(${meterPercent / 100})` }}
                />
                <span className="ats-meter__tick" aria-hidden="true" />
              </div>
              <div className="ats-scan-box__scale num" aria-hidden="true">
                <span>0%</span>
                <span>80%</span>
                <span>100%</span>
              </div>
            </div>

            {preApplyWarnings.length > 0 && (
              <section className="pre-apply-card" aria-label={t.preApplyTitle}>
                <strong>{t.preApplyTitle}</strong>
                <ul className="pre-apply-list">
                  {preApplyWarnings.map((warning, idx) => (
                    <li key={idx}>{warning}</li>
                  ))}
                </ul>
              </section>
            )}

            {(cv.matchedKeywords?.length > 0 ||
              hasMissingKeywords ||
              diffReport.summaryItems.length > 0 ||
              Boolean(!masterProfile && cv.tailoringNotes?.trim())) && (
              <div className="keywords-strip">
                {cv.matchedKeywords?.length > 0 && (
                  <div>
                    <strong>{t.matchedLabel}</strong>
                    <span>{cv.matchedKeywords.join(', ')}</span>
                  </div>
                )}
                {hasMissingKeywords && (
                  <div>
                    <strong>{t.missingLabel}</strong>
                    <span>{cv.missingKeywords.join(', ')}</span>
                  </div>
                )}
                {breakdown && breakdown.contextMentions.length > 0 && (
                  <div>
                    <strong>{t.contextEcosystemLabel}</strong>
                    <span>{breakdown.contextMentions.join(', ')}</span>
                  </div>
                )}
                {diffReport.summaryItems.length > 0 ? (
                  <div>
                    <div className="option-row">
                      <strong>{t.atsNotesLabel}</strong>
                      {diffReport.hasAnyChange && (
                        <label className="check-inline">
                          <input
                            type="checkbox"
                            checked={highlightDiff}
                            onChange={(e) => setHighlightDiff(e.target.checked)}
                          />
                          <span>{t.highlightDiffToggle}</span>
                        </label>
                      )}
                    </div>
                    <ul className="diff-list">
                      {diffReport.summaryItems.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  cv.tailoringNotes?.trim() && (
                    <div>
                      <strong>{t.atsNotesLabel}</strong>
                      <span>{cv.tailoringNotes}</span>
                    </div>
                  )
                )}
              </div>
            )}

            {showGapPanel ? (
              <form className="ats-refine-block" onSubmit={handleRefineMissing} noValidate>
                <div className="ats-refine-block__head">
                  <h3>{t.gapCardTitle}</h3>
                  <span className="num entry__tag">{t.gapCardTag}</span>
                </div>

                <p className="panel-copy">{t.gapPromptLead}</p>

                <div className="honesty-tip" role="note">
                  <svg
                    className="honesty-tip__icon"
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
                    <path d="M9 18h6" />
                    <path d="M10 22h4" />
                    <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V18h6v-1.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z" />
                  </svg>
                  <span>{t.gapHonestyTip}</span>
                </div>

                {hasMissingKeywords && (
                  <div className="skill-claim-list" role="group" aria-label={t.gapSelectAria}>
                    {bridges.length > 0 && (
                      <>
                        <p className="panel-copy">
                          <strong>{t.gapBridgesHeading}</strong>
                        </p>
                        {bridges.map((b) =>
                          renderSkillLevelRow(b.missingTerm, b.profileEvidence, true)
                        )}
                      </>
                    )}

                    {requiredMissingRest.length > 0 && (
                      <>
                        <p className="panel-copy">
                          <strong>{t.gapRequiredGroup}</strong>
                        </p>
                        {requiredMissingRest.map((skill) => renderSkillLevelRow(skill))}
                      </>
                    )}

                    {preferredMissingRest.length > 0 && (
                      <>
                        <p className="panel-copy">
                          <strong>{t.gapPreferredGroup}</strong>
                        </p>
                        {preferredMissingRest.map((skill) => renderSkillLevelRow(skill))}
                      </>
                    )}

                    {legacyMissingRest.map((skill) => renderSkillLevelRow(skill))}
                  </div>
                )}

                <div className="field-box field-box--area">
                  <label htmlFor="te-gap-context">{t.gapContextLabel}</label>
                  <textarea
                    id="te-gap-context"
                    rows={3}
                    disabled={busy}
                    placeholder={t.gapContextPlaceholder}
                    value={additionalContext}
                    aria-invalid={gapError ? 'true' : undefined}
                    aria-describedby={gapError ? 'te-gap-error' : undefined}
                    onChange={(e) => {
                      setAdditionalContext(e.target.value);
                      if (gapError) setGapError('');
                    }}
                  />
                </div>

                <div className="option-row">
                  <label className="check-inline">
                    <input
                      type="checkbox"
                      checked={saveToProfile}
                      disabled={busy}
                      onChange={(e) => setSaveToProfile(e.target.checked)}
                    />
                    <span>{t.gapSaveToProfile}</span>
                  </label>

                  {gapError && (
                    <span id="te-gap-error" className="field-help field-help--error" role="alert">
                      {gapError}
                    </span>
                  )}
                </div>

                <div className="section-bar__actions">
                  <button type="submit" className="btn btn--primary" disabled={busy}>
                    <span>{refining ? t.gapSubmittingBtn : t.gapSubmitBtn}</span>
                  </button>
                  {!hasMissingKeywords && (
                    <button
                      type="button"
                      className="btn btn--quiet"
                      disabled={busy}
                      onClick={() => setGapPromptExpanded(false)}
                    >
                      {t.gapHideBtn}
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <div>
                <button
                  type="button"
                  className="btn btn--quiet"
                  disabled={busy}
                  onClick={() => setGapPromptExpanded(true)}
                >
                  {t.gapOpenExtraBtn}
                </button>
              </div>
            )}
          </div>

          <div
            id="wb-panel-chat"
            role="tabpanel"
            aria-labelledby="wb-tab-chat"
            hidden={activeTab !== 'chat'}
            className="workbench-panel"
          >
            <ApplicationQaChat
              tailoredId={tailoredId}
              companyName={cv.targetCompany}
              topSkill={cv.matchedKeywords?.[0] || cv.skills?.[0] || ''}
              locale={locale}
              disabled={refining}
              embedded={true}
            />
          </div>
        </div>

        <div className="cv-preview-col">
          <div className="cv-template-bar" role="region" aria-label={t.templatePickerLabel}>
            <div className="cv-template-bar__head">
              <span>{t.templatePickerLabel}</span>
              {!isPro && <span className="cv-template-chip__tag">{t.templateProBadge}</span>}
            </div>
            <div className="cv-template-picker">
              {CV_TEMPLATE_IDS.map((tplId) => {
                const locked = !isPro && CV_TEMPLATES[tplId].proOnly;
                const selected = activeTemplateId === tplId;
                return (
                  <button
                    key={tplId}
                    type="button"
                    className={
                      locked ? 'cv-template-chip cv-template-chip--locked' : 'cv-template-chip'
                    }
                    aria-pressed={selected}
                    onClick={() => handleSelectTemplate(tplId)}
                  >
                    <span>{t.templateNames[tplId]}</span>
                    {locked && <span className="cv-template-chip__tag">{t.templateProBadge}</span>}
                  </button>
                );
              })}
            </div>

            {isPro && activeTemplateAppearance.supportsAccentColor && (
              <div className="cv-color-picker">
                <span className="cv-color-picker__label">{t.templateAccentLabel}</span>
                {CV_ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="cv-swatch"
                    data-swatch={preset.id}
                    title={t.templateSwatchNames[preset.id]}
                    aria-label={t.templateSwatchNames[preset.id]}
                    aria-pressed={
                      activeTemplateAppearance.accentHex.toLowerCase() === preset.hex.toLowerCase()
                    }
                    onClick={() => handleSelectAccentColor(preset.hex)}
                  />
                ))}
                <input
                  type="color"
                  className="cv-color-custom"
                  aria-label={t.templateCustomColorAria}
                  value={activeTemplateAppearance.accentHex}
                  onChange={(e) => handleSelectAccentColor(e.target.value)}
                />
              </div>
            )}

            {!isPro && proTemplatePrompt && (
              <div className="cv-template-pro-note" role="status">
                <span>{t.templateProLockedNotice}</span>
                <a className="btn btn--quiet btn--compact" href="/jobs">
                  {t.templateProCta}
                </a>
              </div>
            )}
          </div>

          <aside
            id="wb-panel-preview"
            className={cv.onePage ? 'sheet cv-preview cv-preview--one-page' : 'sheet cv-preview'}
            data-template={activeTemplateId}
            style={
              activeTemplateAppearance.supportsAccentColor
                ? ({ '--cv-accent': activeTemplateAppearance.accentHex } as React.CSSProperties)
                : undefined
            }
            data-refined={refinedFlash ? 'true' : undefined}
            aria-label={t.previewAria}
          >
          <header className="cv-preview__header">
            <h2 className="cv-preview__name">{cv.contact.fullName}</h2>
            <p
              className={
                highlightDiff && diffReport.headlineChanged
                  ? 'cv-preview__headline cv-diff-mark'
                  : 'cv-preview__headline'
              }
            >
              {cv.contact.headline || cv.targetJobTitle}
            </p>
            <p className="cv-preview__contact">
              {[
                cv.contact.location,
                cv.contact.email,
                cv.contact.phone,
                cv.contact.linkedinUrl,
                cv.contact.portfolioUrl,
              ]
                .filter(Boolean)
                .join(activeTemplateAppearance.contactSeparator)}
            </p>
          </header>

          {cv.summary && (
            <section className="cv-preview__section">
              <h3>{cv.headings.summary || t.summaryFallback}</h3>
              <p className={highlightDiff && diffReport.summaryChanged ? 'cv-diff-mark' : undefined}>
                {cv.summary}
              </p>
            </section>
          )}

          {cv.experience.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.experience || t.experienceFallback}</h3>
              {cv.experience.map((exp, idx) => (
                <div key={exp.id || idx} className="cv-preview__item">
                  <div className="cv-preview__item-head">
                    <strong>
                      {[exp.role, exp.company].filter(Boolean).join(', ')}
                    </strong>
                    <span className="num">
                      {[
                        [exp.startDate, exp.current ? presentLabel : exp.endDate]
                          .filter(Boolean)
                          .join(' - '),
                        exp.location,
                      ]
                        .filter(Boolean)
                        .join(' | ')}
                    </span>
                  </div>
                  <ul>
                    {exp.highlights.filter(Boolean).map((b, bi) => (
                      <li
                        key={bi}
                        className={
                          highlightDiff && diffReport.changedExpBullets[idx]?.[bi]
                            ? 'cv-diff-mark'
                            : undefined
                        }
                      >
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {cv.projects?.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.projects || t.projectsFallback}</h3>
              {cv.projects.map((prj, idx) => (
                <div key={prj.id || idx} className="cv-preview__item">
                  <div className="cv-preview__item-head">
                    <strong>{[prj.name, prj.role].filter(Boolean).join(', ')}</strong>
                    {prj.url && <span className="num">{prj.url}</span>}
                  </div>
                  {prj.highlights?.filter(Boolean).length > 0 && (
                    <ul>
                      {prj.highlights.filter(Boolean).map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </section>
          )}

          {cv.education.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.education || t.educationFallback}</h3>
              {cv.education.map((edu, idx) => (
                <div key={edu.id || idx} className="cv-preview__item">
                  <div className="cv-preview__item-head">
                    <strong>
                      {[
                        [edu.degree, edu.field].filter(Boolean).join(degreeSeparator),
                        edu.institution,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </strong>
                    <span className="num">
                      {[
                        [edu.startDate, edu.endDate].filter(Boolean).join(' - '),
                        edu.location,
                      ]
                        .filter(Boolean)
                        .join(' | ')}
                    </span>
                  </div>
                  {edu.details && <p>{edu.details}</p>}
                </div>
              ))}
            </section>
          )}

          {skillsText.trim() && (
            <section className="cv-preview__section">
              <h3>{cv.headings.skills || t.skillsFallback}</h3>
              <p>{skillsText}</p>
            </section>
          )}

          {certsText.split('\n').some((c) => c.trim()) && (
            <section className="cv-preview__section">
              <h3>{cv.headings.certifications || t.certificationsFallback}</h3>
              <ul>
                {certsText
                  .split('\n')
                  .map((c) => c.trim())
                  .filter(Boolean)
                  .map((cert, ci) => (
                    <li key={ci}>{cert}</li>
                  ))}
              </ul>
            </section>
          )}

          {cv.languages.some((l) => l.language.trim() || l.proficiency.trim()) && (
            <section className="cv-preview__section">
              <h3>{cv.headings.languages || t.languagesFallback}</h3>
              <p>
                {cv.languages
                  .filter((l) => l.language.trim() || l.proficiency.trim())
                  .map((l) =>
                    l.proficiency.trim()
                      ? `${l.language.trim()} (${l.proficiency.trim()})`
                      : l.language.trim()
                  )
                  .join(' | ')}
              </p>
            </section>
          )}
          </aside>
        </div>
      </div>

      <TailoringOverlay
        state={refineOverlay}
        mode="refine"
        locale={locale}
        previousScore={refinePrevScore}
        score={refineNextScore}
        error={refineOverlayError}
        onDismiss={() => {
          setRefineOverlay('idle');
          setRefineOverlayError(null);
        }}
        onRetry={() => {
          void runRefineMissing();
        }}
      />
    </div>
  );
}
