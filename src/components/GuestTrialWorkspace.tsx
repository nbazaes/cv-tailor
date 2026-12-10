import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildModalErrorFromApi,
  buildModalErrorFromCatch,
  type ModalErrorInfo,
} from '../lib/ai-errors';
import { detectSkillBridges } from '../lib/ats-matcher';
import { computeCvDiff } from '../lib/cv-diff';
import type { GuestTrialClientPayload } from '../lib/guest-trial';
import { getMessages, type Locale } from '../lib/i18n';
import { getMatchScorePhrase } from '../lib/match-score';
import { useReducedMotion } from '../lib/motion';
import type { SkillClaimItem, SkillClaimLevel } from '../types/cv';
import TailoringOverlay, { type TailoringOverlayState } from './TailoringOverlay';

interface Props {
  initialTrial: GuestTrialClientPayload;
  isSignedIn?: boolean;
  locale?: Locale;
}

export default function GuestTrialWorkspace({
  initialTrial,
  isSignedIn = false,
  locale = 'es',
}: Props) {
  const ws = getMessages(locale).workspace;
  const pt = getMessages(locale).prompt;

  const [trial, setTrial] = useState<GuestTrialClientPayload>(initialTrial);
  const cv = trial.tailoredData;

  const [highlightDiff, setHighlightDiff] = useState(true);
  const [skillLevels, setSkillLevels] = useState<Record<string, SkillClaimLevel>>({});
  const [additionalContext, setAdditionalContext] = useState('');
  const [gapExpanded, setGapExpanded] = useState(
    Boolean(
      initialTrial.profileData &&
        initialTrial.refinementCount < initialTrial.maxRefinements &&
        initialTrial.tailoredData.missingKeywords?.length > 0
    )
  );
  const [gapError, setGapError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [refining, setRefining] = useState(false);
  const [refineOverlay, setRefineOverlay] = useState<TailoringOverlayState>('idle');
  const [refineOverlayError, setRefineOverlayError] = useState<ModalErrorInfo | null>(null);
  const [refinePrevScore, setRefinePrevScore] = useState<number | undefined>(undefined);
  const [refineNextScore, setRefineNextScore] = useState<number | undefined>(undefined);
  const [refinedFlash, setRefinedFlash] = useState(false);

  const clampedScore = Math.max(0, Math.min(100, Math.round(cv.atsMatchScore || 0)));
  const reducedMotion = useReducedMotion();
  const [meterPercent, setMeterPercent] = useState(0);
  const [displayScore, setDisplayScore] = useState(clampedScore);
  const prevScoreRef = useRef(clampedScore);
  const refineTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (refineTimerRef.current !== null) window.clearTimeout(refineTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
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

  const cvIsSpanish = Boolean(cv.language?.toLowerCase().startsWith('es'));
  const presentLabel = cvIsSpanish ? 'Actualidad' : 'Present';
  const degreeSeparator = cvIsSpanish ? ' en ' : ' in ';

  const canRefine = Boolean(
    trial.profileData && trial.refinementCount < trial.maxRefinements
  );
  const missingKeywords = cv.missingKeywords ?? [];
  const hasMissingKeywords = missingKeywords.length > 0;
  const breakdown = cv.atsBreakdown;

  const diffReport = useMemo(
    () => computeCvDiff(trial.profileData ?? null, cv, locale),
    [trial.profileData, cv, locale]
  );

  const { bridges, requiredMissingRest, preferredMissingRest, legacyMissingRest } = useMemo(() => {
    const fallbackBreakdown =
      breakdown ||
      (missingKeywords.length > 0
        ? {
            score: cv.atsMatchScore,
            requiredMatched: cv.matchedKeywords || [],
            requiredMissing: missingKeywords,
            preferredMatched: [],
            preferredMissing: [],
            contextMentions: [],
          }
        : undefined);

    const resolvedBridges =
      cv.suggestedBridges && cv.suggestedBridges.length > 0
        ? cv.suggestedBridges
        : fallbackBreakdown && trial.profileData
          ? detectSkillBridges({
              breakdown: fallbackBreakdown,
              masterProfile: trial.profileData,
            })
          : [];

    const bridgeSkillSet = new Set(resolvedBridges.map((b) => b.missingTerm.toLowerCase()));
    return {
      bridges: resolvedBridges,
      requiredMissingRest: (breakdown?.requiredMissing || []).filter(
        (s) => !bridgeSkillSet.has(s.toLowerCase())
      ),
      preferredMissingRest: (breakdown?.preferredMissing || []).filter(
        (s) => !bridgeSkillSet.has(s.toLowerCase())
      ),
      legacyMissingRest: breakdown
        ? []
        : missingKeywords.filter((s) => !bridgeSkillSet.has(s.toLowerCase())),
    };
  }, [breakdown, cv.atsMatchScore, cv.matchedKeywords, cv.suggestedBridges, missingKeywords, trial.profileData]);

  const setLevelForSkill = (skill: string, level: SkillClaimLevel) => {
    setGapError('');
    setSkillLevels((prev) => ({
      ...prev,
      [skill]: level,
    }));
  };

  const runRefineMissing = async () => {
    setGapError('');
    setStatusMsg('');
    setRefineOverlayError(null);

    const activeClaims: SkillClaimItem[] = Object.entries(skillLevels)
      .filter(([, level]) => level === 'proficient' || level === 'learning')
      .map(([skill, level]) => ({
        skill,
        level: level as 'proficient' | 'learning',
      }));

    if (activeClaims.length === 0 && !additionalContext.trim()) {
      setGapError(ws.gapValidationError);
      return;
    }

    const previousScore = cv.atsMatchScore;
    setRefinePrevScore(previousScore);
    setRefineNextScore(undefined);
    setRefining(true);
    setRefineOverlay('running');
    setStatusMsg(ws.gapSubmittingBtn);

    try {
      const res = await fetch('/api/guest-trial/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillClaims: activeClaims,
          claimedSkills: activeClaims
            .filter((c) => c.level === 'proficient')
            .map((c) => c.skill),
          additionalContext: additionalContext.trim(),
          onePage: Boolean(cv.onePage),
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        trial?: GuestTrialClientPayload | null;
        code?: string;
        error?: string;
        errorTitle?: string;
        errorHint?: string;
        retryable?: boolean;
      } | null;

      if (!res.ok || !data?.trial) {
        const modalErr = buildModalErrorFromApi(data, res.status, locale);
        setRefining(false);
        setGapError(modalErr.message);
        setStatusMsg('');
        setRefineOverlayError(modalErr);
        setRefineOverlay('error');
        return;
      }

      const nextTrial = data.trial;
      const nextScore = nextTrial.tailoredData.atsMatchScore;
      setRefineNextScore(nextScore);
      setRefineOverlay('success');

      const holdMs = reducedMotion ? 650 : 1150;
      if (refineTimerRef.current !== null) window.clearTimeout(refineTimerRef.current);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      refineTimerRef.current = window.setTimeout(() => {
        refineTimerRef.current = null;
        setTrial(nextTrial);
        setSkillLevels({});
        setAdditionalContext('');
        setGapExpanded(false);
        setStatusMsg(ws.gapSuccessCvOnly(previousScore, nextScore));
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

  const renderSkillLevelRow = (
    skill: string,
    evidence?: string[],
    isBridge = false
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
              {ws.gapEvidencePrefix}
              {evidence.join(', ')}
            </span>
          )}
        </div>
        <div className="skill-levels" role="group" aria-label={skill}>
          <button
            type="button"
            disabled={refining}
            aria-pressed={activeLevel === 'none'}
            className={activeLevel === 'none' ? 'skill-levels__btn is-none' : 'skill-levels__btn'}
            onClick={() => setLevelForSkill(skill, 'none')}
          >
            {ws.gapLevelNone}
          </button>
          <button
            type="button"
            disabled={refining}
            aria-pressed={activeLevel === 'learning'}
            className={
              activeLevel === 'learning'
                ? 'skill-levels__btn is-learning'
                : 'skill-levels__btn'
            }
            onClick={() => setLevelForSkill(skill, 'learning')}
          >
            {ws.gapLevelLearning}
          </button>
          <button
            type="button"
            disabled={refining}
            aria-pressed={activeLevel === 'proficient'}
            className={
              activeLevel === 'proficient'
                ? 'skill-levels__btn is-proficient'
                : 'skill-levels__btn'
            }
            onClick={() => setLevelForSkill(skill, 'proficient')}
          >
            {ws.gapLevelProficient}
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
            {ws.atsMatch} <strong className="num">{displayScore}%</strong>
          </span>
          {cv.onePage && <span className="badge">{ws.onePageBadge}</span>}
          <span className="badge">{pt.guestReadyTag}</span>
          <span className="export-bar__role">
            {trial.jobTitle || cv.targetJobTitle}
            {trial.companyName || cv.targetCompany
              ? `, ${trial.companyName || cv.targetCompany}`
              : ''}
          </span>
        </div>

        <div className="export-bar__actions">
          {canRefine && !gapExpanded && (
            <button
              type="button"
              className="btn btn--quiet"
              disabled={refining}
              onClick={() => setGapExpanded(true)}
            >
              {ws.gapOpenExtraBtn}
            </button>
          )}
          <a className="btn btn--quiet" href={trial.docxDownloadUrl} download>
            {ws.downloadDocx}
          </a>
          <a className="btn btn--primary" href={trial.pdfDownloadUrl} download>
            {ws.downloadPdf}
          </a>
        </div>

        <div className="ats-scan-box">
          <div className="ats-scan-box__head">
            <span className="ats-scan-box__score">
              {ws.atsMatch}: <strong className="num">{displayScore}%</strong>
              {breakdown && (
                <>
                  {' · '}
                  <span className="num">
                    {ws.breakdownSummary(
                      breakdown.requiredMatched.length,
                      breakdown.requiredMatched.length + breakdown.requiredMissing.length,
                      breakdown.preferredMatched.length,
                      breakdown.preferredMatched.length + breakdown.preferredMissing.length
                    )}
                  </span>
                </>
              )}
            </span>
            <span className="num">{ws.atsTargetHint}</span>
          </div>
          <p className="match-score-hint">{getMatchScorePhrase(displayScore, locale)}</p>
          <div
            className="ats-meter"
            role="progressbar"
            aria-label={ws.atsMeterAria}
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

      {statusMsg && (
        <p className="field-help" role="status" aria-live="polite">
          {statusMsg}
        </p>
      )}

      {(cv.matchedKeywords?.length > 0 ||
        hasMissingKeywords ||
        diffReport.summaryItems.length > 0) && (
        <div className="keywords-strip">
          {cv.matchedKeywords?.length > 0 && (
            <div>
              <strong>{ws.matchedLabel}</strong>
              <span>{cv.matchedKeywords.join(', ')}</span>
            </div>
          )}
          {hasMissingKeywords && (
            <div>
              <strong>{ws.missingLabel}</strong>
              <span>{missingKeywords.join(', ')}</span>
            </div>
          )}
          {breakdown && breakdown.contextMentions.length > 0 && (
            <div>
              <strong>{ws.contextEcosystemLabel}</strong>
              <span>{breakdown.contextMentions.join(', ')}</span>
            </div>
          )}
          {diffReport.summaryItems.length > 0 && (
            <div>
              <div className="option-row">
                <strong>{pt.guestDiffHeading}</strong>
                {diffReport.hasAnyChange && (
                  <label className="check-inline">
                    <input
                      type="checkbox"
                      checked={highlightDiff}
                      onChange={(e) => setHighlightDiff(e.target.checked)}
                    />
                    <span>{ws.highlightDiffToggle}</span>
                  </label>
                )}
              </div>
              <ul className="diff-list">
                {diffReport.summaryItems.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {canRefine && gapExpanded && (
        <form
          className="entry gap-entry"
          onSubmit={(e) => {
            e.preventDefault();
            void runRefineMissing();
          }}
          noValidate
        >
          <div className="entry__head">
            <span className="entry__title">{ws.gapCardTitle}</span>
            <span className="num entry__tag">{pt.guestRefineTag}</span>
          </div>

          <div className="notebook gap-panel__body">
            <p className="panel-copy">{ws.gapPromptLead}</p>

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
              <span>{ws.gapHonestyTip}</span>
            </div>

            {hasMissingKeywords && (
              <div className="skill-claim-list" role="group" aria-label={ws.gapSelectAria}>
                {bridges.length > 0 && (
                  <>
                    <p className="panel-copy">
                      <strong>{ws.gapBridgesHeading}</strong>
                    </p>
                    {bridges.map((b) =>
                      renderSkillLevelRow(b.missingTerm, b.profileEvidence, true)
                    )}
                  </>
                )}

                {requiredMissingRest.length > 0 && (
                  <>
                    <p className="panel-copy">
                      <strong>{ws.gapRequiredGroup}</strong>
                    </p>
                    {requiredMissingRest.map((skill) => renderSkillLevelRow(skill))}
                  </>
                )}

                {preferredMissingRest.length > 0 && (
                  <>
                    <p className="panel-copy">
                      <strong>{ws.gapPreferredGroup}</strong>
                    </p>
                    {preferredMissingRest.map((skill) => renderSkillLevelRow(skill))}
                  </>
                )}

                {legacyMissingRest.map((skill) => renderSkillLevelRow(skill))}
              </div>
            )}

            <div className="field-box field-box--area">
              <label htmlFor="guest-try-gap-context">{ws.gapContextLabel}</label>
              <textarea
                id="guest-try-gap-context"
                rows={3}
                disabled={refining}
                placeholder={ws.gapContextPlaceholder}
                value={additionalContext}
                aria-invalid={gapError ? 'true' : undefined}
                aria-describedby={gapError ? 'guest-try-gap-error' : undefined}
                onChange={(e) => {
                  setAdditionalContext(e.target.value);
                  if (gapError) setGapError('');
                }}
              />
            </div>

            {gapError && (
              <p id="guest-try-gap-error" className="field-help field-help--error" role="alert">
                {gapError}
              </p>
            )}

            <div className="section-bar__actions">
              <button type="submit" className="btn btn--primary" disabled={refining}>
                {refining ? ws.gapSubmittingBtn : ws.gapSubmitBtn}
              </button>
              <button
                type="button"
                className="btn btn--quiet"
                disabled={refining}
                onClick={() => setGapExpanded(false)}
              >
                {ws.gapHideBtn}
              </button>
            </div>
          </div>
        </form>
      )}

      {!canRefine && trial.refinementCount >= trial.maxRefinements && (
        <p className="field-help" role="note">
          {pt.guestRefineUsedNote}
        </p>
      )}

      <div className="guest-workspace-grid">
        <article
          className={cv.onePage ? 'sheet cv-preview cv-preview--one-page' : 'sheet cv-preview'}
          data-refined={refinedFlash ? 'true' : undefined}
          aria-label={ws.previewAria}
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
              <h3>{cv.headings.summary || ws.summaryFallback}</h3>
              <p className={highlightDiff && diffReport.summaryChanged ? 'cv-diff-mark' : undefined}>
                {cv.summary}
              </p>
            </section>
          )}

          {cv.experience.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.experience || ws.experienceFallback}</h3>
              {cv.experience.map((exp, idx) => (
                <div key={exp.id || idx} className="cv-preview__item">
                  <div className="cv-preview__item-head">
                    <strong>{[exp.role, exp.company].filter(Boolean).join(', ')}</strong>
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
              <h3>{cv.headings.projects || ws.projectsFallback}</h3>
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
              <h3>{cv.headings.education || ws.educationFallback}</h3>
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

          {cv.skills.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.skills || ws.skillsFallback}</h3>
              <p>{cv.skills.join(', ')}</p>
            </section>
          )}

          {cv.certifications?.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.certifications || ws.certificationsFallback}</h3>
              <ul>
                {cv.certifications.filter(Boolean).map((cert, ci) => (
                  <li key={ci}>{cert}</li>
                ))}
              </ul>
            </section>
          )}

          {cv.languages?.length > 0 && (
            <section className="cv-preview__section">
              <h3>{cv.headings.languages || ws.languagesFallback}</h3>
              <p>
                {cv.languages
                  .map((l) => (l.proficiency ? `${l.language} (${l.proficiency})` : l.language))
                  .join(' | ')}
              </p>
            </section>
          )}
        </article>

        <aside className="entry guest-workspace-aside">
          <div className="entry__head">
            <span className="entry__title">{pt.guestUpsellTitle}</span>
            <span className="num entry__tag">{pt.guestReadyTag}</span>
          </div>
          <div className="notebook guest-workspace-aside__body">
            <p className="panel-copy">{pt.guestUpsellBody}</p>
            <div className="guest-locked__actions">
              {isSignedIn ? (
                <a className="btn btn--primary btn--full" href="/tailor">
                  {ws.tailorAnother}
                </a>
              ) : (
                <>
                  <a className="btn btn--primary btn--full" href="/sign-up">
                    {pt.guestUpsellCta}
                  </a>
                  <a className="btn btn--quiet btn--full" href="/sign-in">
                    {pt.tabSignIn}
                  </a>
                </>
              )}
            </div>
          </div>
        </aside>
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
