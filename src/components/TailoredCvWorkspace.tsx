import { useEffect, useState } from 'react';
import { detectSkillBridges } from '../lib/ats-matcher';
import { buildPreApplyWarnings, computeCvDiff } from '../lib/cv-diff';
import { getMessages, type Locale } from '../lib/i18n';
import type {
  MasterProfile,
  SkillClaimItem,
  SkillClaimLevel,
  TailoredCV,
} from '../types/cv';

interface Props {
  tailoredId: string;
  initialData: TailoredCV;
  masterProfile?: MasterProfile | null;
  jobDescription?: string;
  locale?: Locale;
}

export default function TailoredCvWorkspace({
  tailoredId,
  initialData,
  masterProfile = null,
  jobDescription = '',
  locale = 'en',
}: Props) {
  const t = getMessages(locale).workspace;

  const [cv, setCv] = useState<TailoredCV>(initialData);
  const [skillsText, setSkillsText] = useState(initialData.skills.join(', '));
  const [saving, setSaving] = useState(false);
  const [refining, setRefining] = useState(false);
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

  const cvIsSpanish = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const presentLabel = cvIsSpanish ? 'Actualidad' : 'Present';
  const degreeSeparator = cvIsSpanish ? ' en ' : ' in ';

  const clampedScore = Math.max(0, Math.min(100, Math.round(cv.atsMatchScore || 0)));
  const [meterPercent, setMeterPercent] = useState(0);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      setMeterPercent(clampedScore);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [clampedScore]);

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

  const setLevelForSkill = (skill: string, level: SkillClaimLevel) => {
    setGapError('');
    setSkillLevels((prev) => ({
      ...prev,
      [skill]: level,
    }));
  };

  const handleRefineMissing = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGapError('');
    setErrorMsg('');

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
    setRefining(true);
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
      const data = (await res.json()) as {
        record?: { tailored_data: TailoredCV };
        profileUpdated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.record) {
        throw new Error(data.error || t.saveFailed);
      }

      const nextCv = data.record.tailored_data;
      setCv(nextCv);
      setSkillsText((nextCv.skills || []).join(', '));
      setSkillLevels({});
      setAdditionalContext('');
      setDirty(false);
      if (!nextCv.missingKeywords || nextCv.missingKeywords.length === 0) {
        setGapPromptExpanded(false);
      }
      setStatusMsg(
        data.profileUpdated
          ? t.gapSuccessWithProfile(previousScore, nextCv.atsMatchScore)
          : t.gapSuccessCvOnly(previousScore, nextCv.atsMatchScore)
      );
    } catch (err) {
      setGapError(err instanceof Error ? err.message : t.saveFailed);
      setStatusMsg('');
    } finally {
      setRefining(false);
    }
  };

  const saveChanges = async (): Promise<boolean> => {
    setSaving(true);
    setErrorMsg('');
    setStatusMsg(t.regeneratingStatus);

    const updatedPayload: TailoredCV = {
      ...cv,
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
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
      setCv(data.record.tailored_data);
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

  const handleDownload = async (format: 'pdf' | 'docx') => {
    if (dirty) {
      const ok = await saveChanges();
      if (!ok) return;
    }
    window.location.href = `/api/tailor/${tailoredId}/download?format=${format}`;
  };

  const busy = saving || refining;
  const breakdown = cv.atsBreakdown;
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

  const bridges =
    cv.suggestedBridges && cv.suggestedBridges.length > 0
      ? cv.suggestedBridges
      : fallbackBreakdown && masterProfile
        ? detectSkillBridges({ breakdown: fallbackBreakdown, masterProfile })
        : [];

  const bridgeSkillSet = new Set(bridges.map((b) => b.missingTerm));
  const requiredMissingRest = (breakdown?.requiredMissing || []).filter(
    (s) => !bridgeSkillSet.has(s)
  );
  const preferredMissingRest = (breakdown?.preferredMissing || []).filter(
    (s) => !bridgeSkillSet.has(s)
  );
  const legacyMissingRest = breakdown
    ? []
    : (cv.missingKeywords || []).filter((s) => !bridgeSkillSet.has(s));

  const diffReport = computeCvDiff(masterProfile, cv, locale);
  const preApplyWarnings = buildPreApplyWarnings({
    masterProfile,
    cv,
    jobDescription,
    locale,
  });

  const hasMissingKeywords = Boolean(cv.missingKeywords && cv.missingKeywords.length > 0);
  const showGapPanel = hasMissingKeywords || gapPromptExpanded;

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
    <div className="workspace-stack">
      <div className="export-bar">
        <div className="export-bar__meta">
          <span className={clampedScore >= 80 ? 'badge badge--ready' : 'badge'}>
            {t.atsMatch} <strong className="num">{clampedScore}%</strong>
          </span>
          {cv.onePage && <span className="badge">{t.onePageBadge}</span>}
          <span className="export-bar__role">
            {cv.targetJobTitle}
            {cv.targetCompany ? `, ${cv.targetCompany}` : ''}
          </span>
        </div>

        <div className="export-bar__actions">
          {!showGapPanel && (
            <button
              type="button"
              className="btn btn--quiet"
              disabled={busy}
              onClick={() => setGapPromptExpanded(true)}
            >
              {t.gapOpenExtraBtn}
            </button>
          )}
          {dirty && (
            <button
              type="button"
              className="btn btn--quiet"
              disabled={busy}
              onClick={() => void saveChanges()}
            >
              {saving ? t.savingBtn : t.saveEditsBtn}
            </button>
          )}
          <button
            type="button"
            className="btn btn--quiet"
            disabled={busy}
            onClick={() => void handleDownload('docx')}
          >
            {t.downloadDocx}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={busy}
            onClick={() => void handleDownload('pdf')}
          >
            {t.downloadPdf}
          </button>
        </div>

        <div className="ats-scan-box">
          <div className="ats-scan-box__head">
            <span className="ats-scan-box__score">
              {t.atsMatch}: <strong className="num">{clampedScore}%</strong>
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
      </div>

      {(statusMsg || errorMsg) && (
        <p
          className={errorMsg ? 'field-help field-help--error' : 'field-help'}
          role="status"
          aria-live="polite"
        >
          {errorMsg || statusMsg}
        </p>
      )}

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

      {showGapPanel && (
        <form className="entry" onSubmit={handleRefineMissing} noValidate>
          <div className="entry__head">
            <span className="entry__title">{t.gapCardTitle}</span>
            <span className="num entry__tag">{t.gapCardTag}</span>
          </div>

          <div className="notebook gap-panel__body">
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
                <span className="field-help field-help--error" role="alert">
                  {gapError}
                </span>
              )}
            </div>

            <div className="section-bar__actions">
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {refining ? t.gapSubmittingBtn : t.gapSubmitBtn}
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
          </div>
        </form>
      )}

      <div className="tailor-split">
        <div className="tailor-editor">
          <div className="section-bar">
            <h2>{t.quickEditHeading}</h2>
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
          </div>
          <div className="field-box">
            <label htmlFor="te-headline">{t.tailoredHeadline}</label>
            <input
              id="te-headline"
              type="text"
              value={cv.contact.headline}
              onChange={(e) =>
                markDirty((prev) => ({
                  ...prev,
                  contact: { ...prev.contact, headline: e.target.value },
                }))
              }
            />
          </div>

          <div className="field-box field-box--area">
            <label htmlFor="te-summary">{cv.headings.summary || t.summaryFallback}</label>
            <textarea
              id="te-summary"
              rows={5}
              value={cv.summary}
              onChange={(e) => markDirty((prev) => ({ ...prev, summary: e.target.value }))}
            />
          </div>

          <div className="field-box field-box--area">
            <label htmlFor="te-skills">
              {cv.headings.skills || t.skillsFallback} ({t.commaSeparated})
            </label>
            <textarea
              id="te-skills"
              rows={3}
              value={skillsText}
              onChange={(e) => {
                setSkillsText(e.target.value);
                setDirty(true);
              }}
            />
          </div>

          <h3>
            {cv.headings.experience || t.experienceFallback} {t.bulletsSuffix}
          </h3>
          <div className="ruled record-blocks">
            {cv.experience.map((exp, idx) => (
              <div key={exp.id || idx} className="record-block">
                <p className="record-block__title">
                  <strong>{exp.role}</strong>
                  {exp.company ? `, ${exp.company}` : ''}
                </p>
                <div className="field-box field-box--area">
                  <label htmlFor={`te-exp-${idx}`}>{t.bulletsPerLine}</label>
                  <textarea
                    id={`te-exp-${idx}`}
                    rows={5}
                    value={exp.highlights.join('\n')}
                    onChange={(e) =>
                      markDirty((prev) => ({
                        ...prev,
                        experience: prev.experience.map((item, i) =>
                          i === idx ? { ...item, highlights: e.target.value.split('\n') } : item
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside
          className={cv.onePage ? 'sheet cv-preview cv-preview--one-page' : 'sheet cv-preview'}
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
                .join(' | ')}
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
                      {[exp.startDate, exp.current ? presentLabel : exp.endDate]
                        .filter(Boolean)
                        .join(' - ')}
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
                      {[edu.startDate, edu.endDate].filter(Boolean).join(' - ')}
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

          {cv.certifications?.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.certifications || t.certificationsFallback}</h3>
              <ul>
                {cv.certifications.filter(Boolean).map((cert, ci) => (
                  <li key={ci}>{cert}</li>
                ))}
              </ul>
            </section>
          )}

          {cv.languages?.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.languages || t.languagesFallback}</h3>
              <p>
                {cv.languages
                  .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
                  .join(' | ')}
              </p>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
