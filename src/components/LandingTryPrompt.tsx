import { useEffect, useRef, useState } from 'react';
import { updateClerkOptions } from '@clerk/astro/client';
import {
  buildModalErrorFromApi,
  buildModalErrorFromCatch,
  type ModalErrorInfo,
} from '../lib/ai-errors';
import { CLERK_MODAL_APPEARANCE, getClerkLocalization } from '../lib/clerk-theme';
import type { GuestTrialClientPayload } from '../lib/guest-trial';
import { getMessages, type Locale } from '../lib/i18n';
import { getMatchScorePhrase } from '../lib/match-score';
import { prefersReducedMotion } from '../lib/motion';
import TailoringOverlay, { type TailoringOverlayState } from './TailoringOverlay';
import TurnstileWidget, { getPublicTurnstileSitekey } from './TurnstileWidget';

export const DRAFT_STORAGE_KEY = 'cv_tailor_pending_draft';
const GUEST_TRIAL_LOCAL_KEY = 'sastre_laboral_guest_trial_used';
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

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

function formatFileSizeKb(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface Props {
  isSignedIn: boolean;
  hasCompleteProfile?: boolean;
  initialGuestTrialUsed?: boolean;
  initialGuestTrial?: GuestTrialClientPayload | null;
  locale?: Locale;
}

export default function LandingTryPrompt({
  isSignedIn,
  hasCompleteProfile = false,
  initialGuestTrialUsed = false,
  initialGuestTrial = null,
  locale = 'en',
}: Props) {
  const t = getMessages(locale).prompt;

  const [jobUrl, setJobUrl] = useState('');
  const [jobText, setJobText] = useState('');
  const [onePage, setOnePage] = useState(false);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [urlFallbackHighlight, setUrlFallbackHighlight] = useState(false);

  const [guestTrialUsed, setGuestTrialUsed] = useState(initialGuestTrialUsed);
  const [guestTrial, setGuestTrial] = useState<GuestTrialClientPayload | null>(initialGuestTrial);
  const [overlayState, setOverlayState] = useState<TailoringOverlayState>('idle');
  const [overlayScore, setOverlayScore] = useState<number | undefined>(undefined);
  const [overlayError, setOverlayError] = useState<ModalErrorInfo | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileEnabled = Boolean(getPublicTurnstileSitekey());

  const [modalOpen, setModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<'default' | 'limit'>('default');
  const [authTab, setAuthTab] = useState<'signup' | 'signin'>('signup');
  const [clerkMounted, setClerkMounted] = useState(false);
  const [selectedSample, setSelectedSample] = useState('');
  const [sampleFlash, setSampleFlash] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const clerkContainerRef = useRef<HTMLDivElement | null>(null);
  const signUpTabRef = useRef<HTMLButtonElement | null>(null);
  const signInTabRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jobTextRef = useRef<HTMLTextAreaElement | null>(null);
  const sampleTimerRef = useRef<number | null>(null);
  const overlayTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isSignedIn) return;
    try {
      if (localStorage.getItem(GUEST_TRIAL_LOCAL_KEY) === '1') {
        setGuestTrialUsed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [isSignedIn]);

  useEffect(() => {
    return () => {
      if (sampleTimerRef.current) window.clearTimeout(sampleTimerRef.current);
      if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
    };
  }, []);

  const markGuestUsedLocally = () => {
    setGuestTrialUsed(true);
    try {
      localStorage.setItem(GUEST_TRIAL_LOCAL_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const openAuthModal = (
    tab: 'signup' | 'signin' = 'signup',
    reason: 'default' | 'limit' = 'default'
  ) => {
    setAuthTab(tab);
    setModalReason(reason);
    setModalOpen(true);
  };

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

  const handleFileChange = (fileList: FileList | null) => {
    const picked = fileList?.[0] ?? null;
    if (!picked) return;
    if (picked.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(t.guestFileTooLargeError);
      setCvFile(null);
      return;
    }
    setCvFile(picked);
    setErrorMsg('');
  };

  const runGuestTrial = async () => {
    if (guestTrialUsed) {
      saveDraft();
      openAuthModal('signup', 'limit');
      return;
    }

    if (!cvFile) {
      setErrorMsg(t.guestCvRequiredError);
      return;
    }

    if (!jobUrl.trim() && jobText.trim().length < 40) {
      setErrorMsg(t.validationError);
      return;
    }

    if (turnstileEnabled && !turnstileToken) {
      setErrorMsg(
        locale === 'en'
          ? 'Please complete the security check before continuing.'
          : 'Completa la verificación de seguridad antes de continuar.'
      );
      return;
    }

    setErrorMsg('');
    setUrlFallbackHighlight(false);
    setOverlayError(null);
    setOverlayScore(undefined);
    setOverlayState('running');

    try {
      const formData = new FormData();
      formData.append('file', cvFile);
      formData.append('jobUrl', jobUrl.trim());
      formData.append('jobDescription', jobText.trim());
      formData.append('onePage', String(onePage));
      if (turnstileToken) {
        formData.append('cf-turnstile-response', turnstileToken);
      }

      const res = await fetch('/api/guest-trial', {
        method: 'POST',
        body: formData,
      });

      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        trial?: GuestTrialClientPayload | null;
        code?: string;
        fallbackToPaste?: boolean;
        error?: string;
        errorTitle?: string;
        errorHint?: string;
        retryable?: boolean;
      } | null;

      if (res.status === 403 && payload?.code === 'GUEST_TRIAL_USED') {
        setOverlayState('idle');
        markGuestUsedLocally();
        if (payload.trial) {
          setGuestTrial(payload.trial);
        }
        saveDraft();
        openAuthModal('signup', 'limit');
        return;
      }

      if (payload?.fallbackToPaste || payload?.code === 'JOB_URL_FALLBACK') {
        setOverlayState('idle');
        setErrorMsg(payload.error || t.validationError);
        setUrlFallbackHighlight(true);
        window.requestAnimationFrame(() => {
          jobTextRef.current?.focus();
        });
        return;
      }

      if (!res.ok || !payload?.trial) {
        const modalErr = buildModalErrorFromApi(payload, res.status, locale);
        setOverlayError(modalErr);
        setOverlayState('error');
        return;
      }

      const completedTrial = payload.trial;
      markGuestUsedLocally();
      setOverlayScore(completedTrial.tailoredData.atsMatchScore);
      setOverlayState('success');

      const holdMs = prefersReducedMotion() ? 500 : 950;
      if (overlayTimerRef.current) window.clearTimeout(overlayTimerRef.current);
      overlayTimerRef.current = window.setTimeout(() => {
        overlayTimerRef.current = null;
        window.location.href = '/try';
      }, holdMs);
    } catch (err) {
      const modalErr = buildModalErrorFromCatch(err, locale);
      setOverlayError(modalErr);
      setOverlayState('error');
    } finally {
      if (turnstileEnabled) {
        setTurnstileToken('');
        setTurnstileResetKey((prev) => prev + 1);
      }
    }
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();

    const signedInNow = isSignedIn || Boolean(getBrowserClerk()?.user?.id);
    if (signedInNow) {
      if (!jobUrl.trim() && jobText.trim().length < 25) {
        setErrorMsg(t.validationError);
        return;
      }
      setErrorMsg('');
      saveDraft();
      window.location.href = hasCompleteProfile
        ? '/tailor?fromPrompt=1'
        : '/profile?continuePrompt=1';
      return;
    }

    void runGuestTrial();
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

  const showGuestResult = !isSignedIn && Boolean(guestTrial);
  const showGuestLocked = !isSignedIn && guestTrialUsed && !guestTrial;
  const showGuestForm = !isSignedIn && !guestTrialUsed;

  const headerTitle = isSignedIn
    ? t.cardTitle
    : showGuestResult
      ? t.guestReadyTitle
      : showGuestLocked
        ? t.guestUsedTitle
        : t.guestCardTitle;

  const headerTag = isSignedIn
    ? t.cardTag
    : showGuestResult
      ? t.guestReadyTag
      : showGuestLocked
        ? t.guestUsedTag
        : t.guestCardTag;

  const modalHeading = modalReason === 'limit' ? t.guestLimitModalTitle : t.modalTitle;
  const modalSub = modalReason === 'limit' ? t.guestLimitModalSub : t.modalSub;

  const trialCv = guestTrial?.tailoredData ?? null;
  const trialScore = Math.max(0, Math.min(100, Math.round(trialCv?.atsMatchScore ?? 0)));

  return (
    <>
      <div className="entry prompt-notebook">
        <div className="entry__head">
          <span className="entry__title">{headerTitle}</span>
          <span className="num entry__tag">{headerTag}</span>
        </div>

        {showGuestResult && guestTrial && trialCv ? (
          <div className="notebook prompt-notebook__body guest-result">
            <div className="guest-result__summary">
              <div className="guest-result__meta">
                <h3 className="guest-result__role">
                  {guestTrial.jobTitle || trialCv.targetJobTitle}
                </h3>
                {(guestTrial.companyName || trialCv.targetCompany) && (
                  <p className="guest-result__company">
                    {guestTrial.companyName || trialCv.targetCompany}
                  </p>
                )}
              </div>

              <div className="ats-scan-box">
                <div className="ats-scan-box__head">
                  <span>{t.guestResultAtsLabel}</span>
                  <span className="ats-scan-box__score num">{trialScore}%</span>
                </div>
                <p className="match-score-hint">{getMatchScorePhrase(trialScore, locale)}</p>
                <div
                  className="ats-meter"
                  role="progressbar"
                  aria-label={t.guestResultAtsLabel}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={trialScore}
                >
                  <div
                    className={
                      trialScore >= 75
                        ? 'ats-meter__fill ats-meter__fill--strong'
                        : 'ats-meter__fill'
                    }
                    style={{ transform: `scaleX(${trialScore / 100})` }}
                  />
                  <span className="ats-meter__tick" aria-hidden="true" />
                </div>
              </div>

              <a className="btn btn--primary btn--full" href="/try">
                {t.guestOpenWorkspaceBtn}
              </a>

              <div className="guest-result__downloads">
                <a className="btn btn--quiet" href={guestTrial.pdfDownloadUrl} download>
                  {t.guestDownloadPdf}
                </a>
                <a className="btn btn--quiet" href={guestTrial.docxDownloadUrl} download>
                  {t.guestDownloadDocx}
                </a>
              </div>
            </div>

            <div className="guest-result__upsell">
              <strong>{t.guestUpsellTitle}</strong>
              <p className="panel-copy">{t.guestUpsellBody}</p>
              <div className="guest-result__upsell-actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => openAuthModal('signup', 'limit')}
                >
                  {t.guestUpsellCta}
                </button>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => openAuthModal('signup', 'limit')}
                >
                  {t.guestTryAnotherBtn}
                </button>
              </div>
            </div>
          </div>
        ) : showGuestLocked ? (
          <div className="notebook prompt-notebook__body guest-locked">
            <div className="guest-locked__copy">
              <h3 className="guest-locked__title">{t.guestUsedHeading}</h3>
              <p className="panel-copy">{t.guestUsedBody}</p>
            </div>
            <div className="guest-locked__actions">
              <button
                type="button"
                className="btn btn--primary btn--full"
                onClick={() => openAuthModal('signup', 'limit')}
              >
                {t.guestUpsellCta}
              </button>
              <button
                type="button"
                className="btn btn--quiet btn--full"
                onClick={() => openAuthModal('signin', 'limit')}
              >
                {t.tabSignIn}
              </button>
            </div>
          </div>
        ) : (
          <form
            className="notebook prompt-notebook__body"
            data-sample-flash={sampleFlash ? 'true' : undefined}
            onSubmit={handleSubmit}
            noValidate
          >
            {showGuestForm && (
              <div className="field-box guest-cv-picker">
                <label htmlFor="landing-guest-cv">{t.guestCvLabel}</label>
                <input
                  ref={fileInputRef}
                  id="landing-guest-cv"
                  name="file"
                  type="file"
                  accept=".pdf,.docx,.odt,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.oasis.opendocument.text,text/plain"
                  className="sr-only"
                  onChange={(e) => handleFileChange(e.target.files)}
                />
                <div className="guest-cv-picker__row">
                  <button
                    type="button"
                    className="btn btn--quiet guest-cv-picker__btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {cvFile ? t.guestCvChangeBtn : t.guestCvSelectBtn}
                  </button>
                  <div className="guest-cv-picker__info">
                    {cvFile ? (
                      <>
                        <span className="guest-cv-picker__filename">{cvFile.name}</span>
                        <span className="guest-cv-picker__meta num">
                          {formatFileSizeKb(cvFile.size)}
                        </span>
                      </>
                    ) : (
                      <span className="guest-cv-picker__hint">{t.guestCvHint}</span>
                    )}
                  </div>
                </div>
              </div>
            )}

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
                  if (urlFallbackHighlight) setUrlFallbackHighlight(false);
                }}
              />
            </div>

            <div
              className={
                urlFallbackHighlight
                  ? 'field-box field-box--area field-box--highlight'
                  : 'field-box field-box--area'
              }
            >
              <label htmlFor="landing-job-text">{t.jobTextLabel}</label>
              <textarea
                ref={jobTextRef}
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
                  if (urlFallbackHighlight) setUrlFallbackHighlight(false);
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
                    setUrlFallbackHighlight(false);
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

            {showGuestForm && turnstileEnabled && (
              <TurnstileWidget
                action="guest-trial"
                locale={locale}
                resetKey={turnstileResetKey}
                onTokenChange={(token) => {
                  setTurnstileToken(token);
                  if (token && errorMsg) setErrorMsg('');
                }}
              />
            )}

            <p
              id="landing-prompt-help"
              className={errorMsg ? 'field-help field-help--error' : 'field-help'}
              role={errorMsg ? 'alert' : 'status'}
              aria-live="polite"
            >
              {errorMsg || (showGuestForm ? t.guestDefaultHint : t.defaultHint)}
            </p>

            <div className="entry__foot">
              <button type="submit" className="btn btn--primary btn--full">
                {showGuestForm ? t.guestSubmitButton : t.submitButton}
              </button>
            </div>
          </form>
        )}
      </div>

      <TailoringOverlay
        state={overlayState}
        mode="generate"
        locale={locale}
        score={overlayScore}
        error={overlayError}
        onDismiss={() => {
          setOverlayState('idle');
          setOverlayError(null);
        }}
        onRetry={() => {
          void runGuestTrial();
        }}
      />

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
                {modalHeading}
              </h2>
              <p className="auth-dialog__sub">{modalSub}</p>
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
