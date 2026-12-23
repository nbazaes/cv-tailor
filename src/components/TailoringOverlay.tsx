import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ModalErrorInfo } from '../lib/ai-errors';
import { getMessages, type Locale } from '../lib/i18n';

export type TailoringOverlayState = 'idle' | 'running' | 'success' | 'error';
export type TailoringOverlayMode = 'generate' | 'refine' | 'upload';
export type TailoringOverlayStage = 'analyzing' | 'tailoring' | 'grounding' | 'typesetting';

interface Props {
  state: TailoringOverlayState;
  mode?: TailoringOverlayMode;
  locale?: Locale;
  serverStage?: TailoringOverlayStage | null;
  score?: number;
  previousScore?: number;
  error?: ModalErrorInfo | null;
  onDismiss?: () => void;
  onRetry?: () => void;
}

const STEP_INTERVAL_MS: Record<TailoringOverlayMode, number> = {
  generate: 3800,
  refine: 3400,
  upload: 2600,
};

const WAIT_TIP_INTERVAL_MS = 4600;

export default function TailoringOverlay({
  state,
  mode = 'generate',
  locale = 'es',
  serverStage = null,
  score,
  previousScore,
  error = null,
  onDismiss,
  onRetry,
}: Props) {
  const overlayCopy = getMessages(locale).overlay;
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [creepProgress, setCreepProgress] = useState(0.08);
  const [tipIndex, setTipIndex] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const steps = overlayCopy[mode].steps;
  const waitTips = overlayCopy.waitTips;
  const totalSteps = steps.length;
  const isOpen = state === 'running' || state === 'success' || state === 'error';
  const isSuccess = state === 'success';
  const isError = state === 'error';

  // Sync native top-layer <dialog>, apply native `inert` to background landmarks, and manage focus
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const root = document.documentElement;
    const mainEl = document.getElementById('main') as (HTMLElement & { inert?: boolean }) | null;
    const headerEl = document.querySelector('.masthead') as (HTMLElement & { inert?: boolean }) | null;
    const footerEl = document.querySelector('.colophon') as (HTMLElement & { inert?: boolean }) | null;
    const bgLandmarks = [mainEl, headerEl, footerEl].filter(
      (el): el is HTMLElement & { inert?: boolean } => Boolean(el)
    );

    const setBackgroundInert = (blocked: boolean) => {
      for (const el of bgLandmarks) {
        if (el.contains(dialog)) continue;
        if ('inert' in el) {
          el.inert = blocked;
        }
        if (blocked) {
          el.setAttribute('inert', '');
        } else {
          el.removeAttribute('inert');
        }
      }
    };

    if (isOpen) {
      if (!previousFocusRef.current && document.activeElement instanceof HTMLElement) {
        previousFocusRef.current = document.activeElement;
      }
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      }
      root.dataset.tailoringBusy = 'true';
      mainEl?.setAttribute('aria-busy', String(state === 'running'));
      setBackgroundInert(true);
      if (state === 'error') {
        const firstAction = dialog.querySelector<HTMLButtonElement>('.tailoring-overlay__actions button');
        (firstAction ?? dialog).focus();
      } else {
        dialog.focus();
      }
    } else {
      if (dialog.open) {
        try {
          dialog.close();
        } catch {
          dialog.removeAttribute('open');
        }
      }
      delete root.dataset.tailoringBusy;
      mainEl?.removeAttribute('aria-busy');
      setBackgroundInert(false);
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
      previousFocusRef.current = null;
    }

    return () => {
      delete root.dataset.tailoringBusy;
      mainEl?.removeAttribute('aria-busy');
      setBackgroundInert(false);
    };
  }, [isOpen, state, mounted]);

  // Synchronize step index with real server stages when streaming, or fall back to calibrated pacing
  useEffect(() => {
    if (state !== 'running') {
      if (state === 'idle') {
        setStepIndex(0);
        setCreepProgress(0.08);
        setTipIndex(0);
      }
      return;
    }

    if (mode === 'generate' && serverStage) {
      if (serverStage === 'analyzing') {
        setStepIndex(0);
        return;
      }
      if (serverStage === 'tailoring') {
        setStepIndex((prev) => Math.max(prev, 1));
        // Smoothly advance through drafting sub-steps (1 -> 2 -> 3) while holding before Step 5 (typesetting)
        const maxDraftStep = Math.max(1, totalSteps - 2);
        const interval = window.setInterval(() => {
          setStepIndex((prev) => (prev < maxDraftStep ? prev + 1 : prev));
        }, STEP_INTERVAL_MS.generate);
        return () => window.clearInterval(interval);
      }
      if (serverStage === 'grounding') {
        setStepIndex(Math.max(0, totalSteps - 2));
        return;
      }
      if (serverStage === 'typesetting') {
        setStepIndex(totalSteps - 1);
        return;
      }
    }

    setStepIndex(0);
    const interval = window.setInterval(() => {
      setStepIndex((prev) => (prev < totalSteps - 1 ? prev + 1 : prev));
    }, STEP_INTERVAL_MS[mode]);

    return () => window.clearInterval(interval);
  }, [state, mode, serverStage, totalSteps]);

  // Smooth asymptotic progress creep so the meter never feels frozen during longer AI calls
  useEffect(() => {
    if (state !== 'running') {
      if (state === 'success') setCreepProgress(1);
      return;
    }

    const startedAt = Date.now();
    const tick = window.setInterval(() => {
      const elapsedSec = (Date.now() - startedAt) / 1000;
      // Smooth exponential approach toward 0.94 over ~25s without ever stalling abruptly
      const asymptotic = 0.08 + 0.86 * (1 - Math.exp(-elapsedSec / 11));
      setCreepProgress((prev) => Math.max(prev, Math.min(0.95, asymptotic)));
    }, 280);

    return () => window.clearInterval(tick);
  }, [state]);

  // Rotate concise atelier craft notes while running so wait time feels shorter and purposeful
  useEffect(() => {
    if (state !== 'running' || waitTips.length <= 1) return;
    const tipTimer = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % waitTips.length);
    }, WAIT_TIP_INTERVAL_MS);
    return () => window.clearInterval(tipTimer);
  }, [state, waitTips.length]);

  const activeIdx = isSuccess ? totalSteps - 1 : Math.min(stepIndex, totalSteps - 1);
  const stageFloor = isSuccess
    ? 1
    : Math.min(0.94, (activeIdx + 0.45) / totalSteps);
  const progressFraction = isSuccess
    ? 1
    : Math.min(0.96, Math.max(stageFloor, creepProgress));

  const headerTag = isError
    ? overlayCopy.errorTag
    : isSuccess
      ? '100%'
      : `${String(activeIdx + 1).padStart(2, '0')} / ${String(totalSteps).padStart(2, '0')}`;

  const headline = isError
    ? error?.title || overlayCopy.errors.UNKNOWN_ERROR.title
    : isSuccess
      ? overlayCopy[mode].successTitle
      : steps[activeIdx];

  const subcopy = isError
    ? error?.message || overlayCopy.errors.UNKNOWN_ERROR.message
    : isSuccess
      ? mode === 'generate'
        ? overlayCopy.generate.successSub(score)
        : mode === 'refine'
          ? overlayCopy.refine.successSub(previousScore, score)
          : overlayCopy.upload.successSub()
      : overlayCopy.pleaseWaitHint;

  const canRetry = Boolean(isError && error?.retryable && onRetry);
  const activeTip = waitTips[tipIndex % waitTips.length] || '';

  const dialogNode = (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      className={
        isError
          ? 'tailoring-overlay tailoring-overlay--error'
          : isSuccess
            ? 'tailoring-overlay tailoring-overlay--success'
            : 'tailoring-overlay'
      }
      aria-label={overlayCopy.dialogAria}
      aria-modal="true"
      onCancel={(e) => {
        if (isError && onDismiss) {
          e.preventDefault();
          onDismiss();
          return;
        }
        // Prevent Esc from closing the blocking overlay mid-operation
        e.preventDefault();
      }}
      onClick={(e) => {
        if (isError && onDismiss && e.target === dialogRef.current) {
          onDismiss();
        }
      }}
    >
      <div className="entry tailoring-overlay__panel">
        <div className="entry__head">
          <span className="entry__title">{overlayCopy[mode].headerTitle}</span>
          <span
            className={
              isError
                ? 'num entry__tag tailoring-overlay__tag--error'
                : isSuccess
                  ? 'num entry__tag tailoring-overlay__tag--done'
                  : 'num entry__tag'
            }
          >
            {headerTag}
          </span>
        </div>

        <div className="notebook tailoring-overlay__body">
          <div className="tailoring-overlay__stage-head">
            <div
              className={
                isError
                  ? 'tailoring-emblem tailoring-emblem--error'
                  : isSuccess
                    ? 'tailoring-emblem tailoring-emblem--success'
                    : 'tailoring-emblem'
              }
              aria-hidden="true"
            >
              {isError ? (
                <svg
                  className="tailoring-emblem__svg"
                  width="32"
                  height="32"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12.5" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              ) : isSuccess ? (
                <svg
                  className="tailoring-emblem__svg"
                  width="36"
                  height="36"
                  viewBox="0 0 36 36"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle
                    className="tailoring-emblem__ring"
                    cx="18"
                    cy="18"
                    r="14"
                    pathLength={1}
                  />
                  <path
                    className="tailoring-emblem__check"
                    d="M11.5 18.5l4.3 4.3 8.9-9.2"
                    pathLength={1}
                  />
                </svg>
              ) : (
                <svg
                  className="tailoring-emblem__svg keep-motion"
                  width="36"
                  height="36"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <g className="tailoring-emblem__blade tailoring-emblem__blade--upper keep-motion">
                    <circle cx="6" cy="18" r="3" />
                    <line x1="20" y1="4" x2="8.12" y2="15.88" />
                  </g>
                  <g className="tailoring-emblem__blade tailoring-emblem__blade--lower keep-motion">
                    <circle cx="6" cy="6" r="3" />
                    <line x1="8.12" y1="8.12" x2="12" y2="12" />
                    <line x1="14.47" y1="14.48" x2="20" y2="20" />
                  </g>
                </svg>
              )}
            </div>

            <div
              className="tailoring-overlay__copy"
              role={isError ? 'alert' : 'status'}
              aria-live={isError ? 'assertive' : 'polite'}
            >
              <h2
                key={isError ? `err-${error?.code || 'unknown'}` : isSuccess ? 'done' : `step-${activeIdx}`}
                className="tailoring-overlay__headline"
              >
                {headline}
              </h2>
              <p className="tailoring-overlay__sub">{subcopy}</p>
            </div>
          </div>

          {isError ? (
            <>
              {error?.hint && (
                <p className="tailoring-overlay__hint">{error.hint}</p>
              )}

              <div className="tailoring-overlay__actions">
                {canRetry && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={onRetry}
                  >
                    {overlayCopy.retryBtn}
                  </button>
                )}
                {onDismiss && (
                  <button
                    type="button"
                    className="btn btn--quiet"
                    onClick={onDismiss}
                  >
                    {canRetry ? overlayCopy.closeBtn : overlayCopy.backBtn}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {state === 'running' && (
                <div className="tailoring-loom" aria-hidden="true">
                  <div className="tailoring-loom__sheet">
                    <div className="tailoring-loom__scan" />
                    <div className="tailoring-loom__head">
                      <span className="tailoring-loom__bar tailoring-loom__bar--title is-lit" />
                      <span
                        className={
                          activeIdx >= 1
                            ? 'tailoring-loom__bar tailoring-loom__bar--sub is-lit'
                            : 'tailoring-loom__bar tailoring-loom__bar--sub'
                        }
                      />
                    </div>
                    <div className="tailoring-loom__rows">
                      <span
                        className={
                          activeIdx >= 1
                            ? 'tailoring-loom__bar tailoring-loom__bar--w92 is-lit'
                            : 'tailoring-loom__bar tailoring-loom__bar--w92 is-stitching'
                        }
                      />
                      <span
                        className={
                          activeIdx >= 2
                            ? 'tailoring-loom__bar tailoring-loom__bar--w78 is-lit'
                            : activeIdx === 1
                              ? 'tailoring-loom__bar tailoring-loom__bar--w78 is-stitching'
                              : 'tailoring-loom__bar tailoring-loom__bar--w78'
                        }
                      />
                      <span
                        className={
                          activeIdx >= 3
                            ? 'tailoring-loom__bar tailoring-loom__bar--w86 is-lit'
                            : activeIdx === 2
                              ? 'tailoring-loom__bar tailoring-loom__bar--w86 is-stitching'
                              : 'tailoring-loom__bar tailoring-loom__bar--w86'
                        }
                      />
                    </div>
                    <div className="tailoring-loom__chips">
                      {[0, 1, 2, 3].map((chipIdx) => (
                        <span
                          key={chipIdx}
                          className={
                            activeIdx >= chipIdx + 1
                              ? 'tailoring-loom__chip is-lit'
                              : 'tailoring-loom__chip'
                          }
                        />
                      ))}
                    </div>
                    <div className="tailoring-loom__thread">
                      <span className="tailoring-loom__needle" />
                    </div>
                  </div>
                  {activeTip && (
                    <p key={tipIndex} className="tailoring-loom__tip">
                      {activeTip}
                    </p>
                  )}
                </div>
              )}

              <div
                className="ats-meter"
                role="progressbar"
                aria-label={overlayCopy.dialogAria}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progressFraction * 100)}
              >
                <div
                  className={
                    isSuccess
                      ? 'ats-meter__fill ats-meter__fill--strong'
                      : 'ats-meter__fill'
                  }
                  style={{ transform: `scaleX(${progressFraction})` }}
                />
              </div>

              <ol className="tailoring-steps">
                {steps.map((label, idx) => {
                  const done = isSuccess || idx < activeIdx;
                  const current = !isSuccess && idx === activeIdx;
                  const itemClass = done
                    ? 'tailoring-step is-done'
                    : current
                      ? 'tailoring-step is-current'
                      : 'tailoring-step';

                  return (
                    <li key={label} className={itemClass}>
                      <span className="tailoring-step__marker" aria-hidden="true">
                        {done ? (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M3.2 8.4l3.1 3.1 6.5-6.8" />
                          </svg>
                        ) : (
                          <span className="num">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        )}
                      </span>
                      <span className="tailoring-step__text">{label}</span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      </div>
    </dialog>
  );

  if (mounted && typeof document !== 'undefined') {
    return createPortal(dialogNode, document.body);
  }

  return dialogNode;
}
