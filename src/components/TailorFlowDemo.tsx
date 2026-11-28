import { useEffect, useRef, useState } from 'react';
import { getMessages, type Locale } from '../lib/i18n';
import { useReducedMotion } from '../lib/motion';

interface Props {
  locale: Locale;
  tryHref?: string;
}

type DemoStage = 0 | 1 | 2 | 3;

const STAGE_DURATIONS_MS: Record<DemoStage, number> = {
  0: 2100, // Paste / type Chilean job link
  1: 2000, // Parse & extract requirements
  2: 2400, // Fill headline, summary, bullets & skills into CV
  3: 3200, // Completed CV + ATS score + PDF/DOCX ready
};

export default function TailorFlowDemo({ locale, tryHref }: Props) {
  const d = getMessages(locale).home.flowDemo;
  const reducedMotion = useReducedMotion();

  const [stage, setStage] = useState<DemoStage>(0);
  const [typedChars, setTypedChars] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [inViewport, setInViewport] = useState(true);
  const [hoverOrFocus, setHoverOrFocus] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);

  // Sync reduced motion: land calmly on the completed CV state (stage 3)
  useEffect(() => {
    if (reducedMotion) {
      setStage(3);
      setTypedChars(d.sampleUrl.length);
      setUserPaused(true);
    }
  }, [reducedMotion, d.sampleUrl.length]);

  // Observe visibility so animation pauses when scrolled out of view
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInViewport(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        setInViewport(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const isRunning = !userPaused && !reducedMotion && inViewport && !hoverOrFocus;

  // Stage progression timer
  useEffect(() => {
    if (!isRunning) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    const timer = window.setTimeout(() => {
      setStage((prev) => ((prev + 1) % 4) as DemoStage);
    }, STAGE_DURATIONS_MS[stage]);

    return () => window.clearTimeout(timer);
  }, [isRunning, stage]);

  // Pause cleanly when tab becomes hidden
  useEffect(() => {
    const onVisibility = () => {
      setHoverOrFocus(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Typewriter reveal for URL in stage 0 (instant when reduced motion or stage >= 1)
  useEffect(() => {
    const fullUrl = d.sampleUrl;
    if (stage > 0 || reducedMotion) {
      setTypedChars(fullUrl.length);
      return;
    }

    setTypedChars(0);
    if (!isRunning) {
      setTypedChars(fullUrl.length);
      return;
    }

    const totalMs = 1350;
    const stepMs = Math.max(18, Math.floor(totalMs / fullUrl.length));
    let current = 0;

    const id = window.setInterval(() => {
      current += 2;
      if (current >= fullUrl.length) {
        setTypedChars(fullUrl.length);
        window.clearInterval(id);
      } else {
        setTypedChars(current);
      }
    }, stepMs);

    return () => window.clearInterval(id);
  }, [stage, d.sampleUrl, reducedMotion, isRunning]);

  const handleSelectStage = (next: DemoStage) => {
    setStage(next);
    setTypedChars(d.sampleUrl.length);
    setUserPaused(true);
  };

  const handleReplay = () => {
    setStage(0);
    setTypedChars(reducedMotion ? d.sampleUrl.length : 0);
    setUserPaused(reducedMotion);
  };

  const displayedUrl = d.sampleUrl.slice(0, typedChars);
  const progressScale = (stage + 1) / 4;
  const isParsed = stage >= 1;
  const isTailoring = stage >= 2;
  const isComplete = stage >= 3;

  const statusText =
    stage === 0
      ? d.statusTyping
      : stage === 1
        ? d.statusExtracting
        : stage === 2
          ? d.statusTailoring
          : d.statusReady;

  const cvHeaderTag = isComplete
    ? d.cvHeaderTagReady
    : isTailoring
      ? d.cvHeaderTagFilling
      : d.cvHeaderTagBase;

  return (
    <div
      ref={rootRef}
      className="entry flow-demo"
      data-stage={stage}
      role="region"
      aria-label={d.regionAria}
      onPointerEnter={() => setHoverOrFocus(true)}
      onPointerLeave={() => setHoverOrFocus(false)}
      onFocusCapture={() => setHoverOrFocus(true)}
      onBlurCapture={(e) => {
        const next = e.relatedTarget;
        if (!(next instanceof Node) || !rootRef.current?.contains(next)) {
          setHoverOrFocus(false);
        }
      }}
    >
      <div className="entry__head flow-demo__head">
        <div className="flow-demo__title-group">
          <span className="entry__title">{d.inputHeaderTitle}</span>
          <span className="num entry__tag">{d.inputHeaderTag}</span>
        </div>

        <div className="flow-demo__controls">
          <button
            type="button"
            className="flow-demo__ctrl-btn"
            aria-pressed={userPaused}
            aria-label={userPaused ? d.playAria : d.pauseAria}
            onClick={() => setUserPaused((p) => !p)}
          >
            {userPaused ? d.playLabel : d.pauseLabel}
          </button>
          <button
            type="button"
            className="flow-demo__ctrl-btn"
            aria-label={d.replayAria}
            onClick={handleReplay}
          >
            {d.replayLabel}
          </button>
        </div>
      </div>

      <div className="flow-demo__steps-bar">
        <div className="flow-demo__steps" role="group" aria-label={d.stepsAria}>
          {d.steps.map((label, idx) => {
            const stepStage = idx as DemoStage;
            const active = stage === stepStage;
            const done = stage > stepStage;
            return (
              <button
                key={label}
                type="button"
                aria-pressed={active}
                className={
                  active
                    ? 'flow-demo__step-btn is-active'
                    : done
                      ? 'flow-demo__step-btn is-done'
                      : 'flow-demo__step-btn'
                }
                onClick={() => handleSelectStage(stepStage)}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flow-demo__progress" aria-hidden="true">
          <div
            className="flow-demo__progress-fill"
            style={{ transform: `scaleX(${progressScale})` }}
          />
        </div>
      </div>

      <div className="notebook flow-demo__bed">
        <div className="flow-demo__source">
          <div className="flow-demo__url-slot" aria-live="off">
            <span className="flow-demo__url-text num">{displayedUrl}</span>
            {stage === 0 && !reducedMotion && (
              <span className="flow-demo__caret" aria-hidden="true" />
            )}
          </div>

          <p className="flow-demo__status" role="status" aria-live="polite">
            <span
              className={
                isComplete
                  ? 'flow-demo__dot flow-demo__dot--done'
                  : 'flow-demo__dot'
              }
              aria-hidden="true"
            />
            <span>{statusText}</span>
          </p>

          <div className={isParsed ? 'flow-demo__extracted is-visible' : 'flow-demo__extracted'}>
            <div className="flow-demo__extracted-head">
              <span className="badge badge--ready">{d.extractedPortalBadge}</span>
              <span className="flow-demo__context-note">{d.extractedContextNote}</span>
            </div>

            <div className="flow-demo__chips">
              {d.extractedSkills.map((skill, idx) => (
                <span
                  key={skill}
                  className={
                    isTailoring
                      ? 'badge badge--ready flow-demo__chip is-matched'
                      : 'badge flow-demo__chip'
                  }
                  style={{ transitionDelay: `${idx * 55}ms` }}
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="sheet cv-preview flow-demo__cv">
          <div className="flow-demo__cv-top">
            <div>
              <p className="cv-preview__name">
                <strong>{d.cvName}</strong>
              </p>
              <p className="cv-preview__contact">{d.cvContact}</p>
            </div>
            <span className={isComplete ? 'badge badge--ready num' : 'badge num'}>
              {cvHeaderTag}
            </span>
          </div>

          <p
            className={
              isTailoring
                ? 'cv-preview__headline flow-demo__cv-line is-tailored'
                : 'cv-preview__headline flow-demo__cv-line'
            }
          >
            {isTailoring ? d.cvHeadlineTailored : d.cvHeadlineBase}
          </p>

          <p
            className={
              isTailoring
                ? 'flow-demo__cv-copy is-tailored'
                : 'flow-demo__cv-copy'
            }
          >
            {isTailoring ? d.cvSummaryTailored : d.cvSummaryBase}
          </p>

          <div className="cv-preview__section">
            <div className="cv-preview__item-head">
              <strong>{d.cvExpRole}</strong>
              <span className="num">{d.cvExpPeriod}</span>
            </div>
            <ul>
              <li
                className={
                  isTailoring
                    ? 'flow-demo__bullet is-filled'
                    : 'flow-demo__bullet'
                }
              >
                {d.cvBullet1}
              </li>
              <li
                className={
                  isTailoring
                    ? 'flow-demo__bullet flow-demo__bullet--delay is-filled'
                    : 'flow-demo__bullet flow-demo__bullet--delay'
                }
              >
                {d.cvBullet2}
              </li>
            </ul>
          </div>

          <div className="flow-demo__chips">
            {d.cvSkills.map((skill, idx) => (
              <span
                key={skill}
                className={
                  isTailoring
                    ? 'badge badge--ready flow-demo__skill is-filled'
                    : 'badge flow-demo__skill'
                }
                style={{ transitionDelay: `${idx * 50}ms` }}
              >
                {skill}
              </span>
            ))}
          </div>

          <div className={isComplete ? 'flow-demo__export is-ready' : 'flow-demo__export'}>
            <div className="flow-demo__score-row">
              <span className="flow-demo__field-label">{d.atsScoreLabel}</span>
              <strong className="num">{isComplete ? d.atsScoreValue : '—'}</strong>
            </div>
            <div className="ats-meter" aria-hidden="true">
              <div
                className="ats-meter__fill ats-meter__fill--strong"
                style={{
                  transform: `scaleX(${isComplete ? 0.91 : isTailoring ? 0.58 : 0.12})`,
                }}
              />
              <span className="ats-meter__tick" />
            </div>
            <div className="flow-demo__export-foot">
              <div className="flow-demo__export-badges">
                <span className={isComplete ? 'badge badge--ready' : 'badge'}>{d.exportPdfBadge}</span>
                <span className={isComplete ? 'badge badge--ready' : 'badge'}>{d.exportDocxBadge}</span>
                <span className="badge">{d.exportHonestBadge}</span>
              </div>
              {tryHref && (
                <a className="flow-demo__try-link" href={tryHref}>
                  {d.tryOwnLinkCta}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
