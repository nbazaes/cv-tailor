import { useEffect, useRef, useState } from 'react';
import { updateClerkOptions } from '@clerk/astro/client';
import { CLERK_MODAL_APPEARANCE, getClerkLocalization } from '../lib/clerk-theme';
import { getMessages, type Locale } from '../lib/i18n';
import { prefersReducedMotion } from '../lib/motion';

export const DRAFT_STORAGE_KEY = 'cv_tailor_pending_draft';

interface ClerkGlobal {
  loaded?: boolean;
  user?: { id: string } | null;
  mountSignUp?: (el: HTMLElement, props?: Record<string, unknown>) => void;
  unmountSignUp?: (el: HTMLElement) => void;
  mountSignIn?: (el: HTMLElement, props?: Record<string, unknown>) => void;
  unmountSignIn?: (el: HTMLElement) => void;
}

function getBrowserClerk(): ClerkGlobal | undefined {
  return (window as unknown as { Clerk?: ClerkGlobal }).Clerk;
}

interface Props {
  isSignedIn: boolean;
  hasCompleteProfile?: boolean;
  locale?: Locale;
}

export default function LandingTryPrompt({
  isSignedIn,
  hasCompleteProfile = false,
  locale = 'en',
}: Props) {
  const t = getMessages(locale).prompt;

  const [jobUrl, setJobUrl] = useState('');
  const [jobText, setJobText] = useState('');
  const [onePage, setOnePage] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [authTab, setAuthTab] = useState<'signup' | 'signin'>('signup');
  const [clerkMounted, setClerkMounted] = useState(false);
  const [selectedSample, setSelectedSample] = useState('');
  const [sampleFlash, setSampleFlash] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const clerkContainerRef = useRef<HTMLDivElement | null>(null);
  const signUpTabRef = useRef<HTMLButtonElement | null>(null);
  const signInTabRef = useRef<HTMLButtonElement | null>(null);
  const sampleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sampleTimerRef.current) window.clearTimeout(sampleTimerRef.current);
    };
  }, []);

  const switchAuthTab = (next: 'signup' | 'signin') => {
    if (next === authTab) return;
    const prevEl = authTab === 'signup' ? signUpTabRef.current : signInTabRef.current;
    const nextEl = next === 'signup' ? signUpTabRef.current : signInTabRef.current;
    const prevRect = !prefersReducedMotion() && prevEl ? prevEl.getBoundingClientRect() : null;

    setAuthTab(next);

    if (prevRect && nextEl) {
      window.requestAnimationFrame(() => {
        const nextRect = nextEl.getBoundingClientRect();
        const dx = prevRect.left - nextRect.left;
        const dy = prevRect.top - nextRect.top;
        const sx = nextRect.width > 0 ? prevRect.width / nextRect.width : 1;
        try {
          nextEl.animate(
            [
              {
                transformOrigin: 'top left',
                transform: `translate(${dx}px, ${dy}px) scaleX(${sx})`,
              },
              { transformOrigin: 'top left', transform: 'none' },
            ],
            {
              duration: 220,
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              pseudoElement: '::before',
            }
          );
        } catch {}
      });
    }
  };

  const saveDraft = () => {
    try {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          jobUrl: jobUrl.trim(),
          jobDescription: jobText.trim(),
          onePage,
          savedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage errors in restricted modes
    }
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!jobUrl.trim() && jobText.trim().length < 25) {
      setErrorMsg(t.validationError);
      return;
    }
    setErrorMsg('');
    saveDraft();

    const signedInNow = isSignedIn || Boolean(getBrowserClerk()?.user?.id);
    if (signedInNow) {
      window.location.href = hasCompleteProfile
        ? '/tailor?fromPrompt=1'
        : '/profile?continuePrompt=1';
      return;
    }

    setModalOpen(true);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  useEffect(() => {
    if (!modalOpen) {
      setClerkMounted(false);
      return;
    }

    let cancelled = false;
    let mountedEl: HTMLDivElement | null = null;
    let mountedMode: 'signup' | 'signin' = authTab;
    let intervalId: number | null = null;

    const tryMountClerk = (): boolean => {
      if (cancelled || mountedEl || !clerkContainerRef.current) return Boolean(mountedEl);
      const clerk = getBrowserClerk();
      if (!clerk || clerk.loaded === false) {
        return false;
      }

      const mountFn = authTab === 'signup' ? clerk.mountSignUp : clerk.mountSignIn;
      if (!mountFn) {
        return false;
      }

      const container = clerkContainerRef.current;
      mountedEl = container;
      mountedMode = authTab;

      try {
        updateClerkOptions({
          localization: getClerkLocalization(locale),
        });
      } catch {
        // Ignore if Clerk store is not yet ready
      }

      const redirectTarget = '/profile?continuePrompt=1';
      if (authTab === 'signup' && clerk.mountSignUp) {
        clerk.mountSignUp(container, {
          routing: 'virtual',
          forceRedirectUrl: redirectTarget,
          fallbackRedirectUrl: redirectTarget,
          signInUrl: '/sign-in',
          appearance: CLERK_MODAL_APPEARANCE,
        });
      } else if (authTab === 'signin' && clerk.mountSignIn) {
        clerk.mountSignIn(container, {
          routing: 'virtual',
          forceRedirectUrl: redirectTarget,
          fallbackRedirectUrl: redirectTarget,
          signUpUrl: '/sign-up',
          appearance: CLERK_MODAL_APPEARANCE,
        });
      }

      setClerkMounted(true);
      return true;
    };

    if (!tryMountClerk()) {
      setClerkMounted(false);
      let attempts = 0;
      intervalId = window.setInterval(() => {
        attempts += 1;
        if (tryMountClerk() || attempts >= 25) {
          if (intervalId !== null) {
            window.clearInterval(intervalId);
            intervalId = null;
          }
        }
      }, 200);
    }

    return () => {
      cancelled = true;
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      const clerk = getBrowserClerk();
      if (mountedEl && clerk) {
        try {
          if (mountedMode === 'signup') clerk.unmountSignUp?.(mountedEl);
          else clerk.unmountSignIn?.(mountedEl);
        } catch {
          // Ignore unmount cleanup warnings
        }
      }
      mountedEl = null;
    };
  }, [modalOpen, authTab, locale]);

  return (
    <>
      <div className="entry prompt-notebook">
        <div className="entry__head">
          <span className="entry__title">{t.cardTitle}</span>
          <span className="num entry__tag">{t.cardTag}</span>
        </div>

        <form
          className="notebook prompt-notebook__body"
          data-sample-flash={sampleFlash ? 'true' : undefined}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="field-box field-box--primary-link">
            <label htmlFor="landing-job-url">{t.jobLinkLabel}</label>
            <input
              id="landing-job-url"
              name="jobUrl"
              type="url"
              inputMode="url"
              autoComplete="off"
              aria-describedby="landing-prompt-help"
              aria-invalid={errorMsg ? 'true' : undefined}
              placeholder={t.jobLinkPlaceholder}
              value={jobUrl}
              onChange={(e) => {
                setJobUrl(e.target.value);
                if (selectedSample) setSelectedSample('');
                if (errorMsg) setErrorMsg('');
              }}
            />
          </div>

          <div className="field-box field-box--area">
            <label htmlFor="landing-job-text">{t.jobTextLabel}</label>
            <textarea
              id="landing-job-text"
              name="jobDescription"
              rows={4}
              aria-describedby="landing-prompt-help"
              aria-invalid={errorMsg ? 'true' : undefined}
              placeholder={t.jobTextPlaceholder}
              value={jobText}
              onChange={(e) => {
                setJobText(e.target.value);
                if (selectedSample) setSelectedSample('');
                if (errorMsg) setErrorMsg('');
              }}
            />
          </div>

          <div className="sample-row" role="group" aria-label={t.sampleGroupAria}>
            <span className="sample-row__label">{t.loadSample}</span>
            {t.samples.map((sample) => (
              <button
                key={sample.label}
                type="button"
                aria-pressed={selectedSample === sample.label}
                className={
                  selectedSample === sample.label ? 'chip-btn is-selected' : 'chip-btn'
                }
                onClick={() => {
                  setJobUrl(sample.url);
                  setJobText(sample.text);
                  setSelectedSample(sample.label);
                  setErrorMsg('');
                  if (sampleTimerRef.current) window.clearTimeout(sampleTimerRef.current);
                  setSampleFlash(false);
                  window.requestAnimationFrame(() => {
                    setSampleFlash(true);
                    sampleTimerRef.current = window.setTimeout(() => {
                      setSampleFlash(false);
                    }, 260);
                  });
                }}
              >
                {sample.label}
              </button>
            ))}
          </div>

          <label className="check-inline">
            <input
              type="checkbox"
              name="onePage"
              checked={onePage}
              onChange={(e) => setOnePage(e.target.checked)}
            />
            <span>{t.onePageLabel}</span>
          </label>

          <p
            id="landing-prompt-help"
            className={errorMsg ? 'field-help field-help--error' : 'field-help'}
            role={errorMsg ? 'alert' : 'status'}
            aria-live="polite"
          >
            {errorMsg || t.defaultHint}
          </p>

          <div className="entry__foot">
            <button type="submit" className="btn btn--primary btn--full">
              {t.submitButton}
            </button>
          </div>
        </form>
      </div>

      <dialog
        ref={dialogRef}
        className="auth-dialog"
        aria-labelledby="auth-dialog-title"
        onClose={() => setModalOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setModalOpen(false);
        }}
      >
        <div className="auth-dialog__inner">
          <div className="auth-dialog__top">
            <div>
              <h2 id="auth-dialog-title" className="auth-dialog__heading">
                {t.modalTitle}
              </h2>
              <p className="auth-dialog__sub">{t.modalSub}</p>
            </div>
            <button
              type="button"
              className="btn btn--quiet btn--compact"
              onClick={() => setModalOpen(false)}
              aria-label={t.modalCloseAria}
            >
              {t.modalClose}
            </button>
          </div>

          <div className="notebook auth-dialog__bed">
            <div
              className="seg auth-dialog__tabs"
              role="tablist"
              aria-label={t.authTabsAria}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const next = authTab === 'signup' ? 'signin' : 'signup';
                  switchAuthTab(next);
                  if (next === 'signup') signUpTabRef.current?.focus();
                  else signInTabRef.current?.focus();
                }
              }}
            >
              <button
                ref={signUpTabRef}
                id="auth-tab-signup"
                type="button"
                role="tab"
                aria-selected={authTab === 'signup'}
                aria-controls="auth-tabpanel"
                tabIndex={authTab === 'signup' ? 0 : -1}
                className={authTab === 'signup' ? 'seg__btn is-active' : 'seg__btn'}
                onClick={() => switchAuthTab('signup')}
              >
                {t.tabSignUp}
              </button>
              <button
                ref={signInTabRef}
                id="auth-tab-signin"
                type="button"
                role="tab"
                aria-selected={authTab === 'signin'}
                aria-controls="auth-tabpanel"
                tabIndex={authTab === 'signin' ? 0 : -1}
                className={authTab === 'signin' ? 'seg__btn is-active' : 'seg__btn'}
                onClick={() => switchAuthTab('signin')}
              >
                {t.tabSignIn}
              </button>
            </div>

            <div
              id="auth-tabpanel"
              role="tabpanel"
              aria-labelledby={authTab === 'signup' ? 'auth-tab-signup' : 'auth-tab-signin'}
            >
              <div ref={clerkContainerRef} className="auth-dialog__clerk" />

              {!clerkMounted && (
                <div className="auth-dialog__fallback">
                  <a
                    className="btn btn--primary"
                    href={
                      authTab === 'signup'
                        ? '/sign-up?redirect_url=%2Fprofile%3FcontinuePrompt%3D1'
                        : '/sign-in?redirect_url=%2Fprofile%3FcontinuePrompt%3D1'
                    }
                  >
                    {authTab === 'signup' ? t.fallbackSignUp : t.fallbackSignIn}
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
