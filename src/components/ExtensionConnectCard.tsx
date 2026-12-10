import { useState } from 'react';
import type { Locale } from '../lib/i18n';

interface Props {
  locale: Locale;
  userDisplay: string;
  extId: string;
  stateNonce: string;
  browser?: 'chrome' | 'firefox';
}

interface ChromeRuntimeLike {
  sendMessage?: (
    extensionId: string,
    message: unknown,
    callback: (response?: { ok?: boolean; error?: string }) => void
  ) => void;
  lastError?: { message?: string };
}

function getChromeRuntime(): ChromeRuntimeLike | null {
  if (typeof window === 'undefined') return null;
  const chromeObj = (window as unknown as { chrome?: { runtime?: ChromeRuntimeLike } }).chrome;
  return chromeObj?.runtime ?? null;
}

function deliverViaWindowBridge(token: string, stateNonce: string): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.removeEventListener('message', onMessage);
      resolve(ok);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const data = event.data as { type?: unknown; ok?: unknown } | null | undefined;
      if (data?.type === 'SASTRE_AUTH_TOKEN_ACK') {
        window.clearTimeout(timer);
        finish(Boolean(data.ok));
      }
    };

    window.addEventListener('message', onMessage);
    const timer = window.setTimeout(() => finish(false), 1500);
    window.postMessage(
      {
        type: 'SASTRE_AUTH_TOKEN',
        token,
        state: stateNonce,
      },
      window.location.origin
    );
  });
}

const COPY = {
  es: {
    heading: (browserLabel: string) => `Conectar con ${browserLabel}`,
    body: 'Autoriza el panel lateral para confeccionar y descargar tus CVs desde cualquier oferta.',
    accountLabel: 'Cuenta',
    note: 'Solo accede a tu perfil y CVs. Puedes desconectarla cuando quieras.',
    authorizeBtn: 'Autorizar',
    authorizingBtn: 'Autorizando…',
    connectedHeading: 'Extensión conectada',
    connectedBody: 'Ya puedes cerrar esta pestaña y volver al panel lateral.',
    manualHeading: 'Copia tu código',
    manualBody: 'Pégalo en el panel lateral de la extensión para completar la conexión.',
    codeLabel: 'Código de conexión',
    copyBtn: 'Copiar',
    copiedBtn: 'Copiado',
    dashboardBtn: 'Ir al panel',
    errorFallback: 'No se pudo generar el acceso. Intenta nuevamente.',
  },
  en: {
    heading: (browserLabel: string) => `Connect to ${browserLabel}`,
    body: 'Allow the Side Panel to tailor and download your resumes from any job posting.',
    accountLabel: 'Account',
    note: 'Scoped to your profile and resumes. Disconnect anytime.',
    authorizeBtn: 'Authorize',
    authorizingBtn: 'Authorizing…',
    connectedHeading: 'Extension connected',
    connectedBody: 'You can close this tab and return to the Side Panel.',
    manualHeading: 'Copy your code',
    manualBody: 'Paste it into the extension Side Panel to finish connecting.',
    codeLabel: 'Connection code',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    dashboardBtn: 'Go to Dashboard',
    errorFallback: 'Could not issue access. Please try again.',
  },
} as const;

export default function ExtensionConnectCard({
  locale,
  userDisplay,
  extId,
  stateNonce,
  browser = 'chrome',
}: Props) {
  const c = COPY[locale];
  const browserLabel = browser === 'firefox' ? 'Firefox' : 'Chrome';
  const [status, setStatus] = useState<'idle' | 'working' | 'connected' | 'manual' | 'error'>(
    'idle'
  );
  const [issuedToken, setIssuedToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleAuthorize = async () => {
    setStatus('working');
    setErrorMessage('');

    try {
      const res = await fetch('/api/extension/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: browser === 'firefox' ? 'Mozilla Firefox Sidebar' : 'Google Chrome Side Panel',
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        token?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.token) {
        setErrorMessage(data?.error || c.errorFallback);
        setStatus('error');
        return;
      }

      const token = data.token;
      setIssuedToken(token);

      let delivered = false;
      const runtime = getChromeRuntime();
      if (browser === 'chrome' && extId && runtime?.sendMessage) {
        delivered = await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (ok: boolean) => {
            if (settled) return;
            settled = true;
            resolve(ok);
          };

          const timer = window.setTimeout(() => finish(false), 1800);
          try {
            runtime.sendMessage!(
              extId,
              {
                type: 'SASTRE_AUTH_TOKEN',
                token,
                state: stateNonce,
              },
              (response) => {
                window.clearTimeout(timer);
                finish(!runtime.lastError && Boolean(response?.ok));
              }
            );
          } catch {
            window.clearTimeout(timer);
            finish(false);
          }
        });
      }

      if (!delivered) {
        delivered = await deliverViaWindowBridge(token, stateNonce);
      }

      setStatus(delivered ? 'connected' : 'manual');
    } catch {
      setErrorMessage(c.errorFallback);
      setStatus('error');
    }
  };

  const handleCopy = async () => {
    if (!issuedToken) return;
    try {
      await navigator.clipboard.writeText(issuedToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked; input remains selectable
    }
  };

  return (
    <section className="ext-connect">
      {status === 'connected' ? (
        <>
          <div className="ext-connect__status">
            <span className="ext-connect__check" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path
                  d="M3.5 8.5L6.5 11.5L12.5 4.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <h1 className="ext-connect__title">{c.connectedHeading}</h1>
          </div>
          <p className="ext-connect__copy">{c.connectedBody}</p>
          <div className="ext-connect__actions">
            <a className="btn btn--quiet" href="/dashboard">
              {c.dashboardBtn}
            </a>
          </div>
        </>
      ) : status === 'manual' ? (
        <>
          <h1 className="ext-connect__title">{c.manualHeading}</h1>
          <p className="ext-connect__copy">{c.manualBody}</p>
          <div className="ext-connect__code-row">
            <div className="field-box ext-connect__code-input">
              <label htmlFor="ext-token-copy">{c.codeLabel}</label>
              <input
                id="ext-token-copy"
                type="text"
                readOnly
                value={issuedToken}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
            <button type="button" className="btn btn--primary" onClick={handleCopy}>
              <span>{copied ? c.copiedBtn : c.copyBtn}</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <h1 className="ext-connect__title">{c.heading(browserLabel)}</h1>
          <p className="ext-connect__copy">{c.body}</p>

          <div className="ext-connect__account">
            <span className="ext-connect__account-label">{c.accountLabel}</span>
            <span className="ext-connect__account-value">{userDisplay}</span>
          </div>

          {errorMessage && (
            <p className="field-help field-help--error" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="ext-connect__actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={status === 'working'}
              onClick={handleAuthorize}
            >
              <span>{status === 'working' ? c.authorizingBtn : c.authorizeBtn}</span>
            </button>
          </div>

          <p className="ext-connect__note">{c.note}</p>
        </>
      )}
    </section>
  );
}
