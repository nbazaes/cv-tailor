import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExtensionMessage } from '../background/service-worker';
import {
  API_ORIGIN,
  ExtensionApiError,
  fetchExtensionMe,
  generateTailoredCv,
  revokeCurrentExtensionToken,
  type ExtensionErrorInfo,
  type ExtensionMeResponse,
  type TailorGenerateResult,
} from '../lib/api';
import { detectDefaultLocale, EXT_MESSAGES } from '../lib/i18n';
import {
  getStoredLocale,
  getStoredTheme,
  getStoredToken,
  saveStoredLocale,
  saveStoredTheme,
  type ExtLocale,
  type ExtTheme,
} from '../lib/storage';
import ConnectView from './components/ConnectView';
import ResultView from './components/ResultView';
import TailorFormView, { type TailorFormSubmission } from './components/TailorFormView';
import TailoringProgressView from './components/TailoringProgressView';

type PanelState =
  | 'loading'
  | 'disconnected'
  | 'profile_incomplete'
  | 'ready'
  | 'generating'
  | 'result'
  | 'quota_reached';

const EMPTY_DRAFT: TailorFormSubmission = {
  jobTitle: '',
  companyName: '',
  jobUrl: '',
  location: '',
  jobDescription: '',
  onePage: false,
};

function applyTheme(theme: ExtTheme) {
  const root = document.documentElement;
  if (theme === 'system') {
    root.removeAttribute('data-mode');
  } else {
    root.setAttribute('data-mode', theme);
  }
}

function isFreeQuotaExhausted(info: ExtensionMeResponse | null): boolean {
  if (!info) return false;
  return (
    info.quota.planTier === 'free' &&
    info.quota.maxTailoredCvs !== null &&
    info.quota.usedTailoredCvs >= info.quota.maxTailoredCvs
  );
}

export default function App() {
  const [locale, setLocale] = useState<ExtLocale>(() => detectDefaultLocale());
  const [theme, setTheme] = useState<ExtTheme>('system');
  const [panelState, setPanelState] = useState<PanelState>('loading');
  const [me, setMe] = useState<ExtensionMeResponse | null>(null);
  const [draft, setDraft] = useState<TailorFormSubmission>(EMPTY_DRAFT);
  const [result, setResult] = useState<TailorGenerateResult | null>(null);
  const [apiError, setApiError] = useState<ExtensionErrorInfo | null>(null);
  const [disconnectNotice, setDisconnectNotice] = useState('');

  const abortRef = useRef<AbortController | null>(null);

  const t = EXT_MESSAGES[locale];
  const siteUrl = me?.siteUrl || API_ORIGIN;

  const refreshSession = useCallback(async (activeLocale: ExtLocale) => {
    setPanelState('loading');
    setApiError(null);
    const token = await getStoredToken();
    if (!token) {
      setMe(null);
      setPanelState('disconnected');
      return;
    }

    try {
      const info = await fetchExtensionMe(activeLocale);
      setMe(info);
      setDisconnectNotice('');
      if (!info.profileComplete) {
        setPanelState('profile_incomplete');
        return;
      }
      if (isFreeQuotaExhausted(info)) {
        setPanelState('quota_reached');
        return;
      }
      setPanelState('ready');
    } catch (err) {
      if (err instanceof ExtensionApiError) {
        if (err.status === 401) {
          setMe(null);
          setDisconnectNotice(EXT_MESSAGES[activeLocale].sessionExpiredNotice);
          setPanelState('disconnected');
          return;
        }
        setApiError(err.toErrorInfo());
      } else {
        const e = EXT_MESSAGES[activeLocale].errors;
        setApiError({
          title: e.networkTitle,
          message: e.networkMessage,
          hint: e.networkHint,
          retryable: true,
          action: 'retry',
        });
      }
      setPanelState('ready');
    }
  }, []);

  useEffect(() => {
    void (async () => {
      const [storedLocale, storedTheme] = await Promise.all([
        getStoredLocale(),
        getStoredTheme(),
      ]);
      const resolvedLocale = storedLocale ?? detectDefaultLocale();
      setLocale(resolvedLocale);
      setTheme(storedTheme);
      applyTheme(storedTheme);
      await refreshSession(resolvedLocale);
    })();
  }, [refreshSession]);

  useEffect(() => {
    const listener = (message: ExtensionMessage) => {
      if (message?.type === 'AUTH_UPDATED') {
        void refreshSession(locale);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome.runtime.onMessage.removeListener(listener);
    };
  }, [locale, refreshSession]);

  const handleToggleLocale = async () => {
    const next: ExtLocale = locale === 'es' ? 'en' : 'es';
    setLocale(next);
    await saveStoredLocale(next);
  };

  const handleToggleTheme = async () => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const effectiveDark = theme === 'dark' || (theme === 'system' && prefersDark);
    const next: ExtTheme = effectiveDark ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next);
    await saveStoredTheme(next);
  };

  const handleSignOut = async () => {
    abortRef.current?.abort();
    await revokeCurrentExtensionToken(locale);
    setMe(null);
    setResult(null);
    setApiError(null);
    setDisconnectNotice('');
    setPanelState('disconnected');
  };

  const handleCancelGenerate = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPanelState('ready');
  };

  const handleGenerate = async (form: TailorFormSubmission) => {
    setDraft(form);
    setPanelState('generating');
    setApiError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const generated = await generateTailoredCv(
        {
          jobTitle: form.jobTitle || undefined,
          companyName: form.companyName || undefined,
          jobUrl: form.jobUrl || undefined,
          jobDescription: form.jobDescription,
          onePage: form.onePage,
          scraperHints: form.location ? { location: form.location } : undefined,
        },
        locale,
        controller.signal
      );
      abortRef.current = null;
      setResult(generated);
      setPanelState('result');
      void fetchExtensionMe(locale)
        .then((updated) => setMe(updated))
        .catch(() => undefined);
    } catch (err) {
      abortRef.current = null;
      if (err instanceof DOMException && err.name === 'AbortError') {
        setPanelState('ready');
        return;
      }
      if (err instanceof ExtensionApiError) {
        if (err.status === 401) {
          setMe(null);
          setDisconnectNotice(t.sessionExpiredNotice);
          setPanelState('disconnected');
          return;
        }
        if (err.status === 402 || err.code === 'FREE_CV_LIMIT_REACHED') {
          setPanelState('quota_reached');
          return;
        }
        setApiError(err.toErrorInfo());
      } else {
        setApiError({
          title: t.errors.unknownTitle,
          message: t.errors.unknownMessage,
          hint: t.errors.unknownHint,
          retryable: true,
          action: 'retry',
        });
      }
      setPanelState('ready');
    }
  };

  const quotaLabel = me
    ? me.quota.planTier === 'pro'
      ? t.quotaPro
      : me.quota.maxTailoredCvs !== null
        ? t.quotaFree(me.quota.usedTailoredCvs, me.quota.maxTailoredCvs)
        : null
    : null;

  return (
    <div className="sp-shell">
      <header className="sp-header">
        <div className="sp-brand">
          <span className="sp-brand__mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="6" cy="6" r="3" />
              <circle cx="6" cy="18" r="3" />
              <line x1="20" y1="4" x2="8.12" y2="15.88" />
              <line x1="14.47" y1="14.48" x2="20" y2="20" />
              <line x1="8.12" y1="8.12" x2="12" y2="12" />
            </svg>
          </span>
          <span className="sp-brand__name">{t.brand}</span>
        </div>

        <div className="sp-header__controls">
          <button
            type="button"
            className="sp-icon-btn"
            onClick={() => void handleToggleLocale()}
            aria-label="Toggle language"
          >
            {locale.toUpperCase()}
          </button>
          <button
            type="button"
            className="sp-icon-btn"
            onClick={() => void handleToggleTheme()}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>

      {me && (
        <div className="sp-account-bar">
          <span className="sp-account-bar__user">
            {me.user.fullName || me.user.email}
          </span>
          <div className="sp-account-bar__right">
            {quotaLabel && (
              <span
                className={
                  me.quota.planTier === 'pro' ? 'sp-badge sp-badge--pro' : 'sp-badge'
                }
              >
                {quotaLabel}
              </span>
            )}
            <button type="button" className="sp-link-btn" onClick={() => void handleSignOut()}>
              {t.signOut}
            </button>
          </div>
        </div>
      )}

      <main className="sp-main">
        {panelState === 'loading' && (
          <section className="sp-card sp-loading-card" aria-busy="true">
            <div className="sp-stitch-pulse" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <p className="sp-copy">{t.loading}</p>
          </section>
        )}

        {panelState === 'disconnected' && (
          <ConnectView
            locale={locale}
            notice={disconnectNotice}
            onTokenSaved={() => void refreshSession(locale)}
          />
        )}

        {panelState === 'profile_incomplete' && (
          <section className="sp-card">
            <h1 className="sp-title">{t.incompleteTitle}</h1>
            <p className="sp-copy">{t.incompleteBody}</p>
            <div className="sp-actions-stack">
              <button
                type="button"
                className="sp-btn sp-btn--primary sp-btn--full"
                onClick={() => void chrome.tabs.create({ url: `${siteUrl}/profile` })}
              >
                {t.completeProfileBtn}
              </button>
              <button
                type="button"
                className="sp-btn sp-btn--secondary sp-btn--full"
                onClick={() => void refreshSession(locale)}
              >
                {t.recheckBtn}
              </button>
            </div>
          </section>
        )}

        {panelState === 'quota_reached' && (
          <section className="sp-card">
            <div>
              <span className="sp-badge">
                {t.quotaFree(
                  me?.quota.usedTailoredCvs ?? 5,
                  me?.quota.maxTailoredCvs ?? 5
                )}
              </span>
            </div>
            <h1 className="sp-title">
              {t.quotaTitle(me?.quota.maxTailoredCvs ?? 5)}
            </h1>
            <p className="sp-copy">
              {t.quotaBody(me?.quota.maxTailoredCvs ?? 5)}
            </p>
            <div className="sp-actions-stack">
              <button
                type="button"
                className="sp-btn sp-btn--primary sp-btn--full"
                onClick={() => void chrome.tabs.create({ url: `${siteUrl}/dashboard` })}
              >
                {t.quotaViewCvsBtn}
              </button>
              <button
                type="button"
                className="sp-btn sp-btn--secondary sp-btn--full"
                onClick={() =>
                  void chrome.tabs.create({
                    url: locale === 'en' ? `${siteUrl}/en#pricing` : `${siteUrl}/#planes`,
                  })
                }
              >
                {t.quotaProBtn}
              </button>
            </div>
          </section>
        )}

        {panelState === 'generating' && (
          <TailoringProgressView
            locale={locale}
            jobTitle={draft.jobTitle}
            companyName={draft.companyName}
            onCancel={handleCancelGenerate}
          />
        )}

        {panelState === 'ready' && (
          <TailorFormView
            locale={locale}
            draft={draft}
            submitting={false}
            apiError={apiError}
            onChangeDraft={setDraft}
            onClearApiError={() => setApiError(null)}
            onSubmit={(form) => void handleGenerate(form)}
            onOpenWeb={() => void chrome.tabs.create({ url: `${siteUrl}/tailor` })}
          />
        )}

        {panelState === 'result' && result && (
          <ResultView
            locale={locale}
            siteUrl={siteUrl}
            result={result}
            freeQuotaExhausted={isFreeQuotaExhausted(me)}
            maxFreeCvs={me?.quota.maxTailoredCvs ?? 5}
            onUnauthorized={() => {
              setMe(null);
              setResult(null);
              setDisconnectNotice(t.sessionExpiredNotice);
              setPanelState('disconnected');
            }}
            onNewTailor={() => {
              setResult(null);
              setDraft(EMPTY_DRAFT);
              setApiError(null);
              setPanelState(isFreeQuotaExhausted(me) ? 'quota_reached' : 'ready');
            }}
          />
        )}
      </main>
    </div>
  );
}
